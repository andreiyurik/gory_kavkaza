import { defineMiddleware } from "astro:middleware";
import { loadContent } from "./lib/content";
import { startDelivery } from "./server/notify";

const IMAGE_MAX_AGE = 2_592_000;

export const onRequest = defineMiddleware(async (context, next) => {
  const path = context.url.pathname;
  if (context.isPrerendered) return next();
  startDelivery();
  if (path === "/_image") {
    context.cache.set({ maxAge: IMAGE_MAX_AGE });
    const response = await next();
    if (response.ok) response.headers.set("cache-control", `public, max-age=${IMAGE_MAX_AGE}, immutable`);
    return response;
  }
  if (path.startsWith("/_") || path.startsWith("/api/")) return next();
  context.locals.content = await loadContent(context.cache);
  const isEditor = context.cookies.has("astro-session");
  if (!isEditor && !context.url.searchParams.has("_preview")) context.cache.set({ maxAge: 300, swr: 86400 });
  return next();
});
