"""Goods for the shop pictures. Axes as in buildings/meshlib.py: x right, y back, z up; everything faces -Y. Metres."""
import math

from meshlib import shade

CELLS = 8
PLAIN, STRIPE, FLOWER, CHECK, PAISLEY, BORDER, GOLDEN, DEEP = range(8)   # columns of cloth.png
FRUIT = {"orange": "#e8801c", "apple": "#b3221f", "guava": "#a9c04a", "mango": "#e9b22c", "lemon": "#e6d23a", "pomegranate": "#8f2130"}


def cell(i, w=1.0, h=1.0, u0=0.0, v0=0.0):
    """Texture corners of a part of one cell of an 8 x 8 sheet, counter-clockwise from the lower left."""
    c, r, e = i % CELLS, i // CELLS, .004
    a, b = (c + u0) / CELLS + e, (c + min(1, u0 + w)) / CELLS - e
    d, f = 1 - (r + 1 - v0) / CELLS + e, 1 - (r + 1 - min(1, v0 + h)) / CELLS - e
    return [(a, d), (b, d), (b, f), (a, f)]


def cloth_cell(rng, *columns):
    return rng.choice(columns or range(8)) + 8 * rng.randrange(8)


def ball(b, x, y, z, r, mat="GLOSS", col="#ffffff", sy=1.0, sz=1.0, n=8, rows=5):
    b.grid([[(x + r * math.cos(math.pi * (k / rows - .5)) * math.cos(math.tau * i / n), y + r * sy * math.cos(math.pi * (k / rows - .5)) * math.sin(math.tau * i / n),
              z + r * sz * math.sin(math.pi * (k / rows - .5))) for i in range(n)] for k in range(rows + 1)], mat, col, closed=True)


def ring(b, x, y, z, r, t, mat="GOLD", col=1.0, face=True, n=14):
    """A thin ring: standing and facing the viewer, or lying flat."""
    P = [(math.cos(math.tau * i / n) * r, math.sin(math.tau * i / n) * r) for i in range(n + 1)]
    b.tube([(x + u, y, z + v) if face else (x + u, y + v, z) for u, v in P], t, mat, col, 4)


def pack(b, x, y, z, w, h, d, label, turn=0.0, tint=1.0):
    """A printed box standing on z with its front at y; x is its left edge."""
    uv = cell(label)
    with b.at(x + w / 2, y, z, rz=turn):
        a = w / 2
        b.face([(-a, 0, 0), (a, 0, 0), (a, 0, h), (-a, 0, h)], "LABEL", tint, uv)
        for q in ([(-a, d, 0), (-a, 0, 0), (-a, 0, h), (-a, d, h)], [(a, 0, 0), (a, d, 0), (a, d, h), (a, 0, h)], [(-a, 0, h), (a, 0, h), (a, d, h), (-a, d, h)]):
            b.face(q, "LABEL", tint, cell(label, .3, 1))


def pouch(b, x, y, z, w, h, label, tilt=0.0):
    """A filled plastic packet that hangs or leans."""
    with b.at(x, y, z, rx=tilt):
        n, m = 4, 4
        q = cell(label)
        rows = [[(-w / 2 + w * i / n, -.03 * math.sin(math.pi * i / n) * math.sin(math.pi * k / m), h * k / m) for i in range(n + 1)] for k in range(m + 1)]
        b.grid(rows, "LABEL", 1.0, lambda k, i: (q[0][0] + (q[1][0] - q[0][0]) * i / n, q[0][1] + (q[2][1] - q[0][1]) * k / m))


