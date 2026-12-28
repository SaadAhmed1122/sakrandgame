"""LANDMARK_Mosque: white neighbourhood mosque, three pointed arches, four slim ringed minarets, curved gables."""
import math

from core import WHITE, Builder
from forms import OFFWHITE, Op, band, dome, finial, jali, lo_arch, panel, ribbon, stairs, wall
from sitework import bush, run_wall, window

NAME, LOT, MAX = "LANDMARK_Mosque", (28, 26), (14_000, 1_500)
PW, BLACK, BLUE = "M_PlasterWhite", "#2b3036", "#8fa0ff"
PEACH, CORAL, SAND, GREEN = "#e2ab86", "#d4694a", "#d9bf8c", "#2f8f82"
YF, YB, HWALL = 9.6, 25.2, 6.3                 # facade line, back wall, canopy height
CX, BAY = 1.4, 5.5                              # facade centre, bay pitch
EIGHTH = math.pi / 8


def ringed_minaret(b, x, y):
    """Black tile pilaster, blue tiled shaft, peach galleries, black and white rings, lantern and cap."""
    n = 8
    b.box(x - .42, y - .3, 0, x + .42, y + .4, HWALL + .35, "M_TileNavy", "#3a3f4c", skip="bk")
    for s in (-1, 1):
        a, c = sorted((x + s * .42, x + s * .56))
        b.box(a, y - .22, 0, c, y + .1, HWALL + .1, PW, WHITE, skip="bk")
    z = HWALL + .35
    b.cyl(x, y, z, z + 3.3, .40, "M_TileNavy", "#b9c4ff", r1=.37, n=n, cap=False, turn=EIGHTH)
    def gallery(z, r):
        b.lathe(x, y, z, [(r, 0, PEACH), (r * 1.15, .18, "#c98a68"), (r * 1.55, .5, PEACH), (r * 1.55, .62, "#8e3f34"), (r * 1.5, .66, PEACH),
                          (r * 1.5, .92, "#f0cdb2"), (r * .8, .94, PEACH)], n, PW, PEACH, turn=EIGHTH)
    gallery(z + 3.3, .37)
    z += 4.2
    rings = []
    for i in range(8):                          # black and white torus rings
        zz, c = .24 * i, WHITE if i % 2 else "#1f3b38"
        rings += [(.27, zz, c), (.34, zz + .12, c)]
    b.lathe(x, y, z, rings + [(.27, 1.92)], n, PW, WHITE)
    z += 1.92
    gallery(z, .30)
    z += .9
    b.cyl(x, y, z, z + 1.15, .17, PW, "#8e3f34", n=6, cap=False)
    for k in range(6):
        a = math.tau * k / 6
        b.cyl(x + .31 * math.cos(a), y + .31 * math.sin(a), z, z + 1.15, .06, PW, PEACH, n=4, cap=False)
    b.lathe(x, y, z + 1.1, [(.25, 0, PEACH), (.55, .08, "#23414a"), (.52, .2, "#23414a"), (.36, .24)], n, PW, PEACH, turn=EIGHTH)
    dome(b, x, y, z + 1.32, .38, .55, col="#dcc3ad", n=10, rows=4, bulge=.2, ribs=5, rib_col=GREEN, rib_w=.09, rib_h=.03)
    finial(b, x, y, z + 1.83, .95, col=PEACH, ring=GREEN, skirt=0, n=6, beads=2)


def gable(b, x, w, y, curved):
    """Curved parapet with a dark edge over each bay; the centre one is a low arch."""
    z0, n = HWALL + .3, 12
    def top(q):
        s = abs(q - x) / (w / 2)
        if curved:
            return z0 + (.8 if s > .97 else 1.) + .55 * (1 - s * s)
        return z0 + (.8 if s > .97 else 1.0) + 1.0 * max(0, 1 - s) ** 1.6
    xs = [x - w / 2 + w * i / n for i in range(n + 1)]
    wall(b, x - w / 2, x + w / 2, z0 - .3, z0 + 3, PW, WHITE, y=y + .1, t=.25, topf=top, brk=xs, hit=False, back=(PW, OFFWHITE), step=9)
    ribbon(b, [(q, top(q)) for q in xs], y + .1, -.02, .13, .09, "M_TileNavy", "#3a3f4c")


