"""The houses opposite the family home, from Station Road (left, seen from the lane) to the market end. See lane_north.py."""
from furnish import bulb, table
from lane_parts import (C, D, M, P, PL, RAW, TAN, WD, WHITE, diamond, disc, down_pipe, gate, house, leaf, quad, roller, set_window,
                        small_window, steps, tube, worn)
from meshlib import Builder, shade
from parts import balusters, cable, corrugated, interior, shelves
from sites import mass, slab

SOUTH = 63.0


def corner_house(b):
    """Three pale floors with a lit shop at the corner, a grey door and two dark stair doors."""
    pale = "#d5dcda"
    house(b, 9.0, 7, 9.0, "#b8b1a4", [(.5, 4.2, .3, 2.9), (6.0, 7.0, .15, 2.4), (7.5, 8.7, .15, 2.8), (1.6, 3.0, 4.6, 6.2), (5.4, 6.9, 4.6, 6.2), (1.6, 3.0, 7.2, 8.3), (5.4, 6.9, 7.2, 8.3)])
    for a, c, z0, z1 in ((0, .5, 0, 3.7), (4.2, 6.0, 0, 3.7), (7.0, 7.5, 0, 3.7), (8.7, 9.0, 0, 3.7), (.5, 4.2, 2.9, 3.7), (6.0, 7.0, 2.4, 3.7), (7.5, 8.7, 2.8, 3.7)):
        quad(b, a, c, z0, z1, -.012, P, pale, far=True)
    interior(b, .5, 4.2, .3, 2.9, .2, 3.4, front=1.0, back=.75, tint="#dcecf0")
    shelves(b, .8, 3.9, .5, 2.4, 3.2)
    tube(b, 2.3, 2.7, .8)
    mass(b, .5, -.75, 0, 3.0, -.1, .95, P, "#c9cfcc", skip="d")
    b.solid(.5, -.75, 3.0, 0, .95)
    leaf(b, 6.0, 7.0, .15, 2.4, "#6f787c")
    leaf(b, 7.5, 8.7, .15, 2.8, "#3f4346")
    small_window(b, 5.0, 2.6, .55, .5, "#6d6258")
    for x0, x1 in ((1.6, 3.0), (5.4, 6.9)):
        set_window(b, x0, x1, 4.6, 6.2)
        set_window(b, x0, x1, 7.2, 8.3)
    slab(b, 0, 9.0, -.6, 0, 3.7, .14, C, "#cfd2cc")
    worn(b, 9.0, 8.6, "#b8b1a4", [], damp=0)
    with b.at(9.0):   # the grey neighbour with one wide door
        house(b, 3.0, 7, 5.6, "#8f8b84", [(.6, 2.3, .15, 2.6)])
        gate(b, .6, 2.3, .15, 2.6, "#3a3c40", ribs=5)
        slab(b, 0, 3.0, -.9, 0, 3.0, .14, C, "#8f8b84")
        worn(b, 3.0, 3.0, "#8f8b84", [(.3, 1.2, .3, .9)])


