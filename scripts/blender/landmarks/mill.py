"""LANDMARK_SugarMill: corrugated sheds, blue process tower, banded chimneys, gantry cranes over the cane yard.

Drive lanes: a 16 m lane runs from the gate (x = 0, y = 0) past the weighbridge to the cane yard (y 40..84),
with an 11 m lane round the yard and a second gate-side turning area in front of it.
"""
import math

from core import WHITE, Builder
from forms import Op, panel, text
from sitework import gable_shed, jitter, kerb, lamp, mast, run_wall, truss, water_tank, window

NAME, LOT, MAX = "LANDMARK_SugarMill", (210, 150), (24_000, 1_500)
PW, COR, MET, RUST = "M_PlasterWhite", "M_MetalCorrugated", "M_Metal", "M_MetalRust"
BLUE, BLUE_L, YEL, GRN = "#2f6fae", "#3f8fd0", "#e8ae22", "#6f9a63"
CREAM, SHEET, SHEET_D, BROWN = "#e8dfc6", "#efe6cc", "#b3a88f", "#7a4238"
CANE = ("#d8cf8a", "#c6b86c", "#a9a55a", "#b58a62")


# ---- process house ---------------------------------------------------------------
def process_tower(b, x, y):
    """Open steel frame of six levels with vessels, pipes, gratings and two small roofs."""
    b.part("Tower")
    xs, ys, lv, top = (-7.5, -2.5, 2.5, 7.5), (-5., 0., 5.), 5.2, 6
    with b.at(x, y):
        low = lambda i: 5 if i == 3 else top                    # the right bay stops one level lower
        for i, px in enumerate(xs):
            for py in ys:
                b.beam((px, py, 0), (px, py, lv * low(i) + (2.6 if i < 3 else 1.8)), .36, MET, BLUE)
        for k in range(1, top + 1):
            z = lv * k
            n = 4 if k <= 5 else 3
            for py in ys:
                b.beam((xs[0], py, z), (xs[n - 1], py, z), .26, MET, BLUE_L if k % 2 else BLUE, h=.4)
            for px in xs[:n]:
                b.beam((px, ys[0], z), (px, ys[2], z), .26, MET, BLUE, h=.4)
            if k < top:                                         # grating floors, one bay left open
                for i in range(n - 1):
                    if (i + k) % 3 == 0:
                        continue
                    a, c = xs[i], xs[i + 1]
                    b.quad((a, -5, z + .22), (c, -5, z + .22), (c, 5, z + .22), (a, 5, z + .22), RUST, "#9fa6ab")
                    b.quad((a, 5, z + .16), (c, 5, z + .16), (c, -5, z + .16), (a, -5, z + .16), RUST, "#6d7276")
            for py in (-5.2, 5.2):                              # hand rails
                for dz in (.6, 1.1):
                    b.beam((xs[0], py, z + dz), (xs[n - 1], py, z + dz), .06, MET, YEL if k % 2 else BLUE_L)
                for i in range(2 * n - 1):
                    px = xs[0] + 2.5 * i
                    b.beam((px, py, z), (px, py, z + 1.1), .06, MET, YEL if k % 2 else BLUE_L)
        for k in range(top):                                    # cross bracing
            for py in (-5., 5.):
                i = k % 3 if k < 5 else k % 2
                a, c = (xs[i], xs[i + 1]) if k % 2 else (xs[i + 1], xs[i])
                b.beam((a, py, lv * k), (c, py, lv * (k + 1)), .14, MET, BLUE_L)
                b.beam((c, py, lv * k), (a, py, lv * (k + 1)), .14, MET, BLUE_L)
            for px in (xs[0], xs[3] if k < 5 else xs[2]):
                a, c = (-5., 0.) if k % 2 else (0., 5.)
                b.beam((px, a, lv * k), (px, c, lv * (k + 1)), .14, MET, BLUE_L)
        # vessels and vertical pipes
        for px, py, z0, z1, r, col in ((-5, -2.3, 5.4, 14.5, 1.5, "#d6d2c6"), (0, -2.2, 10.6, 21., 1.7, "#b9b3a4"), (-5, 2.2, 16., 24.5, 1.6, "#cdbda0"),
                                       (-3.6, -1., 27., 31., 1.75, "#2f8fd0"), (5, -2., 5.4, 18., 1.25, "#c99c78"), (5, 2.4, 10.6, 25., 1.35, "#dcd8cc"),
                                       (0, 2.4, .8, 9.6, 1.9, "#8f9698")):
            b.lathe(px, py, z0, [(r * .35, -.7), (r, 0), (r, z1 - z0), (r * .6, z1 - z0 + .5), (0, z1 - z0 + .6)], 14, MET, col)
            for q in (.33, .66):
                b.lathe(px, py, z0 + (z1 - z0) * q, [(r, -.08), (r + .1, -.05), (r + .1, .05), (r, .08)], 14, MET, "#7a7f82")
        for px, py, z1, r, col in ((8.4, -3.8, 27.4, .42, "#efeae0"), (8.6, -2.4, 24., .3, "#c98d6a"), (8.5, 1.6, 25.6, .36, "#efeae0"), (-8.4, 3., 20.8, .3, "#d8d3c6")):
            s = 1 if px > 0 else -1
            b.tube([(px, py, 0), (px, py, z1 - .6), (px - s * .5, py, z1), (px - s * 3, py, z1)], r, MET, col, 8)
        for z, py, col in ((7.6, -5.9, "#efeae0"), (12.9, -5.8, "#c98d6a"), (18.1, 5.8, "#efeae0")):
            b.tube([(-9.6, py, z), (6., py, z), (6.6, py, z - .5), (6.6, py, z - 3.5)], .28, MET, col, 8)
        for (x0, x1, z, r) in ((-8.3, 3.3, lv * 6 + 2.6, 1.3), (1.8, 8.4, lv * 5 + 1.9, 1.0)):   # small sheet roofs
            sheet_roof(b, x0, x1, -5.9, 5.9, z, r)
        # lean-to annex at the foot of the tower
        b.box(-13.5, -8.8, 0, -7.7, 5, 6.2, MET, "#355f86", skip="bt")
        q = [(-14.2, -9.6, 6.2), (8.3, -9.6, 6.2), (8.3, -5.3, 8.4), (-14.2, -5.3, 8.4)]
        b.quad(*q, PW, "#cdb88f")
        b.quad(*[(a, c, z - .08) for a, c, z in q[::-1]], COR, "#6f6453")
        for i in range(6):
            b.beam((-13.8 + 4.4 * i, -9.4, 0), (-13.8 + 4.4 * i, -9.4, 6.1), .26, MET, BLUE)
        # zigzag stair on the back
        for k in range(5):
            a, c = (-7., 1.) if k % 2 else (1., -7.)
            for py in (5.7, 6.6):
                b.beam((a, py, lv * k), (c, py, lv * (k + 1)), .12, MET, YEL, h=.25)
                b.beam((a, py, lv * k + 1), (c, py, lv * (k + 1) + 1), .06, MET, YEL)
            V = [(a, 5.7, lv * k), (a, 6.6, lv * k), (c, 6.6, lv * (k + 1)), (c, 5.7, lv * (k + 1))]
            b.add(V + [(p, q_, z - .05) for p, q_, z in V], [(0, 1, 2, 3), (7, 6, 5, 4)] if a > c else [(3, 2, 1, 0), (4, 5, 6, 7)], RUST, "#a9adb0")
        b.hit(-13.8, -9.4, 0, 9., 6.8, 32.)