def canopy(b, x, w, y, curved):
    """Coral-edged slab over a bay, bowed forward in the centre."""
    n = 10 if curved else 1
    f = lambda t: -(1.0 + (.55 * math.sin(math.pi * t) if curved else 0))
    P = [(x - w / 2 + w * i / n, y + f(i / n)) for i in range(n + 1)]
    z0, z1 = HWALL, HWALL + .32
    for (xa, ya), (xb, yb) in zip(P, P[1:]):
        b.quad((xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1), PW, CORAL)
        b.quad((xa, ya, z1), (xb, yb, z1), (xb, y + .1, z1), (xa, y + .1, z1), PW, "#cfc8ba")
        b.quad((xa, y + .1, z0), (xb, y + .1, z0), (xb, yb, z0), (xa, ya, z0), PW, "#eeeae0")
    for s, (px, py) in ((-1, P[0]), (1, P[-1])):
        q = [(px, y + .1, z0), (px, py, z0), (px, py, z1), (px, y + .1, z1)]
        b.quad(*(q if s < 0 else q[::-1]), PW, CORAL)


def facade(b):
    b.part("Facade")
    w = BAY * 3
    ops = [Op(CX + BAY * i, 3.5, 0, 2.75, 1.65, n=10, walk=True) for i in (-1, 0, 1)]
    for o in ops:                                # wider pointed arch with straight shoulders
        o.kind = "point"
    wall(b, CX - w / 2, CX + w / 2, 0, HWALL, PW, WHITE, y=YF, t=.45, ops=ops, back=(PW, "#e6dfd0"), reveal=(PW, "#e6dfd0"))
    for o in ops:
        band(b, o, YF, 0, .2, .05, "M_TileNavy", "#3a3f4c")
        x, curved = o.cx, o.cx == CX
        gable(b, x, BAY - .75, YF, curved)
        canopy(b, x, BAY - (.7 if curved else .0), YF, curved)
        b.box(x - BAY / 2 + .5, YF - .03, HWALL - .22, x + BAY / 2 - .5, YF, HWALL - .1, "M_TileNavy", "#3a3f4c", skip="k")
        b.light(x, YF + 1.8, 4.6)
    for i in range(4):
        ringed_minaret(b, CX - w / 2 + BAY * i, YF)
        b.hit(CX - w / 2 + BAY * i - .5, YF - .3, 0, CX - w / 2 + BAY * i + .5, YF + .45, 14)


def body(b):
    b.part("Body")
    w, yi = BAY * 3, YF + 4.2
    x0, x1 = CX - w / 2, CX + w / 2
    b.plane(x0, YF - 1.4, x1, yi, .05, "M_Marble", "#f0e2cc", cell=5.5)
    doors = [Op(CX + BAY * i, 1.9, .05, 2.3, .95, n=8) for i in (-1, 0, 1)]
    wall(b, x0, x1, 0, 5., PW, "#ebe4d4", y=yi, t=.3, ops=doors, ends=False, top=False, hit=False)
    for i, o in enumerate(doors):               # dark red doors with a glazed head
        panel(b, Op(o.cx, o.w, .05, o.spring, 0, "flat"), yi + .12, "M_Wood", "#7a2c26")
        panel(b, Op(o.cx, o.w, o.spring, o.spring, o.rise), yi + .12, "M_Glass")
        band(b, o, yi, 0, .12, .05, "M_Wood", "#7a2c26")
        for s in (-1, 1):
            for z in (.35, 1.35):
                b.box(o.cx + s * .47 - .32, yi + .07, z, o.cx + s * .47 + .32, yi + .12, z + .8, "M_Wood", "#a5463c", skip="kb")
            window(b, o.cx + s * 1.75, 1.0, .8, 1.5, yi, "#7a2c26", "M_Wood", "#8a352d", sill=False, mat="M_Wood")
    q = [(x0, YF + .45, 5.), (x1, YF + .45, 5.), (x1, yi, 5.), (x0, yi, 5.)]
    b.quad(*q[::-1], PW, "#f0ece2")
    for s, x in ((-1, x0), (1, x1)):             # side walls, plastered sand like the photo
        with b.at(x, (YF + YB) / 2 + .2, 0, 90 * s):
            hl = (YB - YF) / 2 - .2
            wall(b, -hl, hl, 0, HWALL, PW, SAND, t=.3, ops=(), ends=False, hit=False)
            for z in (2.2, 5.6, 9.):
                window(b, s * (z - 5.) + s * .6, 1.3, 1.3, 1.7, frame=WHITE, bars=3)
        q = [(x - s * .3, YF + .45, 0), (x - s * .3, yi, 0), (x - s * .3, yi, 5.), (x - s * .3, YF + .45, 5.)]
        b.quad(*(q if s < 0 else q[::-1]), PW, "#ebe4d4")
        b.hit(*((x0, YF, 0, x0 + .3, yi) if s < 0 else (x1 - .3, YF, 0, x1, yi)), HWALL)
    with b.at(CX, YB, 0, 180):
        wall(b, -w / 2, w / 2, 0, HWALL, PW, SAND, t=.3, ends=False, hit=False)
        b.box(-1.1, -.55, 0, 1.1, 0, 3.6, PW, SAND, skip="bk")          # mihrab projection
    b.hit(x0, yi, 0, x1, YB, HWALL)
    z = HWALL - .02
    b.quad((x0, YF + .3, z), (x1, YF + .3, z), (x1, YB, z), (x0, YB, z), "M_Roof")
    for q in ((x0, YB - .25, x1, YB), (x0, YF + .5, x0 + .25, YB), (x1 - .25, YF + .5, x1, YB)):
        b.box(*q[:2], z, *q[2:], z + .8, PW, SAND)
    b.cyl(CX, YF + 3., z, z + .9, 2., PW, WHITE, n=24)          # green dome over the centre bay
    b.lathe(CX, YF + 3., z + .85, [(2.0, 0), (2.15, .08), (2.15, .22), (1.95, .28)], 24, PW, CORAL)
    top = dome(b, CX, YF + 3., z + 1.1, 1.9, 1.75, col=GREEN, n=24, rows=7, ribs=8, rib_col="#e9e4d6", rib_w=.16, rib_h=.05, bulge=.12)
    finial(b, CX, YF + 3., top(.6), 1.7, col="#c4503c", ring="#e9e4d6", skirt=.3, lobes=8)


