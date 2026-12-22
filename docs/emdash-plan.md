# План: подключение EmDash к gorykavkaza.ru

Составлено 16.12.2026 по официальной документации (docs.emdashcms.com). Ничего из плана ещё не выполнено и не проверено запуском.

## Что это меняет

EmDash: CMS на MIT, работает как интеграция внутри Astro, админка на `/_emdash/admin/`, контент хранится в базе.

| Сейчас | Нужно для EmDash |
|---|---|
| Astro 4.16 | Astro 6+ |
| Статическая сборка | `output: "server"` и один серверный адаптер |
| Подходит любой статический хостинг | Постоянно работающий Node-процесс (или Cloudflare Workers) |
| Данные в `src/data/*.json` | Коллекции в базе |
| Без React | `react` нужен для админки; на публичные страницы его не подключаем |

Локальный Node 22.23.4 подходит.

## Решение до начала: где хостить

Рекомендация: VPS с Node, SQLite и локальными файлами. Один процесс, простой бэкап, без внешних сервисов.

Cloudflare (Workers, D1, R2) тоже поддерживается, но аудитория в России, а доступ к Cloudflare оттуда бывает нестабилен (это не из документации EmDash). PostgreSQL не берём: на нём нет полнотекстового поиска, а несколько процессов нам не нужны.

Ещё нужны: HTTPS на постоянном домене (passkey привязывается к домену) и список тех, кто будет редактировать. SMTP нужен для приглашений по почте, восстановления доступа и входа по ссылке; для входа по passkey он не нужен.

## Этапы

Всё делается в отдельной ветке, старый статический сайт остаётся в проде до переключения.

### 0. Зафиксировать эталон
- Собрать текущий сайт, сохранить HTML всех страниц, скриншоты, список URL, JSON-LD, `sitemap`, `llms.txt`.

### 1. Обновить Astro 4 → 6+ (без EmDash)
- Обновить `astro`, `@astrojs/sitemap`, `sharp`, пройти официальные гайды миграции Astro (в документации EmDash их нет).
- Проверить: сборка проходит, страницы совпадают с эталоном, полёт над Эльбрусом, GSAP, Lenis и `prefers-reduced-motion` работают.
- Это самостоятельный результат: можно выкатить отдельно.

### 2. Подключить EmDash
```sh
npm install emdash @astrojs/node @astrojs/react react react-dom
npx emdash secrets generate --write .env
```
```js
import node from "@astrojs/node";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import emdash, { local } from "emdash/astro";
import { sqlite } from "emdash/db";

export default defineConfig({
  site: "https://gorykavkaza.ru",
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [
    react(),
    emdash({
      database: sqlite({ url: "file:./data/emdash.db" }),
      storage: local({ directory: "./data/uploads", baseUrl: "/_emdash/api/media/file" }),
    }),
  ],
});
```
`src/live.config.ts`:
```ts
import { defineLiveCollection } from "astro:content";
import { emdashLoader } from "emdash/runtime";

export const collections = {
  _emdash: defineLiveCollection({ loader: emdashLoader() }),
};
```
- Добавить `data/` и `.env` в `.gitignore`.
- Проверить: `/_emdash/admin/` открывается, создаётся администратор, сайт выглядит как раньше.

### 3. Модель контента (`seed/seed.json`)

| Коллекция | Поля |
|---|---|
| `tours` | slug, name, variant, group, region, difficulty, level, duration, days, altitude, blurb, tagline, description, cover (image), gallery, program (repeater), dates (repeater), year, prices (repeater: label, amount, currency), included, excluded, SEO |
| `guides` | по полям из `site.json` |
| `reviews` | только реальные из `site.json` |
| `faq` | вопрос, ответ, порядок |
| `equipment` | по структуре из `site.json` |

