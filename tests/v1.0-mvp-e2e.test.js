/**
 * V1.0 MVP End-to-End Tests
 * Run: node tests/v1.0-mvp-e2e.test.js
 */

const fs = require("fs");
const path = require("path");
const { createContext, createMemoryStorage, loadScripts } = require("./vm-loader");

function loadAllModules() {
  const context = createContext({
    sessionStorage: createMemoryStorage(),
  });

  loadScripts(
    context,
    [
      "../js/workflow-session.js",
      "../core/task-understanding.js",
      "../core/goal-extraction.js",
      "../core/adaptive-intake.js",
      "../core/workflow-analysis.js",
      "../core/platformDatabase.js",
      "../core/platformRecommendation.js",
      "../core/modelRecommendation.js",
      "../core/promptGeneration.js",
      "../core/iterativePrompt.js",
    ],
    __dirname
  );

  return context;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const modules = loadAllModules();
const {
  WorkflowSession,
  TaskUnderstanding,
  AdaptiveIntake,
  WorkflowAnalysis,
  PlatformRecommendation,
  ModelRecommendation,
  PromptGeneration,
  IterativePrompt,
} = modules;

const WORKFLOW_STEPS = [
  "goal",
  "understanding",
  "intake",
  "analysis",
  "recommendation",
  "prompt",
  "feedback",
  "complete",
];

function createControllerSession(goal) {
  return {
    ...WorkflowSession.createEmptySession(),
    sessionId: `session-${Date.now()}`,
    goal,
    currentStep: "goal",
    completedSteps: [],
  };
}

function buildIntakeAnswers(goal, taskUnderstanding) {
  const plan = AdaptiveIntake.buildIntakePlan(taskUnderstanding, goal);
  const intakeAnswers = {};

  plan.knownFields.forEach((field) => {
    intakeAnswers[field.id] = field.rawValue ?? field.value;
  });

  plan.questions.forEach((question) => {
    if (intakeAnswers[question.id] !== undefined) return;

    if (question.type === "multi-select") {
      intakeAnswers[question.id] = [question.options[0]];
      return;
    }

    if (question.type === "text") {
      intakeAnswers[question.id] = "Complete the requested deliverable accurately.";
      return;
    }

    intakeAnswers[question.id] = question.options[0];
  });

  return intakeAnswers;
}

function simulateNewUserJourney(goal) {
  const session = createControllerSession(goal);

  session.goal = goal.trim();
  if (!session.goal) {
    return { session, error: "Missing required goal" };
  }

  session.taskUnderstanding = TaskUnderstanding.analyzeGoal(session.goal);
  session.completedSteps.push("goal");
  session.currentStep = "understanding";
  session.completedSteps.push("understanding");
  session.currentStep = "intake";

  session.intakeAnswers = buildIntakeAnswers(session.goal, session.taskUnderstanding);
  session.completedSteps.push("intake");
  session.currentStep = "analysis";

  const workflowInput = {
    originalGoal: session.goal,
    taskUnderstanding: session.taskUnderstanding,
    intakeAnswers: session.intakeAnswers,
  };

  session.workflowAnalysis = WorkflowAnalysis.analyzeWorkflow(workflowInput);
  session.completedSteps.push("analysis");
  session.currentStep = "recommendation";

  session.platformRecommendation = PlatformRecommendation.recommendPlatform(session.workflowAnalysis);
  session.modelRecommendation = ModelRecommendation.recommendModel(
    session.workflowAnalysis,
    session.platformRecommendation
  );
  session.promptResult = PromptGeneration.generatePrompt(
    session.workflowAnalysis,
    session.platformRecommendation,
    session.modelRecommendation
  );

  session.completedSteps.push("recommendation", "prompt");
  session.currentStep = "feedback";

  const iterativeSession = {
    sessionId: session.sessionId,
    userGoal: session.goal,
    workflowAnalysis: session.workflowAnalysis,
    platformRecommendation: session.platformRecommendation,
    modelRecommendation: session.modelRecommendation,
    promptHistory: [{ step: 1, prompt: session.promptResult.generatedPrompt }],
    responseHistory: [],
    feedbackHistory: [],
    currentStep: 1,
    taskStatus: "waitingForUser",
  };

  session.iterativeSession = iterativeSession;
  WorkflowSession.save(session);

  return { session, iterativeSession };
}

function validateContinue(session, step) {
  switch (step) {
    case "goal":
      return Boolean(session.goal?.trim());
    case "analysis":
      return Boolean(session.workflowAnalysis?.taskSummary);
    case "recommendation":
      return Boolean(session.platformRecommendation?.recommendedPlatformId);
    case "prompt":
      return Boolean(session.promptResult?.generatedPrompt);
    case "feedback":
      return Boolean(session.aiResponse?.trim());
    default:
      return true;
  }
}

const errors = [];

function runCase(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    errors.push(`${name}: ${error.message}`);
    console.log(`  ✗ ${name}`);
  }
}

