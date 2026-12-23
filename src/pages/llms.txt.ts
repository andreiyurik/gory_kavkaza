import type { APIRoute } from "astro";
import { content } from "../lib/content";
import { llmsTxt } from "../lib/seo";

export const GET: APIRoute = () => new Response(llmsTxt(content), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
