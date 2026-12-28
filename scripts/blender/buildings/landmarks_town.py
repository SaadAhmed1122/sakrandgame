"""Civic landmarks: town gate, police station, cricket ground."""
import math

from meshlib import Builder, shade
from furnish import bench, chair, crate, lamp_post, sack, table, bulb, tyre
from houses import block, door
from parts import ac_unit, balusters, corrugated, pipe, posters, streaks, tank, window
from sites import bush, flagpole, kerb, lattice, mass, pad, post, slab, text_board, tree, walls

P, T, C, B, WD, W_ = "M_Plaster", "M_PaintTint", "M_Concrete", "M_Brick", "M_Wood", "M_PlasterWhite"
CREAM = "#efe2c4"


def town_gate():
    """Triple-arched civic gate over the road, with cornice, corner kiosks and lettering. Lot 14 x 8."""
    b = Builder(301)
    pad(b, -7, 0, 7, 8, "M_Paving")
    y0, y1 = 1.2, 3.0
    A = [(-2.7, 2.7, 0, 5.4, "point"), (-5.5, -3.9, 0, 3.4, "point"), (3.9, 5.5, 0, 3.4, "point")]
    b.wall(-6.4, 6.4, 0, 6.4, y0, P, CREAM, A, y1 - y0, back=True, rcol="#d8b88a", low=False)
    with b.lod1():
        for x0, x1, z0 in ((-6.4, -5.5, 0), (-3.9, -2.7, 0), (2.7, 3.9, 0), (5.5, 6.4, 0), (-6.4, 6.4, 4.9), (-5.5, -3.9, 3.0), (3.9, 5.5, 3.0)):
            b.box(x0, y0, z0, x1, y1, 6.4 if z0 else 4.9, P, CREAM, skip="t")
    mass(b, -6.4, y0, 0, -6.39, y1, 6.4, P, CREAM, skip="rfbtd")
    mass(b, 6.39, y0, 0, 6.4, y1, 6.4, P, CREAM, skip="lfbtd")
    for x in (-6.15, -3.3, 3.3, 6.15):
        for y in (y0 - .12, y1):
            b.box(x - .22, y, 0, x + .22, y + .12, 6.2, "M_BrickRed", 1.0, skip="d")
            b.box(x - .3, y - .04, 0, x + .3, y + .16, .7, C, 1.0, skip="d")
    for y, o in ((y0 - .06, -1), (y1 + .06, 1)):   # tiled bands round the arches
        for a, c, _, d, _k in A:
            for s, x in ((-1, a), (1, c)):
                b.box(x - (.16 if s < 0 else 0), min(y, y - .05 * o), .7, x + (0 if s < 0 else .16), max(y, y - .05 * o), d - (c - a) * .62, "M_TileBlueWhite", 1.0, skip="td")
    for z0, z1, d in ((6.4, 6.55, .15), (6.55, 6.8, .4), (6.8, 6.9, .5)):
        mass(b, -6.4 - d * .8, y0 - d, z0, 6.4 + d * .8, y1 + d, z1, P, "#fff4dc") if d > .3 else b.box(-6.5, y0 - d, z0, 6.5, y1 + d, z1, P, "#d8b88a")
    mass(b, -3.4, y0 + .2, 6.9, 3.4, y1 - .2, 8.1, P, CREAM, skip="d")
    b.box(-3.6, y0 + .05, 8.1, 3.6, y1 - .05, 8.25, P, "#fff4dc")
    b.text("TOWN COMMITTEE SAKRAND", 0, y0 + .17, 7.28, .62, "#1f4f8a", .05)
    for s in (-1, 1):
        x = s * 5.4
        ym = (y0 + y1) / 2
        for dx in (-.5, .5):
            for dy in (-.5, .5):
                b.box(x + dx - .07, ym + dy - .07, 6.9, x + dx + .07, ym + dy + .07, 8.2, P, "#fff4dc", skip="td")
        with b.both():
            b.box(x - .7, ym - .7, 8.2, x + .7, ym + .7, 8.32, P, "#fff4dc")
            b.lathe([(.62, 8.32), (.72, 8.6), (.5, 9.0), (.12, 9.3), (.03, 9.8)], "M_PaintTint", 1.0, 8, x, ym)
    balusters(b, -4.6, -3.5, 6.9, .7, y0, P, "#fff4dc", .36)
    balusters(b, 3.5, 4.6, 6.9, .7, y0, P, "#fff4dc", .36)
    streaks(b, -6.2, 6.2, 6.38, y0, P, CREAM, 9, .6)
    kerb(b, -7, -5.7, .3)
    kerb(b, 5.7, 7, .3)
    for s in (-1, 1):
        for k in range(3):
            b.box(s * 6.6 - .3, 4 + 1.2 * k, 0, s * 6.6 + .3, 4.8 + 1.2 * k, .5, "M_BrickRed", 1.0, skip="d")
            bush(b, s * 6.6, 4.4 + 1.2 * k, .5, .34)
        flagpole(b, s * 6.4, 3.75, 6.5, ("#2f7f4a", "#e6ddc9")[s > 0], -s)
        bulb(b, s * 1.0, 2.1, 4.4)
    for x0, x1 in ((-6.45, -5.5), (-3.9, -2.7), (2.7, 3.9), (5.5, 6.45)):
        b.solid(x0, y0 - .1, x1, y1 + .1, 6.4)
    for s in (-1, 1):
        b.solid(s * 6.6 - .35, 3.9, s * 6.6 + .35, 7.3, .6)
        b.solid(min(s * 5.5, s * 3.9), y0, max(s * 5.5, s * 3.9), y1, 3.0, True)
    return b


