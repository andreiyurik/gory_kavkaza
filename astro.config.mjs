import { mkdirSync } from "node:fs";
import node from "@astrojs/node";
import react from "@astrojs/react";
import { defineConfig, memoryCache } from "astro/config";
import emdash, { local } from "emdash/astro";
import { sqlite } from "emdash/db";

mkdirSync("data", { recursive: true });

export default defineConfig({
  site: "https://gorykavkaza.ru",
  output: "server",
  image: { layout: "constrained" },
  adapter: node({ mode: "standalone" }),
  security: { allowedDomains: [{ hostname: "gorykavkaza.ru", protocol: "https" }] },
  integrations: [
    react(),
    emdash({
      database: sqlite({ url: "file:./data/emdash.db" }),
      storage: local({ directory: "./data/uploads", baseUrl: "/_emdash/api/media/file" }),
    }),
  ],
  cache: { provider: memoryCache() },
  compressHTML: true,
  build: { inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
});
