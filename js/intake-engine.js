const IntakeEngine = (() => {
  const WELCOME_MESSAGE =
    "Great. Before recommending the best workflow, I'd like to understand your task.";

  const COMPLETION_MESSAGE =
    "Thank you.\nI'm now analyzing your workflow requirements.";

  let answers = {};
  let activeQuestions = [];
  let currentIndex = 0;
  let pendingFollowUp = null;
  let taskAnalysis = null;
  let onCompleteCallback = null;

  function setOnComplete(callback) {
    onCompleteCallback = callback;
  }

  function askCurrentQuestion() {
    Chat.hideAllInputs();

    const question = activeQuestions[currentIndex];
    Chat.addMessage(question.question, "ai");

    if (question.type === "buttons") {
      const preselected = TaskUnderstanding.getPreselection(question.id, taskAnalysis);
      const validPreselection =
        preselected && question.options.includes(preselected) ? preselected : null;

      Chat.showOptions(question.options, handleChoice, validPreselection);
      return;
    }

    if (question.type === "multi-select") {
      Chat.showMultiSelect(question.options, handleMultiSelect);
      return;
    }

    Chat.showReplyInput(handleTextAnswer);
  }

  function askFollowUp(followUp) {
    Chat.hideAllInputs();
    Chat.addMessage(followUp.text, "ai");
    Chat.showReplyInput(handleTextAnswer);
  }

  function getQuestionLabel(question) {
    return question.label || AdaptiveIntake.getQuestionLabel(question.id);
  }

  function markQuestionComplete(question) {
    const label = getQuestionLabel(question);
    const value = answers[question.id];
    const displayValue = Array.isArray(value) ? value.join(", ") : value;
    IntakeProgressUI.markCollected(label, displayValue);
  }

  function handleChoice(option) {
    const question = activeQuestions[currentIndex];
    answers[question.id] = option;

    Chat.addMessage(option, "user");
    markQuestionComplete(question);

    if (question.otherFollowUp && option === "Other") {
      pendingFollowUp = question.otherFollowUp;
      askFollowUp(pendingFollowUp);
      return;
    }

    advance();
  }

  function handleMultiSelect(selectedOptions) {
    const question = activeQuestions[currentIndex];
    answers[question.id] = selectedOptions;

    Chat.addMessage(selectedOptions.join(", "), "user");
    markQuestionComplete(question);
    advance();
  }

  function handleTextAnswer(text) {
    if (pendingFollowUp) {
      answers[pendingFollowUp.field] = text;
      pendingFollowUp = null;
    } else {
      const question = activeQuestions[currentIndex];
      answers[question.id] = text;
      markQuestionComplete(question);
    }

    Chat.addMessage(text, "user");
    Chat.hideReplyInput();
    advance();
  }

  function advance() {
    currentIndex += 1;

    if (currentIndex < activeQuestions.length) {
      askCurrentQuestion();
    } else {
      complete();
    }
  }

  function complete() {
    Chat.hideAllInputs();
    Chat.addMessage(COMPLETION_MESSAGE, "ai");

    const { goal, ...intakeAnswers } = answers;

    const workflowInput = {
      originalGoal: goal,
      taskUnderstanding: taskAnalysis || {},
      intakeAnswers,
    };

    const workflowAnalysis = WorkflowAnalysis.analyzeWorkflow(workflowInput);
    const payload = {
      goal,
      intakeAnswers,
      taskAnalysis,
      workflowAnalysis,
      workflowInput,
    };

    if (onCompleteCallback) {
      onCompleteCallback(payload);
    } else {
      WorkflowAnalysisUI.render(workflowAnalysis);

      if (typeof RecommendationPromptUI !== "undefined") {
        RecommendationPromptUI.start(workflowAnalysis, {
          originalGoal: goal,
          intakeAnswers,
          taskUnderstanding: taskAnalysis || {},
        });
      }
    }

    console.log("Intake complete — collected answers:", answers);
    console.log("Workflow analysis:", workflowAnalysis);
  }

  function start(goal, analysis = null) {
    answers = { goal };
    currentIndex = 0;
    pendingFollowUp = null;
    taskAnalysis = analysis;

    const plan = AdaptiveIntake.buildIntakePlan(analysis || {}, goal);

    plan.knownFields.forEach((field) => {
      answers[field.id] = field.rawValue ?? field.value;
    });

    activeQuestions = plan.questions;

    IntakeProgressUI.render(plan.knownFields, plan.questions);

    Chat.addMessage(goal, "user");
    Chat.addMessage(WELCOME_MESSAGE, "ai");

    if (activeQuestions.length === 0) {
      complete();
      return;
    }

    askCurrentQuestion();
  }

  return { start, setOnComplete };
})();
