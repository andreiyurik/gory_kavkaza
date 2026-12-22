import { getEmDashCollection } from "emdash";
import tourData from "../data/tours.json";
import type { ImageRef } from "./media";

export const groups = tourData.groups;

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

type Data = Record<string, any>;

const levels: Record<string, number> = {
  "Лёгкое": 1,
  "Умеренное": 2,
  "Умеренно-среднее": 3,
  "Среднее": 3,
  "Сложное": 4,
  "Профессиональное": 5,
};

const lines = (value: unknown) =>
  String(value ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const dayMonth = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

const toTour = (slug: string, d: Data): Tour => {
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = (d.dates ?? []).filter((range: Data) => String(range.start).slice(0, 10) > today);
  const dates: Data[] = [...upcoming].sort((a, b) => String(a.start).localeCompare(String(b.start)));
  const prices: Tour["prices"] = d.prices ?? [];
  const variant = /\s*\(([^()]+)\)$/.exec(d.title);
  const cheapest = [...prices].sort((a, b) => a.amount - b.amount)[0];
  return {
    slug,
    group: groups.find((g) => g.label === d.direction)?.id ?? "",
    name: variant ? d.title.slice(0, variant.index) : d.title,
    variant: variant?.[1] ?? "",
    region: d.region ?? "",
    difficulty: d.difficulty ?? "",
    level: levels[d.difficulty] ?? 1,
    duration: d.duration ?? "",
    days: d.days,
    altitude: d.altitude ?? 0,
    blurb: d.blurb ?? "",
    tagline: d.tagline ?? "",
    description: lines(d.description),
    cover: d.cover ?? undefined,
    gallery: (d.gallery ?? []).map((item: Data) => item.photo).filter(Boolean),
    program: [...(d.program ?? [])].sort((a, b) => a.day - b.day),
    schedule: {
      year: dates[0] ? Number(String(dates[0].start).slice(0, 4)) : undefined,
      dates: dates.map((r) => `${dayMonth(String(r.start))}-${dayMonth(String(r.end))}`),
    },
    prices,
    priceFrom: cheapest?.amount ?? null,
    currency: cheapest?.currency ?? null,
    included: lines(d.included),
    excluded: lines(d.excluded),
    featured: Boolean(d.featured),
  };
};

export async function loadContent(cache: { set: (hint: any) => void }): Promise<Content> {
  const read = async (collection: string) => {
    const { entries, error, cacheHint } = await getEmDashCollection(collection, { limit: 200 });
    if (error) throw error;
    cache.set(cacheHint);
    return entries
      .map((entry) => ({ slug: entry.id, data: entry.data as Data }))
      .sort((a, b) => (a.data.sort ?? 1000) - (b.data.sort ?? 1000));
  };
  const [tours, guides, reviews, faq, equipment, photos] = await Promise.all(
    ["tours", "guides", "reviews", "faq", "equipment", "photos"].map(read),
  );
  return {
    tours: tours.map((e) => toTour(e.slug, e.data)),
    guides: guides.map(({ data: d }) => ({ name: d.title, role: d.role ?? "", photo: d.photo ?? undefined, badges: lines(d.badges), text: d.text ?? "", motto: d.motto ?? "" })),
    reviews: reviews.map(({ data: d }) => ({ name: d.title, tour: d.tour ?? "", handle: d.handle ?? "", text: d.text ?? "" })),
    faq: faq.map(({ data: d }) => ({ q: d.title, a: d.answer ?? "" })),
    equipment: equipment.map(({ data: d }) => ({ title: d.title, items: lines(d.items) })),
    photos: photos.flatMap(({ data: d }) => (d.photos ?? []).map((item: Data) => item.photo).filter(Boolean)),
  };
}
