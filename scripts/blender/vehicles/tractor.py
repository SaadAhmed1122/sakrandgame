"""Farm tractor and its sugarcane trolley (two files, joined at the Hitch empties)."""
import math
import random

from mathutils import Vector

import wheels as W
from bikes import lamp_unit, two_faced
from carbody import plate, seat, steering_wheel
from finish import Vehicle
from vlib import (AMBER, BLACK, CHROME, GLASS, IRON, METAL, PAINT, PLASTIC, RUBBER, STEEL, TAIL, WHITE, cable_chain, curve,
                  hexc, lerp)

HITCH_Z = .52


def _hood(b, v):
    """Bonnet: rounded box sections, grille, side vents."""
    b.core = True

    def ring(y, w, z0, z1, r):
        h = [(w, z0), (w * 1.01, lerp(z0, z1, .55)), (w * .97, z1 - r), (w * .80, z1 - r * .25), (w * .42, z1)]
        return [Vector((x, y, z)) for x, z in h] + [Vector((-x, y, z)) for x, z in h[::-1]]
    b.loft([ring(-1.72, .245, .84, 1.26, .10), ring(-1.66, .275, .80, 1.32, .10), ring(-1.30, .290, .80, 1.37, .10),
            ring(-.70, .300, .82, 1.41, .10), ring(-.24, .310, .84, 1.43, .10)], PAINT)
    b.core = False
    s = b.surface()
    m = b.mark()
    b.patch(s, 'F', [(0, .87), (.19, .87), (.21, 1.0), (.19, 1.22), (0, 1.22)], PLASTIC, BLACK)
    for i in range(4):
        b.ribbon(s, 'F', [(0, .92 + i * .085), (.18, .92 + i * .085)], .018, METAL, CHROME, off=.012)
    b.patch(s, 'L', [(-1.55, .92), (-1.02, .92), (-1.02, 1.16), (-1.55, 1.16)], PLASTIC, BLACK)
    for i in range(3):
        b.ribbon(s, 'L', [(-1.53, .98 + i * .06), (-1.04, .98 + i * .06)], .022, METAL, STEEL, off=.012)
    b.ribbon(s, 'L', [(-.92, 1.10), (-.28, 1.12)], .075, PLASTIC, WHITE, off=.006)
    b.ribbon(s, 'L', [(-.90, 1.055), (-.28, 1.075)], .022, PLASTIC, BLACK, off=.008)
    b.mirror(m)
    for x in (-1, 1):
        b.box((x * .345, -1.60, 1.10), (.05, .06, .04), METAL, IRON)
        lamp_unit(v, b, (x * .405, -1.66, 1.10), .072, .08, (PLASTIC, BLACK), n=8)


def _fender(b, s, hub, R):
    """Flat-topped wheel arch with an inner wall, painted, amber lamp on top."""
    prof = [(-.62, .52), (-.60, .80), (-.42, .98), (.10, 1.04), (.45, .93), (.66, .66)]
    P = [[Vector((s * x, hub[1] + y, .64 + z - .13)) for y, z in prof] for x in ((.52, .96) if s > 0 else (.96, .52))]
    b.core = True
    b.slab(P, .02, PAINT, WHITE)
    b.core = False
    xi = s * .525
    pts = [(xi, hub[1] + y, .64 + z - .14) for y, z in prof] + [(xi, hub[1] + .66, .62), (xi, hub[1] - .62, .62)]
    for q in (0, 1):
        b.add([(x + s * .008 * q, y, z) for x, y, z in pts], [list(range(len(pts)))], PAINT, WHITE, out=(xi + (s if q == 0 else -s), hub[1], 1))
    b.box((s * .90, hub[1] - .50, 1.40), (.07, .05, .09), PLASTIC, AMBER)


