"""Ten houses on 9 x 10 m lots: courtyard wall and steel gate in front, flat roofs, roof rooms.
LOD0 at most 1,180 triangles, LOD1 at most 110."""
from meshlib import Builder, shade
from parts import (balusters, cable, chajja, corrugated, dish, drain, jali, laundry, mast, patch, pipe, railing, rebar, side_wall,
                   steel_door, streaks, tank, window)
from frontage import front
from furnish import charpoy, drum, sack

HW, D = 4.5, 10.0
P, T, C, B, WD = "M_Plaster", "M_PaintTint", "M_Concrete", "M_Brick", "M_Wood"
MUD = "#e0c096"


def yard(b, h, mat, col=1.0, gate=(0, 3.0), holes=(), depth=.22, to=4.0, cope=(C, 1.0), floor="M_Dirt", left=-HW):
    """Front wall with the gate opening (centre, width), side walls back to y = to, yard floor, coping."""
    g0, g1 = gate[0] - gate[1] / 2, gate[0] + gate[1] / 2
    for a, c in ((left, g0), (g1, HW)):
        if c - a > .05:
            b.wall(a, c, 0, h, 0, mat, col, [q for q in holes if a < q[0] < c], depth, back=False)
            b.box(a, -.04, h, c, depth + .02, h + .07, *cope, skip="b" + ("l" if a == -HW else "") + ("r" if c == HW else ""))
            b.box(a, 0, 0, c, depth, h, mat, shade(col, .8), skip="tfd" + ("l" if a == -HW else "") + ("r" if c == HW else ""))
    with b.both():
        b.face([(-HW, to, 0), (-HW, 0, 0), (-HW, 0, h), (-HW, to, h)], mat, col)
        b.face([(HW, 0, 0), (HW, to, 0), (HW, to, h), (HW, 0, h)], mat, col)
        b.face([(-HW, .1, .02), (HW, .1, .02), (HW, to, .02), (-HW, to, .02)], floor)
    b.face([(-HW + .2, depth, 0), (-HW + .2, to, 0), (-HW + .2, to, h), (-HW + .2, depth, h)], mat, shade(col, .8))
    b.face([(HW - .2, to, 0), (HW - .2, depth, 0), (HW - .2, depth, h), (HW - .2, to, h)], mat, shade(col, .8))
    for x in (-HW, HW - .2):
        b.box(x, depth, h, x + .2, to, h + .05, *cope, skip="dfb")


def gateposts(b, gate, h, mat, col=1.0, w=.42, cap=True, d=.42):
    """Square gate pillars with capstones."""
    for s in (-1, 1):
        x = gate[0] + s * (gate[1] / 2 + w / 2)
        b.box(x - w / 2, -.06, 0, x + w / 2, d - .06, h, mat, col, skip="tdb")
        with b.lod1():
            b.face([(x - w / 2, -.06, 0), (x + w / 2, -.06, 0), (x + w / 2, -.06, h), (x - w / 2, -.06, h)], mat, col)
        if cap:
            b.box(x - w / 2 - .06, -.12, h, x + w / 2 + .06, d, h + .1, C, 1.0, skip="b")
            b.lathe([(w * .45, h + .1), (w * .02, h + .34)], C, 1.0, 4, x, d / 2 - .06, smooth=False)


def block(b, x0, y0, x1, y1, h, mat, col=1.0, z0=0.0, holes=(), parapet=.35, roof="M_Roof", front=None, depth=.18, rear=()):
    """Room block: pierced front, plain other sides, roof slab and parapet (h is the top of the parapet)."""
    zr = h - parapet
    b.wall(x0, x1, z0, h, y0, front or mat, col, holes, depth)
    with b.both():
        b.face([(x0, y1, z0), (x0, y0, z0), (x0, y0, h), (x0, y1, h)], mat, col)
        b.face([(x1, y0, z0), (x1, y1, z0), (x1, y1, h), (x1, y0, h)], mat, col)
        b.face([(x1, y1, z0), (x0, y1, z0), (x0, y1, h), (x1, y1, h)], mat, col)
        b.face([(x0, y0, zr), (x1, y0, zr), (x1, y1, zr), (x0, y1, zr)], roof)
    for a in rear:
        with b.at(0, y1, 0, rz=180):
            b.face([(a - .5, -.01, z0 + 1.3), (a + .5, -.01, z0 + 1.3), (a + .5, -.01, z0 + 2.2), (a - .5, -.01, z0 + 2.2)], "M_Glass")
    if parapet > .05:
        t = .14
        for a, c, d, e, s in ((x0, y0, x1, y0 + t, "dflr"), (x0, y1 - t, x1, y1, "dblr"), (x0, y0 + t, x0 + t, y1 - t, "dlfb"), (x1 - t, y0 + t, x1, y1 - t, "drfb")):
            b.box(a, c, zr, d, e, h, mat, shade(col, .9), skip=s, top=.95)


