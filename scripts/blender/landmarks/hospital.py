"""LANDMARK_CivilHospital: terracotta block with a pillared veranda and ramp, emergency bay, OPD wing."""
import math

from core import WHITE, Builder
from forms import Op, balustrade, lo_arch, panel, text, wall
from sitework import bush, hedge, jitter, kerb, lamp, run_wall, water_tank, window

NAME, LOT, MAX = "LANDMARK_CivilHospital", (60, 40), (14_000, 1_500)
PW, CON = "M_PlasterWhite", "M_Concrete"
TERRA, TERRA_D, CREAM = "#cf7d5e", "#a95c43", "#e8dfca"
BLUE, RED = "#25409a", "#e2202a"
X0, X1, YV, YF, YB, H = -20., 12., 15.6, 19.2, 33., 4.3     # main block; veranda front, wall face, back


def curtain_window(b, x, z=1.15, w=1.7, h=1.5, y=0.):
    """Window with the blue printed curtains of the photograph and a projecting surround."""
    window(b, x, z, w, h, y, frame="#2b3a44", glass="M_Fabric", col="#2f86a6")
    for k in range(5):
        xx = x - w / 2 + w * (k + .5) / 5
        b.quad((xx - .05, y - .016, z), (xx + .05, y - .016, z), (xx + .05, y - .016, z + h), (xx - .05, y - .016, z + h), "M_Fabric", "#7cc3d6")
    b.box(x - w / 2 - .25, y - .35, z + h + .12, x + w / 2 + .25, y, z + h + .3, PW, TERRA, skip="k")


def main_block(b):
    b.part("Main")
    w = X1 - X0
    cx = (X0 + X1) / 2
    with b.at(cx, YF):
        ops = [Op(-3.2, 2.4, 0, 2.6, 0, "flat"), Op(9., 1.4, 0, 2.4, 0, "flat")]
        wall(b, -w / 2, w / 2, 0, H, PW, TERRA, t=.3, ops=ops, ends=False, hit=False)
        for o in ops:                                       # lit entrance hall and a side door
            b.quad(*[(x, 1.6, z) for x, z in ((o.cx - 1.6, 0), (o.cx + 1.6, 0), (o.cx + 1.6, 3), (o.cx - 1.6, 3))], PW, "#e9e2b8")
            for s in (-1, 1):
                q = [(o.cx + s * o.w / 2, .3, 0), (o.cx + s * o.w / 2, 1.6, 0), (o.cx + s * o.w / 2, 1.6, 2.6), (o.cx + s * o.w / 2, .3, 2.6)]
                b.quad(*(q if s < 0 else q[::-1]), PW, "#d9d29c")
        b.quad((-4.1, 1.56, 1.2), (-2.6, 1.56, 1.2), (-2.6, 1.56, 2.2), (-4.1, 1.56, 2.2), PW, "#1f7a4a")
        for k in range(6):                                  # folding grille pushed aside
            b.box(-2.3 + .07 * k, -.02, 0, -2.27 + .07 * k, .03, 2.6, "M_Metal", "#4b5054", skip="tbk")
        for x in (-13.2, -9.6, 1.2, 5., 12.6):
            curtain_window(b, x)
        b.box(-w / 2, -.05, .0, w / 2, 0, .75, PW, TERRA_D, skip="kb")
    for s, x in ((-1, X0), (1, X1)):
        with b.at(x, (YF + YB) / 2, 0, 90 * s):
            hl = (YB - YF) / 2
            wall(b, -hl, hl, 0, H, PW, TERRA, t=.3, ends=False, hit=False)
            for q in (-4.2, 0, 4.2):
                window(b, q, 1.2, 1.5, 1.4, frame=CREAM, bars=3)
    with b.at(cx, YB, 0, 180):
        wall(b, -w / 2, w / 2, 0, H, PW, TERRA, t=.3, ends=False, hit=False)
        for i in range(8):
            window(b, -w / 2 + 2 + 4 * i, 1.4, 1.3, 1.2, frame=CREAM, bars=3)
    b.quad((X0, YF, H - .05), (X1, YF, H - .05), (X1, YB, H - .05), (X0, YB, H - .05), "M_Roof")
    for q in ((X0 - .05, YF - .05, X1 + .05, YF + .2), (X0 - .05, YB - .2, X1 + .05, YB + .05), (X0 - .05, YF, X0 + .2, YB), (X1 - .2, YF, X1 + .05, YB)):
        b.box(*q[:2], H, *q[2:], H + .7, PW, TERRA)
        b.box(q[0] - .04, q[1] - .04, H + .7, q[2] + .04, q[3] + .04, H + .8, PW, CREAM)
    b.hit(X0, YF, 0, X1, YB, H + .8)
    veranda(b)
    b.box(-13., 26., H, -9., 30., H + 2.6, PW, CREAM)        # stair head
    for x in (-5., -3., 6.):
        water_tank(b, x, 27.5, H + .4)
        b.box(x - .8, 26.7, H - .05, x + .8, 28.3, H + .4, CON)


