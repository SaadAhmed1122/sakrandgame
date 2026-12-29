"""Chingchi (motorcycle rickshaw) and donkey cart. Sizes follow the real ones: a six-seat chingchi is about
2.9 to 3.0 m long and 1.3 m wide; a donkey stands 1.0 to 1.1 m at the shoulder and its cart rolls on old car wheels."""
import math
import random

from mathutils import Matrix, Vector

import wheels as W
from bikes import _bike_engine, _bike_front, _small_wheel, section, two_faced
from carbody import plate
from finish import Vehicle
from vlib import (BLACK, CHROME, GLASS, GREY, IRON, METAL, PAINT, PLASTIC, RUBBER, STEEL, TAIL, WHITE, curve, hexc)

BIKE = -.52         # the bike half is the motorbike, moved forward by this much
YELLOW, RED = hexc("F4B914"), hexc("8E1420")


def _shift(v, name, dy):
    acc, o = v.parts[name]
    acc.transform((0, 0), Matrix.Translation((0, dy, 0)))
    v.parts[name] = (acc, (o[0], o[1] + dy if name == "Handlebar" else o[1], o[2]))


def _bike_half(v, b):
    """Forks, lamp, engine, tank and the rider's seat."""
    _bike_front(v)
    for n in ("Handlebar", "Lights_Front"):
        _shift(v, n, BIKE)
    m = b.mark()
    _bike_engine(b)
    b.core = True
    ys, hs = curve([(-.29, .10), (-.12, .225), (.10, .14)]), curve([(-.29, .10), (-.12, .19), (.10, .09)])
    b.loft([section(y, .79, ys(y), hs(y), 2.7, 10, -.12) for y in (-.30, -.25, -.13, -.01, .10)], PAINT)
    b.loft([section(y, z, w, h, 4, 8) for y, z, w, h in ((.06, .79, .16, .06), (.12, .795, .23, .085), (.42, .80, .24, .09), (.47, .80, .20, .07))], PLASTIC, BLACK)
    for pts, r in (([(0, -.37, .76), (0, -.27, .60), (0, -.20, .40)], .022), ([(0, -.36, .80), (0, -.1, .71), (0, .40, .70)], .024)):
        b.tube(pts, r, METAL, IRON, n=5)
    b.core = False
    b.cyl((0, -.17, .885), (0, -.17, .905), .032, METAL, CHROME, n=8)
    b.tube([(-.03, -.15, .57), (-.08, -.245, .46), (-.13, -.13, .255), (-.15, .30, .27), (-.16, .75, .30)], [.017, .017, .02, .036, .03], METAL, CHROME, n=6)
    for s in (-1, 1):
        b.cyl((s * .06, .02, .25), (s * .23, .02, .25), .015, RUBBER, BLACK, n=5)
        b.prism([(.08, .50), (.30, .50), (.34, .60), (.27, .69), (.10, .68)], 'X', s * .085, s * .125, PAINT, WHITE)
    b.transform(m, Matrix.Translation((0, BIKE, 0)))


def _benches(b):
    """Two benches back to back: four look ahead over the rider, the others look at the traffic behind."""
    for s, y in ((-1, .30), (1, .98)):
        b.box((0, y, .77), (1.12, .30, .34), PAINT, (.72, .72, .72))
        b.box((0, y, .97), (1.16, .40, .09), PLASTIC, RED, bevel=.025)
        b.box((0, y - s * .245, 1.22), (1.14, .07, .40), PLASTIC, RED, bevel=.025, rot=(-s * 7, 0, 0))
        b.tube([(-.58, y - s * .24, 1.44), (.58, y - s * .24, 1.44)], .013, METAL, CHROME, n=4)


