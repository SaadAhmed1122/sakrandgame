"""The family home: gate and porch, sitting room, bathroom, lounge, kitchen and two
bedrooms, all open to walk through. The floor above is only seen from the street. Lot 8 x 17, sizes estimated.

Left out on purpose: people, name plate, lettering on the balcony, framed calligraphy and personal things.
"""
from furnish import bulb
from home_furniture import (basin, bed, bicycle, chair_wood, cot, fridge, kitchen, motorbike, plant, rug, shower_room,
                            sofa, table_ludo, tv_wall)
from meshlib import Builder, shade
from parts import tank

P, C, WD, M, PL, D = "M_Plaster", "M_Concrete", "M_Wood", "M_Metal", "M_Plastic", "M_Dark"
PAINT = "M_Plastic"   # smooth clean paint; M_Plaster shows fallen plaster
DOOR, GATE, GREY, CLAD = "#ffc98c", "#8e2a1c", "#8f979c", "#e9e6dc"
# Porch floor, inner floor, ceiling, floor above, roof. No floor is higher than a step (.35): a loaded game puts people down from the ground.
F1, F2, TOP, SLAB, ROOF = .2, .35, 3.5, 3.9, 7.9
Y0, YM, YB, YE = .9, 7.3, 12.0, 17.0               # street wall, main wall, bedroom wall, back
CREAM, BLUE, LOUNGE, COOK, BED1, BED2 = "#eadcc0", "#bfe0e0", "#eef1f6", "#e6ead6", "#eeeed6", "#cdd6ea"


def strip(b, ax, c, t, s0, s1, z0, z1, a, z, ends=""):
    """One rectangular piece of a wall. a, z: colours of the side towards - and + (None: not drawn)."""
    box = (s0, c, z0, s1, c + t, z1) if ax == "x" else (c, s0, z0, c + t, s1, z1)
    sides = "fb" if ax == "x" else "lr"
    names = {"0": "l" if ax == "x" else "f", "1": "r" if ax == "x" else "b", "d": "d", "t": "t"}
    for side, col in zip(sides, (a, z)):
        if col is not None:
            b.box(*box, PAINT, col, skip="lrfbtd".replace(side, ""))
    for e in ends:
        b.box(*box, WD, DOOR, skip="lrfbtd".replace(names[e], ""))


def solid(b, ax, c, t, s0, s1, h, z0=0):
    b.solid(*((s0, c, s1, c + t) if ax == "x" else (c, s0, c + t, s1)), h, z0=z0)


def frame(b, ax, c, t, h):
    """Wooden frame that stands out a little on both sides of an opening."""
    s0, s1, z0, z1 = h[:4]
    for p, q, u, v in ((s0 - .08, s0, z0, z1 + .08), (s1, s1 + .08, z0, z1 + .08), (s0, s1, z1, z1 + .08)):
        box = (p, c - .025, u, q, c + t + .025, v) if ax == "x" else (c - .025, p, u, c + t + .025, q, v)
        b.box(*box, WD, DOOR, skip="d")


def wall(b, ax, c, s0, s1, z0, a, z, holes=(), t=.2):
    """Wall along x or y from floor to ceiling. holes: (from, to, bottom, top, 'open' or 'shut'); only 'open' lets people through."""
    at = s0
    for h in sorted(holes):
        if h[0] - at > .01:
            strip(b, ax, c, t, at, h[0], z0, TOP, a, z)
            solid(b, ax, c, t, at, h[0], TOP)
        strip(b, ax, c, t, h[0], h[1], h[3], TOP, a, z, "d")
        if h[2] > z0 + .02:
            strip(b, ax, c, t, h[0], h[1], z0, h[2], a, z, "t")
        solid(b, ax, c, t, h[0], h[1], TOP, h[3] if h[4] == "open" else 0)
        frame(b, ax, c, t, h)
        at = h[1]
    if s1 - at > .01:
        strip(b, ax, c, t, at, s1, z0, TOP, a, z)
        solid(b, ax, c, t, at, s1, TOP)


def leaf(b, x, y, z, rz, w=.9, h=2.1, col=DOOR):
    """Door leaf standing open; it hangs at x, y and points along rz."""
    with b.at(x, y, z, rz=rz):
        b.box(0, -.025, .01, w, .025, h, WD, col, skip="d")
        for s in (-1, 1):
            for i in range(4):
                k = .1 + .07 * i
                b.box(k, s * .03 - .006, .45 + .12 * i, k + .02, s * .03 + .006, h - .15 - .12 * i, WD, shade(col, .55), skip="td")
            b.box(w - .14, s * .055 - .02, 1.0, w - .04, s * .055 + .02, 1.03, M, .5)


