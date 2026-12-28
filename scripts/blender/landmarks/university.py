"""LANDMARK_University: two-storey arcaded U with round corner towers, veterinary block, gate, striped kerbs."""
import math

from core import WHITE, Builder
from forms import Op, band, flagpole, lo_arch, panel, text, wall
from sitework import bush, hedge, jitter, kerb, lamp, run_wall, water_tank, window

NAME, LOT, MAX = "LANDMARK_University", (130, 90), (24_000, 1_500)
PW = "M_PlasterWhite"
STONE, STONE_D, TRIM, DARK = "#ddd8cc", "#c4beb1", "#efebe1", "#4a4d50"
FL, H, BAY = 3.9, 8.6, 3.25                       # storey height, parapet, arcade pitch
YB, HWB = 68., 32.                                # arcade line of the back range, its half width
RT = 5.                                           # corner tower radius
EIGHTH = math.pi / 8


def arcade(b, n, depth=2.8):
    """n bays of pointed arches on two floors, centred on x = 0, front at y = 0; corridor and rooms behind."""
    hl = n * BAY / 2
    for f in (0, 1):
        z0 = FL * f
        ops = [Op(-hl + BAY * (i + .5), 2.45, z0 + (0 if f == 0 else .95), z0 + 2.05, 1.0, n=6, walk=f == 0) for i in range(n)]
        wall(b, -hl, hl, z0, z0 + FL, PW, STONE, t=.35, ops=ops, ends=False, top=False, step=99, hit=False, back=None)
        for i, o in enumerate(ops):
            band(b, o, 0, .0, .10, .05, PW, TRIM, arch_only=True, inside=False)
            if f:
                b.box(o.cx - 1.22, .02, z0 + .86, o.cx + 1.22, .3, z0 + .95, PW, TRIM, skip="bklr")
            door = (i % 3) == 1                     # rooms behind the corridor
            p = Op(o.cx, 1.1 if door else 1.5, z0 + (.05 if door else 1.), z0 + 2.3, 0, "flat")
            panel(b, p, depth - .03, "M_Wood" if door else "M_Glass", "#b08a66" if door else WHITE)
        for i in range(n + 1):                      # engaged shafts between the arches
            x = -hl + BAY * i
            b.box(x - .11, -.12, z0, x + .11, 0, z0 + FL - .35, PW, TRIM, skip="kbt")
            b.box(x - .17, -.17, z0 + 1.95, x + .17, 0, z0 + 2.1, PW, TRIM, skip="k")
        b.box(-hl, -.16, z0 + FL - .38, hl, 0, z0 + FL - .16, PW, TRIM, skip="klr")
        q = [(-hl, depth, z0), (hl, depth, z0), (hl, depth, z0 + FL), (-hl, depth, z0 + FL)]
        b.quad(*q, PW, "#cfc7b4")
        b.quad((-hl, depth, z0 + FL - .1), (hl, depth, z0 + FL - .1), (hl, .3, z0 + FL - .1), (-hl, .3, z0 + FL - .1), PW, "#e6e0d2")
        b.quad((-hl, .0, z0 + .12), (hl, .0, z0 + .12), (hl, depth, z0 + .12), (-hl, depth, z0 + .12), "M_Marble", "#d9d2c4")
    b.box(-hl, -.05, 2 * FL, hl, .3, H, PW, STONE, skip="b")
    b.box(-hl, -.14, H - .02, hl, .36, H + .14, PW, DARK, skip="")
    for i in range(n + 1):
        x = -hl + BAY * i
        w = (BAY - 2.45) / 2
        b.hit(max(x - w, -hl), -.1, 0, min(x + w, hl), .35, H)


