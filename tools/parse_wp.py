import html
import json
import re
import sys
from pathlib import Path

api_dir = Path(sys.argv[1])
out_dir = Path(sys.argv[2])

pages = []
for f in sorted(api_dir.glob("pages_*.json")):
    data = json.loads(f.read_text())
    if isinstance(data, list):
        pages.extend(data)

def to_lines(raw):
    raw = re.sub(r"<(script|style).*?</\1>", "", raw, flags=re.S)
    raw = re.sub(r"<(h[1-6]|p|li|br|div|tr|a)[^>]*>", "\n", raw)
    raw = html.unescape(re.sub(r"<[^>]+>", "", raw)).replace("​", "").replace("⠀", "")
    return [re.sub(r"\s+", " ", l).strip() for l in raw.split("\n") if l.strip()]

def image_base(url):
    url = re.sub(r"-\d+x\d+(?=\.\w+$)", "", url)
    return url.replace("-scaled", "")

def page_images(raw):
    found = re.findall(r"https://gorykavkaza\.ru/wp-content/uploads/(?!elementor/thumbs)[^\"')\s&<]+?\.(?:jpe?g|png|webp)", raw, flags=re.I)
    seen = []
    for u in found:
        b = image_base(u)
        if b not in seen:
            seen.append(b)
    return seen

def section(lines, start, stops):
    if start not in lines:
        return []
    i = lines.index(start) + 1
    out = []
    for l in lines[i:]:
        if any(l.startswith(s) for s in stops):
            break
        out.append(l)
    return out

def parse_price(lines):
    block = section(lines, "Стоимость тура", ("Входит в тур", "Заказать тур"))
    prices = []
    label = None
    for l in block:
        m = re.fullmatch(r"([\d\s]+)\s*(₽|\$|руб\.?|€|USD)\s*", l)
        if m:
            prices.append({"label": label or "Стоимость", "amount": int(re.sub(r"\s", "", m.group(1))), "currency": "₽" if m.group(2).startswith(("₽", "руб")) else m.group(2)})
            label = None
        else:
            label = l
    return prices

def parse_program(lines):
    days = []
    cur = None
    for l in lines:
        m = re.match(r"^День\s*(\d+)\s*[:\-–]?\s*(.*)$", l)
        if m:
            cur = {"day": int(m.group(1)), "text": m.group(2).strip()}
            days.append(cur)
        elif cur is not None and l.startswith(("Галерея", "Расписание", "📅")) is False and not l.startswith(("Стоимость", "Программа")):
            cur["text"] = (cur["text"] + " " + l).strip()
        else:
            cur = None if cur and l.startswith(("Расписание", "📅", "Галерея")) else cur
    return [d for d in days if d["text"]]

def parse_schedule(lines):
    year = None
    dates = []
    on = False
    for l in lines:
        m = re.search(r"Расписание на (\d{4})", l)
        if m:
            year = int(m.group(1))
            on = True
            continue
        if on:
            if re.fullmatch(r"\d{2}\.\d{2}\s*[-–]\s*\d{2}\.\d{2}", l):
                dates.append(l.replace("–", "-").replace(" ", ""))
            elif l.startswith("Галерея"):
                break
    return {"year": year, "dates": dates}

def parse_review_block(lines):
    out = []
    if "Отзывы клиентов" not in lines:
        return out
    block = section(lines, "Отзывы клиентов", ("Заказать", "Контакты", "Горы Кавказа"))
    i = 0
    while i < len(block):
        if block[i].startswith(("Вот что", "Read More")):
            i += 1
            continue
        out.append(block[i])
        i += 1
    return out

result = {"tours": [], "pages": {}}
tour_slugs = set()
for p in pages:
    lines = to_lines(p["content"]["rendered"])
    title = html.unescape(p["title"]["rendered"]).strip()
    slug = p["slug"]
    days = parse_program(lines)
    if days:
        tour_slugs.add(slug)
        sub = ""
        for l in lines[1:4]:
            if not l.startswith(("Программа", "День")):
                sub = l
                break
        result["tours"].append({
            "id": p["id"],
            "slug": slug,
            "title": title,
            "tagline": sub,
            "program": days,
            "schedule": parse_schedule(lines),
            "prices": parse_price(lines),
            "included": section(lines, "Входит в тур", ("Не входит", "Часто")),
            "excluded": section(lines, "Не входит в тур", ("Часто", "Отзывы")),
            "images": page_images(p["content"]["rendered"]),
            "modified": p["modified"],
            "link": p["link"],
        })
    else:
        result["pages"][slug] = {"id": p["id"], "title": title, "lines": lines, "images": page_images(p["content"]["rendered"])}

out_dir.mkdir(parents=True, exist_ok=True)
(out_dir / "scraped.json").write_text(json.dumps(result, ensure_ascii=False, indent=1))
print(len(result["tours"]), "tours;", len(result["pages"]), "other pages")
for t in result["tours"]:
    print(t["slug"], len(t["program"]), "days", len(t["schedule"]["dates"]), "dates", [(p["amount"], p["currency"]) for p in t["prices"]], len(t["images"]), "imgs")