def lattice(b, x0, x1, z0, z1, y, n=2):
    """Window with wooden leaves and the angular steel pattern of the house, seen from both sides."""
    b.box(x0, y + .02, z0, x1, y + .03, z1, "M_Glass", 1.0, skip="lrtd")
    w = (x1 - x0) / n
    for i in range(n):
        a, e = x0 + w * i, x0 + w * (i + 1)
        for p, q, u, v in ((a, a + .06, z0, z1), (e - .06, e, z0, z1), (a, e, z0, z0 + .06), (a, e, z1 - .06, z1)):
            b.box(p, y - .02, u, q, y + .07, v, WD, "#a8542f", skip="")
        for k in range(1, 4):
            for yy in (y - .005, y + .05):
                b.box(a + w * k / 4 - .01, yy, z0, a + w * k / 4 + .01, yy + .012, z1, M, "#3a4640", skip="td")
        for k in range(1, 5):
            zz = z0 + (z1 - z0) * k / 5
            b.box(a, y - .005, zz - .01, e, y + .062, zz + .01, M, "#3a4640", skip="lr")


def floors(b):
    b.solid(-4, Y0, 4, YM, F1)
    b.solid(-4, YM, 4, YE, F2)
    b.solid(-4, 0, 4, YE, ROOF, z0=TOP)
    tile = lambda x0, y0, x1, y1, z, mat, col: b.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], mat, col)
    tile(-3.9, Y0, 3.9, YM, F1, "M_Marble", "#e6dcc8")
    tile(-3.9, YM, 3.9, YE, F2, "M_Marble", "#f4f5f7")
    b.box(.5, YM - .02, F1, 3.8, YM, F2, "M_Marble", "#5a4a40", skip="lrbtd")
    b.box(.55, YM - .4, F1, 2.0, YM, F1 + .15, "M_Marble", "#7a675a", skip="bd")   # step before the main door
    b.solid(.55, YM - .4, 2.0, YM, F2)
    for x0, y0, x1, y1, z in ((.7, 1.4, 2.6, 6.7, F1), (-3.5, 7.8, 1.2, 11.7, F2)):   # dark border in the marble
        for q in ((x0, y0, x1, y0 + .1), (x0, y1 - .1, x1, y1), (x0, y0, x0 + .1, y1), (x1 - .1, y0, x1, y1)):
            tile(*q, z + .004, "M_Marble", "#3a3a3c")
    for x0, y0, x1, y1, col in ((-3.8, 1.1, .3, 5.1, "#eef2f0"), (-3.8, 5.3, .3, YM, "#d8c49a"), (.5, 1.1, 3.8, YM, "#d9cbb0"),
                                (-3.8, 7.5, 3.8, YB, "#f2f3f7"), (-3.8, 12.2, -.5, 16.8, "#b9bfcc"), (-.3, 12.2, 3.8, 16.8, "#eceede")):
        b.face([(x0, y1, TOP), (x1, y1, TOP), (x1, y0, TOP), (x0, y0, TOP)], PAINT, col)


