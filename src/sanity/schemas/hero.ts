export const hero = {
  name: 'hero',
  title: 'Главная секция',
  type: 'document',
  fields: [
    {
      name: 'title',
      title: 'Заголовок сайта',
      type: 'string',
      validation: (rule: any) => rule.required(),
    },
    {
      name: 'subtitle',
      title: 'Подзаголовок',
      type: 'text',
      rows: 3,
    },
    {
      name: 'image',
      title: 'Фоновое фото',
      type: 'image',
      options: { hotspot: true },
    },
    {
      name: 'whatsapp',
      title: 'Номер WhatsApp (без +, пример: 79001234567)',
      type: 'string',
    },
    {
      name: 'telegram',
      title: 'Telegram username (без @, пример: gorykavkaza)',
      type: 'string',
    },
  ],
};
