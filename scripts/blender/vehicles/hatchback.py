"""Small boxy hatchback, the everyday car of Pakistani towns. Own design without badges."""
from carbody import Lower, greenhouse, mirror_pod, plate
from cars import TRIM, handle, lamp, underbody, wipers, with_glass
from finish import Vehicle
from vlib import AMBER, BLACK, CHROME, DARK, HEAD, METAL, PAINT, PLASTIC, STEEL, TAIL, WHITE, curve, rrect
import wheels as W

L, WD = 3.3, 1.40
YF, YR, R = -1.07, 1.08, .265


def shell(b, g):
    b.core = g.core = True
    s = curve([(-1.65, .70), (-1.5, .755), (-1.0, .82), (-.6, .85), (.6, .87), (1.65, .88)])
    side = curve([(0, -.04), (.10, -.008), (.35, .004), (.62, .004), (.70, -.008), (.92, -.014), (1, -.04)])
    front = curve([(0, -.06), (.10, -.004), (.30, .0), (.36, -.03), (.80, -.05), (.93, -.08), (1, -.14)])
    rear = curve([(0, -.06), (.10, 0), (.30, 0), (.36, -.03), (1, -.045)])
    lo = Lower(b, L=L, W=WD - .02, nose=.26, tail=.18, p=3.2, pr=3.8, barrel=.018, flare=.013, z0=lambda y: .20, S=s,
               crown=curve([(-1.65, .015), (-1.2, .035), (-.6, .025), (1.65, .015)]), side=side, front=front, rear=rear,
               arches=[(YF, R, .308), (YR, R, .308)], ys=[-.55, .05, .62], rows=(0, .10, .33, .50, .68, .80, 1), nn=6,
               mat_fn=lambda k, r, c: (PLASTIC, TRIM) if r < 1 or (r < 2 and abs(c.y) > 1.42) else (PAINT, WHITE))
    lo.lid(-3, -.62, under=-.35)
    greenhouse(b, g, front=(-.70, -.22, .575, .485, .10), rear=(1.56, 1.30, .565, .49, .05),
               sides=[(-.52, -.13, 'g'), (.12, .16, 'p'), (.19, .22, 'g'), (.80, .77, 'p'), (.88, .84, 'g'), (1.24, 1.08, 'p'), (1.46, 1.22, 'p')],
               xb=lambda y: lo.half(y) - .045, xt=lambda y: .535, zb=lambda x, y: lo.top(x, y) - .015,
               zr=curve([(-.3, 1.345), (.1, 1.385), (.7, 1.385), (1.35, 1.35)]), crown=.022, drop=.045, bow_side=.02, bow=.03,
               rows=(0, .07, .5, .92), nn=4)
    b.core = g.core = False


def hatchback():
    v = Vehicle("hatchback")
    b, g = v.part("Body"), v.part("Glass")
    shell(b, g)
    surf, full = b.surface(), with_glass(b, g)
    ln = .008
    for line in ([(-.60, .82), (-.60, .36), (-.54, .24), (.13, .24), (.15, .30), (.15, .85)], [(.17, .24), (.62, .24), (.70, .40), (.84, .62), (.85, .86)]):
        b.ribbon(surf, 'L', line, ln, DARK)
    b.ribbon(surf, 'L', [(-.74, .50), (.74, .50)], .045, PLASTIC, TRIM, off=.006)
    handle(b, surf, .02, .73, .13, PLASTIC, BLACK)
    handle(b, surf, .66, .74, .13, PLASTIC, BLACK)
    b.patch(surf, 'F', [(0, .565), (.33, .565), (.33, .665), (0, .665)], PLASTIC, BLACK, off=.004)
    for z in (.592, .616, .640):
        b.ribbon(surf, 'F', [(0, z), (.32, z)], .008, METAL, CHROME, off=.012)
    lamp(v, surf, 'F', rrect(.455, .615, .20, .115, .02, 1), HEAD, .012, 1.12)
    b.patch(surf, 'F', rrect(.59, .612, .045, .10, 0), PLASTIC, AMBER, off=.006)
    b.patch(surf, 'F', [(0, .25), (.42, .25), (.42, .31), (0, .31)], DARK)
    lamp(v, surf, 'B', rrect(.565, .66, .11, .20, 0), TAIL, .010, 1.1)
    b.ribbon(surf, 'B', [(0, .47), (.48, .47), (.48, .85)], ln, DARK)
    mirror_pod(b, (.655, -.47, .90), h=.10, w=.14, mat=PLASTIC, col=BLACK, arm=.035, d=.06)
    for p in (b, g, v.part("Lights_Front"), v.part("Lights_Rear"), v.far):
        p.mirror((0, 0))
    wipers(b, with_glass(b, g), [(.08, -.73, -.38, -.64), (.44, -.69, .02, -.66)])
    underbody(b, YF, YR, .31, L, WD, .19)
    b.cyl((-.36, 1.42, .22), (-.36, 1.63, .215), .020, METAL, STEEL, n=6)
    plate(b, (0, surf.proj('F', 0, .41)[0].y - .01, .415), "plate_hatchback", .40)
    plate(b, (0, surf.proj('B', 0, .60)[0].y + .01, .60), "plate_hatchback", .40, 1)
    W.four(v, .605, YF, YR, R, .150, lambda a, s: W.steel(a, R, .150, .165, s))
    v.empty("Seat_Driver", (-.30, .10, .50))
    v.empty("Seat_Passenger", (.30, .10, .50))
    v.empty("Door_Driver", (-1.28, -.08, 0))
    v.empty("Cam_Hood", (0, -.78, 1.14))
    v.empty("Exhaust", (-.36, 1.65, .215))
    return v