def rooms(b):
    door = lambda s0, s1, z=F1: (s0, s1, z, z + 2.1, "open")
    # street wall: sitting room with window and barred door, then the gate
    wall(b, "x", Y0, -4, .4, F1, None, BLUE, [(-3.2, -1.8, 1.25, 2.5, "shut"), (-1.05, -.15, F1, 2.55, "shut")])
    wall(b, "x", Y0, .4, 4, F1, None, CREAM, [(.9, 2.3, F1, 2.75, "open"), (2.3, 3.8, F1, 2.75, "shut")])
    wall(b, "y", .3, 1.1, YM, F1, BLUE, CREAM, [door(3.5, 4.4), door(5.75, 6.6)])
    wall(b, "x", 5.1, -3.8, .3, F1, BLUE, "#e9cf98")
    wall(b, "x", YM, -3.8, .3, F1, "#e9cf98", LOUNGE)
    wall(b, "x", YM, .3, 3.8, F1, CREAM, LOUNGE, [(.8, 1.8, F2, 2.6, "open"), (2.1, 3.5, 1.3, 2.5, "shut")])
    # inner rooms
    wall(b, "x", 8.7, 1.6, 3.8, F2, LOUNGE, COOK, t=.15)
    wall(b, "y", 1.45, 8.7, YB, F2, LOUNGE, COOK, [door(9.2, 10.1, F2)], t=.15)
    wall(b, "x", YB, -3.8, -.4, F2, LOUNGE, BED2, [door(-1.9, -1.0, F2)])
    wall(b, "x", YB, -.4, 1.45, F2, LOUNGE, BED1, [door(.2, 1.1, F2)])
    wall(b, "x", YB, 1.45, 3.8, F2, COOK, BED1)
    wall(b, "y", -.5, 12.2, 16.8, F2, BED2, BED1)
    for y0, y1, z, left, right in ((1.1, 5.1, F1, BLUE, CREAM), (5.1, YM, F1, "#e9cf98", CREAM), (YM, 8.7, F2, LOUNGE, LOUNGE),
                                   (8.7, YB, F2, LOUNGE, COOK), (YB, 16.8, F2, BED2, BED1)):
        strip(b, "y", -4, .2, y0, y1, z, TOP, None, left)
        strip(b, "y", 3.8, .2, y0, y1, z, TOP, right, None)
    strip(b, "x", 16.8, .2, -3.8, -.5, F2, TOP, BED2, None)
    strip(b, "x", 16.8, .2, -.3, 3.8, F2, TOP, BED1, None)
    b.solid(-4, Y0, -3.8, YE, TOP)
    b.solid(3.8, Y0, 4, YE, TOP)
    b.solid(-4, 16.8, 4, YE, TOP)
    lattice(b, -3.2, -1.8, 1.25, 2.5, Y0 + .08)
    lattice(b, 2.1, 3.5, 1.3, 2.5, YM + .08)
    for x, y, z, rz in ((.23, 3.45, F1, 270), (.57, 5.7, F1, 270), (.75, 7.57, F2, 180), (1.67, 10.15, F2, 90), (-1.95, 12.27, F2, 180), (1.15, 12.27, F2, 0)):
        leaf(b, x, y, z, rz)


def gate(b):
    """Red steel gate with nested panels. The left leaf stands open inside the porch."""
    def panel(w):
        b.box(0, -.04, 0, w, .04, 2.42, PL, GATE, skip="d")
        for s in (-1, 1):
            for i in range(4):
                k = .14 + .06 * i
                for x0, z0, x1, z1 in ((k, k, k + .025, 2.42 - k), (w - k - .025, k, w - k, 2.42 - k), (k, k, w - k, k + .025), (k, 2.42 - k - .025, w - k, 2.42 - k)):
                    b.box(x0, s * .05 - .012, z0, x1, s * .05 + .012, z1, PL, shade(GATE, 1.35), skip="")
            for i in range(9):
                z = .5 + .165 * i
                b.box(.42, s * .045 - .008, z, w - .42, s * .045 + .008, z + .03, PL, shade(GATE, .35), skip="lr")
    with b.at(2.32, Y0 + .1, F1 + .01):
        panel(1.46)
    with b.at(.95, Y0 + .22, F1 + .01, rz=88):
        panel(1.36)
    b.box(2.36, Y0 - .02, 1.0, 2.41, Y0 + .02, 2.1, PL, "#d8dadc")
    b.solid(.9, Y0 + .2, .99, Y0 + 1.5, 2.6)