def rooms(b, x0, y0, x1, y1, windows=()):
    """Solid mass behind an arcade. windows: (deg, cx, cy, half length)."""
    b.box(x0, y0, 0, x1, y1, H, PW, STONE, skip="bt")
    b.quad((x0, y0, H - .1), (x1, y0, H - .1), (x1, y1, H - .1), (x0, y1, H - .1), "M_Roof")
    b.hit(x0, y0, 0, x1, y1, H)
    for deg, cx, cy, hl in windows:
        with b.at(cx, cy, 0, deg):
            n = int(hl * 2 / 4.6)
            for i in range(n):
                x = -hl + 2 * hl * (i + .5) / n
                for z in (1.2, 1.2 + FL):
                    window(b, x, z, 1.7, 1.5, frame=DARK, sill=False)
            b.box(-hl, -.1, H - .02, hl, .3, H + .14, PW, DARK, skip="k")


def drum(b, x, y, toward):
    """Cylindrical corner tower with horizontal stone joints and slit windows."""
    n, h = 24, H + 1.
    prof = []
    for i in range(7):
        z = h * i / 7
        prof += [(RT, z + (.05 if i else 0), STONE), (RT, z + h / 7 - .05, STONE_D)]
    prof += [(RT, h, DARK), (RT + .14, h, DARK), (RT + .14, h + .2, DARK), (RT - .3, h + .2, STONE), (RT - .3, h - .4, "#a89a80"), (0, h - .4)]
    b.lathe(x, y, 0, prof, n, PW, STONE)
    b.hit(x - RT * .86, y - RT * .86, 0, x + RT * .86, y + RT * .86, h)
    for a in toward:
        with b.at(x, y, 0, a), b.at(0, -RT - .02):
            for z in (1.3, 1.3 + FL):
                window(b, 0, z, .9, 1.3, frame=DARK)


def centre(b):
    """Faceted entrance block with arched glass door, name tablet and the national flag."""
    y0, h = YB - 3.2, H + .9
    P = [(-7.4, YB + .4), (-4.4, y0), (4.4, y0), (7.4, YB + .4)]
    for (xa, ya), (xb, yb) in zip(P, P[1:]):
        L = math.dist((xa, ya), (xb, yb))
        with b.at((xa + xb) / 2, (ya + yb) / 2, 0, math.degrees(math.atan2(yb - ya, xb - xa))):
            main = L > 6
            ops = [Op(0, 3.2, .3, 2.0, 1.5, "round", n=12)] if main else []
            wall(b, -L / 2, L / 2, 0, h, PW, STONE, t=.35, ops=ops, ends=False, hit=False)
            if main:
                o = ops[0]
                panel(b, o, .22, "M_Glass")
                band(b, o, 0, 0, .28, .1, PW, TRIM)
                for x in (-.8, 0, .8):
                    b.box(x - .04, .12, .3, x + .04, .22, o.height(x), "M_Metal", "#d9dcdd", skip="kbt")
                b.box(-1.6, .12, 1.98, 1.6, .22, 2.08, "M_Metal", "#d9dcdd", skip="k")
                for x in (-3.1, 3.1):
                    for z in (1.1, 5.):
                        window(b, x, z, 1., 2., frame=DARK)
                for x in (-.9, .9):
                    window(b, x, 4.7, 1.2, 1.5, frame=TRIM)
                b.box(-.75, -.1, 6.7, .75, 0, 8., PW, "#d2ccbc", skip="k")
                b.add([(.5 * math.cos(math.tau * k / 14), -.12, 7.35 + .5 * math.sin(math.tau * k / 14)) for k in range(14)], [tuple(range(14))], PW, "#5c86a8")
                b.add([(.28 * math.cos(math.tau * k / 10), -.13, 7.35 + .28 * math.sin(math.tau * k / 10)) for k in range(10)], [tuple(range(10))], PW, TRIM)
            else:
                for z in (1.2, 5.):
                    window(b, 0, z, 1.3, 1.8, frame=DARK)
            for z in (FL - .3, h - .3):
                b.box(-L / 2, -.14, z, L / 2, 0, z + .22, PW, TRIM, skip="k")
            b.box(-L / 2 - .1, -.16, h, L / 2 + .1, .4, h + .2, PW, DARK, skip="")
    b.add([(x, y, h - .1) for x, y in P], [(0, 1, 2, 3)], "M_Roof")
    q = [(P[3][0], P[3][1], H - .2), (P[0][0], P[0][1], H - .2), (P[0][0], P[0][1], h), (P[3][0], P[3][1], h)]
    b.quad(*q, PW, STONE)
    b.hit(-5.6, y0, 0, 5.6, YB + .4, h)
    b.hit(-7., YB - 1.2, 0, 7., YB + .4, h)
    for i in range(3):
        b.box(-3.4 - .4 * i, y0 - .4 * (i + 1), 0, 3.4 + .4 * i, y0 - .4 * i, .3 - .1 * i, "M_Marble", "#c9c2b4", skip="bk")
    flagpole(b, 0, YB - 1.6, h, 5.2)


