"""LANDMARK_DargahPirZakri: restored white and sky-blue shrine, red brick street side, tiled mosque, courtyard.

Plan (metres): street at y = 0; shrine hall x -14..8, y 4.5..19.5; marble courtyard behind it;
mosque along the right side facing the courtyard; yellow wall and kiosk tower at y = 42; guest house behind.
"""
import math

from core import WHITE, Builder
from forms import (CREAM, GOLD, OFFWHITE, SKY, TEAL, TURQ, Op, balustrade, band, blossom, cornice, dome, finial,
                   flower_panel, jali, leaf, lo_arch, lo_dome, merlons, panel, ribbon, stairs, wall)

NAME, LOT, MAX = "LANDMARK_DargahPirZakri", (64, 56), (32_000, 2_500)
HX, HY, HW, HD, HT = -3., 4.5, 22., 15., 5.2       # hall centre x, front y, width, depth, wall height
CY = HY + HD / 2
GX = -19.5                                         # passage from the street
PW = "M_PlasterWhite"
BRICK_WHITE = "#efeae0"
YELLOW, YELLOW_D, YELLOW_L = "#d9a544", "#bd8a36", "#e6c06c"
BAYS = (-8.6, -3.55, 0., 3.55, 8.6)
EIGHTH = math.pi / 8


# ---- shrine hall -----------------------------------------------------------------
def brick_face(b, hw, ops, d):
    wall(b, -hw, hw, 0, HT, "M_BrickRed", t=.45, ops=ops, top=False, ends=False)
    for o in ops:
        band(b, o, 0, .26, .43, .07, PW, BRICK_WHITE)
        if o.sill > .2:
            jali(b, o, .16)
        else:
            metal_door(b, o, .25)
    cornice(b, -hw - .05, hw + .05, 0, HT - .42, PW, BRICK_WHITE, d=.13, h=.13, teeth=.09, tw=1., tgap=.06)
    b.box(-hw - .06, -.06, HT - .29, hw + .06, .3, HT, "M_BrickRed", skip="bk")


def hall(b):
    b.part("Hall")
    with b.at(HX, HY):
        brick_face(b, HW / 2, [Op(x, 1.45 if x else 1.7, .45 if x else .15, 2.2, 1.15) for x in BAYS], 0)
        b.box(-HW / 2, -.35, 0, HW / 2, 0, .15, "M_Concrete", skip="bk")
    for side in (-1, 1):
        with b.at(HX + side * HW / 2, CY, 0, 90 * side):
            brick_face(b, HD / 2, [Op(x, 1.45, .45, 2.2, 1.15) for x in (-4.6, 0, 4.6)], 0)
    courtyard_face(b)
    b.plane(HX - HW / 2, HY, HX + HW / 2, HY + HD, HT - .12, "M_Roof", "#ece8e0", cell=3.7)


def metal_door(b, o, y):
    l, r = o.cx - o.w / 2, o.cx + o.w / 2
    b.quad((l, y, o.sill), (r, y, o.sill), (r, y, o.spring), (l, y, o.spring), "M_Metal", "#23262b")
    for sg in (-1, 1):
        x = o.cx + sg * o.w / 4
        for z in (o.sill + .5, o.sill + 1.35):
            b.box(x - .32, y - .03, z - .36, x + .32, y, z + .36, "M_Metal", "#3b424b", skip="kb")
    fan_light(b, o, y - .04)


def fan_light(b, o, y):
    panel(b, Op(o.cx, o.w, o.spring, o.spring, o.rise), y, "M_Jali", OFFWHITE)


def wood_door(b, o, y, col="#d6a24c"):
    """Panelled double door with a pierced fanlight."""
    l, r, m = o.cx - o.w / 2, o.cx + o.w / 2, o.cx
    band(b, o, y, -.13, 0, .06, PW, "#b98a44")
    b.quad((l, y + .02, o.sill), (r, y + .02, o.sill), (r, y + .02, o.spring), (l, y + .02, o.spring), PW, col)
    b.box(l, y - .05, o.spring - .04, r, y + .02, o.spring + .08, PW, "#b98a44", skip="klr")
    b.box(m - .035, y - .03, o.sill, m + .035, y + .02, o.spring, PW, "#a87434", skip="ktb")
    h = o.spring - o.sill
    for sg in (-1, 1):
        x, w = m + sg * o.w * .235, o.w * .14
        for a, c in ((.06, .30), (.36, .60), (.66, .92)):
            b.box(x - w, y - .02, o.sill + h * a, x + w, y + .02, o.sill + h * c, PW, "#e2b565", skip="kb")
    fan_light(b, o, y + .01)


def courtyard_face(b):
    """White plaster, teal edging, tile dado, wooden door, teal parapet with an abstract inscription panel."""
    with b.at(HX, HY + HD, 0, 180):
        loc = [Op(x, 1.4 if x else 1.55, .32, 2.3, 1.15) for x in BAYS]
        w = HW / 2
        wall(b, -w, w, 0, HT, PW, "#f8f6f0", t=.45, ops=loc, top=False, ends=False)
        b.box(-w - .1, -.28, 0, w + .1, 0, .32, "M_Marble", "#a9afb3", skip="bk")
        edges = [-w] + [e for o in loc for e in (o.cx - o.w / 2 - .30, o.cx + o.w / 2 + .30)] + [w]
        for x0, x1 in zip(edges[::2], edges[1::2]):
            b.box(x0, -.035, .34, x1, 0, 1.24, "M_FloralPanel", skip="kbt")
            b.box(x0, -.055, 1.24, x1, 0, 1.36, "M_TileBlueWhite", TEAL, skip="k")
        for o in loc:
            band(b, Op(o.cx, o.w, 1.24, o.spring, o.rise), 0, .17, .31, .055, "M_TileBlueWhite", TEAL)
            jali(b, o, .14) if o.cx else wood_door(b, o, .2)
        z = HT - .1
        b.box(-w - .12, -.14, z, w + .12, .3, z + .6, "M_TileBlueWhite", "#1b8a94", skip="bk")
        for q0, q1 in ((z - .07, z), (z + .6, z + .68)):
            b.box(-w - .14, -.2, q0, w + .14, .34, q1, PW, GOLD, skip="k" if q0 < z else "")
        b.box(-3.9, -.24, z + .02, 3.9, .3, z + .95, "M_TileBlueWhite", "#1b8a94", skip="b")
        b.box(-4., -.3, z + .93, 4., .32, z + 1.02, PW, GOLD, skip="")
        for sg in (-1, 1):
            b.box(*sorted((sg * 3.88, sg * 4.))[:1], -.28, z, sorted((sg * 3.88, sg * 4.))[1], .3, z + .95, PW, GOLD, skip="kb")
        b.box(-3.35, -.28, z + .2, 3.35, -.24, z + .76, PW, "#fbfaf5", skip="kb")
        for i in range(15):                       # plain geometric ornament, no writing
            blossom(b, -3.05 + 6.1 * i / 14, z + .48, .19 if i % 2 == 0 else .11, -.28, PW, "#27406f", 6 if i % 2 == 0 else 4)
        for x in (-6.6, 6.6):
            b.light(x, -.4, 3.6)
    b.hit(HX - HW / 2 - .1, HY - .1, 0, HX + HW / 2 + .1, HY + HD + .2, HT + .4)


