import site from "../data/site.json";

const c = site.contacts;

export interface Social {
  key: "telegram" | "whatsapp" | "instagram" | "vk";
  label: string;
  handle: string;
  url: string;
}

export const socials: Social[] = [
  { key: "telegram", label: "Telegram", handle: `@${c.telegram.handle}`, url: c.telegram.url },
  { key: "whatsapp", label: "WhatsApp", handle: c.whatsapp[0].display, url: `https://wa.me/${c.whatsapp[0].number}` },
  { key: "instagram", label: "Instagram", handle: `@${c.instagram.handle}`, url: c.instagram.url },
  { key: "vk", label: "ВКонтакте", handle: c.vk.handle, url: c.vk.url },
];