def _canopy(b):
    """Pressed roof on six posts, with a printed fringe all round."""
    y0, y1, X = -.50, 1.43, .63
    b.core = True
    P = [[Vector((x, y, 2.005 - .085 * (abs(x) / X) ** 2.4 - .05 * abs((y - .46) / .97) ** 3)) for x in (-X, -.42, 0, .42, X)] for y in (y0, -.2, .46, 1.1, y1)]
    b.slab(P, .022, PAINT, WHITE)
    b.core = False
    b.slab([[p - Vector((0, 0, .028)) for p in r] for r in P], .006, PLASTIC, (.55, .10, .12))
    for s in (-1, 1):
        for a, c in (((-.15, .58), (-.36, 1.92)), ((.63, .58), (.63, 1.94)), ((1.38, .58), (1.40, 1.89))):
            b.tube([(s * .605, a[0], a[1]), (s * .605, (a[0] + c[0]) / 2, 1.24), (s * .605, c[0], c[1])], .015, METAL, CHROME, n=5, caps=False)
        b.tube([(s * .605, -.22, 1.22), (s * .605, .63, 1.24)], .010, METAL, CHROME, n=4, caps=False)
        for k, (ya, yb) in enumerate(((y0, .46), (.46, y1))):
            two_faced(b, (s * .632, ya, 1.77), (s * .632, yb, 1.77), (s * .632, yb, 1.915), (s * .632, ya, 1.915), "border_scallop", (s, 0, 0))
    for y, k in ((y0 - .003, -1), (y1 + .003, 1)):
        two_faced(b, (-X, y, 1.77), (X, y, 1.77), (X, y, 1.915), (-X, y, 1.915), "border_scallop", (0, k, 0))


def _deck(v, b):
    """Floor, painted side boards, tail board, axle and springs."""
    b.core = True
    b.box((0, .62, .575), (1.27, 1.66, .045), METAL, GREY)
    for s in (-1, 1):
        b.box((s * .625, .64, .72), (.03, 1.56, .27), PAINT)
    b.box((0, 1.435, .72), (1.27, .03, .27), PAINT)
    b.core = False
    for s in (-1, 1):
        x = s * .643
        for ya, yb, cell in ((-.13, .37, "partridge"), (.39, .89, "rosette"), (.91, 1.41, "peacock")):
            a, c = (ya, yb) if s > 0 else (yb, ya)
            b.art((x, a, .60), (x, c, .60), (x, c, .84), (x, a, .84), cell, (0, ya, .7), rect=(0, .26, 1, .74) if cell != "rosette" else (0, .25, 1, .75))
        b.box((s * .625, .64, .862), (.045, 1.58, .022), METAL, CHROME)
        b.tube([(s * .22, -.42, .60), (s * .30, -.05, .53), (s * .36, 1.38, .53)], .026, METAL, IRON, n=4)
        b.box((s * .50, .72, .40), (.05, .74, .035), METAL, IRON)
        b.tube([(s * .30, 1.40, .53), (s * .30, 1.475, .40), (0, 1.475, .40)], .014, METAL, CHROME, n=4)
        v.part("Lights_Rear").box((s * .54, 1.460, .69), (.09, .025, .12), TAIL, bevel=.008)
        b.box((s * .54, 1.452, .69), (.115, .018, .145), PLASTIC, BLACK)
    b.art((.46, 1.4525, .60), (-.46, 1.4525, .60), (-.46, 1.4525, .84), (.46, 1.4525, .84), "eyes", (0, 0, .7), rect=(0, .1, 1, .9))
    b.cyl((-.50, .72, .25), (.50, .72, .25), .03, METAL, IRON, n=6)
    plate(b, (0, 1.485, .47), "plate_rickshaw", .30, 1)


def chingchi():
    v = Vehicle("chingchi", .6, .45)
    b, g = v.part("Body"), v.part("Glass")
    _bike_half(v, b)
    _deck(v, b)
    b.core = True
    _benches(b)
    b.core = False
    _canopy(b)
    for s in (-1, 1):       # instrument faces double as the glass node
        c = Vector((s * .042, -.4115 + BIKE, .9685))
        g.add([c + Vector((.031 * math.cos(t), -.029 * math.sin(t), .012 * math.sin(t))) for t in (k * math.pi / 4 for k in range(8))], [list(range(8))], GLASS, out=c - Vector((0, .4, 1)))
    R = .25
    W.place(v, "Wheel_F", (0, -.62 + BIKE, .30), .30, .072, lambda a: W.spoked(a, .30, .072, .235))
    W.place(v, "Wheel_RL", (.54, .72, R), R, .11, lambda a: _small_wheel(a, R, .11, .14, (1,), YELLOW), "Wheel_Left")
    W.place(v, "Wheel_RR", (-.54, .72, R), R, .11, lambda a: _small_wheel(a, R, .11, .14, (-1,), YELLOW), "Wheel_Right")
    for s in (-1, 1):
        for y in (-.25, 1.39):
            v.far.box((s * .60, y, 1.26), (.035, .035, 1.31), PLASTIC, (.4, .4, .4))
    v.lod_rim = YELLOW
    v.empty("Seat_Driver", (0, .16 + BIKE, .92))
    v.empty("Seat_Passenger", (.28, .27, 1.04))
    v.empty("Seat_Passenger2", (-.28, .27, 1.04))
    v.empty("Seat_PassengerBack", (.26, 1.01, 1.04))
    v.empty("Seat_PassengerBack2", (-.30, 1.01, 1.04))
    v.empty("Door_Driver", (-.95, -.40, 0))
    v.empty("Cam_Hood", (0, -.30 + BIKE, 1.18))
    v.empty("Exhaust", (-.16, .24, .30))
    return v