def porch(b):
    """Stair to the closed upper floor along the right wall, with the basin and the bikes under its high end."""
    n = 14
    for i in range(n):   # rises from the main wall towards the gate
        y1, z = 6.9 - .3 * i, F1 + .228 * (i + 1)
        b.box(2.8, y1 - .3, z - .05, 3.8, y1, z, "M_Marble", "#4a4038", skip="r")
        b.box(2.83, y1 - .02, z - .228, 3.8, y1, z - .05, "M_Marble", "#8a7a68", skip="lrtdf")
        if i % 2 == 0:
            b.box(2.82, y1 - .16, z, 2.85, y1 - .13, z + .85, M, 1.0, skip="d")
    for k in (.3, .58, .88):
        b.tube([(2.835, 6.8, F1 + .2 + k), (2.835, 2.75, F1 + .2 + 13 * .228 + k - .15)][::1], .022, M, 1.0, 4)
    low, high = (6.9, F1), (2.7, TOP)
    b.face([(2.8, *low), (2.8, 5.9, F1), (2.8, 2.7, 2.75), (2.8, *high)], PAINT, CREAM)
    b.face([(2.8, 5.9, F1), (3.8, 5.9, F1), (3.8, 2.7, 2.75), (2.8, 2.7, 2.75)], PAINT, CREAM)
    for i in range(4):   # nobody goes upstairs: the flight is solid where a person could stand on it
        b.solid(2.8, 5.0 - .001 - .7 * i, 3.8, 5.7 - .7 * i, TOP, z0=max(0, .4 + .55 * i) if i else 0)
    b.solid(2.8, 5.7, 3.8, 6.9, 2.2)
    b.box(3.77, 1.1, F1, 3.8, 5.6, 1.75, "M_Marble", "#5b463a", skip="rbfd")
    basin(b, 3.45, 3.0, F1)
    motorbike(b, 2.55, 2.0, F1, 82)
    bicycle(b, 3.5, 1.95, F1, 88)
    plant(b, .78, 6.55, F1)
    b.box(.5, 2.65, F1 + .5, .53, 3.3, 2.5, "M_BrickRed", "#6a6a6e", skip="lbd")   # stone niche beside the doors
    bulb(b, 1.6, 4.4, TOP - .13)


def furniture(b):
    sofa(b, -1.9, 4.55, F1, 1.9, 0, "#6e6152")
    sofa(b, -3.3, 2.9, F1, 1.7, 90, "#6e6152")
    table_ludo(b, -1.8, 3.0, F1)
    shower_room(b, -3.8, 5.3, .3, YM, F1)
    sofa(b, -3.3, 9.6, F2, 2.6, 90, "#7a1f35")
    sofa(b, -2.0, 8.0, F2, 1.7, 180, "#7a1f35")
    tv_wall(b, -2.95, YB, F2)
    fridge(b, 3.35, 8.3, F2)
    kitchen(b, 1.6, 8.85, 3.8, YB, F2, TOP)
    rug(b, 1.7, 14.2, F2, 2.6, 2.3, "#b99a86", "#7c4a4e")
    bed(b, 2.7, 15.7, F2)
    chair_wood(b, 1.0, 16.2, F2, 0)
    chair_wood(b, .15, 14.3, F2, 90)
    rug(b, -2.15, 14.5, F2, 3.2, 4.5, "#5f7a76", "#e6ebe0", leaves=True)
    cot(b, -2.6, 16.1, F2)
    b.box(-3.78, 13.4, F2, -3.45, 15.2, 1.75, "M_Fabric", "#a08c90", skip="ld")   # mattress against the wall
    b.solid(-3.8, 13.4, -3.45, 15.2, 1.75)
    for r0, r1, z, col in ((1.55, 1.7, .10, "#7a3a34"), (.95, 1.55, .12, "#f6f6fa"), (.4, .5, .08, "#7a3a34")):   # ring ceiling
        b.lathe([(r0, TOP - z), (r1, TOP - z)][::-1], PAINT, col, 24, -1.2, 9.8)
        b.lathe([(r1, TOP - z), (r1, TOP)], PAINT, col, 24, -1.2, 9.8)
    for x, y, z in ((-1.8, 3.1, TOP), (-1.2, 9.8, TOP), (2.7, 10.4, TOP), (1.7, 14.4, TOP), (-2.1, 14.4, TOP), (-1.6, 6.2, TOP)):
        b.box(x - .12, y - .12, z - .03, x + .12, y + .12, z - .01, "M_Emissive", "#fff4dc", skip="t")