def tractor():
    v = Vehicle("tractor_trolley", 1.1, .5)
    b, g = v.part("Body"), v.part("Glass")
    yf, yr, Rf, Rr = -1.28, .84, .38, .72
    _hood(b, v)
    # engine, gearbox, axles
    b.core = True
    b.box((0, -.92, .68), (.40, 1.30, .36), METAL, IRON, bevel=.03)
    b.box((0, .28, .72), (.44, 1.50, .44), METAL, (.13, .13, .135), bevel=.04)
    b.core = False
    b.box((0, yr, Rr), (1.20, .26, .26), METAL, (.13, .13, .135), bevel=.05)
    b.box((0, yf, .44), (1.25, .12, .12), METAL, IRON)
    b.box((0, yf, .56), (.18, .30, .20), METAL, IRON)
    for s in (-1, 1):
        b.cyl((s * .60, yf, .30), (s * .60, yf, .56), .045, METAL, IRON, n=6)
        b.box((s * .235, -.86, .74), (.07, .55, .12), METAL, (.25, .25, .26))
        b.box((s * .36, .02, .53), (.32, .50, .03), METAL, IRON)       # footplate
        b.cyl((s * .33, .24, .53), (s * .33, .24, .40), .02, METAL, IRON, n=4)
        _fender(b, s, (s * .76, yr, Rr), Rr)
    b.cyl((.24, -.95, .82), (.34, -.95, .95), .03, METAL, IRON, n=6, caps=False)
    b.cyl((.355, -.95, .92), (.355, -.95, 1.52), .045, METAL, (.10, .09, .085), n=8)
    b.cyl((.355, -.95, 1.52), (.355, -.93, 1.86), .024, METAL, STEEL, n=7)
    b.cyl((-.16, -1.05, 1.36), (-.16, -1.05, 1.58), .055, PLASTIC, BLACK, n=8)
    # driver's place
    b.box((0, -.17, 1.12), (.50, .16, .62), PLASTIC, BLACK, bevel=.03)
    b.box((0, -.10, 1.40), (.40, .12, .09), PLASTIC, (.05, .05, .055))
    g.add([(-.15, -.036, 1.375), (.15, -.036, 1.375), (.15, -.036, 1.43), (-.15, -.036, 1.43)], [[0, 1, 2, 3]], GLASS, out=(0, -1, 1.4))
    steering_wheel(b, (0, .14, 1.42), .20, 62)
    seat(b, 0, .66, 1.12, .48, (.03, .03, .033), .36, 10, .44)
    for x in (-.16, .12):
        b.cyl((x, .20, .92), (x * 1.3, .28, 1.22), .011, METAL, CHROME, n=4)
        b.ball((x * 1.3, .28, 1.24), .026, PLASTIC, BLACK, n=5, m=3)
    # canopy with fringe
    b.core = True
    P = [[Vector((x, y, 2.36 - .10 * (abs(x) / .60) ** 2.2 - .05 * ((y - .52) / .78) ** 2)) for x in (-.60, -.36, 0, .36, .60)] for y in (-.26, .1, .52, .95, 1.30)]
    b.slab(P, .025, PAINT, WHITE)
    b.core = False
    for s in (-1, 1):
        b.tube([(s * .55, 1.18, 1.30), (s * .55, 1.20, 2.27)], .020, METAL, IRON, n=4, caps=False)
        b.tube([(s * .30, -.20, 1.38), (s * .54, -.16, 1.66), (s * .55, -.16, 2.27)], .018, METAL, IRON, n=4, caps=False)
        two_faced(b, (s * .602, -.26, 2.09), (s * .602, 1.30, 2.09), (s * .602, 1.30, 2.225), (s * .602, -.26, 2.225), "border_scallop", (s, 0, 0))
    for y, k in ((-.262, -1), (1.302, 1)):
        two_faced(b, (-.60, y, 2.09), (.60, y, 2.09), (.60, y, 2.23), (-.60, y, 2.23), "border_scallop", (0, k, 0))
    # linkage and drawbar
    b.core = True
    b.box((0, 1.50, HITCH_Z), (.12, .62, .05), METAL, IRON)
    b.box((0, .66, .98), (.24, .28, .18), METAL, IRON)
    b.core = False
    for x in (-.55, .55):
        for y in (-.16, 1.19):
            v.far.box((x, y, 1.80), (.04, .04, .95), PLASTIC, (.05, .05, .055))
    v.far.box((0, .72, 1.25), (.46, .42, .40), PLASTIC, (.03, .03, .033))
    b.cyl((0, 1.74, HITCH_Z - .05), (0, 1.74, HITCH_Z + .13), .022, METAL, STEEL, n=6)
    for s in (-1, 1):
        b.tube([(s * .22, 1.0, .58), (s * .34, 1.62, .60)], .024, METAL, IRON, n=4)
        v.part("Lights_Rear").box((s * .74, 1.512, 1.30), (.12, .03, .07), TAIL)
        b.box((s * .74, 1.485, 1.30), (.14, .04, .09), PLASTIC, BLACK)
    plate(b, (0, 1.325, 2.02), "plate_tractor_trolley", .40, 1)
    b.box((0, 1.31, 2.02), (.41, .012, .11), PLASTIC, BLACK)
    for s, q in ((1, "L"), (-1, "R")):
        W.place(v, f"Wheel_F{q}", (s * .70, yf, Rf), Rf, .17, lambda a, s=s: W.tractor(a, Rf, .17, .20, s, 0, 18))
        W.place(v, f"Wheel_R{q}", (s * .76, yr, Rr), Rr, .36, lambda a, s=s: W.tractor(a, Rr, .36, .38, s, 13, 22))
    v.lod_rim, v.lod_inner = hexc("EDE6D2"), True
    v.empty("Seat_Driver", (0, .62, 1.22))
    v.empty("Seat_Passenger", (.80, .90, 1.63))
    v.empty("Door_Driver", (-1.30, .10, 0))
    v.empty("Cam_Hood", (0, -.30, 1.75))
    v.empty("Exhaust", (.355, -.93, 1.88))
    v.empty("Hitch", (0, 1.74, HITCH_Z))
    return v


