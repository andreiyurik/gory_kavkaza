import media from "../data/media.json";
import tourData from "../data/tours.json";

export type MediaEntry = { w: number; h: number; widths: number[]; name: string; post: number };
const entries = media as Record<string, MediaEntry>;

const idByName = new Map<string, string>();
for (const [id, entry] of Object.entries(entries)) {
  if (!idByName.has(entry.name)) idByName.set(entry.name, id);
}

export const idFor = (name: string) => idByName.get(name);

export function image(id: string | number | undefined) {
  if (id === undefined) return undefined;
  const entry = entries[String(id)];
  if (!entry) return undefined;
  const sorted = [...entry.widths].sort((a, b) => a - b);
  const largest = sorted[sorted.length - 1];
  return {
    id: String(id),
    src: `/img/${id}-${largest}.webp`,
    srcset: sorted.map((w) => `/img/${id}-${w}.webp ${w}w`).join(", "),
    width: entry.w,
    height: entry.h,
  };
}

export type Tour = (typeof tourData.tours)[number];
export const tours = tourData.tours as Tour[];
export const groups = tourData.groups;
export const tourBySlug = (slug: string) => tours.find((t) => t.slug === slug);
export const tourTitle = (t: Tour) => (t.variant ? `${t.name} (${t.variant})` : t.name);

const formatNumber = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
export const money = (amount: number, currency: string) => `${formatNumber(amount)} ${currency}`;
export const priceFrom = (t: Tour) => (t.priceFrom ? money(t.priceFrom, t.currency ?? "") : "По запросу");
