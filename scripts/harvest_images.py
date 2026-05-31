#!/usr/bin/env python3
"""Download all valuable images from the old site (owner backup).

Sources:
  1) WP media API /wp-json/wp/v2/media (originals, with alt/title/dimensions)
  2) regex over every page's raw HTML for wp-content/uploads/* (page->image context,
     catches Elementor backgrounds, lazy-load, galleries)

Output: media_archive/ mirroring the uploads path + manifest.json + INDEX.md.
Small images (icons / demo avatars) are flagged, not deleted, for manual review.
"""
import io
import json
import os
import re
import time
from urllib.parse import urlparse

import requests
from PIL import Image
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

BASE = "https://gorykavkaza.ru"
ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "media_archive")
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; gorykavkaza-owner-archive/1.0)"}
IMG_RE = re.compile(r"https://gorykavkaza\.ru/wp-content/uploads/[^\s\"'\\)]+?\.(?:jpe?g|png|webp|gif)", re.I)
SIZE_SUFFIX = re.compile(r"-\d+x\d+(?=\.[a-z]+$)", re.I)

# pages to scan for context (slug, path)
PAGES = [
    ("home", "/"), ("aboutus", "/aboutus/"), ("tours", "/tours/"), ("equipment", "/equipment/"),
    ("order", "/order/"), ("contacts", "/contscts/"), ("news", "/news/"),
    ("elbrus-south-comf", "/elbrus-south-comf/"), ("elbrus-south-easy", "/elbrus-south-easy/"),
    ("elbrus-south-wild", "/elbrus-south-wild/"), ("elbrus-north", "/elbrus-north/"),
    ("elbrus-east", "/elbrus-east/"), ("kazbek-south", "/kazbek-south/"), ("elbkaz", "/elbkaz/"),
    ("ararat", "/ararat/"), ("dihtau", "/dihaty/"), ("lenin-peak", "/leninspik/"),
    ("ama-dablam", "/ama/"), ("kilimanjaro", "/kili/"), ("annapurna-trek", "/anna_trac/"),
    ("everest-bc-trek", "/eva_trac/"), ("langtang-trek", "/lag_trac/"),
    ("alp-kyrgyzstan", "/alp_kir/"), ("alp-turkey", "/alp_tr/"), ("alp-kavkaz", "/alp_kav/"),
]

# logo originals to try (strip WP "cropped-" + size suffix)
LOGO_CANDIDATES = [
    "/wp-content/uploads/2025/01/logo-1-2.png",
    "/wp-content/uploads/2025/01/logo-1.png",
    "/wp-content/uploads/2025/01/cropped-logo-1-2.png",
]


def session():
    s = requests.Session()
    r = Retry(total=5, backoff_factor=1.5, status_forcelist=[429, 500, 502, 503, 504], allowed_methods=["GET"])
    s.mount("https://", HTTPAdapter(max_retries=r, pool_maxsize=8))
    s.headers.update(HEADERS)
    return s


def original_of(url):
    return SIZE_SUFFIX.sub("", url)


def media_api(sess):
    """Return {source_url: {alt,title,width,height}} from WP media library."""
    out = {}
    page, pages = 1, 1
    while page <= pages:
        try:
            r = sess.get(f"{BASE}/wp-json/wp/v2/media", params={"per_page": 100, "page": page}, timeout=(15, 60))
            pages = int(r.headers.get("X-WP-TotalPages", pages))
            for m in r.json():
                su = m.get("source_url")
                if not su or not IMG_RE.match(su):
                    continue
                det = m.get("media_details", {}) or {}
                out[su] = {
                    "alt": (m.get("alt_text") or "").strip(),
                    "title": (m.get("title", {}).get("rendered") or "").strip(),
                    "width": det.get("width"),
                    "height": det.get("height"),
                }
        except Exception as e:
            print(f"  media api page {page}: {e}")
        page += 1
        time.sleep(0.4)
    return out


def scan_pages(sess):
    """Return {original_url: set(slugs)} mapping which page uses which image."""
    ctx = {}
    for slug, path in PAGES:
        try:
            r = sess.get(BASE + path, timeout=(15, 60))
            r.encoding = r.apparent_encoding or "utf-8"
            for u in set(IMG_RE.findall(r.text)):
                o = original_of(u)
                ctx.setdefault(o, set()).add(slug)
        except Exception as e:
            print(f"  scan {slug}: {e}")
        time.sleep(0.5)
    return ctx


