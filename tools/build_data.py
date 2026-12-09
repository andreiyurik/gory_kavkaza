import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote

scraped = json.loads(Path(sys.argv[1]).read_text())
media = json.loads(Path("src/data/media.json").read_text())

by_name = {}
for mid, m in media.items():
    by_name.setdefault(m["name"], []).append(int(mid))

def media_id(name):
    ids = by_name.get(name, [])
    return ids[0] if ids else None

LEVELS = {"Лёгкое": 1, "Умеренное": 2, "Умеренно-среднее": 3, "Среднее": 3, "Сложное": 4, "Профессиональное": 5}

META = {
    "elbrus-south-comf": dict(group="elbrus", name="Эльбрус с Юга", variant="комфорт", region="Приэльбрусье, Россия", difficulty="Лёгкое", duration="8–9 дней", altitude=5642, cover="IMG_1031-scaled.jpg", blurb="Комфортное восхождение по южному склону Эльбруса с проживанием в гостиницах."),
    "elbrus-south-easy": dict(group="elbrus", name="Эльбрус с Юга", variant="стандарт", region="Приэльбрусье, Россия", difficulty="Лёгкое", duration="8–9 дней", altitude=5642, cover="12.jpg", blurb="Комфортное восхождение по южному склону Эльбруса с проживанием в приютах."),
    "elbrus-south-wild": dict(group="elbrus", name="Эльбрус с Юга", variant="по-дикому", region="Приэльбрусье, Россия", difficulty="Умеренное", duration="8–10 дней", altitude=5642, cover="elbfon.jpg", blurb="Классический маршрут на Эльбрус для тех, кто хочет полностью прочувствовать атмосферу гор."),
    "elbrus-north": dict(group="elbrus", name="Эльбрус с Севера", variant="", region="Карачаево-Черкесия, Россия", difficulty="Умеренное", duration="8–10 дней", altitude=5642, cover="IMG_1033-scaled.jpg", blurb="Исторический маршрут: именно отсюда было совершено первое восхождение на Эльбрус."),
    "elbrus-east": dict(group="elbrus", name="Эльбрус с Востока", variant="", region="Кабардино-Балкария, Россия", difficulty="Умеренно-среднее", duration="9–11 дней", altitude=5642, cover="IMG_1034-scaled.jpg", blurb="Самый дикий маршрут на Эльбрус. Минимум людей и цивилизации."),
    "kazbek-south": dict(group="kazbek", name="Казбек с Юга", variant="Грузия", region="Степанцминда, Грузия", difficulty="Среднее", duration="8–10 дней", altitude=5054, cover="kazbek.jpg", blurb="Комфортное восхождение по южному склону Казбека с проживанием в приютах."),
    "kazbek-north": dict(group="kazbek", name="Казбек с Севера", variant="Россия", region="Северная Осетия, Россия", difficulty="Умеренное", duration="8–10 дней", altitude=5054, cover="22.jpg", blurb="Восхождение из России: техничнее южного маршрута и с совсем другими пейзажами."),
    "elbkaz": dict(group="combo", name="Эльбрус + Казбек", variant="", region="Россия · Грузия", difficulty="Среднее", duration="10–12 дней", altitude=5642, cover="IMG_1044-scaled.jpg", blurb="Два пятитысячника за один тур по сниженной цене."),
    "ararat": dict(group="ararat", name="Арарат", variant="", region="Восточная Турция", difficulty="Лёгкое", duration="6–8 дней", altitude=5165, cover="ararm.png", blurb="Высшая точка Турции и Армянского нагорья, где, по преданию, остановился ковчег Ноя."),
    "ararat-new": dict(group="ararat", name="Арарат", variant="новая программа", region="Восточная Турция", difficulty="Лёгкое", duration="6–8 дней", altitude=5165, cover="ara.jpg", blurb="Обновлённая программа восхождения на Арарат."),
    "pir_car": dict(group="technical", name="Пирамида Карстенз", variant="", region="Папуа, Индонезия", difficulty="Сложное", duration="8 дней", altitude=4884, cover=None, blurb="Самое экзотическое место для альпинизма: высшая точка Океании над тропическим лесом. Входит в программу «Семь вершин»."),
    "dihaty": dict(group="technical", name="Дыхтау", variant="", region="Безенги, Кабардино-Балкария", difficulty="Сложное", duration="11–13 дней", altitude=5205, cover="dyx.jpg", blurb="Вторая по высоте вершина России и Европы в массиве Безенги."),
    "hantengri": dict(group="high", name="Хан-Тенгри", variant="", region="Тянь-Шань, Киргизия", difficulty="Сложное", duration="22 дня", altitude=7010, cover=None, blurb="Пирамидальный пик на границе Киргизии, Казахстана и Китая. С тюркского «Повелитель неба»."),
    "leninspik": dict(group="high", name="Пик Ленина", variant="", region="Памир, Киргизия", difficulty="Профессиональное", duration="18–21 день", altitude=7134, cover="lenin.jpg", blurb="Один из самых доступных семитысячников Памира и мечта многих альпинистов."),
    "ama": dict(group="high", name="Ама-Даблам", variant="", region="Гималаи, Непал", difficulty="Профессиональное", duration="22–23 дня", altitude=6812, cover=None, blurb="Одна из самых красивых вершин мира, «Мать с ожерельем»."),
    "kili": dict(group="high", name="Килиманджаро", variant="", region="Танзания", difficulty="Профессиональное", duration="8 дней", altitude=5895, cover=None, blurb="Символ Танзании и крыша Африки: почти шесть тысяч метров неповторимой красоты."),
    "mera": dict(group="high", name="Мера Пик", variant="", region="Гималаи, Непал", difficulty="Сложное", duration="16 дней", altitude=6476, cover=None, blurb="Технически несложная шеститысячная вершина, с которой видны пять восьмитысячников."),
    "anna_trac": dict(group="trek", name="Трекинг вокруг Аннапурны", variant="", region="Гималаи, Непал", difficulty="Профессиональное", duration="14 дней", altitude=5416, cover=None, blurb="Классический круг через перевал Торонг-Ла."),
    "eva_trac": dict(group="trek", name="Трекинг к базовому лагерю Эвереста", variant="", region="Гималаи, Непал", difficulty="Профессиональное", duration="16 дней", altitude=5364, cover=None, blurb="Дорога к подножию высочайшей горы мира через деревни шерпов."),
    "lag_trac": dict(group="trek", name="Трекинг в Лангтанг", variant="", region="Гималаи, Непал", difficulty="Профессиональное", duration="15 дней", altitude=4984, cover=None, blurb="Долина ледников и тибетских деревень недалеко от Катманду."),
    "alp_kir": dict(group="course", name="Курс альпинизма в Киргизии", variant="Ала-Арча", region="Тянь-Шань, Киргизия", difficulty="Лёгкое", duration="7 дней", altitude=4500, cover=None, blurb="Лёд, скалы и первые восхождения в холодных зимних условиях высоких гор."),
    "alp_tr": dict(group="course", name="Курс альпинизма в Турции", variant="", region="Турция", difficulty="Лёгкое", duration="7–14 дней", altitude=3900, cover=None, blurb="Обучение работе в высоких горах."),
    "alp_kav": dict(group="course", name="Курс альпинизма на Кавказе", variant="Безенги", region="Безенги, Кабардино-Балкария", difficulty="Лёгкое", duration="7–14 дней", altitude=4500, cover=None, blurb="Не просто обучение, а несколько восхождений на разные вершины."),
}

