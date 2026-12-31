"""The home's side of the lane. Sizes are estimated.

LaneNorth: six houses west of the home, from the market end. LaneCorner: the lattice house east of the home and the
empty plot at Station Road. Left out on purpose: people, name plates, party slogans and phone numbers on the walls.
"""
from furnish import bulb, heap
from houses import stair
from lane_parts import (C, D, M, OLD, P, PL, RAW, WHITE, down_pipe, diamond, disc, gate, house, leaf, quad, roller, scroll_door,
                        set_window, small_window, steps, tube, vent, worn)
from meshlib import Builder, shade
from parts import balusters, cable, corrugated, interior, railing, tank
from sites import leaf_card, mass, pad, slab

NORTH, CORNER = 42.5, 14.0


def shutter_house(b):
    """Brown shop shutter, a narrow barred door on steps, and the lower white house with the black scroll door."""
    d = 7
    house(b, 5.2, d, 4.9, WHITE, [(.5, 3.3, .15, 2.95), (4.05, 4.95, .55, 2.75)])
    roller(b, .5, 3.3, .15, 2.95, "#96594a", hood="#a08674")
    vent(b, 1.9, 3.75, 1.0, .2)
    leaf(b, 4.05, 4.95, .55, 2.75, "#4c4642")
    for i in range(6):
        b.bar((4.13 + i * .15, .1, .6), (4.13 + i * .15, .1, 2.7), .02, M, "#2c2a29")
    steps(b, 3.95, 5.05, .55, 2)
    slab(b, -0.0, 5.2, -.95, 0, 4.0, .16, C, "#d8d2c4")
    worn(b, 5.2, 4.0, WHITE, [(3.7, .5, .5, .5), (4.3, 3.4, .5, .3)])
    with b.at(5.2):
        house(b, 1.8, d, 3.7, "#efe9cf", [(.4, 1.35, .3, 2.4)])
        scroll_door(b, .4, 1.35, .3, 2.4)
        vent(b, .9, 3.0, .5, .2)
        slab(b, 0, 1.8, -.7, 0, 3.4, .12, C, "#efe9cf")
        tube(b, .9, 3.28, -.12)
        steps(b, .3, 1.45, .3, 1, .5)
        worn(b, 1.8, 3.4, "#efe9cf", [(.2, .9, .3, .7)])


def old_wall(b):
    """Bare old wall with two round vents, a grey door, and a set-back upper floor over a dark entrance."""
    house(b, 3.7, 7, 3.9, OLD, mat=RAW)
    for x in (1.2, 2.5):
        disc(b, x, 3.0, .24, -.015, C, 1.05)
        for a in ((-.1, 0), (.1, 0), (0, .1), (0, -.1)):
            disc(b, x + a[0], 3.0 + a[1], .065, -.022, D, 1.0, 5)
    worn(b, 3.7, 3.9, OLD, [(.5, 1.6, .5, .9), (3.0, 2.1, .7, 1.4), (2.0, .7, 1.4, .5), (1.6, 3.6, 1.6, .3)], P, 1.0, mat=RAW)
    with b.at(3.7):
        house(b, 5.3, 7, 3.3, "#9c8b78", [(.15, 1.0, .1, 2.45), (1.5, 2.4, .1, 2.2), (3.4, 4.7, .15, 2.4)])
        leaf(b, .15, 1.0, .1, 2.45, "#6a6765")
        leaf(b, 1.5, 2.4, .1, 2.2, "#7a5c48", mat="M_Wood")
        interior(b, 3.4, 4.7, .15, 2.4, .2, 2.6)
        bulb(b, 4.05, .8, 2.1, fx=False)
        for x in (0, 1.05):
            mass(b, x, -.05, 0, x + .12, 0, 2.7, P, WHITE, skip="b")
        slab(b, 2.9, 5.3, -1.1, 0, 2.75, .14, C, "#a99a86")
        worn(b, 5.3, 3.3, "#9c8b78", [(2.7, 1.2, .6, 1.2)])
        for a, c in ((0, 2.6), (2.6, 5.3)):   # upper floor behind a small terrace
            b.wall(a, c, 2.95, 6.1, 2.0, P, "#a08f7c", [(a + .8, a + 1.6, 3.9, 5.3)])
            with b.at(0, 2.0):
                set_window(b, a + .8, a + 1.6, 3.9, 5.3)
        mass(b, 0, 2.0, 2.95, 5.3, 7, 6.1, P, "#a08f7c", skip="fd")
        railing(b, 0, 5.3, 3.3, .55, .1)


