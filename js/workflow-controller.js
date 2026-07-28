const WorkflowController = (() => {
  const STEP_SECTIONS = {
    goal: ["goal-section"],
    understanding: ["task-understanding-section"],
    intake: ["chat-section"],
    analysis: ["workflow-analysis-section"],
    recommendation: ["recommendation-section"],
    prompt: ["prompt-section"],
    feedback: ["feedback-section"],
    complete: ["next-prompt-section", "workflow-complete-section"],
  };

  const ALL_SECTION_IDS = [
    "goal-section",
    "task-understanding-section",
    "chat-section",
    "workflow-analysis-section",
    "recommendation-section",
    "prompt-section",
    "feedback-section",
    "next-prompt-section",
    "workflow-complete-section",
  ];

  const STEP_ORDER = WorkflowProgressUI.getSteps().map((step) => step.id);

  let session = WorkflowSession.createEmptySession();
  let elements = {};
  let started = false;

  function init(config) {
    elements = {
      form: document.getElementById(config.formId),
      goalInput: document.getElementById(config.goalInputId),
      submitBtn: document.querySelector(`#${config.formId} .submit-btn`),
      actionsBar: document.getElementById(config.actionsBarId),
      backBtn: document.getElementById(config.backBtnId),
      continueBtn: document.getElementById(config.continueBtnId),
      editGoalBtn: document.getElementById(config.editGoalBtnId),
      editAnswersBtn: document.getElementById(config.editAnswersBtnId),
      restartBtn: document.getElementById(config.restartBtnId),
      copyPromptBtn: document.getElementById(config.copyPromptBtnId),
      submitResponseBtn: document.getElementById(config.submitResponseBtnId),
      finishBtn: document.getElementById(config.finishBtnId),
      statusBanner: document.getElementById(config.statusBannerId),
    };

    WorkflowProgressUI.init(config.progressId);

    elements.backBtn.addEventListener("click", goBack);
    elements.continueBtn.addEventListener("click", continueStep);
    elements.editGoalBtn.addEventListener("click", editGoal);
    elements.editAnswersBtn.addEventListener("click", editAnswers);
    elements.restartBtn.addEventListener("click", restartWorkflow);
    elements.copyPromptBtn.addEventListener("click", copyCurrentPrompt);
    elements.submitResponseBtn.addEventListener("click", submitAiResponse);
    elements.finishBtn.addEventListener("click", finishTask);

    elements.form.addEventListener("submit", handleGoalSubmit);

    RecommendationPromptUI.setCallbacks({
      onReady: handleRecommendationReady,
      onFeedbackComplete: handleFeedbackComplete,
      onError: handleRecommendationError,
    });

    IntakeEngine.setOnComplete(onIntakeComplete);

    restoreSession();
  }

  function markComplete(stepId) {
    if (!session.completedSteps.includes(stepId)) {
      session.completedSteps.push(stepId);
    }
  }

  function setStep(stepId) {
    session.currentStep = stepId;
    WorkflowSession.save(session);
    updateUI();
  }

  function showStatus(type, message) {
    elements.statusBanner.className = `ui-status ui-status--${type}`;
    elements.statusBanner.textContent = message;
    elements.statusBanner.classList.remove("hidden");
  }

  function hideStatus() {
    elements.statusBanner.classList.add("hidden");
    elements.statusBanner.textContent = "";
  }

  function hideAllSections() {
    ALL_SECTION_IDS.forEach((id) => {
      document.getElementById(id)?.classList.add("hidden");
    });
  }

  function showSectionsForStep(stepId) {
    hideAllSections();

    const sections = STEP_SECTIONS[stepId] || [];
    sections.forEach((sectionId) => {
      const section = document.getElementById(sectionId);
      if (section) section.classList.remove("hidden");
    });

    if (stepId !== "goal") {
      elements.actionsBar.classList.remove("hidden");
    }
  }

  function updateActionButtons() {
    const step = session.currentStep;
    const stepIndex = STEP_ORDER.indexOf(step);

    elements.backBtn.disabled = stepIndex <= 0 || step === "intake";
    elements.continueBtn.classList.toggle("hidden", ["goal", "intake", "complete"].includes(step));
    elements.copyPromptBtn.classList.toggle("hidden", !["prompt", "feedback", "complete"].includes(step));
    elements.submitResponseBtn.classList.toggle("hidden", step !== "feedback");
    elements.finishBtn.classList.toggle("hidden", step !== "complete");
    elements.editAnswersBtn.classList.toggle("hidden", !session.completedSteps.includes("intake"));
    elements.continueBtn.disabled = !canContinue(step);
  }

  function canContinue(step) {
    switch (step) {
      case "understanding":
        return Boolean(session.taskUnderstanding);
      case "analysis":
        return Boolean(session.workflowAnalysis);
      case "recommendation":
        return Boolean(session.platformRecommendation);
      case "prompt":
        return Boolean(session.promptResult?.generatedPrompt);
      case "feedback":
        return Boolean(document.getElementById("ai-response-input")?.value.trim());
      case "complete":
        return false;
      default:
        return true;
    }
  }

  function updateUI() {
    if (session.currentStep === "goal" && !started) {
      WorkflowProgressUI.hide();
    } else {
      WorkflowProgressUI.render(session.currentStep, session.completedSteps);
    }

    showSectionsForStep(session.currentStep);
    updateActionButtons();
  }

  function restoreSession() {
    session = WorkflowSession.load();

    if (!session.goal || session.currentStep === "goal") {
      showSectionsForStep("goal");
      return;
    }

    started = true;
    elements.goalInput.value = session.goal;
    elements.goalInput.disabled = true;
    elements.submitBtn.disabled = true;

    if (session.taskUnderstanding) {
      TaskUnderstandingUI.render(session.taskUnderstanding);
    }

    if (session.workflowAnalysis) {
      WorkflowAnalysisUI.render(session.workflowAnalysis);

      if (session.currentStep !== "intake" && !session.platformRecommendation) {
        RecommendationPromptUI.start(session.workflowAnalysis, {
          originalGoal: session.goal,
          intakeAnswers: session.intakeAnswers || {},
          taskUnderstanding: session.taskUnderstanding || {},
        });
      }
    }

    if (session.lastIterativeResult) {
      renderCompleteSection(session.lastIterativeResult);
    }

    updateUI();
    showStatus("empty", "Session restored for this browser tab.");
  }

  function handleGoalSubmit(event) {
    event.preventDefault();
    if (started) return;

    const goal = elements.goalInput.value.trim();
    if (!goal) {
      elements.goalInput.focus();
      elements.goalInput.setAttribute("aria-invalid", "true");
      showStatus("error", "Please describe your goal before continuing.");
      return;
    }

    hideStatus();
    elements.goalInput.removeAttribute("aria-invalid");
    started = true;
    elements.goalInput.disabled = true;
    elements.submitBtn.disabled = true;

    session = WorkflowSession.createEmptySession();
    session.sessionId = `session-${Date.now()}`;
    session.goal = goal;
    session.taskUnderstanding = TaskUnderstanding.analyzeGoal(goal);

    markComplete("goal");
    setStep("understanding");

    TaskUnderstandingUI.render(session.taskUnderstanding);
    markComplete("understanding");
    setStep("intake");

    WorkflowSession.save(session);

    Chat.show();
    IntakeEngine.start(goal, session.taskUnderstanding);
  }

  function onIntakeComplete(payload) {
    session.goal = payload.goal;
    session.taskUnderstanding = payload.taskAnalysis;
    session.intakeAnswers = payload.intakeAnswers;
    session.workflowAnalysis = payload.workflowAnalysis;

    markComplete("intake");
    WorkflowAnalysisUI.render(session.workflowAnalysis);
    markComplete("analysis");
    setStep("analysis");

    WorkflowSession.save(session);

    RecommendationPromptUI.start(session.workflowAnalysis, {
      originalGoal: payload.goal,
      intakeAnswers: payload.intakeAnswers,
      taskUnderstanding: payload.taskAnalysis || {},
    });
  }

  function handleRecommendationReady(data) {
    session.platformRecommendation = data.platformRecommendation;
    session.modelRecommendation = data.modelRecommendation;
    session.promptResult = data.promptResult;
    session.iterativeSession = data.session;

    hideStatus();
    WorkflowSession.save(session);
  }

  function handleRecommendationError(error) {
    session.error = error?.message || "Recommendation or prompt generation failed.";
    WorkflowSession.save(session);
    showStatus("error", `${session.error} Use Back or Restart to recover.`);
  }

  function handleFeedbackComplete(result) {
    session.lastIterativeResult = result;
    session.iterativeSession = RecommendationPromptUI.getSession();

    if (result.taskStatus === "complete") {
      markComplete("feedback");
      markComplete("complete");
      renderCompleteSection(result);
      setStep("complete");
      WorkflowSession.save(session);
      showStatus("empty", "Task complete. You can restart the workflow to begin again.");
      return;
    }

    markComplete("feedback");
    setStep("complete");
    hideStatus();
    WorkflowSession.save(session);
  }

  function renderCompleteSection(result) {
    const section = document.getElementById("workflow-complete-section");
    const content = document.getElementById("workflow-complete-content");
    content.innerHTML = "";

    const heading = document.createElement("h2");
    heading.className = "subtitle understanding-heading";
    heading.textContent = "Task Complete";
    content.appendChild(heading);

    const message = document.createElement("p");
    message.className = "understanding-row";
    message.textContent =
      result.responseAssessment?.summary ||
      "Your workflow session is complete. Review the final prompt and recommendations above.";
    content.appendChild(message);

    section.classList.remove("hidden");
  }

  function goBack() {
    const index = STEP_ORDER.indexOf(session.currentStep);
    if (index <= 0) return;

    let previousStep = STEP_ORDER[index - 1];

    if (previousStep === "intake" && session.completedSteps.includes("intake")) {
      previousStep = STEP_ORDER[index - 2] || previousStep;
    }

    setStep(previousStep);
    hideStatus();
  }

  function continueStep() {
    if (!canContinue(session.currentStep)) {
      showStatus("error", "Required information is missing for this step.");
      return;
    }

    hideStatus();
    const index = STEP_ORDER.indexOf(session.currentStep);
    const nextStep = STEP_ORDER[index + 1];
    if (!nextStep) return;

    if (nextStep === "recommendation") {
      markComplete("analysis");
    }

    if (nextStep === "prompt") {
      markComplete("recommendation");
    }

    if (nextStep === "feedback") {
      markComplete("prompt");
    }

    setStep(nextStep);
  }

  function editGoal() {
    const confirmed = window.confirm("Edit your goal? This will restart the workflow.");
    if (!confirmed) return;
    restartWorkflow();
    elements.goalInput.disabled = false;
    elements.submitBtn.disabled = false;
    elements.goalInput.focus();
    started = false;
    setStep("goal");
  }

  function editAnswers() {
    showStatus(
      "empty",
      "To change intake answers, restart the workflow or update your goal and submit again."
    );
    setStep("intake");
  }

  function restartWorkflow() {
    session = WorkflowSession.clear();
    started = false;
    hideStatus();
    hideAllSections();
    WorkflowProgressUI.hide();
    elements.actionsBar.classList.add("hidden");

    elements.goalInput.value = "";
    elements.goalInput.disabled = false;
    elements.submitBtn.disabled = false;

    document.getElementById("workflow-complete-section")?.classList.add("hidden");
    document.getElementById("chat-messages").innerHTML = "";

    [
      "task-understanding-content",
      "workflow-analysis-content",
      "recommendation-content",
      "prompt-content",
      "feedback-content",
      "next-prompt-content",
      "workflow-complete-content",
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = "";
    });

    setStep("goal");
    showSectionsForStep("goal");
  }

  async function copyCurrentPrompt() {
    const promptText =
      session.promptResult?.generatedPrompt ||
      document.getElementById("generated-prompt-text")?.textContent ||
      session.lastIterativeResult?.nextPrompt;

    if (!promptText) {
      showStatus("error", "No prompt is available to copy yet.");
      return;
    }

    try {
      await navigator.clipboard.writeText(promptText);
      showStatus("empty", "Prompt copied to clipboard.");
    } catch (error) {
      showStatus("error", "Copy failed. Please copy the prompt manually.");
    }
  }

  function submitAiResponse() {
    const aiResponse = document.getElementById("ai-response-input")?.value.trim();

    if (!aiResponse) {
      showStatus("error", "Please paste the AI response before submitting.");
      document.getElementById("ai-response-input")?.focus();
      return;
    }

    hideStatus();
    session.aiResponse = aiResponse;
    WorkflowSession.save(session);
    showStatus("empty", "AI response saved. Choose a feedback option below.");
    updateActionButtons();
  }

  function finishTask() {
    RecommendationPromptUI.submitFeedback("satisfactory");
  }

  return {
    init,
    onIntakeComplete,
    getSession: () => session,
  };
})();