def bolt(b, x, y, z, w, h, d, pattern, tint=1.0):
    """Cloth wound on a card and laid flat: the rounded fold shows."""
    n, pts = 6, []
    for i in range(n + 1):
        t = math.pi * (i / n - .5)
        pts.append((y + d * .16 * (1 - math.cos(t)), z + h / 2 + h / 2 * math.sin(t)))
    q, span = cell(pattern, 1, 1), h * 1.6 / w
    v = b.rng.random() * (1 - min(.9, span))
    f = lambda k, i: (q[0][0] + (q[1][0] - q[0][0]) * i, q[0][1] + (q[2][1] - q[0][1]) * (v + min(.9, span) * k / n))
    b.grid([[(x, p, r), (x + w, p, r)] for p, r in pts], "CLOTH", tint, f)
    for xx, s in ((x, 1), (x + w, -1)):
        e = [(xx, p, r) for p, r in pts] + [(xx, y + d, z + h), (xx, y + d, z)]
        b.face(e[::s], "CLOTH", shade(tint, .7), [cell(pattern, .1, .1)[0]] * len(e))


def hanging(b, x, y, z, w, h, pattern, folds=3, flare=1.0, depth=.03, col=1.0, mat="CLOTH"):
    """Cloth that hangs from z down by h, with soft folds; x is the middle. Other pictures than cloth.png are laid on in metres."""
    n, m, ph, q = folds * 5, 8, b.rng.random() * 6, cell(pattern)
    rows = []
    for k in range(m + 1):
        t = 1 - k / m                                   # 1 at the hem
        ww = w * (1 + (flare - 1) * t)
        rows.append([(x - ww / 2 + ww * i / n, y - depth * (.35 + .65 * t) * math.sin(math.tau * folds * i / n + ph), z - h * t) for i in range(n + 1)])
    metres = lambda k, i: (x + w * i / n, h * k / m)
    b.grid(rows, mat, col, metres if mat != "CLOTH" else lambda k, i: (q[0][0] + (q[1][0] - q[0][0]) * i / n, q[0][1] + (q[2][1] - q[0][1]) * k / m))


def suit(b, x, y, z, s, pattern, trim="#b3862e", length=.95, sleeve=.42):
    """A kameez on a hanger: shoulders at z, worked neck and hem."""
    with b.at(x, y, z, s=s):
        for k in (-1, 1):                               # sleeves first, the body lies over them
            with b.at(k * .17, .012, -.03, ry=k * 14):
                hanging(b, 0, 0, 0, .13, sleeve, pattern, 1, 1.25, .012)
                b.box(-.08, -.02, -sleeve, .08, -.012, -sleeve + .03, "PAINT", trim)
        hanging(b, 0, 0, 0, .36, length, pattern, 3, 1.3, .022)
        b.face([(-.028, -.034, -.26), (.028, -.034, -.26), (.05, -.034, 0), (-.05, -.034, 0)], "PAINT", trim)
        b.face([(-.02, -.036, -.1), (.02, -.036, -.1), (.034, -.036, .004), (-.034, -.036, .004)], "PAINT", "#1a1512")
        b.box(-.23, -.036, -length, .23, -.028, -length + .035, "PAINT", trim)
        b.tube([(-.17, 0, .0), (0, 0, .05), (.17, 0, .0)], .006, "STEEL"); b.tube([(0, 0, .05), (0, 0, .12)], .004, "STEEL")


def folded(b, x, y, z, w, d, n, rng, *columns):
    """A pile of folded pieces, each slightly out of line. Returns its height."""
    zz = z
    for _ in range(n):
        h = .028 + .018 * rng.random()
        bolt(b, x + .012 * rng.random(), y + .02 * rng.random(), zz, w, h, d, cloth_cell(rng, *columns)); zz += h
        c = cloth_cell(rng, *columns)
    b.face([(x, y + .02, zz), (x + w, y + .02, zz), (x + w, y + d, zz), (x, y + d, zz)], "CLOTH", 1.0, cell(c, .9, .6))
    return zz - z


