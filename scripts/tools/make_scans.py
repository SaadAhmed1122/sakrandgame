"""Photo-scanned surfaces from Poly Haven (CC0) in place of the drawn ones. Same files, same average colours, 1024 px = 2 m.

Run: .venv/bin/python scripts/tools/make_scans.py [layer ...]   then: node scripts/build_assets.mjs --only=tex
Downloads are kept in build/scans. The low graphics level has no relief maps, so joints and hollows are also darkened in the colour picture.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json, sys, urllib.request
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / "game/assets/textures"; CACHE = ROOT / "build/scans"; N = 1024
AGENT = {"User-Agent": "texture-fetcher/1.0"}
# layer: scan, average colour (0..255, display values), how much of the scan's own large stains stays, depth of joints, contrast, repeats
LAYERS = {
    "Brick": ("factory_brick", (171, 138, 102), .6, .9, 1.0, 1),
    "BrickOchre": ("brick_wall_09", (185, 142, 61), .5, 1.1, 1.0, 1),
    "BrickRed": ("factory_brick", (143, 50, 43), .5, .9, 1.0, 1),
    "Plaster": ("white_plaster_02", (222, 214, 198), .4, .9, 1.0, 1),
    "PlasterWhite": ("painted_plaster_wall", (234, 231, 223), .4, .8, .7, 1),
    "Concrete": ("dirty_concrete", (168, 162, 149), .5, .9, .8, 1),
    "RoofDust": ("concrete_floor_02", (175, 159, 132), .5, .9, .9, 1),
    "BrickPaver": ("double_brick_floor", (160, 133, 106), .5, 1.0, .9, 1),
    "Asphalt": ("worn_asphalt", (82, 80, 77), .4, .7, .6, 1),
    "Dirt": ("dirt_floor", (184, 160, 118), .35, .9, .9, 1),
    "FieldSoil": ("brown_mud_dry", (127, 95, 62), .4, 1.0, .9, 1),
    "Shutter": ("painted_metal_shutter", (203, 197, 191), .6, .9, .9, 1),
    "MetalRust": ("rusty_metal_02", (140, 119, 113), .9, .8, .9, 1),
    "Corrugated": ("worn_corrugated_iron", (167, 160, 145), .7, .9, .9, 1),
    "Fabric": ("rough_linen", (223, 221, 217), .3, .5, .45, 1),
    "Wood": ("weathered_brown_planks", (113, 75, 45), .6, 1.0, 1.0, 1),
}

OWN_COLOUR = ("MetalRust", "Corrugated")


def fetch(url: str, to: Path) -> Path:
    if not to.exists():
        to.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as r: data = r.read()
        to.write_bytes(data)
    return to


def picture(scan: str, files: dict, kind: str) -> np.ndarray:
    im = Image.open(fetch(files[kind]["1k"]["jpg"]["url"], CACHE / scan / f"{kind}.jpg"))
    im = im.convert("L" if kind in ("AO", "Displacement", "Rough") else "RGB")
    return np.asarray(im.resize((N, N), Image.LANCZOS), dtype=np.float64) / 255


def linear(a: np.ndarray) -> np.ndarray: return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def display(a: np.ndarray) -> np.ndarray: a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
def blur(a: np.ndarray, s: float) -> np.ndarray: return gaussian_filter(a, s, mode="wrap")


def surface(name: str) -> None:
    scan, want, stains, depth, contrast, times = LAYERS[name]
    files = json.loads(fetch(f"https://api.polyhaven.com/files/{scan}", CACHE / scan / "files.json").read_text())
    alb, ao, h, rough, nrm = (picture(scan, files, k) for k in ("Diffuse", "AO", "Displacement", "Rough", "nor_gl"))
    alb = linear(alb); lum = alb @ np.array([.2126, .7152, .0722])
    alb /= ((blur(lum, 120) / lum.mean()) ** (1 - stains))[..., None]   # large stains would show how the picture repeats
    mean = alb.mean((0, 1)); alb = mean * np.maximum(alb / mean, 1e-3) ** contrast
    hollow = np.clip((blur(h, 10) - h) / (h.std() + 1e-6), 0, 2.5)
    alb *= ((.35 + .65 * ao) * (1 - .2 * depth * hollow))[..., None]
    target = linear(np.array(want) / 255); have = alb.mean((0, 1))
    # Rust and bare metal keep their own hues: turning grey into the average would dye it.
    alb *= target.mean() / have.mean() if name in OWN_COLOUR else target / have
    if name == "Fabric": nrm = .5 + (nrm - .5) * .35   # a strong weave shimmers like a net
    orm = np.dstack([ao, rough, np.full_like(ao, .4 if name in ("MetalRust", "Corrugated") else 0)])
    for kind, a in (("albedo", display(alb)), ("normal", nrm), ("orm", orm)):
        a = np.tile(a, (times, times, 1))
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype("uint8"))
        im.resize((N, N), Image.LANCZOS).save(OUT / f"T_{name}_{kind}.png", optimize=True)
    print(name, scan, flush=True)


if __name__ == "__main__":
    with ThreadPoolExecutor(4) as pool: list(pool.map(surface, sys.argv[1:] or LAYERS))
