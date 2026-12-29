import { initAnalytics } from "./analytics";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const all = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(selector));
const formatInt = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");

const SWIPE_DISTANCE = 45;

let lenis: Lenis | null = null;

function initHeader() {
  const header = document.querySelector<HTMLElement>("[data-header]");
  const toggle = document.querySelector<HTMLButtonElement>("[data-menu]");
  if (!header) return;
  let last = window.scrollY;
  const hideAfter = document.querySelector("[data-flight]") ? 24 : 400;
  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle("is-solid", y > 40);
    const goingDown = y > last && y > hideAfter;
    header.classList.toggle("is-hidden", goingDown && !document.body.classList.contains("menu-open"));
    last = y;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const isOpen = () => header.classList.contains("menu-open");
  const setOpen = (open: boolean) => {
    if (open === isOpen()) return;
    header.classList.toggle("menu-open", open);
    document.body.classList.toggle("menu-open", open);
    toggle?.setAttribute("aria-expanded", String(open));
    all("main, .site-footer, [data-dock], .skip-link").forEach((el) => (el.inert = open));
    if (open) lenis?.stop();
    else lenis?.start();
  };
  toggle?.addEventListener("click", () => setOpen(!isOpen()));
  all("a", header).forEach((a) => a.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !isOpen()) return;
    setOpen(false);
    toggle?.focus();
  });
  matchMedia("(min-width: 1121px)").addEventListener("change", (event) => {
    if (event.matches) setOpen(false);
  });
}

function initSmoothScroll() {
  const isScrollableMenu = (node: HTMLElement) =>
    node.id === "nav" && document.body.classList.contains("menu-open") && node.scrollHeight > node.clientHeight;
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9, prevent: isScrollableMenu });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  all<HTMLAnchorElement>('a[href*="#"]').forEach((a) => {
    a.addEventListener("click", (event) => {
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || !url.hash) return;
      const target = document.querySelector<HTMLElement>(url.hash);
      if (!target) return;
      event.preventDefault();
      lenis?.scrollTo(target, { offset: -60, duration: 1.6 });
      history.pushState(null, "", url.hash);
    });
  });
}

function splitWords(root: HTMLElement, outer: string, inner?: string) {
  const walk = (node: Node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = (child.textContent ?? "").split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(" "));
            return;
          }
          const o = document.createElement("span");
          o.className = outer;
          if (inner) {
            const i = document.createElement("span");
            i.className = inner;
            i.textContent = part;
            o.appendChild(i);
          } else {
            o.textContent = part;
          }
          frag.appendChild(o);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    });
  };
  walk(root);
}

function initSplitHeadings() {
  all("[data-split]").forEach((el) => {
    el.setAttribute("aria-label", el.textContent?.trim() ?? "");
    splitWords(el, "w", "wi");
    el.classList.add("split");
    all(".w", el).forEach((w) => w.setAttribute("aria-hidden", "true"));
    const words = all(".wi", el);
    const onLoad = el.dataset.split === "load";
    gsap.set(words, { yPercent: 115, y: 0 });
    gsap.to(words, {
      yPercent: 0,
      y: 0,
      duration: 1.3,
      ease: "expo.out",
      stagger: 0.07,
      delay: onLoad ? 0.25 : 0,
      scrollTrigger: onLoad ? undefined : { trigger: el, start: "top 88%", once: true },
    });
  });
}

function initReveals() {
  const items = all("[data-reveal]");
  items.forEach((el) => {
    gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 0.9,
      ease: "power3.out",
      delay: Number(el.dataset.revealDelay ?? 0),
      scrollTrigger: el.closest("[data-flight-intro]") ? undefined : { trigger: el, start: "top 90%", once: true },
    });
  });
}

function initParallax() {
  all("[data-parallax]").forEach((el) => {
    const hero = el.dataset.parallax === "hero";
    const trigger = el.parentElement ?? el;
    gsap.fromTo(
      el,
      { yPercent: hero ? 0 : -7 },
      {
        yPercent: hero ? 12 : 7,
        ease: "none",
        scrollTrigger: { trigger, start: hero ? "top top" : "top bottom", end: "bottom top", scrub: true },
      },
    );
    const img = el.querySelector("img");
    if (img && hero) {
      gsap.fromTo(img, { scale: 1.18 }, { scale: 1.04, duration: 2.4, ease: "expo.out" });
    }
  });
}