def veranda(b):
    """Deep slab on square pillars with projecting beam ends, ramp, blue rail and scroll-work screen."""
    zs = 3.45
    b.box(X0, YV - .2, zs, X1, YF, zs + .22, PW, "#efe9dc", skip="k")
    b.box(X0 - .1, YV - .45, zs + .1, X1 + .1, YV - .2, zs + .62, PW, TERRA, skip="")
    n = 8
    for i in range(n + 1):
        x = X0 + .3 + (X1 - X0 - .6) * i / n
        b.box(x - .22, YV - .2, 0, x + .22, YV + .24, zs, PW, TERRA, hit=True)
        b.box(x - .27, YV - .25, 0, x + .27, YV + .29, .35, PW, TERRA_D)
    for i in range(2 * n + 1):                               # beam ends over the fascia
        x = X0 + .3 + (X1 - X0 - .6) * i / (2 * n)
        b.box(x - .16, YV - .95, zs + .2, x + .16, YV - .45, zs + .52, PW, TERRA, skip="k")
        b.quad((x - .16, YV - .95, zs + .195), (x - .16, YV - .45, zs + .195), (x + .16, YV - .45, zs + .195), (x + .16, YV - .95, zs + .195), PW, CREAM)
    b.box(X0, YV - .1, 0, X1, YF, .15, CON, "#d6cdbf")
    # railings between pillars, open at the two entrances
    step = (X1 - X0 - .6) / n
    for i in range(n):
        xa, xb = X0 + .52 + step * i, X0 + .08 + step * (i + 1)
        if i in (3, 6):
            continue
        b.box(xa, YV - .03, .15, xb, YV + .05, .4, PW, TERRA_D, skip="b")
        b.box(xa, YV - .04, 1.08, xb, YV + .04, 1.15, "M_Metal", BLUE, skip="")
        m = 5
        for k in range(m):                                   # white wrought-iron scrolls
            x = xa + (xb - xa) * (k + .5) / m
            r = (xb - xa) / m * .46
            pts = [(x + r * (1 - .13 * j) * math.cos(3.6 - .95 * j), YV, .75 + .31 * (1 - .13 * j) * math.sin(3.6 - .95 * j)) for j in range(7)]
            b.tube(pts, .014, "M_Metal", "#f0f0ec", 3)
            b.tube([(2 * x - p[0], p[1] + .01, 1.5 - p[2]) for p in pts], .014, "M_Metal", "#f0f0ec", 3)
        b.hit(xa, YV - .05, 0, xb, YV + .05, 1.15)
    for i, x in enumerate((-15., -7.2, .6, 8.4)):
        b.lathe(x, 17.4, zs - .05, [(0, 0), (.13, 0), (.13, .05)][::1], 8, "M_Emissive", "#fff0cf")
        b.light(x, 17.4, zs - .15)
    # red light strip on the fascia, near the emergency end
    b.box(3.2, YV - 1., zs + .66, 11.6, YV - .94, zs + .72, "M_Emissive", RED, skip="")
    # ramp up to the entrance
    r0, r1 = -7.6 + .4, -3.9
    b.add([(r0, YV - 1.2, .02), (r1, YV - 1.2, .02), (r1, YV - .1, .16), (r0, YV - .1, .16)], [(0, 1, 2, 3)], CON, "#c9c0b0")
    # sign board on the parapet
    b.box(-11.4, YF - .2, H + .55, 3.4, YF - .02, H + 2.0, PW, "#f4f2ea", skip="")
    b.box(-11.5, YF - .16, H + .47, 3.5, YF - .04, H + 2.08, PW, "#1f6b4f", skip="")
    text(b, "CIVIL HOSPITAL SAKRAND", -3.4, YF - .2, H + 1.05, .72, "#14613f", .03, bold=.03)
    crescent(b, -10.6, YF - .22, H + 1.28)
    b.box(5.4, YF - .16, H + .5, 9.4, YF - .02, H + 1.56, PW, "#1f6b4f", skip="")
    text(b, "OPEN 24 HOURS", 7.4, YF - .16, H + .85, .36, "#f5f2ea", .03, bold=.02)


