import type { APIRoute } from "astro";
import { content } from "../lib/content";
import { abs } from "../lib/seo";

export const GET: APIRoute = () => {
  const paths = ["/", "/about/", "/contacts/", "/equipment/", "/gallery/", "/tours/", "/training/", ...content.tours.map((t) => `/tours/${t.slug}/`)];
  const urls = paths.map((path) => `<url><loc>${abs(path)}</loc></url>`).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
