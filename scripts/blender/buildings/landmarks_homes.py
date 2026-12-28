"""Home landmarks: Mallah House and the family house."""
from meshlib import Builder
from furnish import chair, charpoy, drum, table, bulb
from houses import block, door, stair
from parts import (corrugated, dish, interior, laundry, mast, patch, pipe, railing, rebar, shelves, steel_door, streaks,
                   tank, window)
from sites import bush, mass, pad, post, slab, tree, walls

P, T, C, B, WD, W_ = "M_Plaster", "M_PaintTint", "M_Concrete", "M_Brick", "M_Wood", "M_PlasterWhite"
CREAM = "#efe2c4"


def mallah_house():
    """Street photo 09: earthen wall, yellow tin door, black and gold gate standing open under a framed board."""
    b = Builder(302)
    mud = "#dcbc92"
    pad(b, -8, 0, 8, 14, "M_Dirt")
    walls(b, -8, 0, 8, 14, 2.9, P, mud, (-.4, 4.0), .35, cap=None)
    for i in range(16):   # uneven worn wall top
        x = -7.9 + i * .46
        b.box(x, .02, 2.9, x + .46, .33, 2.96 + .16 * b.rng.random(), P, mud, skip="d")
    steel_door(b, -5.4, -3.2, .1, 2.6, -.03, "M_Metal", "#ffc030", "#d89a20", ribs=6)
    for x0, x1, z0, z1 in ((-5.6, -5.4, 0, 2.8), (-3.2, -3.0, 0, 2.8), (-5.6, -3.0, 2.6, 2.95)):
        b.box(x0, -.1, z0, x1, .05, z1, C, 1.0, skip="b")
    b.solid(-5.4, -.05, -3.2, .3, 2.6)
    for x in (-.55, 4.15):   # framed gateway with printed side panels
        mass(b, x - .3, -.12, 0, x + .3, .5, 3.6, B, 1.0, skip="d")
        b.box(x - .27, -.16, .3, x + .27, -.12, 3.4, "M_Plastic", ("#b3262d", "#1e7f5a")[x > 0], skip="b")
        for k in range(4):
            b.box(x - .16, -.18, .6 + .7 * k, x + .16, -.16, .95 + .7 * k, "M_Plastic", ("#e6c050", "#f0e8d8")[k % 2], skip="b")
        b.solid(x - .3, -.12, x + .3, .5, 3.6)
    mass(b, -.95, -.2, 3.6, 4.55, .1, 4.85, "M_MetalRust", 1.0)
    b.sign_quad(1.8, -.23, 4.225, 4.6)
    b.text("MALLAH HOUSE", -4.3, -.13, 3.3, .42, "#f4ead4", .03)
    mass(b, -5.9, -.1, 3.15, -2.7, 0, 3.85, "M_Plastic", "#2f7f4a")
    for hx, s in ((-.2, 1), (3.8, -1)):   # open leaves
        with b.at(hx, .5, 0, rz=80 if s > 0 else 100):
            for o in (1, -1):
                q = [(0, 0, .1), (1.95, 0, .1), (1.95, 0, 2.7), (0, 0, 3.0)]
                b.face(q[::o], "M_Metal", "#262b30")
            for y in (-.03, .03):
                for z in (.2, .75, 1.6, 2.55):
                    for o in (1, -1):
                        b.face([(0, y, z), (1.95, y, z), (1.95, y, z + .09), (0, y, z + .09)][::o], "M_Metal", "#e0b040")
                for k in range(8):
                    x = .12 + .24 * k
                    for o in (1, -1):
                        b.face([(x - .025, y, .1), (x + .025, y, .1), (x + .025, y, 2.9 - .035 * k), (x - .025, y, 2.9 - .035 * k)][::o], "M_Metal", "#3a4046")
    b.solid(-.3, .5, 0, 2.4, 2.8)
    b.solid(3.6, .5, 3.9, 2.4, 2.8)
    # house
    H = [(-6.4, -4.8, 1.0, 2.5), (-3.4, -2.2, 0, 2.5), (-.6, 1.0, 1.0, 2.5), (2.4, 3.6, 0, 2.5), (5.0, 6.6, 1.0, 2.5)]
    block(b, -7.6, 9.0, 7.6, 13.7, 4.1, P, CREAM, holes=H, front=T)
    for i in (0, 2, 4):
        window(b, *H[i][:4], 9.16, panes=3, bars=6, curtain="#1e6f6a" if i else "#b3262d")
    for i in (1, 3):
        door(b, H[i][0], H[i][1], 2.5, 9.16, .3)
    b.solid(-7.6, 9.0, 7.6, 13.7, 4.1)
    slab(b, -7.6, 7.6, 6.9, 9.0, 3.1, .18, C)
    for i in range(6):
        post(b, -7.3 + i * 2.92, 7.1, 0, 3.1, .26, P, "#8fc8d0")
        b.solid(-7.45 + i * 2.92, 6.95, -7.15 + i * 2.92, 7.25, 3.1)
    b.box(-7.6, 6.9, 0, 7.6, 9.0, .06, C, 1.0, skip="db")
    charpoy(b, -4.8, 4.6, .05, 8, "ajrak")
    charpoy(b, -4.9, 6.0, .05, -4, "#1e6f6a")
    charpoy(b, 5.6, 8.0, .06, 0, "#d9a521")
    table(b, -2.9, 5.0, .05, .7, .7, .5, WD, "#f0c890")
    for i, c in enumerate(("#f0ead8", "#e0b01c", "#f0ead8")):
        chair(b, -1.8 + i * .75, 5.6, .05, (30, 0, -30)[i], c)
    tree(b, 4.9, 4.0, 0, 6.2, 2.0)
    laundry(b, -3.6, 1.2, 8.2, 2.8, n=5)
    drum(b, -7.2, 1.0, .05)
    drum(b, -7.2, 1.7, .05, col="#e08a2c")
    b.lathe([(.5, .05), (.5, .6), (.38, .62), (.36, .3)], P, "#b98a5a", 8, 6.8, 1.4)
    tank(b, 5.4, 11.8, 3.75)
    dish(b, -5.6, 11, 3.75, .8)
    mast(b, 0, 12.5, 3.75, 3)
    mass(b, -2.0, 10.4, 3.75, 1.6, 13.4, 6.5, P, CREAM, skip="d")
    window(b, -1.2, .6, 4.6, 5.8, 10.37, bars=5)
    rebar(b, -1.8, 10.6, 6.5)
    rebar(b, 1.4, 10.6, 6.5)
    patch(b, -6.8, 1.1, 1.2, 1.3, 0, B)
    patch(b, 6.2, 1.6, 1.8, 1.1, 0, B)
    streaks(b, -7.4, -6, 2.85, 0, P, mud, 3, 1.0)
    streaks(b, 4.8, 7.6, 2.85, 0, P, mud, 4, 1.0)
    bulb(b, 1.8, 7.6, 2.8)
    return b