def shoe(b, x, y, z, col, sole="#e8e4da", s=1.0, turn=0.0, tilt=0.0, sandal=False):
    """One shoe, its toe towards the viewer."""
    with b.at(x, y, z, rz=turn, rx=tilt, s=s):
        out = [(math.cos(math.tau * i / 12) * (.043 if math.sin(math.tau * i / 12) < 0 else .036), .13 + math.sin(math.tau * i / 12) * .135) for i in range(12)]
        b.prism(out, 0, .022, "PAINT", sole)
        if sandal:
            b.prism([(u * .9, .13 + (v - .13) * .94) for u, v in out], .022, .026, "PAINT", shade(col, .6))
            for yy, w in ((.07, .05), (.17, .03)):
                b.grid([[(math.cos(math.pi * i / 6) * -.044, yy + dy, .022 + math.sin(math.pi * i / 6) * .042) for i in range(7)] for dy in (0, w)], "GLOSS", col)
            return
        rows = []
        for t in (0, .12, .3, .5, .7, .9, 1):           # toe to heel
            w, h = .041 * math.sin(math.pi * (.16 + .74 * min(1, t * 1.6 + .12))) ** .5, (.028 + .05 * min(1, t * 1.9)) * (1 if t > 0 else .45)
            rows.append([(math.cos(math.pi * i / 8) * -w, .005 + .255 * t, .02 + math.sin(math.pi * i / 8) * h) for i in range(9)])
        b.grid(rows, "GLOSS", col)
        ball(b, 0, .19, .086, .028, "PAINT", "#17120f", 1.7, .35)


def jar(b, x, y, z, r, h, fill, lid="#b3221f", mat="GLOSS"):
    b.lathe([(r * .9, z), (r, z + h * .06), (r, z + h * .74), (r * .78, z + h * .84)], mat, fill, 12, x, y)
    b.lathe([(r * .82, z + h * .84), (r * .84, z + h * .98), (.001, z + h)], "GLOSS", lid, 12, x, y)


def tin(b, x, y, z, r, h, label):
    q, n = cell(label), 14
    b.grid([[(x + r * math.cos(math.tau * (i / n) - math.pi / 2), y + r * math.sin(math.tau * (i / n) - math.pi / 2), zz) for i in range(n + 1)] for zz in (z, z + h)], "LABEL", 1.0,
           lambda k, i: (q[0][0] + (q[1][0] - q[0][0]) * (1 - abs(1 - 2 * ((i / n * 2 + .5) % 1))), q[0][1] + (q[2][1] - q[0][1]) * k))
    b.lathe([(r * 1.02, z + h - .008), (r * 1.02, z + h + .004), (.001, z + h)], "STEEL", 1.0, 14, x, y)


def bottle(b, x, y, z, r, h, col, cap="#e8e4da", band=None):
    b.lathe([(r * .95, z), (r, z + .01), (r, z + h * .6), (r * .4, z + h * .8), (r * .38, z + h * .9)], "GLOSS", col, 10, x, y)
    b.lathe([(r * .46, z + h * .88), (r * .46, z + h), (.001, z + h)], "GLOSS", cap, 8, x, y)
    if band: b.lathe([(r * 1.02, z + h * .2), (r * 1.02, z + h * .5)], "PAINT", band, 10, x, y)


def pot(b, x, y, z, r, h, mat="STEEL", col=1.0, lid=True):
    b.lathe([(r * .7, z), (r * .96, z + h * .18), (r, z + h * .55), (r * .92, z + h * .92), (r * 1.08, z + h), (r * 1.08, z + h * 1.03)], mat, col, 18, x, y)
    if lid:
        b.lathe([(r * 1.05, z + h * 1.03), (r * .7, z + h * 1.14), (.02, z + h * 1.2)], mat, col, 18, x, y); ball(b, x, y, z + h * 1.24, r * .1, "PAINT", "#1d1d20")


def plate(b, x, y, z, r, col="#f1ede2", rim="#21427e", lean=8):
    """A plate on its edge in a rack; z is its lowest point."""
    with b.at(x, y, z + r, rx=-lean):
        for k, (q, c) in enumerate(((1, col), (.9, rim), (.82, col), (.34, rim), (.26, col))):
            b.cyl((0, -.004 * k, 0), (0, -.004 * k - .004, 0), r * q, "GLOSS", c, 20)


