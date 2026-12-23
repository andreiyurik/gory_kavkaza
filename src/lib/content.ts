import groupData from "../data/groups.json";
import equipmentFile from "../../content/equipment.json";
import faqFile from "../../content/faq.json";
import galleryFile from "../../content/gallery.json";
import guidesFile from "../../content/guides.json";
import reviewsFile from "../../content/reviews.json";
import type { ImageRef } from "./media";
import { slugFromFile } from "./slug.js";

export const groups = groupData;

export type Tour = {
  slug: string;
  group: string;
  name: string;
  variant: string;
  region: string;
  difficulty: string;
  level: number;
  duration: string;
  days: number;
  altitude: number;
  blurb: string;
  tagline: string;
  description: string[];
  cover: ImageRef;
  gallery: ImageRef[];
  program: { day: number; text: string }[];
  schedule: { year: number | undefined; dates: string[] };
  prices: { label: string; amount: number; currency: string }[];
  priceFrom: number | null;
  currency: string | null;
  included: string[];
  excluded: string[];
  featured: boolean;
};

export type Content = {
  tours: Tour[];
  guides: { name: string; role: string; photo: ImageRef; badges: string[]; text: string; motto: string }[];
  reviews: { name: string; tour: string; handle: string; text: string }[];
  faq: { q: string; a: string }[];
  equipment: { title: string; items: string[] }[];
  photos: ImageRef[];
};

type TourFile = {
  title: string;
  dates?: { start: string; end: string }[];
  prices?: Tour["prices"];
  blurb: string;
  tagline?: string;
  description?: string[];
  program?: Tour["program"];
  included?: string[];
  excluded?: string[];
  cover: string;
  gallery?: string[];
  direction: string;
  region: string;
  altitude: number;
  difficulty: string;
  duration: string;
  days: number;
  featured?: boolean;
  sort?: number;
};
type GuideFile = { name: string; role: string; photo?: string; badges?: string[]; text?: string; motto?: string };
type ReviewFile = { name: string; tour: string; handle?: string; text: string };
type GalleryFile = { photos?: string[] };

const levels: Record<string, number> = {
  "Лёгкое": 1,
  "Умеренное": 2,
  "Умеренно-среднее": 3,
  "Среднее": 3,
  "Сложное": 4,
  "Профессиональное": 5,
};

const LAST = 1000;
const today = new Date().toISOString().slice(0, 10);
const dayMonth = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

const toTour = (path: string, file: TourFile): Tour => {
  const dates = (file.dates ?? []).filter((range) => range.start > today).sort((a, b) => a.start.localeCompare(b.start));
  const prices = file.prices ?? [];
  const variant = /\s*\(([^()]+)\)$/.exec(file.title);
  const cheapest = [...prices].sort((a, b) => a.amount - b.amount)[0];
  return {
    slug: slugFromFile(path),
    group: groups.find((g) => g.label === file.direction)?.id ?? "",
    name: variant ? file.title.slice(0, variant.index) : file.title,
    variant: variant?.[1] ?? "",
    region: file.region,
    difficulty: file.difficulty,
    level: levels[file.difficulty] ?? 1,
    duration: file.duration,
    days: file.days,
    altitude: file.altitude,
    blurb: file.blurb,
    tagline: file.tagline ?? "",
    description: file.description ?? [],
    cover: file.cover,
    gallery: file.gallery ?? [],
    program: [...(file.program ?? [])].sort((a, b) => a.day - b.day),
    schedule: {
      year: dates[0] ? Number(dates[0].start.slice(0, 4)) : undefined,
      dates: dates.map((range) => `${dayMonth(range.start)}-${dayMonth(range.end)}`),
    },
    prices,
    priceFrom: cheapest?.amount ?? null,
    currency: cheapest?.currency ?? null,
    included: file.included ?? [],
    excluded: file.excluded ?? [],
    featured: file.featured ?? false,
  };
};

const tourFiles = import.meta.glob<TourFile>("/content/tours/*.json", { eager: true, import: "default" });

export const content: Content = {
  tours: Object.entries(tourFiles)
    .sort(([pathA, a], [pathB, b]) => (a.sort ?? LAST) - (b.sort ?? LAST) || pathA.localeCompare(pathB))
    .map(([path, file]) => toTour(path, file)),
  guides: (guidesFile as GuideFile[]).map((g) => ({ name: g.name, role: g.role, photo: g.photo, badges: g.badges ?? [], text: g.text ?? "", motto: g.motto ?? "" })),
  reviews: (reviewsFile as ReviewFile[]).map((r) => ({ name: r.name, tour: r.tour, handle: r.handle ?? "", text: r.text })),
  faq: faqFile.map((f) => ({ q: f.question, a: f.answer })),
  equipment: equipmentFile,
  photos: (galleryFile as GalleryFile).photos ?? [],
};

export const tourHref = (slug: string, group: string) => {
  if (content.tours.some((t) => t.slug === slug)) return `/tours/${slug}/`;
  return content.tours.some((t) => t.group === group) ? `/tours/?group=${group}` : "/tours/";
};