def door(b, x0, x1, z1, y, z0=.02, col=1.0, mat=WD):
    """Plank door set back in its opening."""
    b.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], mat, col)
    m = (x0 + x1) / 2
    b.bar((m, y - .02, z0), (m, y - .02, z1), .05, mat, .4)
    for z in (z0 + .35, z1 - .3):
        b.bar((x0, y - .02, z), (x1, y - .02, z), .08, mat, shade(col, .65))


def stair(b, x0, x1, y0, y1, z0, z1, mat=C, n=9):
    """Open masonry stair rising towards +Y."""
    for i in range(n):
        ya, za = y0 + (y1 - y0) * i / n, z0 + (z1 - z0) * i / n
        zb, yb = z0 + (z1 - z0) * (i + 1) / n, y0 + (y1 - y0) * (i + 1) / n
        b.face([(x0, ya, za), (x1, ya, za), (x1, ya, zb), (x0, ya, zb)], mat, .8)
        b.face([(x0, ya, zb), (x1, ya, zb), (x1, yb, zb), (x0, yb, zb)], mat)
    for x, o in ((x0, 1), (x1, -1)):
        q = [(x, y1, z0), (x, y0, z0), (x, y0 + .01, z0 + .15), (x, y1, z1)]
        b.face(q[::o], mat, .9)
    with b.lod1():
        b.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], mat, .9)


def dress(b, gate, y0, left, right, base=(C, .85), zb=.35, wall=B, post=.42):
    """What breaks up the large blank walls: painted or cement base along the street, piers, and on the side walls ventilators and a roof edge.
    y0: front of the house block. left, right: height of its side walls."""
    for x0, x1 in ((-HW, gate[0] - gate[1] / 2 - post), (gate[0] + gate[1] / 2 + post, HW)):
        if x1 - x0 < .3:
            continue
        if base:
            with b.both():
                b.face([(x0, -.045, 0), (x1, -.045, 0), (x1, -.045, zb), (x0, -.045, zb)], *base)
            b.face([(x0, -.045, zb), (x1, -.045, zb), (x1, .02, zb), (x0, .02, zb)], base[0], shade(base[1], 1.15))
        if wall and x1 - x0 > 2.4:
            m = (x0 + x1) / 2
            b.box(m - .17, -.075, 0, m + .17, 0, 1.86, wall, .95, skip="db")
    side_wall(b, -1, HW, y0, D, left)
    side_wall(b, 1, HW, y0, D, right)


def box_all(b, h, front=None, yh=2.3):
    b.solid(-HW, 0, HW, front or 4.0, yh)
    b.solid(-HW, front or 4.0, HW, D, h)


def house_01():
    """Bare brick, ribbed gate between brick posts, charpoy and tank on the roof."""
    b = Builder(201)
    g = (.9, 2.8)
    yard(b, 2.2, B, gate=g)
    gateposts(b, g, 2.6, B)
    steel_door(b, -.5, 2.3, .06, 2.35, .16, ribs=5, spikes=True)
    block(b, -HW, 4.2, HW, D, 3.75, B, holes=[(-3.6, -2.6, 1.0, 2.2), (-.9, .1, 0, 2.2), (1.8, 2.8, 1.0, 2.2)], rear=(-2, 2))
    window(b, -3.6, -2.6, 1.0, 2.2, 4.37)
    window(b, 1.8, 2.8, 1.0, 2.2, 4.37)
    door(b, -.9, .1, 2.2, 4.36, col="#90c8d8")
    chajja(b, -HW, HW, 2.5, 4.2, .6, C)
    stair(b, 3.4, 4.3, 1.2, 4.1, 0, 3.4)
    charpoy(b, -2.4, 6.4, 3.4, 12, cloth="#2f6f9a")
    tank(b, 2.6, 8.2, 3.4)
    mast(b, -4, 9, 3.4, 2.4)
    laundry(b, -1, 2.6, 7, 5.0, n=4)
    for x in (-1, 2.6):
        pipe(b, (x, 7, 3.4), (x, 7, 5.05), .03, WD, n=3)
    patch(b, -2.8, 1.2, 1.4, 1.0, 0, P, .85)
    drain(b, -1.6, 4.2, .1, 3.4)
    box_all(b, 3.75)
    dress(b, g, 4.2, 3.75, 3.75, (T, .9), .95, None)
    front(b, g, 2.2, box=-1.3, light=(2.55, 2.5), vine=(2.75, 4.4, '#c22f78', .8, 1, 70), glass=(-4.4, -1.0))
    return b


