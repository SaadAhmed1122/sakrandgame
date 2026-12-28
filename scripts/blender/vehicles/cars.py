"""Sedan, carry van, police pickup and ambulance. Windows are opaque glossy glass, so
there is no modelled cabin; the seat empties mark where occupants sit."""
import math

from mathutils import Vector

from carbody import Lower, greenhouse, mirror_pod, plate
from finish import Vehicle
from vlib import (AMBER, ART, BLACK, CHROME, DARK, GLASS, GREY, HEAD, IRON, METAL, PAINT, PLASTIC, RUBBER, STEEL, TAIL,
                  WHITE, MATERIALS, Surface, curve, ellipse, hexc, rpoly, rrect)
import wheels as W

BLUE = hexc("12357F")
CRIMSON = hexc("C4161C")
TRIM = (.035, .035, .038)
LINE = (.02, .02, .022)


def underbody(a, yf, yr, R, L, wd, z):
    a.box((0, 0, z + .07), (wd - .82, L * .93, .12), DARK)
    a.box((0, (yf + yr) / 2, z + .05), (wd - .16, yr - yf - 2 * R - .02, .08), DARK)


def handle(a, surf, y, z, w=.17, mat=PAINT, col=WHITE):
    p, n = surf.proj('L', y, z)
    a.patch(surf, 'L', rrect(y, z - .008, w * .9, .045, 0), DARK, off=.003)
    a.box(p + n * .020, (.022, w, .024), mat, col)


def wipers(a, surf, pts, view='T'):
    for x0, y0, x1, y1 in pts:
        a.ribbon(surf, view, [(x0, y0), (x1, y1)], .018, RUBBER, BLACK, off=.012)


def with_glass(b, g):
    n = len(b.V)
    return Surface([p.copy() for p in b.V + g.V], [list(f) for f in b.F] + [[i + n for i in f] for f in g.F])


def far_quad(v, surf, view, outline, mat, uvcell=None):
    """Flat copy of a lamp or marking for the far LOD."""
    v.far.add([surf.proj(view, x, y)[0] + surf.proj(view, x, y)[1] * .03 for x, y in outline], [list(range(len(outline)))],
              PLASTIC, MATERIALS[mat][0], out=(0, 0, .5))


def far_stripe(v, surf, col, pts, h):
    """Side stripe of height h along (y, z) points, repainted for the far LOD."""
    v.far_plain.add(col)
    q = [surf.proj('L', y, z) for y, z in pts]
    v.far.grid([[p + n * .03 + Vector((0, 0, d)) for p, n in q] for d in (-h / 2, h / 2)], PAINT, col, out=(0, 0, .5))


def scaled(o, k, extra=.06):
    cx, cy = sum(p[0] for p in o) / len(o), sum(p[1] for p in o) / len(o)
    return [(cx + (x - cx) * k, cy + (y - cy) * (k + extra)) for x, y in o]


def lamp(v, surf, view, outline, mat, dome=.016, bezel=1.06, far=True):
    """Domed lens over a slightly larger dark bezel."""
    if bezel:
        v.part("Body").patch(surf, view, scaled(outline, bezel), PLASTIC, BLACK, off=.003)
    v.part("Lights_Front" if mat == HEAD else "Lights_Rear").patch(surf, view, outline, mat, off=.007, dome=dome)
    if far:
        far_quad(v, surf, view, outline, mat)