COAT, PALE, HOOF = hexc("7D7268"), hexc("CFC6B8"), hexc("2A2420")


def _leg(a):
    """One leg hanging from the origin; all four share this shape, so they are drawn in one go."""
    a.core = True
    a.tube([(0, .01, .05), (0, .0, -.12), (0, .012, -.33), (0, .0, -.56), (0, -.012, -.645)], [.082, .068, .041, .029, .036], PLASTIC, COAT, n=6)
    a.core = False
    a.cyl((0, -.012, -.64), (0, -.020, -.72), .037, PLASTIC, HOOF, r1=.046, n=6)


def _donkey(b):
    def ring(y, z, w, h):
        return section(y, z, w, h, 2.1, 10)
    b.core = True

    def coat(p):        # darker line along the back, pale belly
        k = max(0, min(1, (p.z - .62) / .34))
        dark = .62 if abs(p.x) < .05 and p.z > .9 else 1
        return tuple((q * (1 - k) + c * k) * dark for c, q in zip(COAT, PALE))
    b.loft([ring(-.43, .86, .13, .20), ring(-.47, .84, .29, .36), ring(-.62, .82, .385, .46), ring(-.88, .785, .425, .50), ring(-1.12, .805, .375, .46), ring(-1.27, .86, .27, .37), ring(-1.32, .91, .14, .22)],
           PLASTIC, coat)
    b.tube([(0, -1.14, .90), (0, -1.31, 1.02), (0, -1.45, 1.13)], [.175, .135, .105], PLASTIC, COAT, n=8)
    b.tube([(0, -1.41, 1.195), (0, -1.50, 1.175), (0, -1.64, 1.075), (0, -1.765, .965), (0, -1.80, .93)], [.070, .108, .084, .066, .045], PLASTIC, COAT, n=8)
    b.core = False
    b.tube([(0, -1.735, .992), (0, -1.79, .942), (0, -1.822, .915)], [.071, .070, .046], PLASTIC, PALE, n=8)
    for s in (-1, 1):
        b.core = True
        b.tube([(s * .055, -1.44, 1.235), (s * .105, -1.425, 1.335), (s * .125, -1.42, 1.465)], [.030, .046, .008], PLASTIC, COAT, n=5)
        b.core = False
        b.ball((s * .088, -1.565, 1.155), (.014, .022, .018), PLASTIC, BLACK, n=6, m=4)
        b.ball((s * .034, -1.842, .930), (.011, .008, .014), PLASTIC, BLACK, n=5, m=3)
        b.tube([(s * .076, -1.70, 1.03), (s * .112, -1.51, 1.175), (s * .05, -1.41, 1.265)], .008, PLASTIC, RED, n=3)
        b.tube([(s * .072, -1.72, .99), (s * .17, -1.2, 1.00), (s * .22, -.45, .98), (s * .06, .06, .90)], .007, PLASTIC, (.05, .03, .02), n=3)
    b.tube([(0, -1.10, 1.045), (0, -1.28, 1.150), (0, -1.43, 1.255)], [.022, .042, .026], PLASTIC, HOOF, n=4)
    b.tube([(0, -.43, .93), (0, -.39, .80), (0, -.40, .58), (0, -.405, .46)], [.024, .018, .017, .034], PLASTIC, COAT, n=5)
    # collar, back pad and girth
    for y, w, h, z, c in ((-1.19, .350, .430, .835, RED), (-.93, .450, .520, .790, hexc("3E2A1A"))):
        b.loft([ring(y - .035, z, w, h), ring(y + .035, z, w * 1.02, h * 1.01)], PLASTIC, c, caps=False, out=(0, y, z))
    b.box((0, -.93, 1.04), (.24, .22, .05), PLASTIC, YELLOW, bevel=.02)


