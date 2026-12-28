#!/usr/bin/env python3
"""Paints T_Veh_TruckArt.png: an original sheet in the manner of Pakistani truck art
(flowers, birds, eyes, lakes, geometric borders, mirror work) plus number plates and
the POLICE / AMBULANCE markings. Everything is drawn from code; no source pictures.

  .venv/bin/python scripts/tools/make_truck_art.py
Drawn at 4096 px and reduced to 1024 x 1024. Deterministic."""
import math
import os
import random
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "scripts", "blender", "vehicles"))
sys.dont_write_bytecode = True
from art_cells import CELLS, PLATES, SIZE  # noqa: E402

OUT = os.path.join(ROOT, "game", "assets", "textures", "T_Veh_TruckArt.png")
K = 2                   # drawing pixels per logical unit
FINAL = 1024
RED, CRIMSON, PINK, ROSE = "#C8161D", "#8E0F1E", "#E8407E", "#F7A3BE"
ORANGE, YELLOW, GOLD, CREAM = "#F0761A", "#FBC91B", "#D79A1C", "#FFF1CF"
GREEN, LEAF, LIME, FOREST = "#0F7F3F", "#2FA548", "#9ACB3B", "#0B4B2B"
BLUE, SKY, NAVY, TEAL = "#1650B0", "#4DB4E6", "#0E1F5C", "#0C9A9A"
PURPLE, WHITE, BLACK, SILVER = "#6A2A91", "#FFFFFF", "#15110F", "#D5DEE6"


def rgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) if isinstance(c, str) else c


def mix(a, b, t):
    a, b = rgb(a), rgb(b)
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


class Cell:
    """Drawing surface of one cell in logical units, y down."""

    def __init__(self, w, h, bg=WHITE):
        self.w, self.h = w, h
        self.im = Image.new("RGB", (w * K, h * K), rgb(bg))
        self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, c, line=None, lw=0):
        p = [(x * K, y * K) for x, y in pts]
        self.d.polygon(p, fill=rgb(c))
        if line:
            self.d.line(p + p[:2], fill=rgb(line), width=round(lw * K), joint="curve")

    def line(self, pts, c, w):
        p = [(x * K, y * K) for x, y in pts]
        self.d.line(p, fill=rgb(c), width=max(1, round(w * K)), joint="curve")
        r = w * K / 2
        for x, y in (p[0], p[-1]):
            self.d.ellipse((x - r, y - r, x + r, y + r), fill=rgb(c))

    def oval(self, x, y, rx, ry=None, c=WHITE, rot=0.0, line=None, lw=0):
        ry = rx if ry is None else ry
        ca, sa = math.cos(rot), math.sin(rot)
        pts = [(x + rx * math.cos(t) * ca - ry * math.sin(t) * sa, y + rx * math.cos(t) * sa + ry * math.sin(t) * ca)
               for t in (2 * math.pi * i / 48 for i in range(48))]
        self.poly(pts, c, line, lw)

    def rect(self, x0, y0, x1, y1, c):
        self.d.rectangle((x0 * K, y0 * K, x1 * K - 1, y1 * K - 1), fill=rgb(c))

    def gradient(self, x0, y0, x1, y1, a, b, steps=48):
        for i in range(steps):
            self.rect(x0, y0 + (y1 - y0) * i / steps, x1, y0 + (y1 - y0) * (i + 1) / steps + 1, mix(a, b, i / (steps - 1)))


