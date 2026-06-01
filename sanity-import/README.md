# Импорт туров в Sanity — инструкция для владельца

Здесь лежит `tours.ndjson` — **18 туров** старого сайта gorykavkaza.ru, разобранные в
структуру (программа по дням, даты 2026, «входит / не входит», цены, регион, категория).
Дальше их редактирует владелец прямо в Sanity Studio.

> ⚠️ Все туры помечены полем **«Требует проверки»** (`needsReview`). Цены, даты, сложность и
> высоту нужно сверить глазами и снять галочку. Ошибка в цене дороже любого бага.

---

## Что уже готово в репозитории
- `sanity-import/tours.ndjson` — данные для импорта.
- `src/sanity/schemas/` — схемы (тур уже расширен: программа, даты, цены, состав, SEO).
- `sanity.config.ts` / `sanity.cli.ts` — конфиг Studio (Project ID берётся из окружения).
- Парсер, которым это собрано: `scripts/parse-tours.mjs` (можно перезапустить).

## Шаги (≈10 минут)

**1. Поставить инструменты Sanity** (один раз):
```bash
npm i -D sanity @sanity/vision @sanity/structure
npx sanity login          # вход через Google/GitHub
```

**2. Создать проект** на https://www.sanity.io/manage → New project →
скопировать **Project ID**. Dataset назвать `production`.

**3. Прописать Project ID** в `.env` (создать из `.env.example`):
```
PUBLIC_SANITY_PROJECT_ID=ваш_id
PUBLIC_SANITY_DATASET=production
SANITY_STUDIO_PROJECT_ID=ваш_id
```

**4. Импортировать туры**:
```bash
npx sanity dataset import sanity-import/tours.ndjson production
```
(перезалить заново — добавить `--replace`).

**5. Открыть студию и редактировать**:
```bash
npx sanity dev      # → http://localhost:3333
```
Раздел **«Туры»**: проверить цены/даты/сложность/высоту, загрузить фото, снять «Требует проверки».
Когда будете готовы — `npx sanity deploy` опубликует студию на `https://<имя>.sanity.studio`.

---

## Что проверить в первую очередь (авто-парсинг цен мог зацепить артефакты)
| Тур | На что смотреть |
|---|---|
| `everest-base-camp` | вторая цена `300` — артефакт (депозит/высота), поправить |
| `kilimanjaro` | вторая цена `250` — артефакт |
| `alpinism-bezengi` | `49000 ₽ / 900 $` — смешанная валюта, разнести |
| `lenin-peak` | было 3 тарифа (2100/2500/3100 $) — занесена первая пара |
| `alpinism-kyrgyzstan`, `alpinism-turkey`, `alpinism-bezengi` | программа по дням в исходнике отсутствовала — заполнить вручную |
| `ararat-new.md` | **не импортирован** (дубль Арарата) — сверить с `ararat` в `docs/tours/` |
| все | `difficulty` и `altitude` оставлены пустыми — проставить; `region`/`category` проставлены авто — проверить |

## Поля, заполненные автоматически
`name`, `slug`, `summary`, `program[]`, `schedule2026[]`, `includes[]`, `excludes[]`,
`priceEarly`, `priceFull`, `currency`, `region`, `category`, `duration`.

## Источник истины
Эталон текста — `docs/_content.json` и `docs/tours/*.md`. Любой спор о формулировках —
в пользу исходника. Папку `docs/` не удалять.
