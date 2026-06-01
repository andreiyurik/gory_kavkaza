// Парсер: docs/tours/*.md (Elementor-скрейп) → sanity-import/tours.ndjson
// Извлекает чистые поля (программа по дням, даты 2026, цены, входит/не входит, описание),
// отбрасывает мусор (FAQ, фейк-отзывы, дампы снаряжения, дубль-программу).
// Цифры — best-effort, каждый док помечается needsReview=true для ручной сверки в Sanity.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const SRC = 'docs/tours';
const OUT_DIR = 'sanity-import';
const OUT = join(OUT_DIR, 'tours.ndjson');

// filename → финальный slug (карта из MIGRATION_PLAN.md); ararat-new пропускаем (дубль)
const SLUG = {
  'elbrus-south-comf': 'elbrus-south-comfort',
  'elbrus-south-easy': 'elbrus-south',
  'elbrus-south-wild': 'elbrus-south-wild',
  'elbrus-north': 'elbrus-north',
  'elbrus-east': 'elbrus-east',
  'kazbek-south': 'kazbek-south',
  elbkaz: 'elbrus-kazbek',
  ararat: 'ararat',
  dihtau: 'dykhtau',
  'lenin-peak': 'lenin-peak',
  'ama-dablam': 'ama-dablam',
  kilimanjaro: 'kilimanjaro',
  'annapurna-trek': 'annapurna-trek',
  'everest-bc-trek': 'everest-base-camp',
  'langtang-trek': 'langtang-trek',
  'alp-kyrgyzstan': 'alpinism-kyrgyzstan',
  'alp-turkey': 'alpinism-turkey',
  'alp-kavkaz': 'alpinism-bezengi',
};
const SKIP = new Set(['ararat-new']); // дубль Арарата — сверить вручную

// регион/категория/валюта по slug (надёжная ручная привязка)
const META = {
  'elbrus-south-comfort': { region: 'Россия', category: 'elbrus', currency: '₽' },
  'elbrus-south': { region: 'Россия', category: 'elbrus', currency: '₽' },
  'elbrus-south-wild': { region: 'Россия', category: 'elbrus', currency: '₽' },
  'elbrus-north': { region: 'Россия', category: 'elbrus', currency: '₽' },
  'elbrus-east': { region: 'Россия', category: 'elbrus', currency: '₽' },
  'kazbek-south': { region: 'Грузия', category: 'kazbek', currency: '$' },
  'elbrus-kazbek': { region: 'Россия / Грузия', category: 'high', currency: '₽' },
  ararat: { region: 'Турция', category: 'high', currency: '$' },
  dykhtau: { region: 'Россия', category: 'high', currency: '₽' },
  'lenin-peak': { region: 'Киргизия / Памир', category: 'high', currency: '$' },
  'ama-dablam': { region: 'Непал', category: 'high', currency: '$' },
  kilimanjaro: { region: 'Танзания', category: 'high', currency: '$' },
  'annapurna-trek': { region: 'Непал', category: 'trekking', currency: '$' },
  'everest-base-camp': { region: 'Непал', category: 'trekking', currency: '$' },
  'langtang-trek': { region: 'Непал', category: 'trekking', currency: '$' },
  'alpinism-kyrgyzstan': { region: 'Киргизия', category: 'courses', currency: '$' },
  'alpinism-turkey': { region: 'Турция', category: 'courses', currency: '$' },
  'alpinism-bezengi': { region: 'Россия / Безенги', category: 'courses', currency: '₽' },
};

