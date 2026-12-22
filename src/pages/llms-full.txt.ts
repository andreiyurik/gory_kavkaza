import type { APIRoute } from "astro";
import { llmsFullTxt } from "../lib/seo";

export const GET: APIRoute = ({ locals }) => new Response(llmsFullTxt(locals.content), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