function initManifesto() {
  all("[data-words]").forEach(async (el) => {
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(el);
    await document.fonts.load(`${fontWeight} ${fontSize} ${fontFamily}`, el.textContent ?? "").catch(() => []);
    splitWords(el, "mw");
    el.classList.add("is-split");
    const words = all(".mw", el);
    gsap.to(words, {
      opacity: 1,
      ease: "none",
      stagger: 0.1,
      scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: true },
    });
  });
}

function canFly() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

function initFlight() {
  const hero = document.querySelector<HTMLElement>("[data-flight]");
  if (!hero || !canFly()) return false;
  const meter = document.querySelector<HTMLElement>("[data-altimeter]");
  const fill = meter?.querySelector<HTMLElement>("[data-altimeter-fill]");
  const value = meter?.querySelector<HTMLElement>("[data-altimeter-value]");
  hero.classList.add("is-flying");
  if (meter) {
    ScrollTrigger.create({
      trigger: hero,
      start: "top top",
      end: "bottom 82%",
      onRefresh: (self) => gsap.set(meter, { autoAlpha: self.isActive ? 1 : 0 }),
      onToggle: (self) => gsap.to(meter, { autoAlpha: self.isActive ? 1 : 0, duration: 0.5, overwrite: true }),
    });
  }
  import("./flight")
    .then(({ mountFlight }) =>
      mountFlight(hero, {
        onAltitude: (metres, fraction) => {
          if (fill) fill.style.transform = `scaleY(${fraction})`;
          if (value) value.textContent = formatInt(metres);
        },
      }),
    )
    .catch(() => {
      hero.classList.remove("is-flying");
      removeAltimeter();
      ScrollTrigger.refresh();
    });
  return true;
}

function keepAnchor() {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  const target = document.querySelector(":target");
  if (!target || navigation?.type !== "navigate") return () => {};
  const listening = new AbortController();
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach((type) =>
    window.addEventListener(type, () => listening.abort(), { passive: true, signal: listening.signal }),
  );
  return () => {
    if (listening.signal.aborted) return;
    listening.abort();
    target.scrollIntoView({ behavior: "instant" });
  };
}

function removeAltimeter() {
  document.querySelector("[data-altimeter]")?.remove();
}

function initPeaks() {
  all("[data-peaks]").forEach((chart) => {
    const links = all("[data-peak]", chart);
    const home = chart.dataset.peaksDefault ?? "0";
    const shapes = all("[data-peak-shape]", chart);
    const select = (index: string) => {
      links.forEach((link) => link.classList.toggle("is-active", link.dataset.peak === index));
      shapes.forEach((shape) => shape.classList.toggle("is-active", shape.dataset.peakShape === index));
    };
    links.forEach((link) => {
      const index = link.dataset.peak ?? home;
      link.addEventListener("pointerenter", () => select(index));
      link.addEventListener("focus", () => select(index));
    });
    chart.addEventListener("pointerleave", () => select(home));
    if (reduced) return;
    const trigger = { trigger: chart, start: "top 70%", once: true };
    gsap.from(shapes, { opacity: 0, y: 90, duration: 1.6, ease: "expo.out", stagger: 0.08, scrollTrigger: trigger });
    gsap.from(all(".peak-cell", chart), { opacity: 0, y: 24, duration: 0.9, ease: "power3.out", stagger: 0.05, delay: 0.5, scrollTrigger: trigger });
  });
}

function initRail() {
  const rail = document.querySelector<HTMLElement>("[data-rail]");
  const track = document.querySelector<HTMLElement>("[data-rail-track]");
  if (!rail || !track) return;
  const mm = gsap.matchMedia();
  mm.add("(min-width: 901px)", () => {
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth + 80);
    gsap.to(track, {
      x: () => -distance(),
      ease: "none",
      scrollTrigger: {
        trigger: rail,
        pin: true,
        scrub: 0.8,
        start: "top top",
        end: () => `+=${distance()}`,
        invalidateOnRefresh: true,
      },
    });
  });
}

function initTimeline() {
  all("[data-timeline]").forEach((timeline) => {
    const fill = timeline.querySelector<HTMLElement>(".timeline__fill");
    if (fill) {
      gsap.to(fill, {
        scaleY: 1,
        ease: "none",
        scrollTrigger: { trigger: timeline, start: "top 60%", end: "bottom 60%", scrub: true },
      });
    }
    all(".stop", timeline).forEach((stop) => {
      ScrollTrigger.create({
        trigger: stop,
        start: "top 62%",
        onEnter: () => stop.classList.add("is-passed"),
        onLeaveBack: () => stop.classList.remove("is-passed"),
      });
      gsap.from(stop.children, {
        opacity: 0,
        y: 24,
        duration: 0.8,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: { trigger: stop, start: "top 85%", once: true },
      });
    });
  });
}

