const AdaptiveIntake = (() => {
  const CONFIDENCE_THRESHOLD = 70;

  const FIELD_LABELS = {
    taskType: "Task Type",
    complexity: "Complexity",
    filesInvolved: "Files Required",
    outcome: "Outcome",
    helpNeeded: "Help Needed",
    engagementType: "Engagement Type",
    availableFiles: "Available Files",
    expectedOutput: "Expected Output",
    taxYear: "Tax Year",
    projectScope: "Project Scope",
    deliverableType: "Deliverable Type",
  };

  const STANDARD_QUESTIONS = {
    taskType: {
      id: "taskType",
      question: "What type of task is this?",
      type: "buttons",
      options: ["Tax", "Legal", "Research", "Writing", "Programming", "Other"],
      otherFollowUp: {
        text: "Please briefly describe the task type.",
        field: "taskTypeDescription",
      },
    },
    outcome: {
      id: "outcome",
      question: "What outcome are you trying to achieve?",
      type: "text",
    },
    complexity: {
      id: "complexity",
      question: "How large or complex is the work?",
      type: "buttons",
      options: ["Small", "Medium", "Large", "Not sure"],
    },
    filesInvolved: {
      id: "filesInvolved",
      question: "Are there any files involved?",
      type: "buttons",
      options: ["Yes", "No", "Not sure"],
    },
    helpNeeded: {
      id: "helpNeeded",
      question: "What kind of help do you need?",
      type: "buttons",
      options: [
        "Review existing work",
        "Create something new",
        "Research and analyze",
        "Fix a problem",
        "Not sure",
      ],
    },
  };

  const DOMAIN_QUESTIONS = {
    Tax: [
      {
        id: "engagementType",
        question: "Is this a Review, Preparation, or Research engagement?",
        type: "buttons",
        options: ["Review", "Preparation", "Research"],
      },
      {
        id: "availableFiles",
        question: "Which files do you currently have?",
        type: "multi-select",
        options: [
          "Tax Return",
          "Workpapers",
          "Trial Balance",
          "Prior Year Return",
          "Financial Statements",
          "Other",
        ],
      },
      {
        id: "expectedOutput",
        question: "What would you like the final output to be?",
        type: "buttons",
        options: ["Comments", "Completed Return", "Memo", "Checklist", "Workflow"],
      },
    ],
    Legal: [
      {
        id: "engagementType",
        question: "What type of legal work is this?",
        type: "buttons",
        options: ["Contract Review", "Drafting", "Research", "Litigation Support"],
      },
      {
        id: "availableFiles",
        question: "Which documents do you currently have?",
        type: "multi-select",
        options: ["Contract", "Agreement", "Correspondence", "Court Filing", "Other"],
      },
      {
        id: "expectedOutput",
        question: "What would you like the final output to be?",
        type: "buttons",
        options: ["Memo", "Redline", "Checklist", "Summary", "Workflow"],
      },
    ],
    Programming: [
      {
        id: "projectScope",
        question: "What is the scope of this project?",
        type: "buttons",
        options: ["Bug fix", "New feature", "Refactor", "Full application"],
      },
      {
        id: "availableFiles",
        question: "Which project assets do you currently have?",
        type: "multi-select",
        options: ["Codebase", "Design specs", "API docs", "Tests", "Other"],
      },
      {
        id: "expectedOutput",
        question: "What would you like the final output to be?",
        type: "buttons",
        options: ["Working code", "Documentation", "Test suite", "Architecture plan", "Workflow"],
      },
    ],
    Research: [
      {
        id: "engagementType",
        question: "What type of research is this?",
        type: "buttons",
        options: ["Literature review", "Market research", "Data analysis", "Summary"],
      },
      {
        id: "availableFiles",
        question: "Which source materials do you have?",
        type: "multi-select",
        options: ["Papers", "Reports", "Datasets", "Notes", "Other"],
      },
      {
        id: "expectedOutput",
        question: "What would you like the final output to be?",
        type: "buttons",
        options: ["Summary", "Report", "Memo", "Annotated bibliography", "Workflow"],
      },
    ],
    Writing: [
      {
        id: "deliverableType",
        question: "What are you writing?",
        type: "buttons",
        options: ["Article", "Blog post", "Report", "Essay", "Other"],
      },
      {
        id: "availableFiles",
        question: "Which materials do you currently have?",
        type: "multi-select",
        options: ["Outline", "Draft", "Research notes", "Reference docs", "Other"],
      },
      {
        id: "expectedOutput",
        question: "What would you like the final output to be?",
        type: "buttons",
        options: ["Polished draft", "Outline", "Edit suggestions", "Summary", "Workflow"],
      },
    ],
  };

  function normalizeConfidence(confidence) {
    if (confidence == null) return 0;
    return confidence <= 1 ? Math.round(confidence * 100) : confidence;
  }

  function isConfident(taskUnderstanding) {
    return normalizeConfidence(taskUnderstanding.confidence) >= CONFIDENCE_THRESHOLD;
  }

  function isKnownValue(value) {
    return Boolean(value) && value !== "Not sure" && value !== "Unknown";
  }

  function formatKnownField(id, value) {
    return {
      id,
      label: FIELD_LABELS[id] || id,
      value: GoalExtraction.formatFieldValue(value),
      rawValue: value,
    };
  }

  function getKnownFieldsFromUnderstanding(taskUnderstanding) {
    const knownFields = [];

    if (!isConfident(taskUnderstanding)) {
      return knownFields;
    }

    if (isKnownValue(taskUnderstanding.suggestedTaskType)) {
      knownFields.push(formatKnownField("taskType", taskUnderstanding.suggestedTaskType));
    }

    if (isKnownValue(taskUnderstanding.suggestedComplexity)) {
      knownFields.push(formatKnownField("complexity", taskUnderstanding.suggestedComplexity));
    }

    if (isKnownValue(taskUnderstanding.suggestedFileRequirement)) {
      knownFields.push(formatKnownField("filesInvolved", taskUnderstanding.suggestedFileRequirement));
    }

    return knownFields;
  }

  function getKnownFieldsFromGoal(originalGoal, taskUnderstanding) {
    const extracted = GoalExtraction.extractKnownAnswers(originalGoal, taskUnderstanding);
    const knownFields = [];

    if (
      GoalExtraction.meetsSkipThreshold(extracted.confidenceByField.engagementType) &&
      extracted.engagementType
    ) {
      knownFields.push(formatKnownField("engagementType", extracted.engagementType));
    }

    if (
      GoalExtraction.meetsSkipThreshold(extracted.confidenceByField.availableFiles) &&
      extracted.availableFiles.length > 0
    ) {
      knownFields.push(formatKnownField("availableFiles", extracted.availableFiles));
    }

    if (
      GoalExtraction.meetsSkipThreshold(extracted.confidenceByField.expectedOutput) &&
      extracted.expectedOutput
    ) {
      knownFields.push(formatKnownField("expectedOutput", extracted.expectedOutput));
    }

    if (GoalExtraction.meetsSkipThreshold(extracted.confidenceByField.taxYear) && extracted.taxYear) {
      knownFields.push(formatKnownField("taxYear", extracted.taxYear));
    }

    return { extracted, knownFields };
  }

  function mergeKnownFields(taskUnderstanding, originalGoal) {
    const understandingFields = getKnownFieldsFromUnderstanding(taskUnderstanding);
    const { extracted, knownFields: goalFields } = getKnownFieldsFromGoal(
      originalGoal,
      taskUnderstanding
    );

    const merged = new Map();

    [...understandingFields, ...goalFields].forEach((field) => {
      merged.set(field.id, field);
    });

    return {
      extracted,
      knownFields: [...merged.values()],
    };
  }

  function getFallbackQuestions(knownIds) {
    const fallback = [];

    if (!knownIds.has("taskType")) {
      fallback.push({ ...STANDARD_QUESTIONS.taskType });
    }

    if (!knownIds.has("complexity")) {
      fallback.push({ ...STANDARD_QUESTIONS.complexity });
    }

    if (!knownIds.has("filesInvolved")) {
      fallback.push({ ...STANDARD_QUESTIONS.filesInvolved });
    }

    return fallback;
  }

  function getGenericQuestions() {
    return [{ ...STANDARD_QUESTIONS.outcome }, { ...STANDARD_QUESTIONS.helpNeeded }];
  }

  function getDomainQuestions(domain, knownIds) {
    return (DOMAIN_QUESTIONS[domain] || [])
      .map((question) => ({ ...question }))
      .filter((question) => !knownIds.has(question.id));
  }

  function buildIntakePlan(taskUnderstanding = {}, originalGoal = "") {
    // FUTURE AI INTEGRATION:
    // Replace this rule-based planner with an LLM-generated intake plan, e.g.:
    //   const response = await fetch("/api/intake-plan", {
    //     method: "POST",
    //     body: JSON.stringify({ taskUnderstanding, originalGoal }),
    //   });
    //   return response.json();
    // Preserve the { knownFields, questions, extracted } return shape.

    const { extracted, knownFields } = mergeKnownFields(taskUnderstanding, originalGoal);
    const knownIds = new Set(knownFields.map((field) => field.id));
    const domain = taskUnderstanding.detectedDomain;
    const questions = [];

    questions.push(...getFallbackQuestions(knownIds));

    if (domain && domain !== "Unknown" && isConfident(taskUnderstanding)) {
      questions.push(...getDomainQuestions(domain, knownIds));
    } else {
      questions.push(...getGenericQuestions().filter((question) => !knownIds.has(question.id)));
    }

    return {
      extracted,
      knownFields,
      questions: questions.map((question) => ({
        ...question,
        label: FIELD_LABELS[question.id] || question.id,
      })),
    };
  }

  function getQuestionLabel(questionId) {
    return FIELD_LABELS[questionId] || questionId;
  }

  function formatProgressLabel(field) {
    return `${field.label}: ${field.value}`;
  }

  return {
    buildIntakePlan,
    mergeKnownFields,
    getQuestionLabel,
    formatProgressLabel,
    CONFIDENCE_THRESHOLD,
  };
})();