def bez(p0, p1, p2, p3, n=24):
    return [tuple((1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * c + t ** 3 * d
                  for a, b, c, d in zip(p0, p1, p2, p3)) for t in (i / n for i in range(n + 1))]


def petal(c, x, y, a, length, width, dark, light, tip=0.0):
    """Shaded teardrop: nested shapes from dark to light, then a highlight stroke."""
    for k in range(6):
        t = k / 5
        L, W = length * (1 - .22 * t), width * (1 - .55 * t)
        ox, oy = math.cos(a) * length * .06 * t, math.sin(a) * length * .06 * t
        pts = []
        for s in (1, -1):
            seg = []
            for i in range(13):
                u = i / 12
                r = math.sin(math.pi * u ** .72) * W / 2 * s
                r += math.sin(math.pi * 2 * u) * W * tip * s
                seg.append((x + ox + math.cos(a) * L * u - math.sin(a) * r, y + oy + math.sin(a) * L * u + math.cos(a) * r))
            pts += seg if s > 0 else seg[::-1]
        c.poly(pts, mix(dark, light, t))
    c.line([(x + math.cos(a) * length * u, y + math.sin(a) * length * u) for u in (.18, .5, .74)], mix(light, WHITE, .5), max(.6, width * .05))


def flower(c, x, y, r, dark, light, n=8, core=YELLOW, layers=2, a0=0.0):
    c.oval(x, y, r * .96, c=mix(dark, BLACK, .45))
    for q in range(layers):
        k = 1 - q * .38
        for i in range(n):
            petal(c, x, y, a0 + 2 * math.pi * (i + q * .5) / n, r * k, r * k * 2.5 / n * 1.35, mix(dark, light, q * .3), light)
    c.oval(x, y, r * .22, c=mix(core, BLACK, .4))
    c.oval(x, y, r * .18, c=core)
    for i in range(8):
        c.oval(x + math.cos(i * .785) * r * .12, y + math.sin(i * .785) * r * .12, r * .03, c=WHITE)


def rose(c, x, y, r, dark=CRIMSON, light=PINK):
    c.oval(x, y, r, c=mix(dark, BLACK, .4))
    for q, n in enumerate((7, 6, 5, 3)):
        k = 1 - q * .24
        for i in range(n):
            a = 2 * math.pi * i / n + q * .55
            px, py = x + math.cos(a) * r * k * .55, y + math.sin(a) * r * k * .55
            c.oval(px, py, r * k * .46, r * k * .40, mix(dark, BLACK, .15), a)
            c.oval(px + math.cos(a) * r * .04, py + math.sin(a) * r * .04, r * k * .42, r * k * .35, mix(dark, light, .35 + q * .15), a)
            c.oval(px + math.cos(a) * r * .10, py + math.sin(a) * r * .10, r * k * .28, r * k * .20, mix(dark, light, .75 + q * .07), a)
    c.oval(x, y, r * .13, c=mix(light, WHITE, .4))


def leaf(c, x, y, a, L, dark=FOREST, light=LIME):
    petal(c, x, y, a, L, L * .46, dark, light)
    c.line([(x, y), (x + math.cos(a) * L * .9, y + math.sin(a) * L * .9)], mix(dark, BLACK, .2), max(.6, L * .035))


def vine(c, pts, col=GREEN, w=3, step=22, size=24, buds=(RED, ROSE)):
    c.line(pts, mix(col, BLACK, .4), w + 1.5)
    c.line(pts, col, w)
    run, side = 0, 1
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        run += math.hypot(x1 - x0, y1 - y0)
        if run > step:
            run, side = 0, -side
            leaf(c, x1, y1, math.atan2(y1 - y0, x1 - x0) + side * .95, size)
            if side > 0 and buds:
                c.oval(x1, y1, size * .13, c=buds[0])
                c.oval(x1 - 1, y1 - 1, size * .07, c=buds[1])


def mirror(c, x, y, r, n=6, frame=GOLD):
    """Faceted mirror chip in a metal frame."""
    c.oval(x, y, r * 1.22, c=mix(frame, BLACK, .5))
    c.oval(x, y, r * 1.14, c=frame)
    tones = [SILVER, "#8FA9BD", WHITE, "#5E7C94", "#B9CBD8", "#EAF4FA"]
    for i in range(n):
        a, b = 2 * math.pi * i / n - .4, 2 * math.pi * (i + 1) / n - .4
        c.poly([(x, y), (x + math.cos(a) * r, y + math.sin(a) * r), (x + math.cos(b) * r, y + math.sin(b) * r)], tones[i % len(tones)])


def frame(c, bands, inset=0):
    """Nested rectangular borders [(width, colour)]; returns the inner margin."""
    m = inset
    for w, col in bands:
        c.rect(m, m, c.w - m, c.h - m, col)
        m += w
    return m


def beads(c, m, gap, r, col):
    n = max(2, round((c.w - 2 * m) / gap))
    k = max(2, round((c.h - 2 * m) / gap))
    for i in range(n + 1):
        for y in (m, c.h - m):
            c.oval(m + (c.w - 2 * m) * i / n, y, r, c=col)
    for i in range(k + 1):
        for x in (m, c.w - m):
            c.oval(x, m + (c.h - 2 * m) * i / k, r, c=col)


def corner_fans(c, m, r, a=RED, b=YELLOW):
    for x, y, t0 in ((m, m, 0), (c.w - m, m, 90), (c.w - m, c.h - m, 180), (m, c.h - m, 270)):
        for i in range(5):
            petal(c, x, y, math.radians(t0 + 9 + 18 * i), r, r * .34, a, b)


def picture_frame(c, a, b, field):
    m = frame(c, [(5, BLACK), (17, a), (4, YELLOW), (4, BLACK), (4, b)])
    beads(c, 13.5, 21, 5.6, YELLOW)
    beads(c, 13.5, 21, 2.8, WHITE)
    c.rect(m, m, c.w - m, c.h - m, field)
    return m


def eye(c, x, y, w, look=0.0, iris=TEAL):
    h = w * .27
    top = bez((x - w / 2, y + h * .2), (x - w * .2, y - h * 1.5), (x + w * .2, y - h * 1.5), (x + w / 2, y + h * .1))
    bot = bez((x + w / 2, y + h * .1), (x + w * .2, y + h * 1.05), (x - w * .2, y + h * 1.05), (x - w / 2, y + h * .2))
    for i in range(3, 23, 2):
        p, a = top[i], -math.pi / 2 + (i - 12) * .085
        c.line([p, (p[0] + math.cos(a) * h * .55, p[1] + math.sin(a) * h * .55)], BLACK, w * .013)
    c.poly(top + bot, "#FFFDF6", BLACK, w * .030)
    ix = x + look * w * .1
    r = h * .78
    for t in range(6):
        c.oval(ix, y - h * .10, r * (1 - t * .1), c=mix(mix(iris, BLACK, .55), iris, t / 5))
    for i in range(18):
        q = 2 * math.pi * i / 18
        c.line([(ix + math.cos(q) * r * .45, y - h * .1 + math.sin(q) * r * .45), (ix + math.cos(q) * r * .85, y - h * .1 + math.sin(q) * r * .85)],
               mix(iris, WHITE, .45), w * .005)
    c.oval(ix, y - h * .10, r * .42, c=BLACK)
    c.oval(ix - r * .3, y - h * .10 - r * .3, r * .17, c=WHITE)
    c.line(top, BLACK, w * .036)
    c.line([(px, py - h * .42 - math.sin(i / 24 * math.pi) * h * .25) for i, (px, py) in enumerate(top)], BLACK, w * .024)


def peacock(c, x, y, s, flip=1):
    """Displaying peacock, s = overall height, standing at (x, y)."""
    cx, cy = x, y - s * .42
    for ring, (n, r) in enumerate(((17, .60), (15, .48), (12, .35))):
        for i in range(n):
            a = math.radians(-180 - 14 + (208) * i / (n - 1))
            petal(c, cx, cy, a, s * r, s * .115, FOREST, LEAF if ring % 2 == 0 else TEAL)
            ex, ey = cx + math.cos(a) * s * r * .86, cy + math.sin(a) * s * r * .86
            for q, col in ((.046, GOLD), (.036, "#17803F"), (.027, SKY), (.017, NAVY)):
                c.oval(ex, ey, s * q, s * q * .82, col, a)
    petal(c, cx, cy + s * .24, -math.pi / 2, s * .44, s * .26, NAVY, "#2A8BE0")
    neck = bez((cx, cy + s * .02), (cx - flip * s * .07, cy - s * .10), (cx + flip * s * .09, cy - s * .16), (cx + flip * s * .02, cy - s * .27))
    for w, col in ((.095, NAVY), (.075, BLUE), (.040, "#3C9BE8")):
        c.line(neck, col, s * w)
    hx, hy = neck[-1]
    c.oval(hx, hy, s * .055, c=NAVY)
    c.oval(hx, hy, s * .046, c="#2A7FDC")
    c.poly([(hx + flip * s * .04, hy - s * .02), (hx + flip * s * .115, hy + s * .012), (hx + flip * s * .04, hy + s * .022)], YELLOW, BLACK, .8)
    c.oval(hx + flip * s * .012, hy - s * .008, s * .017, c=WHITE)
    c.oval(hx + flip * s * .015, hy - s * .008, s * .009, c=BLACK)
    for i in range(5):
        a = -math.pi / 2 + (i - 2) * .27
        p = (hx + math.cos(a) * s * .115, hy - s * .02 + math.sin(a) * s * .115)
        c.line([(hx, hy - s * .04), p], NAVY, s * .006)
        c.oval(*p, s * .014, c=SKY)
    for k in (-1, 1):
        c.line([(cx + k * s * .04, cy + s * .22), (cx + k * s * .05, cy + s * .40)], ORANGE, s * .014)
        for j in (-1, 0, 1):
            c.line([(cx + k * s * .05, cy + s * .40), (cx + k * s * .05 + j * s * .035, cy + s * .425)], ORANGE, s * .010)


def partridge(c, x, y, s, f=1):
    """Chakor partridge, facing right when f = 1."""
    body = bez((x - f * s * .42, y - s * .10), (x - f * s * .25, y - s * .55), (x + f * s * .22, y - s * .50), (x + f * s * .28, y - s * .22))
    body += bez((x + f * s * .28, y - s * .22), (x + f * s * .22, y + s * .12), (x - f * s * .20, y + s * .12), (x - f * s * .42, y - s * .10))
    c.poly(body, "#7C6A62", BLACK, s * .012)
    c.oval(x - f * s * .02, y - s * .24, s * .24, s * .13, "#A8958A", f * -.15)
    for i in range(6):          # barred flank
        q = x - f * s * (.16 - i * .066)
        c.line(bez((q, y - s * .20), (q + f * s * .035, y - s * .12), (q + f * s * .02, y - s * .03), (q - f * s * .03, y + s * .015)), BLACK, s * .020)
        c.line(bez((q + f * s * .022, y - s * .19), (q + f * s * .055, y - s * .12), (q + f * s * .04, y - s * .04), (q - f * s * .01, y + s * .01)), CREAM, s * .014)
    hx, hy = x + f * s * .27, y - s * .55
    c.line(bez((x + f * s * .16, y - s * .30), (x + f * s * .20, y - s * .42), (hx, y - s * .45), (hx, hy)), "#8E7B72", s * .17)
    c.oval(hx, hy, s * .105, c="#8E7B72")
    c.oval(hx + f * s * .035, hy + s * .035, s * .07, s * .085, CREAM)
    c.line(bez((hx - f * s * .07, hy - s * .03), (hx + f * s * .02, hy - s * .05), (hx - f * s * .02, hy + s * .17), (hx + f * s * .06, hy + s * .15)), BLACK, s * .028)
    c.poly([(hx + f * s * .08, hy - s * .035), (hx + f * s * .19, hy + s * .015), (hx + f * s * .08, hy + s * .035)], RED, CRIMSON, 1)
    c.oval(hx + f * s * .035, hy - s * .02, s * .026, c=RED)
    c.oval(hx + f * s * .035, hy - s * .02, s * .015, c=BLACK)
    for i in range(4):
        petal(c, x - f * s * .36, y - s * .13, math.pi * (0 if f < 0 else 1) + f * (-.12 + i * .13), s * .27, s * .08, "#5B463C", ORANGE)
    for k in (-.06, .06):
        c.line([(x + k * s, y + s * .06), (x + k * s, y + s * .22)], RED, s * .022)
        for j in (-1, 0, 1.4):
            c.line([(x + k * s, y + s * .22), (x + k * s + j * f * s * .05, y + s * .245)], RED, s * .016)


def tree(c, x, y, h):
    c.line([(x, y), (x + h * .03, y - h * .45)], "#5A3315", h * .06)
    rnd = random.Random(int(x * 7 + y))
    for i in range(26):
        a, r = rnd.random() * 6.28, rnd.random() ** .5 * h * .30
        c.oval(x + math.cos(a) * r, y - h * .66 + math.sin(a) * r * .9, h * .10, h * .08, mix(FOREST, LIME, i / 30))


# ---- cells ---------------------------------------------------------------------
def c_peacock(c):
    m = picture_frame(c, RED, TEAL, "#FFE27A")
    c.gradient(m, m, c.w - m, c.h - m, "#FFF2B0", ORANGE)
    for i in range(24):
        a = 2 * math.pi * i / 24
        c.poly([(256, 270), (256 + 400 * math.cos(a), 270 + 400 * math.sin(a)), (256 + 400 * math.cos(a + .13), 270 + 400 * math.sin(a + .13))], "#FFD75A")
    m = picture_edge(c, m, RED, TEAL)
    peacock(c, 256, 428, 355)
    for x, r in ((78, 34), (434, 34)):
        rose(c, x, 420, r)
        for a in (-2.4, -1.57, -.7):
            leaf(c, x, 390, a, 42)
    corner_fans(c, m, 62, RED, YELLOW)


def picture_edge(c, m, a, b):
    """Re-draw the frame over anything that spilled out of the field."""
    keep = c.im.crop((m * K, m * K, (c.w - m) * K, (c.h - m) * K))
    picture_frame(c, a, b, WHITE)
    c.im.paste(keep, (m * K, m * K))
    return m


def c_partridge(c):
    m = picture_frame(c, GREEN, ORANGE, SKY)
    c.gradient(m, m, c.w - m, 330, "#2C7FD0", "#CDEBF7")
    c.gradient(m, 330, c.w - m, c.h - m, "#79B83A", FOREST)
    for i, (x, h) in enumerate(((90, 90), (190, 130), (300, 105), (410, 140), (470, 80))):
        c.poly([(x - 110, 335), (x, 335 - h), (x + 110, 335)], mix("#6C7FC2", "#3F5599", i / 5))
        c.poly([(x - 24, 335 - h * .78), (x, 335 - h), (x + 24, 335 - h * .78), (x + 8, 335 - h * .84), (x - 6, 335 - h * .76)], WHITE)
    m = picture_edge(c, m, GREEN, ORANGE)
    partridge(c, 215, 400, 270, 1)
    for x, y, r in ((420, 408, 36), (455, 340, 24), (80, 440, 28)):
        vine(c, bez((x, 474), (x + 8, y + 40), (x - 10, y + 20), (x, y)), w=4, step=26, size=24, buds=None)
        rose(c, x, y, r, RED, ROSE)
    corner_fans(c, m, 46, PURPLE, PINK)


def c_landscape(c):
    m = picture_frame(c, BLUE, RED, SKY)
    c.gradient(m, m, c.w - m, 250, "#F2813A", "#FFE9A8")
    c.oval(256, 190, 46, c="#FFF6C8")
    c.oval(256, 190, 38, c="#FFDD3C")
    for i, (x, h, w) in enumerate(((70, 120, 120), (190, 80, 100), (330, 100, 120), (450, 150, 130))):
        c.poly([(x - w, 260), (x - 14, 260 - h), (x, 250 - h), (x + 20, 262 - h), (x + w, 260)], mix("#6B4FA0", "#3B6AB8", i / 3))
        c.poly([(x, 250 - h), (x + 20, 262 - h), (x + w * .55, 260 - h * .45), (x + 24, 260 - h * .60), (x + 6, 260 - h * .5)], "#E9EEF9")
    c.gradient(m, 258, c.w - m, 400, "#8FE0EE", "#1561B5")
    rnd = random.Random(5)
    for i in range(46):
        x, y = rnd.uniform(m, c.w - m - 50), rnd.uniform(264, 396)
        c.line([(x, y), (x + rnd.uniform(14, 46), y)], mix("#DFF8FF", SKY, rnd.random()), 1.4)
    c.poly([(m, 390), (150, 352), (270, 400), (c.w - m, 356), (c.w - m, c.h - m), (m, c.h - m)], "#3C9B3D")
    c.poly([(m, 430), (200, 402), (c.w - m, 432), (c.w - m, c.h - m), (m, c.h - m)], "#1F7431")
    m = picture_edge(c, m, BLUE, RED)
    # sail boat
    c.poly([(210, 318), (318, 318), (298, 342), (228, 342)], "#8A3B14", BLACK, 1.5)
    c.line([(262, 318), (262, 212)], "#5A3315", 4)
    c.poly([(267, 216), (267, 308), (322, 308)], WHITE, RED, 2)
    c.poly([(257, 226), (257, 308), (214, 308)], YELLOW, RED, 2)
    # hut and trees
    c.rect(368, 330, 436, 384, "#F3D9A0")
    c.poly([(356, 334), (402, 294), (448, 334)], RED, BLACK, 1.5)
    c.rect(392, 350, 412, 384, "#6A2E12")
    for x, h in ((92, 170), (140, 120), (462, 150)):
        tree(c, x, 404, h)
    for x, y in ((330, 120), (356, 108), (380, 126), (150, 110), (176, 122)):
        c.line([(x - 9, y - 4), (x, y), (x + 9, y - 5)], BLACK, 2)
    for i in range(11):
        flower(c, 54 + i * 40, 450 + (i % 2) * 14, 13, RED if i % 3 else PURPLE, YELLOW if i % 2 else ROSE, 6, WHITE, 1)


def c_bouquet(c):
    m = picture_frame(c, PURPLE, YELLOW, NAVY)
    c.gradient(m, m, c.w - m, c.h - m, "#1B3FA0", "#0B1545")
    for i in range(9):
        a = math.radians(-168 + 19.5 * i)
        p = bez((256, 380), (256 + math.cos(a) * 60, 330), (256 + math.cos(a) * 140, 250 + math.sin(a) * 60), (256 + math.cos(a) * 176, 262 + math.sin(a) * 172))
        vine(c, p, w=3.5, step=30, size=36, buds=(YELLOW, WHITE))
    c.poly(bez((196, 452), (150, 400), (238, 400), (214, 352)) + bez((298, 352), (274, 400), (362, 400), (316, 452)), "#D8901A", BLACK, 3)
    c.poly(bez((214, 446), (180, 404), (244, 400), (228, 356)) + bez((262, 356), (252, 400), (292, 404), (262, 446)), "#FFD45A")
    flower(c, 256, 412, 24, CRIMSON, PINK, 8)
    flower(c, 256, 116, 58, RED, "#FF9A5A", 10)
    flower(c, 128, 188, 50, "#B01568", ROSE, 8)
    flower(c, 384, 188, 50, "#B01568", ROSE, 8)
    rose(c, 256, 240, 62)
    flower(c, 92, 306, 40, ORANGE, YELLOW, 8, RED)
    flower(c, 420, 306, 40, ORANGE, YELLOW, 8, RED)
    rose(c, 172, 300, 40, "#A33A00", YELLOW)
    rose(c, 340, 300, 40, "#A33A00", YELLOW)
    corner_fans(c, m, 50, RED, YELLOW)


def c_crown(c):
    m = frame(c, [(6, BLACK), (16, YELLOW), (6, RED), (4, BLACK)])
    beads(c, 14, 24, 6, RED)
    c.gradient(m, m, c.w - m, c.h - m, "#D81E22", "#7A0A18")
    for i in range(36):
        a = math.pi * i / 36 * 1.0 + math.pi
        c.poly([(512, 470), (512 + 640 * math.cos(a), 470 + 640 * math.sin(a)), (512 + 640 * math.cos(a + .045), 470 + 640 * math.sin(a + .045))], "#EE5A1E")
    keep = c.im.crop((m * K, m * K, (c.w - m) * K, (c.h - m) * K))
    frame(c, [(6, BLACK), (16, YELLOW), (6, RED), (4, BLACK)])
    beads(c, 14, 24, 6, RED)
    c.im.paste(keep, (m * K, m * K))
    for f in (-1, 1):
        peacock(c, 512 + f * 330, 440, 300, -f)
        vine(c, bez((512 + f * 130, 470), (512 + f * 200, 300), (512 + f * 90, 170), (512 + f * 190, 60)), w=4, step=26, size=34)
        rose(c, 512 + f * 185, 60, 26, RED, YELLOW)
        rose(c, 512 + f * 175, 452, 28)
    c.oval(512, 262, 142, c=BLACK)
    c.oval(512, 262, 137, c=GOLD)
    c.oval(512, 262, 122, c=TEAL)
    for i in range(20):
        mirror(c, 512 + math.cos(i * math.pi / 10) * 128, 262 + math.sin(i * math.pi / 10) * 128, 7.5, 5, YELLOW)
    flower(c, 512, 262, 112, RED, YELLOW, 14, GREEN, 3)
    eye(c, 512, 440, 120, 0, "#7A4A12")
    for i in range(23):
        mirror(c, 50 + i * 42, 484, 9, 5)


def c_tailgate(c):
    m = frame(c, [(6, BLACK), (22, BLUE), (5, YELLOW), (4, BLACK), (5, WHITE)])
    beads(c, 17, 28, 7, YELLOW)
    beads(c, 17, 28, 3.4, RED)
    c.gradient(m, m, c.w - m, c.h - m, "#0B7A4A", "#063B2A")
    keep = Cell(420, 330)
    keep.gradient(0, 0, 420, 330, "#F6A23C", "#FFF1BE")
    for x, h in ((40, 150), (150, 210), (270, 170), (380, 220)):
        keep.poly([(x - 120, 250), (x, 250 - h), (x + 120, 250)], "#4F66B0")
        keep.poly([(x - 26, 250 - h * .78), (x, 250 - h), (x + 26, 250 - h * .78), (x, 250 - h * .70)], WHITE)
    keep.gradient(0, 245, 420, 330, "#49B9DE", "#1450A0")
    for i in range(30):
        q = (i * 97) % 400
        keep.line([(q, 252 + i * 2.5), (q + 34, 252 + i * 2.5)], "#C9F1FA", 1.5)
    partridge(keep, 205, 262, 190, 1)
    for x in (30, 385):
        tree(keep, x, 316, 170)
    mask = Image.new("L", keep.im.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, keep.im.width - 1, keep.im.height - 1), fill=255)
    c.oval(512, 262, 226, 180, BLACK)
    c.oval(512, 262, 221, 175, YELLOW)
    c.oval(512, 262, 213, 168, RED)
    c.im.paste(keep.im, (round((512 - 210) * K), round((262 - 165) * K)), mask)
    for i in range(34):
        a = 2 * math.pi * i / 34
        c.oval(512 + math.cos(a) * 217, 262 + math.sin(a) * 171.5, 4.2, c=WHITE)
    for f in (-1, 1):
        eye(c, 512 + f * 348, 150, 196, -f, BLUE)
        flower(c, 512 + f * 348, 300, 64, "#B01568", ROSE, 10)
        vine(c, bez((512 + f * 250, 462), (512 + f * 340, 400), (512 + f * 380, 480), (512 + f * 460, 400)), w=4, step=24, size=32)
        rose(c, 512 + f * 290, 428, 30, RED, YELLOW)
        rose(c, 512 + f * 420, 430, 30, RED, YELLOW)
        for y in (240, 366):
            mirror(c, 512 + f * 448, y, 15, 6)
            mirror(c, 512 + f * 252, y + 8, 11, 6)
    corner_fans(c, m, 66, RED, YELLOW)