def _sacks(a, y0, y1, z0, X, seed):
    """Jute and flour sacks in two layers. Fixed seed: the load is the same in every build."""
    rnd = random.Random(seed)
    cols = [hexc(c) for c in ("B79A6A", "A98B5C", "D9D4C6", "C6B07E")]
    a.core = True
    n = 3
    for layer in (0, 1):
        for i in range(n - layer):
            for s in ((-1, 1) if layer == 0 else (-.35, .55)):
                y, w, d = y0 + (y1 - y0) * (i + .5 + layer * .5) / n, X * .97, (y1 - y0) / n * 1.02
                m = a.mark()        # a filled sack: flat below, swollen in the middle, sewn shut at both ends
                a.loft([[Vector((k * w / 2, q.x * d, q.z)) for q in section(0, 0, 1, h, 2.6, 8)] for k, h in ((-1, .07), (-.86, .17), (-.3, .225), (.35, .22), (.88, .165), (1, .06))],
                       PLASTIC, cols[rnd.randrange(4)])
                a.transform(m, Matrix.Translation((s * X * .5 + rnd.uniform(-.02, .02), y, z0 + .11 + layer * .19)) @ Matrix.Rotation(math.radians(rnd.uniform(-8, 8)), 4, 'Z')
                            @ Matrix.Rotation(math.radians(rnd.uniform(-4, 4)), 4, 'Y'))
    a.core = False


def donkey_cart():
    v = Vehicle("donkey_cart", .8, .5)
    b = v.part("Body")
    y0, y1, zd, X, R = -.12, 1.85, .72, .625, .30
    wood = [hexc(c) for c in ("7A5636", "8A6542", "6B4A2E", "80603F")]
    b.core = True
    for i in range(5):
        b.box((-X + (i + .5) * 2 * X / 5, (y0 + y1) / 2, zd - .02), (2 * X / 5 - .008, y1 - y0, .04), PLASTIC, wood[i % 4])
    for s in (-1, 1):
        b.box((s * (X - .03), (y0 + y1) / 2, zd - .075), (.07, y1 - y0, .08), PAINT)
        b.tube([(s * .44, .35, zd - .10), (s * .40, -.25, zd - .06), (s * .27, -1.05, .80), (s * .235, -1.36, .84)], [.032, .032, .028, .022], PLASTIC, wood[0], n=5)
    b.core = False
    for y in (.0, .95, 1.78):
        b.box((0, y, zd - .08), (2 * X - .1, .07, .07), PLASTIC, wood[2])
    for s in (-1, 1):
        x = s * (X + .006)
        for ya, yb in ((y0, .54), (.54, 1.20), (1.20, y1)):
            a, c = (ya, yb) if s > 0 else (yb, ya)
            b.art((x, a, zd - .112), (x, c, zd - .112), (x, c, zd - .038), (x, a, zd - .038), "border_floral", (0, ya, zd), rect=(0, 0, .75, 1))
        b.box((s * .42, .95, .50), (.07, .60, .05), METAL, IRON)
        b.box((s * .42, .95, .58), (.06, .10, .12), METAL, IRON)
        b.tube([(s * .20, -.95, 1.02), (s * .275, -.94, .82)], .010, PLASTIC, BLACK, n=3)
        v.part("Lights_Rear").box((s * .50, y1 + .008, zd - .075), (.07, .014, .06), TAIL)       # reflectors
    b.cyl((-.52, .95, R), (.52, .95, R), .035, METAL, STEEL, n=6)
    b.box((0, .95, .40), (.72, .10, .12), METAL, IRON)
    _donkey(b)
    for n, x, y in (("Leg_FL", .105, -1.17), ("Leg_FR", -.105, -1.17), ("Leg_RL", .105, -.57), ("Leg_RR", -.105, -.57)):
        a = v.part(n, (x, y, .72))
        _leg(a)
        a.transform((0, 0), Matrix.Translation((x, y, .72)))
    _sacks(v.part("Load_Cargo"), .55, 1.80, zd, .56, 1843)
    for s, q in ((1, "L"), (-1, "R")):
        W.place(v, f"Wheel_R{q}", (s * .56, .95, R), R, .15, lambda a, s=s: W.steel(a, R, .15, .18, s, 14, hexc("B8482C"), STEEL, 5), "Wheel_Left" if s > 0 else "Wheel_Right")
    v.lod_rim = hexc("B8482C")
    v.empty("Seat_Driver", (-.22, .12, .76))
    v.empty("Seat_Passenger", (.26, .12, .76))
    v.empty("Door_Driver", (-1.15, .10, 0))
    v.empty("Cam_Hood", (0, .05, 1.70))
    v.empty("Exhaust", (0, 1.9, .3))
    return v



