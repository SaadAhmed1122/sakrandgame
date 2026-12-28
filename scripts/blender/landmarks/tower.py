"""LANDMARK_Tower1853: tapered red-tiled tower with yellow letters, emblem rings and a steel star."""
import math

from core import Builder
from forms import leaf, text
from sitework import bush

NAME, LOT, MAX = "LANDMARK_Tower1853", (9, 9), (3_000, 1_500)
CY, ZB, ZT, W0, W1 = 4.5, .9, 12.6, 1.36, 1.08      # centre, shaft bottom and top, half widths
YELLOW, CREAM = "#f0b81c", "#ece2c2"


def half(z):
    return W0 + (W1 - W0) * (z - ZB) / (ZT - ZB)


def shaft(b, rows=5):
    zs = [ZB + (ZT - ZB) * i / rows for i in range(rows + 1)]
    V = [(sx * half(z), CY + sy * half(z), z) for z in zs for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    b.add(V, [(4 * i + k, 4 * i + (k + 1) % 4, 4 * i + (k + 1) % 4 + 4, 4 * i + k + 4) for i in range(rows) for k in range(4)], "M_TileRed")


def emblem(b, z):
    """Cream ring with an abstract field-and-sun roundel."""
    y, n = -half(z - .7) - .02, 16
    at = lambda r, k, d=0.: (r * math.cos(math.tau * k / n), y - d, z + r * math.sin(math.tau * k / n))
    for k in range(n):
        b.quad(at(.70, k, .05), at(.70, k + 1, .05), at(.70, k + 1), at(.70, k), "M_PlasterWhite", CREAM)
        b.quad(at(.46, k, .05), at(.70, k, .05), at(.70, k + 1, .05), at(.46, k + 1, .05), "M_PlasterWhite", "#f4ecd2")
    b.add([at(.46, k, .02) for k in range(n)], [tuple(range(n))], "M_PlasterWhite", "#6d7436")
    b.add([at(.36, k, .03) for k in range(n)], [tuple(range(n))], "M_PlasterWhite", "#c9b45a")
    b.add([at(.36, k, .035) for k in range(n // 2, n + 1)], [tuple(range(n // 2 + 1))], "M_PlasterWhite", "#3f7f86")
    for i in range(5):
        leaf(b, 0, z + .02, math.pi * (i + 1) / 6, .28, .07, y - .035, "M_PlasterWhite", "#a3222b")


def star(b, z):
    """Open steel star on a railed base."""
    red = "#a8323a"
    w = .86
    for dz in (.12, .5):
        for k in range(4):
            c = [(-w, -w), (w, -w), (w, w), (-w, w)]
            b.beam((c[k][0], CY + c[k][1], z + dz), (c[(k + 1) % 4][0], CY + c[(k + 1) % 4][1], z + dz), .05, "M_Metal", red)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.beam((sx * w, CY + sy * w, z), (sx * w, CY + sy * w, z + .55), .06, "M_Metal", red)
    c = z + 1.45
    for y in (-.22, .22):
        P = [(r * math.sin(math.tau * k / 10), CY + y, c + r * math.cos(math.tau * k / 10)) for k, r in enumerate([1.05, .46] * 5)]
        for k in range(10):
            b.beam(P[k], P[(k + 1) % 10], .06, "M_Metal", red)
        for k in range(0, 10, 2):
            if y < 0:
                b.beam((0, CY + y, c), P[k], .035, "M_Metal", red)
            if y < 0:
                b.beam(P[k], (P[k][0], CY + .22, P[k][2]), .05, "M_Metal", red)
    for sx in (-1, 1):
        b.beam((sx * .62, CY, z), (sx * .62, CY, c - .5), .07, "M_Metal", red)


def build():
    b = Builder(NAME)
    b.box(-2.6, CY - 2.6, 0, 2.6, CY + 2.6, .35, "M_Concrete", "#d8d2c4", hit=True)
    b.box(-2.05, CY - 2.05, .35, 2.05, CY + 2.05, .62, "M_Concrete", "#e4ded0")
    b.box(-1.62, CY - 1.62, .62, 1.62, CY + 1.62, .92, "M_TileNavy", "#8f98a8")
    b.hit(-1.6, CY - 1.6, 0, 1.6, CY + 1.6, ZT)
    shaft(b)
    b.box(-W1 - .06, CY - W1 - .06, ZT, W1 + .06, CY + W1 + .06, ZT + .1, "M_PlasterWhite", CREAM, skip="")
    for deg in range(0, 360, 90):
        with b.at(0, CY, 0, deg):
            emblem(b, ZT - .92)
            for s in (-1, 1):                          # cream corner flourishes under the cap
                x = s * (W1 - .02)
                pts = [(x, -W1 - .05, ZT), (x, -half(ZT - .5) - .03, ZT - .55), (x - s * .5, -W1 - .05, ZT)]
                b.add(pts, [(0, 2, 1) if s > 0 else (0, 1, 2)], "M_PlasterWhite", CREAM)
            for i, ch in enumerate("SAKRAND"):
                z = ZT - 3.05 - .84 * i
                text(b, ch, 0, -half(z), z, .72, YELLOW, .035, wide=1.22, bold=.045, res=1 if deg % 180 else 2)
            z = ZT - 9.35
            text(b, "1853", 0, -half(z), z, .76, YELLOW, .035, wide=1.12, bold=.04, res=1 if deg % 180 else 2)
            for x in (3.2,):
                bush(b, x, -3.2, .55, .7, deg // 90 + (x > 0))
            for i in range(6):                          # striped kerb ring
                x = -4.2 + 8.4 * (i + .5) / 6
                b.box(x - .7, -4.3, 0, x + .7, -4.1, .22, "M_PlasterWhite", "#e8e4da" if i % 2 else "#2459a8", skip="blr")
            b.light(0, -2.4, .5)
    star(b, ZT + .1)
    b.part("LOD1")
    b.box(-2.6, CY - 2.6, 0, 2.6, CY + 2.6, .6, "M_Concrete", "#d8d2c4")
    shaft(b, 1)
    b.box(-W1, CY - W1, ZT - .05, W1, CY + W1, ZT + .1, "M_PlasterWhite", CREAM)
    for deg in range(0, 360, 90):
        with b.at(0, CY, 0, deg):
            n, y = 10, -half(ZT - 1.6) - .03
            for r, c, d in ((.7, "#f4ecd2", 0), (.46, "#6d7436", .02)):
                b.add([(r * math.cos(math.tau * k / n), y - d, ZT - .92 + r * math.sin(math.tau * k / n)) for k in range(n)], [tuple(range(n))], "M_PlasterWhite", c)
            for i, ch in enumerate("SAKRAND"):
                text(b, ch, 0, -half(ZT - 3.05 - .84 * i), ZT - 3.05 - .84 * i, .72, YELLOW, .035, wide=1.22, bold=.045, res=1) if deg % 180 == 0 else None
    c = ZT + 1.55
    P = [(r * math.sin(math.tau * k / 10), CY, c + r * math.cos(math.tau * k / 10)) for k, r in enumerate([1.05, .46] * 5)]
    for k in range(10):
        b.beam(P[k], P[(k + 1) % 10], .1, "M_Metal", "#a8323a")
    return b.finish(MAX, LOT)


VIEWS = [
    ("photo", (.6, -11., 1.6), (0, 4.5, 9.), 40, -25, "27-sakrand.jpg"),
    ("wide", (-9., -14., 1.8), (0, 4.5, 6.), 24, -35, None),
    ("lod1", (-9., -14., 1.8), (0, 4.5, 6.), 24, -35, None),
]