def c_border_geo(c):
    c.rect(0, 0, c.w, c.h, BLACK)
    c.rect(0, 5, c.w, c.h - 5, YELLOW)
    c.rect(0, 13, c.w, c.h - 13, RED)
    for i in range(16):
        x = 32 + i * 64
        c.poly([(x - 32, 64), (x, 18), (x + 32, 64), (x, 110)], NAVY if i % 2 else FOREST)
        c.poly([(x - 24, 64), (x, 29), (x + 24, 64), (x, 99)], YELLOW)
        c.poly([(x - 17, 64), (x, 39), (x + 17, 64), (x, 89)], ORANGE if i % 2 else SKY)
        mirror(c, x, 64, 8, 4, WHITE)
        for y, s in ((16, 1), (112, -1)):
            c.poly([(x + 16, y), (x + 48, y), (x + 32, y + s * 22)], WHITE)
            c.poly([(x + 22, y), (x + 42, y), (x + 32, y + s * 14)], PINK)


def c_border_floral(c):
    c.gradient(0, 0, c.w, c.h, NAVY, BLUE)
    for y in (0, c.h - 14):
        c.rect(0, y, c.w, y + 14, YELLOW)
        for i in range(64):
            c.poly([(i * 16, y + 1), (i * 16 + 16, y + 1), (i * 16 + 8, y + 13)], RED)
    p = [(x, 64 + math.sin(x / 128 * math.pi) * 22) for x in range(0, c.w + 1, 8)]
    vine(c, p, LEAF, 4, 20, 30)
    for i in range(8):
        flower(c, 64 + i * 128, 64 + (12 if i % 2 else -12) * -1, 31, (RED, PURPLE, "#B01568", ORANGE)[i % 4], (YELLOW, ROSE, WHITE, YELLOW)[i % 4], 8)
        c.oval(i * 128, 64, 7, c=WHITE)
        c.oval(i * 128, 64, 4, c=RED)


