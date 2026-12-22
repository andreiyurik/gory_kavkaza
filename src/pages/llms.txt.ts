import type { APIRoute } from "astro";
import { llmsTxt } from "../lib/seo";

export const GET: APIRoute = ({ locals }) => new Response(llmsTxt(locals.content), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
