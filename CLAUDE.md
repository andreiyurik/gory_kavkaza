# Горы Кавказа

Сайт горного туризма gorykavkaza.ru: статический Astro 7 + GSAP (ScrollTrigger) + Lenis. Редактор: Pages CMS (app.pagescms.org), формы в `.pages.yml`, каждая правка это коммит в `main`.

## Структура
- `content/`: всё, что правят люди в редакторе. `tours/<имя>.json`, `guides.json`, `reviews.json`, `faq.json`, `equipment.json`, `gallery.json`, `contacts.json`, фото в `photos/`. Чтение в `src/lib/content.ts` и `src/lib/contacts.ts`
- Поля в `.pages.yml`, типы в `src/lib/content.ts` и правила в `tools/check_content.mjs` меняются вместе. Направления туров: ещё и `src/data/groups.json`
- Адрес тура берётся из имени файла, кириллица переводится в латиницу (`src/lib/slug.js`)
- Pages CMS не записывает пустые поля: необязательное поле может отсутствовать в JSON
- Фото из `content/photos/` уменьшаются при сборке (`src/lib/media.ts`), готовые лежат в `node_modules/.astro`
- `src/data/`: данные оформления, в редактор не выводятся. `site.json` тексты, `media.json` + `public/img/` фото оформления в WebP трёх размеров
- Ссылки на конкретные туры только через `tourHref`, тур могут удалить
- Строки описания тура с «— » в начале выводятся списком, строка с «:» на конце в «Не входит» начинает отдельный блок (`src/lib/text.ts`)
- `public/_redirects`: переадресация со старых адресов gorykavkaza.ru
- Контакты: `src/components/OrderCta.astro`, формы нет, пишут в мессенджеры
- Аналитика: `src/scripts/analytics.ts`, Метрика грузится только после согласия, номер счётчика в `METRIKA_ID` при сборке
- Публикация: Cloudflare Workers Builds собирает `main` и выкладывает в Worker `gory-kavkaza-demo` (`wrangler.jsonc`), ключи в GitHub не нужны; ошибки содержимого видны в журнале сборки Cloudflare; настройка в `docs/pages-cms-setup.md`. Закрыто от поиска в `public/_headers`
- `src/scripts/motion.ts`: все анимации; `src/styles/global.css`: вся стилизация
- Страницы: `/`, `/tours/`, `/tours/[slug]/`, `/equipment/`, `/training/`, `/gallery/`, `/about/`, `/contacts/`, `/privacy/`

## Правила
- Без комментариев в коде, без `!important`.
- Анимации только через GSAP; при `prefers-reduced-motion` всё статично.
- Отзывы только реальные, шаблонные отзывы старого сайта не переносить.

## Команды
`npm run dev`, `npm run check` (проверка содержимого), `npm run build` (проверка и сборка в `dist/`), `npm run preview`