def police_station():
    """Compound with a painted front wall, guard post, arcaded station and vehicle shade. Lot 26 x 22."""
    b = Builder(303)
    blue, red = "#2a4f8f", "#a8322c"
    pad(b, -13, 0, 13, 22, "M_Paving")
    walls(b, -13, 0, 13, 22, 2.4, P, CREAM, (-3.2, 3.2), .3)
    for x0, x1 in ((-13, -3.2), (3.2, 13)):
        b.box(x0, -.02, 0, x1, 0, .8, P, blue, skip="bdlr")
        b.box(x0, -.02, .8, x1, 0, .95, P, red, skip="bdlr")
        n = int((x1 - x0) / .5)
        for i in range(n):   # spikes
            x = x0 + (x1 - x0) * (i + .5) / n
            b.bar((x, .15, 2.45), (x, .15, 2.95), .03, "M_Metal", .5, .03)
        b.bar((x0, .14, 2.8), (x1, .14, 2.8), .04, "M_Metal", .5, .03)
    for x in (-3.55, 3.55):
        mass(b, x - .4, -.15, 0, x + .4, .65, 4.2, P, blue, skip="d")
        b.box(x - .5, -.25, 4.2, x + .5, .75, 4.4, P, "#fff4dc")
        b.solid(x - .4, -.15, x + .4, .65, 4.2)
    text_board(b, "POLICE STATION SAKRAND", 0, .1, 4.4, 7.9, 1.0, .62, blue)
    # raised barrier arm and guard box
    post(b, -2.9, 2.0, 0, 1.1, .3, "M_Metal", "#e0b01c")
    for i in range(8):
        a, c = i / 8, (i + 1) / 8
        p = lambda t: (-2.9 + 1.6 * t, 2.0, 1.0 + 4.6 * t)
        b.cyl(p(a), p(c), .05, "M_Plastic", (red, "#f0ead8")[i % 2], 5, caps="")
    mass(b, 3.4, 1.4, 0, 5.2, 3.2, 2.7, P, "#dfe6ee", skip="d")
    b.box(3.2, 1.2, 2.7, 5.4, 3.4, 2.85, P, red)
    window(b, 3.7, 4.9, 1.1, 2.1, 1.38, bars=0)
    b.face([(3.39, 3.0, 1.1), (3.39, 1.6, 1.1), (3.39, 1.6, 2.1), (3.39, 3.0, 2.1)], "M_Glass")
    b.solid(3.4, 1.4, 5.2, 3.2, 2.8)
    for k in range(3):
        for i in range(4):
            sack(b, 5.75 + .02 * k, 1.2 + .55 * i + .25 * (k % 2), .05 + .2 * k, col="#a89a6c", rz=90)
    b.solid(5.4, .9, 6.1, 3.2, .8)
    # station
    A = [(-8.4 + 3.4 * i, -5.8 + 3.4 * i, .3, 3.1, "arch") for i in range(5)]
    b.wall(-9, 9, 0, 4.3, 11.0, P, CREAM, A, .35, back=True)
    mass(b, -9, 11.0, 0, -8.7, 13.4, 4.3, P, CREAM, skip="tdb")
    mass(b, 8.7, 11.0, 0, 9, 13.4, 4.3, P, CREAM, skip="tdb")
    b.box(-9, 11, .0, 9, 13.4, .3, C, 1.0, skip="db")
    b.box(-9.02, 10.97, 0, 9.02, 11.0, .3, C, .9, skip="b")
    H = [(-7.8, -6.2, 1.2, 2.6), (-4.6, -3.4, .3, 2.7), (-.8, .8, .3, 2.8), (2.6, 4.2, 1.2, 2.6), (6.0, 7.4, 1.4, 2.5)]
    block(b, -9, 13.4, 9, 21.4, 4.9, P, CREAM, holes=H, parapet=.5)
    for i in (0, 3):
        window(b, *H[i][:4], 13.56, panes=3, bars=7)
    window(b, *H[4][:4], 13.56, panes=1, bars=9, gcol="#101010")
    for i in (1, 2):
        door(b, H[i][0], H[i][1], H[i][3], 13.56, .3, "#90a8d8")
    slab(b, -9.3, 9.3, 10.6, 13.5, 4.3, .2, P, "#fff4dc")
    b.box(-9.32, 10.58, 4.3, 9.32, 10.6, 4.5, P, blue, skip="b")
    mass(b, -3.6, 11.2, 4.5, 3.6, 11.5, 5.7, P, blue)
    b.text("POLICE", 0, 11.18, 4.72, .95, "#ffffff", .06)
    for i in range(3):
        b.box(-1.6 - .3 * (2 - i), 10.0 + .3 * i, 0, 1.6 + .3 * (2 - i), 11.0, .1 * (i + 1), C, 1.0, skip="db")
    for i in range(6):
        b.box(-9 + i * 3.4 - .02 if i else -9, 10.95, .3, -8.4 + i * 3.4 if i < 5 else 9, 10.99, 1.2, P, blue, skip="bd")
    b.solid(-9, 13.4, 9, 21.4, 4.9)
    for x0, x1 in ((-9, -8.4), (-5.8, -5.0), (-2.4, -1.6), (1.0, 1.8), (4.4, 5.2), (7.8, 9)):
        b.solid(x0, 11, x1, 11.35, 4.3)
    b.solid(-9, 11, -8.7, 13.4, 4.3)
    b.solid(8.7, 11, 9, 13.4, 4.3)
    bench(b, -6.8, 13.0, .3)
    bench(b, 4.0, 13.0, .3)
    table(b, 1.7, 12.6, .3, 1.2, .6, .75, WD, "#f0c890")
    chair(b, 1.7, 13.1, .3, 0, "#3b5f8a")
    # vehicle shade
    for x in (-12.2, -8.0):
        for y in (4.0, 9.0):
            pipe(b, (x, y, 0), (x, y, 2.9 if y < 5 else 3.2), .06, "M_Metal", "#7fa8d0", 5)
            b.solid(x - .1, y - .1, x + .1, y + .1, 3)
    with b.at(0, 0, 0):
        corrugated(b, -12.5, -7.7, 3.7, 2.9, 9.3, 3.2)
    for i in range(3):
        tyre(b, -12.2, 10.2, .05 + .19 * i)
    flagpole(b, 7.6, 6.4, 8)
    for x in (9.5, 11.5):
        for y in (4.2, 6.2, 8.2):
            bush(b, x, y, 0, .6)
    kerb(b, 8.6, 12.4, 3.2, cols=("#2a4f8f", "#f0ead8"))
    tree(b, 10.1, 9.4, 0, 6.5, 1.95)
    b.box(5.9, 10.2, .9, 8.3, 10.28, 2.3, WD, 1.0)   # notice board
    posters(b, [(6.1 + .55 * i, 1.2 + .1 * (i % 2), .4, .55, ("#f0ead8", "#d9c24a", "#dfe6ee", "#f0ead8")[i]) for i in range(4)], 10.19)
    for x in (6.0, 8.2):
        post(b, x, 10.3, 0, 2.3, .08, WD)
    ac_unit(b, -2.6, 13.4, 3.1)
    tank(b, -6, 18, 4.4)
    tank(b, -4.4, 18, 4.4, col="#e8e5da")
    lattice_mast(b, 7, 19, 4.4)
    streaks(b, -8.6, 8.6, 4.28, 11.0, P, CREAM, 8, .7)
    bulb(b, -2.0, 12.2, 4.0)
    bulb(b, 5.0, 12.2, 4.0)
    lamp_post(b, -5, 6.5, 0, 6)
    return b