def street_front(b):
    """Ground floor as seen from the lane: brown ribbed wall, barred door, slate piers, canopy and marble steps."""
    for x0, x1, z0, z1 in ((-4, -3.2, F1, TOP), (-1.8, -1.05, F1, TOP), (-3.2, -1.8, F1, 1.25), (-3.2, -1.8, 2.5, TOP), (-1.05, -.15, 2.55, TOP), (-.15, 0, F1, TOP)):
        b.box(x0, Y0 - .01, z0, x1, Y0, z1, PAINT, "#a5805f", skip="lrbtd")
    for i in range(30):
        z = F1 + .1 + .105 * i
        for x0, x1 in ((-4, -3.28), (-1.72, -1.13)) if 1.17 < z < 2.58 else ((-4, -1.13), ) if z < 2.63 else ((-4, 0), ):
            b.box(x0, Y0 - .022, z, x1, Y0 - .01, z + .025, PAINT, "#5e4431", skip="lrbd")
    for i in range(8):   # barred door in front of wooden leaves
        x = -1.03 + .125 * i
        b.box(x, Y0 - .03, F1, x + .02, Y0 - .01, 2.55, M, "#7a2a1c", skip="bd")
    for z in (.7, 1.45, 1.52, 2.1):
        b.box(-1.05, Y0 - .035, z, -.15, Y0 - .012, z + .03, M, "#7a2a1c", skip="lrb")
    b.box(-1.05, Y0 + .06, F1, -.15, Y0 + .1, 2.55, WD, "#b05a30", skip="lrtd")
    for i in range(15):   # slate courses, some with a light seam
        z = F1 + .17 * i
        for x0, x1, y in ((.0, .42, Y0 - .1), (.45, .9, Y0 - .06)):
            b.box(x0, y, z, x1, Y0, z + .165, C, ("#6b7178", "#59606a", "#7b8086", "#b99a80")[(i * 3 + (x0 > .2)) % 11 % 4 if i % 5 else 3], skip="bd")
    b.box(.42, Y0 - .04, F1, .45, Y0, 2.85, C, "#3a3f45", skip="lrbtd")
    with b.both():
        b.box(-1.2, .1, 2.85, 4, Y0, 3.0, C, "#d6d3cb", skip="b")
    b.box(-.0, Y0 - .01, 3.0, 4, Y0, TOP, D, 1.0, skip="lrbtd")
    for i in range(26):
        b.box(.1 + .15 * i, Y0 - .03, 3.05, .115 + .15 * i, Y0 - .012, TOP, M, "#4a3a34", skip="btd")
    b.box(-4, Y0 - .06, TOP, 4, Y0, SLAB, "M_BrickRed", "#5a4a44", skip="btlr")
    for i, (y, z) in enumerate(((-.3, .07), (.1, .14), (.5, F1))):
        b.box(-1.2, y, 0, 4, Y0, z, "M_Marble", "#f2efe8", skip="bd")
        b.solid(-1.2, y, 4, Y0, z)
    b.box(-4, .5, 0, -1.2, Y0, .42, "M_Marble", "#e2ddd2", skip="bd")
    b.solid(-4, .5, -1.2, Y0, .42)


