/**
 * Tests for goal extraction and adaptive intake planning.
 * Run: node tests/goal-extraction.test.js
 */

const path = require("path");
const { createContext, loadScripts } = require("./vm-loader");

function loadModules() {
  const context = createContext({
    TaskUnderstanding: undefined,
    GoalExtraction: undefined,
    AdaptiveIntake: undefined,
  });

  loadScripts(
    context,
    [
      "../core/task-understanding.js",
      "../core/goal-extraction.js",
      "../core/adaptive-intake.js",
    ],
    __dirname
  );

  return context;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function hasKnownField(plan, id, expectedValue) {
  const field = plan.knownFields.find((item) => item.id === id);
  if (!field) return false;
  if (expectedValue === undefined) return true;
  return field.rawValue === expectedValue || field.value === expectedValue;
}

function questionIds(plan) {
  return plan.questions.map((question) => question.id);
}

const { TaskUnderstanding, GoalExtraction, AdaptiveIntake } = loadModules();

const reviewGoal =
  "Review Form 5471 using workpapers and leave comments if amounts do not tie.";
const reviewAnalysis = TaskUnderstanding.analyzeGoal(reviewGoal);
const reviewExtracted = GoalExtraction.extractKnownAnswers(reviewGoal, reviewAnalysis);
const reviewPlan = AdaptiveIntake.buildIntakePlan(reviewAnalysis, reviewGoal);

assert(reviewExtracted.engagementType === "Review", "Expected Review engagement type");
assert(reviewExtracted.availableFiles.includes("Workpapers"), "Expected Workpapers inferred");
assert(reviewExtracted.expectedOutput === "Comments", "Expected Comments output");
assert(
  GoalExtraction.meetsSkipThreshold(reviewExtracted.confidenceByField.engagementType),
  "Expected high confidence for engagement type"
);
assert(hasKnownField(reviewPlan, "taskType", "Tax"), "Expected Tax task type collected");
assert(hasKnownField(reviewPlan, "complexity", "Large"), "Expected Large complexity collected");
assert(hasKnownField(reviewPlan, "filesInvolved", "Yes"), "Expected files required collected");
assert(hasKnownField(reviewPlan, "engagementType", "Review"), "Expected Review collected");
assert(
  hasKnownField(reviewPlan, "availableFiles") &&
    reviewPlan.knownFields.find((field) => field.id === "availableFiles").rawValue.includes(
      "Workpapers"
    ),
  "Expected Workpapers collected"
);
assert(hasKnownField(reviewPlan, "expectedOutput", "Comments"), "Expected Comments collected");
assert(!questionIds(reviewPlan).includes("engagementType"), "Should skip engagement question");
assert(!questionIds(reviewPlan).includes("availableFiles"), "Should skip available files question");
assert(!questionIds(reviewPlan).includes("expectedOutput"), "Should skip expected output question");

const prepareGoal = "Prepare Form 5471 using a trial balance.";
const prepareAnalysis = TaskUnderstanding.analyzeGoal(prepareGoal);
const prepareExtracted = GoalExtraction.extractKnownAnswers(prepareGoal, prepareAnalysis);
const preparePlan = AdaptiveIntake.buildIntakePlan(prepareAnalysis, prepareGoal);

assert(prepareExtracted.engagementType === "Preparation", "Expected Preparation engagement type");
assert(prepareExtracted.availableFiles.includes("Trial Balance"), "Expected Trial Balance inferred");
assert(!questionIds(preparePlan).includes("engagementType"), "Should skip engagement for prepare goal");
assert(!questionIds(preparePlan).includes("availableFiles"), "Should skip files for prepare goal");

const researchGoal = "Research the Subpart F treatment and draft a memo.";
const researchAnalysis = TaskUnderstanding.analyzeGoal(researchGoal);
const researchExtracted = GoalExtraction.extractKnownAnswers(researchGoal, researchAnalysis);
const researchPlan = AdaptiveIntake.buildIntakePlan(researchAnalysis, researchGoal);

assert(researchExtracted.engagementType === "Research", "Expected Research engagement type");
assert(researchExtracted.expectedOutput === "Memo", "Expected Memo output");
assert(!questionIds(researchPlan).includes("engagementType"), "Should skip engagement for research goal");
assert(!questionIds(researchPlan).includes("expectedOutput"), "Should skip output for research goal");

const ambiguousGoal = "Review whether we should prepare Form 5471.";
const ambiguousAnalysis = TaskUnderstanding.analyzeGoal(ambiguousGoal);
const ambiguousExtracted = GoalExtraction.extractKnownAnswers(ambiguousGoal, ambiguousAnalysis);
const ambiguousPlan = AdaptiveIntake.buildIntakePlan(ambiguousAnalysis, ambiguousGoal);

assert(ambiguousExtracted.engagementType === null, "Ambiguous goal should not infer engagement type");
assert(
  ambiguousExtracted.confidenceByField.engagementType < GoalExtraction.FIELD_CONFIDENCE_THRESHOLD,
  "Ambiguous goal should have low engagement confidence"
);
assert(
  questionIds(ambiguousPlan).includes("engagementType"),
  "Ambiguous goal should still ask engagement type"
);

const taxYearGoal = "Review the 2025 Form 5471 workpapers.";
const taxYearAnalysis = TaskUnderstanding.analyzeGoal(taxYearGoal);
const taxYearExtracted = GoalExtraction.extractKnownAnswers(taxYearGoal, taxYearAnalysis);
const taxYearPlan = AdaptiveIntake.buildIntakePlan(taxYearAnalysis, taxYearGoal);

assert(taxYearExtracted.taxYear === "2025", "Expected 2025 tax year");
assert(hasKnownField(taxYearPlan, "taxYear", "2025"), "Expected tax year in collected fields");
assert(
  GoalExtraction.meetsSkipThreshold(taxYearExtracted.confidenceByField.taxYear),
  "Expected high confidence for tax year"
);

console.log("PASSED — goal extraction and adaptive intake tests completed successfully");
