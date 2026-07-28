const PlatformRecommendation = (() => {
  // Centralized scoring rules — update weights here as platform capabilities evolve.
  const SCORING_RULES = {
    weights: {
      reasoning: 20,
      coding: 22,
      documentAnalysis: 22,
      image: 18,
      research: 18,
      speedMatch: 12,
      costMatch: 12,
      taskTypeFit: 10,
      complexityFit: 8,
    },
    abilityPoints: {
      high: 1,
      medium: 0.65,
      low: 0.25,
    },
    penalties: {
      missingImageSupport: 40,
      weakCodingMatch: 30,
      weakDocumentMatch: 25,
      privacySensitiveResearch: 20,
      notRecommendedMatch: 25,
      unsuitablePreferred: 35,
    },
    bonuses: {
      preferredPlatform: 12,
      strongGeneralFallback: 5,
    },
    confidence: {
      min: 35,
      max: 95,
      incompleteCap: 55,
    },
  };

  const PRIORITY_MAP = {
    low: 0,
    medium: 0.5,
    high: 1,
  };

  const SPEED_RANK = {
    "very fast": 1,
    fast: 0.85,
    medium: 0.6,
    slow: 0.35,
  };

  const COST_RANK = {
    low: 1,
    medium: 0.65,
    high: 0.35,
  };

  const TASK_TYPE_PLATFORM_AFFINITY = {
    Tax: ["claude", "chatgpt", "gemini"],
    Legal: ["claude", "chatgpt", "gemini"],
    Research: ["perplexity", "claude", "gemini"],
    Programming: ["cursor", "chatgpt", "claude"],
    Writing: ["claude", "chatgpt", "gemini"],
  };

  function normalizePriority(value, fallback = "medium") {
    if (!value) return fallback;
    const normalized = String(value).toLowerCase();
    return PRIORITY_MAP[normalized] !== undefined ? normalized : fallback;
  }

  function normalizeInput(workflowAnalysis = {}) {
    const taskType = workflowAnalysis.taskType || workflowAnalysis.domain || null;
    const complexity = workflowAnalysis.complexity || null;

    const codingRequired =
      workflowAnalysis.codingRequired ??
      (taskType === "Programming" ||
        workflowAnalysis.recommendedWorkflowType === "Software Development");

    const documentAnalysisRequired =
      workflowAnalysis.documentAnalysisRequired ??
      (Boolean(workflowAnalysis.availableInputs?.length) ||
        workflowAnalysis.recommendedWorkflowType === "Document Review and Reconciliation" ||
        ["Tax", "Legal"].includes(taskType));

    const researchRequired =
      workflowAnalysis.researchRequired ??
      (taskType === "Research" ||
        workflowAnalysis.recommendedWorkflowType === "Research and Synthesis" ||
        workflowAnalysis.engagementType === "Research");

    const reasoningRequired =
      workflowAnalysis.reasoningRequired ??
      (complexity === "Large" || researchRequired || taskType === "Tax" || taskType === "Legal");

    return {
      taskType,
      complexity,
      reasoningRequired: Boolean(reasoningRequired),
      codingRequired: Boolean(codingRequired),
      documentAnalysisRequired: Boolean(documentAnalysisRequired),
      imageRequired: Boolean(workflowAnalysis.imageRequired),
      researchRequired: Boolean(researchRequired),
      speedPriority: normalizePriority(workflowAnalysis.speedPriority),
      costPriority: normalizePriority(workflowAnalysis.costPriority),
      privacySensitivity: normalizePriority(workflowAnalysis.privacySensitivity, "medium"),
      preferredPlatform: workflowAnalysis.preferredPlatform || null,
    };
  }

  function isInputIncomplete(criteria) {
    const signals = [
      criteria.taskType,
      criteria.complexity,
      criteria.reasoningRequired,
      criteria.codingRequired,
      criteria.documentAnalysisRequired,
      criteria.imageRequired,
      criteria.researchRequired,
    ];

    return signals.filter(Boolean).length <= 1;
  }

  function getRepresentativeModel(platform) {
    return platform.models[0] || null;
  }

  function getPlatformSpeedEstimate(platform) {
    const speeds = platform.models.map((model) => SPEED_RANK[model.speed] ?? 0.5);
    const average = speeds.reduce((sum, value) => sum + value, 0) / speeds.length;

    if (average >= 0.85) return "very fast";
    if (average >= 0.7) return "fast";
    if (average >= 0.5) return "medium";
    return "slow";
  }

  function getPlatformCostEstimate(platform) {
    const costs = platform.models.map((model) => COST_RANK[model.estimatedCost] ?? 0.5);
    const average = costs.reduce((sum, value) => sum + value, 0) / costs.length;

    if (average >= 0.85) return "low";
    if (average >= 0.6) return "medium";
    return "high";
  }

  function abilityMatchScore(level, required) {
    if (!required) return SCORING_RULES.weights.reasoning * 0.25;
    return (
      (SCORING_RULES.abilityPoints[level] || 0) * SCORING_RULES.weights.reasoning
    );
  }

  function scoreSpeed(platform, speedPriority) {
    const priority = PRIORITY_MAP[speedPriority] ?? 0.5;
    if (priority === 0) return SCORING_RULES.weights.speedMatch * 0.25;

    const speed = SPEED_RANK[getRepresentativeModel(platform)?.speed] ?? 0.5;
    return speed * priority * SCORING_RULES.weights.speedMatch;
  }

  function scoreCost(platform, costPriority) {
    const priority = PRIORITY_MAP[costPriority] ?? 0.5;
    if (priority === 0) return SCORING_RULES.weights.costMatch * 0.25;

    const cost = COST_RANK[getRepresentativeModel(platform)?.estimatedCost] ?? 0.5;
    return cost * priority * SCORING_RULES.weights.costMatch;
  }

  function scoreTaskTypeFit(platformId, taskType) {
    if (!taskType) return SCORING_RULES.weights.taskTypeFit * 0.3;

    const affinity = TASK_TYPE_PLATFORM_AFFINITY[taskType] || [];
    const index = affinity.indexOf(platformId);
    if (index === -1) return SCORING_RULES.weights.taskTypeFit * 0.4;
    if (index === 0) return SCORING_RULES.weights.taskTypeFit;
    if (index === 1) return SCORING_RULES.weights.taskTypeFit * 0.75;
    return SCORING_RULES.weights.taskTypeFit * 0.55;
  }

  function scoreComplexityFit(platform, complexity) {
    if (!complexity || complexity === "Not sure") {
      return SCORING_RULES.weights.complexityFit * 0.3;
    }

    if (complexity === "Large") {
      return platform.reasoningAbility === "high"
        ? SCORING_RULES.weights.complexityFit
        : SCORING_RULES.weights.complexityFit * 0.5;
    }

    if (complexity === "Small") {
      return getPlatformSpeedEstimate(platform) === "very fast" ||
        getPlatformSpeedEstimate(platform) === "fast"
        ? SCORING_RULES.weights.complexityFit
        : SCORING_RULES.weights.complexityFit * 0.6;
    }

    return SCORING_RULES.weights.complexityFit * 0.75;
  }

  function getHardFailures(platform, criteria) {
    const failures = [];

    if (criteria.imageRequired && !platform.imageSupport) {
      failures.push("image support required");
    }

    if (criteria.codingRequired && platform.codingAbility === "low") {
      failures.push("coding support required");
    }

    if (
      criteria.documentAnalysisRequired &&
      platform.documentAnalysisAbility === "low" &&
      criteria.codingRequired
    ) {
      failures.push("document analysis required");
    }

    if (criteria.privacySensitivity === "high" && platform.id === "perplexity") {
      failures.push("high privacy sensitivity with web-research platform");
    }

    return failures;
  }

  function getSoftWarnings(platform, criteria) {
    const warnings = [];

    if (criteria.privacySensitivity === "high" && platform.id === "perplexity") {
      warnings.push("Perplexity uses web sources and may not be ideal for sensitive data.");
    }

    if (criteria.documentAnalysisRequired && platform.documentAnalysisAbility === "medium") {
      warnings.push(`${platform.name} may be acceptable but is not the strongest document analysis option.`);
    }

    platform.knownLimitations.slice(0, 1).forEach((limitation) => {
      warnings.push(limitation);
    });

    return warnings;
  }

  function buildReasons(platform, criteria, scoreBreakdown) {
    const reasons = [];

    if (criteria.codingRequired && platform.codingAbility === "high") {
      reasons.push("Strong coding support for development-oriented work.");
    }

    if (criteria.documentAnalysisRequired && platform.documentAnalysisAbility === "high") {
      reasons.push("Strong document analysis capability for review-heavy tasks.");
    }

    if (criteria.researchRequired && platform.id === "perplexity") {
      reasons.push("Well suited to research tasks that benefit from current sources and citations.");
    }

    if (criteria.imageRequired && platform.imageSupport) {
      reasons.push("Supports image-based inputs required by this workflow.");
    }

    if (criteria.reasoningRequired && platform.reasoningAbility === "high") {
      reasons.push("High reasoning ability aligns with the task complexity.");
    }

    if (criteria.speedPriority === "high" && scoreBreakdown.speed > SCORING_RULES.weights.speedMatch * 0.7) {
      reasons.push("Good speed fit based on the stated priority.");
    }

    if (criteria.costPriority === "high" && scoreBreakdown.cost > SCORING_RULES.weights.costMatch * 0.7) {
      reasons.push("Good cost fit based on the stated priority.");
    }

    if (criteria.preferredPlatform && platform.id === criteria.preferredPlatform) {
      reasons.push("Matches the preferred platform when suitability criteria are met.");
    }

    if (reasons.length === 0) {
      reasons.push("Balanced general fit across the available workflow criteria.");
    }

    return reasons.slice(0, 4);
  }

  function scorePlatform(platform, criteria) {
    const hardFailures = getHardFailures(platform, criteria);
    if (hardFailures.length > 0) {
      return {
        platform,
        total: -100,
        hardFailures,
        breakdown: {},
      };
    }

    const breakdown = {
      reasoning: abilityMatchScore(platform.reasoningAbility, criteria.reasoningRequired),
      coding: criteria.codingRequired
        ? (SCORING_RULES.abilityPoints[platform.codingAbility] || 0) *
          SCORING_RULES.weights.coding
        : SCORING_RULES.weights.coding * 0.25,
      documentAnalysis: criteria.documentAnalysisRequired
        ? (SCORING_RULES.abilityPoints[platform.documentAnalysisAbility] || 0) *
          SCORING_RULES.weights.documentAnalysis
        : SCORING_RULES.weights.documentAnalysis * 0.25,
      research: criteria.researchRequired
        ? platform.id === "perplexity"
          ? SCORING_RULES.weights.research
          : (SCORING_RULES.abilityPoints[platform.reasoningAbility] || 0) *
            SCORING_RULES.weights.research
        : SCORING_RULES.weights.research * 0.2,
      image: criteria.imageRequired
        ? platform.imageSupport
          ? SCORING_RULES.weights.image
          : -SCORING_RULES.penalties.missingImageSupport
        : SCORING_RULES.weights.image * 0.2,
      speed: scoreSpeed(platform, criteria.speedPriority),
      cost: scoreCost(platform, criteria.costPriority),
      taskTypeFit: scoreTaskTypeFit(platform.id, criteria.taskType),
      complexityFit: scoreComplexityFit(platform, criteria.complexity),
    };

    let total = Object.values(breakdown).reduce((sum, value) => sum + value, 0);

    if (criteria.codingRequired && platform.codingAbility === "low") {
      total -= SCORING_RULES.penalties.weakCodingMatch;
    }

    if (criteria.documentAnalysisRequired && platform.documentAnalysisAbility === "low") {
      total -= SCORING_RULES.penalties.weakDocumentMatch;
    }

    if (
      criteria.preferredPlatform &&
      platform.id === criteria.preferredPlatform &&
      total > 0
    ) {
      total += SCORING_RULES.bonuses.preferredPlatform;
    }

    if (
      criteria.preferredPlatform &&
      platform.id === criteria.preferredPlatform &&
      hardFailures.length > 0
    ) {
      total -= SCORING_RULES.penalties.unsuitablePreferred;
    }

    return {
      platform,
      total,
      hardFailures,
      breakdown,
    };
  }

  function calculateConfidence(topScore, secondScore, incomplete) {
    if (topScore <= 0) {
      return SCORING_RULES.confidence.min;
    }

    const gap = topScore - Math.max(secondScore, 0);
    const normalized = SCORING_RULES.confidence.min + Math.min(gap * 1.4, 45);

    let confidence = Math.min(SCORING_RULES.confidence.max, Math.round(normalized));
    if (incomplete) {
      confidence = Math.min(confidence, SCORING_RULES.confidence.incompleteCap);
    }

    return confidence;
  }

  function getFallbackRecommendation(warnings) {
    const fallback = PlatformDatabase.getPlatformById("chatgpt");

    return {
      recommendedPlatform: fallback.name,
      recommendedPlatformId: fallback.id,
      confidenceScore: SCORING_RULES.confidence.min,
      reasons: ["Defaulting to a general-purpose platform because workflow criteria were incomplete."],
      alternatives: PlatformDatabase.getAllPlatforms()
        .filter((platform) => platform.id !== fallback.id)
        .slice(0, 2)
        .map((platform) => ({
          platform: platform.name,
          platformId: platform.id,
          reason: "General-purpose alternative.",
        })),
      estimatedSpeed: getPlatformSpeedEstimate(fallback),
      estimatedCost: getPlatformCostEstimate(fallback),
      warnings: [
        "Workflow input was incomplete; recommendation confidence is reduced.",
        ...warnings,
      ],
    };
  }

  function recommendPlatform(workflowAnalysis = {}) {
    // FUTURE AI INTEGRATION:
    // An LLM layer may augment or replace weighted scoring while preserving this
    // function signature and output structure.

    const criteria = normalizeInput(workflowAnalysis);
    const incomplete = isInputIncomplete(criteria);
    const warnings = [];

    if (incomplete) {
      warnings.push("Workflow criteria are incomplete; using conservative scoring defaults.");
    }

    const scoredPlatforms = PlatformDatabase.getAllPlatforms()
      .map((platform) => scorePlatform(platform, criteria))
      .sort((a, b) => b.total - a.total);

    const viable = scoredPlatforms.filter((entry) => entry.total > 0);

    if (viable.length === 0) {
      return getFallbackRecommendation(warnings);
    }

    const top = viable[0];
    const second = viable[1] || viable[0];
    const recommended = top.platform;

    if (
      criteria.preferredPlatform &&
      criteria.preferredPlatform !== recommended.id
    ) {
      const preferredEntry = scoredPlatforms.find(
        (entry) => entry.platform.id === criteria.preferredPlatform
      );

      if (preferredEntry?.hardFailures?.length) {
        warnings.push(
          `Preferred platform "${criteria.preferredPlatform}" was not recommended because it is unsuitable for this workflow.`
        );
      } else if (preferredEntry && preferredEntry.total < top.total) {
        warnings.push(
          `Preferred platform "${criteria.preferredPlatform}" was considered but ranked lower based on workflow fit.`
        );
      }
    }

    getSoftWarnings(recommended, criteria).forEach((warning) => {
      if (!warnings.includes(warning)) warnings.push(warning);
    });

    const reasons = buildReasons(recommended, criteria, top.breakdown);
    const alternatives = viable.slice(1, 3).map((entry) => ({
      platform: entry.platform.name,
      platformId: entry.platform.id,
      reason:
        entry.platform.id === "cursor" && criteria.codingRequired
          ? "Strong coding-focused alternative."
          : entry.platform.id === "perplexity" && criteria.researchRequired
            ? "Strong research-focused alternative."
            : "Alternative platform with a lower overall fit score.",
    }));

    return {
      recommendedPlatform: recommended.name,
      recommendedPlatformId: recommended.id,
      confidenceScore: calculateConfidence(top.total, second.total, incomplete),
      reasons,
      alternatives,
      estimatedSpeed: getPlatformSpeedEstimate(recommended),
      estimatedCost: getPlatformCostEstimate(recommended),
      warnings,
    };
  }

  return {
    recommendPlatform,
    SCORING_RULES,
  };
})();