def sack_open(b, x, y, z, r, h, fill, rng, scoop=False):
    """An open sack with its rim rolled down and a heap of spice, pulses or rice."""
    n = 14
    f = lambda a, k: 1 + .05 * math.sin(3 * a + k) + .03 * math.sin(7 * a + 2 * k)
    b.grid([[(x + r * q * f(math.tau * i / n, x * 9) * math.cos(math.tau * i / n), y + r * q * f(math.tau * i / n, x * 9) * math.sin(math.tau * i / n), z + zz) for i in range(n)]
            for q, zz in ((.86, 0), (1.03, h * .4), (1, h * .84), (1.12, h * .86), (1.14, h * .97), (.98, h))], "JUTE", "#e6d6b4", closed=True)
    b.grid([[(x + r * q * math.cos(math.tau * i / n), y + r * q * math.sin(math.tau * i / n), z + h * .95 + r * zz + .006 * rng.random()) for i in range(n)]
            for q, zz in ((.98, 0), (.74, .2), (.45, .42), (.18, .58), (.001, .62))], "GRAIN", fill, closed=True)
    if scoop:
        b.lathe([(.045, z + h + r * .52), (.05, z + h + r * .62), (.052, z + h + r * .8)], "STEEL", 1.0, 10, x + .03, y - .02)


def pile(b, x, y, z, r, col, rows, size, rng, mat="GLOSS"):
    """A pyramid of round things: fruit or sweets."""
    for k in range(rows):
        q, m = r * (1 - k / rows), max(1, round(math.tau * r * (1 - k / rows) / (size * 2)))
        for i in range(m):
            a = math.tau * (i + .5 * (k % 2)) / m
            ball(b, x + q * math.cos(a), y + q * math.sin(a), z + size * (1 + 1.5 * k), size * (.93 + .1 * rng.random()), mat, shade(col, .8 + .3 * rng.random()), n=7, rows=4)


def necklace(b, x, y, z, w, h, stones="#9c1626"):
    """Gold on a board: two chains with drops."""
    for k in (1, .72):
        P = [(x + w / 2 * k * math.cos(math.pi * (1 + i / 14)), y, z + h * k * math.sin(math.pi * (1 + i / 14)) + h * (1 - k) * .4) for i in range(15)]
        b.tube(P, .006 * k + .002, "GOLD", 1.0, 5)
        for px, _, pz in P[2:-2]: ball(b, px, y - .004, pz - .014, .011 * k, "GOLD" if k == 1 else "GLOSS", 1.0 if k == 1 else stones, n=6, rows=4)
    ball(b, x, y - .008, z - h - .03, .02, "GOLD"); ball(b, x, y - .024, z - h - .03, .009, "GLOSS", stones)


def bangles(b, x0, x1, y, z, r, rng):
    """Glass bangles pushed onto a rod."""
    x = x0
    while x < x1:
        c, w = rng.choice(["#b3123a", "#0c7a4e", "#d9a521", "#5b2f93", "#1c6fb0", "#d44f8d", "#e7e2d6", "#c8501c"]), .05 + .05 * rng.random()
        for i in range(int(w / .009)):
            b.cyl((x + i * .009, y, z), (x + i * .009 + .006, y, z), r, "GOLD" if i % 6 == 0 else "GLOSS", 1.0 if i % 6 == 0 else shade(c, .75 + .4 * (i % 2)), 14, caps="td")
        x += w + .008
    b.cyl((x0 - .02, y, z), (x1 + .02, y, z), .012, "WOOD", 1.0, 8)


def topi(b, x, y, z, pattern, r=.088, h=.085):
    """The Sindhi cap with its arch over the forehead."""
    n, q = 20, cell(pattern)
    low = lambda i: .045 * math.exp(-((i / n - .5) * 8) ** 2)
    ang = lambda i: math.tau * i / n + math.pi / 2
    b.grid([[(x + r * math.cos(ang(i)), y + r * math.sin(ang(i)), z + (low(i) if k == 0 else h)) for i in range(n + 1)] for k in range(2)], "CLOTH", 1.0,
           lambda k, i: (q[0][0] + (q[1][0] - q[0][0]) * ((i / n * 2) % 1.0001), q[0][1] + (q[2][1] - q[0][1]) * k * .5))
    b.lathe([(r, z + h), (r * .6, z + h + .012), (.001, z + h + .014)], "CLOTH", "#9c1c2c", 16, x, y)


