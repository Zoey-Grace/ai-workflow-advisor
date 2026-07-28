const IntakeProgressUI = (() => {
  let progressEl = null;

  function init(progressId) {
    progressEl = document.getElementById(progressId);
  }

  function formatItem(label, value) {
    return value ? `${label}: ${value}` : label;
  }

  function createSection(title, items, marker) {
    const section = document.createElement("div");
    section.className = "intake-progress-section";

    const heading = document.createElement("p");
    heading.className = "intake-progress-title";
    heading.textContent = title;
    section.appendChild(heading);

    const list = document.createElement("ul");
    list.className = "intake-progress-list";

    items.forEach((item) => {
      const listItem = document.createElement("li");
      listItem.className = "intake-progress-item";
      listItem.textContent = `${marker} ${item}`;
      list.appendChild(listItem);
    });

    section.appendChild(list);
    return section;
  }

  function render(knownFields, questions) {
    progressEl.innerHTML = "";

    const collectedItems = knownFields.map((field) =>
      AdaptiveIntake.formatProgressLabel(field)
    );
    const neededLabels = questions.map(
      (question) => question.label || AdaptiveIntake.getQuestionLabel(question.id)
    );

    if (collectedItems.length) {
      progressEl.appendChild(createSection("Information Collected", collectedItems, "✓"));
    }

    if (neededLabels.length) {
      progressEl.appendChild(createSection("Still Needed", neededLabels, "•"));
    }

    progressEl.classList.remove("hidden");
  }

  function markCollected(label, value) {
    const displayValue = formatItem(label, value);
    const stillNeededSection = progressEl.querySelector(".intake-progress-section:last-child");
    if (!stillNeededSection) return;

    const stillNeededTitle = stillNeededSection.querySelector(".intake-progress-title");
    if (!stillNeededTitle || stillNeededTitle.textContent !== "Still Needed") return;

    const items = [...stillNeededSection.querySelectorAll(".intake-progress-item")];
    const matchedItem = items.find((item) => item.textContent === `• ${label}`);
    if (!matchedItem) return;

    matchedItem.remove();

    let collectedSection = progressEl.querySelector(".intake-progress-section");
    if (
      !collectedSection ||
      collectedSection.querySelector(".intake-progress-title")?.textContent !==
        "Information Collected"
    ) {
      collectedSection = createSection("Information Collected", [], "✓");
      progressEl.insertBefore(collectedSection, stillNeededSection);
    }

    const collectedList = collectedSection.querySelector(".intake-progress-list");
    const collectedItem = document.createElement("li");
    collectedItem.className = "intake-progress-item";
    collectedItem.textContent = `✓ ${displayValue}`;
    collectedList.appendChild(collectedItem);

    if (!stillNeededSection.querySelector(".intake-progress-item")) {
      stillNeededSection.remove();
    }
  }

  function hide() {
    progressEl.classList.add("hidden");
    progressEl.innerHTML = "";
  }

  return { init, render, markCollected, hide };
})();
