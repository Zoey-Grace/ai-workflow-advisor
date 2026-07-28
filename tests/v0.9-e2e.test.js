/**
 * V0.9 End-to-End Pipeline Tests
 * Run: node tests/v0.9-e2e.test.js
 */

const fs = require("fs");
const path = require("path");
const { createContext, loadScripts } = require("./vm-loader");

function loadAllModules() {
  const context = createContext({
    Chat: {},
    WorkflowAnalysisUI: { render() {} },
    RecommendationPromptUI: { start() {} },
    IntakeProgressUI: { render() {}, markCollected() {} },
  });

  loadScripts(
    context,
    [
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
  TaskUnderstanding,
  AdaptiveIntake,
  GoalExtraction,
  WorkflowAnalysis,
  PlatformRecommendation,
  ModelRecommendation,
  PromptGeneration,
  IterativePrompt,
  PlatformDatabase,
} = modules;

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

  return { plan, intakeAnswers };
}

function runFullPipeline(goal, options = {}) {
  const taskUnderstanding = TaskUnderstanding.analyzeGoal(goal);
  const { intakeAnswers } = buildIntakeAnswers(goal, taskUnderstanding);

  const workflowInput = {
    originalGoal: goal,
    taskUnderstanding,
    intakeAnswers,
  };

  const workflowAnalysis = WorkflowAnalysis.analyzeWorkflow(workflowInput);
  const platformRec = PlatformRecommendation.recommendPlatform({
    ...workflowAnalysis,
    ...options.workflowOverrides,
  });
  const modelRec = ModelRecommendation.recommendModel(
    { ...workflowAnalysis, ...options.workflowOverrides },
    platformRec
  );
  const promptResult = PromptGeneration.generatePrompt(
    workflowAnalysis,
    platformRec,
    modelRec
  );

  const session = {
    sessionId: `e2e-${Date.now()}`,
    userGoal: goal,
    workflowAnalysis,
    platformRecommendation: platformRec,
    modelRecommendation: modelRec,
    promptHistory: [{ step: 1, prompt: promptResult.generatedPrompt }],
    responseHistory: [],
    feedbackHistory: [],
    currentStep: 1,
    taskStatus: "waitingForUser",
  };

  const aiResponse =
    options.aiResponse ||
    "Review comments: Issue 1 - amount mismatch identified. Finding: workpaper total differs from return. Recommendation: document exception. This review addresses the stated goal in comment format.";

  const iterativeResult = IterativePrompt.generateNextPrompt(session, aiResponse, {
    type: options.feedbackType || "satisfactory",
    customFeedback: options.customFeedback || null,
  });

  return {
    taskUnderstanding,
    intakeAnswers,
    workflowAnalysis,
    platformRec,
    modelRec,
    promptResult,
    iterativeResult,
    session,
  };
}

function assertPipeline(result, label, expectations = {}) {
  assert(result.workflowAnalysis?.taskSummary, `${label}: missing workflow analysis`);
  assert(result.platformRec?.recommendedPlatformId, `${label}: missing platform recommendation`);
  assert(result.modelRec?.recommendedModelId, `${label}: missing model recommendation`);
  assert(result.promptResult?.generatedPrompt, `${label}: missing generated prompt`);
  assert(result.iterativeResult?.nextPrompt, `${label}: missing next prompt result`);

  if (expectations.platformId) {
    assert(
      result.platformRec.recommendedPlatformId === expectations.platformId,
      `${label}: expected platform ${expectations.platformId}, got ${result.platformRec.recommendedPlatformId}`
    );
  }

  if (expectations.complete) {
    assert(
      result.iterativeResult.taskStatus === "complete",
      `${label}: expected complete task status, got ${result.iterativeResult.taskStatus}`
    );
    assert(result.iterativeResult.shouldContinue === false, `${label}: expected shouldContinue false`);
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

console.log("V0.9 End-to-End Tests\n");

runCase("Document analysis workflow", () => {
  const result = runFullPipeline(
    "Review Form 5471 using workpapers and leave comments if amounts do not tie."
  );
  assertPipeline(result, "document analysis");
  assert(result.workflowAnalysis.domain === "Tax", "Expected Tax domain");
});

runCase("Coding workflow", () => {
  const result = runFullPipeline("Build a React dashboard with Node API integration.", {
    workflowOverrides: { codingRequired: true, taskType: "Programming", domain: "Programming" },
  });
  assertPipeline(result, "coding");
  assert(
    result.platformRec.recommendedPlatformId === "chatgpt",
    `Expected ChatGPT for coding workflow, got ${result.platformRec.recommendedPlatformId}`
  );
});

runCase("Research workflow", () => {
  const result = runFullPipeline("Research the Subpart F treatment and draft a memo.", {
    workflowOverrides: { researchRequired: true, taskType: "Research", domain: "Research" },
  });
  assertPipeline(result, "research");
  assert(
    result.platformRec.recommendedPlatformId === "claude",
    `Expected Claude for research workflow, got ${result.platformRec.recommendedPlatformId}`
  );
});

runCase("Writing workflow", () => {
  const result = runFullPipeline("Draft a client-facing summary of the review findings.", {
    workflowOverrides: { taskType: "Writing", domain: "Writing" },
  });
  assertPipeline(result, "writing");
});

runCase("Image-related workflow", () => {
  const result = runFullPipeline("Review scanned workpapers and identify discrepancies.", {
    workflowOverrides: { imageRequired: true, documentAnalysisRequired: true, domain: "Tax" },
  });
  assertPipeline(result, "image-related");
  const platform = PlatformDatabase.getPlatformById(result.platformRec.recommendedPlatformId);
  assert(platform.imageSupport, "Expected image-capable platform");
});

runCase("Incomplete user input", () => {
  const taskUnderstanding = TaskUnderstanding.analyzeGoal("Help me with a project.");
  const workflowAnalysis = WorkflowAnalysis.analyzeWorkflow({
    originalGoal: "Help me with a project.",
    taskUnderstanding,
    intakeAnswers: {},
  });
  const platformRec = PlatformRecommendation.recommendPlatform(workflowAnalysis);
  const promptResult = PromptGeneration.generatePrompt(workflowAnalysis, platformRec, null);
  assert(platformRec.confidenceScore <= 55, "Expected low confidence for incomplete input");
  assert(promptResult.warnings.length > 0, "Expected prompt warnings for incomplete input");
});

runCase("Missing recommendation data fallback", () => {
  const promptResult = PromptGeneration.generatePrompt({}, null, null);
  assert(promptResult.generatedPrompt, "Expected fallback prompt");
  assert(promptResult.warnings.length > 0, "Expected warnings for missing recommendation data");
});

runCase("Error handling via iterative clarification", () => {
  const result = runFullPipeline("Review Form 5471 using workpapers and leave comments.", {
    aiResponse: "Please provide the tax year before I can complete this review.",
    feedbackType: "missingInformation",
  });
  assert(result.iterativeResult.taskStatus === "needsClarification", "Expected clarification status");
  assert(result.iterativeResult.shouldContinue === true, "Expected iteration to continue");
});

runCase("Task completion flow", () => {
  const result = runFullPipeline(
    "Review Form 5471 using workpapers and leave comments if amounts do not tie.",
    { feedbackType: "satisfactory" }
  );
  assertPipeline(result, "task completion", { complete: true });
});

runCase("Module independence exports", () => {
  assert(typeof PlatformDatabase.getAllPlatforms === "function");
  assert(typeof PlatformRecommendation.recommendPlatform === "function");
  assert(typeof ModelRecommendation.recommendModel === "function");
  assert(typeof PromptGeneration.generatePrompt === "function");
  assert(typeof IterativePrompt.generateNextPrompt === "function");
  assert(typeof GoalExtraction.extractKnownAnswers === "function");
  assert(typeof AdaptiveIntake.buildIntakePlan === "function");
});

runCase("Architecture constraints", () => {
  const coreFiles = [
    "../core/platformDatabase.js",
    "../core/platformRecommendation.js",
    "../core/modelRecommendation.js",
    "../core/promptGeneration.js",
    "../core/iterativePrompt.js",
  ];

  coreFiles.forEach((file) => {
    const source = fs.readFileSync(path.join(__dirname, file), "utf8");
    assert(!/fetch\s*\(/i.test(source), `${file} should not call external APIs`);
    assert(!/localStorage/i.test(source), `${file} should not use permanent storage`);
  });
});

runCase("Backward compatibility: adaptive intake + goal extraction", () => {
  const goal = "Review Form 5471 using workpapers and leave comments.";
  const taskUnderstanding = TaskUnderstanding.analyzeGoal(goal);
  const extracted = GoalExtraction.extractKnownAnswers(goal, taskUnderstanding);
  const plan = AdaptiveIntake.buildIntakePlan(taskUnderstanding, goal);

  assert(extracted.engagementType === "Review", "Expected extracted engagement type");
  assert(!plan.questions.some((q) => q.id === "engagementType"), "Expected engagement question to be skipped");
});

runCase("Backward compatibility: workflow analysis", () => {
  const analysis = WorkflowAnalysis.analyzeWorkflow({
    originalGoal: "Review Form 5471",
    taskUnderstanding: TaskUnderstanding.analyzeGoal("Review Form 5471"),
    intakeAnswers: { engagementType: "Review", expectedOutput: "Comments" },
  });

  assert(analysis.readinessScore >= 0 && analysis.readinessScore <= 100, "Readiness score in range");
  assert(analysis.recommendedWorkflowType, "Expected workflow type");
});

console.log("");

if (errors.length) {
  console.error("FAILED —", errors.length, "case(s)");
  errors.forEach((error) => console.error(" -", error));
  process.exit(1);
}

console.log("PASSED — V0.9 end-to-end tests completed successfully");