def sedan():
    v = Vehicle("sedan")
    b, g = v.part("Body"), v.part("Glass")
    L, Wd = 4.6, 1.75
    yf, yr, R = -1.38, 1.30, .318
    S = curve([(-2.3, .70), (-2.0, .775), (-1.4, .875), (-.9, .935), (0, .955), (1.2, .985), (1.8, 1.0), (2.3, .985)])
    crown = curve([(-2.3, .02), (-1.8, .055), (-.8, .04), (1.6, .02), (2.3, .02)])
    side = curve([(0, -.055), (.10, -.018), (.30, .0), (.55, .004), (.68, -.002), (.77, .014), (.85, .000), (.95, -.024), (1, -.062)])
    fr = curve([(0, -.10), (.12, -.012), (.32, .0), (.46, -.012), (.62, -.045), (.82, -.10), (.93, -.155), (1, -.215)])
    re = curve([(0, -.12), (.10, -.02), (.34, 0), (.46, -.012), (.52, -.045), (.75, -.05), (.92, -.02), (.97, -.022), (1, -.05)])
    b.core = g.core = True
    lo = Lower(b, L=L, W=Wd - .02, nose=.52, tail=.45, p=2.7, pr=3.0, barrel=.035, flare=.014,
               z0=curve([(-2.3, .21), (-1.8, .19), (1.7, .20), (2.3, .27)]), S=S, crown=crown, side=side, front=fr, rear=re,
               arches=[(yf, R, .368), (yr, R, .368)], ys=[-.86, -.45, .27, 1.72],
               rows=(0, .10, .42, .66, .77, .85, .95, 1),
               mat_fn=lambda k, r, c: (PLASTIC, TRIM) if r < 1 else (PAINT, WHITE), nn=8)
    lo.lid(-3, -.80, under=-.45)
    lo.lid(1.60, 3)
    zr = curve([(-.4, 1.345), (-.1, 1.40), (.35, 1.424), (.8, 1.405), (1.25, 1.315)])
    xt = curve([(-.3, .565), (.3, .60), (1.1, .56)])
    greenhouse(b, g, front=(-.86, -.13, .70, .525, .15), rear=(1.68, 1.07, .69, .52, .10),
               sides=[(-.60, -.02, 'g'), (.22, .30, 'p'), (.30, .37, 'g'), (.95, .86, 'p'), (.99, .90, 'g'),
                      (1.24, 1.0, 'p'), (1.58, 1.03, 'p')],
               xb=lambda y: lo.half(y) - .075, xt=xt, zb=lambda x, y: lo.top(x, y) - .02, zr=zr, crown=.03, drop=.045, bow_side=.03,
               bow=.045)
    b.core = g.core = False
    surf, full = b.surface(), with_glass(b, g)
    # shut lines and seams
    ln = .009
    b.ribbon(surf, 'L', [(-.79, .90), (-.79, .34), (-.72, .245), (.24, .245), (.27, .30), (.27, .93)], ln, DARK)
    b.ribbon(surf, 'L', [(.27, .245), (.80, .245), (.86, .33), (.98, .60), (1.03, .955)], ln, DARK)
    b.ribbon(surf, 'L', [(-2.05, .655), (-1.78, .52)], ln, DARK)
    b.ribbon(surf, 'L', [(1.69, .52), (1.80, .58), (1.92, .70)], ln, DARK)
    b.ribbon(surf, 'T', [(.0, -2.135), (.35, -2.115), (.60, -2.02), (.69, -1.7), (.74, -.92)], ln, DARK)
    b.ribbon(surf, 'B', [(0, .665), (.50, .665)], ln, DARK)
    b.ribbon(full, 'L', [(-.62, .985), (0, .995), (1.15, 1.015)], .018, METAL, CHROME, off=.004)
    handle(b, surf, .10, .845)
    handle(b, surf, .82, .86)
    # front: grille, intake, fog lamp, head lamp
    H, T = v.part("Lights_Front"), v.part("Lights_Rear")
    b.patch(surf, 'F', [(0, .555), (.24, .558), (.47, .575), (.52, .625), (.44, .655), (.22, .645), (0, .64)], PLASTIC, BLACK, off=.004)
    for z, w in ((.583, .45), (.615, .47)):
        b.ribbon(surf, 'F', [(0, z), (w * .5, z + .004), (w, z + .014)], .012, METAL, CHROME, off=.016)
    b.patch(surf, 'F', [(0, .27), (.25, .27), (.50, .27), (.56, .33), (.52, .40), (.25, .40), (0, .40)], PLASTIC, BLACK, off=.004)
    b.ribbon(surf, 'F', [(0, .335), (.52, .335)], .012, PLASTIC, GREY, off=.014)
    lamp(v, surf, 'F', [(.50, .612), (.62, .595), (.775, .625), (.815, .70), (.70, .702), (.56, .672)], HEAD, bezel=1.12)
    lamp(v, surf, 'F', ellipse(.655, .335, .040, .034, 6), HEAD, .006, 1.6, False)
    lamp(v, surf, 'B', [(.50, .765), (.79, .755), (.835, .80), (.82, .915), (.70, .905), (.50, .845)], TAIL)
    b.ribbon(surf, 'B', [(0, .845), (.48, .845)], .028, METAL, CHROME, off=.004)
    b.patch(surf, 'B', [(0, .30), (.3, .30), (.60, .32), (.60, .40), (.3, .41), (0, .41)], PLASTIC, TRIM, off=.004)
    mirror_pod(b, (.80, -.55, .985))
    for p in (b, g, H, T, v.far):
        p.mirror((0, 0))
    wipers(b, with_glass(b, g), [(.10, -.915, -.50, -.80), (.55, -.86, .02, -.84)])
    underbody(b, yf, yr, .37, L, Wd, .19)
    b.cyl((-.45, 2.05, .27), (-.45, 2.27, .265), .028, METAL, CHROME, n=6)
    plate(b, (0, surf.proj('F', 0, .47)[0].y - .012, .475), "plate_sedan", .44)
    plate(b, (0, surf.proj('B', 0, .745)[0].y + .012, .745), "plate_sedan", .44, 1)
    W.four(v, .765, yf, yr, R, .205, lambda a, s: W.alloy(a, R, .205, .205, s))
    v.empty("Seat_Driver", (-.36, .12, .57))
    v.empty("Seat_Passenger", (.36, .12, .57))
    v.empty("Door_Driver", (-1.45, -.10, 0))
    v.empty("Cam_Hood", (0, -1.05, 1.22))
    v.empty("Exhaust", (-.45, 2.29, .265))
    return v


