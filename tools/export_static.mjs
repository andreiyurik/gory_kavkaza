import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist-static");
const port = process.env.EXPORT_PORT ?? "4477";
const base = `http://localhost:${port}`;
const excluded = new Set(["/consent/", "/thanks/"]);
const extensions = { "image/webp": "webp", "image/avif": "avif", "image/jpeg": "jpg", "image/png": "png", "image/svg+xml": "svg" };

const work = await mkdtemp(join(tmpdir(), "gory-export-"));
await mkdir(join(work, "data"));
for (const name of ["emdash.db", "emdash.db-wal", "uploads"]) {
  await cp(join(root, "data", name), join(work, "data", name), { recursive: true }).catch((error) => {
    if (error.code !== "ENOENT" || name === "emdash.db") throw error;
  });
}

const server = spawn(process.execPath, [join(root, "dist/server/entry.mjs")], {
  cwd: work,
  env: { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: "production", HOST: "localhost", PORT: port },
  stdio: ["ignore", "ignore", "inherit"],
});

const waitForServer = async () => {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error("server stopped");
    if (await fetch(`${base}/robots.txt`).then((r) => r.ok, () => false)) return;
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error("server did not start");
};

const save = async (path, body) => {
  const file = join(out, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, body);
};

const get = async (path, expected = 200) => {
  const response = await fetch(base + path, { redirect: "manual" });
  if (response.status !== expected) throw new Error(`${path}: ${response.status}`);
  return response;
};

const decode = (value) => value.replaceAll("&#38;", "&").replaceAll("&amp;", "&");
const media = new Map();
const parallel = 4;
let active = 0;
const waiting = [];

const limited = async (task) => {
  if (active >= parallel) await new Promise((next) => waiting.push(next));
  else active++;
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
};

const ready = new Map((await readdir(join(out, "media")).catch(() => [])).map((name) => [name.split(".")[0], name]));

const saveMedia = (url) => {
  if (!media.has(url)) {
    media.set(url, limited(async () => {
      const hash = createHash("sha256").update(url).digest("hex").slice(0, 16);
      if (ready.has(hash)) return `/media/${ready.get(hash)}`;
      const response = await get(url);
      const type = response.headers.get("content-type")?.split(";")[0];
      const extension = extensions[type];
      if (!extension) throw new Error(`${url}: ${type}`);
      const path = `/media/${hash}.${extension}`;
      await save(path, Buffer.from(await response.arrayBuffer()));
      return path;
    }));
  }
  return media.get(url);
};

const dynamicMedia = /(?:https:\/\/gorykavkaza\.ru)?(\/(?:_image\?|_emdash\/api\/media\/file\/)[^\s"'<>)]+)/g;

const makeStatic = async (text) => {
  const found = [...new Set([...text.matchAll(dynamicMedia)].map((match) => match[1].replace(/,$/, "")))];
  const paths = new Map();
  await Promise.all(found.map(async (url) => paths.set(url, await saveMedia(decode(url)))));
  return text.replace(dynamicMedia, (match, url) => {
    const clean = url.replace(/,$/, "");
    return match.replace(clean, paths.get(clean));
  });
};

try {
  await waitForServer();
  for (const name of await readdir(out).catch(() => [])) {
    if (name !== "media") await rm(join(out, name), { recursive: true, force: true });
  }
  await cp(join(root, "dist/client"), out, { recursive: true });
  const sitemap = await (await get("/sitemap-index.xml")).text();
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  const queue = [...new Set([...pages, "/privacy/"])];
  const seen = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i];
    const html = await (await get(path)).text();
    for (const [, href] of html.matchAll(/href="(\/[^"#?]*)/g)) {
      if (!href.endsWith("/") || seen.has(href) || excluded.has(href) || href.startsWith("/_")) continue;
      seen.add(href);
      queue.push(href);
    }
    await save(`${path}index.html`, await makeStatic(html));
  }
  await save("404.html", await makeStatic(await (await get("/no-such-page/", 404)).text()));
  const texts = ["/sitemap-index.xml", "/llms.txt", "/llms-full.txt", ...queue.filter((p) => /^\/tours\/[^/]+\/$/.test(p)).map((p) => `${p.slice(0, -1)}.md`)];
  for (const path of texts) await save(path, await makeStatic(await (await get(path)).text()));
  const used = new Set(await Promise.all(media.values()));
  for (const name of ready.values()) if (!used.has(`/media/${name}`)) await rm(join(out, "media", name));
  await save("_headers", "/*\n  X-Robots-Tag: noindex\n  X-Content-Type-Options: nosniff\n/_astro/*\n  Cache-Control: public, max-age=31536000, immutable\n/media/*\n  Cache-Control: public, max-age=31536000, immutable\n");
  console.log(`${queue.length} pages, ${media.size} media, ${texts.length} text files`);
} finally {
  server.kill();
  await rm(work, { recursive: true, force: true });
}