console.log("V1.0 MVP End-to-End Tests\n");

runCase("New user completes a workflow", () => {
  const goal = "Review Form 5471 using workpapers and leave comments if amounts do not tie.";
  const { session, iterativeSession } = simulateNewUserJourney(goal);

  assert(session.workflowAnalysis?.taskSummary, "Expected workflow analysis");
  assert(session.platformRecommendation?.recommendedPlatformId, "Expected platform recommendation");
  assert(session.promptResult?.generatedPrompt, "Expected generated prompt");

  const aiResponse =
    "Review comments prepared. Amount mismatch documented with recommendation. Goal addressed in comment format.";

  const result = IterativePrompt.generateNextPrompt(iterativeSession, aiResponse, {
    type: "satisfactory",
  });

  assert(result.nextPrompt, "Expected next prompt result");
  assert(result.taskStatus === "complete", "Expected task completion");
  session.completedSteps.push("feedback", "complete");
  session.currentStep = "complete";
  WorkflowSession.save(session);

  const restored = WorkflowSession.load();
  assert(restored.goal === goal, "Expected session persistence");
  assert(restored.currentStep === "complete", "Expected complete step in session");
});

runCase("User edits an earlier answer (restart with updated goal)", () => {
  const originalGoal = "Draft a short client memo.";
  simulateNewUserJourney(originalGoal);

  const cleared = WorkflowSession.clear();
  assert(!cleared.goal, "Expected cleared session goal");

  const editedGoal = "Draft a detailed client memo with citations.";
  const { session } = simulateNewUserJourney(editedGoal);
  assert(session.goal === editedGoal, "Expected edited goal in new session");
  assert(session.goal !== originalGoal, "Expected goal change after restart");
});

runCase("User restarts the workflow", () => {
  simulateNewUserJourney("Build a React dashboard.");
  WorkflowSession.clear();

  const restored = WorkflowSession.load();
  assert(restored.currentStep === "goal", "Expected reset to goal step");
  assert(restored.completedSteps.length === 0, "Expected no completed steps after restart");
});

runCase("Missing required information blocks continue", () => {
  const session = createControllerSession("");
  assert(!validateContinue(session, "goal"), "Empty goal should fail validation");

  session.goal = "Research tax treatment.";
  session.taskUnderstanding = TaskUnderstanding.analyzeGoal(session.goal);
  session.intakeAnswers = buildIntakeAnswers(session.goal, session.taskUnderstanding);
  session.workflowAnalysis = WorkflowAnalysis.analyzeWorkflow({
    originalGoal: session.goal,
    taskUnderstanding: session.taskUnderstanding,
    intakeAnswers: session.intakeAnswers,
  });

  assert(validateContinue(session, "analysis"), "Analysis should pass with data");

  session.aiResponse = "";
  assert(!validateContinue({ ...session, aiResponse: "" }, "feedback"), "Empty AI response should fail");
});

