import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [apiDir, mediaDir] = process.argv.slice(2);
const outDir = path.resolve("public/img");
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync("src/data", { recursive: true });

const items = fs
  .readdirSync(apiDir)
  .filter((f) => f.startsWith("media_"))
  .flatMap((f) => {
    const data = JSON.parse(fs.readFileSync(path.join(apiDir, f), "utf8"));
    return Array.isArray(data) ? data : [];
  });

const resolveFile = (url) => {
  const base = path.basename(new URL(url).pathname);
  const candidates = [base, decodeURIComponent(base), encodeURIComponent(decodeURIComponent(base))];
  return candidates.map((c) => path.join(mediaDir, c)).find((p) => fs.existsSync(p));
};

const manifest = {};
const seen = new Set();
const skipName = /logo|Logo|petzl|sportiva|Pricing_Candidate|^gor/;
const skipped = [];
for (const item of items) {
  const file = resolveFile(item.source_url);
  const ext = path.extname(item.source_url).toLowerCase();
  if (!file || ![".jpg", ".jpeg", ".png", ".webp"].includes(ext)) continue;
  const name = decodeURIComponent(path.basename(item.source_url));
  if (seen.has(name)) continue;
  seen.add(name);
  const meta = await sharp(file).metadata();
  if (!meta.width || meta.width < 300 || skipName.test(path.basename(decodeURIComponent(item.source_url)))) {
    skipped.push(path.basename(file));
    continue;
  }
  const full = Math.min(meta.width, 2000);
  const widths = [...new Set([640, 1280, 2000].filter((w) => w < full).concat(full))];
  let height = 0;
  for (const width of widths) {
    const info = await sharp(file).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 76 }).toFile(path.join(outDir, `${item.id}-${width}.webp`));
    if (width === full) height = info.height;
  }
  manifest[item.id] = { w: full, h: height, widths, name: decodeURIComponent(path.basename(item.source_url)), post: item.post || 0 };
}
fs.writeFileSync("src/data/media.json", JSON.stringify(manifest, null, 1));
console.log(Object.keys(manifest).length, "converted;", skipped.length, "skipped");
