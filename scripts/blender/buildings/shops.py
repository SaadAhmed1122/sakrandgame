"""Twelve bazaar shops on 4.0 x 7.0 m lots. LOD0 at most 1,200 triangles, LOD1 at most 90."""
import math

from meshlib import Builder, shade
from parts import (CEMENT, GOODS, ac_unit, balusters, cable, chajja, cloth_awning, corrugated, counter, dish, drain,
                   interior, jali, laundry, mast, patch, pipe, plinth, posters, railing, rebar, shelves, shutter,
                   side_wall, snack_strips, steel_door, streaks, tank, window)
from furnish import crate, drum, sack, tube_light, tyre

W = 2.0
F = .25          # shop floor above the street
P, T, C, B = "M_Plaster", "M_PaintTint", "M_Concrete", "M_Brick"
TURQ = "#3fb7c4"


def shell(b, h, wall, col=1.0, parapet=.45, sides=1.0, floors=(), depth=7.0):
    """Side and back walls, dusty roof and parapet. Side walls show at corners and above lower neighbours."""
    side = shade(col, sides)
    d = depth
    zr = h - parapet
    t = .12
    with b.both():
        b.face([(-W, d, 0), (-W, 0, 0), (-W, 0, h), (-W, d, h)], wall, side)
        b.face([(W, 0, 0), (W, d, 0), (W, d, h), (W, 0, h)], wall, side)
        b.face([(-W, .15, zr), (W, .15, zr), (W, d - t, zr), (-W, d - t, zr)], "M_Roof")
    for s in (-1, 1):
        side_wall(b, s, W, .02, d, h, (C, .7) if wall == T else (T, .8), 1.05, low=False)
    with b.at(0, d, 0, rz=180):
        holes = [(-.5, .4, z + 1.3, z + 2.2) for z in floors]
        b.wall(-W, W, 0, h, 0, wall, side, holes, .1, low=False)
        with b.lod1():
            b.face([(-W, 0, 0), (W, 0, 0), (W, 0, h), (-W, 0, h)], wall, side)
        for x0, x1, z0, z1 in holes:
            b.face([(x0, .1, z0), (x1, .1, z0), (x1, .1, z1), (x0, .1, z1)], "M_Glass")
    if parapet > .05:
        for x0, y0, x1, y1, s in ((-W, 0, -W + t, d, "ldbf"), (W - t, 0, W, d, "rdbf"), (-W + t, d - t, W - t, d, "bdlr")):
            b.box(x0, y0, zr, x1, y1, h, wall, side, skip=s)
        with b.lod1():
            b.face([(-W, d - t, zr), (W, d - t, zr), (W, d - t, h), (-W, d - t, h)], wall, side)


def sign(b, z, y=-.12, tilt=9, frame="M_MetalRust", struts=True):
    """The shop's only 3.9 x 0.98 m board: tilted forward, steel frame, struts. z is the bottom edge."""
    with b.at(0, y, z, rx=tilt):
        with b.both():
            b.face([(-1.95, 0, 0), (1.95, 0, 0), (1.95, 0, .98), (-1.95, 0, .98)], "M_Sign", 1.0, [(0, 0), (1, 0), (1, 1), (0, 1)])
            b.face([(1.95, .04, 0), (-1.95, .04, 0), (-1.95, .04, .98), (1.95, .04, .98)], frame, .6)
        b.box(-1.985, -.03, .98, 1.985, .05, 1.02, frame, 1.0, skip="lrb")
        b.box(-1.985, -.03, -.035, 1.985, .05, .005, frame, 1.0, skip="lrb")
        for x in (-1.968, 1.968):
            b.box(x - .018, -.03, 0, x + .018, .05, .98, frame, 1.0, skip="tdb")
    if struts:
        a = math.radians(tilt)
        for x in (-1.3, 1.3):
            b.tube([(x, y - .98 * math.sin(a) + .05, z + .95), (x, .05, z + 1.05)], .018, frame)


def pillars(b, mat, col, xs=(-1.82, 1.82), w=.36, z=2.75, dado=None):
    """Square pillars with chamfered front edges, a painted dado and chipped patches."""
    with b.lod1():
        b.face([(-W, .56, F), (W, .56, F), (W, .56, z), (-W, .56, z)], "M_Dark")
    for x in xs:
        a, c = max(-W - .008, x - w / 2), min(W + .008, x + w / 2)      # just outside the side wall, or the two flicker
        for z0, z1, k in (((F - .05, 1.1, dado), (1.1, z, col)) if dado else ((F - .05, z, col),)):
            e = .035
            for q in (((a, .5), (a, e)), ((a, e), (a + e, 0)), ((a + e, 0), (c - e, 0)), ((c - e, 0), (c, e)), ((c, e), (c, .5))):
                (xa, ya), (xb, yb) = q
                b.face([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], mat, k)
        with b.lod1():
            b.face([(a, 0, 0), (c, 0, 0), (c, 0, z), (a, 0, z)], mat, col)
        patch(b, x + .03, .75 + .5 * b.rng.random(), .26, .6, 0, C, .55)
        patch(b, x - .04, 1.8 + .5 * b.rng.random(), .2, .3, 0, C, .6)


def lintel(b, mat, col, z0=2.65, z1=3.3, y=.0):
    b.box(-W, y, z0, W, .5, z1, mat, col, skip="blrt")
    with b.lod1():
        b.face([(-W, y, z0), (W, y, z0), (W, y, z1), (-W, y, z1)], mat, col)


