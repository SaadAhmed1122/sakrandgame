"""Furniture and fittings of the family home. Every piece that is in the way brings its own collider."""
import math

from furnish import tyre
from meshlib import shade
from sites import bush

WD, M, PL, FA, D, MB = "M_Wood", "M_Metal", "M_Plastic", "M_Fabric", "M_Dark", "M_Marble"
DARKWOOD = "#e0a070"


def sofa(b, x, y, z, w, rz, col):
    """Covered sofa; the sitter faces -Y. rz in steps of 90."""
    with b.at(x, y, z, rz=rz):
        b.cbox(-w / 2, -.42, 0, w / 2, .42, .42, FA, col, .06)
        b.cbox(-w / 2, .18, .4, w / 2, .44, .92, FA, shade(col, .95), .08)
        b.box(-w * .3, .2, .92, w * .3, .4, 1.0, FA, shade(col, .95), skip="d")
        for s in (-1, 1):
            b.cbox(s * (w / 2 - .1) - .11, -.44, 0, s * (w / 2 - .1) + .11, .42, .64, FA, shade(col, .88), .06)
        b.solid(-w / 2, -.42, w / 2, .44, z + .9)


def table_ludo(b, x, y, z):
    """Low table with a white cloth and a ludo board."""
    b.box(x - .55, y - .4, z, x + .55, y + .4, z + .45, FA, "#f4f4ee", skip="d")
    t = z + .455
    sq = lambda x0, y0, x1, y1, k, col: b.face([(x + x0, y + y0, t + k), (x + x1, y + y0, t + k), (x + x1, y + y1, t + k), (x + x0, y + y1, t + k)], PL, col)
    sq(-.3, -.3, .3, .3, 0, "#f6f6f2")
    for sx, sy, col in ((-1, -1, "#2c62c4"), (1, -1, "#e6c21e"), (-1, 1, "#d22f34"), (1, 1, "#1f9a55")):
        sq(min(sx * .1, sx * .29), min(sy * .1, sy * .29), max(sx * .1, sx * .29), max(sy * .1, sy * .29), .003, col)
        sq(min(sx * .15, sx * .24), min(sy * .15, sy * .24), max(sx * .15, sx * .24), max(sy * .15, sy * .24), .006, "#f6f6f2")
    b.lathe([(.05, t), (.05, t + .1)], PL, "#e0a8a0", 7, x + .4, y + .2)
    b.solid(x - .55, y - .4, x + .55, y + .4, z + .45)


def rug(b, x, y, z, w, d, col, trim, leaves=False):
    q = lambda k, h, c: b.face([(x - w / 2 + k, y - d / 2 + k, z + h), (x + w / 2 - k, y - d / 2 + k, z + h), (x + w / 2 - k, y + d / 2 - k, z + h), (x - w / 2 + k, y + d / 2 - k, z + h)], FA, c)
    q(0, .008, trim if not leaves else col)
    if not leaves:
        q(.12, .011, col)
        q(.3, .014, trim)
        q(.36, .017, shade(col, 1.15))
    nx, ny = (9, 13) if leaves else (4, 4)
    for i in range(nx):
        for j in range(ny):
            cx, cy = x + (i + .5 - nx / 2) * w * (1 if leaves else .7) / nx, y + (j + .5 - ny / 2) * d * (1 if leaves else .7) / ny
            r, a = (.13, .5 + (i * 7 + j * 5) % 6) if leaves else (.14, 0)
            b.face([(cx + r * k * math.cos(a + math.tau * n / 4), cy + r * k * math.sin(a + math.tau * n / 4), z + .02) for n, k in enumerate((1, .5, 1, .5) if leaves else (1, 1, 1, 1))], FA, trim)