def crescent(b, x, y, z, r=.42):
    """Red crescent roundel."""
    P = [(x + r * math.cos(a), z + r * math.sin(a)) for a in [math.radians(40 + 25.5 * k) for k in range(12)]]
    Q = [(x + r * .3 + r * .78 * math.cos(a), z + r * .2 + r * .78 * math.sin(a)) for a in [math.radians(60 + 21.4 * k) for k in range(12)]]
    b.add([(a, y, c) for a, c in P + Q], [(k, k + 1, k + 13, k + 12) for k in range(11)], "M_Lettering", RED)


def emergency(b):
    """Projecting emergency bay: canopy for ambulances, red letters, marked parking."""
    b.part("Emergency")
    x0, x1, y0, hh = 13.4, 28.8, 14.6, 4.9
    cx, w = (x0 + x1) / 2, x1 - x0
    with b.at(cx, y0 + 5.):
        o = Op(0, 3., 0, 2.7, 0, "flat")
        wall(b, -w / 2, w / 2, 0, hh, PW, CREAM, t=.3, ops=[o], ends=False, hit=False)
        panel(b, o, .2, "M_Glass")
        for x in (-1.5, -.02, 1.46):
            b.box(x, .1, 0, x + .06, .2, 2.7, "M_Metal", "#c9ccce", skip="kb")
        b.box(-1.5, .1, 2.1, 1.5, .2, 2.16, "M_Metal", "#c9ccce", skip="k")
        for x in (-5.2, 5.2):
            curtain_window(b, x)
        b.box(-w / 2, -.04, 0, w / 2, 0, .7, PW, TERRA_D, skip="kb")
    for s, x in ((-1, x0), (1, x1)):
        with b.at(x, (y0 + 5 + YB) / 2, 0, 90 * s):
            hl = (YB - y0 - 5) / 2
            wall(b, -hl, hl, 0, hh, PW, CREAM, t=.3, ends=False, hit=False)
            for q in (-3.5, 0, 3.5):
                window(b, q, 1.2, 1.4, 1.4, frame=TERRA_D, bars=3)
    with b.at(cx, YB, 0, 180):
        wall(b, -w / 2, w / 2, 0, hh, PW, CREAM, t=.3, ends=False, hit=False)
    b.quad((x0, y0 + 5, hh - .05), (x1, y0 + 5, hh - .05), (x1, YB, hh - .05), (x0, YB, hh - .05), "M_Roof")
    b.box(x0 - .1, y0 + 4.9, hh, x1 + .1, y0 + 5.2, hh + .5, PW, TERRA)
    b.hit(x0, y0 + 5, 0, x1, YB, hh)
    b.box(X1, YF + .5, 0, x0, YB - 1, H, PW, TERRA, skip="blr", hit=True)
    # canopy
    b.box(cx - 5.4, y0 - 1.2, 3.7, cx + 5.4, y0 + 5., 4.25, PW, "#f1eee6", skip="k")
    b.box(cx - 5.45, y0 - 1.25, 3.8, cx + 5.45, y0 + 5., 4.15, PW, "#c22a2e", skip="ktb")
    text(b, "EMERGENCY", cx, y0 - 1.25, 3.86, .24, WHITE, .02, bold=.03, space=1.25)
    b.box(cx - 2.8, y0 - 1.1, 4.25, cx + 2.8, y0 - .95, 5.25, PW, "#f6f4ee", skip="")
    text(b, "EMERGENCY", cx, y0 - 1.1, 4.5, .52, RED, .03, bold=.03)
    for sx in (-1, 1):
        b.box(cx + sx * 4.9 - .22, y0 - .9, 0, cx + sx * 4.9 + .22, y0 - .46, 3.7, PW, TERRA, hit=True)
    b.box(cx - 5.3, y0 - 1.32, 4.18, cx + 5.3, y0 - 1.26, 4.24, "M_Emissive", RED, skip="")
    for x in (cx - 2.6, cx + 2.6):
        b.box(x - .5, y0 + 1.6, 3.64, x + .5, y0 + 1.72, 3.7, "M_Emissive", "#eef4ff", skip="t")
        b.light(x, y0 + 1.6, 3.5)
    # two marked ambulance bays
    b.quad((cx - 7.4, 5., .025), (cx + 7.2, 5., .025), (cx + 7.2, y0 + 5, .025), (cx - 7.4, y0 + 5, .025), "M_Asphalt", "#d9d4cb")
    for x in (cx - 3.9, cx, cx + 3.9):
        b.quad((x - .07, y0 - 6.6, .035), (x + .07, y0 - 6.6, .035), (x + .07, y0 - 1.4, .035), (x - .07, y0 - 1.4, .035), "M_Lettering", "#f0e9d2")
    for x in (cx - 1.95, cx + 1.95):
        for s in (.9, .28):
            b.quad((x - s, y0 - 4.3 - (.28 if s > .5 else .9), .04), (x + s, y0 - 4.3 - (.28 if s > .5 else .9), .04),
                   (x + s, y0 - 4.3 + (.28 if s > .5 else .9), .04), (x - s, y0 - 4.3 + (.28 if s > .5 else .9), .04), "M_Lettering", RED)