def lattice_mast(b, x, y, z, h=9):
    """Radio mast with guys."""
    lattice(b, x, y, h, .5, .35, 8, "M_Metal", "#e06a50", .03, z)
    pipe(b, (x, y, z + h), (x, y, z + h + 2), .02, n=3)
    for a in (.5, 2.6, 4.7):
        b.tube([(x + 1.6 * math.cos(a), y + 1.6 * math.sin(a), z), (x, y, z + h * .8)], .01, "M_Metal")


def cricket_ground():
    """Colony ground: worn outfield, clay pitch, rope and flags, tin-roofed stand, scoreboard. Lot 76 x 76."""
    b = Builder(305)
    cx, cy, R = 0, 39, 33
    pad(b, -38, 0, 38, 76, "M_Dirt", z=.03)
    n = 40
    with b.both():
        for r0, r1, c0, c1, z in ((0, 14, "#c8b878", "#b8b468", .06), (14, R, "#b8b468", "#c8b070", .06)):
            for i in range(0, n, 1 if r0 else 2):
                st = 1 if r0 else 2
                a, e = math.tau * i / n, math.tau * (i + st) / n
                p = lambda q, t: (cx + math.cos(t) * q, cy + math.sin(t) * q, z)
                if r0:
                    b.face([p(r0, a), p(r1, a), p(r1, e), p(r0, e)], "M_Grass", [shade(c0, 1), shade(c1, 1), shade(c1, 1), shade(c0, 1)])
                else:
                    b.face([p(0, 0), p(r1, a), p(r1, e)], "M_Grass", [shade(c0, 1), shade(c1, 1), shade(c1, 1)])
        b.face([(-1.6, cy - 11, .075), (1.6, cy - 11, .075), (1.6, cy + 11, .075), (-1.6, cy + 11, .075)], "M_Dirt", "#fff0d8")
    for s in (-1, 1):
        y = cy + s * 10.06
        for j in (-1, 0, 1):
            b.cyl((j * .114, y, .07), (j * .114, y, .78), .02, WD, "#fff0c8", 5)
        for j in (-1, 1):
            b.box(j * .057 - .05, y - .012, .78, j * .057 + .05, y + .012, .8, WD, "#fff0c8")
        for yy, w in ((y, 1.32), (y - s * 1.22, 1.83)):
            b.face([(-w, yy - .03, .085), (w, yy - .03, .085), (w, yy + .03, .085), (-w, yy + .03, .085)], "M_Plastic", "#f4f0e4")
        for x in (-1.32, 1.32):
            a, c = sorted((y + s * .8, y - s * 1.22))
            b.face([(x - .025, a, .085), (x + .025, a, .085), (x + .025, c, .085), (x - .025, c, .085)], "M_Plastic", "#f4f0e4")
    ring = [(cx + math.cos(math.tau * i / 48) * (R - 1.5), cy + math.sin(math.tau * i / 48) * (R - 1.5), .11) for i in range(49)]
    b.tube(ring, .06, "M_Plastic", "#f4f0e4")
    for i in range(16):
        a = math.tau * (i + .5) / 16
        x, y = cx + math.cos(a) * (R - 1), cy + math.sin(a) * (R - 1)
        pipe(b, (x, y, 0), (x, y, 1.6), .02, "M_Plastic", "#f4f0e4", 3)
        q = [(x, y, 1.2), (x + .55, y + .05, 1.4), (x, y, 1.6)]
        for o in (1, -1):
            b.face(q[::o], "M_Fabric", ("#c8332f", "#e0b321", "#2c5fa8", "#2f7f4a")[i % 4])
    walls(b, -38, 0, 38, 76, 1.8, B, 1.0, (-4, 4), .25)
    for x in (-4.3, 4.3):
        mass(b, x - .35, -.05, 0, x + .35, .6, 3.0, B, 1.0, skip="d")
        b.solid(x - .35, -.05, x + .35, .6, 3)
    text_board(b, "COLONY CRICKET GROUND", 0, .1, 3.0, 9.4, .95, .6, "#1f6f4a")
    b.sign_quad(-9, -.16, 1.0, 3.2)
    # stand on the west side, facing the pitch
    with b.at(-31.2, cy, 0, rz=90):
        for i in range(5):
            mass(b, -10, 0 + .8 * i, 0, 10, .8 * (i + 1), .4 * (i + 1), C, 1.0, skip="db")
            b.box(-10, .8 * i - .01, .4 * i + .3, 10, .8 * i, .4 * (i + 1), C, ("#c8332f", "#e0b321", "#f0ead8", "#2f7f4a", "#2c5fa8")[i], skip="btdlr")
        mass(b, -10, 4, 0, 10, 4.2, 3.0, B, 1.0, skip="d")
        for x in (-9.8, -4.9, 0, 4.9, 9.8):
            pipe(b, (x, .2, 0), (x, .2, 4.6), .06, "M_Metal", "#7fa8d0", 5)
            pipe(b, (x, 4.1, 2.9), (x, 4.1, 4.2), .06, "M_Metal", "#7fa8d0", 5)
            b.tube([(x, .2, 4.4), (x, 4.1, 4.0)], .05, "M_Metal", "#7fa8d0")
            b.solid(x - .08, .1, x + .08, .3, 4.6)
        with b.both():
            b.face([(-10.4, -.6, 4.75), (10.4, -.6, 4.75), (10.4, 4.6, 4.2), (-10.4, 4.6, 4.2)], "M_MetalCorrugated")
            b.face([(10.4, -.6, 4.7), (-10.4, -.6, 4.7), (-10.4, 4.6, 4.15), (10.4, 4.6, 4.15)], "M_MetalCorrugated", .45)
        for i in range(8):
            chair(b, -8.4 + i * 2.3, 1.25 + .8 * (i % 3), .8 + .4 * (i % 3), 0, ("#e0b01c", "#c8332f", "#f0ead8")[i % 3])
        b.solid(-10, 0, 10, 4.2, 2.0)
    # scoreboard and sight screens
    with b.at(27.5, 62, 0, rz=-52):
        mass(b, -3.2, 0, 1.6, 3.2, .25, 5.0, WD, .25)
        for x in (-2.8, 2.8):
            post(b, x, .4, 0, 4.8, .2, "M_MetalRust")
        b.text("SAKRAND C.C.", 0, -.02, 4.2, .55, "#ffffff")
        for r, (l, v) in enumerate((("RUNS", "146"), ("WKTS", "4"), ("OVERS", "17"))):
            z = 3.4 - .72 * r
            b.text(l, -2.9, -.02, z, .42, "#e6ddc9", align="LEFT")
            b.box(.7, -.03, z - .1, 2.9, 0, z + .5, "M_Plastic", "#f4f0e4", skip="b")
            b.text(v, 1.8, -.05, z, .5, "#1b1b1b")
    b.solid(25.4, 59.5, 29.6, 64.5, 5)
    for s in (-1, 1):
        y = cy + s * 31.5
        for x in (-2.6, 0, 2.6):
            for o in (1, -1):
                b.face([(x - 1.2, y, .6), (x + 1.2, y, .6), (x + 1.2, y, 4.0), (x - 1.2, y, 4.0)][::o], "M_Plastic", "#e8e4d8" if o > 0 else "#d8d4c8")
        with b.lod1():
            for o in (1, -1):
                b.face([(-3.8, y, .6), (3.8, y, .6), (3.8, y, 4.0), (-3.8, y, 4.0)][::o], "M_Plastic", "#e8e4d8")
        for x in (-3.8, -1.3, 1.3, 3.8):
            pipe(b, (x, y + .04, 0), (x, y + .04, 4.0), .04, "M_Metal", 1.0, 4)
        b.solid(-3.9, y - .1, 3.9, y + .15, 4)
    # heavy roller, nets and tea corner by the gate
    b.cyl((9, 4, .55), (10.4, 4, .55), .5, C, 1.0, 12, caps="td")
    b.tube([(9, 4, .55), (9, 2.2, .9), (10.4, 2.2, .9), (10.4, 4, .55)], .03, "M_MetalRust")
    b.solid(8.9, 3.4, 10.5, 4.6, 1.1)
    with b.at(0, 0, 0):
        corrugated(b, -14, -9.6, 2.0, 2.5, 5.2, 2.8, pitch=.6)
    for x in (-13.8, -9.8):
        for y in (2.2, 5.0):
            post(b, x, y, 0, 2.6, .1, WD)
            b.solid(x - .06, y - .06, x + .06, y + .06, 2.6)
    table(b, -12.4, 4.2, .03, 1.8, .7, .8, WD, "#f0c890")
    bench(b, -11.8, 2.8, .03)
    b.solid(-13.3, 3.8, -11.5, 4.6, .8)
    for i in range(5):
        chair(b, -13 + i, 6.4, .03, 180, ("#e0b01c", "#f0ead8")[i % 2])
    crate(b, -10.4, 4.4, .03, "M_Plastic", "#c8332f")
    crate(b, -10.4, 4.4, .31, "M_Plastic", "#2f7f4a")
    for x, y, h in ((-33, 8, 6.5), (33, 9, 7), (33, 30, 6), (-34, 68, 6.5), (20, 72.5, 6), (-16, 73, 5.6), (34, 48, 6.6)):
        tree(b, x, y, 0, h, h * .38)
    for x, y, r in ((-26, 8, 0), (26, 8, 0), (-26, 71, 180), (26, 71, 180)):
        lamp_post(b, x, y, 0, 9, 1.6, r)
        b.solid(x - .12, y - .12, x + .12, y + .12, 9)
    return b


LANDMARKS = {
    "LANDMARK_TownCommitteeGate": (town_gate, (14, 8)),
    "LANDMARK_PoliceStation": (police_station, (26, 22)),
    "LANDMARK_CricketGround": (cricket_ground, (76, 76)),
}
