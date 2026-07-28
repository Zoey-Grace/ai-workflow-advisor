const WorkflowProgressUI = (() => {
  const STEPS = [
    { id: "goal", label: "Goal" },
    { id: "understanding", label: "Understanding" },
    { id: "intake", label: "Intake" },
    { id: "analysis", label: "Analysis" },
    { id: "recommendation", label: "Recommendation" },
    { id: "prompt", label: "Prompt" },
    { id: "feedback", label: "Feedback" },
    { id: "complete", label: "Complete" },
  ];

  let containerEl = null;

  function init(containerId) {
    containerEl = document.getElementById(containerId);
  }

  function getSteps() {
    return STEPS.map((step) => ({ ...step }));
  }

  function render(currentStep, completedSteps = []) {
    if (!containerEl) return;

    containerEl.innerHTML = "";
    containerEl.classList.remove("hidden");
    containerEl.setAttribute("role", "list");
    containerEl.setAttribute("aria-label", "Workflow progress");

    STEPS.forEach((step) => {
      const item = document.createElement("div");
      item.className = "workflow-progress-item";
      item.setAttribute("role", "listitem");

      if (step.id === currentStep) {
        item.classList.add("workflow-progress-item--current");
        item.setAttribute("aria-current", "step");
      } else if (completedSteps.includes(step.id)) {
        item.classList.add("workflow-progress-item--complete");
      } else {
        item.classList.add("workflow-progress-item--remaining");
      }

      const marker = document.createElement("span");
      marker.className = "workflow-progress-marker";
      marker.textContent = completedSteps.includes(step.id) ? "✓" : "•";

      const label = document.createElement("span");
      label.className = "workflow-progress-label";
      label.textContent = step.label;

      item.appendChild(marker);
      item.appendChild(label);
      containerEl.appendChild(item);
    });
  }

  function hide() {
    if (containerEl) {
      containerEl.classList.add("hidden");
      containerEl.innerHTML = "";
    }
  }

  return {
    init,
    render,
    hide,
    getSteps,
    STEPS,
  };
})();