function initCalendar() {
  all("[data-bars]").forEach((group) => {
    const bars = all(".calendar__bar", group);
    gsap.set(bars, { scaleX: 0 });
    gsap.to(bars, {
      scaleX: 1,
      duration: 1.1,
      ease: "expo.out",
      stagger: 0.015,
      scrollTrigger: { trigger: group, start: "top 80%", once: true },
    });
  });
  all("[data-pips]").forEach((pips) => {
    gsap.from(all("i", pips), { scaleX: 0, duration: 0.6, stagger: 0.1, delay: 0.8, ease: "power3.out" });
  });
}

function keepClearOf(control: HTMLElement, covered: Set<Element>, onChange: () => void) {
  const targets = all("[data-keep-clear]");
  if (!targets.length) return;
  const gap = 8;
  let observer: IntersectionObserver | null = null;
  const watch = () => {
    const { clientWidth, clientHeight } = document.documentElement;
    const box = control.getBoundingClientRect();
    const insets = [box.top, clientWidth - box.right, clientHeight - box.bottom, box.left];
    observer?.disconnect();
    covered.clear();
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => (entry.isIntersecting ? covered.add(entry.target) : covered.delete(entry.target)));
        onChange();
      },
      { rootMargin: insets.map((inset) => `${-Math.max(0, Math.floor(inset - gap))}px`).join(" ") },
    );
    targets.forEach((target) => observer?.observe(target));
  };
  new ResizeObserver(watch).observe(control);
  window.addEventListener("resize", watch);
}