def yard(b):
    b.part("Yard")
    x0, x1 = -13.7, 13.7
    b.plane(x0, .4, x1, YF - 1.4, .03, "M_Paving", cell=7)
    for xa, xb in ((x0, CX - 2.), (CX + 2., x1)):
        run_wall(b, xa, .5, xb, .5, 1.6, PW, "#ead9b4", cap=CORAL, capmat=PW, pillar=PW, pitch=4)
    for s in (-1, 1):
        x = CX + s * 2.2
        b.box(x - .32, .15, 0, x + .32, .85, 3.3, "M_TileNavy", "#b9c4ff", hit=True)
        b.box(x - .4, .08, 3.3, x + .4, .92, 3.45, PW, CORAL, skip="")
        dome(b, x, .5, 3.45, .3, .4, col=GREEN, n=8, rows=3, bulge=.15)
    o = Op(CX, 3.7, 3.45, 3.45, .75, n=8)
    ribbon(b, o.curve(), .35, 0, .3, .0, PW, WHITE)
    with b.at(2 * CX, .65, 0, 180):
        ribbon(b, o.curve(), 0, 0, .3, .0, PW, WHITE)
    for s in (-1, 1):                           # open steel gate leaves
        q = sorted((CX + s * 1.86, CX + s * 1.8))
        b.box(q[0], .9, .1, q[1], 2.6, 2.2, "M_Metal", "#2f7f6a", skip="")
    run_wall(b, x0, .5, x0, YB, 2.4, PW, SAND, cap=SAND, capmat=PW, pillar=PW)
    run_wall(b, x1, .5, x1, YB, 2.4, PW, SAND, cap=SAND, capmat=PW, pillar=PW)
    run_wall(b, x0, YB, CX - BAY * 1.5, YB, 2.4, PW, SAND, cap=SAND, capmat=PW, pillar=PW)
    run_wall(b, CX + BAY * 1.5, YB, x1, YB, 2.4, PW, SAND, cap=SAND, capmat=PW, pillar=PW)
    # roof stair along the left side, behind a solid parapet
    xs = CX - BAY * 1.5
    stairs(b, xs - 2.2, xs - .15, YF - .2, YF + 9.4, 0, HWALL, 24, "M_Concrete")
    for x in (xs - 2.35, ):
        V = [(x - .2, YF - .4, 0), (x, YF - .4, 0), (x, YF + 9.4, 0), (x - .2, YF + 9.4, 0),
             (x - .2, YF - .4, 1.), (x, YF - .4, 1.), (x, YF + 9.4, HWALL + 1.), (x - .2, YF + 9.4, HWALL + 1.)]
        b.add(V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], PW, SAND)
    b.hit(xs - 2.55, YF - .4, 0, xs, YF + 9.4, HWALL)
    # ablution trough
    b.box(10.8, 2.4, 0, 13.4, 6.4, .45, "M_TileBlueWhite", hit=True)
    b.box(11.6, 2.6, .45, 12.6, 6.2, 1.1, "M_TileBlueWhite")
    for i in range(4):
        b.tube([(11.6, 3.1 + .9 * i, .9), (11.4, 3.1 + .9 * i, .92), (11.36, 3.1 + .9 * i, .82)], .025, "M_Metal", "#cfd2d4", 4)
    for i, (x, y) in enumerate(((-12.6, 1.8), (-12.7, 4.6), (-12.5, 7.2), (6., 1.6))):
        bush(b, x, y, .6, .9, i)
    b.hit(x0, .6, 0, x1, YF - .3, 3., novehicle=True)


