export const settings = {
  name: 'settings',
  title: 'Настройки сайта',
  type: 'document',
  fields: [
    {
      name: 'siteName',
      title: 'Название сайта',
      type: 'string',
    },
    {
      name: 'phone',
      title: 'Телефон',
      type: 'string',
    },
    {
      name: 'email',
      title: 'Email',
      type: 'string',
    },
    {
      name: 'whatsapp',
      title: 'WhatsApp (без +, пример: 79001234567)',
      type: 'string',
    },
    {
      name: 'telegram',
      title: 'Telegram username (без @)',
      type: 'string',
    },
  ],
};
