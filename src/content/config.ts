import { defineCollection, z } from 'astro:content';

const tours = defineCollection({
  type: 'content',
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      region: z.string(),
      category: z.enum(['elbrus', 'kazbek', 'trekking', 'courses', 'high']),
      difficulty: z.enum(['Лёгкий', 'Средний', 'Сложный']),
      duration: z.string(),
      altitude: z.number().optional(),
      priceEarly: z.number(),
      priceFull: z.number().optional(),
      currency: z.string().default('₽'),
      summary: z.string(),
      heroImage: image(),
      program: z.array(z.object({ day: z.string(), text: z.string() })),
      schedule2026: z.array(z.string()).default([]),
      includes: z.array(z.string()).default([]),
      excludes: z.array(z.string()).default([]),
      order: z.number().default(0),
      seoTitle: z.string().optional(),
      seoDescription: z.string().optional(),
    }),
});

export const collections = { tours };