def c_border_mirror(c):
    c.rect(0, 0, c.w, c.h, "#0E6B3C")
    for y in (0, c.h - 12):
        c.rect(0, y, c.w, y + 12, SILVER)
        for i in range(86):
            c.rect(i * 12, y, i * 12 + 6, y + 12, "#7F95A6")
    for i in range(16):
        x = 32 + i * 64
        if i % 2:
            mirror(c, x, 64, 23, 8, GOLD)
            for a in range(8):
                petal(c, x + math.cos(a * .785) * 26, 64 + math.sin(a * .785) * 26, a * .785, 13, 10, RED, YELLOW)
        else:
            c.poly([(x, 20), (x + 30, 64), (x, 108), (x - 30, 64)], RED, YELLOW, 3)
            flower(c, x, 64, 20, ORANGE, YELLOW, 8, BLUE, 1)


def c_border_scallop(c):
    """Hanging fringe: tassels under a braid (used as fringe and visor edge)."""
    c.rect(0, 0, c.w, c.h, CRIMSON)
    for i in range(32):
        x = 16 + i * 32
        col = (YELLOW, GREEN, WHITE, PINK)[i % 4]
        c.poly([(x - 16, 28), (x + 16, 28), (x + 13, 88), (x, 108), (x - 13, 88)], mix(col, BLACK, .35))
        c.poly([(x - 12, 28), (x + 12, 28), (x + 9, 84), (x, 100), (x - 9, 84)], col)
        c.oval(x, 58, 7, c=RED)
        c.oval(x, 58, 4, c=WHITE)
        c.line([(x, 104), (x, 126)], YELLOW, 3)
    c.rect(0, 0, c.w, 30, YELLOW)
    for i in range(64):
        c.poly([(i * 16, 4), (i * 16 + 8, 15), (i * 16, 26), (i * 16 - 8, 15)], BLUE if i % 2 else RED)