def family_house():
    """The safehouse: open gate, swept courtyard, veranda, open kitchen, stair to the roof. Lot 16 x 16."""
    b = Builder(304)
    pad(b, -8, 0, 8, 16, "M_Dirt")
    pad(b, -4.4, 5.2, 8, 9.2, "M_Paving", z=.07)
    walls(b, -8, 0, 8, 16, 2.4, B, 1.0, (-1.8, 1.8), .25)
    b.box(-8, -.02, 0, -2.6, 0, 1.1, P, "#8fc8d0", skip="bdlr")
    b.box(2.6, -.02, 0, 8, 0, 1.1, P, "#8fc8d0", skip="bdlr")
    for x in (-2.2, 2.2):
        mass(b, x - .4, -.1, 0, x + .4, .5, 3.2, P, CREAM, skip="d")
        b.box(x - .5, -.2, 3.2, x + .5, .6, 3.34, C)
        b.solid(x - .4, -.1, x + .4, .5, 3.2)
    b.wall(-1.8, 1.8, 2.5, 3.6, .0, P, CREAM, [(-1.75, 1.75, 2.5, 3.35, "arch")], .4, back=True)
    mass(b, -2.7, -.15, 3.6, 2.7, .55, 3.75, C)
    for hx, a, tint in ((-1.75, 98, 1.0), (1.75, 82, 1.0)):   # both leaves folded back
        with b.at(hx, .45, 0, rz=a):
            q = [(0, 0, .1), (1.7, 0, .1), (1.7, 0, 2.4), (0, 0, 2.4)]
            for o in (1, -1):
                b.face(q[::o], "M_Metal", "#5fae9a")
            for y in (-.03, .03):
                for z in (.15, 1.1, 2.3):
                    for o in (1, -1):
                        b.face([(0, y, z), (1.7, y, z), (1.7, y, z + .1), (0, y, z + .1)][::o], "M_Metal", "#e6ddc9")
                for k in range(5):
                    for o in (1, -1):
                        b.face([(.15 + .33 * k, y, .1), (.21 + .33 * k, y, .1), (.21 + .33 * k, y, 2.4), (.15 + .33 * k, y, 2.4)][::o], "M_Metal", "#4a8f7e")
    b.solid(-2.1, .45, -1.7, 2.2, 2.4)
    b.solid(1.7, .45, 2.1, 2.2, 2.4)
    # rooms at the back; the middle room is open to walk into
    H = [(-7.0, -5.6, 1.0, 2.4), (-4.2, -3.1, .07, 2.5), (-.9, .9, .07, 2.6), (3.0, 4.1, .07, 2.5), (5.4, 6.9, 1.0, 2.4)]
    b.wall(-7.75, 7.75, 0, 4.0, 11.2, P, "#cfe0dc", H, .22, low=True)
    with b.both():
        b.face([(-7.75, 15.75, 3.6), (-7.75, 11.2, 3.6), (7.75, 11.2, 3.6), (7.75, 15.75, 3.6)][::1], "M_Roof")
        b.face([(-7.75, 15.75, 2.4), (-7.75, 11.2, 2.4), (-7.75, 11.2, 4.0), (-7.75, 15.75, 4.0)], B)
        b.face([(7.75, 11.2, 2.4), (7.75, 15.75, 2.4), (7.75, 15.75, 4.0), (7.75, 11.2, 4.0)], B)
        b.face([(7.75, 15.75, 2.4), (-7.75, 15.75, 2.4), (-7.75, 15.75, 4.0), (7.75, 15.75, 4.0)], B)
    for i in (0, 4):
        window(b, *H[i][:4], 11.38, panes=3, bars=6, sill=(C, 1.0), curtain="#d4537d" if i else "#244f93")
    for i in (1, 3):
        door(b, H[i][0], H[i][1], 2.5, 11.38, .07, "#90c8d8")
    interior(b, -2.6, 2.6, .07, 3.2, 11.42, 15.5, P, .8, .45, "#cfe0dc", "#c8a080")
    for s in (-1, 1):
        b.face([(s * .9, 11.43, .07), (s * 2.6, 11.43, .07), (s * 2.6, 11.43, 3.2), (s * .9, 11.43, 3.2)][::-s], P, .5)
    charpoy(b, -1.7, 14.2, .07, 90, "#5b2f73")
    b.box(1.5, 14.9, .07, 2.5, 15.45, 1.9, "M_Metal", "#5f9fc0", skip="db")
    b.box(-.6, 14.95, .07, 1.0, 15.45, .75, "M_Metal", "#c04f5a", skip="db")
    b.box(-.4, 15.0, .75, .4, 15.4, 1.3, "M_Plastic", .03, skip="db")
    shelves(b, -2.4, .4, 1.9, 2.5, 15.35, rows=1, per=9, d=.2, k=.9)
    b.face([(-1.0, 12.3, .085), (1.4, 12.3, .085), (1.4, 14.0, .085), (-1.0, 14.0, .085)], "M_Ajrak")
    bulb(b, 0, 13.2, 2.8)
    for x0, x1 in ((-8, -.9), (.9, 8)):
        b.solid(x0, 11.2, x1, 11.45, 4.0)
    b.solid(-8, 11.45, -2.6, 16, 4.0)
    b.solid(2.6, 11.45, 8, 16, 4.0)
    b.solid(-2.6, 13.5, -1.1, 15.2, .6)
    b.solid(-.7, 14.8, 2.6, 15.6, 1.9)
    # veranda
    slab(b, -4.6, 7.75, 9.0, 11.3, 3.0, .18, C)
    for x in (-4.4, -1.4, 1.4, 4.4, 7.5):
        post(b, x, 9.2, 0, 3.0, .26, P, "#8fc8d0")
        b.solid(x - .15, 9.05, x + .15, 9.35, 3)
    b.box(-4.6, 9.0, 0, 7.75, 11.2, .07, C, 1.0, skip="db")
    # stair, kitchen corner
    stair(b, -7.7, -6.5, 6.0, 10.9, .05, 3.6, n=12)
    b.solid(-7.75, 6.0, -6.5, 11.2, 3.6)
    railing(b, -6.5, 7.7, 3.6, .7, 11.25, "M_MetalRust", 1.0, .9)
    for x in (4.9, 7.6):
        post(b, x, 1.0, 0, 2.5, .12, WD, "#f0c890")
        b.solid(x - .08, .9, x + .08, 1.1, 2.5)
    corrugated(b, 4.6, 7.9, .4, 2.45, 4.2, 2.75)
    for x in (4.9, 7.6):
        post(b, x, 3.9, 0, 2.7, .12, WD, "#f0c890")
    b.box(5.2, .4, 0, 7.6, 1.2, .55, P, "#b98a5a", skip="d")
    for x in (5.8, 6.8):
        b.lathe([(.22, .55), (.24, .8), (.16, .82), (.14, .56)], P, "#6a4a30", 8, x, .8)
        b.lathe([(.05, .84), (.2, .95), (.2, 1.02), (.02, 1.03)], "M_Metal", .6, 7, x, .8)
    b.solid(5.2, .3, 7.6, 1.2, .8)
    for i in range(3):
        b.lathe([(.14, .05), (.3, .32), (.13, .62), (.17, .7)], "M_Plastic", "#b0623a", 8, 7.3, 4.9 + .62 * i)
    b.solid(7.0, 4.6, 7.7, 6.5, .7)
    # hand pump on a wet slab
    b.box(-6.9, 2.6, 0, -5.3, 4.2, .12, C, .75, skip="d")
    pipe(b, (-6.1, 3.4, .1), (-6.1, 3.4, 1.1), .07, "M_Metal", "#5f9fc0", 6)
    b.tube([(-6.1, 3.4, .85), (-6.1, 3.0, .8), (-6.1, 2.95, .65)], .035, "M_Metal", "#5f9fc0", 4)
    b.tube([(-6.1, 3.35, 1.1), (-6.1, 3.7, 1.25), (-6.1, 4.2, .85)], .025, "M_Metal", "#5f9fc0", 4)
    b.solid(-6.3, 3.2, -5.9, 3.6, 1.2)
    drum(b, -7.3, 4.8, .05)
    drum(b, -7.3, 1.2, .05, col="#e08a2c")
    tree(b, 4.8, 6.9, 0, 5.6, 2.1)
    b.lathe([(.9, .05), (.9, .35), (.7, .36)], B, 1.0, 10, 4.8, 6.9, smooth=False)
    charpoy(b, 1.9, 7.4, .07, 5, "ajrak")
    charpoy(b, -2.6, 7.2, .07, 92, "#a3242c")
    b.solid(1.0, 6.9, 2.9, 7.9, .5)
    b.solid(-3.1, 6.2, -2.1, 8.2, .5)
    chair(b, -.4, 6.4, .07, 150, "#c94f4f")
    table(b, -.2, 7.6, .07, .6, .6, .5, WD, "#f0c890")
    laundry(b, -6.2, -.4, 4.6, 2.5, n=6)
    for x in (-6.2, -.4):
        post(b, x, 4.65, 0, 2.5, .08, WD)
    for x in (-4, -3, 2.6, 3.4):
        b.lathe([(.2, .0), (.26, .4)], "M_BrickRed", 1.0, 7, x, .75)
        bush(b, x, .75, .38, .34)
    tank(b, 5.8, 13.6, 3.6)
    dish(b, -4.6, 13.4, 3.6, .7)
    charpoy(b, .6, 13.4, 3.62, 20, "#3f7d3a")
    mast(b, -2.6, 15, 3.6, 2.6)
    patch(b, 5.4, 1.6, 1.4, .8, 0, P, .9)
    bulb(b, 0, .3, 3.0)
    bulb(b, 3.0, 9.6, 2.7)
    return b


LANDMARKS = {
    "LANDMARK_MallahHouse": (mallah_house, (16, 14)),
    "LANDMARK_FamilyHouse": (family_house, (16, 16)),
}
