"""Motorbike and auto rickshaw."""
import math

from mathutils import Vector

import wheels as W
from carbody import Lower, greenhouse, plate
from finish import Vehicle
from vlib import (AMBER, ART, BLACK, CHROME, DARK, GLASS, HEAD, IRON, METAL, PAINT, PLASTIC, RUBBER, STEEL, TAIL,
                  WHITE, curve, ellipse, hexc, lerp, rrect, spline)

SILVER = (.50, .51, .52)


def section(y, zc, w, h, p=2.6, n=12, skew=0.0):
    """Superellipse loop in the xz plane."""
    out = []
    for i in range(n):
        t = 2 * math.pi * (i + .5) / n
        c, s = math.cos(t), math.sin(t)
        x = math.copysign(abs(c) ** (2 / p), c) * w / 2
        z = math.copysign(abs(s) ** (2 / p), s) * h / 2
        out.append(Vector((x * (1 + skew * z / h), y, zc + z)))
    return out


def mudguard(a, hub, r, w, a0, a1, col=CHROME, mat=METAL, n=7, drop=.022):
    """Rounded blade around a wheel; angles in degrees, 0 = rear, 90 = top, 180 = front."""
    P = []
    for i in range(n + 1):
        t = math.radians(lerp(a0, a1, i / n))
        d = Vector((0, math.cos(t), math.sin(t)))
        P.append([Vector(hub) + d * (r - k) + Vector((x, 0, 0)) for x, k in ((-w / 2, drop), (-w * .25, 0), (w * .25, 0), (w / 2, drop))])
    a.slab(P, .006, mat, col)


def lamp_unit(v, a, c, r, depth=.11, shell=(METAL, CHROME), n=12):
    """Round head lamp facing -Y; the lens goes to Lights_Front."""
    a.revolve([(0, depth), (r * .62, depth * .82), (r * .95, depth * .30), (r * 1.06, 0), (r * .98, -.012), (r * .9, -.008)], c, (0, 1, 0),
              *shell, n=n, out=Vector(c) + Vector((0, .02, 0)))
    v.part("Lights_Front").revolve([(r * .95, -.008), (r * .6, -.024), (0, -.030)], c, (0, 1, 0), HEAD, n=n, out=Vector(c) + Vector((0, .2, 0)))


def blinker(a, x, y, z):
    a.cyl((x * .5, y, z), (x, y, z), .007, METAL, CHROME, n=3, caps=False)
    a.ball((x, y, z), (.028, .032, .028), PLASTIC, AMBER, n=5, m=3)


def _bike_front(v):
    """Everything that turns with the bars."""
    h = v.part("Handlebar", (0, -.36, .80))
    h.core = True
    for s in (-1, 1):
        h.cyl((s * .085, -.335, .86), (s * .085, -.475, .59), .017, METAL, CHROME, n=6, caps=False)
        h.cyl((s * .085, -.465, .61), (s * .085, -.62, .295), .024, METAL, SILVER, n=6)
    mudguard(h, (0, -.62, .30), .335, .105, -8, 152)
    h.core = False
    for y, z in ((-.345, .845), (-.40, .735)):
        h.box((0, y, z), (.22, .055, .035), METAL, IRON, rot=(-27, 0, 0))
    lamp_unit(v, h, (0, -.525, .835), .088)
    h.box((0, -.43, .925), (.17, .07, .05), PLASTIC, BLACK, bevel=.015, rot=(28, 0, 0))
    for s in (-1, 1):
        h.cyl((s * .042, -.424, .940), (s * .042, -.412, .967), .038, METAL, CHROME, n=8)
        h.core = True
        h.tube([(0, -.335, .885), (s * .07, -.335, .89), (s * .16, -.36, .985), (s * .24, -.33, 1.0), (s * .36, -.235, .985)], .011, METAL, CHROME, n=5)
        h.core = False
        h.cyl((s * .255, -.319, .998), (s * .372, -.226, .984), .018, RUBBER, BLACK, n=6)
        h.tube([(s * .235, -.355, .995), (s * .28, -.355, .985), (s * .365, -.285, .97)], .006, METAL, CHROME, n=3)
        h.tube([(s * .215, -.34, 1.0), (s * .25, -.33, 1.06), (s * .30, -.315, 1.095)], .005, METAL, CHROME, n=3)
        h.ball((s * .315, -.315, 1.098), (.056, .014, .036), PLASTIC, BLACK, n=7, m=3)
        h.add([(s * .315 + .05 * math.cos(t), -.3005, 1.098 + .031 * math.sin(t)) for t in (k * math.pi / 4 for k in range(8))], [list(range(8))],
              GLASS, (6, 7, 8), out=(s * .315, -1, 1.098))
        blinker(h, s * .17, -.47, .80)
    h.cyl((.085, -.62, .30), (.045, -.62, .30), .055, METAL, SILVER, n=8)
    plate(h, (0, -.575, .685), "plate_motorbike", .20)
    h.box((0, -.545, .69), (.05, .05, .03), METAL, IRON)