def main_building(b):
    b.part("Building")
    n = 7
    L = n * BAY
    for s in (-1, 1):
        with b.at(s * (7.4 + L / 2), YB):
            arcade(b, n)
    x1 = 7.4 + L                                            # 30.15
    rooms(b, -x1, YB + 2.8, x1, YB + 13., [(180, 0, YB + 13., x1)])
    b.box(-7.4, YB + .4, 0, 7.4, YB + 2.8, H, PW, STONE, skip="bfk")
    m, yw = 7, YB - 7 * BAY                                 # wings run forward from the back range
    for s in (-1, 1):
        xw = s * (x1 + 1.)
        with b.at(xw, YB - m * BAY / 2, 0, -90 * s):
            arcade(b, m)
        xa, xb = sorted((xw + s * 2.8, xw + s * 11.4))
        rooms(b, xa, yw, xb, YB + 13., [(90 * s, xw + s * 11.4, (yw + YB + 13) / 2, (YB + 13 - yw) / 2)])
        a, c = sorted((s * x1, xw + s * 2.8))
        b.box(a, YB, 0, c, YB + 2.8, H, PW, STONE, skip="b", hit=True)
        drum(b, xw + s * 5.6, yw - 1.4, (0, -30 * s, 38 * s))
        for x in (xw + s * 7.4,):
            water_tank(b, x, YB + 6, H)
            water_tank(b, x, YB + 8, H)
    centre(b)


