const read = (key: string): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

const write = (key: string, values: string[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  } catch {
    return;
  }
};

document.querySelectorAll<HTMLElement>("[data-checklist]").forEach((root) => {
  const key = `checklist:${root.dataset.checklist}`;
  const boxes = [...root.querySelectorAll<HTMLInputElement>("input[type=checkbox]")];
  const counter = root.querySelector<HTMLElement>("[data-checklist-count]");
  const bar = root.querySelector<HTMLElement>("[data-checklist-bar]");
  const reset = root.querySelector<HTMLButtonElement>("[data-checklist-reset]");
  const results = [...root.querySelectorAll<HTMLElement>("[data-checklist-result]")];

  const render = () => {
    const done = boxes.filter((box) => box.checked).length;
    const state = done === 0 ? "none" : done === boxes.length ? "all" : "some";
    if (counter) counter.textContent = String(done);
    if (bar) bar.style.transform = `scaleX(${done / boxes.length})`;
    if (reset) reset.hidden = done === 0;
    results.forEach((result) => (result.hidden = result.dataset.checklistResult !== state));
  };

  const save = () => {
    write(key, boxes.filter((box) => box.checked).map((box) => box.value));
    render();
  };

  const saved = new Set(read(key));
  boxes.forEach((box) => {
    box.checked = saved.has(box.value);
    box.addEventListener("change", save);
  });
  reset?.addEventListener("click", () => {
    boxes.forEach((box) => (box.checked = false));
    save();
    boxes[0]?.focus();
  });
  render();
});
