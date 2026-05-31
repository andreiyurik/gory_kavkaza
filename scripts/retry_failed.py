#!/usr/bin/env python3
"""Re-fetch pages that timed out, with a retrying session + backoff. Reuses scraper helpers."""
import json
import os
import sys
import time

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

sys.path.insert(0, os.path.dirname(__file__))
from scrape_old_site import (  # noqa: E402
    BASE, OUT, HEADERS, TODAY, make_md, clean_markdown, BLOG,
)
from bs4 import BeautifulSoup  # noqa: E402
import re  # noqa: E402

# items still missing or suspicious (slug, path, category, hint)
RETRY = [
    ("equipment", "/equipment/", "pages", "Снаряжение"),
    ("elbkaz", "/elbkaz/", "tours", "Эльбрус + Казбек"),
    ("ama-dablam", "/ama/", "tours", "Ама-Даблам"),
]
# also re-pull blog to print real content length
RETRY += [(s, p, "blog", h) for (s, p, h) in BLOG]


def session():
    s = requests.Session()
    retry = Retry(total=5, backoff_factor=2, status_forcelist=[429, 500, 502, 503, 504],
                  allowed_methods=["GET"])
    s.mount("https://", HTTPAdapter(max_retries=retry))
    s.headers.update(HEADERS)
    return s


def extract(sess, url, converter):
    r = sess.get(url, timeout=(15, 50))
    r.raise_for_status()
    r.encoding = r.apparent_encoding or "utf-8"
    soup = BeautifulSoup(r.text, "lxml")
    raw_title = soup.title.string.strip() if soup.title and soup.title.string else ""
    title = re.sub(r"\s*[—\-|]\s*Горы Кавказа\s*$", "", raw_title).strip()
    desc_el = soup.find("meta", attrs={"name": "description"})
    description = desc_el["content"].strip() if desc_el and desc_el.get("content") else ""
    content = soup.select_one(".entry-content") or soup.find("article") or soup.find("main")
    if content is None:
        return None
    for t in content.select("script, style, noscript, svg, form, .elementor-button-wrapper, .skip-link"):
        t.decompose()
    md = clean_markdown(converter.handle(str(content)))
    return {"url": url, "title": title or raw_title, "description": description, "markdown": md}


def main():
    conv = make_md()
    sess = session()
    for slug, path, cat, hint in RETRY:
        url = BASE + path
        try:
            data = extract(sess, url, conv)
            md = data["markdown"] if data else ""
            print(f"[{cat}] {slug}: {len(md)} chars — {data['title'] if data else '??'}")
            if cat == "blog":
                print("    preview:", repr(md[:200]))
            if not data or len(md) < 40:
                print("    -> too short, not overwriting")
                continue
            folder = os.path.join(OUT, cat)
            os.makedirs(folder, exist_ok=True)
            title = data["title"] or hint
            fm = ["---", f"title: {json.dumps(title, ensure_ascii=False)}", f"slug: {slug}",
                  f"source: {url}", f"category: {cat}"]
            if data["description"]:
                fm.append(f"description: {json.dumps(data['description'], ensure_ascii=False)}")
            fm += [f"scraped: {TODAY}", "---", "", f"# {title}", "", md, ""]
            with open(os.path.join(folder, f"{slug}.md"), "w", encoding="utf-8") as f:
                f.write("\n".join(fm))
            print("    -> saved")
        except Exception as e:
            print(f"[{cat}] {slug}: ERROR {e}")
        time.sleep(1.5)


if __name__ == "__main__":
    main()
