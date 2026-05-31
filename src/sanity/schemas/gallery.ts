export const galleryImage = {
  name: 'galleryImage',
  title: 'Галерея фото',
  type: 'document',
  fields: [
    {
      name: 'image',
      title: 'Фото',
      type: 'image',
      options: { hotspot: true },
      validation: (rule: any) => rule.required(),
    },
    {
      name: 'alt',
      title: 'Описание фото (для SEO)',
      type: 'string',
    },
    {
      name: 'order',
      title: 'Порядок (1, 2, 3...)',
      type: 'number',
    },
  ],
  preview: {
    select: { title: 'alt', media: 'image' },
  },
};