def c_door(c):
    """Carved and varnished wooden door leaf."""
    c.rect(0, 0, c.w, c.h, "#5A2C10")
    rnd = random.Random(3)
    for i in range(130):
        x = rnd.uniform(0, c.w)
        c.line([(x, 0), (x + rnd.uniform(-10, 10), c.h)], mix("#7A3F17", "#4A220B", rnd.random()), rnd.uniform(.6, 2.4))

    def raised(x0, y0, x1, y1):
        c.rect(x0 - 6, y0 - 6, x1 + 6, y1 + 6, "#2A1205")
        c.rect(x0, y0, x1, y1, "#C98A45")
        c.rect(x0 + 6, y0 + 6, x1, y1, "#6B3512")
        c.rect(x0 + 6, y0 + 6, x1 - 6, y1 - 6, "#9A5A24")
    raised(34, 34, 478, 330)
    raised(34, 366, 478, 478)
    lite, dark = "#E5AE62", "#4C230A"
    for a in range(16):
        petal(c, 256, 182, a * math.pi / 8, 128, 46, dark, lite)
    for a in range(8):
        petal(c, 256, 182, a * math.pi / 4 + .39, 74, 40, "#7A3F17", "#F2C67E")
    mirror(c, 256, 182, 22, 8)
    for f in (-1, 1):
        for g in (-1, 1):
            p = bez((256 + f * 150, 182 + g * 14), (256 + f * 210, 182 + g * 20), (256 + f * 206, 182 + g * 100), (256 + f * 120, 182 + g * 118))
            c.line(p, dark, 11)
            c.line([(x - 1, y - 2) for x, y in p], lite, 5)
            for q in (6, 12, 18, 24):
                petal(c, *p[q], math.atan2(g, f) + (q - 14) * .1, 30, 17, dark, lite)
    for i in range(6):
        x = 78 + i * 71
        for a in range(8):
            petal(c, x, 422, a * math.pi / 4, 38, 20, dark, lite)
        c.oval(x, 422, 7, c=GOLD)
    for x in range(20, 512, 24):
        for y in (13, 348, 498):
            c.oval(x, y, 5.5, c=dark)
            c.oval(x - .8, y - .8, 4, c=GOLD)


