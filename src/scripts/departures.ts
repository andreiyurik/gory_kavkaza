export function initDepartures() {
  const root = document.querySelector<HTMLElement>("[data-departures]");
  const label = root?.querySelector<HTMLElement>("[data-departure-label]");
  if (!root || !label) return;
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-departure]"));

  const choose = (chosen: HTMLButtonElement) => {
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button === chosen)));
    label.textContent = chosen.dataset.departure ?? "";
    const text = encodeURIComponent(chosen.dataset.message ?? "");
    document.querySelectorAll<HTMLAnchorElement>("[data-order-link]").forEach((link) => {
      link.href = `${link.href.split("?")[0]}?text=${text}`;
    });
  };

  buttons.forEach((button) => button.addEventListener("click", () => choose(button)));
}
