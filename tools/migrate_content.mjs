import { readFileSync } from "node:fs";
import { EmDashClient } from "emdash/client";

const base = process.env.EMDASH_URL ?? "http://localhost:4321";
const token = process.env.EMDASH_TOKEN;
const client = new EmDashClient({ baseUrl: base, ...(token ? { token } : { devBypass: true }) });
const read = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url)));
const site = read("site");
const media = read("media");
const { tours, groups } = read("tours");

const uploaded = new Map();
async function photo(id, alt) {
  const entry = media[String(id)];
  if (!entry) return undefined;
  if (!uploaded.has(String(id))) {
    const width = Math.max(...entry.widths);
    const bytes = readFileSync(new URL(`../public/img/${id}-${width}.webp`, import.meta.url));
    const item = await client.mediaUpload(bytes, `${id}.webp`, { alt, contentType: "image/webp" });
    uploaded.set(String(id), {
      provider: "local",
      id: item.id,
      alt,
      width: entry.w,
      height: entry.h,
      mimeType: "image/webp",
      meta: { storageKey: item.storageKey },
    });
  }
  return uploaded.get(String(id));
}

const idByName = (name) => Object.entries(media).find(([, m]) => m.name === name)?.[0];
const iso = (dayMonth, year) => {
  const [day, month] = dayMonth.split(".");
  return `${year}-${month}-${day}T00:00:00.000Z`;
};

async function create(collection, slug, data) {
  const existing = await client.get(collection, slug).catch(() => null);
  if (existing) return;
  const item = await client.create(collection, { slug, data });
  await client.publish(collection, item.id);
  console.log(`${collection}/${slug}`);
}

for (const [index, t] of tours.entries()) {
  const gallery = [];
  for (const id of t.gallery) {
    const value = await photo(id, t.name);
    if (value) gallery.push({ photo: value });
  }
  await create("tours", t.slug, {
    title: t.variant ? `${t.name} (${t.variant})` : t.name,
    direction: groups.find((g) => g.id === t.group).label,
    region: t.region,
    difficulty: t.difficulty,
    duration: t.duration,
    days: t.days ?? Number.parseInt(t.duration, 10),
    altitude: t.altitude,
    blurb: t.blurb,
    tagline: t.tagline ?? "",
    description: t.description.join("\n\n"),
    cover: await photo(t.cover, t.name),
    gallery,
    dates: t.schedule.dates.map((range) => {
      const [start, end] = range.split("-");
      return { start: iso(start, t.schedule.year), end: iso(end, t.schedule.year) };
    }),
    prices: t.prices,
    program: t.program,
    included: t.included.join("\n"),
    excluded: t.excluded.join("\n"),
    featured: site.featured.includes(t.slug),
    sort: index + 1,
  });
}

for (const [index, g] of site.guides.entries()) {
  await create("guides", `guide-${index + 1}`, {
    title: g.name,
    role: g.role,
    photo: g.photo ? await photo(idByName(g.photo), g.name) : undefined,
    badges: g.badges.join("\n"),
    text: g.text,
    motto: g.motto ?? "",
    sort: index + 1,
  });
}
for (const [index, r] of site.reviews.entries()) {
  await create("reviews", `review-${index + 1}`, { title: r.name, tour: r.tour, handle: r.handle, text: r.text, sort: index + 1 });
}
for (const [index, f] of site.faq.entries()) {
  await create("faq", `faq-${index + 1}`, { title: f.q, answer: f.a, sort: index + 1 });
}
for (const [index, g] of site.equipment.groups.entries()) {
  await create("equipment", `equipment-${index + 1}`, { title: g.title, items: g.items.join("\n"), sort: index + 1 });
}
