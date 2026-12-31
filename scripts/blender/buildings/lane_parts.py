"""Fronts and details shared by the houses of the family's lane (lane_north.py, lane_south.py). Each house is drawn from x = 0."""
import math

from furnish import tube_light
from houses import block
from meshlib import shade
from parts import patch, pipe, steel_door, streaks, window

# RAW shows clay under fallen plaster; P is painted plaster and M sheet steel under paint, so both keep their colour.
P, RAW, C, M, PL, D, WD = "M_PlasterWhite", "M_Plaster", "M_Concrete", "M_Plastic", "M_Plastic", "M_Dark", "M_Wood"
WHITE, TAN, OLD, STEEL_BROWN = "#ece8de", "#cdb08a", "#b9ab98", "#4a3a34"


def house(b, w, d, h, col, holes=(), mat=P, parapet=.35, x=0):
    """Closed block with a pierced front; every hole needs something behind it. Returns nothing, adds its collider."""
    block(b, x, 0, x + w, d, h, mat, col, holes=holes, parapet=parapet, depth=.22)
    b.solid(x, 0, x + w, d, h)
    b.doors = [(x + h[0] - .06, x + h[1] + .06) for h in holes if h[2] < 1.0]   # worn() keeps them clean


def quad(b, x0, x1, z0, z1, y, mat, col, far=False):
    with (b.both() if far else b.lod0()):
        b.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], mat, col)


def diamond(b, x, z, rx, rz, y, mat, col, far=False):
    with (b.both() if far else b.lod0()):
        b.face([(x, y, z - rz), (x + rx, y, z), (x, y, z + rz), (x - rx, y, z)], mat, col)


def disc(b, x, z, r, y, mat, col, n=8):
    b.face([(x + r * math.cos(math.tau * i / n), y, z + r * math.sin(math.tau * i / n)) for i in range(n)], mat, col)


def gate(b, x0, x1, z0, z1, col, trim=None, y=.16, ribs=4, badge=None):
    """Sheet steel gate or door inside its opening. badge: colour of a diamond on each leaf."""
    steel_door(b, x0, x1, z0, z1, y, M, col, trim, ribs=ribs)
    if badge:
        q, r = (x1 - x0) / 4, min(.2, (x1 - x0) / 7)
        for x in (x0 + q, x1 - q):
            diamond(b, x, z0 + (z1 - z0) * .45, r, r, y - .055, M, badge)
            diamond(b, x, z0 + (z1 - z0) * .45, r * .45, r * .45, y - .06, M, col)


def leaf(b, x0, x1, z0, z1, col, y=.16, badge=None, mat=M):
    """Single flat door."""
    quad(b, x0, x1, z0, z1, y, mat, col, far=True)
    for x in (x0 + .05, x1 - .05):
        b.bar((x, y - .03, z0), (x, y - .03, z1), .09, mat, shade(col, .75), .03)
    for z in (z0 + .05, (z0 + z1) / 2, z1 - .05):
        b.bar((x0, y - .035, z), (x1, y - .035, z), .09, mat, shade(col, .75))
    b.box(x1 - .2, y - .08, (z0 + z1) / 2 + .1, x1 - .1, y - .035, (z0 + z1) / 2 + .22, M, .35, skip="b")
    if badge:
        m = (x0 + x1) / 2
        diamond(b, m, z0 + (z1 - z0) * .55, .2, .2, y - .045, mat, badge)
        diamond(b, m, z0 + (z1 - z0) * .55, .09, .09, y - .05, mat, col)


def scroll_door(b, x0, x1, z0, z1, y=.16, col="#3d4a4c", trim="#7d8a86"):
    """Black steel door with a raised pattern of diamonds."""
    leaf(b, x0, x1, z0, z1, col, y)
    m, h = (x0 + x1) / 2, z1 - z0
    for k, r in ((.2, .13), (.42, .2), (.64, .2), (.84, .13)):
        diamond(b, m, z0 + h * k, r, r * 1.35, y - .045, M, trim)
        diamond(b, m, z0 + h * k, r * .7, r * .95, y - .05, M, col)
        for s in (-1, 1):
            diamond(b, m + s * (x1 - x0) * .33, z0 + h * k, .06, .12, y - .045, M, trim)


