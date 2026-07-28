const GoalExtraction = (() => {
  const FIELD_CONFIDENCE_THRESHOLD = 0.8;

  const ENGAGEMENT_SIGNALS = {
    Review: [
      /review form \d+/i,
      /review the return/i,
      /check the workpaper/i,
      /verify amounts/i,
      /\breview\b/i,
      /\bcheck\b/i,
      /\bverify\b/i,
    ],
    Preparation: [
      /prepare form \d+/i,
      /complete the return/i,
      /draft the filing/i,
      /\bprepare\b/i,
    ],
    Research: [
      /\bresearch\b/i,
      /analyze the tax treatment/i,
      /find authority/i,
    ],
  };

  const FILE_SIGNALS = [
    { label: "Workpapers", patterns: [/\bworkpapers?\b/i, /\bwp\b/i] },
    { label: "Prior Year Return", patterns: [/prior[- ]year return/i] },
    { label: "Trial Balance", patterns: [/trial balance/i, /\btb\b/i] },
    { label: "Financial Statements", patterns: [/financial statements/i, /\bfinancials\b/i] },
  ];

  const OUTPUT_SIGNALS = [
    {
      value: "Comments",
      patterns: [/leave comments/i, /add comments/i, /review comments/i, /comment on differences/i],
    },
    {
      value: "Completed Return",
      patterns: [/complete the return/i, /prepare the return/i],
    },
    {
      value: "Memo",
      patterns: [/\bmemo\b/i, /memorandum/i],
    },
  ];

  function normalizeGoal(goal) {
    return goal.trim().toLowerCase();
  }

  function detectEngagementType(normalizedGoal) {
    const matchedCategories = Object.entries(ENGAGEMENT_SIGNALS)
      .filter(([, patterns]) => patterns.some((pattern) => pattern.test(normalizedGoal)))
      .map(([type]) => type);

    if (matchedCategories.length === 0) {
      return { value: null, confidence: 0 };
    }

    if (matchedCategories.length > 1) {
      return { value: null, confidence: 0 };
    }

    return { value: matchedCategories[0], confidence: 0.9 };
  }

  function detectAvailableFiles(normalizedGoal) {
    const files = FILE_SIGNALS.filter(({ patterns }) =>
      patterns.some((pattern) => pattern.test(normalizedGoal))
    ).map(({ label }) => label);

    if (files.length === 0) {
      return { value: [], confidence: 0 };
    }

    return {
      value: files,
      confidence: Math.min(0.95, 0.82 + files.length * 0.04),
    };
  }

  function detectExpectedOutput(normalizedGoal) {
    const matchedOutputs = OUTPUT_SIGNALS.filter(({ patterns }) =>
      patterns.some((pattern) => pattern.test(normalizedGoal))
    ).map(({ value }) => value);

    if (matchedOutputs.length === 0) {
      return { value: null, confidence: 0 };
    }

    const uniqueOutputs = [...new Set(matchedOutputs)];
    if (uniqueOutputs.length > 1) {
      return { value: null, confidence: 0 };
    }

    return { value: uniqueOutputs[0], confidence: 0.88 };
  }

  function detectTaxYear(normalizedGoal) {
    const match = normalizedGoal.match(/\b(20\d{2})\b/);
    if (!match) {
      return { value: null, confidence: 0 };
    }

    return { value: match[1], confidence: 0.85 };
  }

  function extractKnownAnswers(originalGoal, taskUnderstanding) {
    // FUTURE AI INTEGRATION:
    // Replace this rule-based extractor with an LLM structured-output call, e.g.:
    //   const response = await fetch("/api/extract-known-answers", {
    //     method: "POST",
    //     body: JSON.stringify({ originalGoal, taskUnderstanding }),
    //   });
    //   return response.json();
    // Preserve the return shape so adaptive intake and progress UI remain unchanged.

    void taskUnderstanding;

    const normalizedGoal = normalizeGoal(originalGoal);
    const engagement = detectEngagementType(normalizedGoal);
    const files = detectAvailableFiles(normalizedGoal);
    const output = detectExpectedOutput(normalizedGoal);
    const taxYear = detectTaxYear(normalizedGoal);

    return {
      engagementType: engagement.value,
      availableFiles: files.value,
      expectedOutput: output.value,
      taxYear: taxYear.value,
      confidenceByField: {
        engagementType: engagement.confidence,
        availableFiles: files.confidence,
        expectedOutput: output.confidence,
        taxYear: taxYear.confidence,
      },
    };
  }

  function meetsSkipThreshold(confidence) {
    return confidence >= FIELD_CONFIDENCE_THRESHOLD;
  }

  function formatFieldValue(value) {
    if (Array.isArray(value)) {
      return value.join(", ");
    }

    return String(value);
  }

  return {
    extractKnownAnswers,
    meetsSkipThreshold,
    formatFieldValue,
    FIELD_CONFIDENCE_THRESHOLD,
  };
})();