# ---- roof -------------------------------------------------------------------------
def roof_domes(b):
    b.part("Domes")
    z = HT - .14
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = HX + sx * 7.75, CY + sy * 4.35
            top = dome(b, x, y, z + .2, 2.9, 2.45, n=24, ribs=10, rib_w=.17, rows=6, base=.2)
            finial(b, x, y, top(1.05) - .02, 2.75, skirt=.38, lobes=9, n=8)
    for sy in (-1, 1):
        for sx in (-1, 0, 1):
            x, y = HX + sx * 2.95, CY + sy * 5.95
            top = dome(b, x, y, z, 1.45, 1.36, n=16, rows=4)
            finial(b, x, y, top(.62) - .02, 2.15, skirt=.31, lobes=6, n=6)


def drum_side(b, hw, z0, z1):
    """One face of the square drum: blue pointed panels with white plants, fans between the heads."""
    h, n = z1 - z0, 8
    b.quad((-hw, 0, z0), (hw, 0, z0), (hw, 0, z1), (-hw, 0, z1), PW, WHITE)
    p = 2 * hw / n
    for i in range(n):
        x = -hw + p * (i + .5)
        o = Op(x, p * .74, z0 + .15, z0 + h * .42, h * .36, n=6)
        flower_panel(b, o, -.012)
        ribbon(b, o.curve(), 0, .0, .08, .06, PW, WHITE, inside=False)
        if i:
            xx, t = x - p / 2, z1 - .20
            b.add([(xx, -.02, t - .66), (xx + p * .38, -.02, t), (xx - p * .38, -.02, t)], [(0, 1, 2)], PW, SKY)
            for k in (-1, 0, 1):
                leaf(b, xx, t - .56, math.pi / 2 + k * .42, .47, .14, -.022, PW, WHITE)
    cornice(b, -hw - .1, hw + .1, 0, z1 - .06, PW, WHITE, d=.14, h=.16)
    b.box(-hw - .16, -.2, z1 + .1, hw + .16, .1, z1 + .2, PW, GOLD, skip="")


def kiosk(b, x, y, z, s=.36, h=1.15):
    """Little pavilion on a drum corner."""
    for k0, k1, a, c in ((1.15, .16, 0, GOLD), (1., .5, .16, WHITE), (1.2, .58, .5, GOLD), (.85, h, .58, WHITE), (1.3, h + .1, h, GOLD)):
        b.box(x - s * k0, y - s * k0, z + a, x + s * k0, y + s * k0, z + k1, PW, c)
    for deg in range(0, 360, 90):
        with b.at(x, y, 0, deg):
            panel(b, Op(0, s * 1.1, z + .62, z + .85, .2, n=4), -s * .86, PW, SKY)
    dome(b, x, y, z + h + .1, s, s * 1.1, col=SKY, n=10, rows=3, bulge=.18)
    finial(b, x, y, z + h + s * 1.0, .62, skirt=0, n=5, beads=1)


def drum(b):
    b.part("Drum")
    hw, z0, z1 = 4.75, HT - .14, HT + 3.55
    for k in range(4):
        with b.at(HX, CY, 0, 90 * k), b.at(0, -hw):
            drum_side(b, hw, z0, z1)
            for lo, hi in ((-4.25, -1.6), (1.6, 4.25)):
                merlons(b, lo, hi, 0, z1 + .28, PW, WHITE, pitch=.53, h=.52, style="diamond")
                b.box(lo, -.02, z1 + .2, hi, .14, z1 + .32, PW, WHITE)
            b.box(-1.5, -.24, z1 + .02, 1.5, .1, z1 + .55, PW, WHITE)         # raised centre step
            b.box(-1.6, -.3, z1 + .55, 1.6, .12, z1 + .65, PW, GOLD, skip="")
            for i in range(6):
                leaf(b, -1.2 + .48 * i, z1 + .12, math.pi / 2, .38, .3, -.25, PW, SKY)
            merlons(b, -1.45, 1.45, -.05, z1 + .65, PW, WHITE, pitch=.48, h=.45, style="diamond")
            for x in (-1.5, 1.5):
                finial(b, x, .05, z1 + .35, 1.5, col=WHITE, ring=WHITE, skirt=0, n=5, beads=2)
    b.plane(HX - hw, CY - hw, HX + hw, CY + hw, z1 + .18, PW, OFFWHITE, cell=3)
    for sx in (-1, 1):
        for sy in (-1, 1):
            kiosk(b, HX + sx * (hw - .32), CY + sy * (hw - .32), z1 + .2)
            x, y = HX + sx * 3.3, CY + sy * 3.3              # cupolas beside the octagon
            b.cyl(x, y, z1 + .18, z1 + .75, .82, PW, WHITE, n=12, cap=False)
            dome(b, x, y, z1 + .75, .88, .72, col=SKY, n=14, rows=3, bulge=.12)
            finial(b, x, y, z1 + 1.37, .75, skirt=.3, lobes=5, n=5, beads=1)
    octagon(b, z1 + .18)