def pattern_house(b):
    """Grey upper wall cast in stripes and diamonds on open beams; doors below, and the lit office with orange doors."""
    grey, orange, lemon = "#8d8880", "#d98436", "#e6c266"
    w = 11.0
    H = [(.5, 1.5, .15, 2.4), (3.1, 4.4, .2, 2.45), (5.2, 7.2, .4, 2.55), (8.2, 10.4, .45, 2.65)]
    house(b, w, 7, 3.3, "#a29c92", H)
    quad(b, 7.3, 8.2, 0, 3.3, -.012, P, lemon, far=True)
    quad(b, 10.4, w, 0, 3.3, -.012, P, lemon, far=True)
    quad(b, 8.2, 10.4, 2.65, 3.3, -.012, P, lemon, far=True)
    gate(b, .5, 1.5, .15, 2.4, "#4a4644", ribs=4)
    gate(b, 3.1, 4.4, .2, 2.45, "#4d4038", ribs=5)
    interior(b, 5.2, 7.2, .4, 2.55, .2, 3.0, front=1.0, back=.8, tint="#e8f0f0")
    table(b, 6.3, 1.6, .4, .8, .6, .7, WD, "#c0503a")
    for a, c in ((5.2, 5.95), (6.95, 7.2)):   # door leaves with glass above a wooden panel
        quad(b, a, c, .4, 1.2, .14, PL, orange, far=True)
        quad(b, a, c, 1.2, 2.55, .14, "M_Glass", 1.0, far=True)
        for x in (a + .03, c - .03):
            b.bar((x, .12, .4), (x, .12, 2.55), .06, M, "#b9b4aa")
    quad(b, 8.2, 10.4, .45, 2.65, .14, PL, orange, far=True)
    quad(b, 8.85, 9.75, 1.15, 2.4, .125, "M_Glass", 1.0, far=True)
    for x in (8.24, 8.8, 9.8, 10.36):
        b.bar((x, .11, .45), (x, .11, 2.65), .07, PL, "#a85c22")
    for z in (.5, 1.1, 2.44):
        b.bar((8.2, .115, z), (10.4, .115, z), .06, PL, "#a85c22")
    mass(b, 8.0, -.24, 2.65, 10.6, 0, 2.95, PL, "#d8cba8", skip="b")
    steps(b, 8.0, 10.6, .45, 2, .35)
    steps(b, 5.2, 7.2, .4, 2, .3)
    corrugated(b, 7.9, w, -1.15, 3.0, 0, 3.25, col="#ecd9a0")
    bulb(b, 10.3, -.4, 2.8)
    mass(b, 0, -.9, 3.45, w, 7, 6.4, P, grey)
    for i in range(8):   # open concrete beams carry the upper floor
        x = .4 + i * 1.0
        mass(b, x, -.9, 3.2, x + .22, 0, 3.45, C, "#c9c2b4", skip="b")
    with b.at(0, -.9):
        for i in range(15):
            x = .45 + i * .72
            for z, r in ((4.25, .24), (5.55, .3)):
                diamond(b, x, z, r * .75, r * 1.2, -.012, P, "#bab4aa", far=i % 2 == 0)
                diamond(b, x, z, r * .45, r * .75, -.016, P, shade(grey, .8))
            quad(b, x + .32, x + .39, 3.7, 6.25, -.01, P, "#aaa49a")
        for z in (3.65, 4.8, 6.25):
            quad(b, .1, w - .1, z, z + .06, -.014, P, "#aaa49a")
    worn(b, 7.2, 3.2, "#a29c92", [(2.3, 1.7, .9, 1.3), (4.8, 1.2, .5, 1.6)])
    cable(b, (0, -.95, 3.4), (w, -.98, 3.6), .35)


def long_wall(b):
    """Long tan wall with little square vents and fallen plaster; a blue-grey door at its right end."""
    w = 11.0
    house(b, w, 7, 5.0, TAN, [(9.9, 10.8, .35, 2.65)], RAW)
    leaf(b, 9.9, 10.8, .35, 2.65, "#7f8a94")
    steps(b, 9.85, 10.85, .35, 1, .4)
    for x in (.9, 3.2, 5.2, 7.6):
        quad(b, x - .22, x + .22, 3.4, 3.8, -.012, D, 1.0, far=True)
        for k in range(3):
            b.bar((x - .14 + k * .14, -.03, 3.4), (x - .14 + k * .14, -.03, 3.8), .03, C, .9)
    worn(b, w, 4.9, TAN, [(1.4, 1.7, .9, 1.4), (3.6, 1.9, 2.0, .7), (5.0, 1.3, 1.1, .9), (7.9, 2.0, 2.4, .6), (6.6, 1.2, .8, .8), (8.8, 1.3, .7, .5)], "M_Brick", 1.1, mat=RAW)
    for i in range(22):   # worn coping
        mass(b, i * .5, -.03, 5.0, i * .5 + .46, .2, 5.04 + .07 * b.rng.random(), P, TAN, skip="d")
    cable(b, (0, -.06, 3.2), (w, -.06, 4.3), .5)
    cable(b, (0, -.06, 3.0), (w, -.06, 3.7), .3)