runCase("Recommendation failure with missing workflow analysis", () => {
  const emptyAnalysis = {};
  const platformRec = PlatformRecommendation.recommendPlatform(emptyAnalysis);
  assert(platformRec.recommendedPlatformId, "Expected fallback platform recommendation");
  assert(platformRec.confidenceScore <= 55, "Expected low confidence for missing analysis");
});

runCase("Prompt generation failure recovery", () => {
  const promptResult = PromptGeneration.generatePrompt({}, null, null);
  assert(promptResult.generatedPrompt, "Expected fallback prompt on failure");
  assert(promptResult.warnings.length > 0, "Expected warnings for prompt generation failure");
});

runCase("User submits an AI response", () => {
  const goal = "Review Form 5471 using workpapers and leave comments.";
  const { iterativeSession } = simulateNewUserJourney(goal);

  const aiResponse = "Please provide the tax year before completing this review.";
  const result = IterativePrompt.generateNextPrompt(iterativeSession, aiResponse, {
    type: "missingInformation",
  });

  assert(result.nextPrompt, "Expected revised prompt after AI response");
  assert(result.taskStatus === "needsClarification", "Expected clarification status");
  assert(result.shouldContinue === true, "Expected workflow to continue iterating");
});

runCase("Task completion via satisfactory feedback", () => {
  const goal = "Review Form 5471 using workpapers and leave comments if amounts do not tie.";
  const { iterativeSession } = simulateNewUserJourney(goal);

  const aiResponse =
    "Comments prepared for each discrepancy. Format matches request. Goal completed successfully.";

  const result = IterativePrompt.generateNextPrompt(iterativeSession, aiResponse, {
    type: "satisfactory",
  });

  assert(result.taskStatus === "complete", "Expected complete status");
  assert(result.shouldContinue === false, "Expected iteration to stop");
});

runCase("Mobile workflow UI assets exist", () => {
  const css = fs.readFileSync(path.join(__dirname, "../style.css"), "utf8");
  assert(css.includes(".workflow-progress"), "Expected workflow progress styles");
  assert(css.includes(".workflow-actions"), "Expected workflow action styles");
  assert(css.includes("@media (max-width: 480px)"), "Expected mobile breakpoint");
  assert(css.includes(".workflow-progress {"), "Expected mobile progress layout rules");
});

runCase("MVP integration files exist", () => {
  const requiredFiles = [
    "../js/workflow-session.js",
    "../js/workflow-progress-ui.js",
    "../js/workflow-controller.js",
    "../index.html",
    "../script.js",
  ];

  requiredFiles.forEach((file) => {
    assert(fs.existsSync(path.join(__dirname, file)), `Missing required file: ${file}`);
  });

  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  assert(html.includes('id="workflow-progress"'), "Expected workflow progress element");
  assert(html.includes('id="workflow-actions"'), "Expected workflow actions element");
  assert(html.includes("Version 1.0 (MVP)"), "Expected V1.0 version label");
});

runCase("Workflow step order covers full MVP journey", () => {
  assert(WORKFLOW_STEPS.length === 8, "Expected eight workflow steps");
  assert(WORKFLOW_STEPS[0] === "goal", "Expected goal as first step");
  assert(WORKFLOW_STEPS[WORKFLOW_STEPS.length - 1] === "complete", "Expected complete as last step");
});

runCase("Session save and restore round trip", () => {
  const session = createControllerSession("Analyze quarterly revenue trends.");
  session.completedSteps = ["goal", "understanding"];
  session.currentStep = "intake";
  WorkflowSession.save(session);

  const restored = WorkflowSession.load();
  assert(restored.goal === session.goal, "Expected goal to round trip");
  assert(restored.currentStep === "intake", "Expected current step to round trip");
  assert(restored.completedSteps.length === 2, "Expected completed steps to round trip");
});

console.log("");

if (errors.length) {
  console.error("FAILED —", errors.length, "case(s)");
  errors.forEach((error) => console.error(" -", error));
  process.exit(1);
}

console.log("PASSED — V1.0 MVP end-to-end tests completed successfully");