def octagon(b, z0):
    ap, z1 = 3.42, z0 + 2.75                                # apothem, cornice height
    hw = ap * math.tan(EIGHTH)
    for k in range(8):
        with b.at(HX, CY, 0, 45 * k), b.at(0, -ap):
            b.quad((-hw, 0, z0), (hw, 0, z0), (hw, 0, z1), (-hw, 0, z1), PW, WHITE)
            o = Op(0, 1.6, z0 + .3, z0 + 1.35, .9)
            flower_panel(b, o, -.015)
            band(b, o, 0, .0, .1, .07, PW, WHITE, inside=False)
            for s in (-1, 1):
                b.box(s * hw - .09, -.05, z0, s * hw + .09, .05, z1, PW, WHITE, skip="btk")
            for i in range(9):                              # acanthus row under the cornice
                leaf(b, -hw + 2 * hw * (i + .5) / 9, z1 - .42, math.pi / 2, .42, .25, -.02, PW, "#c4e0f2")
    r = ap / math.cos(EIGHTH)
    b.lathe(HX, CY, z1 - .02, [(r + .02, -.06, WHITE), (r + .34, .12, GOLD), (r + .36, .20, GOLD), (r + .2, .24, WHITE), (3.0, .3)],
            8, PW, WHITE, turn=EIGHTH)
    R, H, z = 3.0, 2.15, z1 + .2
    split = .45
    b.lathe(HX, CY, z, [(R + .1, 0), (R + .1, .12), (R - .1, .14)], 32, PW, WHITE)
    dome(b, HX, CY, z + .1, R, H, "M_DomePattern", WHITE, n=32, rows=4, t1=split,
         uv=lambda k, t: (t * 8, 1 + k / 4 * .985))      # one metre of pattern up the band
    dome(b, HX, CY, z + .1, R, H, PW, SKY, n=32, rows=5, t0=split)
    zt = z + .1 + H * math.sin(split * math.pi / 2)
    rt = R * math.cos(split * math.pi / 2) ** .94 * (1 + .04 * math.sin(split * math.pi))
    for i in range(24):                                     # leaf tips breaking the band edge
        with b.at(HX, CY, 0, 360 * i / 24):
            b.add([(-.16, -(rt + .03), zt - .1), (.16, -(rt + .03), zt - .1), (0, -(rt - .3), zt + .27)], [(0, 1, 2)], PW, WHITE)
    finial(b, HX, CY, z + H - .03, 3.1, skirt=.30, lobes=12, n=10)
    zl = z + H + 3.05
    b.tube([(HX, CY, zl - .1), (HX, CY, zl + .55), (HX + .28, CY, zl + .66)], .02, "M_Metal", "#444444", 4)
    b.lathe(HX + .28, CY, zl + .5, [(.05, 0), (.17, .08), (.03, .17)], 8, "M_Metal", "#444444")
    b.light(HX + .28, CY, zl + .45)


# ---- mosque, facing the courtyard ------------------------------------------------
def minaret(b, x, y, z1, r=.55):
    """Octagonal tiled shaft, bracketed gallery, open lantern, ribbed cap."""
    b.lathe(x, y, 0, [(r * 1.35, 0), (r * 1.35, .5), (r * 1.05, .8), (r * 1.25, 1.25), (r, 1.45)], 8, PW, CREAM, turn=EIGHTH)
    h = z1 - 1.45
    for i in range(5):
        a, c = 1.45 + h * i / 5, 1.45 + h * (i + 1) / 5
        b.cyl(x, y, a, c, r, "M_FloralPanel" if i % 2 else "M_TileBlueWhite", WHITE if i % 2 else "#f3dfd2", n=8, cap=False, turn=EIGHTH)
        if i % 2:
            b.lathe(x, y, c - .07, [(r, 0), (r + .09, .07), (r, .14)], 8, PW, CREAM, turn=EIGHTH)
    b.lathe(x, y, z1, [(r, 0, CREAM), (r * 1.7, .5, "#d9a093"), (r * 1.7, .62, WHITE), (r * 1.62, .95, CREAM), (r * .4, .7)], 8, PW, turn=EIGHTH)
    b.cyl(x, y, z1 + .6, z1 + 2.15, r * .42, PW, "#a99c84", n=6, cap=False)
    for k in range(8):
        a = math.tau * k / 8
        b.cyl(x + r * .98 * math.cos(a), y + r * .98 * math.sin(a), z1 + .65, z1 + 2.15, .08, PW, OFFWHITE, n=4, cap=False)
    b.lathe(x, y, z1 + 2.1, [(r * .5, 0, CREAM), (r * 1.6, .1, "#c9b38a"), (r * 1.6, .2, CREAM), (r * .95, .3)], 8, PW, turn=EIGHTH)
    dome(b, x, y, z1 + 2.38, r, r * 1.35, n=10, rows=4, bulge=.2)
    finial(b, x, y, z1 + 2.3 + r * 1.3, 1.25, col=OFFWHITE, ring=SKY, skirt=0, n=6, beads=1)


def iwan(b, x, w, spring, rise, y, depth):
    """Tall portal recess: red brick edge, teal and white mouldings, inner arch with a wooden door."""
    o = Op(x, w, .3, spring, rise, n=8)
    band(b, o, y, .0, .16, .09, "M_BrickRed", "#d5a59b")
    looks, k = (("M_TileBlueWhite", TEAL), (PW, OFFWHITE), ("M_TileBlueWhite", TURQ)), 3
    for i in range(k):                                      # stepped soffit in alternating colours
        s = Op(x, w - .34 * (i + 1), .3, spring - .06 * i, rise - .17 * (i + 1), n=8)
        band(b, s, y + depth * (i + 1) / k, .0, .17, depth / k, *looks[i])
    yy = y + depth
    s = Op(x, w - .34 * k, .3, spring - .12, rise - .51)
    d = Op(x, s.w * .62, .3, s.spring * .66, .8)
    wall(b, x - s.w / 2 - .1, x + s.w / 2 + .1, .3, s.top + .2, PW, "#f8f6f0", y=yy + .02, t=.2, ops=[d], top=False, ends=False, hit=False)
    for sg in (-1, 1):
        x0, x1 = sorted((x + sg * (d.w / 2 + .2), x + sg * s.w / 2))
        b.box(x0, yy - .02, .3, x1, yy + .02, 1.2, "M_FloralPanel", skip="kb")
    band(b, d, yy + .02, .0, .2, .07, "M_TileBlueWhite", TEAL, inside=False)
    wood_door(b, d, yy + .12)


