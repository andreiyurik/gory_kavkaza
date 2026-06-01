import { defineCliConfig } from 'sanity/cli';

// Используется командами `npx sanity ...` (dev, dataset import). Project ID — из окружения.
export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_STUDIO_PROJECT_ID || process.env.PUBLIC_SANITY_PROJECT_ID,
    dataset: process.env.SANITY_STUDIO_DATASET || process.env.PUBLIC_SANITY_DATASET || 'production',
  },
});
