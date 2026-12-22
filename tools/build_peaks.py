import io
import json
import math
import sys
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from functools import partial
from pathlib import Path

import numpy as np
from PIL import Image

ZOOM = 12
TILE = 256
TILE_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
EARTH_CIRCUMFERENCE_M = 40075016.686
METRES_PER_PIXEL = 10.0
STRETCH = 1.5
CHART_FLOOR = 3400
ROWS_PER_METRE = 0.193
PITCH = math.radians(14)
SUN_AZIMUTH = math.radians(-62)
SUN_HEIGHT = math.radians(30)

PEAKS = [
    {"id": "carstensz", "lat": -4.0784, "lon": 137.1583, "alt": 4884, "from": 180, "half": 2700},
    {"id": "kazbek", "lat": 42.6967, "lon": 44.5186, "alt": 5054, "from": 100, "half": 4000},
    {"id": "ararat", "lat": 39.7019, "lon": 44.2983, "alt": 5165, "from": 20, "half": 4600},
    {"id": "dykhtau", "lat": 43.0526, "lon": 43.1318, "alt": 5205, "from": 10, "half": 3600},
    {"id": "elbrus", "lat": 43.3510, "lon": 42.4470, "alt": 5642, "from": 180, "half": 4600},
    {"id": "kilimanjaro", "lat": -3.0758, "lon": 37.3533, "alt": 5895, "from": 190, "half": 4300},
    {"id": "mera", "lat": 27.7090, "lon": 86.8680, "alt": 6476, "from": 250, "half": 3800},
    {"id": "ama-dablam", "lat": 27.8614, "lon": 86.8614, "alt": 6812, "from": 235, "half": 3400},
    {"id": "khan-tengri", "lat": 42.2108, "lon": 80.1742, "alt": 7010, "from": 200, "half": 3600},
    {"id": "lenin", "lat": 39.3436, "lon": 72.8775, "alt": 7134, "from": 0, "half": 3700, "soften": 5},
    {"id": "elbrus-wide", "lat": 43.3510, "lon": 42.4470, "alt": 5642, "from": 180, "half": 8400, "stretch": 1.75, "rows": 966, "fall": 2300},
]


def fetch_tile(cache, x, y):
    path = cache / f"{ZOOM}_{x}_{y}.png"
    if not path.exists():
        with urllib.request.urlopen(TILE_URL.format(z=ZOOM, x=x, y=y), timeout=30) as response:
            path.write_bytes(response.read())
    rgb = np.asarray(Image.open(io.BytesIO(path.read_bytes())).convert("RGB"), dtype=np.float64)
    return rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768


def smoothstep(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, sigma):
    rows, cols = (np.fft.fftfreq(size * 2) for size in a.shape)
    padded = np.pad(a, [(0, a.shape[0]), (0, a.shape[1])], mode="symmetric")
    response = np.exp(-2 * (math.pi * sigma) ** 2 * (rows[:, None] ** 2 + cols[None, : a.shape[1] + 1] ** 2))
    return np.fft.irfft2(np.fft.rfft2(padded) * response, padded.shape)[: a.shape[0], : a.shape[1]]


def sample(field, x, y):
    x = np.clip(x, 1, field.shape[1] - 3)
    y = np.clip(y, 1, field.shape[0] - 3)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0

    def weights(t):
        return (
            ((1 - t) ** 3) / 6,
            (3 * t**3 - 6 * t**2 + 4) / 6,
            (-3 * t**3 + 3 * t**2 + 3 * t + 1) / 6,
            t**3 / 6,
        )

    wx, wy = weights(fx), weights(fy)
    return sum(wy[j] * wx[i] * field[y0 + j - 1, x0 + i - 1] for j in range(4) for i in range(4))


def cast_shadow(ground, sun, step):
    flat = math.hypot(sun[0], sun[1])
    lit = np.ones_like(ground)
    rows, cols = np.indices(ground.shape)
    travelled = step * 3
    while travelled < 3000:
        c = np.clip(np.round(cols + sun[0] / flat * travelled / step), 0, ground.shape[1] - 1).astype(int)
        r = np.clip(np.round(rows + sun[1] / flat * travelled / step), 0, ground.shape[0] - 1).astype(int)
        clearance = ground + sun[2] / flat * travelled - ground[r, c]
        lit = np.minimum(lit, smoothstep(-0.06 * travelled - 10, 0.06 * travelled + 10, clearance))
        travelled *= 1.18
    return blur(lit, 1)


def load_relief(cache, peak):
    n = 2**ZOOM
    x = (peak["lon"] + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(peak["lat"]))) / math.pi) / 2 * n
    cell = EARTH_CIRCUMFERENCE_M * math.cos(math.radians(peak["lat"])) / n / TILE
    reach = peak["half"] * 1.7 / cell / TILE
    xs = range(int(x - reach), int(x + reach) + 1)
    ys = range(int(y - reach), int(y + reach) + 1)
    with ThreadPoolExecutor(8) as pool:
        rows = [list(pool.map(lambda tx: fetch_tile(cache, tx, ty), xs)) for ty in ys]
    field = np.vstack([np.hstack(row) for row in rows])
    return field, (x - xs.start) * TILE, (y - ys.start) * TILE, cell


