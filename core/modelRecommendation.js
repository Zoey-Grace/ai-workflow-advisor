const ModelRecommendation = (() => {
  // Centralized model scoring rules — update here as model capabilities change.
  const SCORING_RULES = {
    weights: {
      reasoningFit: 22,
      codingFit: 22,
      documentFit: 20,
      imageFit: 18,
      researchFit: 18,
      speedMatch: 14,
      costMatch: 14,
      contextMatch: 16,
      useCaseFit: 10,
    },
    speedRank: {
      "very fast": 1,
      fast: 0.85,
      medium: 0.6,
      slow: 0.35,
    },
    costRank: {
      low: 1,
      medium: 0.65,
      high: 0.35,
    },
    penalties: {
      insufficientContext: 35,
      unsuitablePreferred: 30,
    },
    bonuses: {
      preferredModel: 10,
    },
    confidence: {
      min: 30,
      max: 95,
      incompleteCap: 50,
      missingPlatformCap: 45,
    },
  };

  const PRIORITY_MAP = {
    low: 0,
    medium: 0.5,
    high: 1,
  };

  const USE_CASE_PATTERNS = {
    reasoning: [/reasoning/i, /analysis/i, /complex/i, /technical/i, /architecture/i, /problem solving/i],
    coding: [/cod/i, /software/i, /implementation/i, /refactor/i, /debug/i],
    document: [/document/i, /review/i, /planning/i, /writing/i, /memo/i],
    image: [/image/i, /multimodal/i],
    research: [/research/i, /source/i, /citation/i, /authority/i, /fact/i],
    speed: [/quick/i, /classification/i, /lightweight/i, /routing/i, /fast/i],
    cost: [/cost efficiency/i, /low latency/i],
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
      contextLengthRequired: Number(workflowAnalysis.contextLengthRequired) || 0,
      privacySensitivity: normalizePriority(workflowAnalysis.privacySensitivity, "medium"),
      preferredModel: workflowAnalysis.preferredModel || null,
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
      criteria.contextLengthRequired > 0,
    ];

    return signals.filter(Boolean).length <= 1;
  }

  function getPlatformRecommendation(workflowAnalysis, platformRecommendation) {
    if (platformRecommendation?.recommendedPlatformId) {
      return platformRecommendation;
    }

    if (typeof PlatformRecommendation !== "undefined") {
      return PlatformRecommendation.recommendPlatform(workflowAnalysis);
    }

    return null;
  }

  function getModelText(model) {
    return [...(model.strengths || []), ...(model.bestUseCases || [])].join(" ").toLowerCase();
  }

  function countPatternMatches(text, patterns) {
    return patterns.filter((pattern) => pattern.test(text)).length;
  }

  function scorePatternFit(model, patterns, weight, required) {
    const matches = countPatternMatches(getModelText(model), patterns);
    if (!required) {
      return matches > 0 ? weight * 0.35 : weight * 0.15;
    }

    if (matches === 0) return 0;
    return Math.min(weight, weight * (0.55 + matches * 0.15));
  }

  function scoreSpeed(model, speedPriority) {
    const priority = PRIORITY_MAP[speedPriority] ?? 0.5;
    if (priority === 0) return SCORING_RULES.weights.speedMatch * 0.2;

    const speed = SCORING_RULES.speedRank[model.speed] ?? 0.5;
    return speed * priority * SCORING_RULES.weights.speedMatch;
  }

  function scoreCost(model, costPriority) {
    const priority = PRIORITY_MAP[costPriority] ?? 0.5;
    if (priority === 0) return SCORING_RULES.weights.costMatch * 0.2;

    const cost = SCORING_RULES.costRank[model.estimatedCost] ?? 0.5;
    return cost * priority * SCORING_RULES.weights.costMatch;
  }

  function scoreContext(model, contextLengthRequired) {
    if (!contextLengthRequired) {
      return SCORING_RULES.weights.contextMatch * 0.25;
    }

    if (model.contextWindow >= contextLengthRequired) {
      const headroom = model.contextWindow / contextLengthRequired;
      return Math.min(
        SCORING_RULES.weights.contextMatch,
        SCORING_RULES.weights.contextMatch * Math.min(1, 0.65 + headroom * 0.1)
      );
    }

    return -SCORING_RULES.penalties.insufficientContext;
  }

  function scoreComplexityFit(model, complexity, reasoningRequired) {
    if (!complexity || complexity === "Not sure") {
      return SCORING_RULES.weights.useCaseFit * 0.3;
    }

    if (complexity === "Large" || reasoningRequired) {
      return model.speed === "slow" || model.estimatedCost === "high"
        ? SCORING_RULES.weights.useCaseFit
        : SCORING_RULES.weights.useCaseFit * 0.55;
    }

    if (complexity === "Small") {
      return model.speed === "very fast" || model.speed === "fast"
        ? SCORING_RULES.weights.useCaseFit
        : SCORING_RULES.weights.useCaseFit * 0.55;
    }

    return SCORING_RULES.weights.useCaseFit * 0.75;
  }

  function getHardFailures(model, platform, criteria) {
    const failures = [];

    if (criteria.imageRequired) {
      const supportsImage =
        platform.imageSupport && countPatternMatches(getModelText(model), USE_CASE_PATTERNS.image) > 0;
      if (!supportsImage) {
        failures.push("image support required");
      }
    }

    if (
      criteria.contextLengthRequired > 0 &&
      model.contextWindow < criteria.contextLengthRequired
    ) {
      failures.push("insufficient context window");
    }

    if (criteria.codingRequired && countPatternMatches(getModelText(model), USE_CASE_PATTERNS.coding) === 0) {
      failures.push("coding support required");
    }

    return failures;
  }

  function findPreferredModel(models, preferredModel) {
    if (!preferredModel) return null;

    const normalized = String(preferredModel).toLowerCase();
    return (
      models.find((model) => model.id.toLowerCase() === normalized) ||
      models.find((model) => model.name.toLowerCase() === normalized) ||
      null
    );
  }

  function scoreModel(model, platform, criteria) {
    const hardFailures = getHardFailures(model, platform, criteria);
    if (hardFailures.length > 0) {
      return {
        model,
        total: -100,
        hardFailures,
        breakdown: {},
      };
    }

    const breakdown = {
      reasoning: scorePatternFit(
        model,
        USE_CASE_PATTERNS.reasoning,
        SCORING_RULES.weights.reasoningFit,
        criteria.reasoningRequired
      ),
      coding: scorePatternFit(
        model,
        USE_CASE_PATTERNS.coding,
        SCORING_RULES.weights.codingFit,
        criteria.codingRequired
      ),
      document: scorePatternFit(
        model,
        USE_CASE_PATTERNS.document,
        SCORING_RULES.weights.documentFit,
        criteria.documentAnalysisRequired
      ),
      image: scorePatternFit(
        model,
        USE_CASE_PATTERNS.image,
        SCORING_RULES.weights.imageFit,
        criteria.imageRequired
      ),
      research: scorePatternFit(
        model,
        USE_CASE_PATTERNS.research,
        SCORING_RULES.weights.researchFit,
        criteria.researchRequired
      ),
      speed: scoreSpeed(model, criteria.speedPriority),
      cost: scoreCost(model, criteria.costPriority),
      context: scoreContext(model, criteria.contextLengthRequired),
      complexity: scoreComplexityFit(model, criteria.complexity, criteria.reasoningRequired),
    };

    let total = Object.values(breakdown).reduce((sum, value) => sum + value, 0);

    const preferredModel = findPreferredModel(platform.models, criteria.preferredModel);
    if (preferredModel && preferredModel.id === model.id) {
      total += SCORING_RULES.bonuses.preferredModel;
    }

    return {
      model,
      total,
      hardFailures,
      breakdown,
    };
  }

  function calculateConfidence(topScore, secondScore, caps = {}) {
    if (topScore <= 0) {
      return caps.min || SCORING_RULES.confidence.min;
    }

    const gap = topScore - Math.max(secondScore, 0);
    let confidence = Math.min(
      SCORING_RULES.confidence.max,
      (caps.min || SCORING_RULES.confidence.min) + Math.min(gap * 1.5, 50)
    );

    if (caps.incomplete) {
      confidence = Math.min(confidence, SCORING_RULES.confidence.incompleteCap);
    }

    if (caps.missingPlatform) {
      confidence = Math.min(confidence, SCORING_RULES.confidence.missingPlatformCap);
    }

    return Math.round(confidence);
  }

  function buildReasons(model, platform, criteria) {
    const reasons = [];

    if (criteria.reasoningRequired) {
      reasons.push("Model profile aligns with reasoning-heavy workflow requirements.");
    }

    if (criteria.codingRequired) {
      reasons.push("Model use cases include coding-oriented work on the recommended platform.");
    }

    if (criteria.documentAnalysisRequired) {
      reasons.push("Model profile supports document review or structured analysis tasks.");
    }

    if (criteria.researchRequired) {
      reasons.push("Model profile aligns with research or evidence-gathering work.");
    }

    if (criteria.imageRequired && platform.imageSupport) {
      reasons.push("Model is suitable for image-related inputs on this platform.");
    }

    if (criteria.contextLengthRequired > 0 && model.contextWindow >= criteria.contextLengthRequired) {
      reasons.push("Model context window meets the stated length requirement.");
    }

    if (criteria.speedPriority === "high" && ["very fast", "fast"].includes(model.speed)) {
      reasons.push("Model speed profile matches the stated speed priority.");
    }

    if (criteria.costPriority === "high" && model.estimatedCost === "low") {
      reasons.push("Model cost profile matches the stated cost priority.");
    }

    if (reasons.length === 0) {
      reasons.push("Model provides the best balanced fit among the available options on the recommended platform.");
    }

    return reasons.slice(0, 4);
  }

  function getFallbackRecommendation(platform, warnings) {
    const fallbackModel = platform?.models?.[0] || null;

    if (!platform || !fallbackModel) {
      return {
        recommendedModel: "Unknown",
        recommendedModelId: "unknown",
        recommendedPlatform: "Unknown",
        confidenceScore: SCORING_RULES.confidence.min,
        reasons: ["Unable to locate platform or model data; returning a safe fallback."],
        alternatives: [],
        estimatedSpeed: "medium",
        estimatedCost: "medium",
        contextWindow: 0,
        warnings,
      };
    }

    return {
      recommendedModel: fallbackModel.name,
      recommendedModelId: fallbackModel.id,
      recommendedPlatform: platform.name,
      confidenceScore: SCORING_RULES.confidence.min,
      reasons: ["Defaulting to the platform's primary model because recommendation inputs were incomplete."],
      alternatives: platform.models.slice(1, 3).map((model) => ({
        model: model.name,
        modelId: model.id,
        reason: "Alternative model on the same platform.",
      })),
      estimatedSpeed: fallbackModel.speed,
      estimatedCost: fallbackModel.estimatedCost,
      contextWindow: fallbackModel.contextWindow,
      warnings,
    };
  }

  function recommendModel(workflowAnalysis = {}, platformRecommendation = null) {
    // FUTURE AI INTEGRATION:
    // Replace weighted model scoring with LLM-assisted model routing while preserving
    // this function signature and output structure.

    const criteria = normalizeInput(workflowAnalysis);
    const incomplete = isInputIncomplete(criteria);
    const warnings = [];

    if (incomplete) {
      warnings.push("Workflow criteria are incomplete; model recommendation confidence is reduced.");
    }

    const platformRec = getPlatformRecommendation(workflowAnalysis, platformRecommendation);
    if (!platformRec?.recommendedPlatformId) {
      warnings.push("Platform recommendation was unavailable; using safe model fallback.");
      return getFallbackRecommendation(null, warnings);
    }

    const platform = PlatformDatabase.getPlatformById(platformRec.recommendedPlatformId);
    if (!platform || !platform.models?.length) {
      warnings.push("Model data was unavailable for the recommended platform.");
      return getFallbackRecommendation(platform, warnings);
    }

    const scoredModels = platform.models
      .map((model) => scoreModel(model, platform, criteria))
      .sort((a, b) => b.total - a.total);

    const viable = scoredModels.filter((entry) => entry.total > 0);

    if (viable.length === 0) {
      const bestEffort = [...platform.models].sort(
        (a, b) => b.contextWindow - a.contextWindow
      )[0];

      warnings.push("No model fully met all suitability criteria; using the best available fallback model.");

      if (
        criteria.contextLengthRequired > 0 &&
        bestEffort.contextWindow < criteria.contextLengthRequired
      ) {
        warnings.push(
          "No model on the recommended platform fully meets the context length requirement."
        );
      }

      return {
        recommendedModel: bestEffort.name,
        recommendedModelId: bestEffort.id,
        recommendedPlatform: platform.name,
        confidenceScore: SCORING_RULES.confidence.min,
        reasons: ["Selected as the safest fallback model available on the recommended platform."],
        alternatives: platform.models
          .filter((model) => model.id !== bestEffort.id)
          .slice(0, 2)
          .map((model) => ({
            model: model.name,
            modelId: model.id,
            reason: "Alternative model on the same platform.",
          })),
        estimatedSpeed: bestEffort.speed,
        estimatedCost: bestEffort.estimatedCost,
        contextWindow: bestEffort.contextWindow,
        warnings,
      };
    }

    const top = viable[0];
    const second = viable[1] || viable[0];
    const recommended = top.model;

    const preferredModel = findPreferredModel(platform.models, criteria.preferredModel);
    if (preferredModel && preferredModel.id !== recommended.id) {
      const preferredEntry = scoredModels.find((entry) => entry.model.id === preferredModel.id);
      if (preferredEntry?.hardFailures?.length) {
        warnings.push(
          `Preferred model "${criteria.preferredModel}" was not recommended because it is unsuitable for this workflow.`
        );
      } else if (preferredEntry && preferredEntry.total < top.total) {
        warnings.push(
          `Preferred model "${criteria.preferredModel}" was considered but ranked lower based on workflow fit.`
        );
      }
    }

    return {
      recommendedModel: recommended.name,
      recommendedModelId: recommended.id,
      recommendedPlatform: platform.name,
      confidenceScore: calculateConfidence(top.total, second.total, {
        incomplete,
        min: SCORING_RULES.confidence.min,
      }),
      reasons: buildReasons(recommended, platform, criteria),
      alternatives: viable.slice(1, 3).map((entry) => ({
        model: entry.model.name,
        modelId: entry.model.id,
        reason:
          criteria.speedPriority === "high" && entry.model.speed === "very fast"
            ? "Faster alternative on the same platform."
            : criteria.costPriority === "high" && entry.model.estimatedCost === "low"
              ? "Lower-cost alternative on the same platform."
              : "Alternative model with a lower overall fit score.",
      })),
      estimatedSpeed: recommended.speed,
      estimatedCost: recommended.estimatedCost,
      contextWindow: recommended.contextWindow,
      warnings,
    };
  }

  return {
    recommendModel,
    SCORING_RULES,
  };
})();
