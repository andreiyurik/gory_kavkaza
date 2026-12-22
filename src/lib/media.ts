import media from "../data/media.json";
import type { MediaValue } from "emdash";
import type { Tour } from "./content";

export type MediaEntry = { w: number; h: number; widths: number[]; name: string; post: number };
export type ImageRef = string | number | MediaValue | undefined;
const entries = media as Record<string, MediaEntry>;

const idByName = new Map<string, string>();
for (const [id, entry] of Object.entries(entries)) {
  if (!idByName.has(entry.name)) idByName.set(entry.name, id);
}

export const idFor = (name: string) => idByName.get(name);

export function image(id: ImageRef) {
  if (id === undefined) return undefined;
  if (typeof id === "object") {
    const src = id.src ?? `/_emdash/api/media/file/${id.meta?.storageKey ?? id.id}`;
    return { id: id.id, src, srcset: undefined, width: id.width, height: id.height };
  }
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

export { groups, type Tour } from "./content";
export const tourTitle = (t: Tour) => (t.variant ? `${t.name} (${t.variant})` : t.name);

const formatNumber = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
export const money = (amount: number, currency: string) => `${formatNumber(amount)} ${currency}`;
export const priceFrom = (t: Tour) => (t.priceFrom ? money(t.priceFrom, t.currency ?? "") : "По запросу");
