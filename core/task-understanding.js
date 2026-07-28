const TaskUnderstanding = (() => {
  // Threshold above which intake choice questions are preselected.
  const HIGH_CONFIDENCE_THRESHOLD = 70;

  const DOMAIN_RULES = [
    {
      domain: "Tax",
      taskType: "Tax",
      keywords: [
        "5471",
        "1120",
        "k-2",
        "k-3",
        "gilti",
        "subpart f",
        "international tax",
        "form 1120",
        "form 5471",
        "workpaper",
      ],
    },
    {
      domain: "Legal",
      taskType: "Legal",
      keywords: ["contract", "agreement", "lawsuit", "litigation", "legal"],
    },
    {
      domain: "Programming",
      taskType: "Programming",
      keywords: ["python", "javascript", "react", "node", "typescript", "api", "code"],
    },
    {
      domain: "Research",
      taskType: "Research",
      keywords: ["research", "paper", "summary", "literature", "study"],
    },
    {
      domain: "Writing",
      taskType: "Writing",
      keywords: ["write", "writing", "article", "blog", "essay", "draft"],
    },
  ];

  const FILE_SIGNALS = ["file", "document", "upload", "pdf", "spreadsheet", "workpaper", "form"];
  const COMPLEXITY_SIGNALS = {
    large: ["multiple", "complex", "comprehensive", "international", "compliance", "review"],
    small: ["quick", "simple", "brief", "short"],
  };

  function normalize(text) {
    return text.toLowerCase();
  }

  function findMatches(goal, keywords) {
    const normalizedGoal = normalize(goal);
    return keywords.filter((keyword) => normalizedGoal.includes(normalize(keyword)));
  }

  function scoreDomains(goal) {
    return DOMAIN_RULES.map((rule) => {
      const matched = findMatches(goal, rule.keywords);
      return { ...rule, matched, score: matched.length };
    }).sort((a, b) => b.score - a.score);
  }

  function calculateConfidence(topMatch) {
    if (!topMatch || topMatch.score === 0) return 0;
    return Math.min(95, 55 + topMatch.score * 12);
  }

  function inferComplexity(goal, matchedKeywords) {
    const normalizedGoal = normalize(goal);

    if (
      matchedKeywords.length >= 3 ||
      COMPLEXITY_SIGNALS.large.some((signal) => normalizedGoal.includes(signal))
    ) {
      return "Large";
    }

    if (COMPLEXITY_SIGNALS.small.some((signal) => normalizedGoal.includes(signal))) {
      return "Small";
    }

    if (matchedKeywords.length >= 1) {
      return "Medium";
    }

    return "Not sure";
  }

  function inferFileRequirement(goal, domain) {
    const normalizedGoal = normalize(goal);
    const hasFileSignal = FILE_SIGNALS.some((signal) => normalizedGoal.includes(signal));

    if (hasFileSignal || domain === "Tax" || domain === "Legal") {
      return "Yes";
    }

    if (domain === "Research" || domain === "Writing") {
      return "Not sure";
    }

    return "Not sure";
  }

  function buildReasoning(domain, matchedKeywords) {
    if (matchedKeywords.length === 0) {
      return "No strong domain signals were detected in the goal text.";
    }

    if (domain === "Tax" && matchedKeywords.length >= 2) {
      return "The goal contains multiple international tax compliance terms.";
    }

    if (matchedKeywords.length >= 3) {
      return `The goal contains several ${domain.toLowerCase()}-related terms.`;
    }

    return `The goal mentions ${matchedKeywords.join(", ")}.`;
  }

  function buildEmptyAnalysis() {
    return {
      detectedDomain: "Unknown",
      confidence: 0,
      detectedKeywords: [],
      suggestedTaskType: null,
      suggestedComplexity: "Not sure",
      suggestedFileRequirement: "Not sure",
      reasoning: "No strong domain signals were detected in the goal text.",
    };
  }

  function analyzeGoal(goal) {
    // FUTURE AI INTEGRATION:
    // Replace this rule-based function with an async LLM call, e.g.:
    //   const response = await fetch("/api/analyze-goal", { method: "POST", body: JSON.stringify({ goal }) });
    //   return response.json();
    // Keep the same return shape so intake and UI layers remain unchanged.

    const trimmedGoal = goal.trim();
    if (!trimmedGoal) return buildEmptyAnalysis();

    const rankedDomains = scoreDomains(trimmedGoal);
    const topMatch = rankedDomains[0];

    if (!topMatch || topMatch.score === 0) {
      return buildEmptyAnalysis();
    }

    const confidence = calculateConfidence(topMatch);
    const detectedKeywords = [...topMatch.matched];

    return {
      detectedDomain: topMatch.domain,
      confidence,
      detectedKeywords,
      suggestedTaskType: topMatch.taskType,
      suggestedComplexity: inferComplexity(trimmedGoal, detectedKeywords),
      suggestedFileRequirement: inferFileRequirement(trimmedGoal, topMatch.domain),
      reasoning: buildReasoning(topMatch.domain, detectedKeywords),
    };
  }

  function shouldPreselect(confidence) {
    return confidence >= HIGH_CONFIDENCE_THRESHOLD;
  }

  function getPreselection(questionId, analysis) {
    if (!analysis || !shouldPreselect(analysis.confidence)) return null;

    switch (questionId) {
      case "taskType":
        return analysis.suggestedTaskType;
      case "complexity":
        return analysis.suggestedComplexity;
      case "filesInvolved":
        return analysis.suggestedFileRequirement;
      default:
        return null;
    }
  }

  return {
    analyzeGoal,
    getPreselection,
    shouldPreselect,
    HIGH_CONFIDENCE_THRESHOLD,
  };
})();