def mosque_facade(b, w):
    """Local frame: front at y = 0 facing -Y, x from -w/2 to w/2."""
    side_w, mid_w = 7.6, 8.2
    side, mid = (side_w, 8.3, 4.4, 3.4, 2.4, 0.), (mid_w, 9.3, 5.4, 4.0, 3.0, -.45)
    for x, (bw, h, ow, sp, ri, y) in ((-w / 2 + side_w / 2, side), (0, mid), (w / 2 - side_w / 2, side)):
        o = Op(x, ow, .3, sp, ri, n=8)
        wall(b, x - bw / 2, x + bw / 2, 0, h, PW, "#f7f5ef", y=y, t=1.6, ops=[o], reveal=("M_BrickRed", "#d5a59b"), hit=False)
        b.box(x - bw / 2, y - .2, 0, x + bw / 2, y, .3, "M_Marble", "#a9afb3", skip="kb")
        portal_tiles(b, x, bw, h, o, y)
        iwan(b, x, ow, sp, ri, y, 1.45)
        cornice(b, x - bw / 2 + .5, x + bw / 2 - .5, y, h - .22, PW, CREAM, d=.24, h=.2, teeth=.2, tcol="#e2b98f", tw=.3, tgap=.3)
        parapet(b, x, bw - 1.2, y, h)
    for x, top in ((-w / 2 + .3, 10.4), (-mid_w / 2, 11.4), (mid_w / 2, 11.4), (w / 2 - .3, 10.4)):
        minaret(b, x, -.25, top)
        b.hit(x - .6, -.85, 0, x + .6, .3, 8)


def portal_tiles(b, x, bw, h, o, y):
    """Tile frame round a portal, floral spandrels and a blank white cartouche."""
    l, r = x - bw / 2 + .62, x + bw / 2 - .62
    top, z2 = o.top + .55, h - .75
    sp = Op(o.cx, o.w + .56, 1.5, o.spring, o.rise + .28, n=8)
    c = sp.curve()
    V = [(xx, y - .03, zz) for p in c for xx, zz in ((p[0], p[1]), (p[0], top))]
    b.add(V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(c) - 1)], "M_FloralPanel")
    for a, q in ((l + .5, c[0][0]), (c[-1][0], r - .5)):
        b.box(a, y - .03, .32, q, y, top, "M_FloralPanel", skip="kb")
        b.box(a, y - .07, 1.4, q, y, 1.5, "M_TileBlueWhite", TEAL, skip="k")
    for q in ((l, .3, l + .34, z2), (r - .34, .3, r, z2), (l + .34, z2 - .34, r - .34, z2)):
        b.box(q[0], y - .06, q[1], q[2], y, q[3], "M_TileBlueWhite", "#cfe6df", skip="kb")
    ribbon(b, [(l + .4, .3), (l + .4, z2 - .4), (r - .4, z2 - .4), (r - .4, .3)], y, -.05, .05, .09, "M_TileBlueWhite", TEAL)
    b.box(l + .75, y - .06, top + .18, r - .75, y, min(z2 - .55, top + .95), PW, "#fbfaf4", skip="kb")
    for i in range(7):
        blossom(b, l + 1.15 + (r - l - 2.3) * i / 6, top + .56, .2 if i % 2 == 0 else .12, y - .06, PW, "#2b4d8a", 6 if i % 2 == 0 else 4)
    b.box(l - .1, y - .1, z2 + .05, r + .1, y, z2 + .3, "M_TileBlueWhite", TEAL, skip="k")


def parapet(b, x, w, y, h):
    """Blind arcade with cupolas on top of a portal."""
    n = 4
    p = w / n
    for i in range(n):
        xx = x - w / 2 + p * (i + .5)
        wall(b, xx - p / 2, xx + p / 2, h, h + 1.35, PW, OFFWHITE, y=y + .15, t=.4, hit=False, back=(PW, OFFWHITE),
             topf=lambda q, c=xx: h + 1.12 + .42 * max(0, 1 - abs(q - c) / (p / 2)), brk=(xx,), ends=i in (0, n - 1))
        panel(b, Op(xx, p * .56, h + .3, h + .72, .34, n=6), y + .12, "M_FloralPanel")
        if i % 3 == 0:
            dome(b, xx, y + .38, h + 1.3, .38, .5, n=8, rows=3, bulge=.18)
            finial(b, xx, y + .38, h + 1.74, .62, col=OFFWHITE, ring=CREAM, skirt=0, n=5, beads=1)


def mosque(b):
    """Portals face the courtyard (-X); prayer hall and two ribbed domes behind."""
    b.part("Mosque")
    w = 25.
    with b.at(11.3, 32.6, 0, -90):
        mosque_facade(b, w)
        d0, d1, zb = 1.6, 17.6, 5.0
        x0, x1 = -w / 2 + .3, w / 2 - .3
        for s, x in ((1, x1), (-1, x0)):                     # side walls: red brick, pierced rail, white clerestory
            with b.at(x, (d0 + d1) / 2, 0, 90 * s):
                hl = (d1 - d0) / 2
                so = [Op(q, 1.3, .9, 2.4, .9) for q in (-5, 0, 5)]
                wall(b, -hl, hl, 0, zb, "M_BrickRed", "#e6d0cb", t=.4, ops=so, top=False, hit=False)
                for o in so:
                    band(b, o, 0, .0, .2, .05, PW, BRICK_WHITE)
                    jali(b, o, .12)
                cornice(b, -hl, hl, 0, zb - .2, PW, BRICK_WHITE, d=.16, h=.2)
                balustrade(b, -hl, hl, .05, zb, .85, PW, OFFWHITE, hit=False)
        with b.at(0, d1, 0, 180):
            wall(b, x0, x1, 0, zb, "M_BrickRed", "#e6d0cb", t=.5, top=False, hit=False)
            balustrade(b, x0, x1, .05, zb, .85, PW, OFFWHITE, hit=False)
        b.plane(x0, d0, x1, d1, zb + .02, "M_Roof", "#ece8e0", cell=6)
        b.hit(-w / 2, 0, 0, w / 2, d1, 9.)
        b.hit(-4.1, -.45, 0, 4.1, 0, 9.)
        clerestory(b, x0 + 1.6, x1 - 1.6, d0, d1 - 1.6, zb)


