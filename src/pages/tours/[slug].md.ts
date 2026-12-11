import { tours } from "../../lib/media";
import { tourMarkdown } from "../../lib/seo";

export const getStaticPaths = () => tours.map((tour) => ({ params: { slug: tour.slug }, props: { tour } }));

export const GET = ({ props }: { props: { tour: (typeof tours)[number] } }) =>
  new Response(tourMarkdown(props.tour), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