def academy(b):
    """Pale wall with a painted board (blank here), a brown door, and a long balcony on steel brackets."""
    w, pale = 8.0, "#d9cbb4"
    house(b, w, 7, 4.2, pale, [(.45, 1.45, .1, 2.35)])
    leaf(b, .45, 1.45, .1, 2.35, "#5a4438")
    quad(b, 2.7, 7.3, 1.35, 2.7, -.014, PL, "#6b8f7a", far=True)
    quad(b, 2.76, 4.4, 1.41, 2.64, -.02, PL, "#9dbccb", far=True)
    quad(b, 4.4, 7.24, 1.41, 2.64, -.02, PL, "#e8e2d0", far=True)
    for x in (2.2, 5.6):
        disc(b, x, 3.4, .13, -.014, D, 1.0)
    for x in (.15, 1.75, 7.6):
        down_pipe(b, x, 4.1, "#cfc4b2")
    slab(b, 0, w, -1.1, 0, 4.2, .14, C, "#a08c78")
    for i in range(6):
        x = .3 + i * 1.45
        b.face([(x, 0, 3.7), (x, -1.0, 4.18), (x, 0, 4.18)], M, "#5a3a30")
        b.face([(x, 0, 4.18), (x, -1.0, 4.18), (x, 0, 3.7)], M, "#5a3a30")
    balusters(b, 0, 1.6, 4.34, .8, -1.08, C, "#cbbfae", .25)
    mass(b, 1.6, -1.08, 4.34, 4.3, -.95, 5.1, P, "#b3a390", skip="d")
    balusters(b, 4.3, w, 4.34, .8, -1.08, C, "#e2dccf", .22)
    b.wall(0, w, 4.2, 6.9, 1.2, P, pale, [(1.2, 2.1, 4.35, 6.3), (4.8, 6.4, 5.1, 6.3)])
    mass(b, 0, 1.2, 4.2, w, 7, 6.9, P, pale, skip="fd")
    with b.at(0, 1.2):
        leaf(b, 1.2, 2.1, 4.35, 6.3, "#6a4a3a")
        set_window(b, 4.8, 6.4, 5.1, 6.3)
    slab(b, 4.0, w, -.2, 1.4, 6.9, .1, C, "#cbbfae")
    worn(b, w, 4.1, pale, [(7.2, 3.3, 1.2, 1.1), (2.1, 1.9, .5, .8)])


def yellow_post(b):
    """Tan side wall with old whitewash, a pinkish door and the yellow post beside the pink shutters."""
    w, col = 6.0, "#c4a274"
    house(b, w, 7, 4.8, col, [(3.4, 4.4, .1, 2.2), (.5, 1.3, .1, 2.0)], RAW)
    leaf(b, 3.4, 4.4, .1, 2.2, "#a88474", badge="#b89888")
    leaf(b, .5, 1.3, .1, 2.0, "#6b5540", mat=WD)
    worn(b, w, 4.7, col, [(2.2, 1.5, 1.5, .8), (2.7, 2.3, .9, .5), (4.9, 1.2, .6, 1.0)], C, 1.0, mat=RAW)
    quad(b, 1.6, 2.9, 1.2, 1.8, -.012, P, "#d8c060")
    mass(b, 5.75, -.12, 0, 5.95, 0, 3.6, P, "#e8c81e", skip="bd")