def vet_block(b, x, y):
    """Department of Veterinary Medicine: three low arches, gabled centre, plinth and steps."""
    b.part("Vet")
    white, hw, z0 = "#f7f6f2", 9., .75
    with b.at(x, y):
        b.box(-hw, 0, 0, hw, 10., z0, "M_Concrete", "#c9c6c0")
        ops = [Op(-6., 5.0, z0, 3.2, .75, "round", n=10), Op(0, 5.2, z0, 3.2, .9, "round", n=10), Op(6., 5.0, z0, 3.2, .75, "round", n=10)]
        top = lambda q: 4.75 + 1.75 * max(0., 1 - abs(q) / 3.3)
        wall(b, -hw, hw, z0, 6.6, PW, white, y=.5, t=.4, ops=ops, topf=top, brk=(-3.3, 0, 3.3), back=(PW, white), hit=False)
        for (xa, za), (xb, zb) in zip([(-hw - .2, 4.75), (-3.3, 4.75), (0, 6.5), (3.3, 4.75)], [(-3.3, 4.75), (0, 6.5), (3.3, 4.75), (hw + .2, 4.75)]):
            V = [(xa, .3, za), (xb, .3, zb), (xb, .3, zb + .24), (xa, .3, za + .24)] + [(xa, 1., za), (xb, 1., zb), (xb, 1., zb + .24), (xa, 1., za + .24)]
            b.add(V, [(0, 1, 2, 3), (3, 2, 6, 7), (1, 0, 4, 5), (7, 6, 5, 4)], PW, WHITE)
        with b.at(0, 3.2):                                  # back wall of the veranda
            b.quad((-hw, 0, z0), (hw, 0, z0), (hw, 0, 4.7), (-hw, 0, 4.7), PW, white)
            b.box(-hw, -.03, z0, hw, 0, z0 + .16, "M_Marble", "#8d9094", skip="kb")
            for xx in (-1.35, 1.35):
                panel(b, Op(xx, 1.7, z0, 3.15, 0, "flat"), -.02, "M_Dark")
                b.box(xx - .95, -.06, 3.15, xx + .95, 0, 3.27, "M_Metal", "#3a3d40", skip="k")
            for k in range(7):
                b.box(.55 + .13 * k, -.12, z0, .58 + .13 * k, -.08, 3.1, "M_Metal", "#1f2123", skip="kbt")
            for xx in (-5.6, 5.6):
                window(b, xx, 1.7, 2.2, 1.6, -.0, frame="#1f2123", bars=6, sill=False, mat="M_Metal")
            for xx, c in ((-7.9, "#5aa7c9"), (7.9, "#5aa7c9")):   # plain notice posters
                b.quad((xx - .45, -.02, 1.8), (xx + .45, -.02, 1.8), (xx + .45, -.02, 4.), (xx - .45, -.02, 4.), PW, "#efe9da")
                b.quad((xx - .4, -.03, 1.85), (xx + .4, -.03, 1.85), (xx + .4, -.03, 2.6), (xx - .4, -.03, 2.6), PW, c)
                b.quad((xx - .4, -.03, 2.8), (xx + .4, -.03, 2.8), (xx + .4, -.03, 3.5), (xx - .4, -.03, 3.5), PW, "#8fae77")
        b.quad((-hw, 3.2, 4.6), (hw, 3.2, 4.6), (hw, .9, 4.6), (-hw, .9, 4.6), PW, "#e9e5dc")
        b.box(-hw, 3.2, z0, hw, 10., 4.75, PW, white, skip="bf")
        b.quad((-hw, .9, 4.74), (hw, .9, 4.74), (hw, 3.2, 4.74), (-hw, 3.2, 4.74), "M_Roof")
        b.box(-2.1, .38, 4.35, 2.1, .5, 5.55, PW, "#efe3bd", skip="k")          # name board
        b.box(-2.1, .36, 4.35, 2.1, .38, 4.6, PW, "#2b5fa3", skip="k")
        text(b, "DEPARTMENT OF", 0, .38, 5.2, .19, "#1f4f96", .015, bold=.02)
        text(b, "VETERINARY MEDICINE", 0, .38, 4.86, .22, "#1f4f96", .015, bold=.02)
        text(b, "UNIVERSITY SAKRAND", 0, .36, 4.42, .11, WHITE, .01, bold=.01)
        for i in range(4):
            b.box(-2.6, -.42 * (i + 1), 0, 2.6, -.42 * i, z0 - .18 * i - .03, "M_Concrete", "#bdb8ae", skip="bk")
        for s in (-1, 1):
            for q in (2.9, 8.8):
                b.hit(s * q - .3, .5, 0, s * q + .3, .9, 4.7)
        for i, c in enumerate(("#58b52e", "#b5203c")):       # plastic chairs by the wall
            xx = 4.4 + .9 * i
            b.box(xx - .24, 2.3, z0 + .4, xx + .24, 2.75, z0 + .45, "M_Plastic", c, skip="")
            b.box(xx - .24, 2.72, z0 + .45, xx + .24, 2.78, z0 + .95, "M_Plastic", c, skip="")
            for sx in (-.2, .2):
                for sy in (2.34, 2.7):
                    b.box(xx + sx - .02, sy - .02, z0, xx + sx + .02, sy + .02, z0 + .4, "M_Plastic", c, skip="tb")
        for deg, xx in ((90, hw), (-90, -hw)):
            with b.at(xx, 6.6, 0, deg):
                for q in (-1.8, 1.8):
                    window(b, q, 1.8, 1.6, 1.4, frame=DARK, bars=3)
        b.hit(-hw, 3.2, 0, hw, 10., 4.75)
        b.light(0, 1.8, 4.3)


