/**
 * Tests for PromptGeneration.generatePrompt
 * Run: node tests/prompt-generation.test.js
 */

const path = require("path");
const { createContext, loadScripts } = require("./vm-loader");

function loadModules() {
  const context = createContext({
    PlatformDatabase: undefined,
    PlatformRecommendation: undefined,
    ModelRecommendation: undefined,
    PromptGeneration: undefined,
  });

  loadScripts(
    context,
    [
      "../core/platformDatabase.js",
      "../core/platformRecommendation.js",
      "../core/modelRecommendation.js",
      "../core/promptGeneration.js",
    ],
    __dirname
  );

  return context;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const modules = loadModules();
const { PlatformRecommendation, ModelRecommendation, PromptGeneration } = modules;

function generate(workflowAnalysis) {
  const platformRecommendation = PlatformRecommendation.recommendPlatform(workflowAnalysis);
  const modelRecommendation = ModelRecommendation.recommendModel(
    workflowAnalysis,
    platformRecommendation
  );
  return PromptGeneration.generatePrompt(
    workflowAnalysis,
    platformRecommendation,
    modelRecommendation
  );
}

function assertValidPrompt(result, label) {
  assert(result.generatedPrompt, `${label}: missing generatedPrompt`);
  assert(result.platformId, `${label}: missing platformId`);
  assert(result.modelId, `${label}: missing modelId`);
  assert(Array.isArray(result.promptStructure) && result.promptStructure.length > 0, `${label}: missing promptStructure`);
  assert(Array.isArray(result.assumptions), `${label}: missing assumptions`);
  assert(Array.isArray(result.missingInformation), `${label}: missing missingInformation`);
  assert(Array.isArray(result.warnings), `${label}: missing warnings`);
  assert(result.promptInputs, `${label}: missing promptInputs`);
}

function assertSections(result, sections) {
  sections.forEach((section) => {
    assert(
      result.promptStructure.includes(section),
      `Expected prompt section "${section}" in ${result.promptStructure.join(", ")}`
    );
    assert(
      result.generatedPrompt.includes(`## ${section}`),
      `Expected generated prompt to include section "${section}"`
    );
  });
}

const documentReview = generate({
  originalGoal: "Review Form 5471 using workpapers and leave comments if amounts do not tie.",
  taskType: "Tax",
  domain: "Tax",
  taskSummary: "Review a Form 5471 against supporting workpapers and document discrepancies.",
  primaryObjective: "Determine whether the reported amounts agree to the supporting workpapers and leave review comments for exceptions.",
  engagementType: "Review",
  complexity: "Large",
  availableInputs: ["Workpapers", "Tax Return"],
  expectedOutput: "Comments",
  recommendedWorkflowType: "Document Review and Reconciliation",
  requiredCapabilities: ["Document review", "Workpaper reconciliation"],
  missingInformation: ["Tax year", "Entity name"],
});

assertValidPrompt(documentReview, "document review");
assertSections(documentReview, ["Role", "Objective", "Required Output Format", "Quality Checks"]);
assert(documentReview.generatedPrompt.includes("Do not invent facts"), "Expected no-fabrication constraint");
assert(documentReview.promptInputs.recommendedPromptStyle.length > 0, "Expected platform prompt style");

const codingTask = generate({
  originalGoal: "Implement a Node API endpoint for user authentication.",
  taskType: "Programming",
  domain: "Programming",
  taskSummary: "Develop or improve a software solution based on the stated technical requirements.",
  primaryObjective: "Implement the requested feature with validation and clear next steps.",
  complexity: "Large",
  codingRequired: true,
  availableInputs: ["Codebase", "API docs"],
  expectedOutput: "Working code",
  recommendedWorkflowType: "Software Development",
});

assertValidPrompt(codingTask, "coding");
assert(codingTask.platformId === "chatgpt", `Expected ChatGPT platform, got ${codingTask.platformId}`);

const researchTask = generate({
  originalGoal: "Research the Subpart F treatment and draft a memo.",
  taskType: "Research",
  domain: "Research",
  taskSummary: "Investigate the stated issue and synthesize findings into a structured analytical output.",
  primaryObjective: "Analyze the relevant issue and summarize actionable conclusions.",
  engagementType: "Research",
  complexity: "Medium",
  researchRequired: true,
  expectedOutput: "Memo",
  recommendedWorkflowType: "Research and Synthesis",
});

assertValidPrompt(researchTask, "research");
assert(researchTask.generatedPrompt.includes("memo"), "Expected memo output format guidance");

const writingTask = generate({
  originalGoal: "Draft a client-facing summary of the review findings.",
  taskType: "Writing",
  domain: "Writing",
  taskSummary: "Produce or refine written content aligned with the requested deliverable.",
  primaryObjective: "Create a clear written summary for the intended audience.",
  complexity: "Medium",
  expectedOutput: "Summary",
  recommendedWorkflowType: "Drafting and Revision",
});

assertValidPrompt(writingTask, "writing");
assert(
  writingTask.assumptions.some((item) => /Audience was not specified/i.test(item)),
  "Expected audience assumption when not provided"
);

const imageTask = generate({
  originalGoal: "Review scanned workpapers and identify discrepancies.",
  taskType: "Tax",
  domain: "Tax",
  taskSummary: "Review provided materials and document discrepancies.",
  primaryObjective: "Identify exceptions visible in the supplied materials.",
  complexity: "Medium",
  imageRequired: true,
  documentAnalysisRequired: true,
  availableInputs: ["Workpapers"],
  expectedOutput: "Comments",
});

assertValidPrompt(imageTask, "image-related");
const imagePlatform = modules.PlatformDatabase.getPlatformById(imageTask.platformId);
assert(imagePlatform.imageSupport, "Expected image-capable platform");

const incompleteTask = PromptGeneration.generatePrompt({}, null, null);

assertValidPrompt(incompleteTask, "incomplete input");
assert(
  incompleteTask.warnings.length > 0,
  "Expected warnings for incomplete prompt generation input"
);
assert(
  incompleteTask.missingInformation.length > 0,
  "Expected missing information list for incomplete input"
);
assert(
  incompleteTask.generatedPrompt.includes("Do not invent facts"),
  "Expected conservative constraint even for incomplete input"
);

console.log("PASSED — prompt generation tests completed successfully");
console.log("Document review platform:", documentReview.platformId, documentReview.modelId);
console.log("Coding platform:", codingTask.platformId, codingTask.modelId);
console.log("Research platform:", researchTask.platformId, researchTask.modelId);
console.log("Writing assumptions:", writingTask.assumptions.length);
console.log("Incomplete warnings:", incompleteTask.warnings.length);