def coping(b, z, mat, col=1.0, over=.05, t=.08, back=.16):
    b.box(-W, -over, z, W, back, z + t, mat, col, skip="lrb")


def wires(b, z, y=-.05, n=2):
    """Dangling supply cables along the front with a meter box."""
    for i in range(n):
        cable(b, (-W, y - .03 * i, z + .1 * i), (W, y - .03 * i, z - .12 + .07 * i), .12 + .1 * i, seg=6)
    zb = z - .5 if z < 3 else z + .25
    b.box(1.5, y - .09, zb, 1.74, 0, zb + .34, "M_Metal", .8, skip="b")


# ---- one storey ------------------------------------------------------
def shop_01():
    """Police Line market unit: closed shutter, turquoise pillars, rusty tin awning on pipes."""
    b = Builder(101)
    k = "#e8dfc9"
    plinth(b, -W, W, .6, F, C)
    shell(b, 3.55, P, k)
    pillars(b, P, TURQ, w=.4)
    lintel(b, P, k)
    b.wall(-W, W, 3.3, 3.55, 0, P, k, low=False)
    shutter(b, -1.62, 1.62, F, 2.65, .42, band=.72)
    corrugated(b, -1.98, 1.98, -1.12, 2.28, .0, 2.66)
    for x in (-1.9, 1.9):
        pipe(b, (x, -1.06, 0), (x, -1.06, 2.27), .028)
        pipe(b, (x, -1.06, 2.22), (x, 0, 2.6), .02, n=3)
    b.bar((-1.95, -1.08, 2.24), (1.95, -1.08, 2.24), .05, "M_MetalRust", 1.0, .04)
    sign(b, 2.76, -.1)
    with b.both():
        b.box(-W, -.62, 0, -W + .09, 0, .95, C, 1.0, skip="db")
    streaks(b, -1.9, 1.9, 2.7, 0, P, k, 4, .4)
    coping(b, 3.55, C)
    tank(b, .9, 4.6, 3.1, .5, .95, stand=.25)
    mast(b, -1.2, 3, 3.1, 1.9)
    wires(b, 2.72, -.06)
    posters(b, [(-1.98, 1.35, .3, .4, "#d9c24a"), (1.72, 1.5, .24, .34, "#c94f7c")], 0)
    drum(b, 1.62, -.34, 0, col="#e08a2c", r=.22, h=.72)
    b.solid(-W, -.05, W, 7, 3.55)
    b.solid(-W, -.62, -W + .1, 0, .95)
    return b


def shop_02():
    """General store: shutter rolled up over a lit counter and shelves, striped cloth awning."""
    b = Builder(102)
    plinth(b, -W, W, .6, F, C)
    shell(b, 3.65, T, parapet=.5, sides=.85)
    pillars(b, T, 1.0, dado=.45)
    lintel(b, T, .95)
    b.wall(-W, W, 3.3, 3.65, 0, T, low=False)
    coping(b, 3.65, C)
    shutter(b, -1.64, 1.64, F, 2.65, .42, .76)
    interior(b, -1.64, 1.64, F, 2.65, .43, 3.6, front=.6, back=.2)
    shelves(b, -1.55, 1.55, F + .1, 2.45, 3.2, rows=5, per=8, k=.5)
    with b.at(-1.62, 2.3, 0, rz=90):
        shelves(b, -1.4, .7, F + .1, 2.4, -.32, rows=4, per=5, k=.55)
    counter(b, -1.5, .75, .55, 1.0, F, .95, k=.9)
    snack_strips(b, -1.55, 1.5, 2.03, .36, n=9, drop=.7)
    tube_light(b, .1, 1.4, 2.5, 1.2)
    cloth_awning(b, -1.95, 1.95, -1.05, 2.2, 0, 2.72)
    for x in (-1.9, 1.9):
        pipe(b, (x, -1.0, 0), (x, -1.0, 2.2), .022, n=3)
    sign(b, 2.78, -.1, 7)
    for i in range(3):
        sack(b, 1.3, -.32, .18 * i, rz=80 + 6 * i, s=.85)
    for i, c in enumerate(("#b3262d", "#2c5fa8")):
        crate(b, -1.5, -.3, .27 * i, "M_Plastic", c, .44, .3, .26, rz=5 * i)
    dish(b, -1, 2.2, 3.15, .55)
    b.solid(-W, -.05, W, 7, 3.65)
    return b


