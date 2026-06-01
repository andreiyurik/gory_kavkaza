export const tour = {
  name: 'tour',
  title: 'Туры',
  type: 'document',
  groups: [
    { name: 'main', title: 'Основное', default: true },
    { name: 'program', title: 'Программа и даты' },
    { name: 'price', title: 'Цены и состав' },
    { name: 'media', title: 'Фото' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    {
      name: 'name',
      title: 'Название тура',
      type: 'string',
      group: 'main',
      validation: (rule: any) => rule.required(),
    },
    {
      name: 'slug',
      title: 'Ссылка (slug)',
      type: 'slug',
      group: 'main',
      options: { source: 'name', maxLength: 96 },
      validation: (rule: any) => rule.required(),
    },
    {
      name: 'order',
      title: 'Порядок отображения (1, 2, 3...)',
      type: 'number',
      group: 'main',
    },
    {
      name: 'region',
      title: 'Регион / страна',
      type: 'string',
      group: 'main',
      description: 'Например: Россия, Грузия, Турция, Непал, Киргизия',
    },
    {
      name: 'category',
      title: 'Категория',
      type: 'string',
      group: 'main',
      options: {
        list: [
          { title: 'Эльбрус', value: 'elbrus' },
          { title: 'Казбек', value: 'kazbek' },
          { title: 'Высотные восхождения', value: 'high' },
          { title: 'Треккинг', value: 'trekking' },
          { title: 'Курсы / альпсборы', value: 'courses' },
        ],
        layout: 'radio',
      },
    },
    {
      name: 'difficulty',
      title: 'Сложность',
      type: 'string',
      group: 'main',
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
      name: 'duration',
      title: 'Продолжительность (пример: 8–10 дней)',
      type: 'string',
      group: 'main',
    },
    {
      name: 'altitude',
      title: 'Высота вершины, м',
      type: 'number',
      group: 'main',
    },
    {
      name: 'summary',
      title: 'Краткое описание (для карточки)',
      type: 'text',
      rows: 3,
      group: 'main',
    },
    {
      name: 'highlights',
      title: 'Ключевые особенности (до 3 штук)',
      type: 'array',
      of: [{ type: 'string' }],
      group: 'main',
      validation: (rule: any) => rule.max(3),
    },

    {
      name: 'program',
      title: 'Программа по дням',
      type: 'array',
      group: 'program',
      of: [
        {
          type: 'object',
          fields: [
            { name: 'day', title: 'День', type: 'string' },
            { name: 'text', title: 'Описание', type: 'text', rows: 3 },
          ],
          preview: { select: { title: 'day', subtitle: 'text' } },
        },
      ],
    },
    {
      name: 'schedule2026',
      title: 'Даты на 2026',
      type: 'array',
      group: 'program',
      of: [{ type: 'string' }],
      description: 'Каждая строка — один заезд, например 13.05-20.05',
    },

    {
      name: 'priceEarly',
      title: 'Цена при раннем бронировании',
      type: 'number',
      group: 'price',
    },
    {
      name: 'priceFull',
      title: 'Полная цена',
      type: 'number',
      group: 'price',
    },
    {
      name: 'currency',
      title: 'Валюта',
      type: 'string',
      group: 'price',
      options: {
        list: [
          { title: '₽', value: '₽' },
          { title: '$', value: '$' },
          { title: '€', value: '€' },
        ],
        layout: 'radio',
      },
      initialValue: '₽',
    },
    {
      name: 'includes',
      title: 'Входит в стоимость',
      type: 'array',
      group: 'price',
      of: [{ type: 'string' }],
    },
    {
      name: 'excludes',
      title: 'Не входит в стоимость',
      type: 'array',
      group: 'price',
      of: [{ type: 'string' }],
    },

    {
      name: 'image',
      title: 'Главное фото',
      type: 'image',
      group: 'media',
      options: { hotspot: true },
    },
    {
      name: 'gallery',
      title: 'Галерея',
      type: 'array',
      group: 'media',
      of: [{ type: 'image', options: { hotspot: true } }],
    },

    {
      name: 'seoTitle',
      title: 'SEO-заголовок',
      type: 'string',
      group: 'seo',
    },
    {
      name: 'seoDescription',
      title: 'SEO-описание',
      type: 'text',
      rows: 2,
      group: 'seo',
    },

    {
      name: 'needsReview',
      title: '⚠️ Требует проверки (авто-импорт)',
      type: 'boolean',
      group: 'main',
      description:
        'Ставится при импорте из старого сайта. Снимите после сверки цен/дат/сложности/высоты.',
      initialValue: false,
    },
  ],
  preview: {
    select: { title: 'name', subtitle: 'duration', media: 'image' },
  },
};