- Группы туров: таксономия.
- Контакты, партнёры, тексты главной: на первом этапе остаются в `site.json`.
- `terrain.json`, `videos.json`: остаются в репозитории.
- `priceFrom` не храним, считаем из `prices`.
- Проверить на прототипе одного тура: как хранятся `repeater` и `json` и как сделать галерею. В прочитанных страницах это не описано.

### 4. Перенос данных и фото
- Скрипт `tools/build_seed.mjs` формирует seed из `tours.json`, `site.json`, `media.json`; фото подключаются через `$media` с `file`.
- `npx emdash seed seed/seed.json --validate`, затем загрузка в чистую базу.
- Встроенный импорт WordPress для туров не используем: актуальные данные уже очищены в `tours.json`, а импорт вернул бы и шаблонные отзывы, если их не отсеять.
- Проверить: число туров, цен, дат и фото совпадает с JSON; slug не изменились.
- После переноса источник правды: база. `tools/build_data.py` и `parse_wp.py` больше не запускаем.

### 5. Перевод страниц на базу
- `src/lib/media.ts`, `src/lib/seo.ts`: получать данные через `getEmDashCollection` и `getEmDashEntry`.
- `tours/[slug].astro`: убрать `getStaticPaths`, брать запись по slug, для отсутствующей отдавать 404.
- `Img.astro`: перейти на `Image` из `emdash/ui` и сравнить качество и вес с нынешними WebP трёх размеров.
- Главная, список туров, галерея, снаряжение, `llms.txt`, `llms-full.txt`.
- Страницы без данных из базы оставить с `export const prerender = true`. Такие страницы обновляются только при пересборке. `Footer` и `Layout` берут `site.json`, поэтому пока это допустимо.
- Кеш: `memoryCache()` и `Astro.cache.set(cacheHint)`; отдельно задать `maxAge`.

### 6. SEO
- `@astrojs/sitemap` не видит серверные динамические маршруты: перейти на `/sitemap.xml` от EmDash и проверить, что в нём есть все прежние URL.
- Сохранить свой `robots.txt` и нынешний JSON-LD.
- Мастер установки включает `noindex`: снять в Settings → General перед запуском.

### 7. Деплой
- `npm run build`, запуск `node --env-file=.env ./dist/server/entry.mjs` под systemd, перед ним nginx с HTTPS.
- Задать `EMDASH_SITE_URL` до первой настройки и сохранить `EMDASH_ENCRYPTION_KEY` вне сервера.
- Ежедневный бэкап: база через команду backup SQLite (не копированием файла) и отдельно `data/uploads`. Проверить восстановление.
- Проверки: `GET /_emdash/api/health`, `npx emdash migrate --check`, правка цены и загрузка фото из админки видны на сайте.
- Переключить домен; статическую сборку держать для отката.

### 8. Документация
- В `CLAUDE.md` заменить «Статика, без CMS» и описание `src/data`.
- Короткая инструкция редактору: тур, даты, цена, фото, отзыв.

## Риски
- Главный объём работ: обновление Astro и замена слоя изображений, а не сама установка.
- Сайт перестаёт быть статикой: появляются сервер, обновления, бэкапы и админка, открытая из интернета.
- Плагины EmDash ещё на 0.x. Для запуска они не нужны: форма заявки уходит в WhatsApp и не меняется.

## Если цель только редактировать цены и даты
Дешевле оставить статику и подключить git-редактор поверх JSON. Переход на EmDash оправдан, когда контент регулярно меняет человек без доступа к репозиторию.

## Источники
- https://docs.emdashcms.com/existing-project/
- https://docs.emdashcms.com/deployment/nodejs/
- https://docs.emdashcms.com/deployment/database/
- https://docs.emdashcms.com/themes/seed-files/
- https://docs.emdashcms.com/guides/querying-content/
- https://docs.emdashcms.com/guides/authentication/
- https://docs.emdashcms.com/deployment/route-caching/
- https://docs.emdashcms.com/guides/seo/

Не прочитаны и понадобятся при выполнении: `/guides/backups/`, `/reference/field-types/`, `/reference/configuration/`.