def pink_shutters(b):
    """A low open shop and two tall salmon shutters under a crumbling cornice."""
    w, pink = 7.0, "#dc967c"
    house(b, 1.9, 7, 3.0, "#cfc4b0", [(.25, 1.65, .1, 2.0)])
    interior(b, .25, 1.65, .1, 2.0, .2, 2.6, front=.45)
    mass(b, .1, -.3, 2.0, 1.85, 0, 2.3, PL, shade(pink, .8), skip="b")
    with b.at(1.9):
        house(b, w - 1.9, 7, 3.9, WHITE, [(.2, 2.35, .1, 2.8), (2.5, 4.9, .1, 2.8)])
        for a, c in ((.2, 2.35), (2.5, 4.9)):
            roller(b, a, c, .1, 2.8, pink)
        mass(b, 0, -.2, 3.3, w - 1.9, 0, 3.45, P, WHITE, skip="b")
        for i in range(10):
            mass(b, i * .51, -.12, 3.9, i * .51 + .47, .2, 3.95 + .13 * b.rng.random(), "M_Brick", "#e8e0d2", skip="d")
        worn(b, w - 1.9, 3.8, WHITE, [(1.2, 3.65, 1.4, .25), (3.7, 3.6, 1.0, .2)], "M_Brick", 0)


def blue_gate(b):
    """The house with the light blue gate and little door, and the tea shop under the red tin roof at the corner."""
    blue = "#6fb0bd"
    house(b, 5.0, 7, 5.4, WHITE, [(.25, 1.1, .3, 2.5), (1.45, 3.55, .1, 2.6)])
    leaf(b, .25, 1.1, .3, 2.5, blue, badge="#2f3336")
    gate(b, 1.45, 3.55, .1, 2.45, blue, "#8f9a9a", ribs=6, badge="#2f3336")
    quad(b, 1.45, 3.55, 2.45, 2.6, .15, D, 1.0)
    for x in (1.97, 3.03):   # pointed arches on the leaves
        for s in (-1, 1):
            b.face([(x + s * .42, .1, 1.75), (x + s * .36, .1, 1.75), (x, .1, 2.3), (x, .1, 2.38)][::s], M, "#6f7c7e")
    slab(b, 0, 3.9, -.45, 0, 2.7, .13, C, WHITE)
    mass(b, 0, -.5, 3.4, 3.6, 0, 5.1, P, "#d9d3c6", skip="b")
    steps(b, .2, 1.15, .3, 1, .45)
    mass(b, 3.75, -1.1, 0, 5.3, -.25, .85, "M_Brick", "#e2d6c4", skip="d")   # whitewashed brick bench
    b.solid(3.75, -1.1, 5.3, -.25, .85)
    worn(b, 5.0, 3.3, WHITE, [(4.4, 1.6, .5, .4)])
    with b.at(5.0):
        house(b, 3.0, 7, 4.0, WHITE, [(.2, 2.5, .15, 2.85)])
        interior(b, .2, 2.5, .15, 2.85, .2, 4.0, front=.8, back=.5, tint="#e8e0d8", floor="#8d8478")
        quad(b, .2, 2.5, .3, 1.1, 3.95, P, "#a8322f")
        table(b, 1.5, 2.2, .15, .9, .7, .7, WD, "#8a5a3a")
        roller(b, .2, 2.5, .15, 2.85, "#d8b070", up=.62, y=.14)
        tube(b, 1.35, 2.5, 1.5)
    corrugated(b, 3.7, 8.0, -1.15, 3.35, 0, 3.75, mat=PL, col="#b8463a", rust="#7a3428")
    for x in (3.9, 7.8):
        b.bar((x, -1.1, 3.3), (x, -1.1, 3.38), .05, M, .3)
        b.tube([(x, -1.05, 3.33), (x, 0, 2.95)], .02, M, .3)


def lane_south():
    b = Builder(513)
    x = -SOUTH / 2
    for fn, w in ((corner_house, 12), (pattern_house, 11), (long_wall, 11), (academy, 8), (yellow_post, 6), (pink_shutters, 7), (blue_gate, 8)):
        with b.at(x):
            fn(b)
        x += w
    return b