def _cane(a):
    """Overloaded cane: a streaky mound, loose stalks around it and dry leaf trash."""
    rnd = random.Random(1853)
    cols = [hexc(c) for c in ("9A9C45", "C0A650", "7C8438", "B08D4C", "CDBB68", "84603F")]
    y0, y1, z0 = -1.62, 2.72, 1.70
    a.core = True

    n = 27

    def ring(y, k):
        """Arch of the load; neighbouring points sit high and low, which gives stalk ridges."""
        out = []
        for i in range(n):
            t = math.pi * i / (n - 1)
            q = 1 + (.022 if i % 2 else -.012)
            x = math.cos(t) * (1.13 + .04 * math.sin(3 * t + y)) * lerp(.94, 1, k) * q
            z = z0 - .28 + abs(math.sin(t)) ** .62 * (1.70 * k) * q
            out.append(Vector((x, y, z + .04 * math.sin(5 * t + 2.1 * y))))
        return out
    ks = curve([(y0, .76), (-1.0, .95), (.5, .99), (1.9, .95), (y1, .76)])
    ys = [y0, -1.0, .5, 1.9, y1]
    P = [ring(y, ks(y)) for y in ys]
    faces, col = [], []
    for i in range(len(ys) - 1):
        for j in range(n - 1):
            faces.append([i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j])
            col.append(tuple(c * (.55 + .13 * ((j * 7 + i) % 4)) for c in cols[(j * 5) % 6]))
    a.add([p for r in P for p in r], faces, "M_Crop", col, out=(0, .5, 1.2))
    for r in (P[0], P[-1]):
        mid = Vector((0, r[0].y, 2.1))
        a.add(r + [mid], [[i, (i + 1) % n, n] for i in range(n)], "M_Crop", (.055, .040, .016),
              out=(0, .5, 1.6))
    a.core = False

    def stalk(p, q, r, c):
        a.cyl(p, q, r, "M_Crop", c, n=3, caps=False)
    for i in range(58):                 # stalks lying on the skin, poking out at both ends
        t = math.pi * rnd.uniform(.03, .97)
        ya = rnd.uniform(y0 - .12, .6)
        yb = min(ya + rnd.uniform(1.8, 2.9), y1 + .08)

        def on(y, t):
            k = ks(max(y0, min(y1, y)))
            return Vector((math.cos(t) * 1.17 * lerp(.94, 1, k), y, z0 - .26 + abs(math.sin(t)) ** .62 * 1.73 * k + .02))
        stalk(on(ya, t), on(yb, t + rnd.uniform(-.14, .14)), rnd.uniform(.016, .026), cols[rnd.randrange(6)])
    for e, y in ((-1, y0), (1, y1)):    # cut ends of the stalks, stacked in rough rows
        for i in range(84):
            t, q = math.pi * rnd.uniform(.01, .99), rnd.random() ** .5 * .95
            r, h = rnd.uniform(.040, .064), rnd.uniform(.012, .05)
            p = Vector((math.cos(t) * 1.05 * q, y + e * h, z0 - .24 + math.sin(t) ** .62 * 1.26 * q))
            c = hexc(("E6DDB0", "CFC183", "B9A45C", "8F7A44")[rnd.randrange(4)])
            a.add([p + Vector((math.cos(k * 1.571 + i) * r, 0, math.sin(k * 1.571 + i) * r)) for k in range(4)], [[0, 1, 2, 3]], "M_Crop", c,
                  out=p - Vector((0, e, 0)))
    for i in range(50):                 # leaves, two-sided
        t = math.pi * rnd.uniform(.0, 1.0)
        y = rnd.uniform(y0, y1)
        k = ks(y)
        p = Vector((math.cos(t) * 1.15 * k, y, z0 - .24 + abs(math.sin(t)) ** .62 * 1.72 * k))
        d = Vector((math.cos(t) * .10, rnd.uniform(-.35, .35), -.10 - .25 * rnd.random()))
        s = d.cross(Vector((0, 0, 1))).normalized() * .024
        c = [hexc(x) for x in ("9CA653", "C9B877", "7F9140")][rnd.randrange(3)]
        tip = p + d
        for f in ([0, 1, 2], [2, 1, 0]):
            i0 = len(a.V)
            a.V += [p - s, p + s, tip]
            a.F.append([i0 + q for q in f])
            a.M.append("M_Crop")
            a.C.append(c)
            a.U.append(None)
            a.K.append(False)


