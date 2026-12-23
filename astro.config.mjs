import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://gorykavkaza.ru",
  output: "static",
  cacheDir: "./.cache/astro",
  compressHTML: true,
  build: { inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
});