def house_02():
    """Plastered house with a street room, arched gate head and flaking paint."""
    b = Builder(202)
    k = "#ecdcbc"
    g = (2.2, 2.4)
    yard(b, 2.4, P, k, g, left=.2)
    gateposts(b, g, 2.7, T, 1.0, .36)
    steel_door(b, 1.0, 3.4, .06, 2.4, .16, ribs=3, trim="#e6c878")
    b.wall(1.0, 3.4, 2.5, 3.3, -.02, T, 1.0, [(1.05, 3.35, 2.5, 3.1, "arch")], .3, back=True)
    with b.both():
        b.box(.64, -.1, 3.3, 3.76, .34, 3.4, C)
    block(b, -HW, .02, .2, 4.4, 3.6, P, k, holes=[(-3.0, -1.5, 1.1, 2.3)], front=T)
    window(b, -3.0, -1.5, 1.1, 2.3, .18, sill=(C, 1.0), curtain="#b3262d", panes=3)
    chajja(b, -3.3, -1.2, 2.45, .02, .5, C)
    block(b, -HW, 4.4, HW, D, 3.8, P, k, holes=[(1.2, 2.2, 0, 2.2), (2.8, 3.8, 1.0, 2.2)], rear=(-2, 2))
    door(b, 1.2, 2.2, 2.2, 4.56)
    window(b, 2.8, 3.8, 1.0, 2.2, 4.56)
    streaks(b, -4.3, -.2, 3.58, .02, T, 1.0, 5, .9)
    patch(b, -.9, .75, 1.0, 1.1, .02, B)
    patch(b, -4.0, 1.7, .6, .8, .02, B)
    drain(b, -.05, .02, .1, 3.3)
    dish(b, -3.4, 2.4, 3.25)
    tank(b, 3, 7.5, 3.45, col="#e8e5da")
    drum(b, -.6, 6, 3.45, col="#e08a2c")
    b.box(-3.9, 7, 3.45, -1.5, 9.6, 5.6, P, k, skip="d")
    b.face([(-3.2, 6.98, 3.5), (-2.4, 6.98, 3.5), (-2.4, 6.98, 5.3), (-3.2, 6.98, 5.3)], "M_Dark")
    with b.lod1():
        b.box(-3.9, 7, 3.45, -1.5, 9.6, 5.6, P, k, skip="d")
    b.solid(-HW, 0, .2, 4.4, 3.6)
    b.solid(.2, 0, HW, 4.4, 2.4)
    b.solid(-HW, 4.4, HW, D, 3.8)
    dress(b, g, 4.4, 3.8, 3.8, (C, .8), .5, None, .36)
    front(b, g, 2.4, .36, box=.55, light=(.86, 2.35), vine=(3.75, 4.45, '#d9691f', .7, 2, 40), bills=[(-4.0, 1.5, .34, .46, '#d9a521'), (-3.62, 1.44, .3, .42, '#2c5fa8')])
    return b


def house_03():
    """Grey cement and brick with a pillared veranda and a stair to the roof."""
    b = Builder(203)
    g = (-1.4, 3.0)
    yard(b, 1.9, B, gate=g)
    gateposts(b, g, 2.2, C, w=.36)
    steel_door(b, -2.9, .1, .06, 2.05, .16, ribs=5)
    railing(b, .7, HW, 1.97, .4, .06, "M_MetalRust", 1.0, .5)
    block(b, -HW, 6.0, HW, D, 3.7, C, holes=[(-3.8, -2.6, 1.0, 2.2), (-1.6, -.6, 0, 2.2), (.6, 1.8, 1.0, 2.2)], rear=(-2, 2))
    window(b, -3.8, -2.6, 1.0, 2.2, 6.16)
    window(b, .6, 1.8, 1.0, 2.2, 6.16, curtain="#1e6f6a")
    door(b, -1.6, -.6, 2.2, 6.16, col="#a0d0a0")
    with b.both():
        b.box(-HW, 4.0, 2.9, 2.6, 6.0, 3.1, C, skip="b")
    for x in (-4.3, -2.0, .2, 2.4):
        b.box(x - .14, 4.1, 0, x + .14, 4.38, 2.9, C, skip="td")
        with b.lod1():
            b.face([(x - .14, 4.1, 0), (x + .14, 4.1, 0), (x + .14, 4.1, 2.9), (x - .14, 4.1, 2.9)], C)
    stair(b, 3.2, 4.3, 2.4, 6.4, 0, 3.4, n=8)
    b.box(-HW, 4.0, 0, 2.6, 6, .25, C, skip="bd")
    charpoy(b, 1.4, 5.0, .25, 90, cloth="#a3242c")
    balusters(b, -HW, 2.6, 3.1, .7, 4.0, C, 1.0, 1.4)
    tank(b, -3, 8, 3.35)
    rebar(b, -4.2, 9.7, 3.7, .9)
    for i in range(2):
        sack(b, 3.6, 1.0 + .5 * i, .02, col="#b8b0a0", rz=70 + 10 * i)
    box_all(b, 3.7, 4.0, 1.95)
    dress(b, g, 6.0, 3.7, 3.7, post=.36)
    front(b, g, 1.9, .36, box=1.2, light=(.28, 2.05), glass=(.6, 4.4), water=3.9, vine=(2.2, 3.7, '#b0327f', .7, 3, 60))
    return b


