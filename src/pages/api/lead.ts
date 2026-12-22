import type { APIRoute } from "astro";
import site from "../../data/site.json";
import { channels, saveLead, type Channel } from "../../server/leads";
import { deliverPending } from "../../server/notify";
import { isRateLimited } from "../../server/rate-limit";

export const prerender = false;

const messages = {
  invalid: "Проверьте имя и телефон: в номере должно быть от 9 до 15 цифр.",
  consent: "Нужно согласие на обработку персональных данных.",
  limited: "Слишком много заявок подряд. Подождите десять минут или позвоните нам.",
  failed: "Не получилось сохранить заявку. Позвоните нам, пожалуйста.",
};

export const POST: APIRoute = async ({ request, clientAddress, redirect }) => {
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const fail = (status: number, message: string) =>
    wantsJson
      ? Response.json({ ok: false, message }, { status })
      : new Response(`${message}\n${site.contacts.phones[0].display}`, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
  const accept = () => (wantsJson ? Response.json({ ok: true }) : redirect("/thanks/", 303));

  if (request.headers.get("sec-fetch-site") === "cross-site") return fail(403, messages.failed);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, messages.invalid);
  }
  const field = (name: string, max: number) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  };

  if (field("website", 200)) return accept();
  const name = field("name", 100).replace(/\s+/g, " ");
  const phone = field("phone", 40);
  const digits = phone.replace(/\D/g, "").length;
  if (!name || digits < 9 || digits > 15) return fail(422, messages.invalid);
  if (field("consent", 10) !== "on") return fail(422, messages.consent);
  if (isRateLimited(clientAddress)) return fail(429, messages.limited);

  const channel = field("channel", 20);
  try {
    saveLead({
      name,
      phone,
      channel: Object.hasOwn(channels, channel) ? (channel as Channel) : "call",
      tour: field("tour", 150),
      date: field("date", 40),
      note: field("note", 2000),
      page: field("page", 200),
      source: field("source", 500),
      consentVersion: site.consent.version,
    });
  } catch (error) {
    console.error("[leads] save:", error instanceof Error ? error.message : "unknown");
    return fail(500, messages.failed);
  }
  void deliverPending();
  return accept();
};
