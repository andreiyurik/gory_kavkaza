import site from "../data/site.json";
import { contacts } from "./contacts";
import { groups, tourTitle, money, type Tour } from "./media";
import type { Content } from "./content";
import { listSections } from "./text";

export const origin = "https://gorykavkaza.ru";
export const abs = (path: string) => new URL(path, origin).href;
export const tourUrl = (t: Tour) => abs(`/tours/${t.slug}/`);
export const tourMdUrl = (t: Tour) => abs(`/tours/${t.slug}.md`);
export const currencyCode = (c: string) => (c === "₽" ? "RUB" : c === "$" ? "USD" : c === "€" ? "EUR" : c);
export const groupLabel = (id: string) => groups.find((g) => g.id === id)?.label ?? "";
export const orgId = `${origin}/#organization`;

export const formatDate = (range: string, year?: number) => {
  const [from, to] = range.split("-");
  return `${from}${year ? `.${year}` : ""} – ${to}${year ? `.${year}` : ""}`;
};

export const breadcrumbs = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })),
});

export const faqPage = (faq: Content["faq"]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

const contactLines = () => {
  const c = contacts;
  return [
    ...c.phones.map((p) => `- Телефон (${p.label}): ${p.display}`),
    ...c.whatsapp.map((w) => `- WhatsApp: +${w.number}`),
    `- Telegram: ${c.telegram.url}`,
    `- Email: ${c.email}`,
    `- Instagram: ${c.instagram.url}`,
    `- VK: ${c.vk.url}`,
    ...c.offices.map((o) => `- Офис: ${o.city}, ${o.address}`),
  ];
};

const tourFacts = (t: Tour) => {
  const dates = t.schedule.dates.map((d) => formatDate(d, t.schedule.year)).join("; ");
  return [
    `- Регион: ${t.region}`,
    `- Высота: ${t.altitude} м`,
    `- Длительность: ${t.duration}`,
    `- Сложность: ${t.difficulty}`,
    `- Стоимость: ${t.priceFrom ? `от ${money(t.priceFrom, t.currency ?? "")}` : "по запросу"}`,
    ...t.prices.map((p) => `  - ${p.label}: ${money(p.amount, p.currency)}`),
    `- Даты выездов${t.schedule.year ? ` ${t.schedule.year}` : ""}: ${dates || "по запросу"}`,
  ];
};

export const tourMarkdown = (t: Tour) =>
  [
    `# ${tourTitle(t)}`,
    "",
    `Организатор: ${site.brand}. Страница тура: ${tourUrl(t)}`,
    "",
    t.tagline || t.blurb,
    "",
    t.blurb,
    ...t.description.flatMap((p) => ["", p]),
    "",
    "## Ключевые факты",
    ...tourFacts(t),
    ...(t.program.length ? ["", "## Программа по дням", ...t.program.map((p) => `${p.day}. ${p.text}`)] : []),
    ...(t.included.length ? ["", "## Входит в тур", ...t.included.map((i) => `- ${i}`)] : []),
    ...listSections("Не входит в тур", t.excluded).flatMap((section) => ["", `## ${section.title}`, ...section.items.map((i) => `- ${i}`)]),
    "",
    "## Как забронировать",
    "Свяжитесь с менеджером:",
    ...contactLines(),
    "",
  ].join("\n");

export const llmsTxt = ({ tours, faq }: Content) =>
  [
    `# ${site.brand}`,
    "",
    `> ${site.manifesto}`,
    "",
    `Сайт: ${origin}/. Язык: русский. Работаем с ${site.founded} года. Офисы: ${contacts.offices.map((o) => o.city).join(", ")}.`,
    "",
    "## Основные страницы",
    `- [Каталог туров](${abs("/tours/")}): все маршруты, цены и календарь выездов`,
    `- [О компании](${abs("/about/")}): история, команда гидов`,
    `- [Снаряжение](${abs("/equipment/")}): список и аренда`,
    `- [Подготовка к Эльбрусу](${abs("/training/")}): физические критерии и план тренировок на 16 недель`,
    `- [Галерея](${abs("/gallery/")}): фото и видео восхождений`,
    `- [Контакты](${abs("/contacts/")}): телефоны, мессенджеры, офисы`,
    `- [Полное описание для ИИ](${abs("/llms-full.txt")}): все туры с программами, ценами и датами одним файлом`,
    "",
    ...groups.flatMap((g) => {
      const list = tours.filter((t) => t.group === g.id);
      if (!list.length) return [];
      return [
        `## ${g.label}`,
        ...list.map(
          (t) =>
            `- [${tourTitle(t)}](${tourMdUrl(t)}): ${t.blurb} ${t.duration}, высота ${t.altitude} м, сложность: ${t.difficulty.toLowerCase()}, ${t.priceFrom ? `от ${money(t.priceFrom, t.currency ?? "")}` : "цена по запросу"}. Страница: ${tourUrl(t)}`,
        ),
        "",
      ];
    }),
    "## Как забронировать",
    ...contactLines(),
    "",
    "## Частые вопросы",
    ...faq.map((f) => `- ${f.q} ${f.a}`),
    "",
  ].join("\n");

export const llmsFullTxt = ({ tours, faq }: Content) =>
  [
    `# ${site.brand}: полное описание`,
    "",
    `> ${site.manifesto}`,
    "",
    `Сайт: ${origin}/. Работаем с ${site.founded} года.`,
    "",
    "## Контакты",
    ...contactLines(),
    "",
    "## Частые вопросы",
    ...faq.flatMap((f) => [`### ${f.q}`, f.a, ""]),
    "## Туры",
    "",
    ...tours.flatMap((t) => [tourMarkdown(t).replace(/^# /, "### ").replace(/^## /gm, "#### "), "---", ""]),
  ].join("\n");