def _bike_engine(b):
    b.core = True
    b.prism([(-.17, .27), (.16, .25), (.20, .34), (.17, .45), (-.10, .46), (-.19, .38)], 'X', -.095, .095, METAL, (.30, .31, .32), bevel=.018)
    b.core = False
    up = Vector((0, -.20, .98)).normalized()
    c0 = Vector((0, -.075, .455))
    for i in range(5):
        k = .175 if i < 4 else .155
        b.box(c0 + up * (.015 + i * .031), (k, k * .98, .013), METAL, (.36, .37, .38), rot=(11.5, 0, 0))
    b.box(c0 + up * .08, (.115, .115, .17), METAL, IRON, rot=(11.5, 0, 0))
    b.box(c0 + up * .185, (.13, .15, .055), METAL, SILVER, bevel=.015, rot=(11.5, 0, 0))
    for s, y, r in ((1, -.09, .085), (1, .10, .055), (-1, -.09, .072), (-1, .08, .088)):
        b.revolve([(r * 1.05, s * .090), (r, s * .118), (r * .6, s * .128), (0, s * .130)], (0, y, .355), (1, 0, 0), METAL, SILVER, n=12, out=(-s, y, .355))
    b.box((0, .09, .55), (.08, .12, .08), METAL, IRON)
    b.cyl((0, .14, .55), (0, .24, .56), .035, RUBBER, BLACK, n=6)