def clerestory(b, x0, x1, y0, y1, z):
    h, cx, cy = 2.5, (x0 + x1) / 2, (y0 + y1) / 2
    for deg, px, py, hl in ((90, x1, cy, (y1 - y0) / 2), (-90, x0, cy, (y1 - y0) / 2), (180, cx, y1, (x1 - x0) / 2)):
        with b.at(px, py, 0, deg):
            wall(b, -hl, hl, z, z + h, PW, OFFWHITE, t=.4, hit=False, top=False, ends=False)
            for q in ((-hl / 2, hl / 2) if hl < 8 else (-hl * .66, 0, hl * .66)):
                o = Op(q, 1.2, z + .3, z + 1.2, .75, "round")
                panel(b, o, -.01, "M_Dark")
                band(b, o, 0, 0, .14, .08, PW, CREAM, inside=False)
            b.box(-hl - .1, -.12, z + h - .55, hl + .1, 0, z + h - .1, PW, "#e8d9a8", skip="k")
            cornice(b, -hl - .1, hl + .1, 0, z + h - .1, PW, OFFWHITE, d=.18, h=.16)
    b.plane(x0, y0, x1, y1, z + h - .02, "M_Roof", "#efece4", cell=6)
    for s in (-1, 1):
        x, y = cx + s * 5.6, cy + .2
        b.lathe(x, y, z + h - .05, [(4.75, 0), (4.75, .55, CREAM), (4.95, .65, CREAM), (4.95, .75, CREAM), (4.6, .8)], 28, PW, OFFWHITE)
        top = dome(b, x, y, z + h + .7, 4.6, 3.7, n=28, ribs=16, rib_col="#fdfcf8", rib_w=.3, rib_h=.13, rows=6)
        for i in range(16):                                 # drooping petals at the crown
            with b.at(x, y, 0, 360 * i / 16):
                zz, r = top(1.5), 1.5
                b.add([(-.24, -r, zz + .1), (0, -r - .55, zz - .22), (.24, -r, zz + .1), (0, -r + .1, zz + .2)],
                      [(0, 1, 2, 3)], PW, CREAM)
        finial(b, x, y, top(1.4) + .02, 3.4, col=OFFWHITE, ring=GOLD, skirt=.45, lobes=10, n=8)


# ---- courtyard ---------------------------------------------------------------------
def courtyard(b):
    b.part("Court")
    x0, x1, y0, y1 = -24., 11.2, HY + HD, 42.
    b.plane(x0, y0, x1, y1, .05, "M_Marble", cell=6)
    for i in range(17):                                     # dark joint strips, as in the photographs
        x = x0 + .05 + (x1 - x0 - .1) * i / 16
        b.quad((x - .05, y0, .056), (x + .05, y0, .056), (x + .05, y1, .056), (x - .05, y1, .056), "M_Marble", "#3c4248")
    for x in (-6.4, -3.9, -1.4):                            # prayer mats
        b.box(x - 1.15, 21.5, .05, x + 1.15, 31., .08, "M_Fabric", "#d99a2b")
        for q in (21.5, 30.7):
            b.quad((x - 1.15, q, .084), (x + 1.15, q, .084), (x + 1.15, q + .3, .084), (x - 1.15, q + .3, .084), "M_Fabric", "#a86a1c")
    for q in ((-31.7, .3, 31.7, HY), (-31.7, HY, x0, 55.7), (x0, HY, HX - HW / 2, y0), (HX + HW / 2, HY, 31.7, y0), (x0, y1, 31.7, 55.7)):
        b.plane(*q, .03, "M_Paving", cell=9)
    b.hit(-31.7, .4, 0, 31.7, 55.6, 4., novehicle=True)
    for xa, xb in ((-31.7, GX - 2.1), (GX + 2.1, HX - 1.8), (HX + 1.8, 31.7)):     # low street wall with recessed bays
        n = max(1, round((xb - xa) / 3.1))
        p = (xb - xa) / n
        b.box(xa, .32, 0, xb, .52, .85, "M_Concrete", "#cfc7b8", hit=True, skip="bt")
        b.box(xa, .2, .85, xb, .64, 1.02, "M_Concrete", skip="")
        for i in range(n + 1):
            x = min(max(xa + p * i, xa + .2), xb - .2)
            b.box(x - .2, .22, 0, x + .2, .62, .86 if 0 < i < n else 1.35, "M_Concrete")


def gate(b, x, y, w=1.9):
    """Yellow plastered gateway with a scrolled crest and black iron leaves standing open."""
    with b.at(x, y):
        wall(b, -w / 2 - .55, w / 2 + .55, 0, 3.0, PW, YELLOW, y=-.3, t=.6, back=(PW, YELLOW),
             ops=[Op(0, w, .0, 2.5, 0, "flat", walk=True)])
        for s in (-1, 1):
            b.box(s * (w / 2 + .3) - .32, -.38, 0, s * (w / 2 + .3) + .32, .38, .5, PW, YELLOW_D)
            q = sorted((s * (w / 2 - .03), s * (w / 2 + .02)))
            b.box(q[0], .3, .08, q[1], .3 + w * .48, 2.4, "M_Metal", "#1d1f22", skip="")
        b.box(-w / 2 - .75, -.45, 3.0, w / 2 + .75, .45, 3.18, PW, YELLOW_L, skip="")
        for i in range(5):
            k = 2 - abs(i - 2)
            b.lathe((i - 2) * .42, 0, 3.18, [(.27, .0), (.27, .2 + .1 * k), (0, .44 + .16 * k)], 8, PW, YELLOW_L)


