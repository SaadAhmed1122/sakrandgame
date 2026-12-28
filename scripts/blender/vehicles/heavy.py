"""Decorated cargo truck and highway coach."""
import math

from mathutils import Matrix, Vector

import wheels as W
from bikes import lamp_unit, two_faced
from art_cells import uv
from carbody import Lower, greenhouse, plate
from cars import handle, lamp, with_glass, wipers
from finish import Vehicle
from vlib import (AMBER, ART, BLACK, CHROME, DARK, GLASS, GREY, HEAD, IRON, METAL, PAINT, PLASTIC, RUBBER, STEEL, TAIL,
                  WHITE, cable_chain, curve, ellipse, hexc, lerp, rrect)

GOLD = hexc("F4B914")
CRIM = hexc("B3161B")
GREEN = hexc("0F7F3F")
STRIPE = hexc("F4B815")      # cab band: left out of the far LOD


def tandem(v, x, ys, R, w, fn):
    """FL FR, ML MR, RL RR from front to rear; fn(acc, side, axle)."""
    for (n, y) in zip("FMR", ys):
        for s, q in ((1, "L"), (-1, "R")):
            k = "Front" if n == "F" else "Rear"
            hub = (s * (x[0] if n == "F" else x[1]), y, R)
            W.place(v, f"Wheel_{n}{q}", hub, R, w[0] if n == "F" else w[1], lambda a, s=s, n=n: fn(a, s, n), f"Wheel_{k}_{q}")


def _cab(v, b, g, yo):
    """Cab over engine, built around y = 0 and moved to yo."""
    m = b.mark()
    mg = g.mark()
    L, yf, R = 1.95, -.085, .50
    b.core = g.core = True

    def paint(k, r, c):
        return (PLASTIC, hexc("20201F")) if r < 1 else (PLASTIC, STRIPE) if r == 4 else (PAINT, WHITE)
    lo = Lower(b, L=L, W=2.36, nose=.24, tail=.10, p=4.5, pr=6, barrel=.01, flare=.02, z0=lambda y: .66, S=lambda y: 1.78,
               crown=lambda y: .01, side=curve([(0, -.03), (.1, 0), (1, -.02)]), front=curve([(0, -.04), (.1, 0), (.6, -.01), (1, -.06)]),
               rear=lambda t: 0, arches=[(yf, R, .60)], ys=[.62, .8], rows=(0, .08, .40, .88, .95, 1), mat_fn=paint, nn=5, na=8)
    greenhouse(b, g, front=(-.86, -.70, 1.04, .98, .06), rear=(.94, .92, 1.08, 1.02, .01),
               sides=[(-.70, -.58, 'g'), (.46, .44, 'p'), (.86, .84, 'p')], xb=lambda y: 1.13, xt=lambda y: 1.06,
               zb=lambda x, y: 1.765, zr=lambda y: 2.62, crown=.03, drop=.06, bow_side=.012, bow=.02, rows=(0, .10, .50, .90), nn=4)
    b.core = g.core = False
    s = b.surface()
    # carved door, grille, painted eyes and flowers
    b.patch(s, 'L', [(-.62, 1.13), (.50, 1.13), (.50, 1.67), (-.62, 1.67)], ART, off=.008, uvcell="door")
    b.ribbon(s, 'L', [(-.65, 1.76), (-.65, 1.10), (.53, 1.10), (.53, 1.76)], .014)
    handle(b, s, .36, 1.70, .16, METAL, CHROME)
    b.patch(s, 'F', [(0, 1.02), (.62, 1.02), (.62, 1.42), (0, 1.42)], PLASTIC, BLACK)
    for i in range(5):
        b.ribbon(s, 'F', [(0, 1.06 + i * .08), (.60, 1.06 + i * .08)], .035, METAL, CHROME, off=.014)
    b.patch(s, 'F', [(.16, 1.46), (.62, 1.46), (.62, 1.65), (.16, 1.65)], ART, off=.008, uvcell="eyes")
    b.patch(s, 'F', ellipse(.86, 1.42, .16, .16, 10), ART, off=.008, uvcell="rosette")
    m2 = v.part("Lights_Front").mark()
    b.patch(s, 'F', [(.68, .93), (1.05, .93), (1.05, 1.24), (.68, 1.24)], PLASTIC, GOLD, off=.006)
    y = s.proj('F', .86, 1.08)[0].y
    lamp_unit(v, b, (.86, y - .03, 1.085), .115, .06, n=10)
    b.box((1.10, -.90, .985), (.07, .05, .10), PLASTIC, AMBER)
    # mirrors on tall arms
    b.tube([(1.10, -.74, 1.86), (1.32, -.86, 1.92), (1.32, -.86, 2.42), (1.08, -.64, 2.46)], .013, METAL, CHROME, n=4)
    b.box((1.33, -.875, 2.16), (.17, .04, .36), PLASTIC, CRIM)
    b.add([(1.26, -.852, 2.0), (1.40, -.852, 2.0), (1.40, -.852, 2.32), (1.26, -.852, 2.32)], [[0, 1, 2, 3]], GLASS, out=(1.33, -2, 2.1))
    b.mirror(m)
    g.mirror(mg)
    v.part("Lights_Front").mirror(m2)
    fl = with_glass(b, g)
    b.ribbon(fl, 'F', [(0, 1.84), (0, 2.52)], .035, PLASTIC, BLACK, off=.012)
    wipers(b, fl, [(.12, 1.87, .62, 1.93), (-.86, 1.87, -.36, 1.93)], 'F')
    for a, k in ((b, m), (g, mg), (v.part("Lights_Front"), m2)):
        a.transform(k, Matrix.Translation(Vector((0, yo, 0))))
    return lo


