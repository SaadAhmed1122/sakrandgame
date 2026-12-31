"""Home landmarks: Mallah House, the family home (family_home.py) and the houses of its lane (lane_north.py, lane_south.py)."""
from family_home import family_house
from lane_north import CORNER, NORTH, lane_corner, lane_north
from lane_south import SOUTH, lane_south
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


LANDMARKS = {
    "LANDMARK_MallahHouse": (mallah_house, (16, 14)),
    "LANDMARK_FamilyHouse": (family_house, (8, 17)),
    "LANDMARK_LaneNorth": (lane_north, (NORTH, 8), (14000, 2600)),
    "LANDMARK_LaneCorner": (lane_corner, (CORNER, 9)),
    "LANDMARK_LaneSouth": (lane_south, (SOUTH, 7.1), (14000, 2600)),
}
