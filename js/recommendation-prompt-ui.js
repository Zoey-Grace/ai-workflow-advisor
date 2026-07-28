const RecommendationPromptUI = (() => {
  const FEEDBACK_OPTIONS = [
    { id: "satisfactory", label: "Satisfactory" },
    { id: "needsMoreDetail", label: "Needs More Detail" },
    { id: "incorrectDirection", label: "Incorrect Direction" },
    { id: "missingInformation", label: "Missing Information" },
    { id: "needsRevision", label: "Needs Revision" },
    { id: "customFeedback", label: "Custom Feedback" },
  ];

  let elements = {};
  let session = null;
  let currentPromptResult = null;
  let currentPlatformRec = null;
  let currentModelRec = null;
  let workflowAnalysis = null;
  let callbacks = {};

  function setCallbacks(nextCallbacks = {}) {
    callbacks = { ...callbacks, ...nextCallbacks };
  }

  function init(config) {
    elements = {
      recommendationSection: document.getElementById(config.recommendationSectionId),
      recommendationContent: document.getElementById(config.recommendationContentId),
      promptSection: document.getElementById(config.promptSectionId),
      promptContent: document.getElementById(config.promptContentId),
      feedbackSection: document.getElementById(config.feedbackSectionId),
      feedbackContent: document.getElementById(config.feedbackContentId),
      nextPromptSection: document.getElementById(config.nextPromptSectionId),
      nextPromptContent: document.getElementById(config.nextPromptContentId),
    };
  }

  function buildRecommendationViewModel(platformRec, modelRec) {
    return {
      platform: platformRec?.recommendedPlatform || "Unknown",
      platformId: platformRec?.recommendedPlatformId || "unknown",
      model: modelRec?.recommendedModel || "Unknown",
      modelId: modelRec?.recommendedModelId || "unknown",
      confidenceScore: platformRec?.confidenceScore ?? 0,
      reasons: platformRec?.reasons || [],
      alternatives: platformRec?.alternatives || [],
      estimatedSpeed: modelRec?.estimatedSpeed || platformRec?.estimatedSpeed || "medium",
      estimatedCost: modelRec?.estimatedCost || platformRec?.estimatedCost || "medium",
      warnings: [...(platformRec?.warnings || []), ...(modelRec?.warnings || [])],
    };
  }

  function buildPromptViewModel(promptResult) {
    return {
      generatedPrompt: promptResult?.generatedPrompt || "",
      platformId: promptResult?.platformId || "unknown",
      modelId: promptResult?.modelId || "unknown",
      platformName: promptResult?.promptInputs?.selectedPlatform || "Unknown",
      modelName: promptResult?.promptInputs?.selectedModel || "Unknown",
      assumptions: promptResult?.assumptions || [],
      missingInformation: promptResult?.missingInformation || [],
      warnings: promptResult?.warnings || [],
    };
  }

  function createSectionHeading(text) {
    const heading = document.createElement("h2");
    heading.className = "subtitle understanding-heading";
    heading.textContent = text;
    return heading;
  }

  function createRow(label, value) {
    const row = document.createElement("p");
    row.className = "understanding-row";
    row.innerHTML = `<strong class="understanding-label">${label}</strong><br><span class="understanding-value">${value}</span>`;
    return row;
  }

  function createListSection(label, items, emptyText = "None") {
    const wrapper = document.createElement("div");
    wrapper.className = "understanding-row";
    wrapper.innerHTML = `<strong class="understanding-label">${label}</strong>`;

    const list = document.createElement("ul");
    list.className = "intake-progress-list";

    if (!items?.length) {
      const item = document.createElement("li");
      item.className = "intake-progress-item";
      item.textContent = emptyText;
      list.appendChild(item);
    } else {
      items.forEach((entry) => {
        const item = document.createElement("li");
        item.className = "intake-progress-item";
        item.textContent = typeof entry === "string" ? entry : `${entry.platform || entry.model}: ${entry.reason || ""}`.trim();
        list.appendChild(item);
      });
    }

    wrapper.appendChild(list);
    return wrapper;
  }

  function createStatusMessage(type, message) {
    const box = document.createElement("p");
    box.className = `ui-status ui-status--${type}`;
    box.setAttribute("role", type === "error" ? "alert" : "status");
    box.textContent = message;
    return box;
  }

  function showSection(sectionEl) {
    sectionEl.classList.remove("hidden");
  }

  function renderLoading(container, message) {
    container.innerHTML = "";
    container.appendChild(createStatusMessage("loading", message));
    showSection(container.closest(".chat-section"));
  }

  function renderError(container, message) {
    container.innerHTML = "";
    container.appendChild(createStatusMessage("error", message || "Unable to generate recommendations right now."));
    showSection(container.closest(".chat-section"));
  }

  function renderEmpty(container, message) {
    container.innerHTML = "";
    container.appendChild(createStatusMessage("empty", message || "No recommendation data available yet."));
    showSection(container.closest(".chat-section"));
  }

  function renderRecommendation(platformRec, modelRec) {
    const viewModel = buildRecommendationViewModel(platformRec, modelRec);
    const content = elements.recommendationContent;
    content.innerHTML = "";

    content.appendChild(createSectionHeading("Platform Recommendation"));
    content.appendChild(createRow("Recommended Platform", viewModel.platform));
    content.appendChild(createRow("Recommended Model", viewModel.model));
    content.appendChild(createRow("Confidence Score", `${viewModel.confidenceScore}%`));
    content.appendChild(createListSection("Main Reasons", viewModel.reasons));
    content.appendChild(createListSection("Alternatives", viewModel.alternatives, "No alternatives available"));
    content.appendChild(createRow("Estimated Speed", viewModel.estimatedSpeed));
    content.appendChild(createRow("Estimated Cost", viewModel.estimatedCost));

    if (viewModel.warnings.length) {
      content.appendChild(createListSection("Warnings", viewModel.warnings, "None"));
    }

    showSection(elements.recommendationSection);
  }

  function renderPrompt(promptResult) {
    const viewModel = buildPromptViewModel(promptResult);
    const content = elements.promptContent;
    content.innerHTML = "";

    content.appendChild(createSectionHeading("Generated Prompt"));

    const meta = document.createElement("p");
    meta.className = "understanding-row";
    meta.innerHTML = `<strong class="understanding-label">Platform / Model</strong><br><span class="understanding-value">${viewModel.platformName} · ${viewModel.modelName}</span>`;
    content.appendChild(meta);

    const promptBox = document.createElement("pre");
    promptBox.className = "prompt-display";
    promptBox.id = "generated-prompt-text";
    promptBox.textContent = viewModel.generatedPrompt;
    content.appendChild(promptBox);

    const actions = document.createElement("div");
    actions.className = "prompt-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "submit-btn prompt-action-btn";
    copyBtn.textContent = "Copy Prompt";
    copyBtn.addEventListener("click", () => copyPrompt(viewModel.generatedPrompt, copyBtn));
    actions.appendChild(copyBtn);

    const regenerateBtn = document.createElement("button");
    regenerateBtn.type = "button";
    regenerateBtn.className = "option-btn prompt-action-btn";
    regenerateBtn.textContent = "Regenerate";
    regenerateBtn.addEventListener("click", regeneratePrompt);
    actions.appendChild(regenerateBtn);

    content.appendChild(actions);
    content.appendChild(createListSection("Assumptions", viewModel.assumptions, "None"));
    content.appendChild(createListSection("Missing Information", viewModel.missingInformation, "None"));

    if (viewModel.warnings.length) {
      content.appendChild(createListSection("Warnings", viewModel.warnings, "None"));
    }

    showSection(elements.promptSection);
  }

  function renderFeedbackForm() {
    const content = elements.feedbackContent;
    content.innerHTML = "";

    content.appendChild(createSectionHeading("User Feedback"));

    const help = document.createElement("p");
    help.className = "understanding-row";
    help.textContent =
      "Run the generated prompt in the recommended platform, paste the AI response below, then choose feedback.";
    content.appendChild(help);

    const responseLabel = document.createElement("label");
    responseLabel.className = "understanding-label";
    responseLabel.setAttribute("for", "ai-response-input");
    responseLabel.textContent = "AI Response";
    content.appendChild(responseLabel);

    const responseInput = document.createElement("textarea");
    responseInput.id = "ai-response-input";
    responseInput.className = "goal-input feedback-response-input";
    responseInput.rows = 4;
    responseInput.placeholder = "Paste the AI response here…";
    content.appendChild(responseInput);

    const customWrap = document.createElement("div");
    customWrap.className = "goal-form feedback-custom-wrap hidden";
    customWrap.id = "custom-feedback-wrap";

    const customLabel = document.createElement("label");
    customLabel.className = "sr-only";
    customLabel.setAttribute("for", "custom-feedback-input");
    customLabel.textContent = "Custom feedback";
    customWrap.appendChild(customLabel);

    const customInput = document.createElement("textarea");
    customInput.id = "custom-feedback-input";
    customInput.className = "goal-input";
    customInput.rows = 2;
    customInput.placeholder = "Describe the revision you need…";
    customWrap.appendChild(customInput);

    const customSubmit = document.createElement("button");
    customSubmit.type = "button";
    customSubmit.className = "submit-btn";
    customSubmit.textContent = "Submit Custom Feedback";
    customSubmit.addEventListener("click", () =>
      handleFeedback("customFeedback", customInput.value.trim())
    );
    customWrap.appendChild(customSubmit);

    const feedbackGroup = document.createElement("div");
    feedbackGroup.className = "chat-options feedback-options";
    feedbackGroup.setAttribute("role", "group");
    feedbackGroup.setAttribute("aria-label", "Feedback options");

    FEEDBACK_OPTIONS.forEach((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "option-btn";
      button.textContent = option.label;
      button.addEventListener("click", () => {
        if (option.id === "customFeedback") {
          customWrap.classList.remove("hidden");
          customInput.focus();
          return;
        }
        handleFeedback(option.id);
      });
      feedbackGroup.appendChild(button);
    });

    content.appendChild(feedbackGroup);
    content.appendChild(customWrap);

    showSection(elements.feedbackSection);
  }

  function renderNextPrompt(result) {
    const content = elements.nextPromptContent;
    content.innerHTML = "";

    content.appendChild(createSectionHeading("Next Prompt"));

    content.appendChild(createRow("Current Step", String(result.currentStep)));
    content.appendChild(createRow("Task Status", result.taskStatus));

    if (result.responseAssessment) {
      content.appendChild(createRow("Response Assessment", result.responseAssessment.summary));
      content.appendChild(
        createListSection("Assessment Details", [
          `Addresses goal: ${result.responseAssessment.addressesGoal ? "Yes" : "No"}`,
          `Follows format: ${result.responseAssessment.followsFormat ? "Yes" : "No"}`,
          `Respects constraints: ${result.responseAssessment.respectsConstraints ? "Yes" : "No"}`,
          `Requires correction: ${result.responseAssessment.requiresCorrection ? "Yes" : "No"}`,
        ])
      );
    }

    content.appendChild(createListSection("Reasons", result.reasons, "None"));

    if (result.missingInformation?.length) {
      content.appendChild(createListSection("Missing Information", result.missingInformation, "None"));
    }

    if (result.warnings?.length) {
      content.appendChild(createListSection("Warnings", result.warnings, "None"));
    }

    const promptBox = document.createElement("pre");
    promptBox.className = "prompt-display";
    promptBox.textContent = result.nextPrompt;
    content.appendChild(promptBox);

    const actions = document.createElement("div");
    actions.className = "prompt-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "submit-btn prompt-action-btn";
    copyBtn.textContent = "Copy Next Prompt";
    copyBtn.addEventListener("click", () => copyPrompt(result.nextPrompt, copyBtn));
    actions.appendChild(copyBtn);

    if (result.shouldContinue) {
      const continueBtn = document.createElement("button");
      continueBtn.type = "button";
      continueBtn.className = "option-btn prompt-action-btn";
      continueBtn.textContent = "Continue";
      continueBtn.addEventListener("click", () => {
        continueBtn.textContent = "Continue with this prompt in your AI platform";
      });
      actions.appendChild(continueBtn);
    }

    showSection(elements.nextPromptSection);
    content.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function copyPrompt(text, buttonEl) {
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      const original = buttonEl.textContent;
      buttonEl.textContent = "Copied";
      setTimeout(() => {
        buttonEl.textContent = original;
      }, 1500);
    } catch (error) {
      renderError(elements.promptContent, "Copy failed. Please copy the prompt manually.");
    }
  }

  function regeneratePrompt() {
    if (!workflowAnalysis) {
      renderError(elements.promptContent, "Prompt data is unavailable.");
      return;
    }

    renderLoading(elements.promptContent, "Regenerating prompt…");

    window.setTimeout(() => {
      try {
        currentPromptResult = PromptGeneration.generatePrompt(
          workflowAnalysis,
          currentPlatformRec,
          currentModelRec
        );
        currentPromptResult.generatedPrompt &&
          session.promptHistory.push({
            step: session.currentStep,
            prompt: currentPromptResult.generatedPrompt,
          });
        renderPrompt(currentPromptResult);
      } catch (error) {
        renderError(elements.promptContent, "Unable to regenerate the prompt.");
      }
    }, 150);
  }

  function handleFeedback(feedbackType, customFeedback = "") {
    const aiResponse = document.getElementById("ai-response-input")?.value.trim();

    if (!aiResponse && feedbackType !== "customFeedback") {
      renderError(elements.feedbackContent, "Please paste the AI response before submitting feedback.");
      return;
    }

    if (feedbackType === "customFeedback" && !customFeedback) {
      renderError(elements.feedbackContent, "Please enter custom feedback before submitting.");
      return;
    }

    renderLoading(elements.nextPromptContent, "Analyzing response and generating next prompt…");

    window.setTimeout(() => {
      try {
        const result = IterativePrompt.generateNextPrompt(session, aiResponse, {
          type: feedbackType,
          customFeedback: customFeedback || null,
        });

        renderNextPrompt(result);

        if (callbacks.onFeedbackComplete) {
          callbacks.onFeedbackComplete(result);
        }
      } catch (error) {
        renderError(elements.nextPromptContent, "Unable to generate the next prompt.");

        if (callbacks.onError) {
          callbacks.onError(error);
        }
      }
    }, 150);
  }

  function submitFeedback(feedbackType, customFeedback = "") {
    handleFeedback(feedbackType, customFeedback);
  }

  function getSession() {
    return session;
  }

  function start(analysis, meta = {}) {
    workflowAnalysis = analysis;
    renderLoading(elements.recommendationContent, "Generating platform and model recommendations…");
    renderLoading(elements.promptContent, "Preparing prompt…");

    window.setTimeout(() => {
      try {
        if (!analysis || !analysis.taskSummary) {
          renderEmpty(elements.recommendationContent, "Workflow analysis is required before recommendations can be shown.");
          renderEmpty(elements.promptContent, "Workflow analysis is required before a prompt can be generated.");

          if (callbacks.onError) {
            callbacks.onError(new Error("Workflow analysis is required."));
          }
          return;
        }

        if (typeof PlatformRecommendation === "undefined" || typeof PromptGeneration === "undefined") {
          renderError(elements.recommendationContent, "Recommendation modules are not available.");
          renderError(elements.promptContent, "Prompt generation module is not available.");
          return;
        }

        currentPlatformRec = PlatformRecommendation.recommendPlatform(analysis);
        currentModelRec =
          typeof ModelRecommendation !== "undefined"
            ? ModelRecommendation.recommendModel(analysis, currentPlatformRec)
            : null;

        currentPromptResult = PromptGeneration.generatePrompt(
          analysis,
          currentPlatformRec,
          currentModelRec
        );

        session = {
          sessionId: `session-${Date.now()}`,
          userGoal: meta.originalGoal || analysis.primaryObjective || analysis.taskSummary,
          workflowAnalysis: analysis,
          platformRecommendation: currentPlatformRec,
          modelRecommendation: currentModelRec,
          promptHistory: [{ step: 1, prompt: currentPromptResult.generatedPrompt }],
          responseHistory: [],
          feedbackHistory: [],
          currentStep: 1,
          taskStatus: "waitingForUser",
        };

        if (typeof IterativePrompt === "undefined") {
          renderRecommendation(currentPlatformRec, currentModelRec || {});
          renderPrompt(currentPromptResult);
          renderError(elements.feedbackContent, "Iterative prompt module is not available.");

          if (callbacks.onReady) {
            callbacks.onReady({
              platformRecommendation: currentPlatformRec,
              modelRecommendation: currentModelRec,
              promptResult: currentPromptResult,
              session,
            });
          }
          return;
        }

        renderRecommendation(currentPlatformRec, currentModelRec || {});
        renderPrompt(currentPromptResult);
        renderFeedbackForm();

        if (callbacks.onReady) {
          callbacks.onReady({
            platformRecommendation: currentPlatformRec,
            modelRecommendation: currentModelRec,
            promptResult: currentPromptResult,
            session,
          });
        }
      } catch (error) {
        renderError(elements.recommendationContent, "Unable to load recommendations.");
        renderError(elements.promptContent, "Unable to generate the prompt.");

        if (callbacks.onError) {
          callbacks.onError(error);
        }
      }
    }, 150);
  }

  return {
    init,
    start,
    setCallbacks,
    submitFeedback,
    getSession,
    buildRecommendationViewModel,
    buildPromptViewModel,
    FEEDBACK_OPTIONS,
  };
})();
