import type { APIRoute } from "astro";
import { tourMarkdown } from "../../lib/seo";

export const GET: APIRoute = ({ params, locals }) => {
  const tour = locals.content.tours.find((t) => t.slug === params.slug);
  if (!tour) return new Response("Not found", { status: 404 });
  return new Response(tourMarkdown(tour), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
};