def _crown(b, y0, y1, zb):
    """Taj: lobed painted board leaning over the windscreen with side wings."""
    n = 12
    xs = [lerp(-1.25, 1.25, i / n) for i in range(n + 1)]
    top = [.62, .74, .70, .86, .84, 1.02, 1.16]
    top = top + top[-2::-1]
    H = 1.16
    lean = .16

    def pt(i, t, back):
        h = top[i] * t
        return Vector((xs[i], y0 - lean * h + (.07 if back else 0), zb + h))
    b.core = True
    for back in (0, 1):
        verts, faces, uvs = [], [], []
        for i in range(n + 1):
            verts += [pt(i, 0, back), pt(i, 1, back)]
        for i in range(n):
            faces.append([2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1])
            s0, s1 = i / n, (i + 1) / n
            uvs.append([uv("mirrorwork" if back else "crown", *q) for q in ((s0, 0), (s1, 0), (s1, top[i + 1] / H), (s0, top[i] / H))])
        b.add(verts, faces, ART, WHITE, uvs, out=(0, y0 + (-9 if back else 9), zb))
    b.grid([[pt(i, 1, 0) for i in range(n + 1)], [pt(i, 1, 1) for i in range(n + 1)]], PLASTIC, GOLD, out=(0, y0, zb))
    for s in (-1, 1):
        for q in (0, 1):        # wings over the doors, painted on both faces
            x = s * (1.25 - .05 * q)
            p = [(x, y0, zb), (x, y1, zb), (x, y1, zb + .42), (x, y0, zb + .60)]
            if (s > 0) == (q == 1):
                p = [p[1], p[0], p[3], p[2]]
            b.art(*p, "border_mirror" if q else "border_floral", (x + (1 if q else -1) * s * 9, y0, zb), rect=(0, 0, .55, 1))
        b.add([(s * 1.25, y0, zb + .60), (s * 1.25, y1, zb + .42), (s * 1.20, y1, zb + .42), (s * 1.20, y0, zb + .60)], [[0, 1, 2, 3]], PLASTIC, GOLD,
              out=(s, y0, 0))
    b.box((0, (y0 + y1) / 2, zb + .0), (2.48, y1 - y0, .05), PLASTIC, CRIM)
    b.core = False
    for i in range(0, n + 1, 2):      # finials with pennant colours
        p = pt(i, 1, 0) + Vector((0, .03, 0))
        b.cyl(p, p + Vector((0, 0, .11)), .035, METAL, CHROME, r1=.004, n=5, caps=False)
    # painted visor with fringe
    b.art((-1.12, y0 - .30, zb - .20), (1.12, y0 - .30, zb - .20), (1.20, y0 + .02, zb), (-1.20, y0 + .02, zb), "border_geo", (0, y0 + 5, zb - 5))
    b.art((1.12, y0 - .296, zb - .206), (-1.12, y0 - .296, zb - .206), (-1.20, y0 + .02, zb - .01), (1.20, y0 + .02, zb - .01), "border_floral", (0, y0 - 5, zb + 5))
    two_faced(b, (-1.12, y0 - .30, zb - .33), (1.12, y0 - .30, zb - .33), (1.12, y0 - .30, zb - .20), (-1.12, y0 - .30, zb - .20), "border_scallop", (0, -1, 0))