def van():
    v = Vehicle("van")
    b, g = v.part("Body"), v.part("Glass")
    L, Wd = 3.3, 1.45
    yf, yr, R = -1.02, .90, .272
    S = curve([(-1.65, .93), (-1.5, .97), (-1.3, 1.0), (1.65, 1.0)])
    side = curve([(0, -.03), (.08, -.005), (.4, .006), (.66, .006), (.70, -.006), (.94, -.010), (1, -.02)])
    fr = curve([(0, -.05), (.06, -.005), (.22, .0), (.26, -.03), (.60, -.04), (.85, -.065), (1, -.11)])
    re = curve([(0, -.05), (.06, 0), (.20, 0), (.24, -.03), (1, -.04)])
    b.core = g.core = True
    lo = Lower(b, L=L, W=Wd - .02, nose=.20, tail=.12, p=3.4, pr=4.5, barrel=.012, flare=.012,
               z0=lambda y: .235, S=S, crown=lambda y: .02, side=side, front=fr, rear=re, arches=[(yf, R, .315), (yr, R, .315)],
               ys=[-.60, .10, .60], rows=(0, .09, .25, .45, .66, .72, 1), nn=6,
               mat_fn=lambda k, r, c: (PLASTIC, TRIM) if r < 1 or (r < 2 and abs(c.y) > 1.46) else (PAINT, WHITE))
    lo.lid(-3, -1.25, under=-.6)
    zr = curve([(-1.2, 1.80), (-.8, 1.855), (0, 1.87), (1.2, 1.86), (1.6, 1.82)])
    greenhouse(b, g, front=(-1.44, -1.16, .60, .54, .10), rear=(1.60, 1.53, .60, .55, .03),
               sides=[(-1.27, -1.07, 'g'), (-.62, -.60, 'p'), (-.55, -.53, 'g'), (.12, .12, 'p'), (.19, .19, 'g'),
                      (.80, .80, 'p'), (.88, .88, 'g'), (1.42, 1.38, 'p'), (1.53, 1.47, 'p')],
               xb=lambda y: lo.half(y) - .028, xt=lambda y: .605, zb=lambda x, y: lo.top(x, y) - .015, zr=zr, crown=.025,
               drop=.05, bow_side=.02, bow=.03, rows=(0, .07, .5, .92), nn=4)
    b.core = g.core = False
    surf, full = b.surface(), with_glass(b, g)
    ln = .008
    b.ribbon(surf, 'L', [(-1.20, 1.0), (-1.20, .75), (-1.22, .62)], ln)
    b.ribbon(surf, 'L', [(-.585, 1.0), (-.585, .26)], ln)
    b.ribbon(surf, 'L', [(.155, 1.0), (.155, .26)], ln)
    b.ribbon(surf, 'L', [(-.66, .265), (.52, .265)], ln)
    b.ribbon(surf, 'L', [(.17, .90), (1.40, .90)], .022, PLASTIC, GREY)
    b.ribbon(full, 'L', [(-.85, 1.80), (1.35, 1.80)], .014, PLASTIC, TRIM)
    handle(b, surf, -.68, .84, .11, PLASTIC, BLACK)
    handle(b, surf, .05, .84, .11, PLASTIC, BLACK)
    b.patch(surf, 'F', [(0, .60), (.36, .60), (.36, .70), (0, .70)], PLASTIC, BLACK)
    for z in (.627, .65, .673):
        b.ribbon(surf, 'F', [(0, z), (.35, z)], .009, METAL, CHROME, off=.010)
    lamp(v, surf, 'F', rrect(.485, .65, .20, .135, .02, 1), HEAD, .012, 1.12)
    b.patch(surf, 'F', rrect(.625, .65, .05, .12, 0), PLASTIC, AMBER, off=.006)
    b.ribbon(surf, 'F', [(0, .80), (.58, .80)], ln)
    b.patch(surf, 'F', [(0, .27), (.42, .27), (.42, .335), (0, .335)], DARK)
    lamp(v, surf, 'B', rrect(.60, .66, .10, .26, 0), TAIL, .008, 1.1)
    b.ribbon(surf, 'B', [(0, .50), (.53, .50), (.53, 1.0)], ln)
    b.box((.24, 1.62, .555), (.10, .02, .03), PLASTIC, BLACK)
    mirror_pod(b, (.70, -1.13, 1.06), h=.16, w=.11, mat=PLASTIC, col=BLACK, arm=.04, d=.05)
    for p in (b, g, v.part("Lights_Front"), v.part("Lights_Rear"), v.far):
        p.mirror((0, 0))
    wipers(b, with_glass(b, g), [(.08, 1.07, -.38, 1.10), (.45, 1.07, .0, 1.10)], 'F')
    underbody(b, yf, yr, .32, L, Wd, .235)
    b.cyl((-.40, 1.4, .24), (-.40, 1.63, .235), .022, METAL, STEEL, n=6)
    plate(b, (0, surf.proj('F', 0, .42)[0].y - .01, .425), "plate_van", .40)
    plate(b, (0, surf.proj('B', 0, .60)[0].y + .01, .60), "plate_van", .40, 1)
    W.four(v, .625, yf, yr, R, .155, lambda a, s: W.steel(a, R, .155, .165, s))
    v.empty("Seat_Driver", (-.32, -.72, .86))
    v.empty("Seat_Passenger", (.32, -.72, .86))
    v.empty("Door_Driver", (-1.30, -.88, 0))
    v.empty("Cam_Hood", (0, -1.60, 1.35))
    v.empty("Exhaust", (-.40, 1.65, .235))
    return v


