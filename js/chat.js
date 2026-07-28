const Chat = (() => {
  let sectionEl = null;
  let messagesEl = null;
  let optionsEl = null;
  let replyForm = null;
  let replyInput = null;
  let replyHandler = null;

  function init(sectionId, messagesId, optionsId, replyFormId, replyInputId) {
    sectionEl = document.getElementById(sectionId);
    messagesEl = document.getElementById(messagesId);
    optionsEl = document.getElementById(optionsId);
    replyForm = document.getElementById(replyFormId);
    replyInput = document.getElementById(replyInputId);

    replyForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const text = replyInput.value.trim();
      if (!text || !replyHandler) return;

      const handler = replyHandler;
      replyInput.value = "";
      handler(text);
    });
  }

  function show() {
    sectionEl.classList.remove("hidden");
  }

  function addMessage(text, role) {
    const message = document.createElement("div");
    message.className = `chat-message chat-message--${role}`;
    message.textContent = text;
    messagesEl.appendChild(message);
    message.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function hideAllInputs() {
    hideOptions();
    hideReplyInput();
  }

  function showOptions(options, onSelect, preselected = null) {
    hideOptions();

    options.forEach((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "option-btn";

      if (preselected && option === preselected) {
        button.classList.add("option-btn--selected");
        button.setAttribute("aria-pressed", "true");
      }

      button.textContent = option;
      button.addEventListener("click", () => {
        hideOptions();
        onSelect(option);
      });
      optionsEl.appendChild(button);
    });

    optionsEl.classList.remove("hidden");
    optionsEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function hideOptions() {
    optionsEl.innerHTML = "";
    optionsEl.classList.add("hidden");
  }

  function showMultiSelect(options, onSubmit) {
    hideOptions();

    const selected = new Set();

    options.forEach((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "option-btn";
      button.textContent = option;
      button.addEventListener("click", () => {
        if (selected.has(option)) {
          selected.delete(option);
          button.classList.remove("option-btn--selected");
          button.setAttribute("aria-pressed", "false");
        } else {
          selected.add(option);
          button.classList.add("option-btn--selected");
          button.setAttribute("aria-pressed", "true");
        }
      });
      optionsEl.appendChild(button);
    });

    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.className = "submit-btn option-confirm-btn";
    confirmButton.textContent = "Confirm";
    confirmButton.addEventListener("click", () => {
      if (selected.size === 0) return;
      hideOptions();
      onSubmit([...selected]);
    });
    optionsEl.appendChild(confirmButton);

    optionsEl.classList.remove("hidden");
    optionsEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function showReplyInput(onReply, placeholder = "Type your answer…") {
    replyHandler = onReply;
    replyInput.placeholder = placeholder;
    replyForm.classList.remove("hidden");
    replyInput.focus();
  }

  function hideReplyInput() {
    replyHandler = null;
    replyForm.classList.add("hidden");
    replyInput.value = "";
    replyInput.placeholder = "Type your answer…";
  }

  return {
    init,
    show,
    addMessage,
    hideAllInputs,
    showOptions,
    hideOptions,
    showMultiSelect,
    showReplyInput,
    hideReplyInput,
  };
})();