def _cargo(b, y0, y1, zf, zt):
    """Painted cargo body with posts, borders, pictures and a tarpaulin load."""
    X = 1.22
    b.core = True
    b.box((0, (y0 + y1) / 2, (zf + zt) / 2), (2 * X - .02, y1 - y0, zt - zf), PLASTIC, CRIM)
    n, cells = 5, ("peacock", "landscape", "partridge", "bouquet", "peacock")
    for s in (-1, 1):
        def side(ya, yb, za, zb, cell, rect=(0, 0, 1, 1), x=X):
            a, c = (ya, yb) if s > 0 else (yb, ya)
            b.art((s * x, a, za), (s * x, c, za), (s * x, c, zb), (s * x, a, zb), cell, (0, (ya + yb) / 2, za), rect=rect)
        w = (y1 - y0) / n
        for i in range(n):
            side(y0 + i * w + .07, y0 + (i + 1) * w - .07, zf + .32, zt - .30, cells[i])
        for a, c in ((0, .5), (.5, 1)):
            ya, yb = lerp(y0, y1, a), lerp(y0, y1, c)
            side(ya, yb, zf + .02, zf + .27, "border_floral", (0, 0, 1, 1), X + .006)
            side(ya, yb, zt - .26, zt - .01, "border_mirror", (0, 0, 1, 1), X + .006)
        b.core = False
        for i in range(n + 1):
            y = min(max(y0 + i * w, y0 + .05), y1 - .05)
            b.box((s * (X + .015), y, (zf + zt) / 2), (.05, .10, zt - zf + .04), PLASTIC, (GOLD, GREEN)[i % 2])
        for z in (zf - .01, zt + .01):
            b.box((s * (X + .015), (y0 + y1) / 2, z), (.07, y1 - y0 + .04, .06), PLASTIC, GOLD)
        # skirt with geometric border between cab and rear axles
        side(y0 + .05, y0 + 2.55, zf - .32, zf - .05, "border_geo", (0, 0, 1, 1), X - .02)
        b.core = True
    # rear door
    b.art((X - .03, y1 + .012, zf + .05), (-X + .03, y1 + .012, zf + .05), (-X + .03, y1 + .012, zt - .32), (X - .03, y1 + .012, zt - .32), "tailgate", (0, 0, zf))
    b.art((X - .03, y1 + .012, zt - .30), (-X + .03, y1 + .012, zt - .30), (-X + .03, y1 + .012, zt - .02), (X - .03, y1 + .012, zt - .02), "border_mirror", (0, 0, zf))
    # tarpaulin over the load
    P = []
    for i in range(8):
        t = i / 7
        y = lerp(y0 + .02, y1 - .02, t)
        e = (1 - abs(2 * t - 1) ** 5)
        P.append([Vector((x * X, y + .05 * math.sin(3 * x + i), zt - .03 + (.10 + .42 * e) * (1 - abs(x) ** 3.2) + .035 * math.sin(i * 2.3 + x * 4) * (1 - abs(x))))
                  for x in (-1, -.72, -.38, 0, .38, .72, 1)])
    P[0] = [Vector((p.x, y0 + .02, zt - .03)) for p in P[0]]
    P[-1] = [Vector((p.x, y1 - .02, zt - .03)) for p in P[-1]]
    b.grid(P, PLASTIC, hexc("4F5B3A"), out=(0, 0, 0))
    b.core = False
    for i in range(1, 7):
        b.tube([p + Vector((0, 0, .012)) for p in P[i]], .012, PLASTIC, hexc("D8C79A"), n=3, caps=False)


