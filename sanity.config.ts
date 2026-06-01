import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { visionTool } from '@sanity/vision';
import { schemaTypes } from './src/sanity/schemas';

// Studio читает Project ID из окружения — задайте SANITY_STUDIO_PROJECT_ID (или
// PUBLIC_SANITY_PROJECT_ID) после создания проекта на sanity.io. См. sanity-import/README.md.
const projectId =
  process.env.SANITY_STUDIO_PROJECT_ID || process.env.PUBLIC_SANITY_PROJECT_ID || '';
const dataset = process.env.SANITY_STUDIO_DATASET || process.env.PUBLIC_SANITY_DATASET || 'production';

export default defineConfig({
  name: 'gory-kavkaza',
  title: 'Горы Кавказа',
  projectId,
  dataset,
  plugins: [structureTool(), visionTool()],
  schema: { types: schemaTypes },
});
