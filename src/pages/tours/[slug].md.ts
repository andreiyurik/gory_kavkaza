import type { APIRoute, GetStaticPaths } from "astro";
import { content, type Tour } from "../../lib/content";
import { tourMarkdown } from "../../lib/seo";

export const getStaticPaths = (() => content.tours.map((tour) => ({ params: { slug: tour.slug }, props: { tour } }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ tour: Tour }> = ({ props }) =>
  new Response(tourMarkdown(props.tour), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
