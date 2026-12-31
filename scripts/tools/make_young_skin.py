"""Picture set `SkinYoung` for the young man of the story: the player's own skin picture with hardly any beard shadow and slightly softer brows.

Run: .venv/bin/python scripts/tools/make_young_skin.py   Source: game/assets/textures/T_SkinPlayer_*.png (CC0, see CREDITS.md).
The face is invented. It is not made from a photo of anybody.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TEX = Path(__file__).resolve().parents[2] / "game/assets/textures"
K = 1024 / 1100      # the outlines below were read off a 1100 pixel preview
BEARD = [(318, 168), (352, 130), (450, 95), (520, 130), (585, 250), (612, 355), (585, 460), (520, 580), (450, 620), (352, 590), (318, 525), (345, 470), (375, 415), (378, 300), (345, 235)]
KEEP = [[(388, 352), (404, 322), (440, 312), (468, 330), (470, 380), (446, 396), (410, 394)], [(352, 326), (380, 332), (384, 352), (380, 374), (352, 380)]]   # lips, nostrils
BROWS = [[(246, 250), (272, 246), (292, 335), (252, 345)], [(246, 362), (290, 366), (280, 460), (250, 460)]]
CHEEK = (318, 262, 345, 300)


def mask(shapes, blur):
    im = Image.new("L", (1024, 1024), 0)
    for s in shapes:
        ImageDraw.Draw(im).polygon([(x * K, y * K) for x, y in s], fill=255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), float)[..., None] / 255


def soft(a, r):
    return np.stack([np.asarray(Image.fromarray(a[..., k].astype("uint8")).filter(ImageFilter.GaussianBlur(r)), float) for k in range(a.shape[2])], -1)


def main():
    im = Image.open(TEX / "T_SkinPlayer_albedo.png").convert("RGBA")
    a = np.asarray(im, float)
    rgb, alpha = a[..., :3].copy(), a[..., 3:]
    x0, y0, x1, y1 = (round(v * K) for v in CHEEK)
    cheek = np.median(rgb[y0:y1, x0:x1].reshape(-1, 3), 0)
    beard = mask([BEARD], 13) * (1 - mask(KEEP, 5)) * .82
    low = soft(rgb, 22)
    clean = cheek * (.72 + .28 * low.mean(-1, keepdims=True) / low[y0:y1, x0:x1].mean()) + (rgb - soft(rgb, 3)) * .12
    rgb = rgb * (1 - beard) + clean * beard
    brow = mask(BROWS, 5) * .12
    rgb = rgb * (1 - brow) + soft(rgb, 9) * brow
    face = np.zeros((1024, 1024, 1))
    face[:660, :] = 1                              # everything but eyes and hair: a touch lighter and warmer
    face[495:, 520:] = 0
    skin = face * (rgb.mean(-1, keepdims=True) > 60)
    rgb = rgb * (1 - skin) + np.minimum(255, rgb * (1.05, 1.035, 1.02)) * skin
    Image.fromarray(np.concatenate([rgb.clip(0, 255), alpha], -1).astype("uint8"), "RGBA").save(TEX / "T_SkinYoung_albedo.png", optimize=True)
    n = np.asarray(Image.open(TEX / "T_SkinPlayer_normal.png").convert("RGB"), float)
    whole = mask([[(230, 130), (450, 90), (615, 355), (450, 625), (230, 580)]], 12) * .35
    k = np.maximum(beard, whole * (1 - mask(KEEP, 5)))
    Image.fromarray((n * (1 - k) + soft(n, 5) * k).clip(0, 255).astype("uint8")).save(TEX / "T_SkinYoung_normal.png", optimize=True)
    Image.open(TEX / "T_SkinPlayer_orm.png").save(TEX / "T_SkinYoung_orm.png", optimize=True)


main()