def yellow_wall(b, x0, x1, y, h=1.5):
    """Courtyard wall with a pierced band, as beside the kiosk tower."""
    b.box(x0, y - .15, 0, x1, y + .15, h * .42, PW, YELLOW)
    b.box(x0, y - .2, h - .16, x1, y + .2, h, PW, YELLOW_L, skip="")
    n = max(1, round((x1 - x0) / 3.4))
    p = (x1 - x0) / n
    for i in range(n + 1):
        x = x0 + p * i
        b.box(x - .24, y - .24, 0, x + .24, y + .24, h + .1, PW, YELLOW)
        b.lathe(x, y, h + .1, [(.2, 0), (.24, .14), (0, .36)], 6, PW, YELLOW)
    m = max(1, round((x1 - x0) / 1.05))
    for i in range(m):
        x = x0 + (x1 - x0) * (i + .5) / m
        b.box(x - .08, y - .06, h * .42, x + .08, y + .06, h - .16, PW, "#f0e6cc", skip="tb")
    b.box(x0, y - .04, h * .62, x1, y + .04, h * .62 + .1, PW, "#f0e6cc", skip="")
    b.hit(x0, y - .15, 0, x1, y + .15, h)


def kiosk_tower(b, x, y):
    """Yellow gate tower: four piers, a white balcony, an eight-pillar pavilion, stair along the wall."""
    b.part("Kiosk")
    s, zf = 1.7, 3.3
    with b.at(x, y):
        for sx in (-1, 1):
            for sy in (-1, 1):
                a, c = sx * (s - .28), sy * (s - .28)
                b.box(a - .28, c - .28, 0, a + .28, c + .28, zf - .35, PW, YELLOW, hit=True)
                b.box(a - .36, c - .36, 0, a + .36, c + .36, .35, PW, YELLOW_D)
                b.box(a - .36, c - .36, zf - .6, a + .36, c + .36, zf - .4, PW, "#f0dca8", skip="")
        b.box(-s, -s, zf - .45, s, s, zf, PW, YELLOW, skip="")
        b.box(-s - .35, -s - .35, zf - .12, s + .35, s + .35, zf + .05, PW, YELLOW_L, skip="")
        z, e = zf + .05, s + .25
        for deg, lo, hi in ((0, -e, e), (90, -e, e), (180, -e, e), (270, -e, -.65), (270, .65, e)):
            with b.at(0, 0, 0, deg):
                balustrade(b, lo, hi, -e, z, .9, PW, "#ece5d6", post=1.95)
        for k in range(8):
            a = math.tau * (k + .5) / 8
            b.lathe(1.25 * math.cos(a), 1.25 * math.sin(a), z, [(.17, 0), (.11, .25), (.10, 1.75), (.17, 2.0)], 6, PW, "#f0e9d8")
        b.lathe(0, 0, z + 2.0, [(.0, 0, "#8a7a58"), (1.52, 0, YELLOW), (1.52, .4, "#f0dca8"), (2.0, .46, "#c89640"), (2.0, .56, YELLOW), (1.4, .66, YELLOW), (1.4, .8, "#f0dca8"), (1.2, .82)],
                8, PW, YELLOW, turn=EIGHTH)
        top = dome(b, 0, 0, z + 2.8, 1.3, 1.45, col="#f3efe4", n=20, ribs=10, rib_col=WHITE, rib_w=.18, rib_h=.07, rows=6, bulge=.16)
        finial(b, 0, 0, top(.35), 1.6, col="#f3efe4", ring=GOLD, skirt=.28, lobes=7)
        b.light(0, 0, z + 1.8)
        with b.at(-s - .3, 0, 0, -90):                      # flight along the wall, down towards -X
            L = 6.4
            stairs(b, -.65, .65, -L, 0, .03, z, 17, PW, YELLOW)
            for sx in (-1, 1):
                a, c = sorted((sx * .65, sx * .83))
                V = [(a, -L - .2, 0), (c, -L - .2, 0), (c, 0, 0), (a, 0, 0), (a, -L - .2, .95), (c, -L - .2, .95), (c, 0, zf + .95), (a, 0, zf + .95)]
                b.add(V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], PW, YELLOW)
                b.lathe((a + c) / 2, -L - .1, .95, [(.18, 0), (.24, .14), (0, .4)], 6, PW, YELLOW)
        b.hit(-s - 6.9, -.85, 0, -s, .85, 3.)


def guest_house(b, x0, x1, y0, y1):
    """Entrance block: navy tile frame, star tiles, red arches, turquoise lattice, walk-through passage."""
    b.part("Guest")
    h, w, cx = 4.0, x1 - x0, (x0 + x1) / 2
    for deg, yy in ((180, y1), (0, y0)):
        with b.at(cx, yy, 0, deg):
            hw = w / 2
            ops = [Op(q, 1.35 if q else 2.4, .35 if q else 0, 1.95, .75 if q else 1.05, walk=not q) for q in (-2.75, 0, 2.75)]
            wall(b, -hw, hw, 0, h, "M_TileBlueWhite", "#ffffff", t=.35, ops=ops, back=(PW, "#e9dcc0"), reveal=("M_TileNavy", WHITE), top=False)
            for q in ((-hw, 0, -hw + .45, h), (hw - .45, 0, hw, h), (-hw + .45, h - .62, hw - .45, h)):
                b.box(q[0], -.04, q[1], q[2], 0, q[3], "M_TileNavy", skip="kbt")
            for o in ops:
                band(b, o, 0, .0, .22, .06, "M_BrickRed", "#e0a08c", arch_only=True)
                for sg in (-1, 1):
                    a, c = sorted((o.cx + sg * o.w / 2, o.cx + sg * (o.w / 2 + .2)))
                    b.box(a, -.05, 0, c, 0, o.spring, "M_TileNavy", skip="kb")
                if o.cx:
                    b.box(o.cx - o.w / 2, -.05, 0, o.cx + o.w / 2, 0, .35, "M_TileNavy", skip="kb")
                    panel(b, o, .12, "M_Jali", TURQ)
            for i in range(9):                              # gilt star row where the photo has a name
                blossom(b, -1.6 + .4 * i, h - .31, .13 if i % 2 else .19, -.045, "M_Lettering", GOLD, 5)
            b.light(0, -.3, 3.1)
    for deg, xx in ((90, x1), (-90, x0)):
        with b.at(xx, (y0 + y1) / 2, 0, deg):
            hl = (y1 - y0) / 2
            wall(b, -hl, hl, 0, h, PW, CREAM, t=.35, back=(PW, "#e9dcc0"), top=False)
            for q in (-hl * .5, hl * .5):
                b.box(q - .6, -.05, 1.2, q + .6, 0, 2.4, "M_Wood", "#8a5a38", skip="k")
    b.box(x0 - .5, y0 - .8, h, x1 + .5, y1 + .8, h + .24, PW, "#dfe6e2", skip="")
    b.box(x0 - .53, y0 - .83, h + .05, x1 + .53, y1 + .83, h + .13, PW, "#51685f", skip="tb")
    b.plane(x0 + .3, y0 + .3, x1 - .3, y1 - .3, .05, "M_Marble", cell=6)


