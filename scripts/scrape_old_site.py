#!/usr/bin/env python3
"""Archive textual content from the old WordPress site gorykavkaza.ru into /docs as Markdown.

Site owner backup: polite crawl (custom UA, delay), content lives in `.entry-content`.
"""
import json
import os
import re
import time
from datetime import date

import html2text
import requests
from bs4 import BeautifulSoup

BASE = "https://gorykavkaza.ru"
OUT = os.path.join(os.path.dirname(__file__), "..", "docs")
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; gorykavkaza-owner-archive/1.0)"}
DELAY = 1.0
TODAY = date.today().isoformat()

# (slug, url-path, human title) — title is a hint; real title comes from <title>
TOURS = [
    ("elbrus-south-comf", "/elbrus-south-comf/", "Эльбрус с Юга (комфорт)"),
    ("elbrus-south-easy", "/elbrus-south-easy/", "Эльбрус с Юга (стандарт)"),
    ("elbrus-south-wild", "/elbrus-south-wild/", "Эльбрус с Юга (дикий)"),
    ("elbrus-north", "/elbrus-north/", "Эльбрус с Севера"),
    ("elbrus-east", "/elbrus-east/", "Эльбрус с Востока"),
    ("kazbek-south", "/kazbek-south/", "Казбек с Юга"),
    ("elbkaz", "/elbkaz/", "Эльбрус + Казбек"),
    ("ararat", "/ararat/", "Арарат"),
    ("ararat-new", "/%d0%b0%d1%80%d0%b0%d1%80%d0%b0%d1%82-%d0%bd%d0%be%d0%b2%d1%8b%d0%b9-%d1%82%d1%83%d1%80/", "Арарат (новый тур)"),
    ("dihtau", "/dihaty/", "Дыхтау"),
    ("lenin-peak", "/leninspik/", "Пик Ленина"),
    ("ama-dablam", "/ama/", "Ама-Даблам"),
    ("kilimanjaro", "/kili/", "Килиманджаро"),
    ("annapurna-trek", "/anna_trac/", "Треккинг Аннапурна"),
    ("everest-bc-trek", "/eva_trac/", "Треккинг к базовому лагерю Эвереста"),
    ("langtang-trek", "/lag_trac/", "Треккинг Лангтанг"),
    ("alp-kyrgyzstan", "/alp_kir/", "Курс альпинизма. Киргизия"),
    ("alp-turkey", "/alp_tr/", "Курс альпинизма. Турция"),
    ("alp-kavkaz", "/alp_kav/", "Курс альпинизма. Безенги"),
]

PAGES = [
    ("home", "/", "Главная"),
    ("aboutus", "/aboutus/", "О нас"),
    ("tours", "/tours/", "Туры (каталог)"),
    ("timetable", "/timetable/", "Расписание"),
    ("equipment", "/equipment/", "Снаряжение"),
    ("contacts", "/contscts/", "Контакты"),
    ("order", "/order/", "Заказ тура"),
    ("news", "/news/", "Новости"),
    ("politic", "/politic/", "Политика конфиденциальности"),
]

BLOG = [
    ("kak-podgotovitsya-k-pohodu", "/%d0%ba%d0%b0%d0%ba-%d0%bf%d0%be%d0%b4%d0%b3%d0%be%d1%82%d0%be%d0%b2%d0%b8%d1%82%d1%8c%d1%81%d1%8f-%d0%ba-%d0%bf%d0%be%d1%85%d0%be%d0%b4%d1%83-%d0%b2-%d0%b3%d0%be%d1%80%d1%8b/", "Как подготовиться к походу в горы"),
    ("kak-vybrat-snaryazhenie", "/%d0%ba%d0%b0%d0%ba-%d0%b2%d1%8b%d0%b1%d1%80%d0%b0%d1%82%d1%8c-%d0%bf%d1%80%d0%b0%d0%b2%d0%b8%d0%bb%d1%8c%d0%bd%d0%be%d0%b5-%d1%81%d0%bd%d0%b0%d1%80%d1%8f%d0%b6%d0%b5%d0%bd%d0%b8%d0%b5/", "Как выбрать правильное снаряжение"),
    ("top-5-marshrutov", "/%d1%82%d0%be%d0%bf-5-%d0%bc%d0%b0%d1%80%d1%88%d1%80%d1%83%d1%82%d0%be%d0%b2-%d0%b4%d0%bb%d1%8f-%d0%bd%d0%b0%d1%87%d0%b8%d0%bd%d0%b0%d1%8e%d1%89%d0%b8%d1%85/", "Топ-5 маршрутов для начинающих"),
    ("kak-izbezhat-oshibok", "/%d0%ba%d0%b0%d0%ba-%d0%b8%d0%b7%d0%b1%d0%b5%d0%b6%d0%b0%d1%82%d1%8c-%d0%be%d1%88%d0%b8%d0%b1%d0%be%d0%ba-%d0%b2-%d0%bf%d0%be%d1%85%d0%be%d0%b4%d0%b5/", "Как избежать ошибок в походе"),
    ("sovety-po-bezopasnosti", "/%d1%81%d0%be%d0%b2%d0%b5%d1%82%d1%8b-%d0%bf%d0%be-%d0%b1%d0%b5%d0%b7%d0%be%d0%bf%d0%b0%d1%81%d0%bd%d0%be%d1%81%d1%82%d0%b8-%d0%b2-%d0%b3%d0%be%d1%80%d0%b0%d1%85/", "Советы по безопасности в горах"),
    ("luchshie-mesta-dlya-kempinga", "/%d0%bb%d1%83%d1%87%d1%88%d0%b8%d0%b5-%d0%bc%d0%b5%d1%81%d1%82%d0%b0-%d0%b4%d0%bb%d1%8f-%d0%ba%d0%b5%d0%bc%d0%bf%d0%b8%d0%bd%d0%b3%d0%b0/", "Лучшие места для кемпинга"),
]