def shop_03():
    """Bare brick store with ribbed steel double doors and a shuttered hatch, brick openwork on the roof."""
    b = Builder(103)
    plinth(b, -W, W, .3, F, B, .9)
    shell(b, 3.35, B, parapet=.12)
    b.wall(-W, W, F, 3.23, 0, B, 1.0, [(-1.55, .25, F, 2.5), (.75, 1.6, 1.1, 2.35)], .22)
    for x0, x1, z in ((-1.7, .4, 2.5), (.6, 1.75, 2.35)):
        b.box(x0, -.02, z, x1, .1, z + .16, C, skip="b")
    steel_door(b, -1.55, .25, F, 2.5, .2)
    shutter(b, .75, 1.6, 1.1, 2.35, .2)
    b.box(.7, -.1, 1.02, 1.66, .06, 1.1, C, skip="b")
    b.box(-W, -.05, 3.23, W, .5, 3.35, C, skip="b")
    jali(b, -W, W, 3.35, .42, .02)
    for x in (-1.8, 1.8):
        rebar(b, x, .3, 3.35, 1.0, .09)
        rebar(b, x, 6.7, 3.35, .8, .09)
    sign(b, 2.7, -.1, 10)
    patch(b, 1.2, .72, .8, .45, 0, C)
    patch(b, -1.75, 2.0, .3, .5, 0, P, .9)
    drain(b, .5, 0, .1, 2.75)
    b.box(.72, -.42, .38, 1.9, -.08, .43, "M_Wood", "#f0c890")
    for x in (.8, 1.76):
        b.box(x, -.38, 0, x + .06, -.12, .38, "M_Wood", .9, skip="tdb")
    posters(b, [(-1.93, 1.3, .3, .42, "#c94f7c"), (.3, 1.5, .26, .3, "#3aa3a8")], 0)
    for i in range(3):
        sack(b, -.9 + .3 * i, 4.2, 3.23 + .17 * (i % 2), rz=20 * i, col="#b8b0a0")
    b.box(.4, 3.4, 3.23, 1.5, 4.2, 3.75, B, .9, skip="d")
    wires(b, 2.66)
    b.solid(-W, -.05, W, 7, 3.35)
    return b


def shop_04():
    """Two narrow bays, one open store and one shut; tin lip over the board, sacks and drums out front."""
    b = Builder(104)
    k = "#d9cdb4"
    plinth(b, -W, W, .6, F, C)
    shell(b, 3.9, P, k, parapet=.6)
    pillars(b, T, 1.0, (-1.84, .1, 1.84), .32)
    lintel(b, P, k, 2.6, 3.4)
    b.wall(-W, W, 3.4, 3.9, 0, P, k, [(-1.5, -1.0, 3.6, 3.8), (-.25, .25, 3.6, 3.8), (1.0, 1.5, 3.6, 3.8)], .12, back=True)
    coping(b, 3.9, C)
    shutter(b, -1.66, -.08, F, 2.6, .42)
    shutter(b, .28, 1.66, F, 2.6, .42, .86)
    interior(b, .28, 1.66, F, 2.6, .43, 4.2, front=.5, back=.1)
    shelves(b, .32, 1.62, F + .2, 2.3, 2.6, rows=4, per=5, k=.45)
    for i in range(3):
        for j in range(2):
            sack(b, .75 + .3 * (i % 2), 1.0 + .5 * i, F + .19 * j, rz=10 * i + 5 * j)
    corrugated(b, -1.98, 1.98, -.75, 3.52, 0, 3.74)
    for x in (-1.8, 0, 1.8):
        b.tube([(x, -.7, 3.49), (x, 0, 3.3)], .018, "M_MetalRust")
    sign(b, 2.5, -.16, 6)
    drum(b, -1.55, -.33, 0, r=.24, h=.8)
    drum(b, -1.0, -.35, 0, col="#e08a2c", r=.22, h=.7)
    drum(b, -.5, -.35, 0, col="#e6dcc4", r=.2, h=.6)
    for i in range(4):
        sack(b, 1.45, -.33, .17 * i, rz=5 * (-1) ** i, s=.9)
    wires(b, 2.52)
    streaks(b, -1.9, 1.9, 3.9, 0, P, k, 3, .3)
    tank(b, -1, 5, 3.3, .52, 1.0, col="#33383d", stand=.2)
    b.solid(-W, -.05, W, 7, 3.9)
    return b


# ---- two storeys -----------------------------------------------------
def shop_05():
    """Photo 41: dark open bay below, pink-brown brick above with small square windows in cream surrounds."""
    b = Builder(105)
    pk = "#ffc8ae"
    cr = "#efe4cc"
    f = .15
    plinth(b, -W, W, .6, f, C, step=0)
    shell(b, 7.0, B, parapet=.6, floors=(3.6,))
    pillars(b, T, 1.0, w=.34, z=3.0, dado=.4)
    with b.both():
        b.box(-W, 0, 2.85, W, .5, 3.9, T, .9, skip="blrt")
    interior(b, -1.66, 1.66, f, 2.85, .4, 5.6, front=.45, back=.06, tint="#c9bfa8")
    b.box(-1.66, .3, 2.5, 1.66, .55, 2.85, "M_Shutter", .7, skip="tlrb")
    b.wall(-W, W, 3.9, 7.0, 0, B, pk, [(-1.35, -.65, 4.9, 5.6), (.65, 1.35, 4.9, 5.6)], .16)
    for x in (-1, 1):
        for z in (4.8, 5.6):
            b.box(x - .42, -.05, z, x + .42, .02, z + .1, P, cr, skip="blr")
        for s in (-1, 1):
            b.box(x + s * .385 - .035, -.05, 4.9, x + s * .385 + .035, .02, 5.6, P, cr, skip="btd")
        window(b, x - .35, x + .35, 4.9, 5.6, .15, fcol="#6b5138", bars=3, panes=1)
    for z, d in ((6.42, .1), (3.82, .06), (6.95, .08)):
        b.box(-W, -d, z, W, .02 if z < 6.9 else .12, z + .13, P, cr, skip="blr")
    sign(b, 2.82, -.1, 8)
    ac_unit(b, -.4, 0, 4.05)
    streaks(b, -.55, .55, 6.42, 0, B, pk, 3, 1.1)
    streaks(b, -1.9, -1.45, 6.42, 0, B, pk, 1, 1.4)
    streaks(b, 1.45, 1.9, 6.42, 0, B, pk, 1, 1.4)
    streaks(b, -1.35, 1.35, 4.8, 0, B, pk, 3, .7)
    shelves(b, -1.5, 1.5, .3, 2.2, 4.8, rows=3, per=7, k=.25)
    for i in range(4):
        tyre(b, -1.25, 1.3, f + .19 * i)
    drum(b, 1.3, 1.5, f, col="#a8382f")
    crate(b, .9, 2.4, f, w=.6, d=.4, h=.4)
    wires(b, 4.0, -.08)
    tank(b, 1, 5, 6.4, .55, 1.1, col="#e8e5da", stand=.4)
    rebar(b, -1.7, .3, 7.05, .7, .08)
    with b.lod1():
        b.box(-W, -.1, 6.42, W, .02, 6.55, P, cr, skip="blr")
    b.solid(-W, -.05, W, 7, 7.0)
    return b