def gateway(b):
    b.part("Gate")
    grey, w = "#a9b0b8", 5.4
    for s in (-1, 1):
        b.box(s * w - .5, .5, 0, s * w + .5, 1.5, 5.4, PW, grey, hit=True)
        for k in range(4):
            b.box(s * w - .53, .47, 1. + 1.15 * k, s * w + .53, 1.53, 1.07 + 1.15 * k, PW, "#8b939c", skip="tb")
        q = sorted((s * 4.86, s * 4.78))
        b.box(q[0], 1.5, .1, q[1], 6.2, 2.3, "M_Metal", "#b9c2c9", skip="")
        b.hit(q[0], 1.5, 0, q[1], 6.2, 2.3)
        for k in range(9):
            y = 1.75 + .5 * k
            b.box(q[0] - .03, y, .1, q[1] + .03, y + .07, 2.45, "M_Metal", "#e4e9ec", skip="b")
    b.box(-w - .7, .6, 5.4, w + .7, 1.4, 7.0, PW, "#2767ad", skip="")
    b.box(-w - .78, .54, 5.32, w + .78, 1.46, 5.42, PW, grey, skip="")
    b.box(-w - .78, .54, 6.98, w + .78, 1.46, 7.08, PW, grey, skip="")
    text(b, "UNIVERSITY OF VETERINARY &", .75, .6, 6.35, .36, WHITE, .02, bold=.015)
    text(b, "ANIMAL SCIENCES SAKRAND", .75, .6, 5.72, .36, WHITE, .02, bold=.015)
    for r, c, d in ((.62, WHITE, .02), (.5, "#8fbcdc", .03), (.26, WHITE, .04)):
        b.add([(-5.2 + r * math.cos(math.tau * k / 14), .6 - d, 6.2 + r * math.sin(math.tau * k / 14)) for k in range(14)], [tuple(range(14))], PW, c)
    text(b, "SAKRAND CAMPUS", 9.5, .32, 1.3, .32, WHITE, .02, bold=.015)
    b.box(7.6, .32, .9, 11.4, .5, 2., PW, "#2767ad", skip="")
    for a, c in ((-64.6, -w - .5), (w + .5, 64.6)):
        run_wall(b, a, .9, c, .9, 2., PW, "#d6d3ca", cap="#b9b5aa", capmat=PW, pillar=PW, pitch=7.)
    for q in ((-64.6, .9, -64.6, 89.6), (64.6, .9, 64.6, 89.6), (-64.6, 89.6, 64.6, 89.6)):
        run_wall(b, *q, h=2.2, pitch=11)
    b.box(7.4, 3.4, 0, 10.4, 6.6, 2.8, PW, "#d6d3ca", hit=True)            # guard room
    b.box(7.1, 3.1, 2.8, 10.7, 6.9, 2.98, PW, "#2767ad", skip="")
    with b.at(7.4, 5., 0, -90):
        window(b, 0, 1., 1.6, 1.1, frame=DARK)