const key = (i) => `k${i}${Math.random().toString(36).slice(2, 7)}`;
const clean = (s) =>
  s
    .replace(/❗️|​/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function frontmatter(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return { fm: {}, body: raw };
  const fm = {};
  for (const line of m[1].split('\n')) {
    const mm = line.match(/^(\w+):\s*"?(.*?)"?\s*$/);
    if (mm) fm[mm[1]] = mm[2];
  }
  return { fm, body: m[2] };
}

function parseProgram(body) {
  const out = [];
  const re = /\*\*(День[^\n*]*)\*\*\s*\n([\s\S]*?)(?=\n\*\*День|\n\*\*Расписание|\n###|$)/g;
  let m;
  while ((m = re.exec(body))) {
    const text = clean(m[2]);
    if (text) out.push({ _key: key(out.length), day: clean(m[1]).replace(/:$/, ''), text });
  }
  return out;
}

function parseSchedule(body) {
  const seg = body.split(/Расписание на 2026/i)[1];
  if (!seg) return [];
  const cut = seg.split(/###|Группа от|\*\*Группа/)[0];
  return [...cut.matchAll(/(\d{2}\.\d{2}\s*[-–]\s*\d{2}\.\d{2})/g)].map((m) =>
    m[1].replace(/\s/g, '')
  );
}

function parsePrices(body) {
  const matches = [...body.matchAll(/(\d[\d\s]{2,6})\s*(\$|₽|€|руб)/g)].map((m) => ({
    n: Number(m[1].replace(/\s/g, '')),
    cur: m[2].startsWith('руб') ? '₽' : m[2],
  }));
  // уникальные по значению, в порядке появления
  const uniq = [];
  for (const p of matches) if (!uniq.find((u) => u.n === p.n)) uniq.push(p);
  return uniq;
}

function parseList(body, headerRe) {
  const idx = body.search(headerRe);
  if (idx === -1) return [];
  const after = body.slice(idx).replace(headerRe, '');
  const block = after.split(/\n###|\n##\s|Часто задаваемые|Отзывы клиентов/)[0];
  return block
    .split('\n')
    .map((l) => clean(l.replace(/^\s*[*•-]\s*/, '')))
    .filter((l) => l && l.length > 2 && !/^https?:/.test(l));
}

function parseSummary(body, title) {
  // текст после первого "### ЗАГОЛОВОК" до "### Программа"
  const m = body.match(/###[^\n]*\n([\s\S]*?)(?=\n###)/);
  if (m) {
    const t = clean(m[1]);
    if (t && t.length > 10) return t;
  }
  return '';
}

const files = readdirSync(SRC).filter((f) => f.endsWith('.md'));
const docs = [];
const report = [];

for (const file of files) {
  const base = file.replace(/\.md$/, '');
  if (SKIP.has(base)) {
    report.push(`SKIP   ${base}  (дубль — сверить вручную)`);
    continue;
  }
  const raw = readFileSync(join(SRC, file), 'utf8');
  const { fm, body } = frontmatter(raw);
  const slug = SLUG[base] || fm.slug || base;
  const meta = META[slug] || {};

  const program = parseProgram(body);
  const schedule = parseSchedule(body);
  const prices = parsePrices(body);
  const includes = parseList(body, /###\s*(?:Входит в тур|В стоимость входит:?)/i);
  const excludes = parseList(body, /###\s*(?:Не входит в тур|В стоимость не входит:?)/i);
  const summary = parseSummary(body, fm.title);
  const durM = body.match(/Сроки:\s*([^\n]+)/i);

  const doc = {
    _type: 'tour',
    _id: `tour.${slug}`,
    name: fm.title || base,
    slug: { _type: 'slug', current: slug },
    region: meta.region,
    category: meta.category,
    currency: meta.currency || '₽',
    summary,
    duration: durM ? clean(durM[1]) : program.length ? `${program.length} дней` : undefined,
    program,
    schedule2026: schedule,
    includes: includes.slice(0, 30),
    excludes: excludes.slice(0, 30),
    priceEarly: prices[0]?.n,
    priceFull: prices[1]?.n,
    needsReview: true,
  };
  if (prices[0]?.cur) doc.currency = prices[0].cur;
  // выкинуть undefined
  for (const k of Object.keys(doc)) if (doc[k] === undefined) delete doc[k];

  docs.push(doc);
  report.push(
    `OK     ${slug.padEnd(22)} program:${String(program.length).padStart(2)}  даты:${String(
      schedule.length
    ).padStart(2)}  цены:${prices.slice(0, 2).map((p) => p.n + p.cur).join('/') || '—'}  вх:${includes.length} невх:${excludes.length}`
  );
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT, docs.map((d) => JSON.stringify(d)).join('\n') + '\n');

console.log(report.join('\n'));
console.log(`\n✅ ${docs.length} туров → ${OUT}`);
