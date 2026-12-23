import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import media from "../data/media.json";
import type { Tour } from "./content";

type MediaEntry = { w: number; h: number; widths: number[]; name: string };
export type ImageRef = string | number | undefined;
const entries = media as Record<string, MediaEntry>;

const idByName = new Map<string, string>();
for (const [id, entry] of Object.entries(entries)) {
  if (!idByName.has(entry.name)) idByName.set(entry.name, id);
}

export const idFor = (name: string) => idByName.get(name);

const PHOTO_PREFIX = "/photos/";
const PHOTO_WIDTHS = [320, 640, 1280, 2000];
const PHOTO_MAX_WIDTH = 2000;
const photos = import.meta.glob<ImageMetadata>("/content/photos/**/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}", { eager: true, import: "default" });

async function contentPhoto(path: string) {
  const original = photos[`/content${path}`];
  if (!original) throw new Error(`Не найдено фото ${path}`);
  const width = Math.min(original.width, PHOTO_MAX_WIDTH);
  const height = Math.round((original.height * width) / original.width);
  const widths = [...PHOTO_WIDTHS.filter((w) => w < width), width];
  const resized = await getImage({ src: original, width, height, widths, format: "webp", quality: 80 });
  return { src: resized.src, srcset: resized.srcSet.attribute, width, height };
}

export async function image(id: ImageRef) {
  if (id === undefined) return undefined;
  if (typeof id === "string" && id.startsWith(PHOTO_PREFIX)) return contentPhoto(id);
  const entry = entries[String(id)];
  if (!entry) return undefined;
  const sorted = [...entry.widths].sort((a, b) => a - b);
  const largest = sorted[sorted.length - 1];
  return {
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