function initDock() {
  const dock = document.querySelector<HTMLElement>("[data-dock]");
  const toggle = dock?.querySelector<HTMLButtonElement>("[data-dock-toggle]");
  const list = dock?.querySelector<HTMLElement>("[data-dock-list]");
  if (!dock || !toggle || !list) return;
  const items = all("[data-dock-item]", list);
  const reveal = gsap
    .timeline({ paused: true, defaults: { duration: reduced ? 0 : 0.45, ease: "expo.out" } })
    .set(list, { visibility: "visible" })
    .fromTo(items, { autoAlpha: 0, y: 18, scale: 0.92 }, { autoAlpha: 1, y: 0, scale: 1, stagger: { each: reduced ? 0 : 0.06, from: "end" } });
  const covered = new Set<Element>();
  let nearContacts = false;
  const syncAside = () => dock.classList.toggle("is-aside", nearContacts || (covered.size > 0 && !dock.classList.contains("is-open")));
  const setOpen = (open: boolean) => {
    dock.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (open) reveal.play();
    else reveal.reverse();
    syncAside();
  };
  keepClearOf(toggle, covered, syncAside);
  const hoverable = matchMedia("(hover: hover)").matches;
  toggle.addEventListener("click", () => setOpen(hoverable || !dock.classList.contains("is-open")));
  document.addEventListener("click", (event) => {
    if (!dock.contains(event.target as Node)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
  if (hoverable) {
    dock.addEventListener("mouseenter", () => setOpen(true));
    dock.addEventListener("mouseleave", () => setOpen(false));
  }
  const footer = document.querySelector(".site-footer");
  if (footer) {
    ScrollTrigger.create({
      trigger: document.querySelector("#order") ?? footer,
      start: "top 80%",
      onEnter: () => {
        nearContacts = true;
        setOpen(false);
      },
      onLeaveBack: () => {
        nearContacts = false;
        syncAside();
      },
    });
  }
}

function initSound() {
  all("[data-sound]").forEach((box) => {
    const toggle = box.querySelector<HTMLButtonElement>("[data-sound-toggle]");
    const menu = box.querySelector<HTMLElement>("[data-sound-menu]");
    const label = box.querySelector<HTMLElement>("[data-sound-label]");
    if (!toggle || !menu) return;
    const options = all<HTMLButtonElement>("[data-sound-scene]", menu);
    const bars = all("i", toggle);
    const pulse = gsap.to(bars, {
      scaleY: () => gsap.utils.random(0.45, 1),
      duration: 0.42,
      ease: "sine.inOut",
      stagger: { each: 0.07, repeat: -1, yoyo: true, repeatRefresh: true },
      paused: true,
    });
    const setOpen = (open: boolean) => {
      box.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
    };
    toggle.addEventListener("click", () => setOpen(!box.classList.contains("is-open")));
    document.addEventListener("click", (event) => {
      if (!box.contains(event.target as Node)) setOpen(false);
    });
    options.forEach((option) => {
      option.addEventListener("click", async () => {
        const scene = option.dataset.soundScene || null;
        const { playScene } = await import("./sound");
        playScene(scene as "wind" | "fire" | "rain" | null);
        options.forEach((other) => other.setAttribute("aria-checked", String(other === option)));
        box.classList.toggle("is-playing", Boolean(scene));
        if (label) label.textContent = scene ? (option.textContent ?? "Звук") : "Звук";
        if (scene && !reduced) pulse.play();
        else {
          pulse.pause();
          gsap.to(bars, { scaleY: scene ? 0.8 : 0.25, duration: 0.4 });
        }
        setOpen(false);
      });
    });
  });
}

function initDepth() {
  all<HTMLElement | SVGElement>("[data-depth]").forEach((el) => {
    const travel = Number((el as HTMLElement).dataset.depth) * 600;
    gsap.fromTo(
      el,
      { y: travel },
      { y: -travel, ease: "none", scrollTrigger: { trigger: el.closest("section") ?? el, start: "top bottom", end: "bottom top", scrub: true } },
    );
  });
  all("[data-drift]").forEach((el) => {
    gsap.fromTo(el, { xPercent: 4 }, { xPercent: -9, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
  });
}

function initScale() {
  all("[data-scale]").forEach((section) => {
    const trigger = { trigger: section.querySelector(".scale__stage"), start: "top 70%", once: true };
    gsap.from(all("[data-scale-ridge]", section), { opacity: 0, y: 80, duration: 1.8, ease: "expo.out", scrollTrigger: trigger });
    gsap.from(all(".scale__level", section), { scaleX: 0, transformOrigin: "0 50%", duration: 1.6, ease: "expo.inOut", scrollTrigger: trigger });
    gsap.from(all(".scale__tower", section), { opacity: 0, duration: 0.8, stagger: 0.2, delay: 0.5, scrollTrigger: trigger });
    gsap.fromTo(
      all(".scale__ruler", section),
      { clipPath: "inset(100% 0% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.8, ease: "expo.inOut", stagger: 0.2, delay: 0.6, scrollTrigger: trigger },
    );
    gsap.from(all(".scale__fact", section), { opacity: 0, y: 24, duration: 0.9, ease: "power3.out", stagger: 0.2, delay: 1.5, scrollTrigger: trigger });
  });
}

function initLoops() {
  all<HTMLVideoElement>("[data-loop]").forEach((video) => {
    if (reduced) {
      video.controls = true;
      return;
    }
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => (video.controls = true));
      else video.pause();
    }, { threshold: 0.25 }).observe(video);
  });
}

function initReviews() {
  const root = document.querySelector<HTMLElement>("[data-reviews]");
  if (!root) return;
  const tabs = all<HTMLButtonElement>("[data-review-tab]", root);
  const panels = all("[data-review]", root);
  let index = 0;
  let timer: gsap.core.Tween | null = null;

  const show = (next: number) => {
    index = (next + panels.length) % panels.length;
    tabs.forEach((tab, i) => tab.setAttribute("aria-selected", String(i === index)));
    panels.forEach((panel, i) => {
      const active = i === index;
      panel.classList.toggle("is-active", active);
      if (active && !reduced) gsap.fromTo(panel, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" });
      if (active) panel.querySelector<HTMLElement>(".review__quote")?.scrollTo({ top: 0 });
    });
    timer?.kill();
    const bar = tabs[index].querySelector<HTMLElement>(".reviews__bar");
    all(".reviews__bar", root).forEach((b) => gsap.set(b, { scaleX: 0 }));
    if (!reduced && bar) {
      timer = gsap.to(bar, { scaleX: 1, duration: 22, ease: "none", onComplete: () => show(index + 1) });
    }
  };

  tabs.forEach((tab, i) => tab.addEventListener("click", () => show(i)));
  root.addEventListener("mouseenter", () => timer?.pause());
  root.addEventListener("mouseleave", () => timer?.resume());
  root.addEventListener("focusin", () => timer?.pause());
  show(0);
}

function initFilters() {
  const buttons = all<HTMLButtonElement>("[data-filter]");
  const cards = all("[data-card]");
  if (!buttons.length) return;
  const apply = (group: string) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === group)));
    all("[data-intro]").forEach((el) => el.classList.toggle("is-shown", el.dataset.intro === group));
    const shown: HTMLElement[] = [];
    cards.forEach((card) => {
      const match = group === "all" || card.dataset.card === group;
      card.hidden = !match;
      if (match) shown.push(card);
    });
    if (!reduced) gsap.fromTo(shown, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.05, ease: "power3.out", clearProps: "opacity,transform" });
    ScrollTrigger.refresh();
  };
  const remember = (group: string) => {
    const url = new URL(location.href);
    if (group === "all") url.searchParams.delete("group");
    else url.searchParams.set("group", group);
    history.replaceState(history.state, "", url);
  };
  buttons.forEach((b) =>
    b.addEventListener("click", () => {
      const group = b.dataset.filter ?? "all";
      apply(group);
      remember(group);
    }),
  );
  const initial = new URLSearchParams(location.search).get("group");
  if (initial && buttons.some((b) => b.dataset.filter === initial)) apply(initial);
}

