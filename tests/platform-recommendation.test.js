/**
 * Tests for PlatformRecommendation.recommendPlatform
 * Run: node tests/platform-recommendation.test.js
 */

const path = require("path");
const { createContext, loadScripts } = require("./vm-loader");

function loadModules() {
  const context = createContext({
    PlatformDatabase: undefined,
    PlatformRecommendation: undefined,
  });

  loadScripts(
    context,
    ["../core/platformDatabase.js", "../core/platformRecommendation.js"],
    __dirname
  );

  return context;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const { PlatformRecommendation } = loadModules();
const { recommendPlatform } = PlatformRecommendation;

function assertValidRecommendation(result, label) {
  assert(result.recommendedPlatform, `${label}: missing recommendedPlatform`);
  assert(result.recommendedPlatformId, `${label}: missing recommendedPlatformId`);
  assert(
    result.confidenceScore >= 0 && result.confidenceScore <= 100,
    `${label}: confidence out of range (${result.confidenceScore})`
  );
  assert(Array.isArray(result.reasons) && result.reasons.length > 0, `${label}: missing reasons`);
  assert(Array.isArray(result.alternatives), `${label}: missing alternatives`);
  assert(result.estimatedSpeed, `${label}: missing estimatedSpeed`);
  assert(result.estimatedCost, `${label}: missing estimatedCost`);
  assert(Array.isArray(result.warnings), `${label}: missing warnings`);
}

const documentTask = recommendPlatform({
  taskType: "Tax",
  complexity: "Large",
  documentAnalysisRequired: true,
  reasoningRequired: true,
});

assertValidRecommendation(documentTask, "document analysis");
assert(
  ["claude", "chatgpt", "gemini"].includes(documentTask.recommendedPlatformId),
  `Expected document-oriented platform, got ${documentTask.recommendedPlatformId}`
);

const codingTask = recommendPlatform({
  taskType: "Programming",
  complexity: "Large",
  codingRequired: true,
  reasoningRequired: true,
});

assertValidRecommendation(codingTask, "coding");
assert(
  codingTask.recommendedPlatformId === "chatgpt",
  `Expected ChatGPT for coding task, got ${codingTask.recommendedPlatformId}`
);
assert(
  codingTask.alternatives.some((entry) => entry.platformId === "cursor"),
  "Expected Cursor as a coding alternative"
);

const researchTask = recommendPlatform({
  taskType: "Research",
  complexity: "Medium",
  researchRequired: true,
  reasoningRequired: true,
});

assertValidRecommendation(researchTask, "research");
assert(
  researchTask.recommendedPlatformId === "claude",
  `Expected Claude for research task, got ${researchTask.recommendedPlatformId}`
);

const imageTask = recommendPlatform({
  taskType: "Tax",
  complexity: "Medium",
  documentAnalysisRequired: true,
  imageRequired: true,
});

assertValidRecommendation(imageTask, "image-related");
assert(
  PlatformRecommendation &&
    documentTask.confidenceScore >= 0 &&
    imageTask.recommendedPlatformId !== "perplexity",
  "Image-required task should not recommend Perplexity"
);
const imagePlatform = loadModules().PlatformDatabase.getPlatformById(
  imageTask.recommendedPlatformId
);
assert(imagePlatform.imageSupport, "Recommended platform must support images");

const lowCostTask = recommendPlatform({
  taskType: "Writing",
  complexity: "Small",
  documentAnalysisRequired: true,
  costPriority: "high",
  speedPriority: "high",
});

assertValidRecommendation(lowCostTask, "low-cost priority");
assert(
  ["low", "medium"].includes(lowCostTask.estimatedCost),
  `Expected lower estimated cost, got ${lowCostTask.estimatedCost}`
);

const incompleteTask = recommendPlatform({});

assertValidRecommendation(incompleteTask, "incomplete input");
assert(
  incompleteTask.confidenceScore <= 55,
  `Expected reduced confidence for incomplete input, got ${incompleteTask.confidenceScore}`
);
assert(
  incompleteTask.warnings.some((warning) => /incomplete/i.test(warning)),
  "Expected incomplete-input warning"
);

const unsuitablePreferred = recommendPlatform({
  taskType: "Programming",
  codingRequired: true,
  preferredPlatform: "perplexity",
});

assertValidRecommendation(unsuitablePreferred, "unsuitable preferred platform");
assert(
  unsuitablePreferred.recommendedPlatformId !== "perplexity",
  "Should not recommend unsuitable preferred platform for coding task"
);

console.log("PASSED — platform recommendation tests completed successfully");
console.log("Document task:", documentTask.recommendedPlatform, documentTask.confidenceScore);
console.log("Coding task:", codingTask.recommendedPlatform, codingTask.confidenceScore);
console.log("Research task:", researchTask.recommendedPlatform, researchTask.confidenceScore);
console.log("Image task:", imageTask.recommendedPlatform, imageTask.confidenceScore);
console.log("Low-cost task:", lowCostTask.recommendedPlatform, lowCostTask.estimatedCost);
console.log("Incomplete task:", incompleteTask.recommendedPlatform, incompleteTask.confidenceScore);
