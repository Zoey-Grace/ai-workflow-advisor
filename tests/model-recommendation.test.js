/**
 * Tests for ModelRecommendation.recommendModel
 * Run: node tests/model-recommendation.test.js
 */

const path = require("path");
const { createContext, loadScripts } = require("./vm-loader");

function loadModules() {
  const context = createContext({
    PlatformDatabase: undefined,
    PlatformRecommendation: undefined,
    ModelRecommendation: undefined,
  });

  loadScripts(
    context,
    [
      "../core/platformDatabase.js",
      "../core/platformRecommendation.js",
      "../core/modelRecommendation.js",
    ],
    __dirname
  );

  return context;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const { PlatformRecommendation, ModelRecommendation } = loadModules();

function assertValidRecommendation(result, label) {
  assert(result.recommendedModel, `${label}: missing recommendedModel`);
  assert(result.recommendedModelId, `${label}: missing recommendedModelId`);
  assert(result.recommendedPlatform, `${label}: missing recommendedPlatform`);
  assert(
    result.confidenceScore >= 0 && result.confidenceScore <= 100,
    `${label}: confidence out of range (${result.confidenceScore})`
  );
  assert(Array.isArray(result.reasons) && result.reasons.length > 0, `${label}: missing reasons`);
  assert(Array.isArray(result.alternatives), `${label}: missing alternatives`);
  assert(result.estimatedSpeed, `${label}: missing estimatedSpeed`);
  assert(result.estimatedCost, `${label}: missing estimatedCost`);
  assert(typeof result.contextWindow === "number", `${label}: missing contextWindow`);
  assert(Array.isArray(result.warnings), `${label}: missing warnings`);
}

function recommend(workflowAnalysis) {
  const platformRecommendation = PlatformRecommendation.recommendPlatform(workflowAnalysis);
  return ModelRecommendation.recommendModel(workflowAnalysis, platformRecommendation);
}

const reasoningTask = recommend({
  taskType: "Tax",
  complexity: "Large",
  reasoningRequired: true,
  documentAnalysisRequired: true,
});

assertValidRecommendation(reasoningTask, "complex reasoning");
assert(
  ["slow", "medium"].includes(reasoningTask.estimatedSpeed) ||
    reasoningTask.estimatedCost === "high",
  "Expected reasoning-oriented model profile"
);

const codingTask = recommend({
  taskType: "Programming",
  complexity: "Large",
  codingRequired: true,
});

assertValidRecommendation(codingTask, "coding");
assert(
  codingTask.recommendedPlatform === "ChatGPT",
  `Expected ChatGPT platform for coding task, got ${codingTask.recommendedPlatform}`
);

const longDocumentTask = ModelRecommendation.recommendModel(
  {
    taskType: "Legal",
    complexity: "Large",
    documentAnalysisRequired: true,
    contextLengthRequired: 500000,
  },
  {
    recommendedPlatformId: "chatgpt",
    recommendedPlatform: "ChatGPT",
  }
);

assertValidRecommendation(longDocumentTask, "long-document");
assert(
  longDocumentTask.contextWindow >= 500000,
  `Expected context window >= 500000, got ${longDocumentTask.contextWindow}`
);

const imageTask = recommend({
  taskType: "Tax",
  complexity: "Medium",
  documentAnalysisRequired: true,
  imageRequired: true,
});

assertValidRecommendation(imageTask, "image-related");
const imagePlatform = loadModules().PlatformDatabase.getPlatformById(
  PlatformRecommendation.recommendPlatform({
    taskType: "Tax",
    imageRequired: true,
    documentAnalysisRequired: true,
  }).recommendedPlatformId
);
const imageModel = imagePlatform.models.find((model) => model.id === imageTask.recommendedModelId);
assert(imageModel, "Recommended model must exist in platform database");
assert(
  imagePlatform.imageSupport,
  "Recommended platform must support images"
);

const speedTask = recommend({
  taskType: "Writing",
  complexity: "Small",
  documentAnalysisRequired: true,
  speedPriority: "high",
});

assertValidRecommendation(speedTask, "speed-priority");
assert(
  ["very fast", "fast"].includes(speedTask.estimatedSpeed),
  `Expected fast model, got ${speedTask.estimatedSpeed}`
);

const lowCostTask = recommend({
  taskType: "Research",
  complexity: "Small",
  researchRequired: true,
  costPriority: "high",
});

assertValidRecommendation(lowCostTask, "low-cost priority");
assert(
  ["low", "medium", "high"].includes(lowCostTask.estimatedCost),
  `Expected cost estimate for low-cost priority task, got ${lowCostTask.estimatedCost}`
);

const incompleteTask = ModelRecommendation.recommendModel({}, null);

assertValidRecommendation(incompleteTask, "incomplete input");
assert(
  incompleteTask.confidenceScore <= 50,
  `Expected reduced confidence for incomplete input, got ${incompleteTask.confidenceScore}`
);
assert(
  incompleteTask.warnings.length > 0,
  "Expected warnings for incomplete or missing platform recommendation"
);

console.log("PASSED — model recommendation tests completed successfully");
console.log("Reasoning task:", reasoningTask.recommendedModel, reasoningTask.confidenceScore);
console.log("Coding task:", codingTask.recommendedModel, codingTask.recommendedPlatform);
console.log("Long-document task:", longDocumentTask.recommendedModel, longDocumentTask.contextWindow);
console.log("Image task:", imageTask.recommendedModel, imageTask.recommendedPlatform);
console.log("Speed task:", speedTask.recommendedModel, speedTask.estimatedSpeed);
console.log("Low-cost task:", lowCostTask.recommendedModel, lowCostTask.estimatedCost);
console.log("Incomplete task:", incompleteTask.recommendedModel, incompleteTask.confidenceScore);