def c_mirrorwork(c):
    c.rect(0, 0, c.w, c.h, RED)
    cols = (NAVY, GREEN, PURPLE, ORANGE)
    for i in range(4):
        for j in range(4):
            x, y = 64 + i * 128, 64 + j * 128
            c.poly([(x, y - 64), (x + 64, y), (x, y + 64), (x - 64, y)], cols[(i + j) % 4], YELLOW, 5)
            for a in range(8):
                petal(c, x, y, a * math.pi / 4, 42, 21, CREAM if (i + j) % 2 else YELLOW, WHITE)
            mirror(c, x, y, 16, 8)
    for i in range(5):
        for j in range(5):
            mirror(c, i * 128, j * 128, 22, 6)
            for a in range(8):
                c.oval(i * 128 + math.cos(a * .785) * 36, j * 128 + math.sin(a * .785) * 36, 5, c=YELLOW)


def c_eyes(c):
    m = frame(c, [(5, BLACK), (12, YELLOW), (5, RED)])
    c.gradient(m, m, c.w - m, c.h - m, "#FBE7B2", "#F2A63B")
    eye(c, 146, 142, 190, .5, GREEN)
    eye(c, 366, 142, 190, -.5, GREEN)
    flower(c, 256, 72, 34, RED, YELLOW, 8)
    for x in (52, 256, 460):
        rose(c, x, 214, 20)