def lightbar(v, c, w, base=.05):
    """Roof bar with a red lens on the left half and a blue one on the right."""
    a = v.part("Lightbar")
    x, y, z = c
    a.box((x, y, z + base / 2), (w * .92, .20, base), PLASTIC, BLACK)
    a.box((x, y, z + base + .045), (w * .16, .20, .09), PLASTIC, (.75, .75, .75), bevel=.012)
    for s, m in ((1, "M_BeaconRed"), (-1, "M_BeaconBlue")):
        a.box((x + s * w * .29, y, z + base + .05), (w * .41, .24, .10), m, bevel=.03, taper=(.94, .75))
        v.far.box((x + s * w * .25, y, z + base / 2 + .05), (w * .5, .22, base + .10), PLASTIC, MATERIALS[m][0])


def police_pickup():
    v = Vehicle("police_pickup")
    b, g = v.part("Body"), v.part("Glass")
    L, Wd = 5.2, 1.85
    yf, yr, R = -1.66, 1.50, .385
    S = curve([(-2.6, .97), (-2.35, 1.03), (-1.8, 1.075), (-1.1, 1.10), (0, 1.12), (.9, 1.13), (2.6, 1.13)])
    crown = curve([(-2.6, .02), (-2.0, .05), (-1.0, .045), (0, 0), (2.6, 0)])
    side = curve([(0, -.045), (.1, -.01), (.4, .004), (.62, -.002), (.68, .008), (.80, .0), (.95, -.018), (1, -.04)])
    fr = curve([(0, -.10), (.12, -.01), (.36, .0), (.42, -.035), (.62, -.045), (.9, -.075), (1, -.13)])
    re = curve([(0, -.10), (.1, -.02), (.28, -.01), (.32, -.045), (1, -.045)])

    def paint(k, r, c):
        if r < 1:
            return PLASTIC, TRIM
        if r in (3, 4) and c.y > -2.30 and c.y < 2.52:
            return PAINT, BLUE
        return PAINT, WHITE
    b.core = g.core = True
    lo = Lower(b, L=L, W=Wd - .02, nose=.34, tail=.10, p=3.2, pr=5, barrel=.02, flare=.035, z0=curve([(-2.6, .36), (-2, .33), (2, .36), (2.6, .46)]),
               S=S, crown=crown, side=side, front=fr, rear=re, arches=[(yf, R, .455), (yr, R, .455)], ys=[-1.08, -.2, .55, .95],
               rows=(0, .10, .34, .52, .66, .80, .95, 1), mat_fn=paint, nn=7)
    lo.lid(-3, -1.0, under=-.2)
    far_stripe(v, b.surface(), BLUE, [(-2.2, .845), (-1.2, .885), (2.45, .905)], .20)
    # load bed: rim, inner walls, floor, bulkhead
    ks = [k for k in range(len(lo.cols)) if lo.cols[k][1] >= .94 and lo.cols[k][1] > 0]
    outer = [lo.G[k][-1] for k in ks]
    inner = [p - Vector((lo.cols[k][2], lo.cols[k][3], 0)) * .065 for k, p in zip(ks, outer)]
    for p in inner:
        p.x = max(p.x, 0)
    low = [Vector((p.x, p.y, .74)) for p in inner]
    b.grid([outer, inner], PAINT, WHITE, out=(0, 1.8, 0))
    b.grid([inner, low], PAINT, (.62, .62, .62), out=(0, 1.8, .9), inward=True)
    y0 = outer[0].y
    b.add(low + [Vector((0, y0, .74))], [list(range(len(low) + 1))], PLASTIC, GREY, out=(0, 1.8, 0))
    b.add([(0, y0 + .01, .5), (outer[0].x, y0 + .01, .5), (outer[0].x, y0 + .01, 1.14), (0, y0 + .01, 1.14)], [[0, 1, 2, 3]], PAINT, WHITE, out=(0, y0 - 1, .9))
    zr = curve([(-.6, 1.66), (-.3, 1.72), (.2, 1.74), (.8, 1.72), (1.0, 1.69)])
    greenhouse(b, g, front=(-1.02, -.42, .73, .59, .12), rear=(.93, .83, .72, .60, .03),
               sides=[(-.80, -.31, 'g'), (-.13, -.08, 'p'), (-.05, .0, 'g'), (.66, .60, 'p'), (.84, .76, 'p')],
               xb=lambda y: lo.half(y) - .055, xt=lambda y: .65, zb=lambda x, y: lo.top(x, y) - .02, zr=zr, crown=.03, drop=.05,
               bow_side=.025, bow=.035, nn=4)
    b.core = g.core = False
    surf, full = b.surface(), with_glass(b, g)
    ln = .010
    b.ribbon(surf, 'L', [(-1.0, 1.08), (-1.0, .45), (-.94, .40), (-.10, .40), (-.09, 1.11)], ln)
    b.ribbon(surf, 'L', [(-.10, .40), (.62, .40), (.74, .60), (.74, 1.11)], ln)
    b.ribbon(surf, 'L', [(.955, 1.12), (.955, .45)], .022)
    b.ribbon(surf, 'T', [(0, -2.46), (.45, -2.44), (.70, -2.30), (.78, -1.7), (.79, -1.02)], ln)
    b.patch(surf, 'L', [(-.90, .70), (-.18, .70), (-.18, .88), (-.90, .88)], ART, off=.006, uvcell="police")
    handle(b, surf, -.22, .965, mat=PLASTIC, col=BLACK)
    handle(b, surf, .60, .965, mat=PLASTIC, col=BLACK)
    b.patch(surf, 'F', [(0, .76), (.46, .76), (.50, .93), (0, .93)], PLASTIC, BLACK)
    for z in (.80, .845, .89):
        b.ribbon(surf, 'F', [(0, z), (.48, z)], .020, METAL, CHROME, off=.012)
    b.patch(surf, 'F', [(0, .42), (.55, .42), (.60, .56), (0, .56)], PLASTIC, BLACK)
    lamp(v, surf, 'F', [(.54, .77), (.74, .77), (.84, .82), (.84, .94), (.70, .95), (.56, .93)], HEAD, .02, 1.1)
    lamp(v, surf, 'B', rrect(.80, .86, .12, .34, 0), TAIL, .01, 1.1)
    b.ribbon(surf, 'B', [(0, .70), (.71, .70), (.71, 1.12)], ln)
    b.box((.42, 2.60, .55), (.84, .10, .13), METAL, STEEL, bevel=.025)
    # bull bar, side step, bed frame with bench
    b.tube([(0, -2.63, .98), (.42, -2.62, .98), (.52, -2.60, .90), (.52, -2.58, .46)], .028, METAL, IRON, n=5)
    b.tube([(0, -2.65, .66), (.52, -2.61, .66)], .024, METAL, IRON, n=5, caps=False)
    b.tube([(.93, -1.05, .38), (.98, -.9, .37), (.98, .75, .37), (.93, .9, .38)], .032, METAL, IRON, n=5)
    for y in (1.10, 1.76, 2.42):
        b.tube([(.80, y, 1.12), (.78, y, 1.66), (.70, y, 1.76), (0, y, 1.79)], .02, METAL, IRON, n=4, caps=False)
    b.tube([(.785, 1.10, 1.62), (.785, 2.42, 1.62)], .018, METAL, IRON, n=4, caps=False)
    b.tube([(.40, 1.10, 1.785), (.40, 2.42, 1.785)], .018, METAL, IRON, n=4, caps=False)
    b.box((.62, 1.75, .97), (.34, 1.30, .06), PLASTIC, (.05, .06, .09))
    b.box((.62, 1.75, .85), (.05, 1.20, .20), METAL, IRON)
    mirror_pod(b, (.86, -.78, 1.17), h=.16, w=.17, mat=PLASTIC, col=BLACK)
    for p in (b, g, v.part("Lights_Front"), v.part("Lights_Rear"), v.far):
        p.mirror((0, 0))
    wipers(b, with_glass(b, g), [(.10, -1.06, -.50, -.96), (.56, -1.0, .02, -.98)])
    surf_full = b.surface()
    b.patch(surf_full, 'T', [(-.52, -2.02), (.52, -2.02), (.52, -1.76), (-.52, -1.76)], ART, off=.006, uvcell="police")
    b.patch(surf_full, 'B', [(-.44, .88), (.44, .88), (.44, 1.06), (-.44, 1.06)], ART, off=.008, uvcell="police")
    underbody(b, yf, yr, .46, L, Wd, .36)
    lightbar(v, (0, -.02, 1.745), 1.18)
    b.tube([(.60, -.55, 1.2), (.62, -.35, 1.88)], .005, PLASTIC, BLACK, n=3)
    plate(b, (0, -2.69, .57), "plate_police_pickup", .44)
    plate(b, (0, 2.655, .55), "plate_police_pickup", .44, 1)
    b.cyl((-.60, 2.2, .42), (-.60, 2.52, .41), .03, METAL, STEEL, n=6)
    W.four(v, .775, yf, yr, R, .25, lambda a, s: W.steel(a, R, .25, .225, s, 18, (.62, .63, .64)))
    v.empty("Seat_Driver", (-.40, -.14, .84))
    v.empty("Seat_Passenger", (.40, -.14, .84))
    v.empty("Door_Driver", (-1.50, -.45, 0))
    v.empty("Cam_Hood", (0, -1.20, 1.46))
    v.empty("Exhaust", (-.60, 2.54, .41))
    return v