def sheet_roof(b, x0, x1, y0, y1, z, r, col="#e2d3b0"):
    ym = (y0 + y1) / 2
    q = [(x0, y0, z), (x1, y0, z), (x1, ym, z + r), (x0, ym, z + r), (x1, y1, z), (x0, y1, z)]
    b.add(q, [(0, 1, 2, 3), (3, 2, 4, 5)], PW, col)
    b.add([(a, c, d - .12) for a, c, d in q], [(3, 2, 1, 0), (5, 4, 2, 3)], COR, "#7f725c")


def chimney(b, x, y, h, r, bands, idx):
    """Tapered stack with painted bands, collar, ladder and a smoke marker."""
    n, prof = 18, []
    for i, (t, c) in enumerate(bands):
        rr = lambda q: r * (1 - .32 * q)
        prof += [(rr(t), h * t, c), (rr(bands[i + 1][0] if i + 1 < len(bands) else 1.), h * (bands[i + 1][0] if i + 1 < len(bands) else 1.), c)]
    prof += [(r * .74, h, "#8f3a34"), (r * .74, h + .5, "#5b2a26"), (r * .5, h + .5, "#241c1a"), (r * .48, h - 1.5, "#0f0d0d")]
    b.lathe(x, y, 0, prof, n, PW, WHITE)
    b.box(x - r * 1.35, y - r * 1.35, 0, x + r * 1.35, y + r * 1.35, 2.2, "M_BrickRed", "#d8c0b8")
    for s in (-.25, .25):
        b.beam((x + s, y - r * 1.02 - .1, 2.2), (x + s, y - r * .72 - .1, h - .6), .06, MET, "#6b6f72")
    for i in range(3):
        z = h * (.4 + .25 * i)
        rr = r * (1 - .32 * z / h)
        b.lathe(x, y, z, [(rr, 0), (rr + .6, 0), (rr + .6, .1), (rr, .1)], n, MET, "#8d6a5a")
        b.lathe(x, y, z + 1., [(rr + .58, 0), (rr + .62, .05), (rr + .58, .08)], n, MET, YEL)
    b.hit(x - r * 1.35, y - r * 1.35, 0, x + r * 1.35, y + r * 1.35, h)
    b.empty(f"FX_Smoke_{idx:02d}", x, y, h + .6)


