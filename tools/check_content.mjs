import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { slugFromFile } from "../src/lib/slug.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const directions = JSON.parse(readFileSync(join(root, "src/data/groups.json"), "utf8")).map((group) => group.label);
const difficulties = ["Лёгкое", "Умеренное", "Умеренно-среднее", "Среднее", "Сложное", "Профессиональное"];
const currencies = ["₽", "$", "€"];
const MAX_TOUR_DAYS = 90;
const DAY_MS = 86_400_000;
const PHOTO_PATH = /^\/photos\/.+\.(jpe?g|png|webp)$/i;

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isEmpty = (value) => value === undefined || value === null || (typeof value === "string" && !value.trim());
const required = (rule) => (value) => (isEmpty(value) ? "не заполнено" : rule(value));
const optional = (rule) => (value) => (isEmpty(value) ? undefined : rule(value));

const text = (value) => (typeof value === "string" ? undefined : "должен быть текст");
const flag = (value) => (typeof value === "boolean" ? undefined : "должно быть «да» или «нет»");
const whole = (min, max) => (value) =>
  Number.isInteger(value) && value >= min && value <= max ? undefined : `должно быть целое число от ${min} до ${max}, сейчас «${value}»`;
const oneOf = (options) => (value) => (options.includes(value) ? undefined : `«${value}» нет в списке. Можно выбрать: ${options.join(", ")}`);
const matching = (pattern, hint) => (value) => (typeof value === "string" && pattern.test(value) ? undefined : `${hint}, сейчас «${value}»`);
const isRealDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
};
const date = (value) => (isRealDate(value) ? undefined : `«${value}» не похоже на дату. Выберите её в календаре`);

const checkedPhotos = new Map();
const readPhoto = async (value) => {
  if (typeof value !== "string" || !PHOTO_PATH.test(value)) return `«${value}» не фото из раздела «Фотографии» (нужен JPG, PNG или WebP)`;
  const file = join(root, "content", value);
  if (!existsSync(file)) return `фото ${value} не найдено. Возможно, его удалили или переименовали. Выберите фото заново`;
  try {
    await sharp(file).resize({ width: 32 }).toBuffer();
  } catch {
    return `фото ${value} повреждено или сохранено в другом формате. Загрузите его заново в JPG`;
  }
};
const photo = (value) => {
  if (!checkedPhotos.has(value)) checkedPhotos.set(value, readPhoto(value));
  return checkedPhotos.get(value);
};

const field = (label, rule) => ({ label, rule });
const list = (label, item, { min = 0 } = {}) => ({ label, item, min });
const phone = matching(/^\+\d[\d ()-]{8,20}$/, "номер нужен в виде +7 988 092-36-14");
const handle = matching(/^[A-Za-z0-9._]+$/, "нужно только имя латиницей, без @ и без ссылки");

const datesInOrder = (range) => {
  if (!isRealDate(range.start) || !isRealDate(range.end)) return undefined;
  const days = (Date.parse(range.end) - Date.parse(range.start)) / DAY_MS;
  if (days < 0) return `окончание (${range.end}) раньше начала (${range.start})`;
  return days > MAX_TOUR_DAYS ? `между началом (${range.start}) и окончанием (${range.end}) больше ${MAX_TOUR_DAYS} дней, проверьте год` : undefined;
};

const tourFields = {
  title: field("Название", required(text)),
  dates: list("Даты выездов", { fields: { start: field("Начало", required(date)), end: field("Окончание", required(date)) }, whole: datesInOrder }),
  prices: list("Цены", {
    fields: { label: field("За что цена", required(text)), amount: field("Сумма", required(whole(1, 100_000_000))), currency: field("Валюта", required(oneOf(currencies))) },
  }),
  blurb: field("Коротко о туре", required(text)),
  tagline: field("Фраза под названием", optional(text)),
  description: list("Подробное описание", required(text)),
  program: list("Программа по дням", { fields: { day: field("День", required(whole(1, 100))), text: field("Что делаем", required(text)) } }),
  included: list("Входит в стоимость", required(text)),
  excluded: list("Не входит в стоимость", required(text)),
  cover: field("Главное фото", required(photo)),
  gallery: list("Галерея тура", required(photo)),
  direction: field("Направление", required(oneOf(directions))),
  region: field("Регион", required(text)),
  altitude: field("Высота", required(whole(1, 8849))),
  difficulty: field("Сложность", required(oneOf(difficulties))),
  duration: field("Длительность словами", required(text)),
  days: field("Длительность в днях", required(whole(1, 100))),
  featured: field("Показывать на главной", optional(flag)),
  sort: field("Место в каталоге", optional(whole(1, 999))),
};

