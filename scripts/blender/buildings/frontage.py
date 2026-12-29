"""What stands and hangs at the street side of a house: ramp, drain, meter, lamp, creeper, broken glass on the wall, tap, bills.
Everything stays within 35 cm of the wall, so nothing reaches into the lane."""
import math
import random

from meshlib import nz, shade
from parts import ac_unit, cable, pipe, posters

HW = 4.5
C, M, PL = "M_Concrete", "M_Metal", "M_Plastic"


def ramp(b, x0, x1, z=.09, d=.34):
    """Cement slope that takes a motorbike over the drain."""
    b.face([(x0, -d, .0), (x1, -d, .0), (x1, .06, z), (x0, .06, z)], C, .95)
    for x, o in ((x0, 1), (x1, -1)):
        b.face([(x, -d, 0), (x, .06, z), (x, .06, 0)][::o], C, .7)


def gutter(b, spans):
    """Open brick drain along the wall, dark and wet inside."""
    for x0, x1 in spans:
        if x1 - x0 < .25:
            continue
        b.face([(x0, -.3, .035), (x1, -.3, .035), (x1, -.13, .035), (x0, -.13, .035)], "M_Dark")
        b.face([(x0, -.36, .06), (x1, -.36, .06), (x1, -.29, .06), (x0, -.29, .06)], C, .9)
        b.face([(x0, -.14, .06), (x1, -.14, .06), (x1, -.03, .06), (x0, -.03, .06)], C, .8)


def meter(b, x, z=1.55, y=0, reach=1.0):
    """Electricity meter in a steel box, with the wire that comes over the wall."""
    b.box(x - .13, y - .13, z, x + .13, y, z + .4, M, "#8d9793", skip="b")
    b.face([(x - .08, y - .135, z + .2), (x + .08, y - .135, z + .2), (x + .08, y - .135, z + .34), (x - .08, y - .135, z + .34)], "M_Glass")
    b.bar((x, y - .02, z - .5), (x, y - .02, z), .03, PL, "#2a2a2a")
    cable(b, (x, y - .05, z + .4), (x + .1, y + reach, z + 1.75), .12)


def lamp(b, x, z, y=-.1):
    """Bulkhead lamp beside the gate. Lit at night while there is power."""
    b.box(x - .1, y - .04, z - .03, x + .1, y + .04, z, M, .3, skip="b")
    b.box(x - .065, y - .1, z - .17, x + .065, y - .01, z - .03, "M_Emissive", "#ffe2ae", skip="bt")


def creeper(b, x0, x1, h, flowers="#c22f78", drop=.75, seed=0, n=90):
    """Bougainvillea that hangs over the wall into the street: a dark core with many small leaves and bracts in front, none of them cut out."""
    low = lambda u: drop * (.45 + .55 * nz((u * 3.2, seed, .5), 1.0, seed)) * min(1, min(u, 1 - u) * 5 + .15)
    m = 6
    for i in range(m):   # core
        u, w = .1 + .8 * i / m, .1 + .8 * (i + 1) / m; xa, xb = x0 + (x1 - x0) * u, x0 + (x1 - x0) * w
        b.face([(xa, -.05, h - low(u) * .6), (xb, -.05, h - low(w) * .6), (xb, -.17, h + .1), (xa, -.17, h + .1)], "M_Fabric", "#35592a")
        b.face([(xa, -.17, h + .1), (xb, -.17, h + .1), (xb, .3, h + .12), (xa, .3, h + .12)], "M_Fabric", "#3d6630")
    rng = random.Random(seed)
    for i in range(n):
        u, t = rng.random(), rng.random() ** .8
        d = low(u); x, z = x0 + (x1 - x0) * u, h + .2 - (d + .2) * t
        y = -.17 - .1 * math.sin(min(1, t * 1.4) * math.pi) + rng.uniform(-.03, .03) + (.2 * rng.random() if min(u, 1 - u) < .16 else 0)
        s = rng.uniform(.06, .115); a0 = rng.uniform(0, math.tau); pink = rng.random() < .5 - .25 * abs(u - .5)
        q = [(max(-4.49, min(4.49, x + s * k * math.cos(a0 + o))), y + rng.uniform(-.045, .045), z + s * k * math.sin(a0 + o)) for o, k in ((0, 1.25), (1.7, .75), (math.pi, 1.0), (4.6, .75))]
        b.face(q, "M_Fabric", shade(flowers, rng.uniform(.75, 1.35)) if pink else shade("#47752f", rng.uniform(.5, 1.3)))
    with b.lod1():
        b.face([(x0, -.14, h - drop * .55), (x1, -.14, h - drop * .55), (x1, -.02, h + .16), (x0, -.02, h + .16)], "M_Fabric", "#5c4a35")


def shards(b, x0, x1, h, n=9, y=.11):
    """Broken bottles set in the coping against thieves."""
    for i in range(n):
        x = x0 + (x1 - x0) * (i + .5) / n; k = nz((i * 1.3, h, 2.0), 1.0, 3)
        q = [(x - .035, y, h + .06), (x + .035, y + .02, h + .06), (x + .03 * (k - .5) * 2, y, h + .13 + .09 * k)]
        col = ("#5f8f5a", "#a9c7bd", "#7d5a2e")[i % 3]
        b.face(q, PL, col)
        b.face(q[::-1], PL, col)


def tap(b, x, y=0):
    """Standpipe with a brass tap and a bucket under it."""
    pipe(b, (x, y - .06, .0), (x, y - .06, .72), .02, M, .8, n=4)
    b.box(x - .02, y - .17, .66, x + .02, y - .04, .7, M, "#c79a3c", skip="b")
    b.lathe([(.075, .07), (.11, .3)], PL, "#c8332f", 7, x, y - .2, smooth=False)


def tiles(b, gate, z0, z1, w=.36, y=-.066, mat="M_TileBlueWhite"):
    """Glazed tiles on the front of the gate pillars."""
    for s in (-1, 1):
        x = gate[0] + s * (gate[1] / 2 + w / 2)
        with b.both():
            b.face([(x - w / 2, y, z0), (x + w / 2, y, z0), (x + w / 2, y, z1), (x - w / 2, y, z1)], mat)


def front(b, gate, h, post=.42, box=None, light=None, vine=None, glass=None, water=None, bills=None, cool=None, tiled=None, drain=True):
    """gate: centre and width. h: height of the wall. The others: x positions or the arguments of the functions above."""
    g0, g1 = gate[0] - gate[1] / 2, gate[0] + gate[1] / 2
    ramp(b, g0, g1)
    if drain:
        gutter(b, ((-HW, g0 - .02), (g1 + .02, HW)))
    if box is not None:
        meter(b, box)
    if light:
        lamp(b, *light)
    if vine:
        creeper(b, *vine[:2], h, *vine[2:])
    if glass:
        shards(b, *glass, h)
    if water is not None:
        tap(b, water)
    if bills:
        posters(b, bills, -.012)
    if cool:
        ac_unit(b, *cool)
    if tiled:
        tiles(b, gate, *tiled, w=post)