def lod1(b):
    b.part("LOD1")
    w = BAY * 3
    x0, x1 = CX - w / 2, CX + w / 2
    b.box(x0, YF, 0, x1, YB, HWALL, PW, SAND, skip="bf")
    b.quad((x0, YF, 0), (x1, YF, 0), (x1, YF, HWALL), (x0, YF, HWALL), PW, WHITE)
    b.box(x0 - .2, YF - 1., HWALL, x1 + .2, YF + .2, HWALL + .32, PW, CORAL, skip="")
    for i in (-1, 0, 1):
        x = CX + BAY * i
        lo_arch(b, x, 3.9, 0, 2.75, 1.85, YF, "M_TileNavy", "#3a3f4c")
        lo_arch(b, x, 3.5, 0, 2.75, 1.65, YF - .03, PW, "#6f675c")
        z = HWALL + .3
        P = [(x - 2.4, z), (x + 2.4, z), (x + 2.4, z + .9), (x, z + (1.5 if not i else 1.9)), (x - 2.4, z + .9)]
        b.add([(a, YF, c) for a, c in P] + [(a, YF + .3, c) for a, c in P], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (3, 2, 7, 8), (4, 3, 8, 9)], PW, WHITE)
    for i in range(4):
        x, z = x0 + BAY * i, HWALL + .3
        b.box(x - .42, YF - .3, 0, x + .42, YF, z, "M_TileNavy", "#3a3f4c", skip="bk")
        b.lathe(x, YF, z, [(.4, 0, "#26379a"), (.38, 3.3, PEACH), (.58, 3.8, PEACH), (.3, 4.2, "#a9b5b2"), (.3, 6.1, PEACH), (.46, 6.7, PEACH), (.36, 7., "#b97f64"),
                          (.36, 8.2, "#23414a"), (.52, 8.35, "#dcc3ad"), (.36, 8.8, PEACH), (0, 10.)], 6, PW)
    b.lathe(CX, YF + 3., HWALL, [(2., 0, WHITE), (2., 1.), (1.7, 2.), (.9, 2.7), (.12, 2.9), (0, 4.6)], 10, PW, GREEN)
    for q in ((-13.7, .4, CX - 2, .6, 1.7), (CX + 2, .4, 13.7, .6, 1.7), (-13.8, .4, -13.6, YB, 2.5), (13.6, .4, 13.8, YB, 2.5)):
        b.box(*q[:2], 0, *q[2:], PW, "#ead9b4")
    b.box(x0 - 2.5, YF + 4, 0, x0, YF + 9.4, HWALL, PW, SAND)
    b.plane(-13.7, .4, 13.7, YF, .03, "M_Paving")


def build():
    b = Builder(NAME)
    facade(b)
    body(b)
    yard(b)
    lod1(b)
    return b.finish(MAX, LOT)


VIEWS = [
    ("photo", (1.2, .2, 1.7), (1.3, 9.6, 6.1), 16, -30, "51-sakrand.jpg"),
    ("street", (-13., -14., 2.), (1., 9., 5.4), 26, -35, None),
    ("back", (22., 40., 14.), (0, 14., 3.), 28, 150, None),
    ("lod1", (-13., -14., 2.), (1., 9., 5.4), 26, -35, None),
]