def grounds(b):
    """Drive from the gate, parking court with a fountain, hedges and striped kerbs."""
    b.part("Grounds")
    b.plane(-5., 0.9, 5., 30., .025, "M_Asphalt", "#e2d8c8", cell=10)
    b.plane(-30.8, 30., 30.8, YB, .025, "M_Paving", "#efe4d4", cell=13)
    b.plane(-42., 24., 42., 30., .03, "M_Asphalt", "#e2d8c8", cell=14)
    for s in (-1, 1):
        kerb(b, s * 5.2, 7.5, s * 5.2, 23.8, seg=1.05)
        kerb(b, s * 5.2, 23.8, s * 41., 23.8, seg=1.2)
        kerb(b, s * 7.5, 30.2, s * 29., 30.2, seg=1.2)
        a, c = sorted((s * 5.4, s * 41.))
        b.plane(a, 7.5, c, 23.7, .03, "M_Grass", "#e6e6b8", cell=9)
        a, c = sorted((s * 6.4, s * 40.))
        hedge(b, a, 21.8, c, 22.9, .95, 5 + s, 2.6)
        a, c = sorted((s * 6.2, s * 7.4))
        hedge(b, a, 8.5, c, 20.6, 1.2, 9 + s, 2.6)
        for i in range(7):
            bush(b, s * (11 + 4.4 * i), 31.2, .55, .8 + .25 * jitter(i + s), i)
        for i in range(8):                                  # marked parking on the court
            x = s * (9. + 2.7 * i)
            b.quad((x - .06, 46., .035), (x + .06, 46., .035), (x + .06, 51., .035), (x - .06, 51., .035), "M_Lettering", "#ece6d6")
        lamp(b, s * 6.6, 26.5 + 4.6, 6.)
        lamp(b, s * 28., 60., 6.)
    # stepped blue fountain on a round bed
    cy = 38.
    b.lathe(0, cy, 0, [(4.6, 0, "#2459a8"), (4.6, .3, "#d9d4c8"), (4.3, .3, "#d9d4c8"), (4.3, .1)], 20, PW, "#2459a8")
    b.lathe(0, cy, 0, [(4.3, .1), (0, .1)], 20, "M_Grass", "#dfe6a8")
    for i in range(6):
        r = 2.5 - .4 * i
        b.box(-r, cy - r, .1 + .36 * i, r, cy + r, .46 + .36 * i, "M_TileBlueWhite", "#8fd6d0")
    b.hit(-4.4, cy - 4.4, 0, 4.4, cy + 4.4, 1.)
    for i in range(8):
        a = math.tau * (i + .5) / 8
        bush(b, 3.6 * math.cos(a), cy + 3.6 * math.sin(a), .4, .6, i)
    # open-sided cattle shed for the teaching farm
    x0, x1, y0, y1 = 45., 61., 12., 26.
    for i in range(4):
        for y in (y0, y1):
            x = x0 + (x1 - x0) * i / 3
            b.box(x - .15, y - .15, 0, x + .15, y + .15, 3.4, PW, STONE, hit=True)
    q = [(x0 - .8, y0 - .8, 3.3), (x1 + .8, y0 - .8, 3.3), (x1 + .8, 19., 4.9), (x0 - .8, 19., 4.9), (x1 + .8, y1 + .8, 3.3), (x0 - .8, y1 + .8, 3.3)]
    b.add(q, [(0, 1, 2, 3), (3, 2, 4, 5)], "M_MetalCorrugated", "#b5c8c4")
    b.add([(a, c, z - .1) for a, c, z in q], [(3, 2, 1, 0), (5, 4, 2, 3)], "M_MetalCorrugated", "#7f8f8c")
    for y in (17.6, 20.4):
        b.box(x0 + .6, y - .4, 0, x1 - .6, y + .4, .7, "M_Concrete", hit=True)
    b.plane(x0, y0, x1, y1, .03, "M_Dirt", cell=8)


