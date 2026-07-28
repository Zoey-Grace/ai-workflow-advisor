/**
 * Tests for IterativePrompt.generateNextPrompt
 * Run: node tests/iterative-prompt.test.js
 */

const path = require("path");
const { createContext, loadScripts } = require("./vm-loader");

function loadModules() {
  const context = createContext({
    PlatformDatabase: undefined,
    PlatformRecommendation: undefined,
    ModelRecommendation: undefined,
    PromptGeneration: undefined,
    IterativePrompt: undefined,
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

  return context;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const { IterativePrompt } = loadModules();

function createBaseSession() {
  const workflowAnalysis = {
    originalGoal: "Review Form 5471 using workpapers and leave comments if amounts do not tie.",
    domain: "Tax",
    taskSummary: "Review a Form 5471 against supporting workpapers and document discrepancies.",
    primaryObjective: "Determine whether the reported amounts agree to the supporting workpapers and leave review comments for exceptions.",
    engagementType: "Review",
    complexity: "Large",
    availableInputs: ["Workpapers", "Tax Return"],
    expectedOutput: "Comments",
    recommendedWorkflowType: "Document Review and Reconciliation",
    missingInformation: ["Tax year"],
  };

  return {
    sessionId: "test-session-1",
    userGoal: workflowAnalysis.originalGoal,
    workflowAnalysis,
    promptHistory: [],
    responseHistory: [],
    feedbackHistory: [],
    currentStep: 0,
    taskStatus: "inProgress",
  };
}

function assertValidResult(result, label) {
  assert(result.nextPrompt, `${label}: missing nextPrompt`);
  assert(typeof result.currentStep === "number", `${label}: missing currentStep`);
  assert(result.taskStatus, `${label}: missing taskStatus`);
  assert(Array.isArray(result.reasons), `${label}: missing reasons`);
  assert(Array.isArray(result.missingInformation), `${label}: missing missingInformation`);
  assert(Array.isArray(result.warnings), `${label}: missing warnings`);
  assert(typeof result.shouldContinue === "boolean", `${label}: missing shouldContinue`);
}

const initial = IterativePrompt.generateNextPrompt(createBaseSession(), "", null);
assertValidResult(initial, "initial prompt");
assert(initial.currentStep === 1, "Expected step 1 after initial prompt");
assert(initial.taskStatus === "waitingForUser", "Expected waitingForUser after initial prompt");
assert(initial.shouldContinue === true, "Expected iteration to continue after initial prompt");

const session = createBaseSession();
const first = IterativePrompt.generateNextPrompt(session, "", null);
const satisfactoryResponse = [
  "Review comments for Form 5471:",
  "Issue 1: Workpaper total does not tie to return amount.",
  "Finding: Supporting schedule missing for line 16.",
  "Recommendation: Request corrected workpaper before final sign-off.",
  "The review addresses the user goal to review Form 5471 workpapers and leave comments.",
].join("\n");

const satisfactory = IterativePrompt.generateNextPrompt(session, satisfactoryResponse, {
  type: "satisfactory",
});
assertValidResult(satisfactory, "satisfactory response");
assert(satisfactory.taskStatus === "complete", "Expected complete status");
assert(satisfactory.shouldContinue === false, "Expected iteration to stop");
assert(session.responseHistory.length === 1, "Expected response history to be preserved");

const detailSession = createBaseSession();
IterativePrompt.generateNextPrompt(detailSession, "", null);
const detail = IterativePrompt.generateNextPrompt(
  detailSession,
  "Brief summary only.",
  { type: "needsMoreDetail" }
);
assertValidResult(detail, "needs more detail");
assert(/Refine the prior response/i.test(detail.nextPrompt), "Expected refinement prompt");
assert(detail.shouldContinue === true, "Expected iteration to continue");

const wrongDirectionSession = createBaseSession();
IterativePrompt.generateNextPrompt(wrongDirectionSession, "", null);
const wrongDirection = IterativePrompt.generateNextPrompt(
  wrongDirectionSession,
  "You should prepare a marketing plan instead.",
  { type: "incorrectDirection" }
);
assertValidResult(wrongDirection, "incorrect direction");
assert(/Correction Request/i.test(wrongDirection.nextPrompt), "Expected correction prompt");

const missingInfoSession = createBaseSession();
IterativePrompt.generateNextPrompt(missingInfoSession, "", null);
const missingInfo = IterativePrompt.generateNextPrompt(
  missingInfoSession,
  "Please provide the tax year before I can complete this review.",
  { type: "missingInformation" }
);
assertValidResult(missingInfo, "missing information");
assert(missingInfo.taskStatus === "needsClarification", "Expected needsClarification status");
assert(/Clarification Needed/i.test(missingInfo.nextPrompt), "Expected clarification prompt");

const revisionSession = createBaseSession();
IterativePrompt.generateNextPrompt(revisionSession, "", null);
const revision = IterativePrompt.generateNextPrompt(
  revisionSession,
  "Some findings were listed but not in comment format.",
  { type: "needsRevision", customFeedback: "Format each item as a review comment." }
);
assertValidResult(revision, "needs revision");
assert(/Revision Request/i.test(revision.nextPrompt), "Expected revision prompt");

const completionSession = createBaseSession();
IterativePrompt.generateNextPrompt(completionSession, "", null);
const completion = IterativePrompt.generateNextPrompt(
  completionSession,
  [
    "Review comments:",
    "Issue: Amount mismatch identified.",
    "Finding: Workpaper total differs from return.",
    "Recommendation: Document exception and request support.",
    "This review addresses the Form 5471 workpaper review goal in comment format.",
  ].join("\n"),
  { type: "satisfactory" }
);
assert(completion.taskStatus === "complete", "Expected task completion");

const incomplete = IterativePrompt.generateNextPrompt({}, "", null);
assertValidResult(incomplete, "incomplete session");
assert(
  incomplete.warnings.some((warning) => /incomplete/i.test(warning)),
  "Expected incomplete session warning"
);

console.log("PASSED — iterative prompt tests completed successfully");
console.log("Initial step:", initial.currentStep, initial.taskStatus);
console.log("Satisfactory status:", satisfactory.taskStatus, satisfactory.shouldContinue);
console.log("Missing info status:", missingInfo.taskStatus);
console.log("History length:", session.promptHistory.length, session.responseHistory.length);