def house_04():
    """Proud painted front: tall gate pillars, moulded panels, balustraded roof, twin windows."""
    b = Builder(204)
    g = (0, 3.2)
    yard(b, 2.3, T, 1.0, g, cope=(P, "#f4ead4"))
    gateposts(b, g, 3.0, P, "#f4ead4", .5)
    steel_door(b, -1.6, 1.6, .06, 2.6, .16, ribs=5, trim="#d9a521", spikes=True)
    for s in (-1, 1):
        for a, c in ((2.3, 3.2), (3.4, 4.3)):
            x0, x1 = sorted((s * a, s * c))
            b.face([(x0, -.02, .7), (x1, -.02, .7), (x1, -.02, 1.9), (x0, -.02, 1.9)], P, "#f4ead4")
            b.face([(x0 + .1, -.03, .8), (x1 - .1, -.03, .8), (x1 - .1, -.03, 1.8), (x0 + .1, -.03, 1.8)], T, .8)
        x0, x1 = sorted((s * 2.1, s * HW))
        with b.both():
            b.box(x0, -.05, 0, x1, 0, .45, C, skip="bdlr")
    H = [(-3.7, -2.3, .9, 2.3, "arch"), (-.6, .6, 0, 2.4, "arch"), (2.3, 3.7, .9, 2.3, "arch")]
    block(b, -HW, 4.4, HW, D, 3.75, T, holes=H, parapet=.1, rear=(-2, 2))
    window(b, -3.7, -2.3, .9, 2.3, 4.56)
    window(b, 2.3, 3.7, .9, 2.3, 4.56, curtain="#d9a521")
    door(b, -.6, .6, 2.4, 4.56)
    with b.both():
        b.box(-HW, 4.1, 3.5, HW, 4.5, 3.72, P, "#f4ead4", skip="blr")
    balusters(b, -HW, HW, 3.75, .75, 4.4, P, "#f4ead4", .75)
    streaks(b, -4.3, 4.3, 3.45, 4.4, T, 1.0, 6, .8)
    dish(b, 3.4, 7, 3.65)
    tank(b, -3, 8.3, 3.65, col="#e8e5da")
    b.box(1.0, 6.8, 3.65, 3.0, 9.4, 5.7, T, .95, skip="d")
    b.face([(1.6, 6.78, 3.7), (2.4, 6.78, 3.7), (2.4, 6.78, 5.5), (1.6, 6.78, 5.5)], WD)
    with b.lod1():
        b.box(1.0, 6.8, 3.65, 3.0, 9.4, 5.7, T, .95, skip="d")
    box_all(b, 3.75, 4.4)
    dress(b, g, 4.4, 3.75, 3.75, None, wall=None)
    front(b, g, 2.3, .5, box=-4.2, light=(1.85, 2.6), vine=(2.3, 4.4, '#c22f78', .6, 4, 80), tiled=(.5, 2.4))
    return b


