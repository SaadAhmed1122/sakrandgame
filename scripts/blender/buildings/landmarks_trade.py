"""Roadside business landmarks: supermarket, White Rose restaurant, bus terminal, fuel station."""
import math

from meshlib import Builder
from furnish import (bench, bulb, chair, charpoy, crate, drum, festoon, lamp_post, sack_pile, table, tube_light, tyre,
                     umbrella)
from houses import door
from parts import (ac_unit, corrugated, counter, dish, drain, interior, pipe, posters, shelves, shutter, snack_strips,
                   streaks, tank, window)
from sites import bush, kerb, mass, pad, post, slab, tree, walls

P, T, C, B, WD, ST = "M_Plaster", "M_PaintTint", "M_Concrete", "M_Brick", "M_Wood", "M_Metal"
CREAM, ORANGE, RED = "#f2e2bd", "#e8752a", "#b3262d"


def al_safe():
    """Al Safe Super Market: glazed two-storey front, lit aisles behind the glass line, forecourt stock. Lot 22 x 18."""
    b = Builder(311)
    green = "#1f8a5a"
    pad(b, -11, 0, 11, 18, "M_Paving")
    H = [(-9.6, -5.6, .5, 3.1), (-5.0, -1.2, .5, 3.1), (-.6, 3.0, .2, 3.1), (3.8, 6.4, .2, 3.1), (6.9, 9.8, .2, 3.1)]
    b.wall(-10.4, 10.4, 0, 3.6, 5.0, "M_PlasterWhite", 1.0, H, .3, low=True)
    U = [(-9.6 + 3.35 * i, -7.4 + 3.35 * i, 4.9, 6.6) for i in range(6)]
    b.wall(-10.4, 10.4, 3.6, 7.6, 5.0, "M_PlasterWhite", 1.0, U, .2, low=True)
    for u in U:
        window(b, *u, 5.12, panes=3, bars=0, fcol="#30363a")
        b.box(u[0] - .15, 4.6, 6.7, u[1] + .15, 5.0, 6.78, C, skip="b")
    with b.both():
        b.face([(-10.4, 17.7, 0), (-10.4, 5, 0), (-10.4, 5, 7.6), (-10.4, 17.7, 7.6)], P, CREAM)
        b.face([(10.4, 5, 0), (10.4, 17.7, 0), (10.4, 17.7, 7.6), (10.4, 5, 7.6)], P, CREAM)
        b.face([(10.4, 17.7, 0), (-10.4, 17.7, 0), (-10.4, 17.7, 7.6), (10.4, 17.7, 7.6)], P, CREAM)
        b.face([(-10.4, 5, 7.1), (10.4, 5, 7.1), (10.4, 17.7, 7.1), (-10.4, 17.7, 7.1)], "M_Roof")
    b.face([(10.4, 5.2, 7.1), (-10.4, 5.2, 7.1), (-10.4, 5.2, 7.6), (10.4, 5.2, 7.6)], P, .8)
    # shop floor seen through the open doors, player can step in
    interior(b, -10.1, 6.6, .2, 3.4, 5.3, 12.5, "M_PlasterWhite", 1.0, .5, "#f4f0e4", "#d8d2c4", "M_Marble")
    goods = 0
    for x in (-8.6, -5.2, -1.6, 5.6):
        for s in (-1, 1):
            with b.at(x, 9.2, .2, rz=90 * s):
                shelves(b, -2.4, 2.4, 0, 1.9, .42, rows=4, per=11, d=.36, k=1.0, frame="#d8dbe0")
                goods += 1
        b.box(x - .06, 6.8, .2, x + .06, 11.6, 2.1, ST, "#d8dbe0", skip="d")
        b.solid(x - .45, 6.8, x + .45, 11.6, 2.1)
    shelves(b, -9.8, 6.3, .2, 2.5, 12.4, rows=5, per=30, d=.36, k=.9, frame="#d8dbe0")
    counter(b, 3.9, 6.2, 6.2, 6.8, .2, .95, body="#1f8a5a", per=6)
    for y in (6.6, 9.0, 11.2):
        for x in (-7, -3.4, 1.4, 4.6):
            tube_light(b, x, y, 3.3, 1.4, fx=(y == 9.0))
    for x0, x1, _, z1 in H[:2]:   # glazed bays with goods stickers
        b.face([(x0, 5.14, .5), (x1, 5.14, .5), (x1, 5.14, 1.5), (x0, 5.14, 1.5)], "M_Glass")
        for i in range(4):
            x = x0 + (x1 - x0) * i / 3
            b.box(x - .04, 5.08, .5, x + .04, 5.16, z1, ST, "#c8ccd0", skip="btd")
        b.bar((x0, 5.1, 1.5), (x1, 5.1, 1.5), .06, ST, "#c8ccd0")
        posters(b, [(x0 + .5 + 1.1 * i, .7, .8, .6, ("#e0b321", RED, "#2c5fa8")[i]) for i in range(3)], 5.07)
    for s, x in ((1, -.6), (-1, 3.0)):   # glass doors folded open
        with b.at(x, 5.0, .2, rz=-80 if s > 0 else -100):
            for o in (1, -1):
                b.face([(0, 0, .05), (.95, 0, .05), (.95, 0, 2.6), (0, 0, 2.6)][::o], "M_Glass")
            b.box(-.02, -.03, 0, .04, .03, 2.7, ST, "#c8ccd0")
            b.box(.92, -.03, 0, .98, .03, 2.7, ST, "#c8ccd0")
    shutter(b, 6.9, 9.8, .2, 3.1, 5.14, 0, "#cfe0f0")
    shutter(b, 3.8, 6.4, .2, 3.1, 5.14, .82, "#cfe0f0")
    for i, z in enumerate((.1, .2)):
        b.box(-10.4, 4.1 + .35 * i, 0, 10.4, 5.0, z, "M_Marble", .9, skip="db")
    # sign band
    mass(b, -10.6, 4.45, 3.55, 10.6, 5.0, 4.75, "M_Plastic", green)
    b.box(-10.62, 4.43, 3.5, 10.62, 4.46, 3.62, "M_Emissive", "#ffe9b0", skip="b")
    b.text("AL SAFE SUPER MARKET", -2.6, 4.42, 3.86, .78, "#ffffff", .05)
    b.sign_quad(7.3, 4.38, 4.15, 4.4)
    for x in (-10.4, 10.1):
        mass(b, x, 4.7, 0, x + .3, 5.0, 8.3, T, 1.0, skip="d")
    mass(b, -3.4, 4.75, 7.6, 3.4, 5.0, 8.9, "M_Plastic", green)
    b.text("AL SAFE", 0, 4.72, 7.85, 1.05, "#ffe08a", .06)
    b.solid(-10.4, 5.0, -.6, 5.3, 7)
    b.solid(3.0, 5.0, 3.8, 5.3, 7)
    b.solid(6.4, 5.0, 10.4, 5.3, 7)
    b.solid(-10.4, 12.4, 10.4, 17.7, 7.6)
    b.solid(-10.4, 5.3, -10.1, 12.4, 7.6)
    b.solid(6.6, 5.3, 10.4, 12.4, 7.6)
    b.solid(3.9, 6.2, 6.2, 6.8, 1.2)
    # forecourt stock
    for i, c in enumerate(("#d8c49a", "#e8e0cc", "#c9d8e0")):
        sack_pile(b, -9.6 + 2.4 * i, 3.4, .05, nx=2, nz_=3 + i % 2, col=c)
        b.solid(-9.7 + 2.4 * i, 3.0, -8.0 + 2.4 * i, 3.8, .8)
    for i in range(6):
        crate(b, 4.3 + .56 * (i % 3), 3.6, .05 + .29 * (i // 3), "M_Plastic", (RED, "#2c5fa8", "#e0b321")[i % 3])
    for i in range(7):
        b.lathe([(.16, .05), (.17, .3), (.13, .5), (.05, .55)], "M_Plastic", ("#cfe6f0", "#9fc8e0")[i % 2], 7, 7.0 + .36 * i, 3.7)
    snack_strips(b, -10.0, -6.0, 3.4, 4.7, n=9)
    for x in (-2.4, 4.6):
        b.box(x - .4, 3.3, .1, x + .4, 3.95, 1.95, "M_Plastic", (RED, "#e8e4da")[x > 0], skip="d")
        b.box(x - .34, 3.28, .5, x + .34, 3.31, 1.6, "M_Glass", skip="b")
        b.box(x - .4, 3.27, 1.65, x + .4, 3.3, 1.93, "M_Emissive", "#ffffff", skip="b")
        b.solid(x - .4, 3.3, x + .4, 3.95, 1.95)
    for i in range(3):
        umbrella(b, -8.4 + 2.6 * i, 1.8, .05, 1.1, 2.1, (RED, "#f0ead8")) if i == 1 else table(b, -8.4 + 2.6 * i, 2.0, .05, 1.2, .6, .7, WD, "#f0c890")
    kerb(b, -11, 11, .05)
    for i in range(4):
        ac_unit(b, -8.2 + 5.0 * i, 5.0, 6.75 if i % 2 else 4.85)
    tank(b, -7, 14, 7.1, .7, 1.4)
    tank(b, -5, 14, 7.1, .7, 1.4, col="#e8e5da")
    dish(b, 5, 9, 7.1, .8)
    mass(b, 4.6, 12.5, 7.1, 8.6, 16.6, 9.6, P, CREAM, skip="d")
    streaks(b, -10, 10, 7.55, 5.0, "M_PlasterWhite", 1.0, 12, 1.0)
    for x in (-10.7, 10.7):
        drain(b, x * .985, 4.95, 0, 7.4)
    return b


def white_rose():
    """Highway restaurant: cream two-storey with a curved balcony, orange boards, charpoy forecourt. Lot 26 x 24."""
    b = Builder(312)
    pad(b, -13, 0, 13, 24, "M_Paving")
    y = 14.0
    H = [(-10.4, -7.6, .15, 3.1), (-6.8, -4.0, .15, 3.1), (-3.0, -.4, .9, 2.8), (.6, 3.0, .15, 3.1), (4.0, 7.4, .9, 2.8), (8.2, 10.6, .15, 3.1)]
    b.wall(-11, 11, 0, 3.7, y, P, CREAM, H, .3)
    U = [(-10.0, -8.2, 4.8, 6.4), (-6.6, -4.8, 4.8, 6.4), (-1.0, 1.0, 3.95, 6.4, "arch"), (4.8, 6.6, 4.8, 6.4), (8.2, 10.0, 4.8, 6.4)]
    b.wall(-11, 11, 3.7, 7.6, y, P, CREAM, U, .25)
    for i, u in enumerate(U):
        window(b, *u[:4], y + .15, panes=3, bars=0 if i == 2 else 5, curtain="#8d1f2a" if i % 2 else None)
    with b.both():
        for x, o in ((-11, 1), (11, -1)):
            b.face([(x, 23.7, 0), (x, y, 0), (x, y, 7.6), (x, 23.7, 7.6)][::o], P, CREAM)
        b.face([(11, 23.7, 0), (-11, 23.7, 0), (-11, 23.7, 7.6), (11, 23.7, 7.6)], P, CREAM)
        b.face([(-11, y, 7.0), (11, y, 7.0), (11, 23.7, 7.0), (-11, 23.7, 7.0)], "M_Roof")
    b.face([(11, y + .2, 7.0), (-11, y + .2, 7.0), (-11, y + .2, 7.6), (11, y + .2, 7.6)], P, .8)
    interior(b, -10.8, 3.6, .15, 3.5, y + .3, 20.5, P, .95, .45, "#f0d8b0", "#c8a888", "M_Paving")
    interior(b, 7.8, 10.8, .15, 3.5, y + .3, 17.5, "M_TileBlueWhite", .9, .5, "#ffffff", "#c8c0b0")
    for i in range(4):
        x = -9.4 + 3.2 * i
        table(b, x, 16.6, .15, 1.3, .8, .75, "M_Plastic", "#f0ead8")
        for s in (-1, 1):
            chair(b, x, 16.6 + .75 * s, .15, 0 if s > 0 else 180, "#e0b01c")
        tube_light(b, x, 17.0, 3.4, 1.2, fx=(i % 2 == 0))
    window(b, *H[2], y + .15, panes=2, bars=0)
    window(b, *H[4], y + .15, panes=3, bars=0)
    # curved balcony
    arc = [(-4.4 + 8.8 * i / 12, y - 2.1 * math.sin(math.pi * i / 12) ** .7) for i in range(13)]
    for (x0, y0), (x1, y1) in zip(arc, arc[1:]):
        for z0, z1, m, c in ((3.6, 3.95, P, ORANGE), (4.05, 4.2, P, "#fff4dc"), (4.85, 4.97, P, "#fff4dc")):
            b.face([(x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1)], m, c)
        b.lathe([(.05, 4.2), (.09, 4.45), (.05, 4.85)], P, "#fff4dc", 4, (x0 + x1) / 2, (y0 + y1) / 2 + .05)
        b.bar(((x0), y0, 4.97), (x1, y1, 4.97), .14, P, "#fff4dc")
    b.face([(x, yy, 3.95) for x, yy in arc], C)
    b.face([(x, yy, 3.6) for x, yy in reversed(arc)], C, .6)
    with b.lod1():
        b.box(-3.6, y - 1.8, 3.6, 3.6, y, 4.95, P, ORANGE, skip="b")
    for x in (-3.0, 3.0):
        b.cyl((x, y - 1.35, 0), (x, y - 1.35, 3.6), .2, P, ORANGE, 8, caps="")
        b.lathe([(.32, 0), (.32, .3), (.2, .36)], P, "#fff4dc", 8, x, y - 1.35)
        b.solid(x - .25, y - 1.6, x + .25, y - 1.1, 3.6)
    slab(b, -11.4, 11.4, y - .7, y + .1, 7.6, .16, P, ORANGE)
    slab(b, -11.2, -4.4, y - 1.1, y, 3.6, .12, C)
    slab(b, 4.4, 11.2, y - 1.1, y, 3.6, .12, C)
    # boards
    mass(b, -11, y - 1.15, 3.72, -4.6, y - 1.0, 4.7, "M_Plastic", ORANGE)
    b.text("BIRYANI  KARAHI  CHAI", -7.8, y - 1.18, 4.02, .46, "#ffffff")
    mass(b, 4.6, y - 1.15, 3.72, 11, y - 1.0, 4.7, "M_Plastic", RED)
    b.text("FAMILY HALL", 7.8, y - 1.18, 4.02, .5, "#ffe08a")
    mass(b, -6.2, y - .75, 7.76, 6.2, y - .5, 9.3, "M_Plastic", ORANGE)
    b.box(-6.3, y - .8, 7.7, 6.3, y - .45, 7.8, "M_Emissive", "#ffe9b0")
    b.text("WHITE ROSE RESTAURANT", 0, y - .78, 8.2, .86, "#ffffff", .06)
    for x in (-5, 0, 5):
        b.tube([(x, y - .5, 9.1), (x, y + 1.4, 7.0)], .04, ST, .7)
    b.sign_quad(1.8, y - .1, 3.35 - .02, 1.9)
    b.solid(-11, y, -10.4, y + .3, 7)
    b.solid(-7.6, y, -6.8, y + .3, 7)
    b.solid(-4.0, y, .6, y + .3, 7)
    b.solid(3.0, y, 8.2, y + .3, 7)
    b.solid(-11, 20.5, 11, 23.7, 7.6)
    b.solid(3.6, y + .3, 11, 20.5, 7.6)
    b.solid(-11, y + .3, -10.8, 20.5, 7.6)
    # forecourt: charpoys, chairs and umbrellas
    for i in range(3):
        for j in range(2):
            x, yy = -10.4 + 3.4 * i, 4.2 + 4.2 * j
            charpoy(b, x, yy, .05, 90, ("#a3242c", "ajrak")[(i + j) % 2])
            charpoy(b, x + 1.75, yy, .05, 90, ("ajrak", "#a3242c")[(i + j) % 2])
            table(b, x + .88, yy, .05, .55, .9, .45, WD, "#f0c890")
            b.lathe([(.05, .5), (.1, .53), (.11, .6), (.03, .68)], ST, "#d8dce0", 6, x + .88, yy)
            b.solid(x - .5, yy - .95, x + 2.25, yy + .95, .5)
    for k, (x, yy) in enumerate(((3.2, 4.4), (6.8, 5.2), (4.6, 8.6))):
        umbrella(b, x, yy, .05, 1.6, 2.35, ("#f4f0e4",) if k != 1 else (RED, "#f0ead8"))
        table(b, x, yy + .02, .05, 1.0, 1.0, .74, "M_Plastic", "#f4f0e4")
        for a in range(4):
            chair(b, x + math.sin(math.radians(90 * a)) * .95, yy + math.cos(math.radians(90 * a)) * .95, .05, -90 * a, "#e0b01c")
        b.solid(x - .5, yy - .5, x + .5, yy + .5, .8)
    tandoor(b, 10.0, 10.6)
    # green shade net over the parking strip
    for x in (8.6, 12.7):
        for yy in (1.6, 8.0):
            pipe(b, (x, yy, 0), (x, yy, 3.1), .05, ST, .8, 4)
            b.solid(x - .1, yy - .1, x + .1, yy + .1, 3)
    rows = [[(8.6 + 4.1 * i / 5, 1.6 + 6.4 * j / 4, 3.1 - .35 * math.sin(math.pi * i / 5) * math.sin(math.pi * (j + .5) / 5)) for i in range(6)] for j in range(5)]
    b.grid(rows, "M_Fabric", "#3f8f5a", two=True)
    with b.lod1():
        for o in (1, -1):
            b.face([(8.6, 1.6, 3), (12.7, 1.6, 3), (12.7, 8, 3), (8.6, 8, 3)][::o], "M_Fabric", "#3f8f5a")
    # road sign, planters, lights
    for x in (-12.4, -9.4):
        post(b, x, .7, 0, 5.4, .16, ST, "#8fa0b0")
        b.solid(x - .1, .6, x + .1, .8, 5.4)
    mass(b, -12.7, .55, 3.4, -9.1, .85, 5.6, "M_Plastic", ORANGE)
    b.text("WHITE ROSE", -10.9, .52, 4.7, .52, "#ffffff")
    b.text("OPEN 24 HOURS", -10.9, .52, 3.8, .36, "#ffe08a")
    for x in (-7, -5, -3, 3, 5, 7):
        b.box(x - .7, .15, 0, x + .7, .6, .45, "M_BrickRed", 1.0, skip="d")
        bush(b, x - .3, .38, .42, .3)
        bush(b, x + .3, .38, .42, .34)
        b.solid(x - .7, .15, x + .7, .6, .6)
    pipe(b, (0, 11.0, 0), (0, 11.0, 4.6), .05, ST, .8, 5)
    b.solid(-.08, 10.92, .08, 11.08, 4)
    for p in ((-11, y - 1.1, 4.8), (11, y - 1.1, 4.8), (-9.4, .75, 5.4), (8.6, 1.6, 3.1)):
        festoon(b, (0, 11.0, 4.5), p, 9, .8)
    b.marker("Light", 0, 11.0, 4.3)
    tank(b, -8, 19, 7.0, .7, 1.3)
    tank(b, -6.2, 19, 7.0, .7, 1.3, col="#e8e5da")
    ac_unit(b, 3.4, y, 5.0)
    ac_unit(b, -4.0, y, 5.0)
    drain(b, 10.85, y - .06, 0, 7.4)
    streaks(b, -10.8, 10.8, 7.0, y, P, CREAM, 9, .9)
    return b


def tandoor(b, x, y):
    """Clay oven bench under a tin canopy, with stacked bread, pots and firewood."""
    b.box(x - 1.6, y - .5, 0, x + 1.4, y + .5, .8, B, 1.0, skip="d")
    b.box(x - 1.65, y - .55, .8, x + 1.45, y + .55, .86, "M_TileBlueWhite", 1.0, skip="d")
    b.lathe([(.55, .86), (.5, 1.12), (.32, 1.2), (.28, 1.0)], P, "#c08a58", 10, x - .8, y)
    b.lathe([(.27, 1.02), (.01, 1.02)][::-1], "M_Emissive", "#ff7a2a", 8, x - .8, y, smooth=False)
    for i, r in enumerate((.32, .26)):
        b.lathe([(r * .7, .86), (r, 1.0), (r, 1.25), (r * .92, 1.27), (.02, 1.3)], ST, .8 - .3 * i, 8, x + .25 + .7 * i, y)
    for i in range(4):
        b.lathe([(.17, 1.3 + .02 * i), (.16, 1.32 + .02 * i), (.01, 1.33 + .02 * i)], "M_Fabric", "#e6c088", 7, x + .95, y)
    for px in (x - 1.7, x + 1.5):
        for py in (y - 1.1, y + 1.0):
            post(b, px, py, 0, 2.7, .1, WD)
    corrugated(b, x - 1.95, x + 1.75, y - 1.4, 2.5, y + 1.2, 2.85)
    for i in range(7):
        b.cyl((x - 1.4 + .13 * (i % 4), y + .65, .12 + .12 * (i // 4)), (x - 1.45 + .13 * (i % 4), y + 1.3, .12 + .12 * (i // 4)), .06, "M_Bark", 1.0, 5)
    b.solid(x - 1.65, y - .55, x + 1.45, y + .55, 1.2)
    b.marker("Light", x - .4, y, 2.3)


def bus_terminal():
    """Coach yard with a waiting hall, ticket windows, marked bays under a canopy and a tea stall. Lot 34 x 28."""
    b = Builder(313)
    blue = "#2f6fa8"
    pad(b, -17, 0, 17, 28, "M_Asphalt")
    walls(b, -17, 0, 17, 28, 2.2, B, 1.0, None, .25, "lrb")
    y = 19.0
    H = [(-12.4 + 3.1 * i, -10.4 + 3.1 * i, 1.0, 2.2) for i in range(4)] + [(1.0, 3.6, .2, 2.9), (4.8, 7.4, .2, 2.9), (9.0, 12.4, 1.0, 2.6)]
    b.wall(-14, 14, 0, 4.2, y, P, "#e8ead8", H, .3)
    with b.both():
        for x, o in ((-14, 1), (14, -1)):
            b.face([(x, 27.5, 0), (x, y, 0), (x, y, 4.2), (x, 27.5, 4.2)][::o], P, "#e8ead8")
        b.face([(14, 27.5, 0), (-14, 27.5, 0), (-14, 27.5, 4.2), (14, 27.5, 4.2)], P, "#e8ead8")
        b.face([(-14, y, 3.8), (14, y, 3.8), (14, 27.5, 3.8), (-14, 27.5, 3.8)], "M_Roof")
    b.box(-14.02, y - .02, 0, 1.0, y, .95, P, blue, skip="bdlr")
    b.box(7.4, y - .02, 0, 14.02, y, .95, P, blue, skip="bdlr")
    interior(b, .4, 8.0, .2, 3.6, y + .3, 25, P, .9, .4, "#e0e4d8")
    for i in range(3):
        bench(b, 2.0 + 2.2 * i, 22.6, .2)
    interior(b, -13.2, -.2, .2, 3.6, y + .3, 21.5, P, .7, .3)
    for i in range(4):   # ticket windows
        x0, x1 = H[i][:2]
        for k in range(7):
            b.bar((x0 + .15 + .28 * k, y + .08, 1.35), (x0 + .15 + .28 * k, y + .08, 2.2), .025, ST, .4)
        b.box(x0 - .1, y - .35, .95, x1 + .1, y + .2, 1.02, "M_Marble")
        mass(b, x0 - .2, y - .12, 2.35, x1 + .2, y, 2.95, "M_Plastic", (RED, "#1f6f4a", blue, "#a0641c")[i])
        b.text(("KARACHI", "HYDERABAD", "NAWABSHAH", "LARKANA")[i], (x0 + x1) / 2, y - .14, 2.52, .32, "#ffffff")
    for i in range(5):   # queue rails
        x = -12.9 + 3.1 * i
        b.tube([(x, y - 1.8, 0), (x, y - 1.8, 1), (x, y - .4, 1), (x, y - .4, 0)], .03, ST, "#d8b040")
        b.solid(x - .05, y - 1.8, x + .05, y - .4, 1)
    window(b, *H[6], y + .15, panes=3, bars=8)
    b.solid(-14, y, 1.0, 27.5, 4.2)
    b.solid(8.0, y, 14, 27.5, 4.2)
    b.solid(1.0, 25, 8.0, 27.5, 4.2)
    b.solid(3.6, y, 4.8, y + .3, 4)
    # platform and canopy
    mass(b, -14.5, 14.0, 0, 14.5, y, .2, C, 1.0, skip="db")
    kerb(b, -14.5, 14.5, 13.88, .14, .22)
    slab(b, -15, 15, 12.6, y + .2, 4.3, .22, C)
    mass(b, -15.05, 12.5, 4.15, 15.05, 12.62, 5.0, "M_Plastic", blue)
    b.box(-15.06, 12.48, 4.15, 15.06, 12.5, 4.3, "M_Plastic", "#e0b321", skip="b")
    for i in range(6):
        x = -13.5 + 5.4 * i
        post(b, x, 14.7, .2, 4.3, .36, P, "#e8ead8")
        b.box(x - .22, 14.48, .2, x + .22, 14.92, 1.1, P, blue, skip="d")
        b.solid(x - .2, 14.5, x + .2, 14.9, 4.3)
    for i in range(5):
        x = -10.8 + 5.4 * i
        bench(b, x, 16.2, .2, 1.8, 180)
        b.solid(x - .9, 16.0, x + .9, 16.4, .5)
        b.box(x - .4, 12.44, 4.36, x + .4, 12.49, 4.94, "M_Plastic", "#f4f0e4", skip="b")
        b.text(str(i + 1), x, 12.42, 4.46, .5, "#1b1b1b")
        tube_light(b, x, 16.0, 4.2, 1.2, fx=(i % 2 == 0))
    # bay lines
    for i in range(6):
        x = -13.5 + 5.4 * i
        b.face([(x - .06, 4.0, .06), (x + .06, 4.0, .06), (x + .06, 13.6, .06), (x - .06, 13.6, .06)], "M_Plastic", "#e8e0c0")
        b.box(x + 1.4, 13.2, 0, x + 4.0, 13.4, .14, C, "#e0b321", skip="d") if i < 5 else None
    # roof sign
    for x in (-6, 0, 6):
        b.tube([(x, 14, 4.5), (x, 13.4, 6.9)], .05, ST, .7)
        b.tube([(x, 15.4, 4.5), (x, 13.45, 6.6)], .04, ST, .7)
    mass(b, -7.6, 13.2, 5.3, 7.6, 13.35, 6.9, "M_Plastic", "#f0ead8")
    b.text("SAKRAND BUS TERMINAL", 0, 13.17, 5.78, .95, blue, .05)
    b.sign_quad(-11.4, 13.0, 5.55, 4.4)
    # yard lamps; their light on the ground is in src/render/nightLights.ts (YARD)
    for x, rz in ((-16.2, 90), (16.2, -90)):
        lamp_post(b, x, 8, .05, 6.5, 2.2, rz)
    # gate piers and yard furniture
    for x in (-16.6, 16.6):
        mass(b, x - .35, .05, 0, x + .35, .75, 3.2, B, 1.0, skip="d")
        b.solid(x - .35, .05, x + .35, .75, 3.2)
    kerb(b, -5, 5, .3)
    b.box(-5, .5, 0, 5, 1.6, .25, "M_Dirt", 1.0, skip="d")
    for x in (-4, -1.4, 1.4, 4):
        bush(b, x, 1.05, .22, .5)
    b.solid(-5, .3, 5, 1.6, .4)
    chai_stall(b, 12.6, 6.4)
    for i in range(3):
        for j in range(2):
            b.box(-9 + .75 * i, 17.2 + .5 * j, .2, -8.4 + .75 * i, 17.6 + .5 * j, .55 + .15 * ((i + j) % 2), "M_Fabric", (RED, "#2c5fa8", "#6a4a30")[(i + j) % 3], skip="d")
    for i in range(4):
        tyre(b, -15.8, 12.4, .05 + .19 * i, r=.45)
    tank(b, -11, 24, 3.8, .7, 1.3)
    dish(b, 11, 24, 3.8, .7)
    tree(b, -14.4, 5.0, 0, 6.5, 2.2)
    lamp_post(b, -15.6, 9.6, 0, 8, 1.6, 90)
    lamp_post(b, 16.2, 10.6, 0, 8, 1.6, -90)
    streaks(b, -13.8, 13.8, 4.1, y, P, "#e8ead8", 6, .6)
    return b


def chai_stall(b, x, y):
    """Tea stall under a tin sheet with benches."""
    b.box(x - 1.5, y - .4, 0, x + 1.5, y + .4, .9, WD, "#8fc8d0", skip="d")
    for i in range(3):
        b.lathe([(.1, .9), (.2, 1.0), (.19, 1.2), (.06, 1.27), (.02, 1.32)], ST, .9 - .2 * i, 7, x - 1.0 + .55 * i, y)
    for i in range(8):
        b.box(x + .55 + .12 * (i % 4), y - .2 + .2 * (i // 4), .9, x + .62 + .12 * (i % 4), y - .13 + .2 * (i // 4), 1.0, "M_Plastic", "#d8e0d8", skip="d")
    for px in (x - 1.6, x + 1.6):
        for py in (y - 1.2, y + 1.2):
            post(b, px, py, 0, 2.6, .09, WD)
    corrugated(b, x - 1.9, x + 1.9, y - 1.6, 2.35, y + 1.4, 2.7)
    snack_strips(b, x - 1.5, x + 1.5, 2.35, y - 1.1, n=7)
    bench(b, x, y - 1.0, 0, 2.2)
    b.solid(x - 1.5, y - .4, x + 1.5, y + .4, 1.0)
    bulb(b, x, y, 2.2)


def fuel_station():
    """Canopy on brown pillars, two pump islands, tall price pylon, kiosk and tyre corner. No brand. Lot 34 x 28."""
    b = Builder(314)
    blue = "#1f58a6"
    pad(b, -17, 0, 17, 28, "M_Concrete")
    # canopy
    x0, x1, y0, y1, z = -10, 8, 5.5, 16.0, 5.2
    slab(b, x0, x1, y0, y1, z, 1.1, "M_Roof", 1.0, .9)
    b.face([(x0, y1, z - .01), (x1, y1, z - .01), (x1, y0, z - .01), (x0, y0, z - .01)], ST, "#e8ecee")
    for a, c, d, e in ((x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1), (x0, y1, x0, y0)):
        nx, ny = (0, -.04) if a < d else (.04, 0) if c < e else (0, .04) if a > d else (-.04, 0)
        for z0, z1, m, col in ((z, z + 1.1, "M_Plastic", blue), (z + .42, z + .56, "M_Plastic", "#ffffff"), (z + .08, z + .16, "M_Emissive", "#ffffff")):
            k = 1 if m == "M_Plastic" and col == blue else 1.5
            with (b.both() if col == blue else b.lod0()):
                b.face([(a + nx * k, c + ny * k, z0), (d + nx * k, e + ny * k, z0), (d + nx * k, e + ny * k, z1), (a + nx * k, c + ny * k, z1)], m, col)
    b.text("SAKRAND FUEL", -1, y0 - .1, z + .62, .42, "#ffffff")
    for x in (-6.6, 4.6):
        for y in (8.0, 13.5):
            post(b, x, y, 0, z, .6, P, "#8a5636")
            b.box(x - .36, y - .36, 0, x + .36, y + .36, .5, C, "#e0b321", skip="d")
            b.solid(x - .32, y - .32, x + .32, y + .32, z)
        for i, y in enumerate((9.4, 12.1)):
            pump(b, x, y, blue)
        mass(b, x - .7, 7.2, 0, x + .7, 14.3, .2, C, "#d8d0b8", skip="d")
        for y in (7.2, 14.2):
            b.box(x - .72, y - .02, 0, x + .72, y + .14, .21, C, "#e0b321", skip="d")
        b.solid(x - .7, 7.2, x + .7, 14.3, 1.6)
        for yy in (7.45, 14.05):
            b.cyl((x, yy, .2), (x, yy, 1.0), .07, ST, "#e0b321", 6)
        b.lathe([(.1, .2), (.12, .75), (.05, .8)], ST, "#d02a22", 7, x + .5, 10.8)
    for i in range(3):
        for y in (8.6, 12.8):
            tube_light(b, -7.6 + 6.6 * i, y, z - .08, 1.6, fx=(y < 10))
    # kiosk
    H = [(-8.8, -5.6, .9, 2.8), (-5.0, -3.7, .1, 2.8), (-3.1, .6, .9, 2.8), (2.4, 5.8, .1, 3.0), (7.0, 8.4, .1, 2.4), (9.6, 11.0, .1, 2.4)]
    b.wall(-9.6, 12, 0, 3.9, 20.5, "M_PlasterWhite", 1.0, H, .25)
    with b.both():
        for x, o in ((-9.6, 1), (12, -1)):
            b.face([(x, 27.0, 0), (x, 20.5, 0), (x, 20.5, 3.9), (x, 27.0, 3.9)][::o], "M_PlasterWhite")
        b.face([(12, 27, 0), (-9.6, 27, 0), (-9.6, 27, 3.9), (12, 27, 3.9)], "M_PlasterWhite")
        b.face([(-9.6, 20.5, 3.6), (12, 20.5, 3.6), (12, 27, 3.6), (-9.6, 27, 3.6)], "M_Roof")
    interior(b, -9.3, 1.2, .1, 3.3, 20.75, 25.5, "M_PlasterWhite", 1.0, .5, "#f4f0e4", "#c8c0b0")
    interior(b, 2.0, 6.4, .1, 3.3, 20.75, 26, P, .7, .25)
    shelves(b, -9.0, 1.0, .1, 2.2, 25.4, rows=4, per=18, d=.4, k=1.0, frame="#d8dbe0")
    counter(b, -8.6, -5.8, 22.4, 23.0, .1, 1.0, body=blue, per=7)
    tube_light(b, -4, 23, 3.2, 1.6, fx=True)
    window(b, *H[0], 20.62, panes=3, bars=0, fcol="#d0d4d8")
    window(b, *H[2], 20.62, panes=3, bars=0, fcol="#d0d4d8")
    door(b, 7.0, 8.4, 2.4, 20.62, .1)
    door(b, 9.6, 11.0, 2.4, 20.62, .1)
    mass(b, -9.8, 19.6, 3.1, 1.6, 20.5, 3.95, "M_Plastic", blue)
    b.text("TUCK SHOP", -4.2, 19.57, 3.32, .5, "#ffffff")
    b.sign_quad(4.1, 20.3, 3.5, 3.6)
    b.text("WASH ROOM", 9.0, 20.47, 2.8, .32, blue)
    b.solid(-9.6, 20.5, -5.0, 20.75, 3.9)
    b.solid(-3.7, 20.5, 2.4, 20.75, 3.9)
    b.solid(-9.6, 25.4, 12, 27, 3.9)
    b.solid(1.2, 20.75, 2.4, 25.4, 3.9)
    b.solid(5.8, 20.5, 12, 25.4, 3.9)
    b.solid(-8.6, 22.4, -5.8, 23.0, 1.1)
    # service bay
    for i in range(4):
        tyre(b, 2.0, 19.9, .02 + .19 * i, r=.34)
        tyre(b, 6.2, 19.8, .02 + .19 * i, r=.34)
    drum(b, 2.9, 22.0, .1, col="#c0392b")
    b.cyl((3.6, 23.4, .75), (5.2, 23.4, .75), .35, ST, "#c0392b", 9, caps="td")
    # pylon
    mass(b, -14.6, 1.8, 0, -12.2, 2.4, 9.2, "M_Plastic", blue, skip="d")
    b.box(-14.9, 1.5, 0, -11.9, 2.7, .5, C, "#e0b321", skip="d")
    b.box(-14.62, 1.77, 7.2, -12.18, 1.8, 9.0, "M_Plastic", "#ffffff", skip="b")
    b.text("FUEL", -13.4, 1.75, 7.75, .85, blue)
    for i, (n, v) in enumerate((("PETROL", "268.50"), ("DIESEL", "276.20"), ("CNG", "210.00"))):
        zz = 5.9 - 1.5 * i
        b.box(-14.4, 1.76, zz - .15, -12.4, 1.8, zz + 1.0, "M_Dark", skip="b")
        b.text(n, -13.4, 1.74, zz + .58, .34, "#ffffff")
        b.text(v, -13.4, 1.74, zz, .5, "#ffd23a", mat="M_Emissive")
    b.solid(-14.9, 1.5, -11.9, 2.7, 9.2)
    # edges and extras
    walls(b, -17, 14, 17, 28, 2.2, B, 1.0, None, .25, "lrb")
    kerb(b, -9, 9, .1, .25, .25)
    b.box(-9, .35, 0, 9, 1.9, .26, "M_Dirt", 1.0, skip="d")
    b.solid(-9, .1, 9, 1.9, .4)
    for x in (-7.4, -4.4, -1.4, 1.6, 4.6, 7.6):
        bush(b, x, 1.1, .24, .5)
    b.box(11.6, 11.6, 0, 12.4, 12.2, 1.5, "M_Plastic", RED, skip="d")
    b.text("AIR", 12.0, 11.57, 1.05, .3, "#ffffff")
    b.tube([(12.4, 11.9, 1.0), (12.8, 11.8, .5), (12.7, 11.6, .06), (13.3, 11.2, .06)], .025, "M_Rubber", .05, 4)
    b.solid(11.6, 11.6, 12.4, 12.2, 1.5)
    b.lathe([(1.0, .05), (1.0, 2.2), (.8, 2.5), (.1, 2.7)], ST, "#e8ecee", 12, 14.8, 23.5)
    b.solid(13.8, 22.5, 15.8, 24.5, 2.6)
    for i in range(3):
        b.cyl((13.4 + .8 * i, 17.4, .05), (13.4 + .8 * i, 17.4, .09), .3, ST, .4, 8)
    tank(b, 9, 24, 3.6, .65, 1.2)
    lamp_post(b, 15.4, 3.6, 0, 8, 1.6, 0)
    lamp_post(b, -15.6, 16.5, 0, 8, 1.6, 90)
    tree(b, 14.3, 7.4, 0, 5.4, 1.9)
    streaks(b, -9.4, 11.8, 3.88, 20.5, "M_PlasterWhite", 1.0, 7, .7)
    return b


def pump(b, x, y, blue):
    """Double-sided dispenser with hoses, seen from the -X and +X drive lanes."""
    mass(b, x - .28, y - .5, .2, x + .28, y + .5, 1.75, "M_Plastic", "#f0ead8", skip="d")
    b.box(x - .3, y - .52, 1.4, x + .3, y + .52, 1.85, "M_Plastic", blue, skip="d")
    b.box(x - .3, y - .52, .2, x + .3, y + .52, .5, "M_Plastic", blue, skip="td")
    for s in (-1, 1):
        q = [(x + s * .31, y - s * .3, 1.0), (x + s * .31, y + s * .3, 1.0), (x + s * .31, y + s * .3, 1.32), (x + s * .31, y - s * .3, 1.32)]
        b.face(q, "M_Dark")
        q = [(x + s * .315, y - s * .2, 1.14), (x + s * .315, y + s * .2, 1.14), (x + s * .315, y + s * .2, 1.24), (x + s * .315, y - s * .2, 1.24)]
        b.face(q, "M_Emissive", "#ffd23a")
        for t in (-.42, .42):
            b.tube([(x + s * .28, y + t, 1.5), (x + s * .5, y + t, 1.1), (x + s * .46, y + t, .4), (x + s * .34, y + t, .7), (x + s * .31, y + t, 1.0)], .022, "M_Rubber", .05)
            b.box(x + s * .33 - .04, y + t - .05, .95, x + s * .33 + .04, y + t + .05, 1.2, "M_Plastic", ("#d02a22", "#1f8a5a")[t > 0])


LANDMARKS = {
    "LANDMARK_AlSafe": (al_safe, (22, 18)),
    "LANDMARK_WhiteRose": (white_rose, (26, 24)),
    "LANDMARK_BusTerminal": (bus_terminal, (34, 28)),
    "LANDMARK_FuelStation": (fuel_station, (34, 28)),
}
