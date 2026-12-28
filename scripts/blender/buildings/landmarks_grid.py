"""132 kV grid station."""
import math

from meshlib import Builder, shade
from furnish import drum, lamp_post
from houses import block, door
from landmarks_works import gate
from parts import cable, tank, window
from sites import kerb, lattice, mass, pad, slab, tree, walls

P, C, B, WD, ST = "M_Plaster", "M_Concrete", "M_Brick", "M_Wood", "M_Metal"


def grid_station():
    """132 kV yard: gantries, transformers, breakers, terminal towers, control room, mesh fence. Lot 40 x 34."""
    b = Builder(334)
    steel = "#c8ccd0"
    pad(b, -20, 0, 20, 34, "M_Dirt")
    pad(b, -18.5, 9, 18.5, 33, "M_Concrete", "#c8c0b4", .07)
    fence(b)
    gate(b, 6, 4.0, "GRID STATION 132 KV", "#1f4f8a", .55)
    # gantries across the yard with strung bus bars
    for y in (13, 21, 29.5):
        for x in (-16, -5.3, 5.3, 16):
            lattice(b, x, y, 9, .9, .5, 6, ST, steel, .05, .07)
            b.solid(x - .5, y - .5, x + .5, y + .5, 9)
        for x0, x1 in ((-16, -5.3), (-5.3, 5.3), (5.3, 16)):
            for dz in (0, .6):
                b.bar((x0, y, 8.7 + dz), (x1, y, 8.7 + dz), .1, ST, steel, .1)
            for k in range(8):
                a, c = x0 + (x1 - x0) * k / 8, x0 + (x1 - x0) * (k + 1) / 8
                b.bar((a, y, 8.7 + .6 * (k % 2)), (c, y, 8.7 + .6 * ((k + 1) % 2)), .05, ST, steel)
        with b.lod1():
            for o in (1, -1):
                b.face([(-16, y, 8.6), (16, y, 8.6), (16, y, 9.3), (-16, y, 9.3)][::o], ST, .7)
    for x in (-12.4, -10.6, -8.8, -1.8, 0, 1.8, 8.8, 10.6, 12.4):
        for y0, y1 in ((13, 21), (21, 29.5)):
            insulator(b, x, y0 + .1, 8.6, 1)
            insulator(b, x, y1 - .1, 8.6, 1)
            cable(b, (x, y0 + .1, 7.5), (x, y1 - .1, 7.5), .5, ST, .02, 6, .3)
    for x in (-10.6, 0, 10.6):
        transformer(b, x, 17)
        for k in (-1.8, 0, 1.8):
            breaker(b, x + k, 25.2)
            b.tube([(x + k, 25.2, 3.7), (x + k, 25.2, 7.0)], .015, ST, .3)
        b.solid(x - 2.3, 24.7, x + 2.3, 25.7, 3.6)
    # terminal towers
    for x in (-13.5, 13.5):
        lattice(b, x, 31, 21, 2.6, .8, 10, ST, steel, .08)
        for z, w in ((14, 3.0), (17, 2.6), (20, 2.2)):
            for s in (-1, 1):
                b.tube([(x, 31, z + .5), (x + s * w, 31, z)], .06, ST, steel)
                b.tube([(x, 31, z - .3), (x + s * w, 31, z)], .05, ST, steel)
                insulator(b, x + s * w, 31, z, 1.2)
                cable(b, (x + s * w, 31, z - 1.3), (x + s * 1.8, 29.6, 8.7), .4, ST, .02, 5, .3)
        b.solid(x - 1.4, 29.7, x + 1.4, 32.3, 20)
    # control room
    H = [(8.2, 9.4, .15, 2.5), (10.2, 12.4, 1.0, 2.4), (13.2, 15.4, 1.0, 2.4), (16.2, 17.6, 1.0, 2.4)]
    block(b, 7.4, 3.4, 18.4, 8.4, 4.0, P, "#e8e0c8", holes=H)
    door(b, 8.2, 9.4, 2.5, 3.55, .15, "#90a8d8")
    for h in H[1:]:
        window(b, *h, 3.55, panes=2, bars=5)
    slab(b, 7.2, 18.6, 2.4, 3.4, 2.9, .12, C)
    b.box(7.38, 3.37, 0, 18.42, 3.4, .8, P, "#2a5f8f", skip="b")
    b.text("CONTROL ROOM", 13, 3.37, 3.35, .45, "#1f4f8a")
    b.solid(7.4, 3.4, 18.4, 8.4, 4)
    tank(b, 16, 6.4, 3.7)
    # cable drums, oil barrels, warning plates, trees
    for i in range(3):
        x = -16.5 + 2.4 * i
        for s in (-1, 1):
            b.cyl((x + s * .5 - .05, 5, .95), (x + s * .5 + .05, 5, .95), .9, WD, 1.0, 12, caps="td")
        b.cyl((x - .5, 5, .95), (x + .5, 5, .95), .55, "M_Rubber", .08, 10, caps="")
        b.solid(x - .6, 4.1, x + .6, 5.9, 1.9)
    for i in range(4):
        drum(b, -9.4 + .7 * i, 5.4, .05, ST, ("#2c5fa8", "#a8322c")[i % 2])
    for x in (-6.6, 6.4, 16):
        q = [(x - .35, -.09, 1.2), (x + .35, -.09, 1.2), (x + .35, -.09, 1.9), (x - .35, -.09, 1.9)]
        b.face(q, "M_Plastic", "#e8c020")
        b.face([(x + .02, -.1, 1.28), (x + .12, -.1, 1.55), (x + .03, -.1, 1.55), (x + .08, -.1, 1.82), (x - .12, -.1, 1.5), (x - .01, -.1, 1.5)], "M_Plastic", .02)
    tree(b, -17.4, 7.6, 0, 5, 1.6)
    for x, r in ((-18.6, 90), (18.6, -90)):
        lamp_post(b, x, 12, 0, 8, 1.8, r)
    lamp_post(b, -4.6, 3.0, 0, 7, 1.4, 180)
    return b