def motorbike():
    v = Vehicle("motorbike", .5, .40)
    b, g = v.part("Body"), v.part("Glass")
    Rw, yf, yr = .30, -.62, .60
    _bike_front(v)
    # tank: slim teardrop, stripe by colour, chrome cap
    b.core = True
    ys = curve([(-.29, .10), (-.25, .175), (-.12, .225), (.02, .205), (.10, .14)])
    hs = curve([(-.29, .10), (-.25, .155), (-.12, .19), (.02, .165), (.10, .09)])
    zc = curve([(-.29, .800), (-.12, .795), (.10, .765)])
    f0 = len(b.F)
    b.loft([section(y, zc(y), ys(y), hs(y), 2.7, 12, -.12) for y in (-.30, -.275, -.22, -.13, -.03, .05, .10)], PAINT)
    tank = b.surface(f0)
    b.core = False
    # seat
    b.core = True
    seat = [(.055, .790, .15, .06), (.10, .795, .215, .085), (.30, .782, .235, .085), (.44, .790, .24, .09), (.62, .800, .235, .09), (.715, .80, .20, .075)]
    b.loft([section(y, z, w, h, 4, 8) for y, z, w, h in seat], PLASTIC, (.022, .022, .024))
    b.core = False
    for s in (-1, 1):
        b.tube([(s * .115, .10, .757), (s * .122, .44, .752), (s * .11, .70, .764)], .006, METAL, CHROME, n=3)
    b.cyl((0, -.17, .885), (0, -.17, .905), .032, METAL, CHROME, n=8)
    _bike_engine(b)
    # frame
    for pts, r in (([(0, -.37, .76), (0, -.27, .60), (0, -.20, .40)], .020), ([(0, -.36, .80), (0, -.1, .71), (0, .16, .70)], .022)):
        b.tube(pts, r, METAL, IRON, n=5)
    for s in (-1, 1):
        b.tube([(s * .05, .12, .70), (s * .10, .30, .72), (s * .08, .90, .73)], .013, METAL, IRON, n=4)
        b.tube([(s * .06, .14, .69), (s * .08, .20, .40), (s * .09, .16, .27)], .014, METAL, IRON, n=4)
        b.tube([(s * .09, .18, .37), (s * .09, .62, .30)], .018, METAL, IRON, n=4)
        # damper: chrome cover above, spring below
        b.cyl((s * .125, .47, .70), (s * .125, .525, .53), .025, METAL, CHROME, n=6)
        b.cyl((s * .125, .52, .54), (s * .125, .585, .335), .019, METAL, IRON, n=6, caps=False)
        b.prism([(.08, .50), (.30, .50), (.34, .60), (.27, .69), (.10, .68)], 'X', s * .085, s * .125, PAINT, WHITE, bevel=.012)
        b.cyl((s * .06, .02, .25), (s * .21, .02, .25), .015, RUBBER, BLACK, n=5)
        b.cyl((s * .09, .42, .34), (s * .19, .42, .36), .013, RUBBER, BLACK, n=5)
        blinker(b, s * .15, .80, .70)
        b.tube([(s * .10, .50, .79), (s * .115, .66, .845), (s * .10, .90, .85), (0, .92, .85)], .009, METAL, CHROME, n=4, caps=False)
        b.tube([(s * .035, .74, .85), (s * .035, .91, .85)], .006, METAL, CHROME, n=3, caps=False)
    b.cyl((-.10, .78, .85), (.10, .78, .85), .007, METAL, CHROME, n=4, caps=False)
    m = b.mark()
    b.patch(tank, 'L', [(-.25, .775), (.06, .755), (.075, .785), (-.05, .815), (-.25, .822)], PLASTIC, hexc("F1EBDD"), off=.003)
    b.patch(tank, 'L', [(-.23, .785), (.02, .768), (-.08, .800), (-.23, .808)], PLASTIC, BLACK, off=.005)
    b.mirror(m)
    b.box((.105, .36, .335), (.028, .50, .085), METAL, IRON, bevel=.012, rot=(-6, 0, 0))
    b.core = True
    mudguard(b, (0, yr, Rw), .345, .125, -12, 128)
    pipe = spline([(-.03, -.15, .57), (-.06, -.245, .50), (-.10, -.235, .34), (-.125, -.13, .255), (-.135, .06, .235)], 3)
    b.tube(pipe, .017, METAL, CHROME, n=6, caps=False)
    b.tube([(-.135, .05, .235), (-.140, .16, .240), (-.150, .24, .250), (-.165, .84, .335), (-.166, .875, .340)], [.019, .024, .040, .040, .018], METAL, CHROME, n=8)
    b.core = False
    # tail
    b.box((0, .925, .665), (.13, .06, .13), PLASTIC, BLACK, rot=(14, 0, 0))
    v.part("Lights_Rear").box((0, .962, .70), (.105, .035, .065), TAIL, bevel=.010, rot=(14, 0, 0))
    plate(b, (0, .960, .59), "plate_motorbike", .20, 1)
    # crash guard, stand, levers
    b.tube([(-.05, -.235, .52), (-.21, -.25, .50), (-.24, -.24, .40), (-.19, -.21, .30), (-.05, -.19, .30)], .010, METAL, CHROME, n=3)
    b.tube([(.05, -.235, .52), (.21, -.25, .50), (.24, -.24, .40), (.19, -.21, .30), (.05, -.19, .30)], .010, METAL, CHROME, n=3)
    b.tube([(.09, .08, .24), (.12, .18, .215), (.125, .44, .225)], .010, METAL, IRON, n=3)
    v.far.box((0, .12, .60), (.17, .42, .26), PLASTIC, (.05, .05, .055))
    # instrument faces double as the glass node
    for s in (-1, 1):
        c = Vector((s * .042, -.4115, .9685))
        g.add([c + Vector((.031 * math.cos(t), -.031 * math.sin(t) * .92, -.031 * math.sin(t) * .38 * -1)) for t in (k * math.pi / 4 for k in range(8))],
              [list(range(8))], GLASS, out=c - Vector((0, .4, 1)))
    for n, y in (("Wheel_F", yf), ("Wheel_R", yr)):
        W.place(v, n, (0, y, Rw), Rw, .072, lambda a: W.spoked(a, Rw, .072, .235), "Wheel_Bike")
    v.lod_rim = (.16, .16, .17)
    v.empty("Seat_Driver", (0, .16, .92))
    v.empty("Seat_Passenger", (0, .50, .92))
    v.empty("Door_Driver", (-.75, .05, 0))
    v.empty("Cam_Hood", (0, -.30, 1.16))
    v.empty("Exhaust", (-.166, .89, .342))
    return v


