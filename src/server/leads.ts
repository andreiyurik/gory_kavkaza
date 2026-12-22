import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

export const channels = { call: "Звонок", telegram: "Telegram", whatsapp: "WhatsApp" } as const;
export type Channel = keyof typeof channels;

export type NewLead = {
  name: string;
  phone: string;
  channel: Channel;
  tour: string;
  date: string;
  note: string;
  page: string;
  source: string;
  consentVersion: string;
};

export type Lead = NewLead & { id: number; createdAt: string };
export type Delivery = "telegram" | "email";

const sentColumn = { telegram: "telegram_sent_at", email: "email_sent_at" } as const;
const RETRY_WINDOW_DAYS = 7;

let connection: DatabaseSync | undefined;

function database() {
  if (connection) return connection;
  mkdirSync("./data", { recursive: true, mode: 0o700 });
  const db = new DatabaseSync("./data/leads.db");
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      channel TEXT NOT NULL,
      tour TEXT NOT NULL,
      date TEXT NOT NULL,
      note TEXT NOT NULL,
      page TEXT NOT NULL,
      source TEXT NOT NULL,
      consent_version TEXT NOT NULL,
      telegram_sent_at TEXT,
      email_sent_at TEXT
    );
  `);
  connection = db;
  return db;
}

export function saveLead(lead: NewLead) {
  const result = database()
    .prepare(
      `INSERT INTO leads (created_at, name, phone, channel, tour, date, note, page, source, consent_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      new Date().toISOString(),
      lead.name,
      lead.phone,
      lead.channel,
      lead.tour,
      lead.date,
      lead.note,
      lead.page,
      lead.source,
      lead.consentVersion,
    );
  return Number(result.lastInsertRowid);
}

export function undelivered(delivery: Delivery) {
  const since = new Date(Date.now() - RETRY_WINDOW_DAYS * 86_400_000).toISOString();
  return database()
    .prepare(
      `SELECT id, created_at AS createdAt, name, phone, channel, tour, date, note, page, source, consent_version AS consentVersion
       FROM leads WHERE ${sentColumn[delivery]} IS NULL AND created_at > ? ORDER BY id LIMIT 50`,
    )
    .all(since) as unknown as Lead[];
}

export function markDelivered(id: number, delivery: Delivery) {
  database().prepare(`UPDATE leads SET ${sentColumn[delivery]} = ? WHERE id = ?`).run(new Date().toISOString(), id);
}
