const TaskUnderstandingUI = (() => {
  let sectionEl = null;
  let contentEl = null;

  function init(sectionId, contentId) {
    sectionEl = document.getElementById(sectionId);
    contentEl = document.getElementById(contentId);
  }

  function formatConfidence(confidence) {
    return `${Math.round(confidence)}%`;
  }

  function formatList(items) {
    if (!items?.length) return "None detected";
    return items.join(", ");
  }

  function formatValue(value) {
    return value ?? "Unknown";
  }

  function addRow(label, value) {
    const row = document.createElement("p");
    row.className = "understanding-row";

    const labelEl = document.createElement("strong");
    labelEl.className = "understanding-label";
    labelEl.textContent = label;

    const valueEl = document.createElement("span");
    valueEl.className = "understanding-value";
    valueEl.textContent = value;

    row.appendChild(labelEl);
    row.appendChild(document.createElement("br"));
    row.appendChild(valueEl);
    contentEl.appendChild(row);
  }

  function render(analysis) {
    contentEl.innerHTML = "";

    const heading = document.createElement("h2");
    heading.className = "subtitle understanding-heading";
    heading.textContent = "Task Understanding";
    contentEl.appendChild(heading);

    addRow("Detected Domain", formatValue(analysis.detectedDomain));
    addRow("Confidence", formatConfidence(analysis.confidence));
    addRow("Detected Keywords", formatList(analysis.detectedKeywords));
    addRow("Suggested Task Type", formatValue(analysis.suggestedTaskType));
    addRow("Suggested Complexity", formatValue(analysis.suggestedComplexity));
    addRow("Files Likely Required", formatValue(analysis.suggestedFileRequirement));
    addRow("Reasoning", analysis.reasoning);

    sectionEl.classList.remove("hidden");
    sectionEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  return { init, render };
})();