def lod1(b):
    b.part("LOD1")
    n, L = 7, 7 * BAY
    x1 = 7.4 + L

    def range_(hl, deg, x, y):
        with b.at(x, y, 0, deg):
            b.quad((-hl, 0, 0), (hl, 0, 0), (hl, 0, H), (-hl, 0, H), PW, STONE)
            b.quad((-hl, -.04, H - .1), (hl, -.04, H - .1), (hl, -.04, H + .15), (-hl, -.04, H + .15), PW, DARK)
            for f in (0, 1):
                for i in range(n):
                    lo_arch(b, -hl + BAY * (i + .5), 2.45, FL * f + .9 * f, FL * f + 2.05, 1., -.02, PW, "#6b675f")
    for s in (-1, 1):
        range_(L / 2, 0, s * (7.4 + L / 2), YB)
        xw = s * (x1 + 1.)
        range_(L / 2, -90 * s, xw, YB - L / 2)
        xa, xb = sorted((xw, xw + s * 11.4))
        b.box(xa, YB - L, 0, xb, YB + 13., H, PW, STONE, skip="b" + ("l" if s > 0 else "r"))
        b.lathe(xw + s * 5.6, YB - L - 1.4, 0, [(RT, 0), (RT, H + 1., DARK), (RT, H + 1.2, "#a89a80"), (0, H + 1.2)], 14, PW, STONE)
        for q in ((5.2, 7.5, 5.4, 23.8), (5.2, 23.7, 41., 23.9)):
            a, c = sorted((s * q[0], s * q[2]))
            b.box(a, q[1], 0, c, q[3], .24, PW, "#7a7168")
        a, c = sorted((s * 6.4, s * 40.))
        b.box(a, 21.8, 0, c, 22.9, 1., "M_Grass", "#f0f8dc")
        a, c = sorted((s * 5.4, s * 41.))
        b.plane(a, 7.5, c, 23.7, .03, "M_Grass", "#e6e6b8")
        b.box(s * 5.4 - .5, .5, 0, s * 5.4 + .5, 1.5, 5.4, PW, "#a9b0b8")
        a, c = sorted((s * 5.9, s * 64.6))
        b.box(a, .8, 0, c, 1., 2., PW, "#d6d3ca")
        b.box(s * 64.6 - .1, .9, 0, s * 64.6 + .1, 89.6, 2.2, "M_Brick")
    b.box(-x1, YB + .5, 0, x1, YB + 13., H, PW, STONE, skip="bf")
    b.box(-64.6, 89.4, 0, 64.6, 89.6, 2.2, "M_Brick")
    P = [(-7.4, YB + .4), (-4.4, YB - 3.2), (4.4, YB - 3.2), (7.4, YB + .4)]
    h = H + 1.1
    b.add([(x, y, z) for z in (0, h) for x, y in P], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (4, 5, 6, 7)], PW, STONE)
    lo_arch(b, 0, 3.2, .3, 2., 1.5, YB - 3.2, "M_Glass", WHITE, "round")
    b.beam((0, YB - 1.6, h), (0, YB - 1.6, h + 5.2), .1, "M_Metal")
    f = [(0, h + 3.7), (1.8, h + 3.7), (1.8, h + 4.9), (0, h + 4.9)]
    b.quad(*[(x, YB - 1.62, z) for x, z in f], "M_Fabric", "#0b5a33")
    b.quad(*[(x, YB - 1.58, z) for x, z in f[::-1]], "M_Fabric", "#0b5a33")
    b.box(-6.1, .6, 5.4, 6.1, 1.4, 7., PW, "#2767ad", skip="")
    b.box(-61., 12.5, 0, -43., 22., 4.75, PW, "#f7f6f2")
    for x, w, t in ((-58., 5., 3.9), (-52., 5.2, 4.1), (-46., 5., 3.9)):
        lo_arch(b, x, w, .75, 3.2, t - 3.2, 12.5, PW, "#77746c", "round")
    b.add([(-55.3, 12.4, 4.75), (-48.7, 12.4, 4.75), (-52., 12.4, 6.7)], [(0, 1, 2)], PW, "#f7f6f2")
    b.quad((44.2, 11.2, 3.3), (61.8, 11.2, 3.3), (61.8, 19., 4.9), (44.2, 19., 4.9), "M_MetalCorrugated", "#b5c8c4")
    b.quad((44.2, 19., 4.9), (61.8, 19., 4.9), (61.8, 26.8, 3.3), (44.2, 26.8, 3.3), "M_MetalCorrugated", "#b5c8c4")
    b.plane(-5., .9, 5., 30., .025, "M_Asphalt", "#e2d8c8")
    b.plane(-31., 30., 31., YB, .025, "M_Paving", "#efe4d4")
    b.lathe(0, 38., 0, [(3., .1), (0, 2.3)], 4, "M_TileBlueWhite", "#8fd6d0", turn=math.pi / 4)


def build():
    b = Builder(NAME)
    main_building(b)
    vet_block(b, -52., 12.)
    gateway(b)
    grounds(b)
    lod1(b)
    return b.finish(MAX, LOT)


VIEWS = [
    ("photo", (-8., 25.4, 2.6), (1.2, 60., 4.2), 20, -30, "45-sakrand.jpg"),
    ("vet", (-52., 1.3, 1.9), (-52., 12., 3.3), 20, -25, "46-sakrand.jpg"),
    ("gate", (-4., -13., 1.7), (1., 2., 3.6), 24, -30, "47-sakrand.jpg"),
    ("aerial", (-70., -55., 55.), (0, 42., 0.), 30, -35, None),
    ("lod1_aerial", (-70., -55., 55.), (0, 42., 0.), 30, -35, None),
]
