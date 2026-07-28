const PromptGeneration = (() => {
  const PROMPT_SECTIONS = [
    "Role",
    "Objective",
    "Context",
    "Inputs",
    "Instructions",
    "Constraints",
    "Required Output Format",
    "Quality Checks",
  ];

  const ROLE_BY_TASK = {
    Tax: "Act as a professional tax workflow assistant supporting structured tax work.",
    Legal: "Act as a professional legal workflow assistant supporting document-driven legal work.",
    Programming: "Act as a senior software development assistant supporting implementation-focused work.",
    Research: "Act as a research assistant supporting evidence-based analysis and synthesis.",
    Writing: "Act as a professional writing assistant supporting clear, structured content development.",
  };

  const OUTPUT_FORMATS = {
    Comments: [
      "Provide review comments grouped by issue.",
      "For each issue include: location/reference, finding, supporting evidence, and recommended action.",
      "Separate confirmed issues from open questions.",
    ],
    "Completed Return": [
      "Provide the completed deliverable in a structured, review-ready format.",
      "Identify assumptions, unsupported items, and follow-up questions separately.",
    ],
    Memo: [
      "Provide a concise memo with sections for Background, Analysis, Conclusion, and Next Steps.",
      "State assumptions clearly and distinguish facts from inference.",
    ],
    Checklist: [
      "Provide a checklist with pass/fail/needs-review statuses.",
      "Include notes for any item that cannot be verified from supplied inputs.",
    ],
    Workflow: [
      "Provide a structured workflow outline with phases, inputs, outputs, and decision points.",
    ],
    "Working code": [
      "Provide implementation guidance or code changes with explanation.",
      "Include validation steps and edge cases to verify.",
    ],
    Summary: [
      "Provide a concise summary with key findings, supporting points, and open questions.",
    ],
  };

  const QUALITY_CHECKS_BY_WORKFLOW = {
    "Document Review and Reconciliation": [
      "Confirm conclusions are tied to supplied inputs only.",
      "Flag items that do not reconcile.",
      "Identify missing evidence before treating findings as confirmed.",
    ],
    "Software Development": [
      "Confirm recommendations respect stated constraints.",
      "Identify edge cases and validation steps.",
      "Do not assume unavailable repository details.",
    ],
    "Research and Synthesis": [
      "Distinguish supported findings from inference.",
      "Identify gaps in source coverage.",
      "Note where additional research is required.",
    ],
    "Drafting and Revision": [
      "Match the requested deliverable format.",
      "Preserve factual accuracy and note unsupported claims.",
    ],
  };

  function isKnown(value) {
    if (value == null) return false;
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed.length > 0 && !["not specified", "unknown", "not sure"].includes(trimmed.toLowerCase());
    }
    if (Array.isArray(value)) return value.length > 0;
    return true;
  }

  function normalizeList(value) {
    if (!value) return [];
    return Array.isArray(value) ? value.filter(Boolean) : [value].filter(Boolean);
  }

  function extractPromptContext(workflowAnalysis = {}) {
    const availableInputs = normalizeList(
      workflowAnalysis.availableInputs || workflowAnalysis.availableFiles
    );

    return {
      userGoal: workflowAnalysis.originalGoal || workflowAnalysis.goal || null,
      taskType: workflowAnalysis.taskType || workflowAnalysis.domain || null,
      taskContext:
        workflowAnalysis.taskSummary ||
        workflowAnalysis.primaryObjective ||
        workflowAnalysis.taskContext ||
        null,
      primaryObjective: workflowAnalysis.primaryObjective || null,
      desiredOutput:
        workflowAnalysis.desiredOutput ||
        workflowAnalysis.expectedOutput ||
        null,
      constraints: normalizeList(workflowAnalysis.constraints),
      audience: workflowAnalysis.audience || null,
      tone: workflowAnalysis.tone || null,
      availableInputs,
      engagementType: workflowAnalysis.engagementType || null,
      complexity: workflowAnalysis.complexity || null,
      recommendedWorkflowType: workflowAnalysis.recommendedWorkflowType || null,
      requiredCapabilities: normalizeList(workflowAnalysis.requiredCapabilities),
      missingInformation: normalizeList(workflowAnalysis.missingInformation),
      identifiedRisks: normalizeList(workflowAnalysis.identifiedRisks),
    };
  }

  function isInputIncomplete(context) {
    return !isKnown(context.userGoal) && !isKnown(context.taskContext) && !isKnown(context.taskType);
  }

  function resolvePlatformRecommendation(workflowAnalysis, platformRecommendation) {
    if (platformRecommendation?.recommendedPlatformId) {
      return platformRecommendation;
    }

    if (typeof PlatformRecommendation !== "undefined") {
      return PlatformRecommendation.recommendPlatform(workflowAnalysis);
    }

    return null;
  }

  function resolveModelRecommendation(workflowAnalysis, platformRecommendation, modelRecommendation) {
    if (modelRecommendation?.recommendedModelId) {
      return modelRecommendation;
    }

    if (typeof ModelRecommendation !== "undefined") {
      return ModelRecommendation.recommendModel(workflowAnalysis, platformRecommendation);
    }

    return null;
  }

  function resolvePlatform(platformRecommendation) {
    if (!platformRecommendation?.recommendedPlatformId) return null;
    return PlatformDatabase.getPlatformById(platformRecommendation.recommendedPlatformId);
  }

  function buildRole(context) {
    if (isKnown(context.taskType) && ROLE_BY_TASK[context.taskType]) {
      let role = ROLE_BY_TASK[context.taskType];

      if (isKnown(context.engagementType)) {
        role += ` This task is a ${context.engagementType} engagement.`;
      }

      return role;
    }

    return "Act as a professional workflow assistant supporting structured task execution.";
  }

  function buildObjective(context) {
    if (isKnown(context.primaryObjective)) return context.primaryObjective;
    if (isKnown(context.userGoal)) return context.userGoal;
    return "Complete the requested task using only the supplied information.";
  }

  function buildContextSection(context) {
    const lines = [];

    if (isKnown(context.taskContext) && context.taskContext !== context.primaryObjective) {
      lines.push(`Task summary: ${context.taskContext}`);
    }

    if (isKnown(context.taskType)) lines.push(`Task type: ${context.taskType}`);
    if (isKnown(context.engagementType)) lines.push(`Engagement type: ${context.engagementType}`);
    if (isKnown(context.complexity)) lines.push(`Complexity: ${context.complexity}`);
    if (isKnown(context.recommendedWorkflowType)) {
      lines.push(`Recommended workflow type: ${context.recommendedWorkflowType}`);
    }

    if (lines.length === 0) {
      return "Context is limited. Proceed using only the user goal and supplied inputs.";
    }

    return lines.join("\n");
  }

  function buildInputsSection(context) {
    if (context.availableInputs.length > 0) {
      return context.availableInputs.map((input) => `- ${input}`).join("\n");
    }

    return "No input files or materials were specified. Do not assume unavailable documents exist.";
  }

  function buildInstructions(platform, model) {
    const lines = [];

    if (platform?.recommendedPromptStyle) {
      lines.push(`Platform prompt style: ${platform.recommendedPromptStyle}`);
    }

    if (platform?.tips?.length) {
      lines.push("Platform tips:");
      platform.tips.slice(0, 3).forEach((tip) => lines.push(`- ${tip}`));
    }

    if (model?.name) {
      lines.push(`Use the capabilities of ${model.name} efficiently for this task.`);
    }

    if (lines.length === 0) {
      lines.push("Provide a structured, accurate response using only the supplied information.");
    }

    return lines.join("\n");
  }

  function buildConstraints(context, assumptions) {
    const lines = [
      "Do not invent facts, files, dates, names, or conclusions that were not provided.",
      "If required information is missing, state the gap explicitly instead of guessing.",
    ];

    if (context.constraints.length > 0) {
      lines.push("User constraints:");
      context.constraints.forEach((constraint) => lines.push(`- ${constraint}`));
    }

    if (isKnown(context.audience)) {
      lines.push(`Audience: ${context.audience}`);
    } else {
      assumptions.push("Audience was not specified; use a professional general audience.");
    }

    if (isKnown(context.tone)) {
      lines.push(`Tone: ${context.tone}`);
    } else {
      assumptions.push("Tone was not specified; use a clear, professional tone.");
    }

    return lines.join("\n");
  }

  function buildOutputFormat(context) {
    if (!isKnown(context.desiredOutput)) {
      return "Provide a structured response with sections for Findings, Supporting Notes, Open Questions, and Recommended Next Steps.";
    }

    const formatLines = OUTPUT_FORMATS[context.desiredOutput] || [
      `Provide the requested deliverable: ${context.desiredOutput}.`,
      "Use clear headings and separate facts from assumptions.",
    ];

    return formatLines.join("\n");
  }

  function buildQualityChecks(context) {
    const checks = [];

    if (
      context.recommendedWorkflowType &&
      QUALITY_CHECKS_BY_WORKFLOW[context.recommendedWorkflowType]
    ) {
      checks.push(...QUALITY_CHECKS_BY_WORKFLOW[context.recommendedWorkflowType]);
    }

    if (context.requiredCapabilities.length > 0) {
      checks.push("Ensure the response reflects these required capabilities:");
      context.requiredCapabilities.forEach((capability) => checks.push(`- ${capability}`));
    }

    if (context.identifiedRisks.length > 0) {
      checks.push("Pay explicit attention to these identified risks:");
      context.identifiedRisks.forEach((risk) => checks.push(`- ${risk}`));
    }

    if (checks.length === 0) {
      checks.push(
        "Review the response for unsupported assumptions before presenting conclusions.",
        "Identify any missing information that would materially change the result."
      );
    }

    return checks.join("\n");
  }

  function collectMissingInformation(context, assumptions) {
    const missing = [...context.missingInformation];

    if (!isKnown(context.userGoal)) missing.push("User goal");
    if (!isKnown(context.desiredOutput)) missing.push("Desired output");
    if (context.availableInputs.length === 0) missing.push("Available input files or materials");
    if (!isKnown(context.audience)) missing.push("Audience");
    if (!isKnown(context.tone)) missing.push("Tone");

    return [...new Set(missing)];
  }

  function assemblePrompt(sections) {
    return sections.map(([title, body]) => `## ${title}\n${body}`).join("\n\n");
  }

  function generatePrompt(
    workflowAnalysis = {},
    platformRecommendation = null,
    modelRecommendation = null
  ) {
    // FUTURE AI INTEGRATION:
    // An LLM may refine or expand this structured prompt while preserving this
    // function signature and output object.

    const context = extractPromptContext(workflowAnalysis);
    const assumptions = [];
    const warnings = [];

    if (isInputIncomplete(context)) {
      warnings.push("Workflow data is incomplete; generated prompt uses conservative defaults.");
    }

    const resolvedPlatformRecommendation = resolvePlatformRecommendation(
      workflowAnalysis,
      platformRecommendation
    );

    if (!platformRecommendation?.recommendedPlatformId && resolvedPlatformRecommendation) {
      warnings.push("Platform recommendation was generated automatically for prompt creation.");
    }

    if (!resolvedPlatformRecommendation?.recommendedPlatformId) {
      warnings.push("Platform recommendation was unavailable; using generic prompt instructions.");
    }

    const platform = resolvePlatform(resolvedPlatformRecommendation);
    const resolvedModelRecommendation = resolveModelRecommendation(
      workflowAnalysis,
      resolvedPlatformRecommendation,
      modelRecommendation
    );

    if (!modelRecommendation?.recommendedModelId && resolvedModelRecommendation?.recommendedModelId) {
      warnings.push("Model recommendation was generated automatically for prompt creation.");
    }

    if (!resolvedModelRecommendation?.recommendedModelId) {
      warnings.push("Model recommendation was unavailable; prompt is not model-optimized.");
    }

    const model = platform
      ? PlatformDatabase.getModelById(
          resolvedPlatformRecommendation.recommendedPlatformId,
          resolvedModelRecommendation?.recommendedModelId
        )
      : null;

    const sectionContent = [
      ["Role", buildRole(context)],
      ["Objective", buildObjective(context)],
      ["Context", buildContextSection(context)],
      ["Inputs", buildInputsSection(context)],
      ["Instructions", buildInstructions(platform, model)],
      ["Constraints", buildConstraints(context, assumptions)],
      ["Required Output Format", buildOutputFormat(context)],
      ["Quality Checks", buildQualityChecks(context)],
    ];

    const includedSections = sectionContent.map(([title]) => title);
    const missingInformation = collectMissingInformation(context, assumptions);

    if (isKnown(context.userGoal)) {
      sectionContent.splice(2, 0, ["User Goal", context.userGoal]);
      includedSections.splice(2, 0, "User Goal");
    } else {
      assumptions.push("User goal was not explicitly provided; objective inferred from available workflow data.");
    }

    return {
      generatedPrompt: assemblePrompt(sectionContent),
      platformId: resolvedPlatformRecommendation?.recommendedPlatformId || "unknown",
      modelId: resolvedModelRecommendation?.recommendedModelId || "unknown",
      promptStructure: includedSections,
      assumptions,
      missingInformation,
      warnings,
      promptInputs: {
        userGoal: context.userGoal,
        taskType: context.taskType,
        taskContext: context.taskContext,
        desiredOutput: context.desiredOutput,
        constraints: context.constraints,
        audience: context.audience,
        tone: context.tone,
        availableInputs: context.availableInputs,
        selectedPlatform: platform?.name || resolvedPlatformRecommendation?.recommendedPlatform || "Unknown",
        selectedModel: model?.name || resolvedModelRecommendation?.recommendedModel || "Unknown",
        recommendedPromptStyle: platform?.recommendedPromptStyle || "Use clear role, objective, inputs, constraints, and desired output format.",
      },
    };
  }

  return {
    generatePrompt,
    PROMPT_SECTIONS,
  };
})();