def phone(b, x, y, z, w=.075, h=.155, screen="#3f78b8"):
    b.box(x - w / 2, y, z, x + w / 2, y + .01, z + h, "GLOSS", "#101114")
    b.face([(x - w * .44, y - .001, z + h * .05), (x + w * .44, y - .001, z + h * .05), (x + w * .44, y - .001, z + h * .95), (x - w * .44, y - .001, z + h * .95)], "GLOW", [shade(screen, .3), shade(screen, .5), shade(screen, 1), shade(screen, .7)])


def fan(b, x, y, z, r=.17, col="#dfe3e6"):
    ring(b, x, y - .02, z, r, .008, "STEEL"); ring(b, x, y - .02, z, r * .6, .004, "STEEL"); ball(b, x, y - .02, z, r * .2, "GLOSS", "#2c5fa8", .5)
    for k in range(3):
        a = math.tau * k / 3 + .4; c, s = math.cos(a), math.sin(a)
        b.face([(x + c * r * .15 - s * r * .1, y, z + s * r * .15 + c * r * .1), (x + c * r * .15 + s * r * .1, y - .012, z + s * r * .15 - c * r * .1),
                (x + c * r * .9 + s * r * .3, y - .012, z + s * r * .9 - c * r * .3), (x + c * r * .92 - s * r * .1, y, z + s * r * .92 + c * r * .1)], "GLOSS", col)


def tyre(b, x, y, z, r=.29, w=.13):
    """Standing, its side towards the viewer."""
    b.grid([[(x + q * math.cos(math.tau * i / 28), y + yy, z + r + q * math.sin(math.tau * i / 28)) for i in range(28)] for q, yy in ((r * .6, .03), (r * .72, 0), (r * .93, .005), (r, .03), (r, w))], "PAINT", "#1b1b1d", closed=True)


def rack(b, x0, x1, z0, z1, rows, d=.36, frame="#8a6440", mat="WOOD", posts=2, back="#6e5638", y=0.0):
    """Shelves with a back panel. Returns [(z of the board, free height)]."""
    b.face([(x0, y + d, z0), (x1, y + d, z0), (x1, y + d, z1), (x0, y + d, z1)], "PAINT", back)
    h = (z1 - z0) / rows
    for i in range(rows + 1): b.box(x0, y, z0 + h * i - .012, x1, y + d, z0 + h * i + .012, mat, frame, skip="b")
    for i in range(posts + 1):
        x = x0 + (x1 - x0) * i / posts; b.box(max(x0, x - .014), y - .004, z0, min(x1, x + .014), y + d, z1, mat, frame, skip="b")
    return [(z0 + h * i + .012, h - .024) for i in range(rows)]


def fill(b, x0, x1, z, h, y, rng, labels, wide=(.07, .16), tall=(.55, .95), d=.2, gap=.006, stack=.35):
    """A shelf full of printed boxes; the same product stands in groups."""
    x = x0 + .02
    while x < x1 - wide[0]:
        lab, w, hh, n = rng.choice(labels) + 8 * rng.randrange(8), rng.uniform(*wide), h * rng.uniform(*tall), rng.randint(2, 6)
        k = max(1, int(h * .96 / hh)) if rng.random() < stack else 1
        for _ in range(n):
            if x + w > x1 - .015: break
            if rng.random() > .05:
                for j in range(k): pack(b, x, y + .02 + .02 * rng.random(), z + hh * j, w, hh * .985, d, lab, rng.uniform(-3, 3))
            x += w + gap
        x += .008 + .03 * rng.random()