def c_mudflap(c):
    c.rect(0, 0, c.w, c.h, BLACK)
    c.rect(10, 10, c.w - 10, c.h - 10, YELLOW)
    c.rect(17, 17, c.w - 17, c.h - 17, BLACK)
    heart = []
    for i in range(48):
        t = 2 * math.pi * i / 48
        heart.append((128 + 5.4 * 16 * math.sin(t) ** 3, 150 - 5.4 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
    c.poly(heart, RED, WHITE, 5)
    eye(c, 128, 145, 104, 0, BLUE)
    flower(c, 128, 330, 66, ORANGE, YELLOW, 10, RED)
    for x in (56, 104, 152, 200):
        c.poly([(x - 18, 440), (x, 418), (x + 18, 440), (x, 480)], (RED, GREEN)[(x // 48) % 2], WHITE, 3)


def c_rosette(c):
    c.rect(0, 0, c.w, c.h, YELLOW)
    c.oval(128, 128, 122, c=RED)
    c.oval(128, 128, 112, c=NAVY)
    for i in range(24):
        c.oval(128 + math.cos(i * math.pi / 12) * 117, 128 + math.sin(i * math.pi / 12) * 117, 4.6, c=WHITE)
    flower(c, 128, 128, 106, RED, YELLOW, 12, GREEN, 3)


def c_crescent(c):
    """Red crescent on white for the ambulance."""
    c.rect(0, 0, c.w, c.h, WHITE)
    c.oval(128, 128, 122, c=RED)
    c.oval(128, 128, 112, c=WHITE)
    c.oval(118, 128, 82, c=RED)
    c.oval(148, 128, 68, c=WHITE)


def text(c, s, x, y, h, col, font="Arial Bold", spread=1.0, fit=None):
    path = f"/System/Library/Fonts/Supplemental/{font}.ttf"
    f = ImageFont.truetype(path, round(h * K * 1.38))
    b = f.getbbox(s)
    im = Image.new("L", (b[2] - b[0], b[3] - b[1]), 0)
    ImageDraw.Draw(im).text((-b[0], -b[1]), s, font=f, fill=255)
    w = min(im.width * spread * h * K / im.height, (fit or c.w * .9) * K)
    im = im.resize((round(w), round(h * K)), Image.LANCZOS)
    c.im.paste(Image.new("RGB", im.size, rgb(col)), (round(x * K - im.width / 2), round(y * K - im.height / 2)), im)


def c_police(c):
    c.rect(0, 0, c.w, c.h, "#12357F")
    text(c, "POLICE", c.w / 2, c.h / 2, 84, WHITE, spread=1.12)


def c_ambulance(c):
    c.rect(0, 0, c.w, c.h, WHITE)
    text(c, "AMBULANCE", c.w / 2, c.h / 2, 70, "#C4161C", spread=1.02)


def c_plate(c, s):
    c.rect(0, 0, c.w, c.h, BLACK)
    c.rect(4, 4, c.w - 4, c.h - 4, "#F5C21C")
    text(c, s, c.w / 2, c.h / 2 + 1, 38, BLACK)


def c_bus_band(c):
    c.rect(0, 0, c.w, c.h, "#F0EBDD")
    for off, col in ((0, RED), (34, YELLOW), (56, BLUE), (96, TEAL), (120, ORANGE)):
        p = [(x, 40 + off + 46 * math.sin(x / c.w * 2 * math.pi)) for x in range(0, c.w + 1, 16)]
        c.poly(p + [(x, y + (34 if off in (0, 56) else 16)) for x, y in p[::-1]], col)
    for i in range(8):
        flower(c, 64 + i * 128, 214, 26, (RED, BLUE)[i % 2], (YELLOW, SKY)[i % 2], 8)
        c.line([(i * 128 - 28, 214), (i * 128 + 28, 214)], GOLD, 4)
        c.oval(i * 128, 214, 7, c=RED)


def c_bumper(c):
    c.rect(0, 0, c.w, c.h, BLACK)
    c.rect(0, 8, c.w, c.h - 8, YELLOW)
    c.rect(0, 20, c.w, c.h - 20, RED)
    for i in range(-2, 12):
        c.poly([(i * 64, 236), (i * 64 + 32, 236), (i * 64 + 96, 190), (i * 64 + 64, 190)], WHITE)
    c.rect(0, 184, c.w, 192, YELLOW)
    text(c, "SAKRAND", c.w / 2, 104, 92, "#4A0710", spread=1.03)
    text(c, "SAKRAND", c.w / 2 - 4, 100, 92, YELLOW, spread=1.03)


def main():
    sheet = Image.new("RGB", (SIZE * K, SIZE * K), rgb(BLACK))
    for name, (x, y, w, h) in CELLS.items():
        if name == "plate_ambulance":
            continue        # shares the van plate
        c = Cell(w, h)
        if name.startswith("plate_"):
            c_plate(c, PLATES[name[6:]])
        else:
            globals()["c_" + name](c)
        sheet.paste(c.im, (x * K, y * K))
    sheet = sheet.resize((FINAL, FINAL), Image.LANCZOS)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    sheet = sheet.quantize(256, Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    sheet.save(OUT, optimize=True)
    print("wrote", OUT, sheet.size, os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
