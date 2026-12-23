import file from "../../content/contacts.json";

const digits = (value: string) => value.replace(/\D/g, "");

export const contacts = {
  email: file.email,
  phones: file.phones.map((p) => ({ label: p.label, display: p.number, href: `+${digits(p.number)}` })),
  whatsapp: file.whatsapp.map((number) => ({ display: number, number: digits(number) })),
  viber: `viber://chat?number=%2B${digits(file.viber)}`,
  telegram: { handle: file.telegram, url: `https://t.me/${file.telegram}` },
  instagram: { handle: file.instagram, url: `https://www.instagram.com/${file.instagram}/` },
  vk: { handle: file.vk, url: `https://vk.com/${file.vk}` },
  offices: file.offices,
};