def shop_06():
    """Balcony house over a striped shutter, washing on the rail."""
    b = Builder(106)
    k = "#dccfb6"
    plinth(b, -W, W, .6, F, C)
    shell(b, 6.9, P, k, parapet=.55, floors=(3.5,))
    pillars(b, T, 1.0)
    lintel(b, T, .95, 2.6, 3.45)
    shutter(b, -1.64, 1.64, F, 2.6, .42, band=.55)
    with b.both():
        b.box(-W, -.9, 3.72, W, .1, 3.86, C, skip="b")
    for x in (-1.5, 0, 1.5):
        b.box(x - .07, -.7, 3.6, x + .07, 0, 3.72, C, skip="tb")
    b.wall(-W, W, 3.45, 6.35, 0, T, 1.0, [(-1.45, -.55, 3.86, 5.95), (.3, 1.4, 4.7, 5.9)], .2)
    window(b, .3, 1.4, 4.7, 5.9, .18, fcol="#3f6a58", bars=5, sill=(C, 1.0), curtain="#b3262d")
    b.box(-1.45, .12, 3.86, -.55, .18, 5.95, "M_Wood", "#90c8b0", skip="btdlr")
    for zz in (4.0, 4.95):
        for x in (-1.36, -.95):
            b.face([(x, .1, zz), (x + .32, .1, zz), (x + .32, .1, zz + .8), (x, .1, zz + .8)], "M_Wood", "#5f8f7a")
    railing(b, -1.98, 1.98, 3.86, .9, -.86, col="#8fb8bd", cross=True)
    for s in (-1, 1):
        with b.at(s * 1.97, 0, 0, rz=90 * s):
            railing(b, *((-.86, 0) if s > 0 else (0, .86)), 3.86, .9, 0, col="#8fb8bd", step=.3)
    laundry(b, -.2, 1.8, -.8, 5.6, n=3)
    chajja(b, -W, W, 6.35, 0, .7, C, 1.0, .09, .08)
    b.wall(-W, W, 6.44, 6.9, 0, T, 1.0, depth=.14, back=True)
    coping(b, 6.9, C)
    streaks(b, -1.8, 1.8, 6.88, 0, T, 1.0, 3, .35)
    streaks(b, -.4, .2, 6.3, 0, T, 1.0, 2, 1.4)
    sign(b, 2.62, -.12, 7)
    wires(b, 2.66, -.08)
    drain(b, 1.82, 0, 3.86, 6.4)
    dish(b, -1.1, 2, 6.35, .6, rz=-25)
    tank(b, .9, 5, 6.35, .55, 1.0)
    with b.lod1():
        b.face([(-W, -.88, 4.7), (W, -.88, 4.7), (W, -.88, 4.78), (-W, -.88, 4.78)], "M_Metal", "#8fb8bd")
    b.solid(-W, -.05, W, 7, 6.9)
    return b


