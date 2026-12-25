import { contacts } from "./contacts";

const months = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

export const channels = {
  telegram: (text: string) => `${contacts.telegram.url}?text=${encodeURIComponent(text)}`,
  whatsapp: (text: string) => `https://wa.me/${contacts.whatsapp[0].number}?text=${encodeURIComponent(text)}`,
};

export const readableRange = (range: string) => {
  const [start, end] = range.split("-").map((part) => {
    const [day, month] = part.split(".").map(Number);
    return { day, month: months[month - 1] };
  });
  return start.month === end.month ? `${start.day}–${end.day} ${end.month}` : `${start.day} ${start.month} – ${end.day} ${end.month}`;
};

export const dateMessage = (title: string, dates: string) => `Здравствуйте! Интересует тур «${title}», ${dates}. Есть места?`;