def upper_front(b):
    """The floor above, closed: striped cladding with framed windows, balcony with bars and slanted fins, parapet."""
    with b.both():
        b.box(-4, 0, SLAB, .5, .3, 8.7, PAINT, CLAD, skip="d")
        b.box(-4, 0, SLAB, 4, Y0 + .1, SLAB + .01, PAINT, "#c9c5bc", skip="lrfbt")
        b.box(.5, 0, SLAB, 4, .15, 4.95, PAINT, "#e2e4e6", skip="d")
        b.box(.5, 0, 6.8, 4, .15, 7.7, PAINT, "#efe8d8", skip="")
        b.box(.5, 1.5, 4.0, 4, 1.6, 6.8, P, "#8c8480", skip="lrbtd")
    b.box(.5, .15, 4.0, 4, 1.5, 4.05, C, 1.0, skip="lrfbd")
    b.box(.5, .15, 6.75, 4, 1.5, 6.8, PAINT, .8, skip="lrfbt")
    for i in range(31):
        b.box(-3.75, -.008, 4.35 + .14 * i, .5, 0, 4.375 + .14 * i, D, 1.0, skip="lrbtd")
    b.box(-4, -.06, SLAB, -3.72, 0, 8.7, PAINT, GREY, skip="b")
    b.box(-4, -.06, 8.55, .5, 0, 8.75, PAINT, GREY, skip="b")
    b.box(-3.72, -.06, SLAB, -1.6, 0, 4.25, PAINT, GREY, skip="b")
    for i in range(8):
        b.box(-3.92, -.066, 4.5 + .52 * i, -3.8, -.06, 4.62 + .52 * i, PAINT, 1.0, skip="lrbtd")
    for i in range(4):
        b.box(-3.5 + .52 * i, -.066, 4.02, -3.38 + .52 * i, -.06, 4.14, PAINT, 1.0, skip="lrbtd")
    for x in (-3.2, -1.05):
        for k, z in enumerate((4.6, 5.95, 7.3)):
            for p, q, u, v in ((x, x + 1.1, z, z + .12), (x, x + 1.1, z + .68, z + .8), (x, x + .12, z + .12, z + .68), (x + .98, x + 1.1, z + .12, z + .68)):
                b.box(p, -.07, u, q, 0, v, PAINT, GREY, skip="b")
            if k == 1:
                b.box(x + .12, -.02, z + .12, x + .98, -.01, z + .68, WD, "#d8a468", skip="lrbtd")
    b.prism([(.5, 0), (2.2, 0), (2.2, .15), (.5, .15)], 4.95, 5.12, PAINT, "#e2e4e6")
    for x0, z, n in ((2.5, 4.3, 3), (1.7, 7.0, 3)):   # black slits
        for i in range(n):
            b.box(x0 + .12 * i, -.012, z + .2 * i, x0 + 1.05, 0, z + .08 + .2 * i, D, 1.0, skip="lrb")
    for i in range(17):
        b.box(.55 + .125 * i, .06, 4.95, .57 + .125 * i, .08, 6.8, M, "#5a4a46", skip="btd")
    for z in (5.35, 6.0, 6.6):
        b.box(.5, .05, z, 2.65, .08, z + .03, M, "#5a4a46", skip="lrb")
    for i in range(4):
        b.cyl((2.85 + .3 * i, .07, 4.95), (2.72 + .3 * i, .07, 6.8), .075, PAINT, GREY, 6, caps="")
    b.box(2.95, -.05, 7.7, 4, .15, 8.9, PAINT, "#efe0c4", skip="d")
    b.box(3.15, -.06, 7.85, 3.8, -.05, 8.75, D, "#8a7a60", skip="lrbtd")
    b.box(.5, .02, 7.7, 2.95, .12, 8.5, PAINT, GREY, skip="d")
    for i in range(4):
        b.box(.75 + .5 * i, .008, 8.12, .95 + .5 * i, .02, 8.32, "M_Glass", 1.0, skip="lrbtd")


def shell(b):
    """Outer sides, back and roof in both levels; the simple model also gets a flat street front."""
    with b.both():
        for y0, z0, z1 in ((Y0, 0, SLAB), (.15, SLAB, 8.4)):
            b.box(-4, y0, z0, 4, YE, z1, P, "#d9d2c3", skip="fbtd")
        b.box(-4, Y0, 0, 4, YE, 8.4, P, "#d9d2c3", skip="lrftd")
        b.face([(-4, .15, ROOF), (4, .15, ROOF), (4, YE, ROOF), (-4, YE, ROOF)], "M_Roof")
        for box, skip in (((-4, .3, ROOF, -3.85, YE, 8.4), "dlf"), ((3.85, .15, ROOF, 4, YE, 8.4), "drf"), ((-3.85, 16.85, ROOF, 3.85, YE, 8.4), "dblr")):
            b.box(*box, P, "#c9c2b3", skip=skip)
    tank(b, -2.2, 12, ROOF)
    with b.lod1():
        b.box(-4, Y0, 0, 0, Y0 + .1, SLAB, P, "#a5805f", skip="lrbtd")
        b.box(0, Y0, 0, .9, Y0 + .1, SLAB, C, "#6b7178", skip="lrbtd")
        b.box(.9, Y0, 0, 4, Y0 + .1, SLAB, P, "#6a4a3c", skip="lrbtd")
        b.box(.9, Y0 - .03, F1, 3.8, Y0, 2.75, M, GATE, skip="lrbtd")
        b.box(-3.2, Y0 - .03, 1.25, -1.8, Y0, 2.5, "M_Glass", 1.0, skip="lrbtd")
        b.box(-1.05, Y0 - .03, F1, -.15, Y0, 2.55, WD, "#b05a30", skip="lrbtd")
        b.box(-1.2, -.3, 0, 4, Y0, F1, "M_Marble", "#f2efe8", skip="bd")
        b.box(.5, .06, 5.0, 2.65, .08, 6.8, M, "#5a4a46", skip="lrbtd")


def family_house():
    b = Builder(304)
    b.indoor = (-3.99, Y0 + .03, 3.99, 16.95, TOP + .05)
    for part in (floors, rooms, gate, porch, furniture, street_front, upper_front, shell):
        part(b)
    b.marker("Light", 2.3, .4, 2.8)
    return b