def shop_07():
    """Concrete frame with an unfinished upper floor: half-laid brick, props, tarpaulin, starter bars."""
    b = Builder(107)
    plinth(b, -W, W, .6, F, C)
    shell(b, 3.55, B, parapet=.0)
    pillars(b, C, 1.0)
    lintel(b, C, 1.0, 2.6, 3.35)
    shutter(b, -1.64, .1, F, 2.6, .42)
    b.box(.1, .1, F, .4, .5, 2.6, C, skip="tdb")
    b.wall(.4, 1.64, F, 2.6, .3, B)
    with b.both():
        b.box(-W, -.12, 3.35, W, 7, 3.56, C, skip="tbd")
        b.box(-W, 0, 6.05, W, 7, 6.48, C, skip="")
    b.face([(-W, -.12, 3.56), (W, -.12, 3.56), (W, 7, 3.56), (-W, 7, 3.56)], C, "#e6dcc8")
    for x in (-1.84, 1.84):
        a, c = max(-W, x - .16), min(W, x + .16)
        for y in (.15, 3.5, 6.8):
            with (b.both() if y < 1 else b.lod0()):
                b.box(a, y - .15, 3.55, c, y + .15, 6.05, C, skip="td")
        for y in (.15, 6.8):
            rebar(b, x, y, 6.48, .95, .09)
    for i, h in enumerate((2.0, 1.85, 1.7, 1.2, 1.05, .7)):   # half-laid infill, stepped top
        b.box(-1.68 + .3 * i, .05, 3.55, -1.38 + .3 * i, .25, 3.55 + h, B, skip="dl" if i else "d")
    b.box(-W, 6.7, 3.55, W, 6.9, 6.05, B, .8, skip="tdlr")
    with b.lod1():
        b.face([(-1.68, .05, 3.55), (.1, .05, 3.55), (.1, .05, 4.3), (-1.68, .05, 5.5)], B)
        b.face([(-W, 6.7, 3.55), (W, 6.7, 3.55), (W, 6.7, 6.05), (-W, 6.7, 6.05)], B, .5)
    b.box(-W, .3, 3.55, -W + .12, 6.7, 6.05, B, .8, skip="tdfb")
    for x, y in ((.4, 1.5), (1.1, 2.4), (-.4, 3)):
        pipe(b, (x, y, 3.55), (x + .06, y, 6.05), .04, "M_Wood", "#f0c890")
    b.box(.5, .8, 3.55, 1.5, 1.4, 4.0, B, skip="d")
    b.box(.6, .85, 4.0, 1.2, 1.35, 4.2, B, .9, skip="d")
    b.grid([[(.3 + .33 * i, .02 + (.08 if i % 2 else 0), 3.62 + .05 * i) for i in range(5)],
            [(.3 + .33 * i, .02 + (.05 if i % 2 else 0), 5.4 - (.1 if i % 2 else 0)) for i in range(5)]], "M_Fabric", "#4f9a70", two=True, smooth=False)
    sign(b, 2.62, -.18, 10)
    patch(b, 1.0, 1.1, .9, .9, .3, C)
    posters(b, [(.55, 1.4, .34, .46, "#d9a521"), (.95, 1.45, .3, .42, "#2c5fa8"), (1.3, 1.3, .28, .4, "#c94f7c")], .3)
    wires(b, 2.66, -.08)
    corrugated(b, -1.95, .2, -.95, 2.3, 0, 2.58)
    for x in (-1.88, .12):
        b.tube([(x, -.9, 2.28), (x, 0, 1.85)], .02, "M_MetalRust")
    for i in range(2):
        sack(b, 1.3, -.32, .18 * i, col="#b8b0a0", s=.9, rz=8 * i)
    b.solid(-W, -.05, W, 7, 6.48)
    return b


def shop_08():
    """Old bazaar front: arched upper windows, moulded cornice, balustrade on the roof."""
    b = Builder(108)
    k, m = "#e2d5bb", "#f4ead4"
    plinth(b, -W, W, .6, F, C)
    shell(b, 6.6, P, k, parapet=.05, floors=(3.5,))
    pillars(b, T, 1.0, (-1.84, 0, 1.84), .32, dado=.5)
    lintel(b, P, k, 2.6, 3.5)
    shutter(b, -1.66, -.17, F, 2.6, .42)
    shutter(b, .17, 1.66, F, 2.6, .42, .45, .85)
    interior(b, .17, 1.66, F, 2.6, .43, 3.4, front=.45, back=.1)
    counter(b, .25, 1.58, .75, 1.15, F, .9, k=.65, per=5)
    H = [(x - .42, x + .42, 4.2, 5.75, "arch") for x in (-1.2, 0, 1.2)]
    b.wall(-W, W, 3.5, 6.2, 0, T, 1.0, H, .2, rcol=.8)
    for x0, x1, z0, z1, _ in H:
        window(b, x0, x1, z0, z1, .18, bars=0)
        b.box(x0 - .06, -.07, z0 - .1, x1 + .06, .02, z0, P, m, skip="b")
        b.box((x0 + x1) / 2 - .07, -.05, z1 - .06, (x0 + x1) / 2 + .07, .0, z1 + .16, P, m, skip="bd")
    for x in (-1.92, -.6, .6, 1.92):
        b.box(max(-W, x - .08), -.05, 3.6, min(W, x + .08), .0, 6.1, P, m, skip="btd")
    for z0, z1, d in ((3.5, 3.62, .1), (6.1, 6.24, .14), (6.24, 6.42, .34)):
        with (b.both() if d > .3 else b.lod0()):
            b.box(-W, -d, z0, W, .1, z1, P, m, skip="blr")
    balusters(b, -W, W, 6.42, .75, .0, P, m, .4)
    for x in (-1.74, -.51, .69):
        streaks(b, x - .06, x + .06, 6.08, 0, T, 1.0, 1, 1.6)
    streaks(b, -1.6, 1.6, 4.1, 0, T, 1.0, 5, .5)
    sign(b, 2.55, -.12, 8)
    wires(b, 3.75, -.14)
    ac_unit(b, .95, 0, 3.66, w=.7)
    dish(b, 1.1, 2.5, 6.55, .6)
    b.box(-1.7, 4.5, 6.55, -.5, 5.7, 7.5, C, skip="d")
    b.solid(-W, -.05, W, 7, 6.6)
    return b