def opd(b):
    """Low outpatient wing on the left with a queue shelter."""
    b.part("OPD")
    x0, x1, y0, y1, h = -29., -21.4, 13., 33., 3.7
    b.box(x0, y0, 0, x1, y1, h, PW, CREAM, skip="b", hit=True)
    b.box(x0 - .15, y0 - .15, h, x1 + .15, y1 + .15, h + .45, PW, TERRA)
    b.box(x0 - .03, y0 - .03, 0, x1 + .03, y1 + .03, .7, PW, TERRA_D, skip="bt")
    b.box(X0 - 1.4, YF + 1, 0, X0, YB - 2, H - .6, PW, TERRA, skip="blr")
    with b.at((x0 + x1) / 2, y0):
        panel(b, Op(0, 1.5, 0, 2.3, 0, "flat"), -.04, "M_Wood", "#6fa08a")
        text(b, "OPD", 0, -.16, h + .08, .3, "#f5f2ea", .02, bold=.03)
        for x in (-2.5, 2.5):
            window(b, x, 1.2, 1.3, 1.3, -.03, frame=TERRA_D, bars=3)
        b.quad((-3.6, -2.6, 2.75), (3.6, -2.6, 2.75), (3.6, 0, 3.1), (-3.6, 0, 3.1), "M_MetalCorrugated", "#7fb39a")
        b.quad((-3.6, 0, 3.05), (3.6, 0, 3.05), (3.6, -2.6, 2.7), (-3.6, -2.6, 2.7), "M_MetalCorrugated", "#56796a")
        for x in (-3.4, 0, 3.4):
            b.cyl(x, -2.5, 0, 2.75, .05, "M_Metal", "#8a9094", n=6, cap=False)
        b.box(-3.2, -1.9, .40, 3.2, -1.5, .46, "M_Metal", "#9fa5a8", skip="")
        for x in (-2.8, 0, 2.8):
            b.box(x - .04, -1.85, 0, x + .04, -1.55, .4, "M_Metal", "#6d7376", skip="bt")
    with b.at(x0, (y0 + y1) / 2, 0, -90):
        for q in (-7, -3.5, 0, 3.5, 7):
            window(b, q, 1.2, 1.3, 1.3, -.03, frame=TERRA_D, bars=3)


def grounds(b):
    b.part("Grounds")
    run_wall(b, -29.6, .4, -8., .4, 1.8, PW, TERRA, cap=CREAM, capmat=PW, pillar=PW, pitch=4.4)
    run_wall(b, 8., .4, 29.6, .4, 1.8, PW, TERRA, cap=CREAM, capmat=PW, pillar=PW, pitch=4.4)
    for a in ((-29.7, .4, -29.7, 39.6), (29.7, .4, 29.7, 39.6), (-29.7, 39.7, 29.7, 39.7)):
        run_wall(b, *a, h=2.2)
    for s in (-1, 1):                                        # wide vehicle gate
        b.box(s * 7.6 - .45, 0, 0, s * 7.6 + .45, .9, 3.6, PW, TERRA, hit=True)
        b.box(s * 7.6 - .55, -.1, 3.6, s * 7.6 + .55, 1., 3.78, PW, CREAM, skip="")
        x = sorted((s * 7.1, s * 7.04))
        b.box(x[0], .9, .12, x[1], 5.2, 1.9, "M_Metal", "#2f5f8f", skip="")
        b.hit(x[0], .9, 0, x[1], 5.2, 1.9)
    b.plane(-29.5, .6, 29.5, 13., .02, "M_Paving", "#e2dacb", cell=10)
    b.plane(-21.3, 13., 13.3, YV, .02, "M_Paving", "#e2dacb", cell=10)
    b.box(-28.6, 2.2, 0, -10.4, 6.4, .06, "M_Dirt")
    kerb(b, -28.6, 2.1, -10.4, 2.1, ("#f2efe6", "#c4392f"), 1.4)
    kerb(b, -28.6, 6.5, -10.4, 6.5, ("#f2efe6", "#c4392f"), 1.4)
    hedge(b, -28., 2.7, -11., 3.5, .8, 3)
    for i in range(7):
        bush(b, -27 + 2.6 * i, 5. + .4 * jitter(i), .55, .8 + .2 * jitter(i, 2.), i)
    for x in (-9.4, 9.4):
        lamp(b, x, 2., 5.)
    # motorcycle stand
    for i in range(8):
        x = -19.5 + 1.1 * i
        b.tube([(x, 11.4, 0), (x, 11.4, .7), (x + .5, 11.4, .7), (x + .5, 11.4, 0)], .025, "M_Metal", "#d5b33a", 4)
    b.box(6., 34.6, 0, 9.4, 37.6, 2.6, PW, CREAM, hit=True)
    b.box(-3., 35., 0, 3.4, 37., 1.4, "M_MetalRust", "#c9b49a", hit=True)          # generator


