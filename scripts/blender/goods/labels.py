"""Pictures that the goods in the shops are wrapped in: 64 invented packages and 64 cloth patterns, 8 x 8 cells of 256 pixels each.

No words, logos or brands: bars stand for text. Run: .venv/bin/python scripts/blender/goods/labels.py <folder>
"""
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

N, C = 8, 256
INK = ["#c8202a", "#0b4fa8", "#0c7a3e", "#e8a012", "#7b1f6e", "#0a8fa5", "#e85a12", "#1d1d24", "#d4537d", "#f2ead8", "#ffffff", "#5a3a1e"]
DYE = ["#8e1c2c", "#1e5f6a", "#c98a1c", "#4d2a66", "#c0466e", "#21427e", "#d9cdb2", "#3b6a3c", "#a33a1c", "#22222b", "#6f8fb0", "#b9a27a", "#e6dfd0", "#7a1f4a", "#2f7f78", "#d9b84a"]


def bars(d, x, y, w, n, h, col, rng):
    """Lines that look like small print."""
    for i in range(n):
        d.rectangle([x, y + i * h * 1.7, x + w * rng.uniform(.55, 1), y + i * h * 1.7 + h], fill=col)


def package(i):
    rng = random.Random(500 + i)
    a, b, c = rng.sample(INK, 3)
    im = Image.new("RGB", (C, C), a)
    d = ImageDraw.Draw(im)
    k = i % 8
    if k == 0:      # broad band with a round mark
        d.rectangle([0, 80, C, 176], fill=b); d.ellipse([84, 44, 172, 132], fill=c); bars(d, 60, 150, 136, 1, 14, "#ffffff", rng); bars(d, 40, 200, 176, 2, 7, b, rng)
    elif k == 1:    # white medicine carton with a coloured corner
        d.rectangle([0, 0, C, C], fill="#f4f3ee"); d.polygon([(0, 0), (C, 0), (0, 150)], fill=a); d.rectangle([0, 206, C, C], fill=b); bars(d, 60, 120, 160, 3, 12, "#2a2f3a", rng)
    elif k == 2:    # sunburst
        for j in range(24):
            t = math.tau * j / 24
            d.polygon([(128, 128), (128 + 260 * math.cos(t), 128 + 260 * math.sin(t)), (128 + 260 * math.cos(t + .13), 128 + 260 * math.sin(t + .13))], fill=b)
        d.rounded_rectangle([34, 92, 222, 160], 20, fill=c); bars(d, 56, 114, 150, 1, 22, a, rng)
    elif k == 3:    # diagonal halves
        d.polygon([(0, C), (C, 0), (C, C)], fill=b); d.rectangle([24, 30, 150, 74], fill="#ffffff"); bars(d, 34, 42, 100, 1, 18, a, rng); bars(d, 110, 186, 120, 3, 8, "#ffffff", rng)
    elif k == 4:    # stripes like a biscuit packet
        for j in range(0, C, 32): d.rectangle([j, 0, j + 15, C], fill=b)
        d.ellipse([30, 66, 226, 190], fill=c); d.ellipse([42, 78, 214, 178], outline="#ffffff", width=5); bars(d, 70, 116, 120, 1, 24, a, rng)
    elif k == 5:    # fruit or leaf mark
        d.rectangle([0, 0, C, 60], fill=b)
        for j in range(5): d.ellipse([54 + j * 28, 120 + 14 * (j % 2), 100 + j * 28, 166 + 14 * (j % 2)], fill=c)
        bars(d, 50, 20, 156, 1, 20, "#ffffff", rng); bars(d, 60, 206, 140, 2, 8, "#ffffff", rng)
    elif k == 6:    # dark box with a thin frame
        d.rectangle([0, 0, C, C], fill="#22242c"); d.rectangle([16, 16, C - 16, C - 16], outline=a, width=6); d.rounded_rectangle([88, 50, 168, 170], 12, fill=b); bars(d, 70, 194, 116, 2, 9, "#dcdcdc", rng)
    else:           # plain carton
        d.rectangle([0, 0, C, C], fill="#b98f5c"); d.rectangle([0, 112, C, 140], fill="#d9c39a"); bars(d, 40, 44, 120, 2, 12, "#5a3a1e", rng); d.rectangle([180, 176, 226, 226], outline="#5a3a1e", width=5)
    return im


def cloth(i):
    rng = random.Random(900 + i)
    a, b, c = rng.sample(DYE, 3)
    im = Image.new("RGB", (C, C), a)
    d = ImageDraw.Draw(im)
    k = i % 8
    if k == 1:      # stripes
        w = rng.choice((16, 32))
        for j in range(0, C, w * 2): d.rectangle([j, 0, j + w - 1, C], fill=b); d.line([j + w * 1.5, 0, j + w * 1.5, C], fill=c, width=3)
    elif k == 2:    # flowers in rows
        for y in range(0, C, 64):
            for x in range(-32 if (y // 64) % 2 else 0, C + 32, 64):
                for p in range(6):
                    t = math.tau * p / 6; d.ellipse([x + 32 + 13 * math.cos(t) - 9, y + 32 + 13 * math.sin(t) - 9, x + 32 + 13 * math.cos(t) + 9, y + 32 + 13 * math.sin(t) + 9], fill=b)
                d.ellipse([x + 25, y + 25, x + 39, y + 39], fill=c)
    elif k == 3:    # checks
        for j in range(0, C, 64): d.rectangle([j, 0, j + 22, C], fill=b)
        ov = Image.new("RGB", (C, C), c); m = Image.new("L", (C, C), 0); md = ImageDraw.Draw(m)
        for j in range(0, C, 64): md.rectangle([0, j, C, j + 22], fill=130)
        im.paste(ov, mask=m)
    elif k == 4:    # paisley
        for y in range(0, C, 64):
            for x in range(0, C, 64):
                d.ellipse([x + 14, y + 18, x + 46, y + 52], fill=b); d.polygon([(x + 38, y + 22), (x + 54, y + 4), (x + 46, y + 38)], fill=b); d.ellipse([x + 22, y + 27, x + 38, y + 43], fill=c)
    elif k == 5:    # block print border
        for y in (0, 128):
            d.rectangle([0, y, C, y + 34], fill=b)
            for x in range(0, C, 32): d.polygon([(x, y + 34), (x + 16, y + 4), (x + 32, y + 34)], fill=c)
            for x in range(16, C, 32): d.ellipse([x - 5, y + 70, x + 5, y + 80], fill=c)
    elif k == 6:    # gold thread
        for y in range(0, C, 32):
            for x in range(16 if (y // 32) % 2 else 0, C, 32): d.polygon([(x + 8, y + 2), (x + 14, y + 10), (x + 8, y + 18), (x + 2, y + 10)], fill="#d9b04a")
    half = im.resize((C // 2, C // 2), Image.LANCZOS)     # printed cloth has small patterns
    for x in (0, C // 2):
        for y in (0, C // 2): im.paste(half, (x, y))
    return im.filter(ImageFilter.GaussianBlur(.8))


def sheet(fn, path):
    out = Image.new("RGB", (N * C, N * C))
    for i in range(N * N): out.paste(fn(i), ((i % N) * C, (i // N) * C))
    out.save(path)


if __name__ == "__main__":
    folder = Path(sys.argv[1]); folder.mkdir(parents=True, exist_ok=True)
    sheet(package, folder / "packages.png"); sheet(cloth, folder / "cloth.png")