# ---- three storeys ---------------------------------------------------
def shop_09():
    """Tall plaza unit: bright open store, two floors of balconies and wide windows."""
    b = Builder(109)
    cr = "#e6dcc4"
    plinth(b, -W, W, .5, F, C)
    shell(b, 10.2, P, cr, parapet=.7, floors=(3.5, 6.6))
    pillars(b, T, 1.0, w=.3)
    lintel(b, T, 1.0, 2.7, 3.5)
    interior(b, -1.7, 1.7, F, 2.7, .3, 4.2, front=.8, back=.35, tint="#efe6d2", floor="#c89a78")
    shelves(b, -1.65, 1.65, F + .1, 2.55, 3.8, rows=5, per=8, k=.65)
    for s in (-1, 1):
        with b.at(s * 1.68, 2.2, 0, rz=-90 * s):
            shelves(b, -1.5, 1.2, F + .1, 2.4, -.3, rows=3, per=5, k=.65)
    counter(b, -1.1, .9, 1.5, 1.95, F, .95, k=.9)
    tube_light(b, 0, 1.2, 2.6, 1.3)
    b.box(-1.7, .12, 2.42, 1.7, .4, 2.7, "M_Metal", .7, skip="tlrb")
    for f, z in enumerate((3.5, 6.75)):
        m, k = (T, 1.0) if f == 0 else (P, cr)
        with b.both():
            b.box(-W, -.8, z + .1, W, .1, z + .24, C, skip="b")
        b.wall(-W, W, z, z + 3.25, 0, m, k, [(-1.4, .2, z + .85, z + 2.45), (.7, 1.5, z + .24, z + 2.45)], .2)
        window(b, -1.4, .2, z + .85, z + 2.45, .18, fcol="#b8bcbb", bars=6, panes=3, curtain="#244f93" if f else None)
        b.face([(.7, .16, z + .24), (1.5, .16, z + .24), (1.5, .16, z + 2.45), (.7, .16, z + 2.45)], "M_Wood")
        railing(b, -1.98, 1.98, z + .24, .85, -.76, col=("#6fa0d8", "#6a6f73")[f], step=.33)
        for s in (-1, 1):
            b.box(s * 1.97 - .02, -.74, z + 1.05, s * 1.97 + .02, 0, z + 1.1, "M_Metal", .5, skip="bd")
        streaks(b, -1.8, 1.8, z + 3.2, 0, m, k, 4, .8)
        with b.lod1():
            b.face([(-W, -.78, z + 1.04), (W, -.78, z + 1.04), (W, -.78, z + 1.12), (-W, -.78, z + 1.12)], "M_Metal", .5)
    ac_unit(b, -.75, 0, 6.85)
    laundry(b, -1.7, .3, -.7, 8.9, n=3)
    with b.both():
        b.box(-W, -.35, 9.95, W, .14, 10.05, C, skip="lrb")
    balusters(b, -W, W, 10.05, .6, 0, P, cr, .5)
    sign(b, 2.62, -.14, 7)
    wires(b, 3.56, -.05)
    with b.lod0():
        tank(b, .9, 5, 9.5, .55, 1.0, low=False)
    dish(b, -1.1, 3, 9.5, .55)
    b.solid(-W, -.05, W, 7, 10.2)
    return b


def shop_10():
    """Newer block: strip glazing, concrete fins, stair door, roof cabin with starter bars."""
    b = Builder(110)
    plinth(b, -W, W, .6, F, C)
    shell(b, 9.6, C, "#f4ecdc", parapet=.55, floors=(3.4, 6.4))
    pillars(b, T, 1.0, (-1.86, .92, 1.86), .28)
    lintel(b, T, 1.0, 2.6, 3.45)
    shutter(b, -1.72, .78, F, 2.6, .42)
    interior(b, 1.06, 1.72, F, 2.6, .43, 3.0, front=.4, back=.08)
    for i in range(6):
        b.box(1.06, .7 + .26 * i, F + .2 * i, 1.72, .96 + .26 * i, F + .2 * (i + 1), C, .5 - .05 * i, skip="dblr")
    for f, z in enumerate((3.45, 6.4)):
        b.wall(-W, W, z, z + 2.95, .25, T, (1.0, .9)[f], [(-1.7, 1.7, z + 1.0, z + 2.4)], .12)
        window(b, -1.7, 1.7, z + 1.0, z + 2.4, .36, fcol="#c4c8c7", bars=0, panes=5, curtain="#d9a521" if f else "#1e8f86")
        b.bar((-1.7, .32, z + 1.9), (1.7, .32, z + 1.9), .04, "M_Plastic", "#c4c8c7")
        with b.both():
            b.box(-W, 0, z - .02, W, .3, z + .14, C, skip="blr")
    for x in (-1.93, -.65, .65, 1.93):
        with (b.both() if abs(x) > 1 else b.lod0()):
            b.box(max(-W, x - .07), -.12, 3.59, min(W, x + .07), .26, 9.6, C, skip="btd")
    b.box(-W, -.2, 9.2, W, .3, 9.35, C, skip="b")
    b.wall(-W, W, 9.35, 9.6, .05, T, 1.0, depth=.12, back=True, low=False)
    ac_unit(b, -1.62, .22, 3.62, w=.78)
    ac_unit(b, .82, .22, 6.6, w=.78)
    for z in (6.36, 9.2):
        streaks(b, -1.8, 1.8, z, .25, T, .95, 5, .5)
    with b.both():
        b.box(.0, 3.6, 9.05, W - .02, 6.6, 10.75, C, skip="d")
    b.face([(.4, 3.57, 9.05), (1.2, 3.57, 9.05), (1.2, 3.57, 10.5), (.4, 3.57, 10.5)], "M_Dark")
    for x in (-1.8, 1.8):
        rebar(b, x, .4, 9.5, 1.0, .09)
    for x in (.15, 1.8):
        rebar(b, x, 3.8, 10.75, .25, .09)
    tank(b, -1, 5.2, 9.05, .55, 1.0, col="#e8e5da")
    mast(b, -1.4, 3, 9.05, 1.9)
    sign(b, 2.55, -.13, 8)
    wires(b, 3.52, -.14)
    drain(b, -1.75, .25, 3.6, 9.2)
    posters(b, [(.8, 1.3, .24, .34, "#c8332f"), (-1.96, 1.5, .2, .3, "#e0b321")], 0)
    b.solid(-W, -.05, W, 7, 9.6)
    return b