def download(sess, url, dest):
    if os.path.exists(dest):
        return os.path.getsize(dest)
    r = sess.get(url, timeout=(15, 90))
    if r.status_code != 200 or not r.content:
        return None
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "wb") as f:
        f.write(r.content)
    return len(r.content)


def dims(path):
    try:
        with Image.open(path) as im:
            return im.size
    except Exception:
        return (None, None)


def main():
    os.makedirs(OUT, exist_ok=True)
    sess = session()

    print("== WP media API ==")
    api = media_api(sess)
    print(f"  library images: {len(api)}")

    print("== scan pages for context ==")
    ctx = scan_pages(sess)
    print(f"  images referenced on pages: {len(ctx)}")

    # union of all originals: from API (source_url is already original) + page scan
    all_urls = set(original_of(u) for u in api) | set(ctx)
    print(f"== downloading {len(all_urls)} unique originals ==")

    manifest = []
    total = 0
    for i, url in enumerate(sorted(all_urls), 1):
        rel = urlparse(url).path.split("/wp-content/uploads/")[-1]
        dest = os.path.join(OUT, "uploads", rel)
        try:
            size = download(sess, url, dest)
            if size is None:
                # fall back to a sized variant if original 404s (rare)
                print(f"  [miss] {url}")
                continue
        except Exception as e:
            print(f"  [err] {url}: {e}")
            continue
        w, h = dims(dest)
        meta = api.get(url, {})
        small = (w or 0) < 240 or (h or 0) < 240 or size < 10_000
        manifest.append({
            "url": url, "path": os.path.relpath(dest, ROOT),
            "width": w, "height": h, "bytes": size,
            "alt": meta.get("alt", ""), "title": meta.get("title", ""),
            "pages": sorted(ctx.get(url, [])),
            "flag": "small/icon" if small else "photo",
        })
        total += size
        if i % 25 == 0:
            print(f"  {i}/{len(all_urls)}  ({total/1e6:.1f} MB)")
        time.sleep(0.25)

    # logo originals
    print("== logo ==")
    for path in LOGO_CANDIDATES:
        dest = os.path.join(OUT, "logo", os.path.basename(path))
        try:
            size = download(sess, BASE + path, dest)
            if size:
                w, h = dims(dest)
                print(f"  [ok] {path} -> {w}x{h}, {size} B")
                manifest.append({"url": BASE + path, "path": os.path.relpath(dest, ROOT),
                                 "width": w, "height": h, "bytes": size, "alt": "logo",
                                 "title": "logo", "pages": ["*"], "flag": "logo"})
        except Exception as e:
            print(f"  [skip] {path}: {e}")
        time.sleep(0.3)

    photos = [m for m in manifest if m["flag"] == "photo"]
    small = [m for m in manifest if m["flag"] == "small/icon"]
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    # INDEX.md grouped by page usage
    lines = ["# Архив изображений старого сайта", "",
             f"Всего файлов: {len(manifest)} · крупных фото: {len(photos)} · "
             f"мелких/иконок: {len(small)} · ~{total/1e6:.1f} MB", "",
             "Полные метаданные: `manifest.json`. Мелкие (<240px) — вероятно иконки/демо-аватары.", ""]
    by_page = {}
    for m in photos:
        for p in (m["pages"] or ["(не привязано к странице)"]):
            by_page.setdefault(p, []).append(m)
    for page in sorted(by_page):
        lines.append(f"## {page} ({len(by_page[page])})")
        for m in sorted(by_page[page], key=lambda x: -(x["bytes"])):
            dim = f'{m["width"]}x{m["height"]}' if m["width"] else "?"
            alt = f' — {m["alt"]}' if m["alt"] else ""
            lines.append(f"- `{m['path']}` ({dim}, {m['bytes']//1024} KB){alt}")
        lines.append("")
    with open(os.path.join(OUT, "INDEX.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"\nDONE. files={len(manifest)} photos={len(photos)} small={len(small)} total={total/1e6:.1f}MB")


if __name__ == "__main__":
    main()
