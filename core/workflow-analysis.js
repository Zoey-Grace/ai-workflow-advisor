const WorkflowAnalysis = (() => {
  const WORKFLOW_TYPES = {
    DOCUMENT_REVIEW: "Document Review and Reconciliation",
    RESEARCH: "Research and Synthesis",
    DRAFTING: "Drafting and Revision",
    DATA_ANALYSIS: "Data Analysis",
    SOFTWARE: "Software Development",
    COMPLIANCE: "Compliance Preparation",
    GENERAL: "General Task Planning",
  };

  const DOMAIN_MISSING_INFO = {
    Tax: [
      "Tax year",
      "Entity name",
      "Filing jurisdiction",
      "Materiality threshold",
      "Due date",
      "Reviewer instructions",
    ],
    Legal: [
      "Jurisdiction",
      "Contract type",
      "Parties",
      "Effective date",
      "Desired outcome",
    ],
    Programming: [
      "Technology stack",
      "Existing codebase",
      "Required functionality",
      "Deployment environment",
      "Deadline",
    ],
    Research: [
      "Research question",
      "Sources required",
      "Citation style",
      "Length",
      "Deadline",
    ],
    Writing: ["Audience", "Tone", "Length", "Reference materials", "Deadline"],
  };

  const DOMAIN_CAPABILITIES = {
    Tax: {
      Review: [
        "Document review",
        "Tax form knowledge",
        "Workpaper reconciliation",
        "Variance identification",
        "Review comment drafting",
      ],
      Preparation: [
        "Tax form preparation",
        "Compliance research",
        "Supporting schedule assembly",
        "Quality control review",
      ],
      Research: [
        "Tax research",
        "Authority analysis",
        "Technical memo drafting",
        "Issue identification",
      ],
      default: [
        "Tax technical analysis",
        "Document handling",
        "Professional judgment",
      ],
    },
    Legal: {
      default: [
        "Legal document review",
        "Issue spotting",
        "Risk assessment",
        "Professional drafting",
      ],
    },
    Programming: {
      default: [
        "Requirements analysis",
        "Software design",
        "Implementation",
        "Testing",
        "Deployment planning",
      ],
    },
    Research: {
      default: [
        "Source evaluation",
        "Information synthesis",
        "Structured analysis",
        "Clear reporting",
      ],
    },
    Writing: {
      default: [
        "Content planning",
        "Draft development",
        "Revision",
        "Clarity editing",
      ],
    },
  };

  const DOMAIN_RISKS = {
    Tax: {
      Review: [
        "Amounts may not reconcile",
        "Supporting documentation may be incomplete",
        "Prior-year treatment may be inconsistent",
        "Tax technical issues may require professional judgment",
      ],
      Preparation: [
        "Incomplete source data may delay filing",
        "Compliance requirements may be misunderstood",
        "Supporting schedules may contain errors",
      ],
      default: [
        "Regulatory requirements may change",
        "Source documents may be incomplete",
      ],
    },
    Legal: {
      default: [
        "Key contractual terms may be ambiguous",
        "Regulatory obligations may be overlooked",
        "Timeline constraints may affect review depth",
      ],
    },
    Programming: {
      default: [
        "Requirements may be incomplete",
        "Existing code quality may affect delivery",
        "Integration dependencies may create delays",
      ],
    },
    Research: {
      default: [
        "Sources may be insufficient or outdated",
        "Scope may expand beyond the initial question",
        "Conclusions may require additional validation",
      ],
    },
    Writing: {
      default: [
        "Audience expectations may be unclear",
        "Source material may be incomplete",
        "Revision cycles may extend the timeline",
      ],
    },
  };

  function isKnown(value) {
    if (value == null) return false;
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed.length > 0 && !["unknown", "not sure", "not specified"].includes(trimmed.toLowerCase());
    }
    if (Array.isArray(value)) return value.length > 0;
    return true;
  }

  function normalizeConfidence(confidence) {
    if (confidence == null) return 0;
    return confidence <= 1 ? confidence : confidence / 100;
  }

  function getDomain(taskUnderstanding, intakeAnswers) {
    if (isKnown(taskUnderstanding?.detectedDomain) && taskUnderstanding.detectedDomain !== "Unknown") {
      return taskUnderstanding.detectedDomain;
    }
    return intakeAnswers.taskType || "Unknown";
  }

  function getEngagementType(intakeAnswers) {
    return (
      intakeAnswers.engagementType ||
      intakeAnswers.helpNeeded ||
      intakeAnswers.projectScope ||
      intakeAnswers.deliverableType ||
      null
    );
  }

  function getComplexity(taskUnderstanding, intakeAnswers) {
    return taskUnderstanding?.suggestedComplexity || intakeAnswers.complexity || null;
  }

  function getExpectedOutput(intakeAnswers) {
    return intakeAnswers.expectedOutput || intakeAnswers.outcome || null;
  }

  function getAvailableInputs(intakeAnswers) {
    if (Array.isArray(intakeAnswers.availableFiles) && intakeAnswers.availableFiles.length > 0) {
      return intakeAnswers.availableFiles;
    }

    if (isKnown(intakeAnswers.filesInvolved) && intakeAnswers.filesInvolved !== "No") {
      return [intakeAnswers.filesInvolved];
    }

    return [];
  }

  function getDeadline(intakeAnswers) {
    return intakeAnswers.deadline || intakeAnswers.dueDate || null;
  }

  function extractFormReference(goal) {
    const match = goal.match(/form\s+(\d+)/i);
    return match ? `Form ${match[1]}` : null;
  }

  function buildTaskSummary(originalGoal, domain, engagementType, availableInputs) {
    const formReference = extractFormReference(originalGoal);
    const inputSummary =
      availableInputs.length > 0 ? availableInputs.slice(0, 3).join(", ").toLowerCase() : "available materials";

    if (domain === "Tax" && engagementType === "Review" && formReference) {
      return `Review a ${formReference} against supporting ${inputSummary.includes("workpaper") ? "workpapers" : "source documents"} and document discrepancies.`;
    }

    if (domain === "Tax" && engagementType === "Preparation" && formReference) {
      return `Prepare ${formReference} using the available supporting records and complete required compliance steps.`;
    }

    if (domain === "Programming") {
      return "Develop or improve a software solution based on the stated technical requirements.";
    }

    if (domain === "Research") {
      return "Investigate the stated issue and synthesize findings into a structured analytical output.";
    }

    if (domain === "Legal") {
      return "Analyze the legal matter using the available documents and identify issues, risks, and next steps.";
    }

    if (domain === "Writing") {
      return "Produce or refine written content aligned with the requested deliverable.";
    }

    return "Complete the requested task using the available information and produce the expected deliverable.";
  }

  function buildPrimaryObjective(originalGoal, engagementType, expectedOutput, availableInputs) {
    const formReference = extractFormReference(originalGoal);
    const hasWorkpapers = availableInputs.some((item) => /workpaper/i.test(item));

    if (engagementType === "Review" && formReference && hasWorkpapers) {
      return "Determine whether the reported amounts agree to the supporting workpapers and leave review comments for exceptions.";
    }

    if (engagementType === "Review" && expectedOutput === "Comments") {
      return "Evaluate the available materials, identify exceptions or discrepancies, and document review comments.";
    }

    if (engagementType === "Preparation") {
      return "Gather required inputs, complete the deliverable accurately, and prepare it for review or filing.";
    }

    if (engagementType === "Research") {
      return "Analyze the relevant issue, evaluate supporting authority or sources, and summarize actionable conclusions.";
    }

    if (expectedOutput === "Memo") {
      return "Research the issue and prepare a concise memo explaining the analysis and recommended conclusion.";
    }

    if (expectedOutput === "Completed Return") {
      return "Prepare the required return accurately using the available source documents.";
    }

    return "Define the work required, execute the task using available inputs, and deliver the requested output.";
  }

  function getRequiredCapabilities(domain, engagementType) {
    const domainCapabilities = DOMAIN_CAPABILITIES[domain] || DOMAIN_CAPABILITIES.Writing;
    const engagementKey = engagementType && domainCapabilities[engagementType] ? engagementType : "default";
    return [...(domainCapabilities[engagementKey] || domainCapabilities.default)];
  }

  function getIdentifiedRisks(domain, engagementType) {
    const domainRisks = DOMAIN_RISKS[domain] || DOMAIN_RISKS.Writing;
    const engagementKey = engagementType && domainRisks[engagementType] ? engagementType : "default";
    return [...(domainRisks[engagementKey] || domainRisks.default)];
  }

  function goalProvidesTaxYear(originalGoal, intakeAnswers) {
    return /\b20\d{2}\b/.test(originalGoal) || isKnown(intakeAnswers.taxYear);
  }

  function goalProvidesEntity(originalGoal) {
    return /\b(inc|llc|corp|company|entity|client)\b/i.test(originalGoal);
  }

  function getMissingInformation(domain, originalGoal, intakeAnswers, deadline) {
    const candidates = DOMAIN_MISSING_INFO[domain] || [
      "Scope details",
      "Required inputs",
      "Due date",
      "Success criteria",
    ];

    return candidates.filter((item) => {
      const lower = item.toLowerCase();

      if (lower.includes("tax year")) return !goalProvidesTaxYear(originalGoal, intakeAnswers);
      if (lower.includes("entity name")) return !goalProvidesEntity(originalGoal);
      if (lower.includes("due date") || lower.includes("deadline")) return !isKnown(deadline);
      if (lower.includes("reviewer instructions")) return !isKnown(intakeAnswers.reviewerInstructions);

      return true;
    });
  }

  function getRecommendedWorkflowType(domain, engagementType, expectedOutput) {
    if (domain === "Tax" && engagementType === "Review") {
      return WORKFLOW_TYPES.DOCUMENT_REVIEW;
    }

    if (domain === "Tax" && engagementType === "Preparation") {
      return WORKFLOW_TYPES.COMPLIANCE;
    }

    if (domain === "Legal" && /review/i.test(String(engagementType))) {
      return WORKFLOW_TYPES.DOCUMENT_REVIEW;
    }

    if (domain === "Research" || engagementType === "Research") {
      return WORKFLOW_TYPES.RESEARCH;
    }

    if (domain === "Programming") {
      return WORKFLOW_TYPES.SOFTWARE;
    }

    if (domain === "Writing" || expectedOutput === "Memo") {
      return WORKFLOW_TYPES.DRAFTING;
    }

    if (/analysis|analyze|data/i.test(String(expectedOutput))) {
      return WORKFLOW_TYPES.DATA_ANALYSIS;
    }

    return WORKFLOW_TYPES.GENERAL;
  }

  function isObjectiveClear(originalGoal, primaryObjective) {
    return originalGoal.trim().length >= 20 && Boolean(primaryObjective);
  }

  function calculateReadinessScore({
    domain,
    engagementType,
    expectedOutput,
    availableInputs,
    complexity,
    deadline,
    originalGoal,
    primaryObjective,
  }) {
    let score = 0;

    if (isKnown(domain) && domain !== "Unknown") score += 15;
    if (isKnown(engagementType)) score += 15;
    if (isKnown(expectedOutput)) score += 15;
    if (availableInputs.length > 0) score += 15;
    if (isKnown(complexity) && complexity !== "Not sure") score += 10;
    if (isKnown(deadline)) score += 10;
    if (isObjectiveClear(originalGoal, primaryObjective)) score += 20;

    return Math.min(100, score);
  }

  function getReadinessStatus(score) {
    if (score <= 39) return "More Information Required";
    if (score <= 69) return "Partially Ready";
    return "Ready for Workflow Planning";
  }

  function buildReasoning(readinessScore, missingInformation) {
    if (readinessScore >= 70) {
      return "The task objective, engagement type, available files, and expected output are known. The task is ready for workflow planning, although several engagement-specific details remain missing.";
    }

    if (readinessScore >= 40) {
      return "Core task details are partially known, but additional information is needed before a reliable workflow plan can be generated.";
    }

    return `Important task details are still missing${missingInformation.length ? ", including " + missingInformation.slice(0, 2).join(" and ").toLowerCase() : ""}. More intake information is required before workflow planning can begin.`;
  }

  function analyzeWorkflow(input) {
    // FUTURE AI INTEGRATION:
    // Replace or augment this rule-based analysis with an LLM call that returns the same
    // structured object, enabling richer summaries, risk detection, and readiness scoring.

    const { originalGoal = "", taskUnderstanding = {}, intakeAnswers = {} } = input;

    const domain = getDomain(taskUnderstanding, intakeAnswers);
    const engagementType = getEngagementType(intakeAnswers);
    const complexity = getComplexity(taskUnderstanding, intakeAnswers);
    const expectedOutput = getExpectedOutput(intakeAnswers);
    const availableInputs = getAvailableInputs(intakeAnswers);
    const deadline = getDeadline(intakeAnswers);

    const taskSummary = buildTaskSummary(originalGoal, domain, engagementType, availableInputs);
    const primaryObjective = buildPrimaryObjective(
      originalGoal,
      engagementType,
      expectedOutput,
      availableInputs
    );
    const requiredCapabilities = getRequiredCapabilities(domain, engagementType);
    const identifiedRisks = getIdentifiedRisks(domain, engagementType);
    const missingInformation = getMissingInformation(domain, originalGoal, intakeAnswers, deadline);
    const recommendedWorkflowType = getRecommendedWorkflowType(domain, engagementType, expectedOutput);
    const readinessScore = calculateReadinessScore({
      domain,
      engagementType,
      expectedOutput,
      availableInputs,
      complexity,
      deadline,
      originalGoal,
      primaryObjective,
    });

    return {
      taskSummary,
      primaryObjective,
      engagementType: engagementType || "Not specified",
      domain,
      complexity: complexity || "Not specified",
      availableInputs,
      expectedOutput: expectedOutput || "Not specified",
      requiredCapabilities,
      identifiedRisks,
      missingInformation,
      recommendedWorkflowType,
      readinessScore,
      readinessStatus: getReadinessStatus(readinessScore),
      reasoning: buildReasoning(readinessScore, missingInformation),
    };
  }

  return {
    analyzeWorkflow,
    getReadinessStatus,
    WORKFLOW_TYPES,
  };
})();