# ---- cabin and workshop ----------------------------------------------
def shop_11():
    """Khokha: painted steel cabin on legs with a propped flap, snacks and a tube light; walled yard behind."""
    b = Builder(111)
    f = .42
    for x in (-1.75, 1.75):
        for y in (.15, 2.7):
            b.box(x - .1, y - .1, 0, x + .1, y + .1, f, B, skip="tdb")
    b.box(-1.9, 0, f - .08, 1.9, 2.85, f, T, .6, skip="tb")
    for s in (-1, 1):
        x = s * 1.9
        q = [(x, 0, f), (x, 2.85, f), (x, 2.85, 2.55), (x, 0, 2.55)]
        with b.both():
            b.face(q if s > 0 else q[::-1], T)
        for i in range(4):
            y = .1 + i * .85
            b.box(*((x, y, f, x + .03, y + .05, 2.55) if s > 0 else (x - .03, y, f, x, y + .05, 2.55)), T, .75, skip="td" + ("l" if s > 0 else "r"))
    b.face([(1.9, 2.85, f), (-1.9, 2.85, f), (-1.9, 2.85, 2.55), (1.9, 2.85, 2.55)], T, .9)
    interior(b, -1.88, 1.88, f, 2.5, .05, 2.8, "M_Wood", .9, .4, "#fff0d8", "#d8c0a0", "M_Wood")
    with b.both():
        b.box(-1.9, -.02, f, 1.9, .05, 1.2, T, skip="bdlr")
    for i in range(4):
        x = -1.85 + i * .93
        for z in (f + .06, 1.14):
            b.bar((x, -.04, z), (x + .88, -.04, z), .05, T, .65)
        for u in (x + .02, x + .86):
            b.bar((u, -.04, f + .06), (u, -.04, 1.14), .05, T, .65)
    b.box(-1.9, -.32, 1.2, 1.9, .5, 1.25, "M_Wood", "#f0c890")
    counter(b, -1.6, .5, -.05, .4, 1.25, .5, k=1, per=7)
    for i in range(5):
        drum(b, .72 + .22 * i, .12, 1.25, col=GOODS[(i * 3) % 7], r=.08, h=.26, n=6)
    shelves(b, -1.8, 1.8, f + .3, 2.4, 2.4, rows=5, per=9, k=.85)
    snack_strips(b, -1.8, 1.8, 2.42, .0, n=13, k=1.0)
    with b.both():
        b.face([(-1.9, -1.0, 2.26), (1.9, -1.0, 2.26), (1.9, 0, 2.52), (-1.9, 0, 2.52)], T)
        b.face([(1.9, -1.0, 2.24), (-1.9, -1.0, 2.24), (-1.9, 0, 2.5), (1.9, 0, 2.5)], T, .5)
    b.box(-1.9, -1.02, 2.2, 1.9, -.98, 2.28, T, .7, skip="b")
    for x in (-1.8, 1.8):
        pipe(b, (x, -.98, 2.24), (x, -.04, 1.6), .016, n=3)
        b.tube([(x * .85, -.1, 3.5), (x * .85, .9, 2.7)], .018, "M_MetalRust")
    corrugated(b, -1.98, 1.98, -.05, 2.62, 3.0, 2.74)
    tube_light(b, 0, .25, 2.38, 1.3)
    sign(b, 2.62, -.08, 5, struts=False)
    for x0, y0, x1, y1, s in ((-W, 3.2, W, 3.35, "d"), (-W, 3.35, -W + .15, 7, "df"), (W - .15, 3.35, W, 7, "df"), (-W + .15, 6.85, W - .15, 7, "dlr")):
        with b.both():
            b.box(x0, y0, 0, x1, y1, 1.9, B, skip=s)
    drum(b, -1.5, -.4, 0, r=.22, h=.7)
    for i, c in enumerate(("#c8332f", "#2f7f4a", "#c8332f")):
        crate(b, 1.45, -.36, .28 * i, "M_Plastic", c, .46, .32, .28, rz=4 * i)
    b.box(-.7, -.6, .3, .5, -.36, .35, "M_Wood", "#f0c890")
    for x in (-.65, .4):
        b.box(x, -.58, 0, x + .05, -.38, .3, "M_Wood", .8, skip="tdb")
    cable(b, (-W, .1, 3.3), (-.6, .3, 2.7), .1)
    b.solid(-W, -.05, W, 3.35, 2.75)
    b.solid(-W, 3.35, -W + .15, 7, 1.9)
    b.solid(W - .15, 3.35, W, 7, 1.9)
    b.solid(-W, 6.85, W, 7, 1.9)
    return b