def red_house(b):
    """Three floors in dark red with white ledges, a brown gate with brass pieces and a barred window."""
    red, trim = "#8e2f27", "#d9b7a4"
    w = 6.5
    house(b, w, 7, 9.2, red, [(.5, 1.4, .25, 2.5), (1.9, 3.1, 1.0, 2.4), (3.6, 5.8, .2, 2.6), (4.2, 5.3, 4.3, 5.7), (4.2, 5.3, 7.0, 8.3)])
    leaf(b, .5, 1.4, .25, 2.5, "#3a2320")
    set_window(b, 1.9, 3.1, 1.0, 2.4)
    gate(b, 3.6, 5.8, .2, 2.6, "#38211d", "#2c1a17", ribs=5)
    for x in (3.78, 5.62):
        for z in (.55, .9, 2.0):
            diamond(b, x, z, .11, .14, .1, M, "#e0c890")
    for x in (4.2, 5.2):
        b.box(x - .2, .08, 2.35, x + .2, .11, 2.42, M, "#e0c890", skip="b")
    for z in (4.3, 7.0):
        set_window(b, 4.2, 5.3, z, z + 1.35)
    mass(b, 0, -.7, 2.95, w, 0, 3.15, C, trim, skip="b")
    mass(b, 3.5, -.9, 3.15, w, 0, 3.5, P, trim, skip="b")
    for i in range(7):
        diamond(b, 3.75 + i * .42, 3.33, .13, .12, -.915, P, "#b98a78")
    for z in (3.15, 6.0):   # balconies on the left
        mass(b, .1, -.7, z, 3.4, -.55, z + .8, P, trim, skip="d")
        b.box(.1, -.55, z, .25, 0, z + .8, P, trim, skip="fbd")
        b.box(3.25, -.55, z, 3.4, 0, z + .8, P, trim, skip="fbd")
        slab(b, 0, 3.5, -.75, 0, z - .1, .1, C, trim)
        quad(b, .6, 1.5, z + .1, z + 2.1, -.012, M, "#2e2422", far=True)
        small_window(b, 2.4, z + 1.5, .9, 1.0, "#d9c9b8")
    mass(b, 3.4, -.35, 3.5, 3.75, 0, 9.0, P, "#a8574a", skip="bd")
    down_pipe(b, .12, 6.0, "#d8d4cc")
    steps(b, 3.5, 5.9, .2, 2, .4)
    b.box(6.0, -.02, 1.2, 6.4, 0, 2.2, PL, "#6d8fa8", skip="b")   # notice board, left blank


def brown_parapet(b):
    """Long house: white ground floor with gates and doors, a heavy brown upper wall leaning over it."""
    w, br = 10.0, "#8a6a52"
    H = [(.25, 1.1, .3, 2.5), (1.6, 3.8, .1, 2.6), (4.9, 5.7, 1.0, 2.3), (6.0, 6.75, .15, 2.25), (7.15, 7.8, .15, 2.25), (8.0, 8.5, 1.2, 2.2), (8.75, 9.8, .15, 2.4)]
    house(b, w, 7.5, 3.3, WHITE, H)
    interior(b, .25, 1.1, .3, 2.5, .2, 3.4)
    with b.at(0, .25):
        stair(b, .27, 1.08, .1, 2.8, .3, 2.4)
    with b.at(.22, -.05, 0, rz=-105):   # the stair door stands open
        for o in (1, -1):
            b.face([(0, 0, .3), (.82, 0, .3), (.82, 0, 2.45), (0, 0, 2.45)][::o], M, "#3c2622")
    gate(b, 1.6, 3.8, .1, 2.45, "#6b625c", ribs=8)
    b.box(1.6, .1, 2.45, 3.8, .16, 2.6, "M_Emissive", "#cfd8dc", skip="b")
    quad(b, 4.9, 5.7, 1.0, 2.3, .15, M, "#8b7f74", far=True)
    leaf(b, 6.0, 6.75, .15, 2.25, "#7b6b60")
    leaf(b, 7.15, 7.8, .15, 2.25, "#8a7a66")
    set_window(b, 8.0, 8.5, 1.2, 2.2, bars=3)
    gate(b, 8.75, 9.8, .15, 2.25, "#5a4a34", ribs=5)
    b.box(8.75, .1, 2.25, 9.8, .16, 2.4, "M_Emissive", "#ffe9b0", skip="b")
    mass(b, 0, -.9, 3.2, w, 7.5, 5.9, P, br)
    mass(b, 5.0, -.9, 5.9, 8.2, -.7, 6.3, P, br, skip="d")
    balusters(b, 0, 5.0, 5.9, .4, -.88, C, "#c8b8a4", .3)
    balusters(b, 8.2, w, 5.9, .5, -.88, C, "#e6dfd0", .22)
    corrugated(b, 0, 4.2, -1.15, 3.1, -.88, 3.2)
    mass(b, 6.6, -.93, 5.2, 7.0, -.9, 5.5, "M_Glass", "#ffffff", skip="b")
    down_pipe(b, 4.45, 3.2, "#5c5854")
    down_pipe(b, 6.95, 3.2)
    bulb(b, 1.3, -.25, 3.0)
    worn(b, w, 3.2, WHITE, [(4.3, 1.5, .4, .7), (5.3, .5, 1.2, .4), (7.9, .6, .8, .5)])
    cable(b, (0, -.95, 4.3), (w, -.95, 4.1), .2)


