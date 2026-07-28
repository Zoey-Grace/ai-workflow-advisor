/**
 * Simulates adaptive intake flow by mocking UI modules.
 * Run: node tests/intake-flow.test.js
 */

const path = require("path");
const { createContext, loadScripts } = require("./vm-loader");

const messages = [];
let optionsCallback = null;
let replyCallback = null;
let multiSelectCallback = null;
let lastOptions = [];

const Chat = {
  addMessage(text, role) {
    messages.push({ text, role });
  },
  hideAllInputs() {
    optionsCallback = null;
    replyCallback = null;
    multiSelectCallback = null;
    lastOptions = [];
  },
  showOptions(options, onSelect) {
    lastOptions = options;
    optionsCallback = onSelect;
  },
  showMultiSelect(options, onSubmit) {
    lastOptions = options;
    multiSelectCallback = onSubmit;
  },
  hideOptions() {},
  showReplyInput(onReply) {
    replyCallback = onReply;
  },
  hideReplyInput() {
    replyCallback = null;
  },
};

const WorkflowAnalysisUI = { render() {} };
const RecommendationPromptUI = { start() {} };
const IntakeProgressUI = {
  render() {},
  markCollected() {},
};

function selectOption(option) {
  if (!optionsCallback) {
    throw new Error(`Expected options. Last message: ${JSON.stringify(messages.at(-1))}`);
  }
  optionsCallback(option);
}

function typeAnswer(text) {
  if (!replyCallback) {
    throw new Error(`Expected text input. Last message: ${JSON.stringify(messages.at(-1))}`);
  }
  replyCallback(text);
}

function confirmSelection(selected) {
  if (!multiSelectCallback) {
    throw new Error(`Expected multi-select. Last message: ${JSON.stringify(messages.at(-1))}`);
  }
  multiSelectCallback(selected);
}

function pickOption(preferredOptions = []) {
  for (const preferred of preferredOptions) {
    if (lastOptions.includes(preferred)) return preferred;
  }
  return lastOptions[0];
}

function runIntakeUntilComplete(goal, preferredAnswers = {}, sharedLogs) {
  messages.length = 0;
  const logs = sharedLogs;

  const analysis = TaskUnderstanding.analyzeGoal(goal);
  IntakeEngine.start(goal, analysis);

  let guard = 0;
  while (guard++ < 20 && !logs.some((entry) => entry[0]?.includes?.("collected answers"))) {
    if (optionsCallback) {
      selectOption(pickOption(preferredAnswers.options || []));
      continue;
    }

    if (multiSelectCallback) {
      confirmSelection(preferredAnswers.multiSelect || [lastOptions[0]].filter(Boolean));
      continue;
    }

    if (replyCallback) {
      typeAnswer(preferredAnswers.text || "Complete the requested deliverable accurately.");
      continue;
    }

    break;
  }

  const collected = logs.find((entry) => entry[0]?.includes("collected answers"))?.[1];
  const workflowLog = logs.find((entry) => entry[0] === "Workflow analysis:")?.[1];

  return { collected, workflowLog };
}

const logs = [];

const context = createContext({
  Chat,
  WorkflowAnalysisUI,
  RecommendationPromptUI,
  IntakeProgressUI,
  IntakeEngine: undefined,
  console: {
    log: (...args) => logs.push(args),
  },
});

loadScripts(
  context,
  [
    "../core/task-understanding.js",
    "../core/goal-extraction.js",
    "../core/adaptive-intake.js",
    "../core/workflow-analysis.js",
    "../js/intake-engine.js",
  ],
  __dirname
);

const { IntakeEngine, TaskUnderstanding } = context;

const taxReview = runIntakeUntilComplete(
  "Review Form 5471 using workpapers and leave comments.",
  { options: ["Review", "Comments"], multiSelect: ["Workpapers"] },
  logs
);

logs.length = 0;

const manualTax = runIntakeUntilComplete("I need help with a tax project.", {
  options: ["Tax", "Medium", "Yes", "Review existing work"],
  text: "Identify filing issues",
}, logs);

const errors = [];

if (!taxReview.collected?.goal) {
  errors.push("Expected collected intake answers with goal");
}

if (!taxReview.workflowLog?.domain) {
  errors.push("Expected workflow analysis after intake completion");
}

if (manualTax.collected?.taskType !== "Tax") {
  errors.push(`Expected manual tax intake, got ${JSON.stringify(manualTax.collected)}`);
}

if (errors.length) {
  console.error("FAILED");
  errors.forEach((error) => console.error(" -", error));
  process.exit(1);
}

console.log("PASSED — intake flow tests completed successfully");
console.log("Adaptive tax review answers:", taxReview.collected);
console.log("Manual tax intake answers:", manualTax.collected);