def shop_12():
    """Open motor workshop you can walk into: tin roof, brick walls, bench, tyres, engine hoist, tool board."""
    b = Builder(112)
    fl = [.7, .7, .3, .3]
    with b.both():
        b.face([(-W, 0, .04), (W, 0, .04), (W, 6.9, .04), (-W, 6.9, .04)], C, fl)
    for s in (-1, 1):
        x, xi = s * W, s * (W - .2)
        with b.both():
            q = [(x, 0, 0), (x, 7, 0), (x, 7, 3.7), (x, 0, 3.05)]
            b.face(q if s > 0 else q[::-1], B)
            q = [(xi, 6.8, .04), (xi, 0, .04), (xi, 0, 3.05), (xi, 6.8, 3.6)]
            c = [.3, .85, .85, .3]
            b.face(q if s > 0 else q[::-1], B, c if s > 0 else c[::-1])
            b.face([(min(x, xi), 0, 0), (max(x, xi), 0, 0), (max(x, xi), 0, 3.05), (min(x, xi), 0, 3.05)], B)
    with b.both():
        b.face([(W, 7, 0), (-W, 7, 0), (-W, 7, 3.7), (W, 7, 3.7)], B, .9)
        b.face([(-1.8, 6.8, .04), (1.8, 6.8, .04), (1.8, 6.8, 3.6), (-1.8, 6.8, 3.6)], B, .3)
    corrugated(b, -1.98, 1.98, -1.1, 3.05, 7.0, 3.74, under=.4)
    with b.both():
        b.box(-W, -.03, 2.92, W, .08, 3.1, T, .8, skip="lr")
    for y in (2.2, 4.6):
        b.box(-1.8, y, 3.16, 1.8, y + .07, 3.26, "M_MetalRust", .5, skip="tlr")
    for x in (-1.86, 1.86):
        pipe(b, (x, -1.0, 0), (x, -1.0, 3.04), .03)
        b.tube([(x * .75, -.98, 3.95), (x * .75, .4, 3.25)], .018, "M_MetalRust")
    sign(b, 3.02, -.95, 6, struts=False)
    b.box(-1.78, 3.2, .75, -1.1, 6.2, .82, "M_Wood", .8, skip="l")
    for y in (3.25, 6.05):
        b.box(-1.2, y, .04, -1.12, y + .08, .75, "M_Wood", .6, skip="tdl")
    b.box(-1.5, 3.4, .82, -1.3, 3.65, 1.0, "M_Metal", "#5f9fe0", skip="d")
    with b.at(-1.79, 4.7, 0, rz=90):
        b.face([(-1.4, -.012, 1.2), (1.3, -.012, 1.2), (1.3, -.012, 2.2), (-1.4, -.012, 2.2)], "M_Wood", "#f0d8a8")
        for i in range(12):
            x = -1.28 + i * .21
            l = .22 + .3 * b.rng.random()
            b.bar((x, -.035, 2.1 - l), (x, -.035, 2.1), .035, "M_Plastic", ("#9a9c9c", "#b3262d", "#3b3b40")[i % 3])
            b.bar((x - .045, -.036, 2.08 - l), (x + .045, -.036, 2.08 - l), .06, "M_Metal")
    for i in range(5):
        tyre(b, 1.42, .55, .04 + .185 * i, r=.31)
    for i in range(3):
        tyre(b, 1.45, 1.35, .04 + .185 * i)
    tyre(b, 1.15, .14, .04, flat=False, rz=80, n=10)
    drum(b, -1.5, .5, .04)
    drum(b, -1.45, 1.15, .04, col="#a8382f")
    for x in (-.6, .7):
        pipe(b, (x, 4.2, .04), (.05, 4.2, 2.6), .035, "M_Metal", "#f0b030")
        pipe(b, (x, 5.2, .04), (.05, 4.4, 2.6), .035, "M_Metal", "#f0b030")
    b.tube([(.05, 4.3, 2.6), (.05, 4.3, 1.2)], .014, "M_Metal", .3)
    b.box(-.2, 4.05, .7, .35, 4.55, 1.2, "M_Metal", .6)
    b.cyl((.08, 4.05, .85), (.08, 3.95, .85), .13, "M_Metal", 1.0, 8)
    shelves(b, .3, 1.75, .3, 2.2, 6.45, rows=3, per=6, k=.4)
    crate(b, -.3, .7, .04, "M_Plastic", "#b3262d", .5, .3, .24, rz=20)
    tube_light(b, 0, 2.23, 3.1, 1.2)
    cable(b, (-W, -.05, 2.86), (W, -.05, 2.84), .12, seg=6)
    b.solid(-W, 0, -1.8, 7, 3.6)
    b.solid(1.8, 0, W, 7, 3.6)
    b.solid(1.05, .2, 1.8, 1.7, 1.0)
    b.solid(-1.8, .2, -1.15, 1.45, .95)
    b.solid(-1.8, 6.4, 1.8, 7, 3.6)
    b.solid(-1.8, 3.2, -1.1, 6.2, .85)
    b.solid(-.7, 4.0, .8, 5.3, 2.6)
    return b


SHOPS = {f"BLDG_Shop_{i:02d}": f for i, f in enumerate(
    (shop_01, shop_02, shop_03, shop_04, shop_05, shop_06, shop_07, shop_08, shop_09, shop_10, shop_11, shop_12), 1)}