TREK_PRICES = {"anna_trac": (1100, "$"), "eva_trac": (1300, "$"), "lag_trac": (1000, "$")}

COURSE_PRICES = {"alp_kir": (700, "$"), "alp_tr": (670, "$"), "alp_kav": (49000, "₽")}

GROUPS = [
    ("elbrus", "Эльбрус"),
    ("kazbek", "Казбек"),
    ("combo", "Связки"),
    ("ararat", "Арарат"),
    ("technical", "Технический альпинизм"),
    ("high", "Высотный альпинизм"),
    ("trek", "Треккинги"),
    ("course", "Курсы"),
]

ALIASES = {"%d0%b0%d1%80%d0%b0%d1%80%d0%b0%d1%82-%d0%bd%d0%be%d0%b2%d1%8b%d0%b9-%d1%82%d1%83%d1%80": "ararat-new"}

def attached(post_id):
    return [int(k) for k, v in media.items() if v["post"] == post_id]

def gallery(tour_images, post_id):
    ids = []
    for url in tour_images:
        mid = media_id(unquote(url.rsplit("/", 1)[-1]))
        if mid and mid not in ids:
            ids.append(mid)
    for mid in attached(post_id):
        if mid not in ids:
            ids.append(mid)
    return [i for i in ids if media[str(i)]["w"] >= 700]

