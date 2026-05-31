# Горы Кавказа

Сайт горного туризма **gorykavkaza.ru** — редизайн на Astro.js. Туры и восхождения:
Эльбрус, Казбек, восьмитысячники, треккинги, курсы альпинизма.

**Стек:** [Astro](https://astro.build) 4 · [Tailwind CSS](https://tailwindcss.com) ·
[Sanity](https://sanity.io) (CMS, опционально) · деплой на Cloudflare Pages.

## Требования

- **Node.js ≥ 18.20** (рекомендуется 20+; разработка ведётся на 22)
- **npm ≥ 9**

## Быстрый старт

```bash
npm install        # установить зависимости
npm run dev        # запустить дев-сервер → http://localhost:4321
```

Дев-сервер поддерживает hot-reload: правки в `src/` применяются мгновенно.

## Команды

| Команда | Назначение |
|---|---|
| `npm install` | Установка зависимостей |
| `npm run dev` | Дев-сервер с hot-reload на `http://localhost:4321` |
| `npm run build` | Продакшн-сборка в `dist/` (с оптимизацией изображений) |
| `npm run preview` | Локальный просмотр продакшн-сборки из `dist/` |

```bash
npm run build && npm run preview   # проверить прод-сборку локально
```

## Переменные окружения (опционально)

Сайт работает «из коробки» на встроенном контенте (`src/lib/fallback.ts`) — Sanity не
обязателен. Чтобы подключить CMS, создайте `.env` из примера:

```bash
cp .env.example .env
```

```bash
# .env
PUBLIC_SANITY_PROJECT_ID=ваш_project_id
PUBLIC_SANITY_DATASET=production
```

Без этих переменных используется fallback-контент — приложение запускается без настройки.

## Структура проекта

```
src/
├── components/        — секции и карточки (Hero, Tours, TourCard, GuideCard, ...)
├── content/           — Astro Content Collections (туры: src/content/tours/)
├── layouts/           — Layout (SEO/шрифты) и PageLayout (внутренние страницы)
├── pages/             — маршруты: index.astro, tours/[slug].astro
├── assets/            — изображения (оптимизируются astro:assets)
└── lib/               — клиент Sanity и fallback-контент
public/                — статика (robots.txt, favicon)
docs/                  — архив контента старого сайта + план миграции
scripts/               — Python-скрипты переноса контента (см. ниже)
```

## Скрипты переноса контента (опционально, Python)

Разовые утилиты для архивации старого сайта в `docs/` и `media_archive/`. Для разработки
сайта не нужны. Требуют Python 3 и пакеты `requests`, `beautifulsoup4`, `html2text`,
`lxml`, `Pillow`.

```bash
python3 scripts/scrape_old_site.py   # тексты страниц → docs/*.md
python3 scripts/harvest_images.py    # изображения → media_archive/
```

## Деплой

Продакшн-сборка — статические файлы в `dist/`, готовые для Cloudflare Pages
(или любого статического хостинга):

- **Build command:** `npm run build`
- **Output directory:** `dist`