def fence(b):
    """Low wall, posts and woven wire drawn as crossing strands."""
    walls(b, -20, 0, 20, 34, .8, B, 1.0, (-3, 3), .22)
    runs = [((-19.9, .1), (-3.8, .1)), ((3.8, .1), (19.9, .1)), ((-19.9, .1), (-19.9, 33.9)), ((19.9, .1), (19.9, 33.9)), ((-19.9, 33.9), (19.9, 33.9))]
    for (x0, y0), (x1, y1) in runs:
        L = math.hypot(x1 - x0, y1 - y0)
        n = max(2, round(L / 2.8))
        p = lambda t, z: (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z)
        for i in range(n + 1):
            b.bar(p(i / n, .8), p(i / n, 2.7), .08, C, 1.0, .08)
        for z in (1.2, 1.9, 2.6):
            b.tube([p(0, z), p(1, z)], .014, ST, .7)
        for i in range(n):
            b.tube([p(i / n, .9), p((i + 1) / n, 2.6)], .01, ST, .7)
            b.tube([p(i / n, 2.6), p((i + 1) / n, .9)], .01, ST, .7)


def insulator(b, x, y, z, l):
    """Hanging disc string."""
    prof = []
    for i in range(3):
        q = z - l * (i + .3) / 3
        prof += [(.03, q), (.13, q - .1), (.03, q - .12)]
    b.lathe(prof[::-1], "M_Plastic", "#6a3a28", 5, x, y)


def transformer(b, x, y):
    """Power transformer with radiator fins, conservator, bushings and an oil bund."""
    grey = "#a8b0b4"
    mass(b, x - 1.7, y - 1.0, .5, x + 1.7, y + 1.0, 3.0, ST, grey, skip="d")
    b.box(x - 1.8, y - 1.1, 3.0, x + 1.8, y + 1.1, 3.12, ST, shade(grey, .8))
    b.box(x - 1.9, y - 1.2, .07, x + 1.9, y + 1.2, .5, C, 1.0, skip="d")
    for s in (-1, 1):
        for i in range(8):
            yy = y - .85 + .24 * i
            b.box(min(x + s * 1.7, x + s * 2.3), yy - .03, .8, max(x + s * 1.7, x + s * 2.3), yy + .03, 2.8, ST, shade(grey, .9))
    b.cyl((x - 1.2, y + .7, 3.9), (x + 1.2, y + .7, 3.9), .38, ST, grey, 10, caps="td")
    for dx in (-.8, .8):
        b.bar((x + dx, y + .7, 3.1), (x + dx, y + .7, 3.6), .1, ST, .7)
    for k in (-1.1, 0, 1.1):
        b.lathe([(.12, 3.1), (.2, 3.3), (.1, 3.35), (.18, 3.6), (.09, 3.65), (.16, 3.9), (.07, 3.95), (.05, 4.5)], "M_Plastic", "#6a3a28", 7, x + k, y - .5)
        b.tube([(x + k, y - .5, 4.5), (x + k * 1.6, y - 1.6, 6.4), (x + k * 1.65, y - 3.9, 7.4)], .015, ST, .3)
    b.face([(x - .3, y - 1.01, 1.6), (x + .3, y - 1.01, 1.6), (x + .3, y - 1.01, 2.1), (x - .3, y - 1.01, 2.1)], "M_Plastic", "#e8c020")
    kerb(b, x - 2.8, x + 2.8, y - 2.0, .2, .3, ("#c8c0b0",))
    kerb(b, x - 2.8, x + 2.8, y + 1.8, .2, .3, ("#c8c0b0",))
    b.solid(x - 2.4, y - 1.2, x + 2.4, y + 1.2, 4)


def breaker(b, x, y):
    """Live-tank breaker pole on a steel frame."""
    b.bar((x, y, .07), (x, y, 1.6), .22, ST, "#c8ccd0", .22)
    b.box(x - .25, y - .2, 1.2, x + .25, y + .2, 1.7, ST, "#a8b0b4")
    b.lathe([(.1, 1.7), (.18, 1.9), (.09, 1.95), (.18, 2.2), (.09, 2.25), (.18, 2.5), (.09, 2.55), (.18, 2.8), (.1, 2.85), (.14, 3.5), (.03, 3.7)], "M_Plastic", "#7a4632", 7, x, y)


LANDMARKS = {"LANDMARK_GridStation": (grid_station, (40, 34))}
