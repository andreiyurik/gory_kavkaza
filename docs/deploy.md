# Запуск на российском сервере

Сайт, база контента, фото и заявки живут на одном сервере в папке `data/`: `emdash.db`, `uploads/`, `leads.db`.

## Что нужно
- VPS в России: 2 ядра, 4 ГБ памяти, Docker с Compose.
- Ящик у российского почтового сервиса с доступом по SMTP.
- Telegram-бот: создать у @BotFather, добавить в рабочий чат, узнать `chat_id`.
- Счётчик Яндекс Метрики.

## Первый запуск
1. Скопировать проект на сервер, `cp .env.example .env`.
2. На своём компьютере в папке проекта создать ключ: `npx emdash secrets generate`, вписать в `EMDASH_ENCRYPTION_KEY`. Заполнить остальное.
3. Направить домен на сервер. Сертификат Caddy получит сам, как только домен начнёт указывать на сервер.
4. `docker compose up -d --build`.
5. Открыть `https://gorykavkaza.ru/_emdash/admin/` и сразу создать администратора.
6. В админке выпустить API-токен и загрузить туры: `EMDASH_URL=https://gorykavkaza.ru EMDASH_TOKEN=... npm run content`.
7. Отправить тестовую заявку, проверить почту и Telegram.

Пока домен указывает на старый сайт, новый можно проверить только локально: ключ входа привязан к домену.

## Настройки `.env`

| Переменная | Зачем |
|---|---|
| `LEADS_EMAIL_TO`, `EMAIL_SMTP_*` | Письма о заявках. Порт 465: TLS, 587: STARTTLS |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Сообщения о заявках |
| `TELEGRAM_API_BASE` | Свой адрес Bot API, если `api.telegram.org` с сервера недоступен |
| `METRIKA_ID` | Номер счётчика. Без него плашки и Метрики на сайте нет |

Цели Метрики: `lead_sent`, `lead_failed`, `phone_click`, `messenger_click`, `email_click`.

## Заявки
Каждая заявка сначала пишется в базу, потом уходит в почту и Telegram. Если канал недоступен, отправка повторяется каждые две минуты в течение семи дней.

Выгрузка всех заявок в таблицу: `docker compose exec -T site npm run --silent leads > leads.csv`.

## Копии
Останавливать сайт на время копирования, чтобы база сохранилась целиком:

```sh
docker compose stop site
docker compose cp site:/app/data ./backup-$(date +%F)
docker compose start site
```

В копии есть персональные данные: хранить её нужно в России и с ограниченным доступом.