const listFiles = [
  {
    path: "content/guides.json",
    label: "Гиды",
    item: {
      fields: {
        name: field("Имя и фамилия", required(text)),
        role: field("Роль", required(text)),
        photo: field("Фото", optional(photo)),
        badges: list("Достижения", required(text)),
        text: field("О гиде", optional(text)),
        motto: field("Девиз", optional(text)),
      },
    },
  },
  {
    path: "content/reviews.json",
    label: "Отзывы",
    item: { fields: { name: field("Имя", required(text)), tour: field("Тур", required(text)), handle: field("Ник в соцсети", optional(text)), text: field("Текст отзыва", required(text)) } },
  },
  { path: "content/faq.json", label: "Частые вопросы", item: { fields: { question: field("Вопрос", required(text)), answer: field("Ответ", required(text)) } } },
  { path: "content/equipment.json", label: "Снаряжение", item: { fields: { title: field("Название раздела", required(text)), items: list("Вещи", required(text), { min: 1 }) } } },
];

const contactFields = {
  phones: list("Телефоны", { fields: { label: field("Страна", required(text)), number: field("Номер", required(phone)) } }, { min: 1 }),
  whatsapp: list("WhatsApp", required(phone), { min: 1 }),
  viber: field("Viber", required(phone)),
  telegram: field("Telegram", required(handle)),
  email: field("Почта", required(matching(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "нужен адрес вида name@example.com"))),
  instagram: field("Instagram", required(handle)),
  vk: field("ВКонтакте", required(handle)),
  offices: list("Офисы", {
    fields: { city: field("Город", required(text)), address: field("Адрес", required(text)), map: field("Ссылка на карту", required(matching(/^https:\/\/\S.*$/, "ссылка должна начинаться с https://"))) },
  }),
};

const problems = [];
const report = (place, message) => problems.push(`${place}: ${message}`);

const checkItem = async (place, item, value) => {
  if (typeof item === "function") {
    const message = await item(value);
    if (message) report(place, message);
    return;
  }
  if (!isObject(value)) {
    report(place, "пустая строка, заполните её или удалите");
    return;
  }
  await checkFields(place, item.fields, value);
  const message = item.whole?.(value);
  if (message) report(place, message);
};

const checkList = async (place, { item, min }, values) => {
  if (!Array.isArray(values)) {
    report(place, "должен быть список");
    return;
  }
  if (values.length < min) report(place, "нужна хотя бы одна запись");
  for (const [index, value] of values.entries()) await checkItem(`${place}, запись ${index + 1}`, item, value);
};

const checkFields = async (place, fields, value) => {
  for (const [name, definition] of Object.entries(fields)) {
    const fieldPlace = `${place} → «${definition.label}»`;
    if (definition.item) await checkList(fieldPlace, definition, value[name] ?? []);
    else await checkItem(fieldPlace, definition.rule, value[name]);
  }
};

const read = (path) => {
  try {
    return JSON.parse(readFileSync(join(root, path), "utf8"));
  } catch (error) {
    report(path, error.code === "ENOENT" ? "файл удалён, верните его" : "файл повреждён и не читается");
    return undefined;
  }
};

const checkTours = async () => {
  const names = readdirSync(join(root, "content/tours"), { recursive: true }).map(String).filter((name) => name.endsWith(".json")).sort();
  if (!names.length) report("Туры", "не осталось ни одного тура");
  const slugs = new Map();
  const titles = new Map();
  for (const name of names) {
    const path = `content/tours/${name}`;
    if (name.includes("/")) {
      report(path, "тур лежит во вложенной папке, перенесите его в «Туры»");
      continue;
    }
    const slug = slugFromFile(name);
    if (!slug) report(path, "из имени файла не получается адрес страницы, создайте тур заново с названием из букв");
    else if (slugs.has(slug)) report(path, `адрес страницы /tours/${slug}/ уже занят туром ${slugs.get(slug)}`);
    slugs.set(slug, path);
    const tour = read(path);
    if (tour === undefined) continue;
    if (!isObject(tour)) {
      report(path, "файл повреждён и не читается");
      continue;
    }
    const place = isEmpty(tour.title) ? path : `Тур «${tour.title}» (${path})`;
    await checkFields(place, tourFields, tour);
    if (isEmpty(tour.title)) continue;
    const title = String(tour.title).trim().toLowerCase();
    if (titles.has(title)) report(place, `такое же название у тура ${titles.get(title)}. Измените название или удалите лишний тур`);
    titles.set(title, path);
  }
};

const checkSingles = async () => {
  for (const { path, label, item } of listFiles) {
    const value = read(path);
    if (value !== undefined) await checkList(`${label} (${path})`, { item, min: 1 }, value);
  }
  const contacts = read("content/contacts.json");
  if (contacts !== undefined) await checkFields("Контакты (content/contacts.json)", contactFields, isObject(contacts) ? contacts : {});
  const gallery = read("content/gallery.json");
  if (gallery !== undefined) await checkFields("Галерея (content/gallery.json)", { photos: list("Фотографии", required(photo)) }, isObject(gallery) ? gallery : {});
};

sharp.concurrency(4);
await checkTours();
await checkSingles();
if (problems.length) {
  console.error(`Сайт не обновлён: в содержимом есть ошибки (${problems.length}).\n${problems.map((line) => `• ${line}`).join("\n")}`);
  process.exit(1);
}
console.log("Содержимое в порядке");
