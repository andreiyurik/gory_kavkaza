import io
import json
import math
import sys
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

ZOOM = 12
TILE_X = range(2529, 2533)
TILE_Y = range(1498, 1502)
TILE_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
HEIGHT_SIZE = 512
EXAGGERATION = 1.22
SUN = (0.86, 0.1, 0.5)
EARTH_CIRCUMFERENCE_KM = 40075.016686

ROUTE = [
    {"id": "azau", "label": "Поляна Азау", "alt": 2350, "lat": 43.2655, "lon": 42.4760},
    {"id": "krugozor", "label": "Старый Кругозор", "alt": 2940, "on_cable_line": True},
    {"id": "mir", "label": "Станция Мир", "alt": 3450, "on_cable_line": True},
    {"id": "garabashi", "label": "Гарабаши", "alt": 3850, "lat": 43.3055, "lon": 42.4595},
    {"id": "priyut", "label": "Приют 11", "alt": 4050, "lat": 43.3160, "lon": 42.4605},
    {"id": "pastukhov", "label": "Скалы Пастухова", "alt": 4700, "lat": 43.3300, "lon": 42.4580},
    {"id": "polka", "label": "Косая полка", "alt": 5100, "lat": 43.3415, "lon": 42.4535},
    {"id": "saddle", "label": "Седловина", "alt": 5416, "lat": 43.3500, "lon": 42.4455},
    {"id": "summit", "label": "Западная вершина", "alt": 5642, "lat": 43.3525, "lon": 42.4379},
]


def tile_fraction(lat, lon):
    n = 2**ZOOM
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def fetch_tile(cache, x, y):
    path = cache / f"{ZOOM}_{x}_{y}.png"
    if not path.exists():
        with urllib.request.urlopen(TILE_URL.format(z=ZOOM, x=x, y=y)) as response:
            path.write_bytes(response.read())
    rgb = np.asarray(Image.open(io.BytesIO(path.read_bytes())).convert("RGB"), dtype=np.float64)
    return rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768


def box_blur(a, radius):
    out = a.copy()
    for axis in (0, 1):
        padded = np.pad(out, [(radius, radius) if i == axis else (0, 0) for i in (0, 1)], mode="edge")
        csum = np.cumsum(padded, axis=axis)
        csum = np.insert(csum, 0, 0, axis=axis)
        window = 2 * radius + 1
        upper = np.take(csum, range(window, csum.shape[axis]), axis=axis)
        lower = np.take(csum, range(0, csum.shape[axis] - window), axis=axis)
        out = (upper - lower) / window
    return out


def smoothstep(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def bake_sun_shadow(full, cell_m):
    size = full.shape[0]
    norm = math.sqrt(sum(c * c for c in SUN))
    sx, sy, sz = (c / norm for c in SUN)
    rows, cols = np.mgrid[0:size, 0:size].astype(np.float64)
    ground = full * EXAGGERATION
    lit = np.ones_like(full)
    travelled = 60.0
    for _ in range(48):
        c = np.clip(np.round(cols + sx * travelled / cell_m), 0, size - 1).astype(np.intp)
        r = np.clip(np.round(rows + sz * travelled / cell_m), 0, size - 1).astype(np.intp)
        clearance = ground + sy * travelled - ground[r, c]
        lit = np.minimum(lit, smoothstep(-20.0, 0.09 * travelled + 20.0, clearance))
        travelled += 45.0 + travelled * 0.07
    return box_blur(lit, 1)


def main():
    cache = Path(sys.argv[1])
    root = Path(sys.argv[2])
    cache.mkdir(parents=True, exist_ok=True)
    rows = [np.hstack([fetch_tile(cache, x, y) for x in TILE_X]) for y in TILE_Y]
    full = np.vstack(rows)
    size = full.shape[0]

    center_lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (TILE_Y.start + len(TILE_Y) / 2) / 2**ZOOM))))
    size_km = EARTH_CIRCUMFERENCE_KM * math.cos(math.radians(center_lat)) / 2**ZOOM * len(TILE_X)
    cell_m = size_km * 1000 / size

    low, high = float(full.min()), float(full.max())
    small = np.asarray(
        Image.fromarray(full.astype(np.float32), mode="F").resize((HEIGHT_SIZE, HEIGHT_SIZE), Image.LANCZOS),
        dtype=np.float64,
    )
    encoded = np.clip(np.round((small - low) / (high - low) * 65535), 0, 65535).astype(np.uint32)
    packed = np.zeros((HEIGHT_SIZE, HEIGHT_SIZE, 3), dtype=np.uint8)
    packed[..., 0] = encoded >> 8
    packed[..., 1] = encoded & 255
    out = root / "public" / "terrain"
    out.mkdir(parents=True, exist_ok=True)
    Image.fromarray(packed, mode="RGB").save(out / "elbrus-height.png", optimize=True)

    dz, dx = np.gradient(full, cell_m)
    length = np.sqrt(dx * dx + dz * dz + 1)
    nx, nz = -dx / length, -dz / length
    occlusion = np.clip(0.5 + (full - box_blur(full, 24)) / 500, 0, 1)
    shading = np.zeros((size, size, 4), dtype=np.uint8)
    shading[..., 0] = np.round((nx * 0.5 + 0.5) * 255)
    shading[..., 1] = np.round((nz * 0.5 + 0.5) * 255)
    shading[..., 2] = np.round(occlusion * 255)
    shading[..., 3] = np.round(bake_sun_shadow(full, cell_m) * 255)
    Image.fromarray(shading, mode="RGBA").save(out / "elbrus-shading.webp", quality=92, method=6, exact=True)

    def to_uv(lat, lon):
        tx, ty = tile_fraction(lat, lon)
        return (tx - TILE_X.start) / len(TILE_X), (ty - TILE_Y.start) / len(TILE_Y)

    def height_at(u, v):
        return float(full[int(v * size), int(u * size)])

    by_id = {stop["id"]: stop for stop in ROUTE}
    cable_start = to_uv(by_id["azau"]["lat"], by_id["azau"]["lon"])
    cable_end = to_uv(by_id["garabashi"]["lat"], by_id["garabashi"]["lon"])
    cable_line = [
        tuple(a + (b - a) * t for a, b in zip(cable_start, cable_end)) for t in np.linspace(0, 1, 600)
    ]

    route = []
    for stop in ROUTE:
        if stop.get("on_cable_line"):
            u, v = min(cable_line, key=lambda uv: abs(height_at(*uv) - stop["alt"]))
        else:
            u, v = to_uv(stop["lat"], stop["lon"])
        sampled = height_at(u, v)
        print(f'{stop["label"]:<20} stated {stop["alt"]:>5}  dem {sampled:7.0f}')
        route.append({"id": stop["id"], "label": stop["label"], "alt": stop["alt"], "u": round(u, 5), "v": round(v, 5)})

    summit_u = route[-1]["u"]
    window = int(size * 9 / size_km)
    centre = int(summit_u * size)
    ridge = full[:, centre - window : centre + window].max(axis=0)
    skyline = [int(round(float(chunk.max()))) for chunk in np.array_split(ridge, 90)]

    meta = {
        "heightMap": "/terrain/elbrus-height.png",
        "shadingMap": "/terrain/elbrus-shading.webp",
        "sizeKm": round(size_km, 3),
        "minM": round(low, 1),
        "maxM": round(high, 1),
        "exaggeration": EXAGGERATION,
        "sun": list(SUN),
        "skyline": skyline,
        "route": route,
    }
    (root / "src" / "data" / "terrain.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({k: v for k, v in meta.items() if k != "route"}))


main()