def two_faced(a, p00, p10, p11, p01, cell, n, rect=(0, 0, 1, 1), th=.004, sub=(1, 1)):
    """Thin cloth strip readable from both sides; n is the outward normal."""
    n = Vector(n) * th
    P = [Vector(p) for p in (p00, p10, p11, p01)]
    c = sum(P, Vector()) / 4
    a.art(*[p + n for p in P], cell, c - n * 100, rect=rect, sub=sub)
    a.art(*[p - n for p in (P[1], P[0], P[3], P[2])], cell, c + n * 100, rect=rect, sub=sub)


def rickshaw():
    v = Vehicle("rickshaw", .6, .42)
    b, g = v.part("Body"), v.part("Glass")
    yf, yr, R = -1.02, .82, .215
    L = 2.62
    S = curve([(-1.31, .93), (-1.0, .97), (-.86, .97), (-.72, .50), (-.62, .44), (.24, .44), (.34, .50), (.46, .80), (.60, .84), (1.31, .84)])
    wid = curve([(-1.31, .50), (-1.0, .66), (-.70, .90), (-.40, 1.0), (1.31, 1.0)])
    side = curve([(0, -.03), (.10, -.004), (.5, .010), (.9, .0), (1, -.012)])
    YEL = hexc("F4B914")
    b.core = g.core = True

    def paint(k, r, c):
        return (PLASTIC, BLACK) if r < 1 else (PLASTIC, YEL) if r == 4 and c.z > .7 else (PAINT, WHITE)
    lo = Lower(b, L=L, W=1.27, nose=.30, tail=.10, p=2.2, pr=5, barrel=0, flare=.02, width=wid, S=S, crown=lambda y: 0,
               z0=curve([(-1.31, .40), (-1.0, .36), (-.7, .29), (1.31, .29)]), side=side,
               front=curve([(0, -.09), (.12, -.02), (.4, .02), (.7, .0), (1, -.05)]), rear=curve([(0, -.04), (.1, 0), (1, -.02)]),
               arches=[(yr, R, .265)], ys=[-.86, -.72, -.62, .24, .34, .46], rows=(0, .07, .36, .78, .88, 1), mat_fn=paint, nn=5, na=6)
    v.far.box((0, .10, .345), (1.18, 1.7, .03), PLASTIC, (.05, .05, .055))
    v.far.box((0, .85, .60), (1.1, .55, .46), PLASTIC, hexc("8E1420"))
    lo.lid(-3, -.85, PLASTIC, BLACK)
    b.core = False
    lo.inner((.10, .10, .11), step=5)
    lo.floor(.36)
    canvas = (.028, .030, .034)
    zr = curve([(-.7, 1.72), (-.3, 1.77), (.4, 1.785), (1.0, 1.765), (1.25, 1.72)])
    b.core = True
    greenhouse(b, g, front=(-.98, -.66, .40, .50, .10), rear=(1.24, 1.21, .60, .56, .02),
               sides=[(-.84, -.60, 'o'), (-.10, -.10, 'p'), (-.05, -.05, 'o'), (.40, .56, 'p'), (.80, .84, 'p'), (1.19, 1.14, 'p')],
               xb=lambda y: lo.half(y) - .022, xt=curve([(-.6, .54), (-.2, .585), (1.2, .585)]), zb=lambda x, y: S(y) - .015, zr=zr, crown=.02,
               drop=.05, bow_side=.02, bow=.03, rows=(0, .08, .5, .88), nn=4, mat=PLASTIC, col=canvas, liner=(.10, .10, .09), rear_glass=False)
    b.core = g.core = False
    surf = b.surface()
    # painted panels
    b.patch(surf, 'L', [(.50, .545), (.555, .545), (.555, .80), (.50, .80)], PLASTIC, hexc("C2201C"), off=.004)
    b.patch(surf, 'L', [(.36, .335), (.53, .335), (.53, .47), (.36, .47)], ART, off=.005, uvcell="rosette")
    b.patch(surf, 'L', [(.565, .53), (1.24, .53), (1.24, .73), (.565, .73)], ART, off=.005, uvcell="eyes")
    b.patch(surf, 'L', [(-.60, .325), (.22, .325), (.22, .415), (-.60, .415)], ART, off=.005, uvcell="border_floral")
    b.patch(surf, 'L', [(.66, .92), (1.12, .92), (1.12, 1.38), (.66, 1.38)], ART, off=.006, uvcell="peacock")
    b.patch(surf, 'B', [(0, .36), (.56, .36), (.56, .60), (0, .60)], ART, off=.006, uvcell="border_geo", part=(0, .3125))
    b.patch(surf, 'B', rrect(.27, 1.40, .50, .34, 0), PLASTIC, (.20, .20, .19), off=.003)
    b.patch(surf, 'B', rrect(.27, 1.40, .44, .28, 0), GLASS, off=.006)
    b.patch(surf, 'F', ellipse(.255, .615, .062, .062, 10), ART, off=.006, uvcell="rosette")
    b.patch(surf, 'F', [(0, .83), (.20, .83), (.34, .83), (.34, .90), (.20, .90), (0, .90)], ART, off=.006, uvcell="border_mirror", part=(0, .59375))
    # low door bar across the driver's side entry and grab rails
    b.tube([(.50, -.80, .80), (.61, -.52, .82), (.625, -.08, .80)], .011, METAL, CHROME, n=4)
    for y0, y1, x0, x1 in ((-.58, -.07, .605, .625), (-.05, .58, .625, .625)):
        two_faced(b, (x0, y0, 1.56), (x1, y1, 1.56), (x1 - .02, y1, 1.665), (x0 - .02, y0, 1.665), "border_scallop", (1, 0, 0),
                  (0, 0, abs(y1 - y0) / .9, 1))
    # lamps
    H, T = v.part("Lights_Front"), v.part("Lights_Rear")
    b.box((.30, -1.235, .735), (.07, .05, .045), PLASTIC, AMBER)
    b.patch(surf, 'B', rrect(.52, .72, .15, .10, 0), PLASTIC, BLACK, off=.004)
    T.patch(surf, 'B', rrect(.52, .72, .12, .075, 0), TAIL, off=.007, dome=.012)
    b.tube([(.50, -.84, 1.30), (.60, -.86, 1.33), (.66, -.87, 1.31)], .007, METAL, CHROME, n=3)
    b.box((.675, -.87, 1.30), (.09, .025, .13), PLASTIC, BLACK)
    b.mirror((0, 0))
    for p in (g, H, T):
        p.mirror((0, 0))
    two_faced(b, (-.53, -.80, 1.60), (.53, -.80, 1.60), (.51, -.76, 1.70), (-.51, -.76, 1.70), "border_scallop", (0, -1, 0), (0, 0, 1, 1))
    front = b.surface()
    y = front.proj('F', 0, .70)[0].y
    lamp_unit(v, b, (0, y - .035, .715), .082, .07)
    plate(b, (0, front.proj('F', 0, .50)[0].y - .012, .50), "plate_rickshaw", .30)
    plate(b, (0, 1.325, .70), "plate_rickshaw", .36, 1)
    b.box((0, 1.33, .325), (1.10, .05, .07), METAL, CHROME, bevel=.015)
    # seats, engine cover, dash
    red = hexc("8E1420")
    b.box((0, -.22, .56), (.62, .36, .30), PLASTIC, (.09, .09, .1))
    b.box((0, -.22, .74), (.64, .38, .09), PLASTIC, red, bevel=.025)
    b.box((0, .04, .93), (.60, .06, .30), PLASTIC, red)
    b.box((0, .82, .56), (.84, .48, .32), PLASTIC, (.09, .09, .1))
    b.box((0, .74, .76), (1.14, .50, .10), PLASTIC, red, bevel=.03)
    b.box((0, 1.05, 1.08), (1.12, .09, .52), PLASTIC, red, bevel=.03, rot=(-8, 0, 0))
    b.box((0, -.92, .90), (.66, .12, .10), PLASTIC, BLACK, bevel=.02)
    mudguard(b, (0, yf, R), .262, .13, -10, 190, (1, 1, 1), PAINT, n=7, drop=.02)
    b.box((0, yr, R), (.92, .08, .08), METAL, IRON)
    b.box((0, .3, .27), (.40, 1.5, .10), DARK)
    b.cyl((-.30, 1.0, .25), (-.30, 1.36, .24), .022, METAL, STEEL, n=6)
    # steering
    h = v.part("Handlebar", (0, -.80, .92))
    for s in (-1, 1):
        h.cyl((s * .07, yf, R), (s * .045, -.93, .55), .018, METAL, IRON, n=5)
    h.cyl((0, -.94, .52), (0, -.80, .92), .030, METAL, IRON, n=6)
    h.box((0, -.79, .945), (.22, .09, .07), PLASTIC, BLACK, bevel=.02)
    for s in (-1, 1):
        h.tube([(0, -.79, .95), (s * .14, -.76, .965), (s * .30, -.66, .975)], .013, METAL, CHROME, n=5)
        h.cyl((s * .20, -.722, .969), (s * .31, -.652, .976), .020, RUBBER, BLACK, n=6)
    rim = hexc("E9B21C")
    W.place(v, "Wheel_F", (0, yf, R), R, .10, lambda a: _small_wheel(a, R, .10, .11, (1, -1), rim))
    W.place(v, "Wheel_RL", (.53, yr, R), R, .11, lambda a: _small_wheel(a, R, .11, .11, (1,), rim))
    W.place(v, "Wheel_RR", (-.53, yr, R), R, .11, lambda a: _small_wheel(a, R, .11, .11, (-1,), rim))
    v.lod_rim = rim
    v.empty("Seat_Driver", (0, -.20, .88))
    v.empty("Seat_Passenger", (.28, .74, .90))
    v.empty("Door_Driver", (-1.15, -.35, 0))
    v.empty("Cam_Hood", (0, -1.18, 1.28))
    v.empty("Exhaust", (-.30, 1.38, .24))
    return v


def _small_wheel(a, R, w, rr, sides, col):
    W.tyre(a, R, w, rr, 14, s=1)
    b = w / 2
    for s in sides:
        a.revolve([(rr + .004, s * b * .74), (rr - .015, s * b * .70), (rr - .025, s * b * .35), (rr * .45, s * b * .55), (rr * .34, s * b * .95), (0, s * b * 1.05)],
                  (0, 0, 0), (1, 0, 0), METAL, col, n=10, out=(-s * 10, 0, 0))