def ambulance():
    v = Vehicle("ambulance")
    b, g = v.part("Body"), v.part("Glass")
    L, Wd = 4.8, 1.90
    yf, yr, R = -1.52, 1.32, .345
    S = curve([(-2.4, .88), (-2.2, .98), (-1.9, 1.10), (-1.5, 1.16), (2.4, 1.16)])
    side = curve([(0, -.04), (.08, -.008), (.36, .004), (.60, .0), (.64, -.008), (1, -.02)])
    fr = curve([(0, -.08), (.10, -.01), (.34, .0), (.42, -.03), (.75, -.05), (.93, -.10), (1, -.16)])
    re = curve([(0, -.08), (.08, -.01), (.25, 0), (.29, -.035), (1, -.05)])

    def paint(k, r, c):
        if r < 1:
            return PLASTIC, TRIM
        if r == 3 and abs(c.y) < 2.33 and c.y > -2.1:
            return PAINT, CRIMSON
        return PAINT, WHITE
    b.core = g.core = True
    lo = Lower(b, L=L, W=Wd - .02, nose=.36, tail=.10, p=2.9, pr=5, barrel=.02, flare=.014, z0=lambda y: .26, S=S,
               crown=curve([(-2.4, .02), (-2.0, .05), (-1.5, .04), (0, .01)]), side=side, front=fr, rear=re,
               arches=[(yf, R, .395), (yr, R, .395)], ys=[-1.05, -.4, .3, .8], rows=(0, .10, .36, .60, .75, .93, 1), mat_fn=paint, nn=7)
    lo.lid(-3, -1.70, under=-1.05)
    far_stripe(v, b.surface(), CRIMSON, [(-2.05, .84), (-1.5, .865), (2.3, .87)], .13)
    zr = curve([(-1.2, 2.00), (-.9, 2.09), (-.3, 2.125), (1.5, 2.125), (2.3, 2.10)])
    greenhouse(b, g, front=(-1.86, -1.12, .76, .64, .16), rear=(2.33, 2.25, .78, .70, .02),
               sides=[(-1.60, -.98, 'g'), (-.62, -.55, 'p'), (-.52, -.46, 'g'), (.42, .42, 'p'), (2.24, 2.18, 'p')],
               xb=lambda y: lo.half(y) - .025, xt=curve([(-1, .74), (-.4, .775), (2.3, .775)]), zb=lambda x, y: lo.top(x, y) - .015, zr=zr,
               crown=.03, drop=curve([(-1, .06), (0, .07)]), bow_side=.025, bow=.04, rows=(0, .06, .40, .72, .93),
               glass_rows=(1, 3), nn=5)
    b.core = g.core = False
    surf, full = b.surface(), with_glass(b, g)
    ln = .009
    b.ribbon(surf, 'L', [(-1.02, .36), (-.58, .36), (-.565, 1.16)], ln)
    b.ribbon(full, 'L', [(.46, .36), (.47, 1.16), (.45, 1.95)], ln)
    b.ribbon(full, 'L', [(-.50, 1.95), (.45, 1.95)], ln)
    b.ribbon(surf, 'L', [(.55, 1.10), (2.05, 1.10)], .022, PLASTIC, GREY)
    b.ribbon(full, 'L', [(-.9, 1.995), (2.1, 2.0)], .05, PAINT, CRIMSON)
    b.patch(full, 'L', ellipse(1.28, 1.52, .27, .27, 14), ART, off=.005, uvcell="crescent")
    b.patch(surf, 'L', [(-.50, .62), (.42, .62), (.42, .80), (-.50, .80)], ART, off=.006, uvcell="ambulance")
    handle(b, surf, -.66, .98, mat=PLASTIC, col=BLACK)
    handle(b, surf, -.42, .98, mat=PLASTIC, col=BLACK)
    b.patch(surf, 'F', [(0, .62), (.38, .62), (.46, .74), (0, .74)], PLASTIC, BLACK)
    b.ribbon(surf, 'F', [(0, .68), (.41, .68)], .03, METAL, CHROME, off=.010)
    b.patch(surf, 'F', [(0, .33), (.55, .33), (.58, .43), (0, .43)], PLASTIC, BLACK)
    lamp(v, surf, 'F', [(.50, .63), (.72, .63), (.86, .72), (.86, .86), (.74, .84), (.54, .75)], HEAD, .02, 1.1)
    lamp(v, surf, 'B', rrect(.83, .88, .10, .42, 0), TAIL, .01, 1.1)
    b.patch(full, 'B', rrect(.38, 1.50, .56, .52, .05, 1), GLASS, off=.004)
    b.ribbon(full, 'B', [(.012, .53), (.012, 2.0)], ln)
    b.ribbon(full, 'B', [(.012, .53), (.72, .53), (.72, 2.0)], ln)
    b.box((.42, 2.40, .43), (.80, .12, .10), PLASTIC, TRIM)
    mirror_pod(b, (.88, -1.36, 1.22), h=.22, w=.15, mat=PLASTIC, col=BLACK)
    for p in (b, g, v.part("Lights_Front"), v.part("Lights_Rear"), v.far):
        p.mirror((0, 0))
    b.patch(b.surface(), 'F', [(-.34, .80), (.34, .80), (.34, .94), (-.34, .94)], ART, off=.012, uvcell="ambulance")
    wipers(b, with_glass(b, g), [(.10, -1.95, -.55, -1.80), (.60, -1.80, .04, -1.86)])
    underbody(b, yf, yr, .40, L, Wd, .26)
    b.box((0, .9, 2.17), (.70, .55, .07), PAINT, WHITE, bevel=.03)
    lightbar(v, (0, -.62, 2.125), 1.25)
    plate(b, (0, surf.proj('F', 0, .53)[0].y - .012, .53), "plate_ambulance", .44)
    plate(b, (0, 2.465, .43), "plate_ambulance", .40, 1)
    b.cyl((-.5, 2.1, .30), (-.5, 2.38, .29), .028, METAL, STEEL, n=6)
    W.four(v, .80, yf, yr, R, .205, lambda a, s: W.steel(a, R, .205, .205, s))
    v.empty("Seat_Driver", (-.42, -1.02, 1.0))
    v.empty("Seat_Passenger", (.42, -1.02, 1.0))
    v.empty("Door_Driver", (-1.52, -1.15, 0))
    v.empty("Cam_Hood", (0, -2.05, 1.50))
    v.empty("Exhaust", (-.5, 2.40, .29))
    return v
