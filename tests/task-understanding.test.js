/**
 * Unit tests for TaskUnderstanding.analyzeGoal
 * Run: node tests/task-understanding.test.js
 */

const path = require("path");
const { createContext, loadScript } = require("./vm-loader");

const context = createContext();
loadScript(context, path.join(__dirname, "../core/task-understanding.js"));

const { TaskUnderstanding } = context;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const taxGoal =
  "Review Form 1120 and 5471 workpapers including K-2, K-3, GILTI, and Subpart F compliance.";
const taxAnalysis = TaskUnderstanding.analyzeGoal(taxGoal);

assert(taxAnalysis.detectedDomain === "Tax", "Expected Tax domain");
assert(taxAnalysis.confidence >= 70, "Expected high confidence for tax goal");
assert(taxAnalysis.suggestedTaskType === "Tax", "Expected suggested task type Tax");
assert(taxAnalysis.suggestedComplexity === "Large", "Expected Large complexity");
assert(taxAnalysis.suggestedFileRequirement === "Yes", "Expected files required");
assert(taxAnalysis.detectedKeywords.length >= 2, "Expected multiple detected keywords");
assert(
  taxAnalysis.reasoning.includes("international tax compliance"),
  "Expected international tax reasoning"
);

const legalAnalysis = TaskUnderstanding.analyzeGoal("Review the contract agreement before lawsuit.");
assert(legalAnalysis.detectedDomain === "Legal", "Expected Legal domain");
assert(legalAnalysis.suggestedTaskType === "Legal", "Expected Legal task type");

const programmingAnalysis = TaskUnderstanding.analyzeGoal("Build a React app with Node and JavaScript.");
assert(programmingAnalysis.detectedDomain === "Programming", "Expected Programming domain");

const unknownAnalysis = TaskUnderstanding.analyzeGoal("Help me plan my day.");
assert(unknownAnalysis.detectedDomain === "Unknown", "Expected Unknown domain");
assert(unknownAnalysis.confidence === 0, "Expected zero confidence");

assert(
  TaskUnderstanding.getPreselection("taskType", taxAnalysis) === "Tax",
  "Expected Tax preselection at high confidence"
);
assert(
  TaskUnderstanding.getPreselection("taskType", unknownAnalysis) === null,
  "Expected no preselection at low confidence"
);

console.log("PASSED — task understanding tests completed successfully");
console.log("Sample tax analysis:", taxAnalysis);