def course_description(lines):
    out = []
    for l in lines[1:]:
        if l.startswith(("Галерея", "Стоимость")):
            break
        out.append(l)
    return out

def clean_label(label):
    if "не позднее" in label:
        return "При раннем бронировании"
    return label


tours = []
pages = scraped["pages"]
sources = {t["slug"]: t for t in scraped["tours"]}
for slug in pages:
    if slug in COURSE_PRICES:
        p = pages[slug]
        sources[slug] = {"id": p["id"], "slug": slug, "title": p["title"], "tagline": "", "program": [], "schedule": {"year": None, "dates": []}, "prices": [{"label": "Полная стоимость", "amount": COURSE_PRICES[slug][0], "currency": COURSE_PRICES[slug][1]}], "included": [], "excluded": [], "images": p["images"], "description": course_description(p["lines"])}

for raw_slug, t in sources.items():
    slug = ALIASES.get(raw_slug, raw_slug)
    meta = META.get(slug)
    if not meta:
        continue
    gal = gallery(t["images"], t["id"])
    cover = media_id(meta["cover"]) if meta["cover"] else None
    if cover is None and gal:
        cover = gal[0]
    gal = [g for g in gal if g != cover]
    prices = [dict(p, label=clean_label(p["label"])) for p in t["prices"]]
    if not prices and raw_slug in TREK_PRICES:
        amount, cur = TREK_PRICES[raw_slug]
        prices = [{"label": "Полная стоимость", "amount": amount, "currency": cur}]
    tours.append({
        "slug": slug.replace("_", "-"),
        "group": meta["group"],
        "name": meta["name"],
        "variant": meta["variant"],
        "region": meta["region"],
        "difficulty": meta["difficulty"],
        "level": LEVELS[meta["difficulty"]],
        "duration": meta["duration"],
        "days": len(t["program"]) or None,
        "altitude": meta["altitude"],
        "blurb": meta["blurb"],
        "tagline": t["tagline"],
        "description": t.get("description", []),
        "cover": cover,
        "gallery": gal,
        "program": t["program"],
        "schedule": t["schedule"],
        "prices": prices,
        "priceFrom": min((p["amount"] for p in prices), default=None),
        "currency": prices[0]["currency"] if prices else None,
        "included": t["included"],
        "excluded": [] if t["excluded"] and len(set(t["excluded"]) & set(t["included"])) * 2 >= len(t["excluded"]) else t["excluded"],
    })

order = {g: i for i, (g, _) in enumerate(GROUPS)}
tours.sort(key=lambda t: (order[t["group"]], t["altitude"] and -t["altitude"]))
Path("src/data/tours.json").write_text(json.dumps({"groups": [{"id": g, "label": l} for g, l in GROUPS], "tours": tours}, ensure_ascii=False, indent=1))
for t in tours:
    print(t["slug"], t["cover"], len(t["gallery"]), t["days"], t["prices"] and [(p["label"][:12], p["amount"]) for p in t["prices"]], t["schedule"]["dates"][:2])