def gantry(b, x0, x1, y, h=11., hy=4.2, trolley=.4):
    """Yellow double-girder crane on green lattice legs, spanning X; legs stand clear of the lanes."""
    for x in (x0, x1):
        for s in (-1, 1):
            mast(b, x, y + s * hy, 0, h, 1.5, 1.0, MET, GRN, 6, .17)
            b.box(x - .95, y + s * hy - .95, 0, x + .95, y + s * hy + .95, .5, "M_Concrete")
            b.hit(x - .95, y + s * hy - .95, 0, x + .95, y + s * hy + .95, h)
        b.box(x - .35, y - hy - 1., h, x + .35, y + hy + 1., h + .7, MET, GRN, skip="")
    for s in (-1, 1):
        b.box(x0 - 3.2, y + s * 1.5 - .3, h + .7, x1 + 3.2, y + s * 1.5 + .3, h + 1.9, MET, YEL, skip="")
        yy = y + s * 2.1                                         # walkway rail
        for dz in (2.3, 2.75):
            b.beam((x0 - 3, yy, h + dz), (x1 + 3, yy, h + dz), .06, MET, YEL)
        n = round((x1 - x0) / 4)
        for i in range(n + 1):
            px = x0 + (x1 - x0) * i / n
            b.beam((px, yy, h + 1.2), (px, yy, h + 2.75), .06, MET, YEL)
    xt = x0 + (x1 - x0) * trolley
    b.box(xt - 1.6, y - 1.9, h + 1.9, xt + 1.6, y + 1.9, h + 2.4, MET, "#c98d18", skip="")
    b.box(xt - 1.1, y - 1.2, h + 2.4, xt + .7, y + 1.2, h + 3.4, MET, "#b3541e")
    b.box(x0 + 1.4, y - 3.1, h - 1.9, x0 + 3.2, y - 1.6, h + .6, MET, YEL, skip="")
    b.quad((x0 + 1.5, y - 3.12, h - 1.2), (x0 + 3.1, y - 3.12, h - 1.2), (x0 + 3.1, y - 3.12, h - .1), (x0 + 1.5, y - 3.12, h - .1), "M_Glass")
    for dx in (-.5, .5):
        b.beam((xt + dx, y, h + 1.9), (xt + dx * .4, y, h - 3.5), .05, MET, "#333333")
    for k in range(6):                                           # cane grab
        a = math.tau * k / 6
        b.beam((xt, y, h - 3.5), (xt + 1.4 * math.cos(a), y + 1.4 * math.sin(a), h - 4.6), .14, RUST)
        b.beam((xt + 1.4 * math.cos(a), y + 1.4 * math.sin(a), h - 4.6), (xt + .6 * math.cos(a), y + .6 * math.sin(a), h - 5.9), .12, RUST)


def cane_heap(b, cx, cy, lx, ly, h, seed):
    """Loose heap of cut cane: lumpy mound with stalks lying over it."""
    nx, ny = 8, 5
    f = lambda u, v: h * max(0., (1 - abs(u) ** 3) * (1 - v * v)) ** .6
    at = lambda i, j: (cx + lx / 2 * (2 * i / nx - 1), cy + ly / 2 * (2 * j / ny - 1))
    V = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            edge = i in (0, nx) or j in (0, ny)
            k = seed * 97 + 13 * j + i
            px, py = at(i, j)
            V.append((px + (0 if edge else .5 * jitter(k)), py + (0 if edge else .4 * jitter(k, 2.)),
                      0 if edge else max(.3, f(2 * i / nx - 1, 2 * j / ny - 1) + .3 * jitter(k, 3.))))
    w = nx + 1
    F = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(ny) for i in range(nx)]
    b.add(V, F, "M_Fabric", cols=[CANE[(i * 7 + seed) % 4] for i in range(len(F))])
    for i in range(44):
        u, v = .92 * jitter(i + seed * 50), .86 * jitter(i + seed * 50, 2.)
        a, L = .5 * jitter(i + seed, 3.) + (0 if i % 4 else 1.2), 1.3 + .5 * jitter(i, 4.)
        px, py, pz = cx + u * lx / 2, cy + v * ly / 2, f(u, v) + .16
        dx, dy = L * math.cos(a), L * math.sin(a)
        dz = .25 * jitter(i + seed, 5.)
        A, B = (px - dx, py - dy, max(.05, pz - dz)), (px + dx, py + dy, max(.05, pz + dz))
        o = .07
        b.add([(A[0], A[1] - o, A[2]), (A[0], A[1] + o, A[2]), (A[0], A[1], A[2] + .13), (B[0], B[1] - o, B[2]), (B[0], B[1] + o, B[2]), (B[0], B[1], B[2] + .13)],
              [(0, 3, 5, 2), (4, 1, 2, 5)] if dx > 0 else [(3, 0, 2, 5), (1, 4, 5, 2)], "M_Fabric", CANE[i % 4])
    b.hit(cx - lx / 2 + .5, cy - ly / 2 + .5, 0, cx + lx / 2 - .5, cy + ly / 2 - .5, h * .8)