def roller(b, x0, x1, z0, z1, col, up=0.0, y=.16, box=.32, hood=None):
    """Roller shutter with the sheet box that hangs in front of the wall above it."""
    zb = z0 + (z1 - z0) * up
    n = max(4, round((z1 - zb) / .115))
    lit, dim = shade(col, 1.0), shade(col, .62)
    for i in range(n):
        a, c = zb + (z1 - zb) * i / n, zb + (z1 - zb) * (i + 1) / n
        b.face([(x0, y, a), (x1, y, a), (x1, y, c), (x0, y, c)], PL, [dim, dim, lit, lit])
    with b.lod1():
        b.face([(x0, y, zb), (x1, y, zb), (x1, y, z1), (x0, y, z1)], PL, shade(col, .85))
    b.box(x0, y - .05, zb, x1, y, zb + .08, PL, shade(col, .5), skip="blr")
    for x in (x0, x1 - .06):
        b.box(x, y - .07, z0, x + .06, y, z1, PL, shade(col, .55), skip="btd")
    with b.both():
        b.box(x0 - .1, -.24, z1 - .04, x1 + .1, 0, z1 + box, PL, shade(hood or col, .85), skip="b")


def steps(b, x0, x1, top, n=2, run=.3, col=1.0):
    """Doorsteps in front of the wall, low enough to be walked up."""
    for i in range(n):
        with b.both():
            b.box(x0 - .06 * i, -run * (i + 1), 0, x1 + .06 * i, -run * i, top * (n - i) / (n + 1), C, col, skip="bd")
    b.solid(x0, -run * n, x1, 0, top * n / (n + 1))


def vent(b, x, z, w=.5, h=.34, y=0, cell=.13):
    """Pierced block of a ventilator."""
    quad(b, x - w / 2, x + w / 2, z - h / 2, z + h / 2, y - .012, D, 1.0, far=True)
    for i in range(int(w / cell) + 1):
        b.bar((x - w / 2 + i * cell, y - .03, z - h / 2), (x - w / 2 + i * cell, y - .03, z + h / 2), .035, C, 1.15)
    for i in range(int(h / cell) + 1):
        b.bar((x - w / 2, y - .034, z - h / 2 + i * cell), (x + w / 2, y - .034, z - h / 2 + i * cell), .035, C, 1.15)


def worn(b, w, h, col, spots, bare=C, damp=.9, x=0, mat=P):
    """Age of a plastered wall: bare spots [(x, z, w, h)], a damp foot and rain marks."""
    for px, pz, pw, ph in spots:
        patch(b, x + px, pz, pw, ph, 0, bare, .85)
    if damp:
        n, foot, top = max(3, round(w / .45)), shade(col, .5), shade(col, .8)
        rise = [damp * (.5 + .5 * b.rng.random()) for _ in range(n + 1)]
        for i in range(n):
            a, c = x + w * i / n, x + w * (i + 1) / n
            for q, r in clear(a, c, b.doors):
                z = [rise[i] + (rise[i + 1] - rise[i]) * (p - a) / (c - a) for p in (q, r)]
                b.face([(q, -.006, 0), (r, -.006, 0), (r, -.006, z[1]), (q, -.006, z[0])], mat, [foot, foot, top, top])
    streaks(b, x + .2, x + w - .2, h - .1, 0, mat, col, max(2, round(w / 1.3)), .5)


def clear(a, c, doors):
    """The parts of the stretch a..c that lie beside the doors."""
    parts = [(a, c)]
    for d0, d1 in doors:
        parts = [p for q, r in parts for p in ((q, min(r, d0)), (max(q, d1), r)) if p[1] - p[0] > .02]
    return parts


def small_window(b, x, z, w=.55, h=.6, col="#7a2f22"):
    """Little window on the face of a wall."""
    with b.both():
        b.face([(x - w / 2, -.012, z - h / 2), (x + w / 2, -.012, z - h / 2), (x + w / 2, -.012, z + h / 2), (x - w / 2, -.012, z + h / 2)], "M_Glass")
    for a, c in (((x - w / 2, z), (x + w / 2, z)), ((x - w / 2, z - h / 2), (x + w / 2, z - h / 2)), ((x - w / 2, z + h / 2), (x + w / 2, z + h / 2))):
        b.bar((a[0], -.03, a[1]), (c[0], -.03, c[1]), .06, WD, col)
    for px in (x - w / 2, x, x + w / 2):
        b.bar((px, -.032, z - h / 2), (px, -.032, z + h / 2), .06, WD, col)


def set_window(b, x0, x1, z0, z1, curtain=None, col="#3b3230", bars=5):
    window(b, x0, x1, z0, z1, .15, fcol=col, bars=bars, curtain=curtain)


def tube(b, x, z, y=-.05, fx=True):
    tube_light(b, x, y, z, .9, fx=fx)


def down_pipe(b, x, z1, col="#8f8a80"):
    pipe(b, (x, -.08, 0), (x, -.08, z1), .05, PL, col, 5)
