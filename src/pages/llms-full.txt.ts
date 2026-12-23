import type { APIRoute } from "astro";
import { content } from "../lib/content";
import { llmsFullTxt } from "../lib/seo";

export const GET: APIRoute = () => new Response(llmsFullTxt(content), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
