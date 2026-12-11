import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://gorykavkaza.ru",
  integrations: [sitemap({ filter: (page) => !page.includes("/404") && !page.includes("/privacy") })],
  build: { inlineStylesheets: "auto" },
});
