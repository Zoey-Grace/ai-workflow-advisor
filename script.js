Chat.init(
  "chat-section",
  "chat-messages",
  "chat-options",
  "chat-reply-form",
  "chat-reply-input"
);

TaskUnderstandingUI.init("task-understanding-section", "task-understanding-content");
IntakeProgressUI.init("intake-progress");
WorkflowAnalysisUI.init("workflow-analysis-section", "workflow-analysis-content");
RecommendationPromptUI.init({
  recommendationSectionId: "recommendation-section",
  recommendationContentId: "recommendation-content",
  promptSectionId: "prompt-section",
  promptContentId: "prompt-content",
  feedbackSectionId: "feedback-section",
  feedbackContentId: "feedback-content",
  nextPromptSectionId: "next-prompt-section",
  nextPromptContentId: "next-prompt-content",
});

WorkflowController.init({
  formId: "goal-form",
  goalInputId: "goal-input",
  progressId: "workflow-progress",
  actionsBarId: "workflow-actions",
  statusBannerId: "workflow-status-banner",
  backBtnId: "workflow-back-btn",
  continueBtnId: "workflow-continue-btn",
  editGoalBtnId: "workflow-edit-goal-btn",
  editAnswersBtnId: "workflow-edit-answers-btn",
  restartBtnId: "workflow-restart-btn",
  copyPromptBtnId: "workflow-copy-prompt-btn",
  submitResponseBtnId: "workflow-submit-response-btn",
  finishBtnId: "workflow-finish-btn",
});