def bed(b, x, y, z):
    """Double bed with an arched headboard at the back wall."""
    b.box(x - .85, y - 1.0, z + .12, x + .85, y + 1.0, z + .38, WD, DARKWOOD, skip="d")
    b.box(x - .87, y - 1.02, z, x + .87, y - .95, z + .62, WD, DARKWOOD, skip="d")
    n = 8
    arch = [(x + .87 * math.cos(math.pi * i / n), z + .85 + .32 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    b.face([(x - .87, y + .98, z), (x + .87, y + .98, z)] + [(px, y + .98, pz) for px, pz in arch], WD, DARKWOOD)
    b.cbox(x - .84, y - .94, z + .36, x + .84, y + .96, z + .56, FA, "#c02468", .05)
    for i in range(3):
        b.face([(x - .84, y - .8 + .5 * i, z + .565), (x + .84, y - .8 + .5 * i, z + .565), (x + .84, y - .62 + .5 * i, z + .565), (x - .84, y - .62 + .5 * i, z + .565)], FA, "#eadfe6")
    for i in range(7):   # flowers on the cover
        cx, cy = x - .7 + .23 * i, y - .5 + (.5 if i % 2 else 0)
        b.face([(cx + .08 * math.cos(math.tau * k / 6), cy + .08 * math.sin(math.tau * k / 6), z + .57) for k in range(6)], FA, "#f0c81e" if i % 3 else "#ffffff")
    for s in (-1, 1):
        b.cbox(x + s * .42 - .32, y + .5, z + .56, x + s * .42 + .32, y + .88, z + .68, FA, "#d8447e", .08)
    b.solid(x - .87, y - 1.02, x + .87, y + 1.0, z + .56)


def cot(b, x, y, z):
    """Low bed with a grey cover and a checked blanket."""
    b.box(x - 1.0, y - .45, z + .1, x + 1.0, y + .45, z + .36, FA, "#c9cdd6", skip="d")
    b.box(x - 1.0, y - .46, z + .1, x + 1.0, y - .45, z + .16, FA, "#22348a", skip="b")
    b.cbox(x - .92, y - .3, z + .36, x - .45, y + .3, z + .48, FA, "#aeb4c0", .07)
    b.cbox(x + .35, y - .47, z + .2, x + .95, y + .4, z + .48, FA, "#5c6068", .08)
    b.solid(x - 1.0, y - .46, x + 1.0, y + .45, z + .4)


def chair_wood(b, x, y, z, rz):
    """Wooden armchair with a flowered cushion; the sitter faces -Y."""
    with b.at(x, y, z, rz=rz):
        for sx in (-1, 1):
            for yy, h in ((-.3, .62), (.3, .95)):
                b.box(sx * .33 - .03, yy - .03, 0, sx * .33 + .03, yy + .03, h, WD, DARKWOOD, skip="d")
            b.box(sx * .33 - .04, -.36, .6, sx * .33 + .04, .3, .65, WD, DARKWOOD)
        b.box(-.33, -.3, .28, .33, .3, .46, FA, "#8a3a34", skip="d")
        b.box(-.3, .2, .46, .3, .32, .95, FA, "#8a3a34", skip="d")
        for i in range(3):
            for j in range(2):
                cx, cz = -.2 + .2 * i, .58 + .22 * j
                b.face([(cx - .07, .195, cz), (cx, .195, cz - .08), (cx + .07, .195, cz), (cx, .195, cz + .08)], FA, "#d8ceaa")
        b.solid(-.37, -.36, .37, .33, z + .46)


def tv_wall(b, x, y, z):
    """Screen and a low white shelf on a wall whose face is at y."""
    b.box(x - .5, y - .07, z + 1.1, x + .5, y - .01, z + 1.7, PL, "#15171a", skip="b")
    b.box(x - .47, y - .075, z + 1.13, x + .47, y - .07, z + 1.67, "M_Glass", 1.0, skip="lrbtd")
    b.box(x - .75, y - .35, z + .3, x + .75, y, z + .55, PL, "#e8e8e6", skip="b")
    b.solid(x - .75, y - .35, x + .75, y, z + .55)


def fridge(b, x, y, z):
    b.cbox(x - .35, y - .35, z, x + .35, y + .35, z + 1.75, PL, "#2a2440", .03)
    b.box(x - .33, y - .358, z + 1.18, x + .33, y - .35, z + 1.2, D, 1.0, skip="lrb")
    b.box(x + .24, y - .39, z + .7, x + .28, y - .35, z + 1.1, M, 1.0, skip="b")
    b.lathe([(.1, z + 1.75), (.13, z + 1.9)], PL, "#c8a070", 7, x, y)
    bush(b, x, y, z + 1.88, .2)
    b.solid(x - .35, y - .35, x + .35, y + .35, z + 1.75)


def _cupboards(b, x0, y0, x1, y1, z0, z1, n, side):
    """Row of pale cupboard doors; side: the face that is seen (f or l)."""
    b.box(x0, y0, z0, x1, y1, z1, WD, "#e8c9a0", skip="b" if side == "f" else "r")
    for i in range(n):
        if side == "f":
            w = (x1 - x0) / n
            b.box(x0 + w * i + .03, y0 - .02, z0 + .05, x0 + w * (i + 1) - .03, y0, z1 - .04, PL, "#d9d5cd", skip="b")
            b.box(x0 + w * i + .1, y0 - .035, z1 - .14, x0 + w * i + .3, y0 - .02, z1 - .12, M, 1.0, skip="b")
        else:
            w = (y1 - y0) / n
            b.box(x0 - .02, y0 + w * i + .03, z0 + .05, x0, y0 + w * (i + 1) - .03, z1 - .04, PL, "#d9d5cd", skip="r")
            b.box(x0 - .035, y0 + w * i + .1, z1 - .14, x0 - .02, y0 + w * i + .3, z1 - .12, M, 1.0, skip="r")


def kitchen(b, x0, y0, x1, y1, z, top):
    """Counter along the back and the right wall, hob with hood, sink, wall cupboards, plank floor, chequered ceiling."""
    b.face([(x0, y0, z + .006), (x1, y0, z + .006), (x1, y1, z + .006), (x0, y1, z + .006)], WD, "#ffe2b8")
    d, h = .55, z + .85
    b.box(x0, y1 - .012, h, x1, y1 - .002, h + .75, MB, "#c2b6a6", skip="lrbtd")
    b.box(x1 - .012, y0, h, x1 - .002, y1, h + .75, MB, "#c2b6a6", skip="rfbtd")
    _cupboards(b, x0, y1 - d, x1, y1, z, h, 4, "f")
    _cupboards(b, x1 - d, y0 + .1, x1, y1 - d, z, h, 3, "l")
    b.box(x0, y1 - d - .03, h, x1, y1, h + .04, MB, "#1c1c20", skip="b")
    b.box(x1 - d - .03, y0 + .1, h, x1, y1 - d, h + .04, MB, "#1c1c20", skip="r")
    b.solid(x0, y1 - d, x1, y1, h)
    b.solid(x1 - d, y0 + .1, x1, y1 - d, h)
    cx, t = x0 + .85, h + .04
    b.box(cx - .3, y1 - .47, t, cx + .3, y1 - .1, t + .03, M, "#2a2c30", skip="d")
    for s in (-1, 1):
        b.lathe([(.05, t + .03), (.07, t + .06)], M, .4, 7, cx + s * .15, y1 - .28)
    b.lathe([(.1, t + .06), (.13, t + .16), (.02, t + .18)], M, "#e08a30", 8, cx - .15, y1 - .28)
    b.lathe([(.12, t + .06), (.12, t + .2), (.02, t + .22)], M, 1.0, 8, cx + .15, y1 - .28)
    b.box(cx - .35, y1 - .45, h + .8, cx + .35, y1 - .01, h + .88, PL, "#17181b", skip="b")
    b.box(cx - .15, y1 - .3, h + .88, cx + .15, y1 - .01, top - .4, M, 1.0, skip="b")
    _cupboards(b, x0 + 1.3, y1 - .32, x1, y1, h + .75, h + 1.4, 2, "f")
    _cupboards(b, x1 - .32, y0 + .1, x1, y1 - .32, h + .75, h + 1.4, 3, "l")
    sy = (y0 + y1) / 2 - .2
    b.box(x1 - .47, sy - .25, t + .002, x1 - .12, sy + .25, t + .01, M, "#8a8d90", skip="d")
    b.tube([(x1 - .08, sy, t), (x1 - .08, sy, t + .25), (x1 - .25, sy, t + .22)], .015, M, 1.0, 4)
    b.lathe([(.12, t), (.2, t + .14)], PL, "#6fd0b4", 9, x1 - .3, sy + .6)
    n = 6
    for i in range(n):
        for j in range(n):
            if (i + j) % 2:
                a, e = x0 + .3 + .26 * i, y0 + .5 + .26 * j
                b.face([(a, e + .26, top - .012), (a + .26, e + .26, top - .012), (a + .26, e, top - .012), (a, e, top - .012)], WD, "#a85a4a")


def shower_room(b, x0, y0, x1, y1, z):
    """Brown tiles to the waist, a mosaic band, basin, shower and toilet along the left end."""
    for h0, h1, col, o in ((z, z + 1.0, "#5a4632", .012), (z + 1.0, z + 1.22, "#b08a58", .016)):
        b.box(x0 + .001, y0 + .001, h0, x0 + o, y1, h1, MB, col, skip="lfbd")
        b.box(x0, y0 + .001, h0, x1 - .03, y0 + o, h1, MB, col, skip="lrfd")
        b.box(x0, y1 - o, h0, x1 - .03, y1 - .001, h1, MB, col, skip="lrbd")
    b.face([(x0, y0, z + .006), (x1, y0, z + .006), (x1, y1, z + .006), (x0, y1, z + .006)], MB, "#6a5540")
    x, y = x0 + .45, y0 + .9   # toilet against the left wall
    b.box(x0 + .02, y - .22, z + .42, x0 + .22, y + .22, z + .85, PL, "#f0ead8", skip="l")
    b.lathe([(.12, z), (.14, z + .2), (.21, z + .38), (.22, z + .42)], PL, "#f4efe2", 10, x, y)
    b.lathe([(.22, z + .42), (.02, z + .43)], PL, "#e8e2d2", 10, x, y)
    b.solid(x0, y - .22, x + .22, y + .22, z + .45)
    b.tube([(-1.9, y1 - .06, z + .9), (-1.9, y1 - .06, z + 2.1), (-1.9, y1 - .3, z + 2.15)], .014, M, 1.0, 4)
    b.lathe([(.09, z + 2.08), (.02, z + 2.15)], M, 1.0, 8, -1.9, y1 - .3)
    b.box(-1.98, y1 - .1, z + .86, -1.82, y1 - .02, z + .93, M, 1.0, skip="b")
    b.box(-1.0, y0 + .02, z + .72, -.4, y0 + .45, z + .88, PL, "#f4efe2", skip="b")
    b.face([(-.93, y0 + .1, z + .883), (-.47, y0 + .1, z + .883), (-.47, y0 + .4, z + .883), (-.93, y0 + .4, z + .883)], PL, "#cfc8b6")
    b.solid(-1.0, y0, -.4, y0 + .45, z + .85)


def basin(b, x, y, z):
    """Pedestal basin at the right wall with mirror and towel."""
    b.lathe([(.12, z), (.09, z + .3), (.1, z + .68)], PL, "#efe9da", 9, x, y)
    b.lathe([(.1, z + .66), (.24, z + .78), (.26, z + .84), (.2, z + .84), (.05, z + .76)], PL, "#f4efe2", 11, x, y)
    b.tube([(x + .2, y, z + .84), (x + .2, y, z + .98), (x + .06, y, z + .98)], .016, M, 1.0, 4)
    b.box(3.75, y - .2, z + 1.15, 3.765, y + .2, z + 1.65, "M_Glass", 1.0, skip="r")
    b.box(3.72, y - .62, z + .95, 3.75, y - .35, z + 1.4, FA, "#e8d8cc", skip="r")
    b.solid(x - .25, y - .25, x + .32, y + .25, z + .84)


def _wheels(b, r, w, base, col=.03):
    for s in (-1, 1):
        tyre(b, 0, s * base / 2, 0, r=r, w=w, flat=False, n=12, col=col)
        for k in range(4):
            a = math.pi * k / 4
            c, e = r * .6 * math.cos(a), r * .6 * math.sin(a)
            b.tube([(0, s * base / 2 - c, r - e), (0, s * base / 2 + c, r + e)], .006, M, 1.0, 3)


def motorbike(b, x, y, z, rz):
    """Parked 125 cc motorbike without any maker's name."""
    with b.at(x, y, z, rz=rz - 90):
        _wheels(b, .29, .09, 1.2)
        b.cbox(-.11, -.35, .62, .11, .1, .84, PL, "#17181c", .04)
        b.cbox(-.12, .08, .66, .12, .72, .77, PL, "#26221f", .04)
        b.box(-.1, -.22, .26, .1, .18, .58, M, "#7a7c80")
        for s in (-1, 1):
            b.tube([(s * .07, -.6, .29), (s * .06, -.42, .92)], .022, M, 1.0, 5)
            b.tube([(s * .05, -.42, .95), (s * .34, -.36, 1.02)], .015, M, .4, 4)
            b.tube([(s * .08, .6, .29), (s * .1, .45, .68)], .02, M, .7, 4)
        b.tube([(.12, -.1, .25), (.14, .8, .3)], .035, M, 1.0, 6)
        b.lathe([(.02, .8), (.09, .84), (.09, .94), (.02, .97)], M, "#d8dadc", 8, 0, -.52)
        b.box(-.07, -.85, .56, .07, -.45, .59, PL, "#17181c")
    b.solid(x - .32, y - .85, x + .32, y + .85, z + .85)


def bicycle(b, x, y, z, rz):
    """Red bicycle leaning at the wall."""
    red = "#c0242c"
    with b.at(x, y, z, rz=rz - 90):
        _wheels(b, .32, .035, 1.02)
        for p, q in (((0, .51, .32), (0, .12, .3)), ((0, .12, .3), (0, .22, .8)), ((0, .2, .72), (0, -.36, .78)), ((0, .12, .3), (0, -.34, .68)), ((0, .51, .32), (0, .2, .72)), ((0, -.51, .32), (0, -.35, .9))):
            b.tube([p, q], .018, M, red, 5)
        b.box(-.06, .1, .82, .06, .36, .87, PL, "#1a1a1c")
        b.tube([(-.27, -.3, .95), (.27, -.3, .95)], .014, M, .3, 4)
    b.solid(x - .15, y - .8, x + .25, y + .8, z + .8)


def plant(b, x, y, z):
    b.lathe([(.12, z), (.17, z + .3), (.14, z + .3)], PL, "#b0623a", 9, x, y)
    bush(b, x, y, z + .28, .38)
    b.solid(x - .17, y - .17, x + .17, y + .17, z + .4)