def green_house(b):
    """White ground floor with two pierced vents; above it green plaster with white diamonds and a wide window."""
    w, green = 5.0, "#5f8377"
    house(b, w, 8, 3.3, WHITE, [(3.95, 4.75, .1, 2.5)])
    leaf(b, 3.95, 4.75, .1, 2.5, "#4a3a3c")
    for x in (1.0, 2.7):
        vent(b, x, 2.8, .75, .5, cell=.11)
    mass(b, 0, -.4, 3.2, w, 8, 3.35, C, WHITE)
    b.wall(0, w, 3.35, 6.6, -.35, P, green, [(1.75, 4.6, 4.2, 5.7)])
    mass(b, 0, -.35, 3.35, w, 8, 6.6, P, green, skip="fd")
    with b.at(0, -.35):
        set_window(b, 1.75, 4.6, 4.2, 5.7, "#a8322f", bars=11)
        for x, z in [(.35 + .62 * i, 3.75) for i in range(8)] + [(.35 + .62 * i, 6.15) for i in range(8)] + [(.35 + .62 * i, z) for i in range(2) for z in (4.55, 5.35)]:
            diamond(b, x, z, .24, .3, -.012, P, "#e9e6dc", far=z < 4)
        for i in range(1, 8):
            quad(b, .02 + .62 * i, .06 + .62 * i, 3.4, 4.15 if i > 2 else 6.55, -.01, P, "#e9e6dc")
    b.box(.4, -.4, 6.6, 3.0, 2.4, 7.5, P, "#dcd6c8", skip="d")
    railing(b, 3.0, w, 6.6, .8, -.2)
    worn(b, 3.9, 3.2, WHITE, [(1.4, 1.9, 1.6, .12), (.5, .8, .4, .35)])


def yellow_house(b):
    """Tall yellow house: plain left part with little red windows, deep doorways on both floors at the right."""
    w, y = 5.0, "#e2c98a"
    H = [(2.9, 4.6, .15, 2.4), (2.9, 4.6, 3.9, 5.8)]
    house(b, w, 8, 8.0, y, H)
    for z0, z1 in ((.15, 2.4), (3.9, 5.8)):
        gate(b, 2.9, 4.6, z0, z1, "#5b3b30", ribs=5, y=.2)
    small_window(b, 1.6, 4.6, .6, .85)
    small_window(b, 1.0, 6.8, .6, .7)
    mass(b, 2.6, -.8, 3.2, w, 0, 3.4, P, y, skip="b")
    mass(b, 2.6, -.8, 6.3, w, 0, 6.5, P, y, skip="b")
    for x in (2.6, 4.8):
        mass(b, x, -.5, 0, x + .2, 0, 6.3, P, shade(y, 1.0), skip="bd")
    railing(b, 2.8, 4.8, 3.4, .7, -.7)
    for i in range(6):   # pierced top edge
        quad(b, .3 + i * .8, .5 + i * .8, 7.55, 7.7, -.01, D, 1.0)
    down_pipe(b, 2.45, 7.4, "#d9c48a")
    worn(b, 2.5, 7.4, y, [(1.9, 3.5, .5, .8), (1.0, 1.0, .5, .5)])
    tank(b, 3.6, 4.5, 7.65)