def render(cache, out, peak):
    field, cx, cy, cell = load_relief(cache, peak)
    half = peak["half"]
    step = METRES_PER_PIXEL
    stretch = peak.get("stretch", STRETCH)
    across = np.arange(-half, half, step)
    depth = np.arange(-half * peak.get("front", 1.05), half * 0.9, step)
    lateral, away = np.meshgrid(across, depth)
    view = math.radians(peak["from"])
    east = -math.cos(view) * lateral - math.sin(view) * away
    north = math.sin(view) * lateral - math.cos(view) * away
    ground = blur(sample(field, cx + east / cell, cy - north / cell), peak.get("soften", 1.0))

    near = np.hypot(lateral, away) < 1500
    summit = ground[near].max()
    distance = np.hypot(lateral / half, away / (half * 1.05))
    drop = np.clip(distance - 0.22, 0, None) * peak.get("fall", np.clip(0.75 * (peak["alt"] - CHART_FLOOR), 1500, 2700))
    shaped = ground - drop

    dz, dx = np.gradient(ground * stretch, step)
    length = np.sqrt(dx**2 + dz**2 + 1)
    nx, nz, ny = -dx / length, -dz / length, 1 / length
    sun = (
        math.sin(SUN_AZIMUTH) * math.cos(SUN_HEIGHT),
        -math.cos(SUN_AZIMUTH) * math.cos(SUN_HEIGHT),
        math.sin(SUN_HEIGHT),
    )
    light = np.clip(nx * sun[0] + nz * sun[1] + ny * sun[2], 0, 1)
    hollow = np.clip((ground - blur(ground, 14)) / 160, -1, 1)
    slope = np.degrees(np.arccos(np.clip(1 / np.sqrt((dx / stretch) ** 2 + (dz / stretch) ** 2 + 1), 0, 1)))
    rock = smoothstep(30, 66, blur(slope, 1.2) + hollow * 7)
    lit = cast_shadow(ground * stretch, sun, step)

    snow_lit, snow_dark = np.array([255, 252, 245.0]), np.array([112, 146, 180.0])
    rock_lit, rock_dark = np.array([172, 186, 200.0]), np.array([38, 66, 98.0])
    tone = np.clip(smoothstep(0.05, 0.85, light) * (0.3 + 0.7 * lit) + hollow * 0.12, 0, 1)[..., None]
    snow = snow_dark + (snow_lit - snow_dark) * tone
    stone = rock_dark + (rock_lit - rock_dark) * tone
    colour = snow + (stone - snow) * rock[..., None]

    height = shaped * stretch * math.cos(PITCH) + away * math.sin(PITCH)
    top = height[near].max()
    rows_total = peak.get("rows", int((peak["alt"] - CHART_FLOOR) * ROWS_PER_METRE))
    screen = (top - height) / step + 6
    image = np.zeros((rows_total, len(across), 3))
    alpha = np.zeros((rows_total, len(across)))
    horizon = np.full(len(across), float(rows_total))
    row_index = np.arange(rows_total)[:, None]
    for i in range(len(depth)):
        line = screen[i]
        first = max(0, int(line.min()))
        last = int(min(rows_total, horizon.max()))
        if first >= last:
            continue
        band = row_index[first:last]
        r, c = np.nonzero((band >= line[None, :]) & (band < horizon[None, :]))
        r += first
        image[r, c] = colour[i, c]
        alpha[r, c] = 1
        horizon = np.minimum(horizon, np.ceil(np.clip(line, 0, rows_total)))

    bottom = smoothstep(1.0, 0.5, row_index / rows_total)
    side = np.minimum(1, smoothstep(0, 0.16, 1 - np.abs(across) / half))[None, :]
    alpha = alpha * bottom * side
    crest = int(np.argmin(np.where(np.abs(across)[None, :] < 1500, np.where(alpha > 0.5, row_index, rows_total), rows_total).min(axis=0)))
    rgba = np.dstack([image, alpha * 255]).round().clip(0, 255).astype(np.uint8)
    print(f'{peak["id"]:<12} stated {peak["alt"]}  dem {summit:.0f}  size {rgba.shape[1]}x{rgba.shape[0]}')
    Image.fromarray(rgba, "RGBA").save(out / f'{peak["id"]}.webp', quality=84, method=4)
    return {
        "w": rgba.shape[1],
        "h": rgba.shape[0],
        "summitX": crest,
        "summitY": 6,
    }


def main():
    cache, root = Path(sys.argv[1]), Path(sys.argv[2])
    cache.mkdir(parents=True, exist_ok=True)
    out = root / "public" / "peaks"
    out.mkdir(parents=True, exist_ok=True)
    wanted = [peak for peak in PEAKS if len(sys.argv) < 4 or peak["id"] in sys.argv[3:]]
    target = root / "src" / "data" / "peaks.json"
    meta = json.loads(target.read_text()) if target.exists() else {}
    with ProcessPoolExecutor(4) as pool:
        rendered = pool.map(partial(render, cache, out), wanted)
        meta.update({peak["id"]: entry for peak, entry in zip(wanted, rendered)})
    target.write_text(json.dumps(meta, indent=2) + "\n")


if __name__ == "__main__":
    main()