def house_05():
    """Old mud-plastered house: rounded wall, plank gate, thatch and pole veranda, dung cakes drying on the wall."""
    b = Builder(205)
    g = (-1.8, 2.0)
    yard(b, 1.75, P, MUD, g, cope=(P, MUD), depth=.35)
    b.box(-2.86, -.03, 1.75, -.74, .38, 2.35, P, MUD, skip="")
    steel_door(b, -2.8, -.8, .04, 1.72, .2, WD, "#d8b080", "#a88050", ribs=4)
    for i in range(12):   # round fuel cakes
        x, z = .2 + (i % 6) * .5 + .1 * b.rng.random(), .75 + .42 * (i // 6)
        patch(b, x, z, .3, .3, 0, P, shade("#6a4e30", .8 + .3 * b.rng.random()), 5)
    block(b, -HW, 5.2, HW, D, 3.2, P, MUD, holes=[(-3.4, -2.8, 1.2, 1.9), (-1.2, -.2, 0, 2.0), (1.6, 2.2, 1.2, 1.9)], parapet=.2)
    window(b, -3.4, -2.8, 1.2, 1.9, 5.36, bars=3, panes=1)
    window(b, 1.6, 2.2, 1.2, 1.9, 5.36, bars=3, panes=1)
    door(b, -1.2, -.2, 2.0, 5.36)
    for i in range(8):   # beam ends
        x = -4.1 + i * 1.17
        b.box(x - .07, 4.85, 2.7, x + .07, 5.2, 2.84, WD, .9, skip="b")
    with b.both():
        b.face([(-.2, 3.0, 2.15), (4.3, 3.0, 2.15), (4.3, 5.2, 2.6), (-.2, 5.2, 2.6)], "M_Fabric", "#c8a468")
        b.face([(4.3, 3.0, 2.07), (-.2, 3.0, 2.07), (-.2, 5.2, 2.52), (4.3, 5.2, 2.52)], "M_Fabric", "#6a5434")
        b.face([(-.2, 3.0, 2.0), (4.3, 3.0, 2.0), (4.3, 3.0, 2.15), (-.2, 3.0, 2.15)], "M_Fabric", "#b08c54")
    for x in (0, 2.05, 4.1):
        pipe(b, (x, 3.15, 0), (x, 3.15, 2.1), .06, WD, "#d8b080", 5)
    charpoy(b, 2.4, 4.2, .02, 5, cloth=None, bolster=None)
    charpoy(b, -2.6, 7, 3.0, 80, cloth="#7a3f86")
    for i, c in enumerate(("#b0623a", "#b0623a", "#a85a34")):
        b.lathe([(.1, 3.0), (.25, 3.22), (.1, 3.44)], "M_Plastic", c, 6, 2.2 + .5 * i, 6.0)
    for i in range(2):
        sack(b, 3.2, 8.2, 3.0 + .18 * i, rz=9 * i)
    mast(b, 3.8, 9, 3.0, 2.2)
    b.box(-4.0, 8.4, 3.0, -2.2, 9.7, 4.2, P, MUD, skip="d")
    b.solid(-HW, 0, HW, 5.2, 1.8)
    b.solid(-HW, 5.2, HW, D, 3.2)
    dress(b, g, 5.2, 3.2, 3.2, (P, shade(MUD, .72)), .3, None, .06)
    front(b, g, 1.75, .06, light=None, water=.9, drain=False, vine=(3.1, 4.4, '#d8cfb8', .55, 5, 60))
    return b


def house_06():
    """Tan brick with the arched roof room of photo 43 and a small tin canopy over it."""
    b = Builder(206)
    g = (-2.6, 2.6)
    yard(b, 2.1, B, gate=g)
    gateposts(b, g, 2.4, B, w=.38)
    steel_door(b, -3.9, -1.3, .06, 2.2, .16)
    block(b, -HW, 3.6, HW, D, 3.7, B, holes=[(-3.4, -2.4, 0, 2.2), (-.8, .4, 1.0, 2.2), (2.2, 3.4, 1.0, 2.2)], rear=())
    door(b, -3.4, -2.4, 2.2, 3.76, col="#90b0d8")
    window(b, -.8, .4, 1.0, 2.2, 3.76)
    window(b, 2.2, 3.4, 1.0, 2.2, 3.76)
    b.box(-HW, 3.3, 3.3, HW, 3.6, 3.42, C, skip="blr")
    x0, x1, y0, y1, z0, z1 = .6, 4.3, 5.4, 9.2, 3.35, 6.1
    A = [(1.0, 1.9, 4.3, 5.5, "arch"), (2.0, 2.9, 4.3, 5.5, "arch"), (3.0, 3.9, 4.3, 5.5, "arch")]
    b.wall(x0, x1, z0, z1, y0, B, 1.0, A, .2, back=True)
    with b.at(x0, y1, 0, rz=-90):
        b.wall(0, y1 - y0, z0, z1, 0, B, 1.0, [(.5, 1.4, 4.3, 5.5, "arch"), (2.2, 3.1, 4.3, 5.5, "arch")], .2, back=True)
    with b.both():
        b.face([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], B)
        b.face([(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], B)
        b.box(x0 - .25, y0 - .25, z1, x1 + .2, y1 + .25, z1 + .14, C)
    b.face([(x1 - .1, y1, z0), (x1 - .1, y0, z0), (x1 - .1, y0, z1), (x1 - .1, y1, z1)], B, .5)
    railing(b, x0 - .2, x1 + .15, z1 + .14, .55, y0 - .2, "M_Concrete", 1.0, 1.1)
    with b.at(0, 0, 0):
        corrugated(b, 1.6, 4.0, 6.6, 7.3, 8.8, 7.6, pitch=1.2)
    for x in (1.7, 3.9):
        for y, h in ((6.7, 7.3), (8.7, 7.57)):
            pipe(b, (x, y, z1 + .1), (x, y, h), .03, n=3)
    charpoy(b, -2.6, 6.6, 3.35, 0, cloth="#3f7d3a")
    tank(b, -3.4, 8.8, 3.35)
    b.solid(-HW, 0, HW, 3.6, 2.2)
    b.solid(-HW, 3.6, HW, D, 3.7)
    b.solid(x0, y0, x1, y1, 6.2)
    dress(b, g, 3.6, 3.7, 3.7, post=.38)
    front(b, g, 2.1, .38, box=-.6, light=(-1.12, 2.25), glass=(.9, 4.4), bills=[(2.5, 1.3, .36, .5, '#c94f7c'), (2.95, 1.35, .32, .44, '#e6ddc9'), (3.3, 1.28, .3, .44, '#2f7f4a')])
    return b


def house_07():
    """Two storeys of brick, arched upper loggia, deep eaves, stair at the side."""
    b = Builder(207)
    g = (2.4, 2.6)
    yard(b, 2.2, B, gate=g)
    gateposts(b, g, 2.5, C, w=.36)
    steel_door(b, 1.1, 3.7, .06, 2.3, .16, ribs=4)
    block(b, -HW, 3.4, HW, D, 3.6, B, holes=[(-3.6, -2.4, 1.0, 2.2), (-1.0, 0, 0, 2.2), (1.4, 2.6, 1.0, 2.2)], parapet=.02, rear=(-2, 2))
    window(b, -3.6, -2.4, 1.0, 2.2, 3.56)
    window(b, 1.4, 2.6, 1.0, 2.2, 3.56)
    door(b, -1.0, 0, 2.2, 3.56, col="#90c8b0")
    A = [(-4.1 + 1.45 * i, -3.0 + 1.45 * i, 4.4, 6.2, "arch") for i in range(4)]
    b.wall(-HW, 1.7, 3.6, 6.9, 3.4, B, 1.0, A, .22)
    with b.both():
        b.box(-HW, 3.1, 3.5, HW, 3.5, 3.64, C, skip="blr")
        b.face([(-HW, D, 3.6), (-HW, 3.4, 3.6), (-HW, 3.4, 6.9), (-HW, D, 6.9)], B)
        b.face([(1.7, 3.4, 3.6), (1.7, D, 3.6), (1.7, D, 6.9), (1.7, 3.4, 6.9)], B)
        b.face([(1.7, D, 3.6), (-HW, D, 3.6), (-HW, D, 6.9), (1.7, D, 6.9)], B)
        b.box(-HW, 2.7, 6.9, 2.1, D, 7.05, C, skip="lb")
    b.face([(-HW + .1, 5.0, 3.62), (1.6, 5.0, 3.62), (1.6, 5.0, 6.9), (-HW + .1, 5.0, 6.9)], P, [.35, .35, .2, .2])
    b.face([(1.6, 5.0, 4.38), (1.6, 3.5, 4.38), (1.6, 3.5, 6.9), (1.6, 5.0, 6.9)], P, [.3, .7, .7, .3])
    b.face([(-HW + .1, 3.5, 4.38), (1.6, 3.5, 4.38), (1.6, 5.0, 4.38), (-HW + .1, 5.0, 4.38)], C, .5)
    jali(b, -HW, 2.05, 7.05, .5, 2.75, B, cell=1.3)
    stair(b, 2.0, 3.0, 5.5, 9.0, 3.6, 7.0, n=7)
    railing(b, 1.75, HW, 3.62, .85, 3.5, "M_Metal", "#5f8fa0", .6)
    tank(b, -3.2, 8, 7.05, col="#e8e5da")
    charpoy(b, 3.6, 7.2, 3.6, 90, cloth="#b3262d")
    streaks(b, -4.3, 1.5, 6.85, 3.4, B, 1.0, 5, .5)
    b.solid(-HW, 0, HW, 3.4, 2.3)
    b.solid(-HW, 3.4, HW, D, 6.9)
    dress(b, g, 3.4, 6.9, 3.6, (T, .85), .95, None, .36)
    front(b, g, 2.2, .36, box=.7, light=(.9, 2.35), vine=(-4.3, -1.6, '#c22f78', .85, 7, 76), glass=(-1.4, .6))
    return b


def house_08():
    """Painted two-storey house with a street balcony, chajjas and washing."""
    b = Builder(208)
    g = (2.6, 2.6)
    k = "#ecdcbc"
    yard(b, 2.3, T, 1.0, g, left=.6)
    gateposts(b, g, 2.7, P, k)
    steel_door(b, 1.3, 3.9, .06, 2.4, .16, ribs=4, trim="#e6ddc9")
    block(b, -HW, .02, .6, D, 6.9, P, k, holes=[(-3.4, -1.6, 1.1, 2.4), (-3.9, -2.9, 3.5, 5.6), (-2.2, -.4, 4.3, 5.6)], front=T, parapet=.5, rear=(-2,))
    window(b, -3.4, -1.6, 1.1, 2.4, .18, sill=(C, 1.0), panes=3)
    window(b, -2.2, -.4, 4.3, 5.6, .18, panes=3, curtain="#244f93")
    door(b, -3.9, -2.9, 5.6, .18, 3.5)
    with b.both():
        b.box(-HW, -.95, 3.35, .6, .02, 3.5, C, skip="b")
    railing(b, -HW + .03, .57, 3.5, .9, -.9, "M_Metal", "#c8d8d8", .36, True)
    for x in (-HW + .05, .55):
        b.box(x - .02, -.9, 4.37, x + .02, 0, 4.42, "M_Metal", 1.0, skip="b")
    chajja(b, -HW, .6, 5.85, .02, .7, C, drop=.08)
    chajja(b, -3.7, -1.3, 2.55, .02, .5, C)
    block(b, .6, 5.0, HW, D, 3.7, P, k, holes=[(1.2, 2.2, 0, 2.2), (2.8, 3.9, 1.0, 2.2)], rear=(2.5,))
    door(b, 1.2, 2.2, 2.2, 5.16)
    window(b, 2.8, 3.9, 1.0, 2.2, 5.16)
    streaks(b, -4.3, .4, 6.88, .02, T, 1.0, 5, .8)
    streaks(b, -1.4, .4, 3.3, .02, T, 1.0, 3, 1.2)
    laundry(b, -1.9, .4, -.8, 5.7, n=3)
    tank(b, -3.2, 7.5, 6.4)
    dish(b, -.6, 3, 6.4)
    charpoy(b, 2.6, 7.4, 3.35, 0, cloth="#d9a521")
    patch(b, -.4, .8, .8, .9, .02, C, .8)
    with b.lod1():
        b.face([(-HW, -.93, 4.36), (.6, -.93, 4.36), (.6, -.93, 4.44), (-HW, -.93, 4.44)], "M_Metal", "#c8d8d8")
    b.solid(-HW, 0, .6, D, 6.9)
    b.solid(.6, 0, HW, 5.0, 2.3)
    b.solid(.6, 5.0, HW, D, 3.7)
    dress(b, g, 5.0, 6.9, 3.7, (T, .55), .9, None)
    front(b, g, 2.3, box=.95, light=(1.1, 2.5), water=-4.1, cool=(-.9, .02, 2.75))
    return b


def house_09():
    """Half-built two-storey frame: lived-in below, open columns, rebar and brick stacks above."""
    b = Builder(209)
    g = (0, 3.0)
    yard(b, 2.0, B, gate=g, cope=(B, .9))
    gateposts(b, g, 2.3, C, w=.36, cap=False)
    steel_door(b, -1.5, 1.5, .06, 2.1, .16, ribs=5)
    block(b, -HW, 3.8, HW, D, 3.5, B, holes=[(-3.8, -2.4, 1.0, 2.2), (-.6, .6, 0, 2.2), (2.4, 3.8, 1.0, 2.2)], parapet=.0, roof=C, rear=(-2, 2))
    window(b, -3.8, -2.4, 1.0, 2.2, 3.96)
    b.face([(2.4, 3.96, 1.0), (3.8, 3.96, 1.0), (3.8, 3.96, 2.2), (2.4, 3.96, 2.2)], B, .6)
    door(b, -.6, .6, 2.2, 3.96, col="#d8b080")
    with b.both():
        b.box(-HW, 3.4, 3.3, HW, 3.8, 3.52, C, skip="blr")
    for x in (-4.3, -1.5, 1.5, 4.3):
        for y in (4.0, 9.8):
            up = x < 2
            b.box(x - .16, y - .16, 3.5, x + .16, y + .16, 6.3 if up else 5.2, C, skip="d")
            with b.lod1():
                b.face([(x - .16, y - .16, 3.5), (x + .16, y - .16, 3.5), (x + .16, y - .16, 6.3 if up else 5.2), (x - .16, y - .16, 6.3 if up else 5.2)], C)
            rebar(b, x, y, 6.3 if up else 5.2, 1.0, .1)
    with b.both():
        b.box(-HW, 3.8, 6.3, 1.7, 7.4, 6.5, C)
    b.wall(-4.14, -1.66, 3.5, 6.3, 3.9, B, 1.0, [(-3.4, -2.4, 4.4, 5.6)], .2, back=True)
    b.box(-HW + .04, 4.16, 3.5, -HW + .24, 7.4, 5.4, B, skip="df")
    for i in range(4):
        b.box(-1.34 + .6 * i, 3.9, 3.5, -.74 + .6 * i, 4.1, 4.9 - .35 * i, B, skip="dl" if i else "d")
    b.box(2.2, 7.4, 3.5, 3.8, 8.6, 4.3, "M_BrickOchre", .9, skip="d")
    b.box(2.5, 7.5, 4.3, 3.4, 8.4, 4.6, "M_BrickOchre", .8, skip="d")
    for x, y in ((-3, 5.5), (-.6, 5.8), (.6, 6.9)):
        pipe(b, (x, y, 3.5), (x + .05, y, 6.3), .05, WD, "#f0c890")
    tank(b, -3, 6, 6.5, col="#33383d")
    for i in range(3):
        sack(b, 3.4, 5.4 + .5 * i, 3.52, rz=15 * i, col="#b8b0a0")
    b.lathe([(.9, .02), (.02, .75)], "M_Dirt", 1.0, 7, 3.1, 1.9, smooth=False)
    b.solid(-HW, 0, HW, 3.8, 2.1)
    b.solid(-HW, 3.8, HW, D, 3.5)
    dress(b, g, 3.8, 3.5, 3.5, post=.36)
    front(b, g, 2.0, .36, box=2.3, light=(1.68, 2.15), glass=(-4.4, -2.0), water=-2.3, bills=[(3.0, 1.2, .36, .5, '#2c5fa8'), (3.45, 1.25, .34, .46, '#d9a521')])
    return b


def house_10():
    """Newer two-storey bungalow: tiled gate pillars, car porch, wide balcony, big windows, roof cabin."""
    b = Builder(210)
    g = (2.2, 3.4)
    w = "M_PlasterWhite"
    yard(b, 2.0, w, 1.0, g, cope=("M_Marble", .8), floor="M_Paving")
    gateposts(b, g, 2.7, "M_TileBlueWhite", 1.0, .5)
    steel_door(b, .5, 3.9, .06, 2.4, .16, "M_PaintTint", .4, "#e0b040", ribs=6)
    railing(b, -HW, 0, 2.07, .45, .1, "M_Metal", "#6a6f73", .3)
    H = [(-3.9, -1.3, .8, 2.6), (.6, 1.8, .0, 2.4), (2.4, 3.9, 1.0, 2.4), (-3.9, -1.3, 4.3, 6.1), (.6, 1.8, 3.62, 5.9), (2.4, 3.9, 4.4, 5.9)]
    block(b, -HW, 4.6, HW, D, 7.3, w, holes=H, parapet=.3, front=w, rear=(-2, 2))
    for x0, x1, z0, z1 in (H[0], H[2], H[3], H[5]):
        window(b, x0, x1, z0, z1, 4.76, fcol="#c8ccca", bars=0, panes=3, curtain="#c8a468" if z0 > 4 else None)
    for z0, z1 in ((.02, 2.4), (3.62, 5.9)):
        door(b, .6, 1.8, z1, 4.76, z0)
    with b.both():
        b.box(-HW, 3.0, 3.3, HW, 4.6, 3.62, T, 1.0, skip="b")
        b.box(-HW, 3.4, 6.5, HW, 4.6, 6.68, w, skip="b")
    for x in (-4.2, 0, 4.2):
        b.cyl((x, 3.3, 0), (x, 3.3, 3.3), .16, "M_Marble", 1.0, 6, caps="")
        with b.lod1():
            b.face([(x - .15, 3.2, 0), (x + .15, 3.2, 0), (x + .15, 3.2, 3.3), (x - .15, 3.2, 3.3)], "M_Marble")
        b.cyl((x, 3.6, 3.62), (x, 3.6, 6.5), .12, w, 1.0, 6, caps="")
    railing(b, -HW, HW, 3.62, .95, 3.1, "M_Metal", "#d8dcda", .6, True)
    railing(b, -HW, HW, 7.3, .4, 4.65, "M_Metal", "#d8dcda", 1.5)
    with b.both():
        b.box(1.2, 7.0, 7.0, 4.0, 9.8, 8.9, T, 1.0, skip="d")
    tank(b, -3, 8, 7.0, col="#e8e5da")
    dish(b, -.4, 7, 7.0)
    streaks(b, -4.3, 4.3, 6.45, 4.6, w, 1.0, 5, .5)
    for x in (-3.2, -1.4):   # planters
        b.box(x - .3, .5, .02, x + .3, .9, .35, "M_BrickRed", 1.0, skip="d")
        b.lathe([(.2, .3), (.38, .62), (.02, .95)], "M_Grass", "#8fae5a", 6, x, .7, smooth=False)
    cable(b, (HW, 4.5, 6.2), (-1, 4.55, 6.3), .15)
    with b.lod1():
        b.face([(-HW, 3.08, 4.5), (HW, 3.08, 4.5), (HW, 3.08, 4.6), (-HW, 3.08, 4.6)], "M_Metal", "#d8dcda")
    box_all(b, 7.3, 3.0, 2.2)
    dress(b, g, 4.6, 7.3, 7.3, ("M_Marble", .6), .5, None, .5)
    front(b, g, 2.0, .5, box=-.2, light=(.25, 2.4), vine=(-4.3, -1.2, '#b0327f', .65, 9, 78), cool=(-3.4, 4.6, 4.4))
    return b


HOUSES = {f"BLDG_House_{i:02d}": f for i, f in enumerate(
    (house_01, house_02, house_03, house_04, house_05, house_06, house_07, house_08, house_09, house_10), 1)}
