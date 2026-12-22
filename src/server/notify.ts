import nodemailer from "nodemailer";
import { channels, markDelivered, undelivered, type Delivery, type Lead } from "./leads";

const RETRY_INTERVAL_MS = 120_000;
const TIMEOUT_MS = 15_000;
const env = process.env;

const describe = (lead: Lead) =>
  [
    `Заявка №${lead.id}`,
    `Имя: ${lead.name}`,
    `Телефон: ${lead.phone}`,
    `Как связаться: ${channels[lead.channel]}`,
    `Тур: ${lead.tour || "пока не выбран"}`,
    lead.date && `Дата: ${lead.date}`,
    lead.note && `Комментарий: ${lead.note}`,
    `Страница: ${lead.page}`,
    lead.source && `Источник: ${lead.source}`,
  ]
    .filter(Boolean)
    .join("\n");

async function sendTelegram(lead: Lead) {
  const base = env.TELEGRAM_API_BASE || "https://api.telegram.org";
  const response = await fetch(`${base}/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: describe(lead) }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
}

async function sendEmail(lead: Lead) {
  const port = Number(env.EMAIL_SMTP_PORT || 465);
  const secure = env.EMAIL_SMTP_SECURE ? env.EMAIL_SMTP_SECURE === "tls" : port === 465;
  const transport = nodemailer.createTransport({
    host: env.EMAIL_SMTP_HOST,
    port,
    secure,
    requireTLS: !secure,
    auth: { user: env.EMAIL_SMTP_USER, pass: env.EMAIL_SMTP_PASS },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
  await transport.sendMail({
    from: env.EMAIL_SMTP_FROM || env.EMAIL_SMTP_USER,
    to: env.LEADS_EMAIL_TO,
    subject: `Заявка №${lead.id}: ${lead.tour || "тур не выбран"}`,
    text: describe(lead),
  });
}

const deliveries: { name: Delivery; enabled: boolean; send: (lead: Lead) => Promise<void> }[] = [
  { name: "telegram", enabled: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID), send: sendTelegram },
  { name: "email", enabled: Boolean(env.EMAIL_SMTP_HOST && env.LEADS_EMAIL_TO), send: sendEmail },
];

const running = new Set<Delivery>();

async function deliver({ name, enabled, send }: (typeof deliveries)[number]) {
  if (!enabled || running.has(name)) return;
  running.add(name);
  try {
    for (let batch = undelivered(name); batch.length; batch = undelivered(name)) {
      for (const lead of batch) {
        await send(lead);
        markDelivered(lead.id, name);
      }
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message.replaceAll(env.TELEGRAM_BOT_TOKEN || "\0", "***") : "unknown";
    console.error(`[leads] ${name}: ${reason}`);
  } finally {
    running.delete(name);
  }
}

export const deliverPending = () => Promise.all(deliveries.map(deliver));

let started = false;

export function startDelivery() {
  if (started) return;
  started = true;
  if (!deliveries.some((d) => d.enabled)) console.warn("[leads] уведомления не настроены, заявки только сохраняются в базе");
  void deliverPending();
  setInterval(() => void deliverPending(), RETRY_INTERVAL_MS).unref();
}