def truck():
    v = Vehicle("truck", 1.0, .40)
    b, g = v.part("Body"), v.part("Glass")
    yo, R = -3.13, .50
    yf, ym, yr = yo - .085, 1.62, 2.76
    v.far_plain.add(STRIPE)
    _cab(v, b, g, yo)
    _crown(b, -4.12, -2.24, 2.62)
    y0, y1, zf, zt = -2.02, 4.10, 1.22, 2.92
    _cargo(b, y0, y1, zf, zt)
    # bumper with name board, chains and tassels
    b.core = True
    b.box((0, -4.18, .74), (2.40, .16, .34), PLASTIC, CRIM, bevel=.03)
    b.art((-.62, -4.267, .60), (.62, -4.267, .60), (.62, -4.267, .885), (-.62, -4.267, .885), "bumper", (0, 0, .7))
    b.core = False
    for s in (-1, 1):
        a, c = (.66, 1.15) if s > 0 else (-1.15, -.66)
        b.art((a, -4.267, .62), (c, -4.267, .62), (c, -4.267, .86), (a, -4.267, .86), "border_mirror", (0, 0, .7), rect=(0, 0, .5, 1))
        for i in range(6):
            x = s * (.10 + i * .20)
            cable_chain(b, (x, -4.24, .57), (x, -4.24, .30), 0, 4, .024)
            b.cyl((x, -4.24, .30), (x, -4.24, .22), .014, PLASTIC, (GOLD, CRIM, GREEN)[i % 3], r1=.042, n=4, caps=False)
    # chassis, tank, boxes, mudguards, flaps
    for s in (-1, 1):
        b.box((s * .42, .4, .98), (.10, 7.4, .20), METAL, IRON)
        b.box((s * .80, -.35, .72), (.62, .95, .44), METAL, (.30, .31, .33) if s > 0 else IRON, bevel=.05 if s > 0 else 0)
        b.box((s * .92, (ym + yr) / 2, 1.10), (.60, 2.25, .035), PLASTIC, BLACK)
        for y in (ym - .66, yr + .66):
            xa, xb = (.66, 1.18) if s > 0 else (-1.18, -.66)
            b.art((xb, y + .02, .22), (xa, y + .02, .22), (xa, y + .02, 1.10), (xb, y + .02, 1.10), "mudflap", (0, y - 5, .6))
            b.add([(xa, y + .01, .22), (xb, y + .01, .22), (xb, y + .01, 1.1), (xa, y + .01, 1.1)], [[0, 1, 2, 3]], RUBBER, BLACK, out=(0, y + 5, .6))
        cable_chain(b, (s * .2, 4.16, 1.14), (s * 1.0, 4.16, 1.14), .16, 7, .018)
        b.box((s * .95, 4.12, .93), (.34, .06, .16), PLASTIC, BLACK)
        v.part("Lights_Rear").box((s * .95, 4.155, .93), (.28, .03, .11), TAIL)
    for y in (ym, yr):
        b.box((0, y, .50), (1.6, .14, .14), METAL, IRON)
        b.ball((0, y, .50), .20, METAL, IRON, n=7, m=4)
    b.box((0, 4.06, .80), (2.2, .10, .12), PLASTIC, GOLD)
    b.box((0, yf, .80), (1.0, 1.2, .5), DARK)
    plate(b, (0, 4.125, .80), "plate_truck", .44, 1)
    b.cyl((-.78, 3.2, .60), (-.78, 4.05, .58), .045, METAL, STEEL, n=6)

    def wheel(a, s, n):
        W.lorry(a, R, .28 if n == "F" else .56, .29, s, n != "F", 20)
    tandem(v, (.99, .90), (yf, ym, yr), R, (.28, .56), wheel)
    v.lod_rim = CRIM
    v.empty("Seat_Driver", (-.62, -3.05, 1.70))
    v.empty("Seat_Passenger", (.62, -3.05, 1.70))
    v.empty("Door_Driver", (-1.85, -3.10, 0))
    v.empty("Cam_Hood", (0, -4.35, 2.15))
    v.empty("Exhaust", (-.78, 4.10, .58))
    return v


