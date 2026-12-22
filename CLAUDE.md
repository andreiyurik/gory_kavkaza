# Горы Кавказа

Сайт горного туризма gorykavkaza.ru: Astro 7 + GSAP (ScrollTrigger) + Lenis. CMS: EmDash на Node (SQLite и файлы в `data/`), админка `/_emdash/admin/`.

## Структура
- Туры, гиды, отзывы, FAQ, снаряжение и фото галереи: база EmDash. Схема в `seed/seed.json`, чтение в `src/lib/content.ts` (кладётся в `Astro.locals.content` из `src/middleware.ts`)
- `src/data/site.json`: контакты и тексты оформления (правится вручную); `tours.json`, списки гидов, отзывов, FAQ и снаряжения в JSON нужны только для первичной загрузки (`tools/migrate_content.mjs`)
- `src/data/media.json` + `public/img/`: фото оформления в WebP трёх размеров (`tools/build_media.mjs`)
- Контакты: `src/components/OrderCta.astro` (формы нет, пишут в мессенджеры). Приём заявок отключён от страниц: `src/pages/api/lead.ts` → `data/leads.db`, уведомления в `src/server/notify.ts`; настройки в `.env` (образец `.env.example`)
- Аналитика: `src/scripts/analytics.ts`, Метрика грузится только после согласия
- Запуск на сервере: `docs/deploy.md`, `Dockerfile`, `compose.yaml`
- `src/scripts/motion.ts`: все анимации; `src/styles/global.css`: вся стилизация
- Страницы: `/`, `/tours/`, `/tours/[slug]/`, `/equipment/`

## Правила
- Без комментариев в коде, без `!important`.
- Анимации только через GSAP; при `prefers-reduced-motion` всё статично.
- Отзывы только реальные (из админки), шаблонные отзывы старого сайта не переносить.

## Команды
`npm run dev`, `npm run build`, `npm run preview`, `npm start` (собранный сайт), `npm run leads` (заявки в CSV), `npm run export` (статическая копия без админки и заявок в `dist-static/`, закрыта от поиска; публикация демо: `cd deploy/cloudflare && npx wrangler deploy`), `npm run content` (первичная загрузка; для облака `EMDASH_URL` и `EMDASH_TOKEN`)