function initGallery() {
  const gallery = document.querySelector<HTMLElement>("[data-gallery]");
  const more = document.querySelector<HTMLElement>("[data-gallery-more]");
  const button = more?.querySelector("button");
  const shown = more?.querySelector<HTMLElement>("[data-gallery-shown]");
  if (!gallery || !more || !button || !shown) return;
  const waiting = all("[data-gallery-batch]:not(.is-open)", gallery);
  button.addEventListener("click", () => {
    const batch = waiting.shift();
    if (!batch) return;
    batch.classList.add("is-open");
    shown.textContent = String(all(".is-open [data-full]", gallery).length);
    if (!reduced) gsap.from(all("figure", batch), { opacity: 0, y: 30, duration: 0.7, stagger: 0.03, ease: "power3.out", clearProps: "opacity,transform" });
    batch.querySelector<HTMLElement>("[data-full]")?.focus({ preventScroll: true });
    button.hidden = !waiting.length;
    ScrollTrigger.refresh();
  });
}

function initLightbox() {
  const dialog = document.querySelector<HTMLDialogElement>("[data-lightbox-dialog]");
  if (!dialog) return;
  const buttons = all<HTMLButtonElement>("[data-full]");
  const img = dialog.querySelector<HTMLImageElement>("[data-lightbox-img]");
  let index = 0;
  const show = (i: number) => {
    index = (i + buttons.length) % buttons.length;
    if (!img) return;
    img.src = buttons[index].dataset.full ?? "";
    img.alt = buttons[index].querySelector("img")?.alt ?? "";
  };
  buttons.forEach((b, i) =>
    b.addEventListener("click", () => {
      show(i);
      dialog.showModal();
      lenis?.stop();
    }),
  );
  dialog.addEventListener("close", () => lenis?.start());
  dialog.querySelector("[data-lightbox-close]")?.addEventListener("click", () => dialog.close());
  dialog.querySelector("[data-lightbox-prev]")?.addEventListener("click", () => show(index - 1));
  dialog.querySelector("[data-lightbox-next]")?.addEventListener("click", () => show(index + 1));
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(index - 1);
    if (e.key === "ArrowRight") show(index + 1);
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  let swipeStart: Touch | null = null;
  dialog.addEventListener("touchstart", (e) => (swipeStart = e.touches.length === 1 ? e.touches[0] : null), { passive: true });
  dialog.addEventListener("touchend", (e) => {
    if (!swipeStart) return;
    const dx = e.changedTouches[0].clientX - swipeStart.clientX;
    const dy = e.changedTouches[0].clientY - swipeStart.clientY;
    swipeStart = null;
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
    if (zoomed || Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    show(index + (dx < 0 ? 1 : -1));
  });
}

initHeader();
initDock();
initSound();
initPeaks();
initReviews();
initLoops();
initFilters();
initAnalytics();
initGallery();
initLightbox();

if (!reduced) {
  const alignToAnchor = keepAnchor();
  if (!initFlight()) removeAltimeter();
  initSmoothScroll();
  initSplitHeadings();
  initReveals();
  initParallax();
  initDepth();
  initScale();
  initManifesto();
  initRail();
  initTimeline();
  initCalendar();
  window.addEventListener("load", () => {
    ScrollTrigger.refresh();
    requestAnimationFrame(alignToAnchor);
  });
} else {
  removeAltimeter();
  all(".stop").forEach((el) => el.classList.add("is-passed"));
  all(".timeline__fill").forEach((el) => (el.style.transform = "scaleY(1)"));
}