def lod1(b):
    b.part("LOD1")
    b.box(X0, YF, 0, X1, YB, H + .8, PW, TERRA)
    b.box(X0, YV - .4, 3.45, X1, YF, 4.1, PW, TERRA, skip="k")
    for i in range(9):
        x = X0 + .3 + (X1 - X0 - .6) * i / 8
        b.box(x - .25, YV - .2, 0, x + .25, YV + .25, 3.45, PW, TERRA, skip="bt")
    b.box(X0, YV, 0, X1, YF, .15, CON, "#d6cdbf")
    with b.at((X0 + X1) / 2, YF):
        for x in (-13.2, -9.6, 1.2, 5., 12.6):
            lo_arch(b, x, 1.7, 1.15, 2.65, 0, 0, "M_Fabric", "#2f86a6", "flat")
        lo_arch(b, -3.2, 2.4, 0, 2.6, 0, 0, "M_Dark", WHITE, "flat")
    b.box(-11.5, YF - .2, H + .5, 3.5, YF, H + 2.08, PW, "#f4f2ea", skip="")
    text(b, "CIVIL HOSPITAL SAKRAND", -3.4, YF - .2, H + 1.05, .72, "#14613f", .03, bold=.03, res=1)
    b.box(13.4, 19.6, 0, 28.8, YB, 5.4, PW, CREAM)
    b.box(15.7, 13.4, 3.7, 26.5, 19.6, 4.25, PW, "#c22a2e", skip="k")
    b.box(18.3, 13.5, 4.25, 23.9, 13.7, 5.25, PW, "#f6f4ee", skip="")
    text(b, "EMERGENCY", 21.1, 13.5, 4.5, .52, RED, .03, bold=.03, res=1)
    with b.at(21.1, 19.6):
        lo_arch(b, 0, 3., 0, 2.7, 0, 0, "M_Glass", WHITE, "flat")
        for x in (-5.2, 5.2):
            lo_arch(b, x, 1.7, 1.15, 2.65, 0, 0, "M_Fabric", "#2f86a6", "flat")
    for x in (16.2, 26.):
        b.box(x - .22, 13.7, 0, x + .22, 14.1, 3.7, PW, TERRA)
    b.box(-29., 13., 0, -21.4, 33., 4.1, PW, CREAM)
    b.box(-13., 26., H, -9., 30., H + 2.6, PW, CREAM)
    b.box(X1, YF + .5, 0, 13.4, YB - 1, H, PW, TERRA)
    for q in ((-29.7, .3, -8, .5), (8, .3, 29.7, .5), (-29.8, .3, -29.6, 39.7), (29.6, .3, 29.8, 39.7), (-29.7, 39.6, 29.7, 39.8)):
        b.box(*q[:2], 0, *q[2:], 2., PW if q[1] < 1 and q[3] < 1 else "M_Brick", TERRA if q[3] < 1 else WHITE)
    for s in (-1, 1):
        b.box(s * 7.6 - .5, 0, 0, s * 7.6 + .5, .9, 3.7, PW, TERRA)
    b.plane(-29.5, .6, 29.5, 19., .02, "M_Paving", "#e2dacb")


def build():
    b = Builder(NAME)
    main_block(b)
    emergency(b)
    opd(b)
    grounds(b)
    lod1(b)
    return b.finish(MAX, LOT)


VIEWS = [
    ("photo", (10.6, 11.2, 1.5), (1.5, 18.5, 2.5), 22, -20, "44-sakrand.jpg"),
    ("front", (-18., -20., 4.), (1., 16., 2.5), 26, -35, None),
    ("emergency", (12., 2., 2.), (21., 18., 2.8), 24, -25, None),
    ("lod1", (-18., -20., 4.), (1., 16., 2.5), 26, -35, None),
]
