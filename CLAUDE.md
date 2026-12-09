# Горы Кавказа

Сайт горного туризма gorykavkaza.ru: Astro 4 + GSAP (ScrollTrigger) + Lenis. Статика, без CMS.

## Структура
- `src/data/tours.json`: туры (генерируется `tools/build_data.py` из данных WordPress API старого сайта)
- `src/data/site.json`: контакты, гиды, отзывы, FAQ, снаряжение (правится вручную)
- `src/data/media.json` + `public/img/`: фото в WebP трёх размеров (`tools/build_media.mjs`)
- `src/scripts/motion.ts`: все анимации; `src/styles/global.css`: вся стилизация
- Страницы: `/`, `/tours/`, `/tours/[slug]/`, `/equipment/`

## Правила
- Без комментариев в коде, без `!important`.
- Анимации только через GSAP; при `prefers-reduced-motion` всё статично.
- Отзывы только реальные (из `site.json`), шаблонные отзывы старого сайта не переносить.

## Команды
`npm run dev`, `npm run build`, `npm run preview`
