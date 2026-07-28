const IterativePrompt = (() => {
  const TASK_STATUS = {
    IN_PROGRESS: "inProgress",
    WAITING_FOR_USER: "waitingForUser",
    NEEDS_CLARIFICATION: "needsClarification",
    COMPLETE: "complete",
    STOPPED: "stopped",
  };

  const FEEDBACK_TYPES = {
    SATISFACTORY: "satisfactory",
    NEEDS_MORE_DETAIL: "needsMoreDetail",
    INCORRECT_DIRECTION: "incorrectDirection",
    MISSING_INFORMATION: "missingInformation",
    NEEDS_REVISION: "needsRevision",
    CUSTOM: "customFeedback",
  };

  const RESPONSE_GAP_PATTERNS = [
    /missing information/i,
    /not provided/i,
    /need more (information|detail|context)/i,
    /unclear/i,
    /cannot determine/i,
    /unable to (verify|confirm|complete)/i,
    /please provide/i,
    /additional (information|details)/i,
    /tbd/i,
    /open question/i,
  ];

  const FORMAT_MARKERS = {
    Comments: [/issue/i, /finding/i, /comment/i, /recommend/i],
    Memo: [/background/i, /analysis/i, /conclusion/i, /memo/i],
    Summary: [/summary/i, /finding/i, /key point/i],
    Checklist: [/checklist/i, /pass|fail|needs review/i],
    "Working code": [/code|function|implementation|```/i],
    Workflow: [/workflow|phase|step/i],
  };

  function normalizeList(value) {
    if (!value) return [];
    return Array.isArray(value) ? value.filter(Boolean) : [value].filter(Boolean);
  }

  function isKnown(value) {
    if (value == null) return false;
    if (typeof value === "string") return value.trim().length > 0;
    return true;
  }

  function normalizeFeedback(userFeedback = {}) {
    if (userFeedback == null) {
      return { type: null, customFeedback: null };
    }

    if (typeof userFeedback === "string") {
      return { type: userFeedback, customFeedback: null };
    }

    return {
      type: userFeedback.type || userFeedback.feedbackType || null,
      customFeedback: userFeedback.customFeedback || userFeedback.message || null,
    };
  }

  function ensureSessionShape(sessionData = {}) {
    sessionData.sessionId = sessionData.sessionId || `session-${Date.now()}`;
    sessionData.userGoal =
      sessionData.userGoal ||
      sessionData.workflowAnalysis?.originalGoal ||
      sessionData.workflowAnalysis?.goal ||
      null;
    sessionData.workflowAnalysis = sessionData.workflowAnalysis || {};
    sessionData.platformRecommendation = sessionData.platformRecommendation || null;
    sessionData.modelRecommendation = sessionData.modelRecommendation || null;
    sessionData.promptHistory = normalizeList(sessionData.promptHistory);
    sessionData.responseHistory = normalizeList(sessionData.responseHistory);
    sessionData.feedbackHistory = normalizeList(sessionData.feedbackHistory);
    sessionData.currentStep = Number.isInteger(sessionData.currentStep) ? sessionData.currentStep : 0;
    sessionData.taskStatus = sessionData.taskStatus || TASK_STATUS.IN_PROGRESS;
    return sessionData;
  }

  function getDesiredOutput(session) {
    return (
      session.workflowAnalysis?.expectedOutput ||
      session.workflowAnalysis?.desiredOutput ||
      null
    );
  }

  function extractResponseGaps(aiResponse) {
    if (!isKnown(aiResponse)) return [];

    const gaps = [];
    RESPONSE_GAP_PATTERNS.forEach((pattern) => {
      const match = aiResponse.match(pattern);
      if (match) gaps.push(match[0]);
    });

    return [...new Set(gaps.map((gap) => gap.trim()))];
  }

  function assessResponse(session, aiResponse) {
    const responseText = String(aiResponse || "").trim();
    const desiredOutput = getDesiredOutput(session);
    const userGoal = session.userGoal || "";
    const workflowMissing = normalizeList(session.workflowAnalysis?.missingInformation);

    const goalTokens = userGoal
      .toLowerCase()
      .split(/\W+/)
      .filter((token) => token.length > 4)
      .slice(0, 6);

    const loweredResponse = responseText.toLowerCase();
    const addressesGoal =
      responseText.length >= 80 &&
      (goalTokens.length === 0 || goalTokens.some((token) => loweredResponse.includes(token)));

    let followsFormat = true;
    if (desiredOutput && FORMAT_MARKERS[desiredOutput]) {
      followsFormat = FORMAT_MARKERS[desiredOutput].some((pattern) => pattern.test(responseText));
    }

    const detectedGaps = extractResponseGaps(responseText);
    const missingInformation = [
      ...workflowMissing,
      ...detectedGaps.filter((gap) => !workflowMissing.includes(gap)),
    ];

    const respectsConstraints =
      !/assume(d|s)?\b/i.test(responseText) || /do not assume|without assuming/i.test(responseText);

    const responseMissingInfo = detectedGaps.length > 0 || workflowMissing.length > 0;
    const requiresCorrection = responseText.length < 40 || !addressesGoal;
    const completeEnough =
      addressesGoal &&
      followsFormat &&
      !responseMissingInfo &&
      responseText.length >= 120;

    return {
      addressesGoal,
      followsFormat,
      respectsConstraints,
      missingInformation,
      requiresCorrection,
      completeEnough,
      summary: completeEnough
        ? "The response appears sufficiently complete for the current step."
        : "The response appears incomplete or needs refinement.",
    };
  }

  function buildInitialPrompt(session, warnings) {
    if (typeof PromptGeneration === "undefined") {
      warnings.push("PromptGeneration module unavailable; using fallback initial prompt.");
      return [
        "## Objective",
        session.userGoal || "Complete the requested task using the supplied information.",
        "",
        "## Instructions",
        "Provide a structured response and identify any missing information instead of guessing.",
      ].join("\n");
    }

    const generated = PromptGeneration.generatePrompt(
      session.workflowAnalysis,
      session.platformRecommendation,
      session.modelRecommendation
    );

    warnings.push(...generated.warnings);
    return generated.generatedPrompt;
  }

  function buildRefinementPrompt(session, aiResponse, assessment, feedback) {
    return [
      "## Follow-Up Objective",
      "Refine the prior response with more detail while staying aligned to the original task.",
      "",
      "## Original Goal",
      session.userGoal || "Not specified",
      "",
      "## Prior Response Summary",
      "Review the previous AI response and expand only where detail is insufficient.",
      "",
      "## Required Improvements",
      `- Provide more detail in areas that were too brief.`,
      feedback.customFeedback ? `- User feedback: ${feedback.customFeedback}` : null,
      assessment.missingInformation.length
        ? `- Address these information gaps: ${assessment.missingInformation.join(", ")}`
        : null,
      "",
      "## Constraints",
      "Do not invent missing facts. Clearly separate confirmed findings from open questions.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  function buildCorrectionPrompt(session, feedback) {
    return [
      "## Correction Request",
      "The previous response did not follow the requested direction. Revise the answer using the guidance below.",
      "",
      "## Original Goal",
      session.userGoal || "Not specified",
      "",
      "## Correction Guidance",
      feedback.type === FEEDBACK_TYPES.INCORRECT_DIRECTION
        ? "Reset the response direction and focus on the original objective rather than the prior approach."
        : "Revise the prior response based on the requested changes.",
      feedback.customFeedback ? `User feedback: ${feedback.customFeedback}` : null,
      "",
      "## Constraints",
      "Do not assume unavailable information. Ask clarifying questions if required inputs are missing.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  function buildClarificationPrompt(session, assessment, feedback) {
    const missingItems = assessment.missingInformation.length
      ? assessment.missingInformation
      : ["Required task details"];

    return [
      "## Clarification Needed",
      "The task cannot be completed reliably until the following information is provided.",
      "",
      "## Missing Information",
      ...missingItems.map((item) => `- ${item}`),
      "",
      "## Instructions",
      "Ask concise clarification questions about the missing items above.",
      "Do not proceed as if the missing information is already known.",
      feedback.customFeedback ? `\nUser note: ${feedback.customFeedback}` : null,
    ]
      .filter(Boolean)
      .join("\n");
  }

  function buildRevisionPrompt(session, aiResponse, assessment, feedback) {
    return [
      "## Revision Request",
      "Revise the previous response while preserving valid portions of the earlier work.",
      "",
      "## Original Goal",
      session.userGoal || "Not specified",
      "",
      "## Revision Focus",
      "- Correct identified weaknesses in the prior response.",
      assessment.followsFormat
        ? "- Maintain the requested output format."
        : `- Restructure the answer to match the requested output: ${getDesiredOutput(session) || "the required format"}.`,
      feedback.customFeedback ? `- User feedback: ${feedback.customFeedback}` : null,
      "",
      "## Constraints",
      "Do not fabricate missing facts. Explicitly list any remaining gaps.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  function buildCompletionPrompt(session) {
    return [
      "## Task Completion",
      "The current response is satisfactory for this workflow step.",
      "",
      "## Original Goal",
      session.userGoal || "Not specified",
      "",
      "## Next Step",
      "No further prompt is required unless the user starts a new refinement cycle.",
    ].join("\n");
  }

  function appendHistory(session, step, prompt, response, feedback) {
    if (isKnown(prompt)) {
      session.promptHistory.push({ step, prompt });
    }

    if (isKnown(response)) {
      session.responseHistory.push({ step, response });
    }

    if (feedback?.type) {
      session.feedbackHistory.push({ step, feedback: feedback.type, customFeedback: feedback.customFeedback || null });
    }
  }

  function resolveRecommendations(session, warnings) {
    if (!session.platformRecommendation && typeof PlatformRecommendation !== "undefined") {
      session.platformRecommendation = PlatformRecommendation.recommendPlatform(session.workflowAnalysis);
      warnings.push("Platform recommendation was generated automatically for iterative prompt support.");
    }

    if (!session.modelRecommendation && typeof ModelRecommendation !== "undefined") {
      session.modelRecommendation = ModelRecommendation.recommendModel(
        session.workflowAnalysis,
        session.platformRecommendation
      );
      warnings.push("Model recommendation was generated automatically for iterative prompt support.");
    }
  }

  function generateNextPrompt(sessionData = {}, aiResponse = "", userFeedback = {}) {
    // FUTURE AI INTEGRATION:
    // Replace rule-based response assessment and follow-up prompt drafting with
    // LLM-assisted evaluation while preserving this function signature and session shape.

    const session = ensureSessionShape(sessionData);
    const feedback = normalizeFeedback(userFeedback);
    const warnings = [];
    const reasons = [];

    if (!isKnown(session.userGoal) && !isKnown(session.workflowAnalysis)) {
      warnings.push("Session data is incomplete; iterative prompt quality may be limited.");
    }

    resolveRecommendations(session, warnings);

    const isInitialStep = session.promptHistory.length === 0 && !isKnown(aiResponse);
    if (isInitialStep) {
      const initialPrompt = buildInitialPrompt(session, warnings);
      session.currentStep = 1;
      session.taskStatus = TASK_STATUS.WAITING_FOR_USER;
      appendHistory(session, session.currentStep, initialPrompt, null, null);

      return {
        nextPrompt: initialPrompt,
        currentStep: session.currentStep,
        taskStatus: session.taskStatus,
        responseAssessment: null,
        reasons: ["Initial prompt generated from workflow analysis and platform recommendations."],
        missingInformation: normalizeList(session.workflowAnalysis?.missingInformation),
        warnings,
        shouldContinue: true,
      };
    }

    if (!isKnown(aiResponse)) {
      warnings.push("AI response was not provided; unable to assess prior output.");
      session.taskStatus = TASK_STATUS.NEEDS_CLARIFICATION;

      return {
        nextPrompt: buildClarificationPrompt(
          session,
          { missingInformation: ["Prior AI response"] },
          feedback
        ),
        currentStep: session.currentStep,
        taskStatus: session.taskStatus,
        responseAssessment: null,
        reasons: ["An AI response is required before generating the next iterative prompt."],
        missingInformation: ["Prior AI response"],
        warnings,
        shouldContinue: true,
      };
    }

    const assessment = assessResponse(session, aiResponse);
    session.currentStep += 1;

    if (feedback.type === FEEDBACK_TYPES.SATISFACTORY || assessment.completeEnough) {
      session.taskStatus = TASK_STATUS.COMPLETE;
      appendHistory(session, session.currentStep, null, aiResponse, feedback);

      return {
        nextPrompt: buildCompletionPrompt(session),
        currentStep: session.currentStep,
        taskStatus: session.taskStatus,
        responseAssessment: assessment,
        reasons: ["The response satisfies the current workflow step."],
        missingInformation: assessment.missingInformation,
        warnings,
        shouldContinue: false,
      };
    }

    let nextPrompt = "";
    let taskStatus = TASK_STATUS.IN_PROGRESS;

    switch (feedback.type) {
      case FEEDBACK_TYPES.NEEDS_MORE_DETAIL:
        nextPrompt = buildRefinementPrompt(session, aiResponse, assessment, feedback);
        reasons.push("User requested more detail in the prior response.");
        break;

      case FEEDBACK_TYPES.INCORRECT_DIRECTION:
        nextPrompt = buildCorrectionPrompt(session, feedback);
        taskStatus = TASK_STATUS.IN_PROGRESS;
        reasons.push("User indicated the prior response direction was incorrect.");
        break;

      case FEEDBACK_TYPES.MISSING_INFORMATION:
      case FEEDBACK_TYPES.CUSTOM:
        if (feedback.type === FEEDBACK_TYPES.MISSING_INFORMATION || assessment.missingInformation.length > 0) {
          nextPrompt = buildClarificationPrompt(session, assessment, feedback);
          taskStatus = TASK_STATUS.NEEDS_CLARIFICATION;
          reasons.push("Missing information must be clarified before continuing.");
        } else if (feedback.customFeedback) {
          nextPrompt = buildRevisionPrompt(session, aiResponse, assessment, feedback);
          reasons.push("Custom user feedback requires a targeted revision prompt.");
        }
        break;

      case FEEDBACK_TYPES.NEEDS_REVISION:
        nextPrompt = buildRevisionPrompt(session, aiResponse, assessment, feedback);
        reasons.push("User requested a revision of the prior response.");
        break;

      default:
        if (assessment.missingInformation.length > 0) {
          nextPrompt = buildClarificationPrompt(session, assessment, feedback);
          taskStatus = TASK_STATUS.NEEDS_CLARIFICATION;
          reasons.push("The AI response identified missing information.");
        } else if (assessment.requiresCorrection) {
          nextPrompt = buildRevisionPrompt(session, aiResponse, assessment, feedback);
          reasons.push("The AI response appears incomplete or misaligned with the goal.");
        } else {
          nextPrompt = buildRefinementPrompt(session, aiResponse, assessment, feedback);
          reasons.push("The AI response needs refinement before the task can continue.");
        }
        break;
    }

    if (!nextPrompt) {
      nextPrompt = buildRefinementPrompt(session, aiResponse, assessment, feedback);
      reasons.push("Fallback refinement prompt applied.");
    }

    session.taskStatus = taskStatus;
    appendHistory(session, session.currentStep, nextPrompt, aiResponse, feedback);

    return {
      nextPrompt,
      currentStep: session.currentStep,
      taskStatus: session.taskStatus,
      responseAssessment: assessment,
      reasons,
      missingInformation: assessment.missingInformation,
      warnings,
      shouldContinue: session.taskStatus !== TASK_STATUS.COMPLETE,
    };
  }

  return {
    generateNextPrompt,
    TASK_STATUS,
    FEEDBACK_TYPES,
  };
})();