def trolley():
    v = Vehicle("trolley", 1.1, .5)
    b = v.part("Body")
    R, yw = .47, .78
    y0, y1, zf, zt, X = -1.55, 2.66, 1.02, 1.66, 1.12
    # floor and low side boards, open at the top
    b.core = True
    b.box((0, (y0 + y1) / 2, zf - .03), (2 * X, y1 - y0, .06), PAINT)
    for s in (-1, 1):
        b.box((s * (X - .02), (y0 + y1) / 2, (zf + zt) / 2), (.04, y1 - y0, zt - zf), PAINT)
    for y in (y0 + .02, y1 - .02):
        b.box((0, y, (zf + zt) / 2), (2 * X, .04, zt - zf), PAINT)
    b.core = False
    w = (y1 - y0) / 3
    for s in (-1, 1):
        for i in range(3):
            ya, yb = y0 + i * w + .06, y0 + (i + 1) * w - .06
            a, c = (ya, yb) if s > 0 else (yb, ya)
            x = s * (X + .004)
            cell, za, zb = "border_floral", zf + .23, zf + .41
            b.art((x, a, za), (x, c, za), (x, c, zb), (x, a, zb), cell, (0, ya, za), rect=(0, 0, .875, 1))
            b.add([(x, a, zf + .10), (x, c, zf + .10), (x, c, zf + .14), (x, a, zf + .14)], [[0, 1, 2, 3]], PLASTIC, hexc("F4B914"), out=(0, a, zf))
            b.add([(x, a, zt - .13), (x, c, zt - .13), (x, c, zt - .09), (x, a, zt - .09)], [[0, 1, 2, 3]], PLASTIC, hexc("F4B914"), out=(0, a, zf))
        for i in range(4):
            y = min(max(y0 + i * w, y0 + .04), y1 - .04)
            b.box((s * (X + .02), y, (zf + zt) / 2 + .10), (.05, .08, zt - zf + .24), METAL, IRON)
        b.box((s * (X + .01), (y0 + y1) / 2, zt), (.06, y1 - y0, .05), METAL, IRON)
        b.box((s * .45, .55, zf - .13), (.10, 4.1, .14), METAL, IRON)
        b.tube([(s * .45, y0 + .15, zf - .15), (s * .06, -2.35, HITCH_Z), (s * .04, -2.62, HITCH_Z)], .045, METAL, IRON, n=4)
        b.box((s * .62, yw, .70), (.09, 1.0, .06), METAL, (.12, .10, .09))
        v.part("Lights_Rear").box((s * .92, y1 + .035, zf - .10), (.16, .03, .09), TAIL)
        b.box((s * .92, y1 + .005, zf - .10), (.20, .04, .13), PLASTIC, BLACK)
        cable_chain(b, (s * .15, y1 + .02, zf + .02), (s * .85, y1 + .02, zf + .02), .14, 6, .02)
        b.art(*[(s * .82 + q * .16, y1 - .10, z) for q, z in ((1, .30), (-1, .30), (-1, .94), (1, .94))], "mudflap", (0, 0, .6))
        b.add([(s * .82 + q * .16, y1 - .108, z) for q, z in ((1, .30), (-1, .30), (-1, .94), (1, .94))], [[0, 1, 2, 3]], RUBBER, BLACK, out=(0, 9, .6))
    for xa, xb, cell in ((1.08, .58, "rosette"), (.53, -.53, "eyes"), (-.58, -1.08, "rosette")):
        b.art((xa, y1 + .004, zf + .07), (xb, y1 + .004, zf + .07), (xb, y1 + .004, zt - .06), (xa, y1 + .004, zt - .06), cell, (0, 0, 1.3))
    b.box((0, yw, R), (1.5, .11, .11), METAL, IRON)
    b.core = True
    b.box((0, -2.67, HITCH_Z), (.10, .22, .05), METAL, STEEL)
    b.box((0, -2.0, .70), (.10, 1.2, .08), METAL, IRON, rot=(14, 0, 0))
    b.core = False
    b.cyl((.16, -2.30, HITCH_Z + .12), (.16, -2.30, .26), .028, METAL, STEEL, n=5)
    b.box((.16, -2.30, .26), (.14, .14, .03), METAL, IRON)
    _cane(v.part("Load_Cane"))
    for s, q in ((1, "L"), (-1, "R")):
        W.place(v, f"Wheel_T{q}", (s * .88, yw, R), R, .25, lambda a, s=s: W.lorry(a, R, .25, .26, s, False, 18, hexc("F0E8D2"), hexc("C8261E")))
    v.lod_rim, v.lod_inner = hexc("D9A08C"), True
    v.empty("Hitch", (0, -2.74, HITCH_Z))
    return v

