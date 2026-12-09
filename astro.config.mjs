import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://gorykavkaza.ru",
  integrations: [sitemap()],
  build: { inlineStylesheets: "auto" },
});
