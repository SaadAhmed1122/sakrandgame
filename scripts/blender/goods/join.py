"""Joins the photographs of build.py into one picture of 4 x 4 cells. Arguments: folder, result, names of the trades in order."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

folder, out, names = Path(sys.argv[1]), sys.argv[2], sys.argv[3:]
C, WALL = 1024, 683
lost = [n for n in names for part in ("wall", "front") if not (folder / f"{n}_{part}.png").exists()]
if lost: sys.exit(f"GOODS not joined, still without photographs: {sorted(set(lost))}")
sheet = Image.new("RGB", (4 * C, 4 * C))


def worn(path, front, seed):
    """Goods that have stood in a dusty street: duller colours, a warm veil, dirt that gathers low and in blotches, dark corners in the room."""
    a = np.asarray(Image.open(path).convert("RGB"), np.float32) / 255
    h, w = a.shape[:2]; rng = np.random.default_rng(seed)
    grey = a @ np.array([.3, .59, .11], np.float32)
    a = grey[..., None] * .2 + a * .8
    blot = np.asarray(Image.fromarray((rng.random((9, 14)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    y, x = np.linspace(0, 1, h)[:, None], np.linspace(-1, 1, w)[None]
    dust = (.05 + .1 * blot + (.1 if front else .04) * y ** 3)[..., None]
    a = a * (1 - dust) + np.array([.62, .5, .36], np.float32) * dust
    a *= (1 - .22 * np.abs(x) ** 3 - (0 if front else .12) * (1 - y) ** 4)[..., None]
    return Image.fromarray((np.clip(a * .96, 0, 1) * 255).astype(np.uint8))


for i, n in enumerate(names):
    x, y = i % 4 * C, i // 4 * C
    sheet.paste(worn(folder / f"{n}_wall.png", False, i), (x, y)); sheet.paste(worn(folder / f"{n}_front.png", True, 50 + i), (x, y + WALL))
sheet = sheet.resize((C * 2, C * 2), Image.LANCZOS)      # as large as the game uses it
sheet.save(out); print("GOODS", out, sheet.size)
