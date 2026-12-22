import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync("./data/leads.db", { readOnly: true });
const statement = db.prepare("SELECT * FROM leads ORDER BY id DESC");
const columns = statement.columns().map((column) => column.name);
const cell = (value) => {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};
const rows = statement.all().map((row) => columns.map((name) => cell(row[name])).join(";"));
process.stdout.write(`\uFEFF${[columns.join(";"), ...rows].join("\n")}\n`);