def boundary(b):
    b.part("Walls")

    def run(x0, y0, x1, y1, h=2.4):
        L = math.dist((x0, y0), (x1, y1))
        with b.at(x0, y0, 0, math.degrees(math.atan2(y1 - y0, x1 - x0))):
            wall(b, 0, L, 0, h, "M_Brick", t=.25, back=("M_Brick", WHITE), top=False, step=7)
            b.box(0, -.06, h, L, .31, h + .1, "M_Concrete", skip="")
            for i in range(int(L / 7) + 1):
                x = min(max(i * 7., .2), L - .2)
                b.box(x - .2, -.07, 0, x + .2, .32, h + .14, "M_Brick")
    run(31.6, .4, 31.6, 55.6)
    run(-31.6, 55.6, -31.6, .4)
    run(31.6, 55.6, 24., 55.6)
    run(-20., 55.6, -31.6, 55.6)
    for xa, xb in ((-20., 1.3), (5.7, 24.)):                # low wall behind keeps the view of the shrine open
        b.box(xa, 55.35, 0, xb, 55.6, .8, PW, YELLOW, hit=True)
        b.box(xa, 55.3, .8, xb, 55.65, .92, PW, YELLOW_L, skip="")
    with b.at(GX, 6.):                                      # yellow wall and gate beside the shrine
        for xa, xb in ((-12.1, -1.45), (1.45, HX - HW / 2 - GX)):
            wall(b, xa, xb, 0, 2.6, PW, YELLOW, t=.3, back=(PW, YELLOW), top=False)
            b.box(xa, -.08, 2.6, xb, .38, 2.74, PW, YELLOW_L, skip="")
    gate(b, GX, 6.15)
    run(HX + HW / 2, 6., 31.6, 6., 2.6)
    for s in (-1, 1):
        b.box(3.5 + s * 2.2 - .3, 55.1, 0, 3.5 + s * 2.2 + .3, 55.7, 3.1, PW, YELLOW, hit=True)
        finial(b, 3.5 + s * 2.2, 55.4, 2.8, 1.1, col=YELLOW, ring="#f0dca8", skirt=0, n=6, mat=PW, beads=2)
    yellow_wall(b, HX + 1.9, 13., 42.)
    yellow_wall(b, -31.4, HX - 8.6, 42.)
    b.box(HX - 8.4, 41.85, 0, HX - 1.9, 42.0, 1.1, PW, YELLOW)