def lattice_house(b):
    """Narrow house with a pierced white screen over two floors and black arches and diamonds below it."""
    w, dark = 4.0, "#3a3d42"
    house(b, w, 8, 8.6, "#e6e4de", [(.4, 1.5, .1, 2.5)])
    leaf(b, .4, 1.5, .1, 2.5, "#5a2c22")
    for x in (2.1, 3.1):
        for z in (.9, 1.75):
            diamond(b, x, z, .4, .42, -.012, P, dark, far=True)
            diamond(b, x, z, .24, .26, -.016, P, "#e6e4de")
    for i in range(4):
        disc(b, .55 + i * .97, 2.95, .36, -.012, P, dark)
        quad(b, .15 + i * .97, .95 + i * .97, 2.55, 2.9, -.016, P, "#e6e4de")
    mass(b, 0, -.8, 3.4, w, 0, 8.6, P, "#eceae4", skip="b")
    with b.at(0, -.8):
        for r in range(8):
            for c in range(7):
                x, z = .5 + c * .5, 4.55 + r * .47
                diamond(b, x, z, .17, .17, -.012, D, 1.0, far=(r + c) % 2 == 0)
                diamond(b, x, z, .06, .06, -.016, P, "#eceae4")
        for i in range(14):
            for z in (3.6, 8.4):
                diamond(b, .2 + i * .277, z, .09, .1, -.012, D, 1.0)
        for i in range(17):
            for x in (.14, w - .14):
                diamond(b, x, 3.85 + i * .27, .07, .09, -.012, D, 1.0)
        quad(b, .7, 3.3, 3.85, 4.2, -.012, P, dark, far=True)   # where the name of the house is


def empty_plot(b):
    """White side building, a heap of rubble and rubbish, a thorn bush and the open corner to Station Road."""
    pad(b, 0, 0, 10, 8.8, "M_Dirt", .9, .03)
    mass(b, 0, 3.4, 0, 3.4, 8.8, 5.2, P, "#dfe6e6", skip="d")
    b.solid(0, 3.4, 3.4, 8.8, 5.2)
    mass(b, 3.4, 8.5, 0, 9.0, 8.8, 2.2, "M_Brick", 1.0, skip="d")
    b.solid(3.4, 8.5, 9.0, 8.8, 2.2)
    heap(b, 3.6, 2.6, 0, 2.3, "M_Dirt", "#b7aa98", .8, 12, .8)
    heap(b, 6.0, 4.4, 0, 1.7, "M_Dirt", "#a89a88", .5, 10)
    b.solid(2.4, 1.6, 4.8, 3.6, .55)
    cols = ("#d8dde0", "#3f6fb0", "#c23b34", "#e8e4d8", "#2f2f33", "#4f8f5a")
    g = b.rng
    for i in range(46):
        x, y, s = 1.0 + 7.6 * g.random(), .4 + 5.2 * g.random(), .05 + .09 * g.random()
        d = ((x - 3.6) / 2.3) ** 2 + ((y - 2.6) / 1.84) ** 2
        with b.at(x, y, .05 + max(0, .72 * (1 - d)), rz=360 * g.random(), rx=20 * g.random()):
            b.face([(-s, -s, .03), (s, -s * .7, .03), (s * .8, s, .03), (-s, s * .6, .03)], PL, cols[i % 6])
    for x, y, r in ((5.4, 5.6, 1.5), (6.4, 6.2, 1.2), (4.5, 6.4, 1.1)):
        for a in (0, 50, 100, 150):
            leaf_card(b, x, y, .1, r * 1.7, r * 1.7, a, cell=(0, 0))


def lane_north():
    b = Builder(511)
    x = -NORTH / 2
    for fn, w in ((shutter_house, 7), (old_wall, 9), (red_house, 6.5), (brown_parapet, 10), (green_house, 5), (yellow_house, 5)):
        with b.at(x):
            fn(b)
        x += w
    return b


def lane_corner():
    b = Builder(512)
    with b.at(-CORNER / 2):
        lattice_house(b)
    with b.at(-CORNER / 2 + 4):
        empty_plot(b)
    return b
