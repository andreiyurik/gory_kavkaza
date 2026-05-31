export const about = {
  name: 'about',
  title: 'О нас',
  type: 'document',
  fields: [
    {
      name: 'title',
      title: 'Заголовок',
      type: 'string',
    },
    {
      name: 'description',
      title: 'Текст о компании',
      type: 'text',
      rows: 6,
    },
    {
      name: 'image',
      title: 'Фото',
      type: 'image',
      options: { hotspot: true },
    },
    {
      name: 'stats',
      title: 'Статистика',
      type: 'array',
      of: [
        {
          type: 'object',
          fields: [
            { name: 'value', title: 'Значение (пример: 500+)', type: 'string' },
            { name: 'label', title: 'Подпись (пример: успешных туров)', type: 'string' },
          ],
        },
      ],
    },
  ],
};
