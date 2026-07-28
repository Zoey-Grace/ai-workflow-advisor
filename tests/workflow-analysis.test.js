/**
 * Tests for WorkflowAnalysis.analyzeWorkflow
 * Run: node tests/workflow-analysis.test.js
 */

const path = require("path");
const { createContext, loadScript } = require("./vm-loader");

function loadModules() {
  const context = createContext({ WorkflowAnalysis: undefined });
  loadScript(context, path.join(__dirname, "../core/workflow-analysis.js"));
  return context;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const { WorkflowAnalysis } = loadModules();

function assertScoreInRange(score) {
  assert(score >= 0 && score <= 100, `Score out of range: ${score}`);
}

const taxReview = WorkflowAnalysis.analyzeWorkflow({
  originalGoal: "Review Form 5471 using workpapers and leave comments if amounts do not tie.",
  taskUnderstanding: {
    detectedDomain: "Tax",
    confidence: 0.79,
    detectedKeywords: ["5471", "workpaper"],
    suggestedTaskType: "Tax",
    suggestedComplexity: "Large",
    suggestedFileRequirement: "Yes",
  },
  intakeAnswers: {
    engagementType: "Review",
    availableFiles: ["Tax Return", "Workpapers", "Prior Year Return"],
    expectedOutput: "Comments",
    deadline: "Not specified",
  },
});

assertScoreInRange(taxReview.readinessScore);
assert(taxReview.domain === "Tax", "Expected Tax domain");
assert(taxReview.engagementType === "Review", "Expected Review engagement");
assert(taxReview.recommendedWorkflowType === "Document Review and Reconciliation", "Expected document review workflow");
assert(taxReview.requiredCapabilities.length >= 3, "Expected tax review capabilities");
assert(taxReview.missingInformation.includes("Tax year"), "Expected missing tax year");
assert(taxReview.readinessScore >= 70, "Expected high readiness for complete tax review");
assert(taxReview.readinessStatus === "Ready for Workflow Planning", "Expected ready status");

const programmingTask = WorkflowAnalysis.analyzeWorkflow({
  originalGoal: "Build a React dashboard with Node API integration.",
  taskUnderstanding: {
    detectedDomain: "Programming",
    confidence: 0.82,
    suggestedTaskType: "Programming",
    suggestedComplexity: "Large",
    suggestedFileRequirement: "Not sure",
  },
  intakeAnswers: {
    projectScope: "New feature",
    availableFiles: ["Codebase", "API docs"],
    expectedOutput: "Working code",
    deadline: "2026-08-15",
  },
});

assertScoreInRange(programmingTask.readinessScore);
assert(programmingTask.domain === "Programming", "Expected Programming domain");
assert(programmingTask.recommendedWorkflowType === "Software Development", "Expected software workflow");
assert(programmingTask.missingInformation.includes("Technology stack"), "Expected missing technology stack");
assert(programmingTask.readinessScore >= 40, "Expected at least partial readiness");

const researchTask = WorkflowAnalysis.analyzeWorkflow({
  originalGoal: "Research the Subpart F treatment and draft a memo.",
  taskUnderstanding: {
    detectedDomain: "Research",
    confidence: 0.76,
    suggestedTaskType: "Research",
    suggestedComplexity: "Medium",
    suggestedFileRequirement: "Not sure",
  },
  intakeAnswers: {
    engagementType: "Research",
    availableFiles: ["Reports", "Notes"],
    expectedOutput: "Memo",
  },
});

assertScoreInRange(researchTask.readinessScore);
assert(researchTask.recommendedWorkflowType === "Research and Synthesis", "Expected research workflow");
assert(researchTask.expectedOutput === "Memo", "Expected memo output");
assert(researchTask.missingInformation.length > 0, "Expected some missing research information");

const sparseTask = WorkflowAnalysis.analyzeWorkflow({
  originalGoal: "Help me with a project.",
  taskUnderstanding: {
    detectedDomain: "Unknown",
    confidence: 0,
    suggestedTaskType: null,
    suggestedComplexity: "Not sure",
    suggestedFileRequirement: "Not sure",
  },
  intakeAnswers: {},
});

assertScoreInRange(sparseTask.readinessScore);
assert(sparseTask.readinessScore <= 39, "Expected low readiness for sparse task");
assert(sparseTask.readinessStatus === "More Information Required", "Expected more information status");
assert(sparseTask.recommendedWorkflowType === "General Task Planning", "Expected general workflow");

console.log("PASSED — workflow analysis tests completed successfully");
console.log("Tax review readiness:", taxReview.readinessScore);
console.log("Programming readiness:", programmingTask.readinessScore);
console.log("Research readiness:", researchTask.readinessScore);
console.log("Sparse task readiness:", sparseTask.readinessScore);