# ---- buildings --------------------------------------------------------------------
def big_shed(b, x0, x1, y0, y1, h, rise, bays, doors=()):
    """Long corrugated hall with slatted sides, steel posts, ridge monitor and roller doors."""
    gable_shed(b, x0, y0, x1, y1, h, rise, SHEET, "#dccfae", "x", over=.8, mat=PW, hit=True)
    L = x1 - x0
    for i in range(5):                                           # horizontal slat bands along both sides
        z = h * .36 + (h * .56) * i / 5
        for y, s in ((y0, -1), (y1, 1)):
            V = [(x0, y + s * .02, z + .62), (x1, y + s * .02, z + .62), (x1, y + s * .38, z), (x0, y + s * .38, z)]
            b.quad(*(V if s > 0 else V[::-1]), PW, CREAM if i % 2 else "#d3c8ab")
            U = [(x0, y + s * .36, z - .01), (x1, y + s * .36, z - .01), (x1, y + s * .02, z - .01), (x0, y + s * .02, z - .01)]
            b.quad(*(U if s > 0 else U[::-1]), PW, "#5d5648")
    for i in range(bays + 1):
        x = x0 + L * i / bays
        for y, s in ((y0, -1), (y1, 1)):
            a, c = sorted((y, y + s * .42))
            b.box(x - .16, a, 0, x + .16, c, h, MET, "#8f8a7c", skip="bt" + ("k" if s < 0 else "f"))
    b.box(x0 - .05, y0 - .06, 0, x1 + .05, y1 + .06, 1.3, "M_Brick", skip="bt")
    ym, hr = (y0 + y1) / 2, h + rise
    b.box(x0 + 5, ym - 1.6, hr - .7, x1 - 5, ym + 1.6, hr + .9, PW, SHEET_D, skip="bt")   # ridge monitor
    sheet_roof(b, x0 + 4.4, x1 - 4.4, ym - 2.4, ym + 2.4, hr + .9, .7)
    for x, w in doors:
        with b.at(x, y0):
            panel(b, Op(0, w, 0, h * .55, 0, "flat"), -.46, COR, "#6f8a93")
            b.box(-w / 2 - .25, -.6, 0, -w / 2, 0, h * .55 + .3, MET, YEL, skip="bk")
            b.box(w / 2, -.6, 0, w / 2 + .25, 0, h * .55 + .3, MET, YEL, skip="bk")
            b.box(-w / 2 - .25, -.6, h * .55, w / 2 + .25, 0, h * .55 + .35, MET, YEL, skip="k")
    for x, s in ((x0, -1), (x1, 1)):
        with b.at(x, ym, 0, 90 * s):
            panel(b, Op(0, 5., 0, 5., 0, "flat"), -.08, "M_Dark")
            b.box(-2.7, -.2, 0, -2.5, 0, 5.2, MET, YEL, skip="bk")
            b.box(2.5, -.2, 0, 2.7, 0, 5.2, MET, YEL, skip="bk")
            b.box(-2.7, -.2, 5., 2.7, 0, 5.25, MET, YEL, skip="k")
            for z in (h * .62, h * .78):
                b.quad((-6, -.03, z), (6, -.03, z), (6, -.03, z + .8), (-6, -.03, z + .8), "M_Glass")