def bus():
    v = Vehicle("bus", 1.0, .40)
    b, g = v.part("Body"), v.part("Glass")
    L, Wd, R = 11.0, 2.5, .48
    yf, ym, yr = -3.55, 2.35, 3.58
    side = curve([(0, -.03), (.08, 0), (1, -.004)])
    b.core = g.core = True

    def paint(k, r, c):
        return (PLASTIC, hexc("20201F")) if r < 1 else (PAINT, WHITE)
    lo = Lower(b, L=L, W=Wd - .02, nose=.42, tail=.22, p=3.6, pr=5, barrel=.01, flare=.015, z0=lambda y: .36, S=lambda y: 1.52,
               crown=lambda y: .0, side=side, front=curve([(0, -.10), (.12, 0), (.5, .0), (1, -.06)]), rear=curve([(0, -.06), (.1, 0), (1, -.03)]),
               arches=[(yf, R, .57), (ym, R, .57), (yr, R, .57)], ys=[-2.2, 0], rows=(0, .09, .55, 1), mat_fn=paint, nn=6, na=6)
    lo.lid(-9, -5.0)
    sides = [(-5.04, -4.72, 'g'), (-4.10, -4.02, 'p')]
    n, a0, a1 = 7, -4.0, 4.55
    w = (a1 - a0) / n
    for i in range(n):
        sides += [(a0 + i * w, a0 + i * w, 'g'), (a0 + (i + 1) * w - .09, a0 + (i + 1) * w - .09, 'p')]
    sides += [(5.24, 5.16, 'p')]
    greenhouse(b, g, front=(-5.28, -4.86, 1.05, 1.0, .12), rear=(5.40, 5.30, 1.08, 1.02, .04), sides=sides,
               xb=lambda y: lo.half(y) - .012, xt=lambda y: 1.14, zb=lambda x, y: 1.51, zr=lambda y: 2.98, crown=.05, drop=.13,
               bow_side=.02, bow=.05, rows=(0, .07, .84), nn=5)
    b.core = g.core = False
    v.far.box((.55, .1, 2.05), (1.1, 9.4, 1.1), PLASTIC, (.02, .025, .03))      # keeps gaps behind the pillars dark
    s, fl = b.surface(), with_glass(b, g)
    # painted band along the side, borders, doors, hatches
    for a, c in ((-4.95, -1.70), (-1.70, 1.55), (1.55, 4.80)):
        b.patch(s, 'L', [(a, .93), (c, .93), (c, 1.49), (a, 1.49)], ART, off=.006, uvcell="bus_band")
    v.far.art(*[(1.27, y, z) for y, z in ((-4.95, .93), (4.80, .93), (4.80, 1.49), (-4.95, 1.49))], "bus_band", (0, 0, 1.2))
    b.ribbon(fl, 'L', [(-4.6, 2.80), (4.9, 2.80)], .10, PLASTIC, CRIM)
    b.ribbon(s, 'L', [(-4.60, .42), (-4.60, 1.52)], .014, DARK)
    for y in (-2.75, -1.5, -.25, 1.0):
        b.ribbon(s, 'L', [(y, .45), (y, .92)], .012, DARK)
    b.ribbon(s, 'L', [(-2.75, .915), (1.0, .915)], .012, DARK)
    # front: grille, lamps, name board
    b.patch(s, 'F', [(0, .86), (.62, .86), (.62, 1.12), (0, 1.12)], PLASTIC, BLACK)
    for z in (.92, .99, 1.06):
        b.ribbon(s, 'F', [(0, z), (.60, z)], .03, METAL, CHROME, off=.012)
    lamp(v, s, 'F', rrect(.86, .98, .34, .22, .05, 1), HEAD, .015, 1.12)
    b.patch(s, 'F', [(.70, .72), (1.02, .72), (1.02, .80), (.70, .80)], PLASTIC, AMBER, off=.006)
    b.patch(s, 'F', [(0, 1.20), (.95, 1.20), (.95, 1.42), (0, 1.42)], ART, off=.006, uvcell="border_floral", part=(0, .5625))
    lamp(v, s, 'B', rrect(.98, .98, .20, .50, 0), TAIL, .01, 1.1)
    b.patch(s, 'B', [(0, .60), (.80, .60), (.80, 1.16), (0, 1.16)], PLASTIC, BLACK)
    for z in (.70, .82, .94, 1.06):
        b.ribbon(s, 'B', [(0, z), (.78, z)], .03, METAL, GREY, off=.010)
    b.ribbon(s, 'B', [(0, 1.38), (1.02, 1.38)], .16, PLASTIC, CRIM)
    # mirrors on arms, roof rack
    b.tube([(1.02, -5.10, 2.72), (1.22, -5.42, 2.66), (1.26, -5.46, 2.50)], .022, PLASTIC, BLACK, n=4)
    b.box((1.26, -5.46, 2.28), (.17, .10, .44), PLASTIC, BLACK)
    b.tube([(0, -2.6, 3.24), (1.00, -2.6, 3.24), (1.00, 4.6, 3.24), (0, 4.6, 3.24)], .018, METAL, CHROME, n=3, caps=False)
    b.cyl((1.00, -2.6, 3.10), (1.00, 4.6, 3.10), .014, METAL, CHROME, n=3, caps=False)
    for i in range(5):
        b.cyl((1.00, -2.6 + i * 1.8, 2.94), (1.00, -2.6 + i * 1.8, 3.25), .014, METAL, CHROME, n=3, caps=False)
    b.mirror((0, 0))
    for p in (g, v.part("Lights_Front"), v.part("Lights_Rear"), v.far):
        p.mirror((0, 0))
    for x in (.55, .90):
        b.tube([(x, 5.50, .95), (x, 5.44, 2.9), (x, 5.10, 3.22)], .016, METAL, CHROME, n=3, caps=False)
    for i in range(7):
        z = 1.1 + i * .28
        b.cyl((.55, 5.50 - (z - .95) * .03, z), (.90, 5.50 - (z - .95) * .03, z), .012, METAL, CHROME, n=3, caps=False)
    # luggage on the rack
    for x, y, sx, sy, h, c in ((-.3, -1.7, 1.2, 1.3, .26, "8E1C22"), (.45, -.4, .8, .9, .22, "1F4E8C"), (-.45, .1, .9, 1.0, .30, "C9A25A"),
                               (.2, 1.6, 1.4, 1.3, .27, "3F6B3A"), (-.2, 3.3, 1.3, 1.5, .24, "B8762A")):
        b.box((x, y, 3.02 + h / 2), (sx, sy, h), PLASTIC, hexc(c), bevel=.05 if h > .25 else 0)
        if sx > 1:
            v.far.box((x, y, 3.0 + h / 2), (sx, sy, h), PLASTIC, hexc(c))
    fl = with_glass(b, g)
    b.ribbon(fl, 'F', [(0, 1.62), (0, 2.70)], .03, PLASTIC, BLACK, off=.012)
    b.patch(fl, 'F', [(-.62, 2.52), (.62, 2.52), (.62, 2.80), (-.62, 2.80)], ART, off=.014, uvcell="bumper")
    wipers(b, fl, [(.15, 1.63, .80, 1.72), (-.80, 1.63, -.15, 1.72)], 'F')
    plate(b, (0, s.proj('F', 0, .62)[0].y - .012, .63), "plate_bus", .46)
    plate(b, (0, s.proj('B', 0, .50)[0].y + .012, .50), "plate_bus", .46, 1)
    b.box((0, -.6, .42), (1.7, 5.0, .14), DARK)
    b.box((0, 0, .60), (1.2, 10.4, .12), DARK)
    b.cyl((-.8, 5.0, .34), (-.8, 5.46, .33), .045, METAL, STEEL, n=6)

    def wheel(a, s_, n_):
        W.lorry(a, R, .27 if n_ == "F" else .50, .285, s_, n_ != "F", 16, hexc("C9CBCE"), hexc("C9CBCE"))
    tandem(v, (1.08, .97), (yf, ym, yr), R, (.27, .50), wheel)
    v.empty("Seat_Driver", (-.70, -4.55, 1.52))
    v.empty("Seat_Passenger", (.60, -3.40, 1.45))
    v.empty("Door_Driver", (-1.85, -4.75, 0))
    v.empty("Cam_Hood", (0, -5.62, 2.05))
    v.empty("Exhaust", (-.8, 5.50, .33))
    return v

