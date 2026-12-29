"""Small loader pickup, the shape of an 800 cc carry truck: 3.3 m long, 1.42 m wide, cab over the front axle."""
from mathutils import Vector

import wheels as W
from carbody import Lower, greenhouse, mirror_pod, plate
from carts import _sacks
from cars import TRIM, handle, lamp, underbody, wipers, with_glass
from finish import Vehicle
from vlib import (AMBER, BLACK, CHROME, DARK, GREY, HEAD, IRON, METAL, PAINT, PLASTIC, STEEL, TAIL, WHITE, curve, hexc, rrect)

BED = -.30      # the load bed starts here


def _bed(b, lo):
    """Rim, inner walls, floor and bulkhead of the open bed."""
    ks = [k for k in range(len(lo.cols)) if lo.cols[k][1] >= BED + .02]
    outer = [lo.G[k][-1] for k in ks]
    inner = [p - Vector((lo.cols[k][2], lo.cols[k][3], 0)) * .045 for k, p in zip(ks, outer)]
    for p in inner:
        p.x = max(p.x, 0)
    low = [Vector((p.x, p.y, .66)) for p in inner]
    y0, x0 = outer[0].y, outer[0].x
    b.grid([outer, inner], PAINT, WHITE, out=(0, .7, 0))
    b.grid([inner, low], PAINT, (.60, .60, .60), out=(0, .7, .8), inward=True)
    b.add(low + [Vector((0, y0, .66))], [list(range(len(low) + 1))], PLASTIC, GREY, out=(0, .7, 0))
    b.add([(0, y0, .5), (x0, y0, .5), (x0, y0, 1.02), (0, y0, 1.02)], [[0, 1, 2, 3]], PAINT, WHITE, out=(0, y0 - 1, .8))


def _rack(b):
    """Welded pipe rack that carries goods higher than the bed."""
    for y in (-.22, .68, 1.52):
        b.tube([(.655, y, .98), (.655, y, 1.50)], .015, METAL, IRON, n=4, caps=False)
    for z in (1.18, 1.34, 1.50):
        b.tube([(.655, -.22, z), (.655, 1.52, z)], .013, METAL, IRON, n=4)
        b.tube([(0, -.22, z), (.655, -.22, z)], .013, METAL, IRON, n=4)


def loader():
    v = Vehicle("loader")
    b, g = v.part("Body"), v.part("Glass")
    L, Wd = 3.3, 1.42
    yf, yr, R = -1.02, .90, .272
    S = curve([(-1.65, .93), (-1.5, .97), (-1.3, 1.0), (1.65, 1.0)])
    side = curve([(0, -.03), (.08, -.005), (.4, .006), (.66, .006), (.70, -.006), (.94, -.010), (1, -.012)])
    fr = curve([(0, -.05), (.06, -.005), (.22, .0), (.26, -.03), (.60, -.04), (.85, -.065), (1, -.11)])
    b.core = g.core = True
    lo = Lower(b, L=L, W=Wd - .02, nose=.20, tail=.06, p=3.4, pr=6, barrel=.010, flare=.012, z0=lambda y: .235, S=S, crown=lambda y: .02, side=side, front=fr,
               rear=curve([(0, -.04), (.1, 0), (1, -.01)]), arches=[(yf, R, .315), (yr, R, .315)], ys=[-.60, BED, .15, .50], rows=(0, .09, .25, .45, .66, .72, 1), nn=6,
               mat_fn=lambda k, r, c: (PLASTIC, TRIM) if r < 1 or (r < 2 and c.y < -1.46) else (PAINT, WHITE))
    lo.lid(-3, -1.25, under=-.6)
    _bed(b, lo)
    zr = curve([(-1.2, 1.80), (-.8, 1.855), (-.3, 1.86)])
    greenhouse(b, g, front=(-1.44, -1.16, .60, .54, .10), rear=(BED - .03, BED - .07, .62, .56, .02),
               sides=[(-1.27, -1.07, 'g'), (-.60, -.58, 'p'), (-.42, -.44, 'p')], xb=lambda y: lo.half(y) - .028, xt=lambda y: .60, zb=lambda x, y: lo.top(x, y) - .015, zr=zr,
               crown=.02, drop=.05, bow_side=.02, bow=.03, rows=(0, .07, .5, .92), nn=4)
    b.core = g.core = False
    surf, ln = b.surface(), .008
    for pts in ([(-1.20, 1.0), (-1.20, .75), (-1.22, .62)], [(-.565, 1.0), (-.565, .26)], [(BED, 1.0), (BED, .26)]):
        b.ribbon(surf, 'L', pts, ln)
    b.ribbon(surf, 'L', [(-.20, .90), (1.52, .90)], .030, PLASTIC, hexc("F4B914"))
    b.ribbon(surf, 'L', [(-.20, .56), (.52, .56)], .020, PLASTIC, hexc("C2201C"))
    handle(b, surf, -.66, .84, .11, PLASTIC, BLACK)
    b.patch(surf, 'F', [(0, .60), (.36, .60), (.36, .70), (0, .70)], PLASTIC, BLACK)
    for z in (.627, .673):
        b.ribbon(surf, 'F', [(0, z), (.35, z)], .009, METAL, CHROME, off=.010)
    lamp(v, surf, 'F', rrect(.485, .65, .20, .135, .02, 1), HEAD, .012, 1.12)
    b.patch(surf, 'F', rrect(.625, .65, .05, .12, 0), PLASTIC, AMBER, off=.006)
    b.patch(surf, 'F', [(0, .27), (.42, .27), (.42, .335), (0, .335)], DARK)
    lamp(v, surf, 'B', rrect(.60, .56, .10, .16, 0), TAIL, .008, 1.1)
    b.ribbon(surf, 'B', [(0, .68), (.56, .68), (.56, 1.0)], ln)
    _rack(b)
    mirror_pod(b, (.69, -1.13, 1.06), h=.16, w=.11, mat=PLASTIC, col=BLACK, arm=.04, d=.05)
    for p in (b, g, v.part("Lights_Front"), v.part("Lights_Rear"), v.far):
        p.mirror((0, 0))
    b.art(*[(x, 1.6535, z) for x, z in ((.52, .70), (-.52, .70), (-.52, .96), (.52, .96))], "bus_band", (0, 0, .8))
    wipers(b, with_glass(b, g), [(.08, 1.07, -.38, 1.10), (.45, 1.07, .0, 1.10)], 'F')
    underbody(b, yf, yr, .32, L, Wd, .235)
    b.cyl((-.40, 1.4, .24), (-.40, 1.63, .235), .022, METAL, STEEL, n=6)
    plate(b, (0, surf.proj('F', 0, .42)[0].y - .01, .425), "plate_van", .40)
    plate(b, (0, surf.proj('B', 0, .50)[0].y + .01, .50), "plate_van", .40, 1)
    _sacks(v.part("Load_Cargo"), -.18, 1.46, .66, .60, 1947)
    W.four(v, .615, yf, yr, R, .155, lambda a, s: W.steel(a, R, .155, .165, s))
    v.empty("Seat_Driver", (-.32, -.72, .86))
    v.empty("Seat_Passenger", (.32, -.72, .86))
    v.empty("Door_Driver", (-1.30, -.88, 0))
    v.empty("Cam_Hood", (0, -1.60, 1.35))
    v.empty("Exhaust", (-.40, 1.65, .235))
    return v
