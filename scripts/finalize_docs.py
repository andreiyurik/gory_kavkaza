#!/usr/bin/env python3
"""Rebuild docs/README.md + docs/_content.json from the scraped .md files on disk.
Bonus: pull the real Elementor counter numbers from the About page."""
import glob
import json
import os
import re

import requests
from bs4 import BeautifulSoup

OUT = os.path.join(os.path.dirname(__file__), "..", "docs")
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; gorykavkaza-owner-archive/1.0)"}

CAT_LABEL = {"pages": "Страницы", "tours": "Туры", "blog": "Блог (заглушки)"}
CAT_ORDER = ["pages", "tours", "blog"]


def parse_md(path):
    txt = open(path, encoding="utf-8").read()
    fm = {}
    body = txt
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", txt, re.S)
    if m:
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                v = v.strip()
                if v.startswith('"') and v.endswith('"'):
                    try:
                        v = json.loads(v)
                    except Exception:
                        v = v.strip('"')
                fm[k.strip()] = v
        body = m.group(2).strip()
    return fm, body


def about_stats():
    """Elementor counter widgets: real numbers live in data-to-value, labels follow."""
    try:
        r = requests.get("https://gorykavkaza.ru/aboutus/", headers=HEADERS, timeout=(15, 50))
        r.encoding = r.apparent_encoding or "utf-8"
        s = BeautifulSoup(r.text, "lxml")
        stats = []
        for c in s.select(".elementor-counter"):
            num = c.select_one(".elementor-counter-number")
            title = c.select_one(".elementor-counter-title")
            if num is not None:
                val = num.get("data-to-value") or num.get_text(strip=True)
                lbl = title.get_text(" ", strip=True) if title else ""
                stats.append({"value": val, "label": lbl})
        return stats
    except Exception as e:
        return [{"error": str(e)}]


def main():
    items = []
    for path in sorted(glob.glob(os.path.join(OUT, "*", "*.md"))):
        cat = os.path.basename(os.path.dirname(path))
        fm, body = parse_md(path)
        items.append({
            "category": cat,
            "slug": fm.get("slug", os.path.splitext(os.path.basename(path))[0]),
            "title": fm.get("title", ""),
            "source": fm.get("source", ""),
            "description": fm.get("description", ""),
            "chars": len(body),
            "markdown": body,
        })

    stats = about_stats()
    payload = {"about_stats": stats, "items": items}
    with open(os.path.join(OUT, "_content.json"), "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    lines = ["# Архив текстов старого сайта gorykavkaza.ru", "",
             f"Всего страниц: **{len(items)}**. Источник: https://gorykavkaza.ru",
             "Машиночитаемая версия со всем текстом: [`_content.json`](_content.json).", ""]

    if stats and "error" not in stats[0]:
        lines += ["## Реальные цифры со страницы «О компании» (счётчики)", ""]
        for s in stats:
            lines.append(f"- **{s['value']}** — {s['label']}")
        lines.append("")

    for cat in CAT_ORDER:
        rows = [i for i in items if i["category"] == cat]
        if not rows:
            continue
        lines += [f"## {CAT_LABEL[cat]} ({len(rows)})", ""]
        for i in sorted(rows, key=lambda x: -x["chars"]):
            note = " — _только тизер, без текста статьи_" if cat == "blog" else ""
            lines.append(f"- [{i['title']}]({cat}/{i['slug']}.md) — {i['chars']} симв.{note}")
        lines.append("")

    lines += ["## Заметки по переносу", "",
              "- Блок «Наша команда» на старом сайте — демо-заглушка Elementor (Иван Петров ×N). "
              "Реальные гиды — в `CLAUDE.md`.",
              "- Цены и расписание в турах актуальны на 2026 (раннее бронирование / полная стоимость).",
              "- Блог — только тизеры, текста статей нет: переносить нечего.", ""]

    with open(os.path.join(OUT, "README.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"items={len(items)}  about_stats={len(stats)}")
    for s in stats:
        print("  ", s)


if __name__ == "__main__":
    main()