def conveyor(b, p, q, w=2.2):
    """Covered truss conveyor on trestles, rising from p to q."""
    dx, dy, dz = q[0] - p[0], q[1] - p[1], q[2] - p[2]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L * w / 2, dx / L * w / 2
    truss(b, p, q, 1.8, MET, BLUE, max(6, round(L / 3)), .16, w)
    a = [(p[0] - nx, p[1] - ny, p[2] + .1), (q[0] - nx, q[1] - ny, q[2] + .1), (q[0] + nx, q[1] + ny, q[2] + .1), (p[0] + nx, p[1] + ny, p[2] + .1)]
    b.add(a + [(x, y, z - .1) for x, y, z in a], [(0, 1, 2, 3), (7, 6, 5, 4)], RUST, "#8a7a62")
    c = [(p[0] - nx * 1.2, p[1] - ny * 1.2, p[2] + 2.), (q[0] - nx * 1.2, q[1] - ny * 1.2, q[2] + 2.), (q[0], q[1], q[2] + 2.7), (p[0], p[1], p[2] + 2.7),
         (q[0] + nx * 1.2, q[1] + ny * 1.2, q[2] + 2.), (p[0] + nx * 1.2, p[1] + ny * 1.2, p[2] + 2.)]
    b.add(c, [(0, 1, 2, 3), (3, 2, 4, 5)], PW, "#cdb88f")
    b.add([(x, y, z - .08) for x, y, z in c], [(3, 2, 1, 0), (5, 4, 2, 3)], COR, "#7f725c")
    n = max(1, int(L // 11))
    for i in range(1, n + 1):
        t = i / (n + .35)
        x, y, z = p[0] + dx * t, p[1] + dy * t, p[2] + dz * t
        for s in (-1, 1):
            fx, fy = x + s * nx * 1.8, y + s * ny * 1.8
            b.beam((fx, fy, 0), (x + s * nx, y + s * ny, z), .24, MET, BLUE)
            b.hit(fx - .25, fy - .25, 0, fx + .25, fy + .25, 3.)
        b.beam((x - nx * 1.4, y - ny * 1.4, z * .5), (x + nx * 1.4, y + ny * 1.4, z * .5), .16, MET, BLUE)


def tank(b, x, y, r, h, col):
    b.lathe(x, y, 0, [(r + .3, 0, "#9b968a"), (r + .3, .3, "#9b968a"), (r, .3), (r, h), (r * .5, h + r * .16), (0, h + r * .22)], 22, MET, col)
    for i in range(1, 4):
        b.lathe(x, y, h * i / 4, [(r, -.06), (r + .07, 0), (r, .06)], 22, MET, "#8d9194")
    b.lathe(x, y, h + .9, [(r - .05, -.04), (r + .02, 0), (r - .05, .04)], 22, MET, YEL)
    for k in range(11):
        a = math.tau * k / 11
        b.beam((x + r * math.cos(a), y + r * math.sin(a), h), (x + r * math.cos(a), y + r * math.sin(a), h + .95), .05, MET, YEL)
    for s in (-.25, .25):
        b.beam((x + s, y - r - .15, .3), (x + s, y - r - .15, h + 1), .06, MET, YEL)
    b.hit(x - r, y - r, 0, x + r, y + r, h)


def pipe_rack(b, x0, x1, y, h=5.6):
    """Elevated pipe run on portal frames."""
    n = round((x1 - x0) / 8)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        for s in (-1.3, 1.3):
            b.beam((x, y + s, 0), (x, y + s, h + .8), .22, MET, BROWN)
            b.hit(x - .2, y + s - .2, 0, x + .2, y + s + .2, 3)
        for z in (h - .2, h + .8):
            b.beam((x, y - 1.5, z), (x, y + 1.5, z), .2, MET, BROWN)
    for dy, dz, r, c in ((-.9, .15, .26, "#e9e4d8"), (-.25, .1, .2, "#c98d6a"), (.4, .15, .26, "#cfd2d3"), (-.6, 1.2, .3, "#e9e4d8"), (.5, 1.12, .22, "#4f8fbf")):
        b.tube([(x0 - 1, y + dy, h + dz), (x1 + 1, y + dy, h + dz)], r, MET, c, 7)


def pylons(b, x, y):
    """Galvanised substation portal and a brown H-pole with insulators, as in the photograph."""
    for s in (-1, 1):
        mast(b, x + s * 6, y, 0, 13., 1.8, .9, MET, "#c5cacc", 8, .12)
        b.hit(x + s * 6 - .9, y - .9, 0, x + s * 6 + .9, y + .9, 13)
        b.beam((x + s * 6, y, 13.), (x + s * 6, y, 15.), .12, MET, "#c5cacc")
    truss(b, (x - 6, y, 11.4), (x + 6, y, 11.4), 1.2, MET, "#c5cacc", 9, .1, .8)
    hx = x + 17
    for s in (-1, 1):
        b.beam((hx + s * 2.4, y, 0), (hx + s * 2.4, y, 18.), .3, MET, BROWN)
        b.hit(hx + s * 2.4 - .25, y - .25, 0, hx + s * 2.4 + .25, y + .25, 16)
    for z in (16., 17.6):
        b.beam((hx - 5, y, z), (hx + 5, y, z), .24, MET, BROWN, caps=True)
    b.beam((hx - 2.4, y, 9), (hx + 2.4, y, 15), .16, MET, BROWN)
    b.beam((hx + 2.4, y, 9), (hx - 2.4, y, 15), .16, MET, BROWN)
    for i in range(3):
        xx = hx - 4.6 + 4.6 * i
        b.lathe(xx, y, 16.1, [(.1, 0), (.22, .2), (.08, .4), (.22, .6), (.06, .9)], 6, MET, "#5b2f27")
        A, B = (xx, y, 17.), (x - 6 + 6 * i, y, 12.8)            # sagging conductors
        pts = [(A[0] + (B[0] - A[0]) * t, y, A[2] + (B[2] - A[2]) * t - 4 * .7 * t * (1 - t)) for t in (0, .25, .5, .75, 1)]
        b.tube(pts, .025, MET, "#333333", 3)
    for i in range(3):                                           # transformers
        xx = x - 5 + 5 * i
        b.box(xx - 1.1, y + 3., .4, xx + 1.1, y + 4.8, 2.6, MET, "#8fa39b", hit=True)
        for k in range(5):
            b.box(xx - 1. + .46 * k, y + 2.6, .7, xx - .88 + .46 * k, y + 3., 2.4, MET, "#73867f", skip="k")
        b.lathe(xx, y + 3.9, 2.6, [(.12, 0), (.2, .25), (.08, .5), (.16, .7), (0, .95)], 6, MET, "#6b3a2c")


def plant(b):
    b.part("Sheds")
    big_shed(b, -78., -4., 96., 120., 9.5, 4.2, 12, ((-62, 5), (-22, 5)))
    big_shed(b, 4., 52., 92., 118., 8.4, 4.0, 8, ((14, 5), (40, 5)))
    big_shed(b, -52., 8., 124., 144., 11., 3.4, 9)
    b.box(-4., 100., 0, 4., 114., 7., PW, SHEET, skip="blr")
    # boiler house: tall rusty block between the chimneys
    b.box(56., 100., 0, 74., 118., 17., PW, "#c9b79a", hit=True)
    sheet_roof(b, 55.2, 74.8, 99., 119., 17., 3.)
    b.add([(55.99, 100, 17), (55.99, 109, 20), (55.99, 118, 17)], [(2, 1, 0)], PW, "#c9b79a")
    b.add([(74.01, 100, 17), (74.01, 109, 20), (74.01, 118, 17)], [(0, 1, 2)], PW, "#c9b79a")
    for k in range(3):
        b.box(55.8, 99.2, 5. + 4 * k, 74.2, 100., 5.2 + 4 * k, MET, BLUE, skip="k")
        for i in range(5):
            x = 57.5 + 3.4 * i
            b.quad((x, 99.95, 6. + 4 * k), (x + 2, 99.95, 6. + 4 * k), (x + 2, 99.95, 7.6 + 4 * k), (x, 99.95, 7.6 + 4 * k), "M_Glass" if (i + k) % 3 else "M_Dark")
    for x in (60., 66., 72.):
        b.tube([(x, 118, 13), (x, 121., 13), (x, 124., 10.), (x, 127., 10.)], .8, RUST, "#d8c3b0", 8)
    b.part("Stacks")
    rd, wh = "#c4473a", "#f1e9dd"
    chimney(b, 62., 130., 38., 2.1, [(0, "#ead2c2"), (.80, rd), (1., rd)][:2], 1)
    chimney(b, 84., 124., 42., 2.3, [(0, wh), (.38, rd), (.50, wh), (.62, rd), (.74, wh), (.86, rd)], 2)
    b.part("Site")
    tanks = ((-92., 104., 6., 9., "#d9dcdb"), (-92., 120., 6., 9., "#cfc9ba"), (-90., 135., 4.5, 7., "#b7c4c9"))
    for t in tanks:
        tank(b, *t)
    pipe_rack(b, -84., -56., 122.)
    pylons(b, 78., 100.)
    conveyor(b, (-40., 74., 2.2), (-40., 98., 12.5))
    conveyor(b, (28., 74., 2.2), (28., 95., 11.5))
    for x in (-40., 28.):                                        # cane feeder hoppers at the lane edge
        b.box(x - 4., 70., 0, x + 4., 75., 2.6, MET, BLUE, skip="bt", hit=True)
        b.quad((x - 4, 70, 1.2), (x + 4, 70, 1.2), (x + 4, 75, 1.2), (x - 4, 75, 1.2), RUST)


def yard(b):
    b.part("Yard")
    gantry(b, -66., -20., 60., trolley=.35)
    gantry(b, 20., 66., 60., trolley=.6)
    gantry(b, -66., -20., 74., 12.4, 3.4, .7)
    heaps = ((-54, 60, 17, 7.6, 3.4), (-34, 60, 17, 7.6, 3.0), (32, 60, 16, 7.6, 3.2), (52, 60, 17, 7.6, 3.6), (84, 58, 18, 10, 3.8), (-84, 58, 18, 10, 3.6), (84, 78, 16, 8, 2.8))
    for i, h in enumerate(heaps):
        cane_heap(b, *h, i + 1)
    for q in ((-8, 1, 8, 42), (-100, 38, 100, 51), (-14, 51, 14, 90), (-100, 83, 72, 91)):
        b.plane(*q, .025 + .004 * (q[1] % 3), "M_Dirt", "#e8dcc4", cell=15)
    for x in (-13., 13., -72., 72.):
        lamp(b, x, 50. if abs(x) < 20 else 52., 9., 1.4)
    # weighbridge beside the entrance lane, with cabin
    b.box(-6.9, 13., 0, -3.1, 29., .14, MET, "#6f7f8a", skip="b")
    for x in (-6.9, -3.25):
        b.box(x, 13., .14, x + .15, 29., .2, PW, YEL, skip="b")
    for k in range(7):
        b.box(-6.7, 14. + 2.2 * k, .14, -3.3, 14.1 + 2.2 * k, .16, MET, "#4d5a63", skip="b")
    b.box(-12.4, 18., 0, -8.2, 24., 3.1, PW, CREAM, hit=True)
    b.box(-12.9, 17.5, 3.1, -7.7, 24.5, 3.3, PW, "#2f6fae", skip="")
    with b.at(-8.2, 21., 0, 90):
        window(b, 0, 1.1, 2.6, 1.2, frame="#3a3d40")
        text(b, "WEIGH BRIDGE", 0, -.02, 2.62, .24, "#27406f", .02, bold=.02)
    # offices and workshop
    office(b, 22., 8., 46., 18.)
    gable_shed(b, -52., 8., -26., 20., 5., 2., "#c5d0cc", "#9db3b8", "x", hit=True)
    for x in (-46, -39, -32):
        with b.at(x, 8.):
            panel(b, Op(0, 4.4, 0, 3.8, 0, "flat"), -.04, "M_Dark")
            b.box(-2.3, -.12, 3.8, 2.3, 0, 4.1, MET, YEL, skip="k")
    text(b, "WORKSHOP", -39., 7.93, 4.3, .5, "#27406f", .03, bold=.02)


def office(b, x0, y0, x1, y1):
    b.box(x0, y0, 0, x1, y1, 7.2, PW, "#e2cfa2", hit=True)
    b.box(x0 - .8, y0 - .8, 7.2, x1 + .8, y1 + .8, 7.45, PW, "#b35a42", skip="")
    b.box(x0 - .5, y0 - .9, 3.5, x1 + .5, y0, 3.7, PW, "#b35a42", skip="k")
    cx = (x0 + x1) / 2
    with b.at(cx, y0):
        for f in (0, 1):
            for i in range(6):
                window(b, -10 + 4 * i, 1.1 + 3.6 * f, 1.8, 1.4, frame="#f3eee0")
        panel(b, Op(0, 1.8, 0, 2.5, 0, "flat"), -.05, "M_Wood")
        text(b, "ADMINISTRATION", 0, -.92, 3.78, .42, "#27406f", .03, bold=.02)
    water_tank(b, cx + 7, (y0 + y1) / 2, 7.45)


def frontage(b):
    b.part("Front")
    for a in ((-104.6, .6, -9., .6), (9., .6, 104.6, .6), (-104.6, .6, -104.6, 149.6), (104.6, .6, 104.6, 149.6), (-104.6, 149.6, 104.6, 149.6)):
        run_wall(b, *a, h=2.4, pitch=13)
    for s in (-1, 1):
        b.box(s * 8.6 - .6, 0, 0, s * 8.6 + .6, 1.2, 6.2, "M_BrickRed", "#e6cfc8", hit=True)
        b.box(s * 8.6 - .7, -.1, 6.2, s * 8.6 + .7, 1.3, 6.4, "M_Concrete", skip="")
        q = sorted((s * 8.0, s * 7.9))
        b.box(q[0], 1.2, .15, q[1], 8.4, 2.6, MET, "#2f6fae", skip="")
        for k in range(5):
            b.box(q[0] - .04, 1.4 + 1.7 * k, .15, q[1] + .04, 1.5 + 1.7 * k, 2.6, MET, YEL, skip="b")
        b.hit(q[0], 1.2, 0, q[1], 8.4, 2.6)
        kerb(b, s * 8.4, 9., s * 8.4, 36., ("#f2efe6", "#24272b"), 1.5)
    truss(b, (-8.6, .3, 6.4), (8.6, .3, 6.4), 1.7, MET, BLUE, 12, .12, .4)
    b.box(-7.2, .0, 6.5, 7.2, .08, 8., PW, "#f3f0e6", skip="")
    text(b, "SAKRAND SUGAR MILLS", 0, .0, 6.9, .76, "#1f4f96", .03, bold=.03)
    text(b, "CANE RECEIVING YARD", 13.5, .32, 1.5, .34, WHITE, .02, bold=.015)
    b.box(11.2, .32, 1., 15.8, .48, 2.3, PW, "#2f6fae", skip="")


def lod1(b):
    b.part("LOD1")
    for x0, x1, y0, y1, h, r in ((-78, -4, 96, 120, 9.5, 4.2), (4, 52, 92, 118, 8.4, 4.), (-52, 8, 124, 144, 11., 3.4), (56, 74, 100, 118, 17., 3.)):
        gable_shed(b, x0, y0, x1, y1, h, r, "#d9cfb2", "#dccfae", "x", mat=PW, hit=False)
    with b.at(-34., 90.):
        for px in (-7.5, -2.5, 2.5, 7.5):
            for py in (-5., 5.):
                b.beam((px, py, 0), (px, py, 32. if px < 5 else 28.), .5, MET, BLUE)
        for k in range(1, 7):
            for py in (-5., 5.):
                b.beam((-7.5, py, 5.2 * k), (7.5 if k < 6 else 2.5, py, 5.2 * k), .5, MET, BLUE)
                if k < 6:
                    b.beam((-7.5, py, 5.2 * k), (-2.5, py, 5.2 * k + 5.2), .3, MET, BLUE_L)
        for px, py, z0, z1, r, c in ((-4, -1, 5, 31, 1.8, "#8fa3ad"), (0, 1, 10, 24, 2., "#c9c2b2"), (5, 0, 0, 25, 1.7, "#c9a98f")):
            b.cyl(px, py, z0, z1, r, MET, c, n=6)
        sheet_roof(b, -8.3, 3.3, -5.9, 5.9, 33.8, 1.3)
        sheet_roof(b, 1.8, 8.4, -5.9, 5.9, 27.9, 1.)
        b.box(-13.5, -8.8, 0, 8, 5, 6.5, MET, "#355f86")
    rd, wh = "#c4473a", "#f1e9dd"
    b.lathe(62, 130, 0, [(2.1, 0, "#ead2c2"), (1.56, 30.4, rd), (1.5, 38.4, "#241c1a"), (0, 38.)], 8, PW)
    b.lathe(84, 124, 0, [(2.3, 0, wh), (2.02, 16, rd), (1.93, 21, wh), (1.84, 26, rd), (1.75, 31, wh), (1.66, 36, rd), (1.6, 42.4, "#241c1a"), (0, 42.)], 8, PW)
    for x0, x1, y, h, hy in ((-66, -20, 60, 11, 4.2), (20, 66, 60, 11, 4.2), (-66, -20, 74, 12.4, 3.4)):
        b.box(x0 - 3, y - 1.8, h + .6, x1 + 3, y + 1.8, h + 1.9, MET, YEL, skip="")
        for x in (x0, x1):
            for s in (-1, 1):
                b.box(x - .4, y + s * hy - .4, 0, x + .4, y + s * hy + .4, h + .6, MET, GRN, skip="bt")
    for x, y, lx, ly, h in ((-44, 60, 38, 7, 2.8), (42, 60, 38, 7, 3.), (84, 58, 18, 10, 3.2), (-84, 58, 18, 10, 3.), (84, 78, 16, 8, 2.4)):
        q = [(x - lx / 2, y - ly / 2, 0), (x + lx / 2, y - ly / 2, 0), (x + lx / 2, y + ly / 2, 0), (x - lx / 2, y + ly / 2, 0), (x - lx * .38, y, h), (x + lx * .38, y, h)]
        b.add(q, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)], "M_Fabric", CANE[1])
    for x, y, r, h in ((-92, 104, 6, 9), (-92, 120, 6, 9), (-90, 135, 4.5, 7)):
        b.lathe(x, y, 0, [(r, 0), (r, h), (0, h + 1)], 10, MET, "#d2d3cd")
    for x in (72, 84):
        b.beam((x, 100, 0), (x, 100, 14), .7, MET, "#c5cacc")
    b.beam((72, 100, 12), (84, 100, 12), .7, MET, "#c5cacc")
    for x in (92.6, 97.4):
        b.beam((x, 100, 0), (x, 100, 18), .35, MET, BROWN)
    for z in (16., 17.6):
        b.beam((90, 100, z), (100, 100, z), .3, MET, BROWN)
    for x in (-40, 28):
        b.beam((x, 74, 3), (x, 97, 13), 2.2, PW, "#cdb88f")
    b.box(22, 8, 0, 46, 18, 7.2, PW, "#e2cfa2")
    b.box(21.2, 7.2, 7.2, 46.8, 18.8, 7.45, PW, "#b35a42")
    gable_shed(b, -52, 8, -26, 20, 5, 2, "#c5d0cc", "#9db3b8", hit=False)
    b.box(-12.4, 18, 0, -8.2, 24, 3.3, PW, CREAM)
    b.box(-7.2, 0, 6.5, 7.2, .4, 8., PW, "#f3f0e6", skip="")
    for q in ((-104.6, .5, -9, .7), (9, .5, 104.6, .7), (-104.7, .6, -104.5, 149.6), (104.5, .6, 104.7, 149.6), (-104.6, 149.5, 104.6, 149.7)):
        b.box(*q[:2], 0, *q[2:], 2.5, "M_Brick")
    for s in (-1, 1):
        b.box(s * 8.6 - .6, 0, 0, s * 8.6 + .6, 1.2, 6.4, "M_BrickRed", "#e6cfc8")
    b.plane(-8, 1, 8, 42, .025, "M_Dirt", "#e8dcc4")
    b.plane(-100, 38, 100, 51, .03, "M_Dirt", "#e8dcc4")


def build():
    b = Builder(NAME)
    plant(b)
    process_tower(b, -34., 90.)
    yard(b)
    frontage(b)
    lod1(b)
    return b.finish(MAX, LOT)


VIEWS = [
    ("photo", (-16., 22., 5.), (-6., 90., 15.), 27, -30, "33-sakrand.jpg"),
    ("gate", (-9., -24., 3.2), (4., 40., 10.), 24, -30, None),
    ("yard", (0., 40., 6.), (-44., 64., 7.), 22, -40, None),
    ("aerial", (-120., -90., 85.), (0, 70., 5.), 30, -35, None),
    ("lod1_aerial", (-120., -90., 85.), (0, 70., 5.), 30, -35, None),
]
