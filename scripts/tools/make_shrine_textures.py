"""Original glazed-tile and shrine patterns (albedo, normal, orm). 1024 px = 2 m, like make_textures.py.

DomePattern and FloralPanel repeat every 1 m, so they line up whatever the UV origin of the shader is.
No photo input. Run: .venv/bin/python scripts/tools/make_shrine_textures.py
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

OUT = Path(__file__).resolve().parents[2] / "game/assets/textures"
N = 1024
M = N // 2          # pixels per metre
SS = 4              # supersampling of drawn motifs
Y, X = np.mgrid[0:N, 0:N] / N


def noise(seed, beta=1.8):
    r = np.random.default_rng(seed)
    f = np.fft.fftfreq(N) * N
    k = np.hypot(*np.meshgrid(f, f))
    k[0, 0] = 1
    a = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * k ** -beta * (k >= 1)).real
    return np.clip((a - a.mean()) / a.std() / 5 + .5, 0, 1)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def solid(h):
    return np.ones((N, N, 3)) * rgb(h)


def mix(a, b, t):
    t = t[..., None]
    return a * (1 - t) + b * t


def step(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def save(name, alb, h, rough, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength * 8
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength * 8
    n = np.dstack([-gx, gy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    ao = np.clip(1 - (gaussian_filter(h, 8, mode="wrap") - h) * 1.8, .45, 1)
    orm = np.dstack([ao, np.clip(rough * np.ones_like(h), 0, 1), np.zeros_like(h)])
    for s, a in (("albedo", alb), ("normal", n * .5 + .5), ("orm", orm)):
        Image.fromarray((np.clip(a, 0, 1) * 255).round().astype("uint8")).save(OUT / f"T_{name}_{s}.png", optimize=True)
    print(name, end=" ", flush=True)


def tiles(name, nx, ny, base, dark, grout, seed, var):
    u, v = X * nx, Y * ny
    r = np.random.default_rng(seed).random((ny, nx, 3))[np.floor(v).astype(int), np.floor(u).astype(int)]
    d = np.minimum(np.minimum(u % 1, 1 - u % 1) / nx, np.minimum(v % 1, 1 - v % 1) / ny) * 2.0
    m = step(d, .0015, .0045)
    n, dust = noise(seed + 1, 1.6), step(noise(seed + 2, 2.0), .58, .95)
    c = mix(solid(base), solid(dark), np.clip(r[..., 0] * var + (n - .5) * .5, 0, 1))
    c = mix(solid(grout), mix(c, solid("#b9a37c"), dust * .12), m)
    tilt = (r[..., 1] - .5) * (u % 1 - .5) + (r[..., 2] - .5) * (v % 1 - .5)   # glazed tiles never sit flat
    save(name, c, m * .6 + tilt * .10 * m, .13 + .35 * dust + .7 * (1 - m), 1.8)


class Motif:
    """One square metre, drawn with wrap-around. Coordinates in metres, y up."""

    def __init__(self):
        self.im = Image.new("L", (M * SS, M * SS), 0)
        self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, fill=255):
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                self.d.polygon([((x + ox) * M * SS, (1 - y + oy) * M * SS) for x, y in pts], fill=fill)

    def petal(self, x, y, ang, length, width, fill=255, gap=0.):
        c, s = math.cos(ang), math.sin(ang)
        if gap:                         # clear a margin so that overlapping petals stay readable
            self.petal(x - c * gap, y - s * gap, ang, length + 2.4 * gap, width + 2.4 * gap, 0)
        side = [(t, width * math.sin(math.pi * t ** .8) * .5) for t in np.linspace(0, 1, 12)]
        ring = side + [(t, -w) for t, w in reversed(side)]
        self.poly([(x + length * t * c - w * s, y + length * t * s + w * c) for t, w in ring], fill)

    def disc(self, x, y, r, fill=255):
        self.poly([(x + r * math.cos(a), y + r * math.sin(a)) for a in np.linspace(0, math.tau, 24, False)], fill)

    def flower(self, x, y, r, n, turn=0.):
        for i in range(n):
            self.petal(x, y, turn + math.tau * i / n, r, r * 3.4 / n, gap=.006)
        self.disc(x, y, r * .30, 0)
        self.disc(x, y, r * .22)

    def stroke(self, pts, w0, w1):
        n = len(pts)
        left, right = [], []
        for i, (x, y) in enumerate(pts):
            a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
            length = math.dist(a, b) or 1
            w = (w0 + (w1 - w0) * i / (n - 1)) / 2
            nx, ny = -(b[1] - a[1]) / length * w, (b[0] - a[0]) / length * w
            left.append((x + nx, y + ny))
            right.append((x - nx, y - ny))
        self.poly(left + right[::-1])

    def array(self):
        a = np.asarray(self.im.resize((M, M), Image.LANCZOS), dtype=float) / 255
        return np.tile(a, (2, 2))


def spiral(x, y, r, a0, turns, sign):
    return [(x + r * (1 - .8 * t) * math.cos(a0 + sign * math.tau * turns * t),
             y + r * (1 - .8 * t) * math.sin(a0 + sign * math.tau * turns * t)) for t in np.linspace(0, 1, 40)]


def dome_motif():
    """Flowering plants alternating with lotus blooms, above a border. One plant also fills a drum panel."""
    m = Motif()
    m.poly([(0, .0), (1, .0), (1, .03), (0, .03)])
    for cx in (.25, .75):
        for sg in (-1, 1):
            for k in range(4):
                m.petal(cx + sg * .012, .22, math.pi / 2 + sg * (.6 + .36 * k), .14, .045, gap=.005)
                m.petal(cx + sg * .012, .50, math.pi / 2 + sg * (.18 + .40 * k), .16 - .02 * k, .045, gap=.005)
        m.flower(cx, .38, .125, 12)
        m.petal(cx, .74, math.pi / 2, .14, .05)
    for cx in (0., .5):
        m.poly([(cx - .03, .06), (cx + .03, .06), (cx + .055, .15), (cx - .055, .15)])
        m.stroke([(cx, .14), (cx, .72)], .018, .010)
        for sg in (-1, 1):
            for k in range(3):
                m.petal(cx, .19 + .12 * k, math.pi / 2 + sg * (1.0 - .08 * k), .115, .042)
            m.stroke([(cx, .42), (cx + sg * .05, .54), (cx + sg * .085, .62)], .010, .008)
            m.flower(cx + sg * .09, .64, .048, 6)
            m.stroke([(cx, .56), (cx + sg * .03, .68), (cx + sg * .055, .755)], .010, .008)
            m.flower(cx + sg * .058, .77, .038, 6)
        m.flower(cx, .80, .058, 7)
    return m.array()


def vine_motif():
    """Symmetric scrolling vine with blossoms."""
    m, blossom = Motif(), Motif()
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = lambda pts: [(.5 + sx * x, .5 + sy * y) for x, y in pts]
            m.stroke(c(spiral(.25, .24, .165, math.pi, 1.35, -1)), .024, .012)
            m.stroke(c([(.02 + .07 * math.sin(t * 3.1), .02 + .24 * t) for t in np.linspace(0, 1, 12)]), .018, .024)
            for a, l in ((.3, .11), (1.2, .12), (2.1, .12), (3.0, .11), (3.9, .1), (4.8, .12), (5.7, .12)):
                x, y = .25 + .165 * math.cos(a), .24 + .165 * math.sin(a)
                aa = math.atan2(sy * math.sin(a + .7), sx * math.cos(a + .7))
                m.petal(.5 + sx * x, .5 + sy * y, aa, l, .05)
                m.petal(.5 + sx * x, .5 + sy * y, aa + sx * sy * 2.2, l * .62, .036)
            blossom.flower(.5 + sx * .25, .5 + sy * .24, .062, 7, .3)
    blossom.flower(.5, .5, .10, 8)
    blossom.flower(0, 0, .10, 8, .39)
    blossom.flower(.5, 0, .075, 6)
    blossom.flower(0, .5, .075, 6)
    return m.array(), blossom.array()


def jali():
    """White lattice of staggered bricks on near-black: 0.25 m pitch, 0.1 m courses."""
    v = Y * 20
    row = np.floor(v).astype(int)
    u = (X * 8 + .5 * (row % 2)) % 1
    d = np.minimum(u, .66 - u) * .25
    e = np.minimum(v % 1, 1 - v % 1) * .1
    brick, joint = step(d, -.002, .003), step(e, .0, .004)
    fine, grime = noise(231, 1.2), step(noise(232, 2.0), .5, .95)
    alb = mix(solid("#ece9e0") * (.88 + .2 * fine)[..., None], solid("#b3a486"), grime * .35)
    alb = alb * (.80 + .20 * joint)[..., None]
    hole = solid("#0c0c0d") * (1 + 1.6 * step(v % 1, .75, 1.0))[..., None]
    save("Jali", mix(hole, alb, brick), brick * .8, .9, 2.0)


def relief(mask):
    soft = gaussian_filter(mask, 2.2, mode="wrap")
    return .55 * soft + .45 * gaussian_filter(mask, 6, mode="wrap")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    tiles("TileNavy", 10, 10, "#1b2f7e", "#101b52", "#8d93a5", 201, .8)
    tiles("TileRed", 5, 8, "#a3222b", "#7f1620", "#5d2a28", 211, .7)

    jali()
    grime, fine = step(noise(221, 2.0), .55, .95), noise(222, 1.2)
    f = dome_motif()
    alb = mix(solid("#3f9fdc"), solid("#f3f5f2"), f) * (.93 + .14 * fine)[..., None]
    save("DomePattern", mix(alb, solid("#a99a80"), grime * .22), relief(f), .55 + .2 * grime, 2.4)

    vine, blossom = vine_motif()
    alb = mix(solid("#213f97"), solid("#eef1ee"), vine)
    alb = mix(alb, solid("#46b4c8"), blossom)
    g = step(np.minimum(np.minimum(X * 8 % 1, 1 - X * 8 % 1), np.minimum(Y * 8 % 1, 1 - Y * 8 % 1)), .008, .02)
    alb = mix(solid("#8d93a0"), alb * (.93 + .14 * fine)[..., None], g)
    save("FloralPanel", mix(alb, solid("#b7a17a"), grime * .2), g * .5 + .12 * relief(vine),
         .16 + .35 * grime + .5 * (1 - g), 1.6)
    print()


main()
