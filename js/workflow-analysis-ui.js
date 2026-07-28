const WorkflowAnalysisUI = (() => {
  let sectionEl = null;
  let contentEl = null;

  function init(sectionId, contentId) {
    sectionEl = document.getElementById(sectionId);
    contentEl = document.getElementById(contentId);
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

  function addListRow(label, items) {
    addRow(label, items.length ? items.join(", ") : "None identified");
  }

  function addReadinessBlock(analysis) {
    const block = document.createElement("div");
    block.className = "readiness-block";

    const scoreRow = document.createElement("p");
    scoreRow.className = "understanding-row";
    scoreRow.innerHTML = `<strong class="understanding-label">Readiness Score</strong><br><span class="understanding-value">${analysis.readinessScore} / 100</span>`;
    block.appendChild(scoreRow);

    const bar = document.createElement("div");
    bar.className = "readiness-bar";
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", String(analysis.readinessScore));

    const fill = document.createElement("div");
    fill.className = "readiness-bar-fill";
    fill.style.width = `${analysis.readinessScore}%`;
    bar.appendChild(fill);
    block.appendChild(bar);

    const statusRow = document.createElement("p");
    statusRow.className = "understanding-row";
    statusRow.innerHTML = `<strong class="understanding-label">Status</strong><br><span class="understanding-value">${analysis.readinessStatus}</span>`;
    block.appendChild(statusRow);

    contentEl.appendChild(block);
  }

  function render(analysis) {
    contentEl.innerHTML = "";

    const heading = document.createElement("h2");
    heading.className = "subtitle understanding-heading";
    heading.textContent = "Workflow Analysis";
    contentEl.appendChild(heading);

    addRow("Task Summary", analysis.taskSummary);
    addRow("Primary Objective", analysis.primaryObjective);
    addRow("Engagement Type", analysis.engagementType);
    addRow("Domain", analysis.domain);
    addRow("Complexity", analysis.complexity);
    addListRow("Available Inputs", analysis.availableInputs);
    addRow("Expected Output", analysis.expectedOutput);
    addListRow("Required Capabilities", analysis.requiredCapabilities);
    addListRow("Identified Risks", analysis.identifiedRisks);
    addListRow("Missing Information", analysis.missingInformation);
    addRow("Recommended Workflow Type", analysis.recommendedWorkflowType);
    addReadinessBlock(analysis);
    addRow("Reasoning", analysis.reasoning);

    sectionEl.classList.remove("hidden");
    sectionEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  return { init, render };
})();