# ---- far model ---------------------------------------------------------------------
def lod1(b):
    b.part("LOD1")
    x0, x1, y1, z1 = HX - HW / 2, HX + HW / 2, HY + HD, HT + 3.55
    b.box(x0, HY, 0, x1, y1, HT, "M_BrickRed", skip="bk", step=1)
    with b.at(HX, y1, 0, 180):
        b.quad((-11, 0, 0), (11, 0, 0), (11, 0, HT), (-11, 0, HT), PW, "#f8f6f0")
        b.quad((-11.1, -.05, HT - .1), (11.1, -.05, HT - .1), (11.1, -.05, HT + .55), (-11.1, -.05, HT + .55), "M_TileBlueWhite", "#1b8a94")
        b.quad((-11, -.03, .3), (11, -.03, .3), (11, -.03, 1.3), (-11, -.03, 1.3), "M_FloralPanel")
        for x in BAYS:
            lo_arch(b, x, 1.9, .3, 2.3, 1.4, -.02, "M_TileBlueWhite", TEAL)
            lo_arch(b, x, 1.4, .3, 2.3, 1.1, -.05, "M_Jali" if x else PW, WHITE if x else "#d6a24c")
    with b.at(HX, HY):
        b.quad((-11, -.06, HT - .4), (11, -.06, HT - .4), (11, -.06, HT - .25), (-11, -.06, HT - .25), PW, BRICK_WHITE)
        for x in BAYS:
            lo_arch(b, x, 2.3, .3, 2.2, 1.55, 0, PW, BRICK_WHITE)
            lo_arch(b, x, 1.5, .4, 2.2, 1.15, -.03, "M_Jali" if x else "M_Dark")
    for sx in (-1, 1):
        for sy in (-1, 1):
            lo_dome(b, HX + sx * 7.75, CY + sy * 4.35, HT, 2.7, 2.4, "#e4ecf0", 2.3, SKY)
            b.box(HX + sx * 4.4 - .35, CY + sy * 4.4 - .35, z1, HX + sx * 4.4 + .35, CY + sy * 4.4 + .35, z1 + 2., PW, "#cfe2ee")
    for sy in (-1, 1):
        for sx in (-1, 0, 1):
            lo_dome(b, HX + sx * 2.95, CY + sy * 5.95, HT, 1.36, 1.3, OFFWHITE, 1.8, SKY, n=6)
    b.box(HX - 4.8, CY - 4.8, HT, HX + 4.8, CY + 4.8, z1 + .2, PW, WHITE)
    for k in range(4):
        with b.at(HX, CY, 0, 90 * k), b.at(0, -4.8):
            q = [(-4.7, HT + .2), (4.7, HT + .2), (4.7, z1 - .8), (-4.7, z1 - .8)]
            b.quad(*[(x, -.02, z) for x, z in q], "M_DomePattern", WHITE, [((x + 4.7) / 2.3, .04 + (z - HT - .2) / 2.7) for x, z in q])
    b.lathe(HX, CY, z1 + .2, [(3.7, 0), (3.7, 2.7, GOLD), (4.05, 2.85, GOLD), (3., 3.)], 8, PW, WHITE, turn=EIGHTH)
    z = z1 + 3.2
    b.lathe(HX, CY, z, [(3., 0, WHITE), (2.45, 1.2), (1.3, 1.95), (.3, 2.1), (.2, 3.6), (.2, 4.6), (0, 5.1)], 14, "M_PlasterWhite", SKY)
    with b.at(11.3, 32.6, 0, -90):
        for x, w, h, ow in ((-8.7, 7.6, 9.3, 4.4), (0, 8.2, 10.3, 5.4), (8.7, 7.6, 9.3, 4.4)):
            b.box(x - w / 2, 0, 0, x + w / 2, 1.6, h, PW, "#e9ece8")
            b.quad((x - w / 2 + 1, -.03, .3), (x + w / 2 - 1, -.03, .3), (x + w / 2 - 1, -.03, h - 2.6), (x - w / 2 + 1, -.03, h - 2.6), "M_FloralPanel")
            b.quad((x - w / 2 + .4, -.04, h - 1.6), (x + w / 2 - .4, -.04, h - 1.6), (x + w / 2 - .4, -.04, h - 1.2), (x - w / 2 + .4, -.04, h - 1.2), "M_TileBlueWhite", TEAL)
            lo_arch(b, x, ow, .3, 3.4 * h / 9.3, 2.5, -.03, PW, "#a8998a")
            lo_arch(b, x, ow * .45, .3, 2.2, .8, -.06, PW, "#d6a24c")
        for x, t in ((-12.2, 10.4), (-4.1, 11.4), (4.1, 11.4), (12.2, 10.4)):
            b.lathe(x, -.25, 0, [(.6, 0), (.55, t), (.9, t + .6, "#a99c84"), (.6, t + .7, "#a99c84"), (.6, t + 2.1), (.8, t + 2.3), (.5, t + 2.9), (0, t + 4.3)], 6, PW, "#d5d8dc")
        b.box(-12.2, 1.6, 0, 12.2, 17.6, 5., "M_BrickRed", "#e6d0cb")
        b.box(-10.6, 1.6, 5., 10.6, 16., 7.5, PW, OFFWHITE)
        for s in (-1, 1):
            lo_dome(b, s * 5.6, 9., 7.5, 4.8, 4.4, OFFWHITE, 3., CREAM, n=14)
    b.plane(-31.7, .3, 31.7, 55.7, .03, "M_Paving")
    b.plane(-24, 19.5, 11.2, 42, .08, "M_Marble")
    for q in ((-31.7, .3, -22., .6, 1., "M_Concrete"), (-17, .3, 31.7, .6, 1., "M_Concrete"), (31.4, .3, 31.7, 55.7, 2.5, "M_Brick"),
              (-31.7, .3, -31.4, 55.7, 2.5, "M_Brick"), (24, 55.4, 31.7, 55.7, 2.5, "M_Brick"), (-31.7, 55.4, -20, 55.7, 2.5, "M_Brick"),
              (8, 6, 31.6, 6.3, 2.7, "M_Brick")):
        b.box(*q[:2], 0, *q[2:5], q[5])
    for q in ((-31.6, 6, -20.9, 6.3, 0, 2.7), (-18, 6, -14, 6.3, 0, 2.7), (-31.4, 41.85, -11.6, 42.15, 0, 1.5), (-1.1, 41.85, 13, 42.15, 0, 1.5),
              (-4.7, 40.3, -1.3, 43.7, 2.9, 3.4), (-5, 40.3, -4.4, 43.7, 0, 3), (-1.6, 40.3, -1, 43.7, 0, 3)):
        b.box(q[0], q[1], q[4], q[2], q[3], q[5], PW, YELLOW, skip="")
    b.lathe(HX, 42, 3.4, [(1.2, 0, "#cdbf9c"), (1.2, 2.), (2., 2.2), (1.3, 2.7, OFFWHITE), (1.1, 3.7, OFFWHITE), (.2, 4.3, OFFWHITE), (0, 5.6)], 8, PW, YELLOW)
    b.box(9.5, 46., 0, 20.5, 52., 4., "M_TileNavy", skip="bt")
    b.box(9., 45.2, 4., 21., 52.8, 4.24, PW, "#dfe6e2", skip="")


def build():
    b = Builder(NAME)
    hall(b)
    roof_domes(b)
    drum(b)
    mosque(b)
    courtyard(b)
    boundary(b)
    kiosk_tower(b, HX, 42.)
    guest_house(b, 9.5, 20.5, 46., 52.)
    lod1(b)
    return b.finish(MAX, LOT)


VIEWS = [
    ("street", (8.5, -7.5, 1.7), (-3.6, 9., 7.4), 27, -35, "10-sakrand.jpg"),
    ("street_front", (HX, -13.5, 2.2), (HX, 6., 6.), 27, -35, "wikimedia-commons/Dargah_Pir_Zakri_Outside_out.jpg"),
    ("court", (-4., 38.5, 2.2), (-1.2, 19., 5.2), 21, 140, "09-sakrand.jpg"),
    ("court_axis", (HX, 36.5, 1.8), (HX, 19., 4.9), 24, 140, "08-sakrand.jpg"),
    ("rear", (-2.5, 60., 4.6), (6.5, 38., 4.4), 23, 150, "31-sakrand.jpg"),
    ("aerial", (-44., -38., 40.), (0, 26., 2.), 30, -35, None),
    ("lod1_aerial", (-44., -38., 40.), (0, 26., 2.), 30, -35, None),
]
