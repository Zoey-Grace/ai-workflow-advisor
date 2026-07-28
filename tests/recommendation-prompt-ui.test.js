/**
 * Tests for RecommendationPromptUI view models and integration flow
 * Run: node tests/recommendation-prompt-ui.test.js
 */

const path = require("path");
const { createContext, loadScripts, loadScript } = require("./vm-loader");

function loadModules() {
  const context = createContext({
    PlatformDatabase: undefined,
    PlatformRecommendation: undefined,
    ModelRecommendation: undefined,
    PromptGeneration: undefined,
    IterativePrompt: undefined,
    RecommendationPromptUI: undefined,
  });

  loadScripts(
    context,
    [
      "../core/platformDatabase.js",
      "../core/platformRecommendation.js",
      "../core/modelRecommendation.js",
      "../core/promptGeneration.js",
      "../core/iterativePrompt.js",
    ],
    __dirname
  );

  loadScript(context, path.join(__dirname, "../js/recommendation-prompt-ui.js"));

  return context;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const modules = loadModules();
const { PlatformRecommendation, ModelRecommendation, PromptGeneration, IterativePrompt, RecommendationPromptUI } =
  modules;

const workflowAnalysis = {
  originalGoal: "Review Form 5471 using workpapers and leave comments if amounts do not tie.",
  taskSummary: "Review a Form 5471 against supporting workpapers and document discrepancies.",
  primaryObjective: "Determine whether the reported amounts agree to the supporting workpapers and leave review comments for exceptions.",
  domain: "Tax",
  engagementType: "Review",
  complexity: "Large",
  availableInputs: ["Workpapers", "Tax Return"],
  expectedOutput: "Comments",
  recommendedWorkflowType: "Document Review and Reconciliation",
  missingInformation: ["Tax year"],
};

const platformRec = PlatformRecommendation.recommendPlatform(workflowAnalysis);
const modelRec = ModelRecommendation.recommendModel(workflowAnalysis, platformRec);
const promptResult = PromptGeneration.generatePrompt(workflowAnalysis, platformRec, modelRec);

const recommendationView = RecommendationPromptUI.buildRecommendationViewModel(platformRec, modelRec);
assert(recommendationView.platform, "Expected recommended platform in view model");
assert(recommendationView.model, "Expected recommended model in view model");
assert(recommendationView.confidenceScore >= 0, "Expected confidence score");
assert(recommendationView.reasons.length > 0, "Expected recommendation reasons");

const promptView = RecommendationPromptUI.buildPromptViewModel(promptResult);
assert(promptView.generatedPrompt.length > 0, "Expected generated prompt text");
assert(promptView.platformName, "Expected platform name in prompt view");
assert(promptView.modelName, "Expected model name in prompt view");

assert(
  RecommendationPromptUI.FEEDBACK_OPTIONS.length === 6,
  "Expected six feedback options"
);

const session = {
  sessionId: "test-ui-session",
  userGoal: workflowAnalysis.originalGoal,
  workflowAnalysis,
  platformRecommendation: platformRec,
  modelRecommendation: modelRec,
  promptHistory: [{ step: 1, prompt: promptResult.generatedPrompt }],
  responseHistory: [],
  feedbackHistory: [],
  currentStep: 1,
  taskStatus: "waitingForUser",
};

const nextPromptResult = IterativePrompt.generateNextPrompt(
  session,
  "Please provide the tax year before I can complete this review.",
  { type: "missingInformation" }
);

assert(nextPromptResult.nextPrompt, "Expected next prompt after feedback submission");
assert(nextPromptResult.taskStatus === "needsClarification", "Expected clarification task status");
assert(nextPromptResult.responseAssessment, "Expected response assessment");

const missingDataView = RecommendationPromptUI.buildRecommendationViewModel(null, null);
assert(missingDataView.platform === "Unknown", "Expected unknown platform for missing data");
assert(missingDataView.model === "Unknown", "Expected unknown model for missing data");

const missingPromptView = RecommendationPromptUI.buildPromptViewModel(null);
assert(missingPromptView.generatedPrompt === "", "Expected empty prompt for missing data");

console.log("PASSED — recommendation and prompt UI tests completed successfully");
console.log("Recommendation:", recommendationView.platform, recommendationView.model);
console.log("Prompt length:", promptView.generatedPrompt.length);
console.log("Next prompt status:", nextPromptResult.taskStatus);