def make_md():
    h = html2text.HTML2Text()
    h.body_width = 0
    h.ignore_images = True
    h.ignore_links = True
    h.ignore_emphasis = False
    h.single_line_break = True
    return h


def clean_markdown(md: str) -> str:
    lines = [ln.rstrip() for ln in md.splitlines()]
    out, prev = [], None
    blanks = 0
    for ln in lines:
        s = ln.strip()
        if not s:
            blanks += 1
            if blanks <= 1:
                out.append("")
            continue
        blanks = 0
        # collapse consecutive duplicate non-empty lines (Elementor double render)
        if s == prev:
            continue
        prev = s
        out.append(ln)
    text = "\n".join(out).strip()
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text


def extract(url: str, converter):
    r = requests.get(url, headers=HEADERS, timeout=30)
    r.raise_for_status()
    r.encoding = r.apparent_encoding or "utf-8"
    soup = BeautifulSoup(r.text, "lxml")

    raw_title = soup.title.string.strip() if soup.title and soup.title.string else ""
    title = re.sub(r"\s*[—\-|]\s*Горы Кавказа\s*$", "", raw_title).strip()

    desc_el = soup.find("meta", attrs={"name": "description"})
    description = desc_el["content"].strip() if desc_el and desc_el.get("content") else ""

    content = (
        soup.select_one(".entry-content")
        or soup.find("article")
        or soup.find("main")
    )
    if content is None:
        return None

    for tag in content.select("script, style, noscript, svg, form, .elementor-button-wrapper, .skip-link"):
        tag.decompose()

    md = clean_markdown(converter.handle(str(content)))
    return {"url": url, "title": title or raw_title, "description": description, "markdown": md}


def run(category, items, converter, manifest):
    folder = os.path.join(OUT, category)
    os.makedirs(folder, exist_ok=True)
    results = []
    for slug, path, hint in items:
        url = BASE + path
        try:
            data = extract(url, converter)
            if not data or len(data["markdown"]) < 40:
                print(f"  [skip] {slug}: empty content")
                manifest.append({"category": category, "slug": slug, "url": url, "status": "empty"})
                time.sleep(DELAY)
                continue
            title = data["title"] or hint
            fm = [
                "---",
                f"title: {json.dumps(title, ensure_ascii=False)}",
                f"slug: {slug}",
                f"source: {url}",
                f"category: {category}",
            ]
            if data["description"]:
                fm.append(f"description: {json.dumps(data['description'], ensure_ascii=False)}")
            fm += [f"scraped: {TODAY}", "---", "", f"# {title}", "", data["markdown"], ""]
            with open(os.path.join(folder, f"{slug}.md"), "w", encoding="utf-8") as f:
                f.write("\n".join(fm))
            chars = len(data["markdown"])
            print(f"  [ok]   {slug}: {chars} chars — {title}")
            results.append({**data, "slug": slug, "category": category, "hint": hint})
            manifest.append({"category": category, "slug": slug, "url": url, "title": title, "chars": chars, "status": "ok"})
        except Exception as e:
            print(f"  [ERR]  {slug}: {e}")
            manifest.append({"category": category, "slug": slug, "url": url, "status": f"error: {e}"})
        time.sleep(DELAY)
    return results


def main():
    os.makedirs(OUT, exist_ok=True)
    conv = make_md()
    manifest = []
    all_data = {}

    print("== PAGES ==")
    all_data["pages"] = run("pages", PAGES, conv, manifest)
    print("== TOURS ==")
    all_data["tours"] = run("tours", TOURS, conv, manifest)
    print("== BLOG ==")
    all_data["blog"] = run("blog", BLOG, conv, manifest)

    with open(os.path.join(OUT, "_raw.json"), "w", encoding="utf-8") as f:
        json.dump(all_data, f, ensure_ascii=False, indent=2)

    # README index
    ok = [m for m in manifest if m["status"] == "ok"]
    lines = ["# Архив текстов старого сайта gorykavkaza.ru", "",
             f"Скачано: {TODAY} · страниц: {len(ok)} · источник: {BASE}", ""]
    for cat, label in [("pages", "Страницы"), ("tours", "Туры"), ("blog", "Блог")]:
        rows = [m for m in ok if m["category"] == cat]
        if not rows:
            continue
        lines.append(f"## {label}")
        lines.append("")
        for m in rows:
            lines.append(f"- [{m['title']}]({cat}/{m['slug']}.md) — `{m['url']}` ({m['chars']} симв.)")
        lines.append("")
    with open(os.path.join(OUT, "README.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    errs = [m for m in manifest if m["status"] != "ok"]
    print(f"\nDONE. ok={len(ok)} problems={len(errs)}")
    for m in errs:
        print(f"  - {m['slug']}: {m['status']}")


if __name__ == "__main__":
    main()
