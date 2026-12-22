type Metrika = ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number };
type Goal = "lead_sent" | "lead_failed" | "messenger_click" | "phone_click" | "email_click";

declare global {
  interface Window {
    ym?: Metrika;
  }
}

const CHOICE_KEY = "analytics-consent";
const SOURCE_KEY = "lead-source";
const bar = document.querySelector<HTMLElement>("[data-analytics]");
const counter = Number(bar?.dataset.analytics);

const attempt = <T>(action: () => T) => {
  try {
    return action();
  } catch {
    return null;
  }
};

function loadMetrika() {
  if (window.ym) return;
  const queue: Metrika = (...args) => {
    (queue.a ??= []).push(args);
  };
  queue.l = Date.now();
  window.ym = queue;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://mc.yandex.ru/metrika/tag.js";
  document.head.append(script);
  queue(counter, "init", { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
}

export function trackGoal(goal: Goal) {
  if (counter) window.ym?.(counter, "reachGoal", goal);
}

function rememberSource() {
  const params = new URLSearchParams(location.search);
  const parts = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]
    .filter((key) => params.get(key))
    .map((key) => `${key}=${params.get(key)}`);
  const referrer = attempt(() => new URL(document.referrer).hostname);
  if (referrer && referrer !== location.hostname) parts.push(`referrer=${referrer}`);
  if (parts.length) attempt(() => sessionStorage.setItem(SOURCE_KEY, parts.join("; ").slice(0, 500)));
}

export const leadSource = () => attempt(() => sessionStorage.getItem(SOURCE_KEY)) ?? "";

export function initAnalytics() {
  rememberSource();
  document.addEventListener("click", (event) => {
    const href = (event.target as Element | null)?.closest?.("a")?.getAttribute("href") ?? "";
    if (href.startsWith("tel:")) trackGoal("phone_click");
    else if (href.startsWith("mailto:")) trackGoal("email_click");
    else if (/^(https:\/\/(wa\.me|t\.me)\/|viber:)/.test(href)) trackGoal("messenger_click");
  });
  if (!bar || !counter) return;
  const choice = attempt(() => localStorage.getItem(CHOICE_KEY));
  if (choice === "yes") loadMetrika();
  if (choice !== null) return;
  const visible = new Set<Element>();
  const keepClear = [document.querySelector("main > section"), document.querySelector("#order")].filter((el) => el !== null);
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target)));
    bar.hidden = visible.size > 0;
  });
  keepClear.forEach((el) => observer.observe(el));
  bar.querySelectorAll<HTMLButtonElement>("[data-analytics-choice]").forEach((button) =>
    button.addEventListener("click", () => {
      const value = button.dataset.analyticsChoice ?? "no";
      attempt(() => localStorage.setItem(CHOICE_KEY, value));
      observer.disconnect();
      bar.hidden = true;
      if (value === "yes") loadMetrika();
    }),
  );
}
