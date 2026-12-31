"""Shops filled with goods. The goods are photographs (scripts/blender/goods) on a few flat faces; which trade a shop shows is decided in the game,
by its signboard (src/data/shopGoods.ts). `M_Goods` covers one cell of the atlas: the upper two thirds are the back wall of a shop, 3.3 x 2.2 m,
the lower third is the display at the street, 3.3 x 1.1 m."""
from meshlib import shade
from furnish import tube_light

WIDE, CUT = 3.3, 1 / 3
SLOPE, RISE = .55, .95     # the display leans back by 30 degrees


def goods(b, pts, u0, u1, v0, v1, col=1.0):
    """Four corners from the lower left, counter-clockwise."""
    b.face(pts, "M_Goods", col, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def display(b, x0, x1, y, z, u0=0.0, h=RISE, back=.3):
    """Goods on a slope with closed wooden cheeks and a board on top."""
    d, u1 = SLOPE * h / RISE, u0 + (x1 - x0) / WIDE
    goods(b, [(x0, y, z), (x1, y, z), (x1, y + d, z + h), (x0, y + d, z + h)], u0, u1, 0, CUT)
    for x, s in ((x0, -1), (x1, 1)):
        q = [(x, y, z), (x, y + d + back, z), (x, y + d + back, z + h), (x, y + d, z + h)]
        b.face(q if s > 0 else q[::-1], "M_Wood", .7)
    if back: b.face([(x0, y + d, z + h), (x1, y + d, z + h), (x1, y + d + back, z + h), (x0, y + d + back, z + h)], "M_Wood", .8)


def stock(b, x0, x1, z0, z1, y=.44, depth=1.9, gap=.75, u0=0.0, left=False, floor="#9a8f80"):
    """A room with shelves on three sides, a display towards the street and an entrance beside it. gap 0: the display fills the whole front."""
    w, y1 = x1 - x0, y + depth
    u1, side, lo = u0 + w / WIDE, min(.5, (depth - .45) / WIDE), CUT
    goods(b, [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], u0, u1, lo, 1, .92)
    ya, k = y + .45, [.7, .95, .95, .7]                    # the shelves run round both corners, mirrored at the edge
    goods(b, [(x0, ya, z0), (x0, y1, z0), (x0, y1, z1), (x0, ya, z1)], u0 + side, u0, lo, 1, k[::-1])
    goods(b, [(x1, y1, z0), (x1, ya, z0), (x1, ya, z1), (x1, y1, z1)], u1, u1 - side, lo, 1, k)
    for x, s in ((x0, 1), (x1, -1)):                       # bare wall next to the shutter
        q = [(x, y, z0), (x, ya, z0), (x, ya, z1), (x, y, z1)]
        b.face(q if s > 0 else q[::-1], "M_Plaster", .6)
    f, c = shade(floor, .9), shade(floor, .45)
    b.face([(x0, y, z0), (x1, y, z0), (x1, y1, z0), (x0, y1, z0)], "M_Concrete", [f, f, c, c])
    b.face([(x0, y1, z1), (x1, y1, z1), (x1, y, z1), (x0, y, z1)], "M_Plaster", .45)
    tube_light(b, (x0 + x1) / 2, y + depth * .55, z1 - .08, min(1.2, w * .6))
    a, e = (x0 + gap, x1) if left else (x0, x1 - gap)
    display(b, a, e, y + .06, z0, u0 + (a - x0) / WIDE)
    front(b, x0, x1, z0, z1, y, u0)


def front(b, x0, x1, z0, z1, y, u0=0.0):
    """The simple model: the display and what shows of the shelves above it, flat in the opening."""
    u1, zm, y = u0 + (x1 - x0) / WIDE, z0 + RISE, y + .02
    with b.lod1():
        goods(b, [(x0, y, z0), (x1, y, z0), (x1, y, zm), (x0, y, zm)], u0, u1, 0, CUT, .8)
        goods(b, [(x0, y, zm), (x1, y, zm), (x1, y, z1), (x0, y, z1)], u0, u1, CUT + 2 * CUT * RISE / (z1 - z0), 1, .6)


def drape(b, x0, x1, z0, z1, y=-.03, u0=.1):
    """Goods hung on the front of a pillar, on a thin board."""
    u1, v0 = u0 + (x1 - x0) / WIDE, CUT + 2 * CUT * .2
    goods(b, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], u0, u1, v0, min(1, v0 + 2 * CUT * (z1 - z0) / 2.2))
    for x, s in ((x0, -1), (x1, 1)):
        q = [(x, y, z0), (x, 0, z0), (x, 0, z1), (x, y, z1)]
        b.face(q if s > 0 else q[::-1], "M_Wood", .5)
