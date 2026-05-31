export const tour = {
  name: 'tour',
  title: 'Туры',
  type: 'document',
  fields: [
    {
      name: 'name',
      title: 'Название тура',
      type: 'string',
      validation: (rule: any) => rule.required(),
    },
    {
      name: 'order',
      title: 'Порядок отображения (1, 2, 3...)',
      type: 'number',
    },
    {
      name: 'description',
      title: 'Описание',
      type: 'text',
      rows: 4,
    },
    {
      name: 'image',
      title: 'Фото тура',
      type: 'image',
      options: { hotspot: true },
    },
    {
      name: 'price',
      title: 'Цена от (₽)',
      type: 'number',
    },
    {
      name: 'duration',
      title: 'Продолжительность (пример: 5 дней)',
      type: 'string',
    },
    {
      name: 'difficulty',
      title: 'Сложность',
      type: 'string',
      options: {
        list: [
          { title: 'Лёгкий', value: 'Лёгкий' },
          { title: 'Средний', value: 'Средний' },
          { title: 'Сложный', value: 'Сложный' },
        ],
        layout: 'radio',
      },
    },
    {
      name: 'highlights',
      title: 'Ключевые особенности (до 3 штук)',
      type: 'array',
      of: [{ type: 'string' }],
      validation: (rule: any) => rule.max(3),
    },
  ],
  preview: {
    select: { title: 'name', subtitle: 'duration', media: 'image' },
  },
};
