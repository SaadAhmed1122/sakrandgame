"""Low-poly wheels with smooth normals. Built at the origin, axle on X, then moved to
the hub. s = +1 when the outside of the wheel faces +X. Wheels on one side share a mesh."""
import math

from mathutils import Matrix, Vector

from vlib import CHROME, DARK, METAL, RUBBER, STEEL, TYRE, hexc

X = (1, 0, 0)
O = (0, 0, 0)


def tyre(a, R, w, rr, n=20, x0=0.0, s=1, back=True, tread=True):
    """Tyre section with bulged walls; the tread carries a dark groove band by colour."""
    h, b = R - rr, w / 2
    prof = [(rr, s * b * .74), (rr + h * .5, s * b), (R - h * .10, s * b * .84), (R, s * b * .52)]
    cols = [TYRE, (.034, .033, .031), TYRE]
    if tread:
        prof += [(R, -s * b * .52)]
        cols += [(.020, .019, .018)]
    prof += [(R - h * .10, -s * b * .84)]
    cols += [TYRE]
    if back:
        prof += [(rr, -s * b * .74)]
        cols += [TYRE]
    prof = [(r, x + x0) for r, x in prof]
    a.revolve(prof, O, X, RUBBER, cols * n, n=n, out=O)


def rotated(a, k, fn):
    for i in range(k):
        m = a.mark()
        fn(i)
        a.transform(m, Matrix.Rotation(2 * math.pi * i / k, 4, 'X'))


def spot(a, r, x, s, ry, rz, mat=DARK, col=(1, 1, 1), n=6):
    """Small flat oval at radius r facing outwards: vent hole or wheel nut."""
    a.add([(x, math.cos(t) * ry, r + math.sin(t) * rz) for t in (2 * math.pi * k / n for k in range(n))],
          [list(range(n))], mat, col, out=(x - s, 0, r))


def alloy(a, R, w, rr, s, n=18, col=(.60, .61, .63)):
    """Ten-spoke look: five split spokes standing over a dark recess."""
    b = w / 2 * .74
    tyre(a, R, w, rr, n, s=s)
    a.revolve([(rr + .004, s * b), (rr - .024, s * (b - .008)), (rr - .040, s * (b - .055))], O, X, METAL, col, n=n,
              out=(-s * 10, 0, 0))
    a.revolve([(rr - .040, s * (b - .055)), (0, s * (b - .062))], O, X, DARK, n=10, out=(-s * 10, 0, 0))

    def spoke(i):
        for q in (-1, 1):
            x1, xb = s * (b - .010), s * (b - .055)
            y0, y1, z0, z1 = q * .022, q * rr * .27, .03, rr - .016
            a.add([(x1 - s * .012, y0 - .013, z0), (x1 - s * .012, y0 + .013, z0), (x1, y1 + .014, z1), (x1, y1 - .014, z1),
                   (xb, y0 - .018, z0), (xb, y0 + .018, z0), (xb, y1 + .020, z1), (xb, y1 - .020, z1)],
                  [[0, 1, 2, 3], [1, 5, 6, 2], [4, 0, 3, 7]], METAL, col, out=(xb - s * .1, (y0 + y1) / 2, .1))
    rotated(a, 5, spoke)
    a.revolve([(.052, s * (b - .040)), (.046, s * (b - .014)), (0, s * (b - .008))], O, X, METAL, col, n=10, out=(-s * 10, 0, 0))


def steel(a, R, w, rr, s, n=16, col=(.50, .51, .52), cap=CHROME, holes=8):
    """Pressed steel wheel with vent holes and a small hub cap."""
    b = w / 2 * .74
    tyre(a, R, w, rr, n, s=s)
    a.revolve([(rr + .004, s * b), (rr - .020, s * (b - .008)), (rr - .030, s * (b - .045)), (rr * .56, s * (b - .012)),
               (rr * .32, s * (b - .022))], O, X, METAL, col, n=n, out=(-s * 10, 0, 0))
    rotated(a, holes, lambda i: spot(a, rr * .70, s * (b - .020), s, .022, .012))
    a.revolve([(rr * .32, s * (b - .022)), (rr * .28, s * (b + .006)), (0, s * (b + .012))], O, X, METAL, cap, n=9,
              out=(-s * 10, 0, 0))


def lorry(a, R, w, rr, s, dual, n=16, col=hexc("C8261E"), ring=hexc("F2C230")):
    """Truck wheel with painted rings. Dual: two tyres and a deep dish."""
    if dual:
        tw = w * .47
        tyre(a, R, tw, rr, n, x0=s * (w / 2 - tw / 2), s=s, tread=False)
        a.revolve([(R - .05, -s * .02), (R, -s * (.02 + tw * .2)), (R, -s * w * .42), (R - .10, -s * w / 2)], O, X, RUBBER, TYRE, n=12, out=O)
        xo, xd = s * (w / 2 - .02), s * (w / 2 - tw + .05)
    else:
        tyre(a, R, w, rr, n, s=s)
        xo, xd = s * (w / 2 - .035), s * (w / 2 - .075)
    a.revolve([(rr + .004, xo), (rr - .026, xo - s * .008), (rr - .040, xd), (rr * .56, xd + s * .015)], O, X, METAL,
              [ring, col, col] * n, n=n, out=(-s * 10, 0, 0))
    a.revolve([(rr * .56, xd + s * .015), (rr * .36, xd + s * .035), (rr * .32, xd + s * .10), (0, xd + s * .125)], O, X, METAL,
              [ring, col, ring] * 10, n=10, out=(-s * 10, 0, 0))
    rotated(a, 8, lambda i: spot(a, rr * .73, xd + s * .016, s, .034, .024))


def tractor(a, R, w, rr, s, lugs, n=20, col=hexc("EDE6D2"), dish=.35):
    """Agricultural tyre: raised alternating bars when lugs > 0, else a ribbed front tyre."""
    tyre(a, R - (.030 if lugs else 0), w, rr, n, s=s, tread=not lugs)
    b = w / 2

    def bar(i):
        for q in (-1, 1):
            m = a.mark()
            r0, r1, t = R - .045, R, .026
            x0, x1, y0, y1 = -.02 * q, q * b * .97, -.09, .06
            hi = [(x0, y0 - t, r1), (x1, y1 - t, r1 - .05), (x1, y1 + t, r1 - .05), (x0, y0 + t, r1)]
            lo = [(x, y * 1.12, z - (r1 - r0) - .02) for x, y, z in hi]
            a.add(hi + lo, [[0, 1, 2, 3], [0, 4, 5, 1], [2, 6, 7, 3], [1, 5, 6, 2]], RUBBER, (.036, .034, .032), out=(0, 0, 0))
            a.transform(m, Matrix.Rotation(math.pi / lugs * (q > 0), 4, 'X'))
    if lugs:
        rotated(a, lugs, bar)
    x = s * w / 2
    a.revolve([(rr + .004, x * .74), (rr - .03, x * .66), (rr - .045, x * dish), (rr * .5, x * dish * .5), (rr * .42, x * dish),
               (rr * .18, x * dish + s * .02), (rr * .15, x * dish + s * .08), (0, x * dish + s * .08)], O, X, METAL, col,
              n=max(12, n - 4), out=(-s * 10, 0, 0))
    a.revolve([(rr + .004, -x * .74), (rr * .5, x * dish * .3), (0, x * dish * .3)], O, X, METAL, col, n=12, out=(s * 10, 0, 0))
    rotated(a, 6, lambda i: spot(a, rr * .31, x * dish + s * .016, s, .016, .016, METAL, STEEL, 5))


def spoked(a, R, w, rr, n=20, spokes=12, drum=.06, hubw=.10):
    """Motorbike wheel: chrome rim, wire spokes, drum hub."""
    b = w / 2
    h = R - rr
    a.revolve([(rr, -b * .8), (rr + h * .5, -b), (R - h * .08, -b * .45), (R - h * .08, b * .45), (rr + h * .5, b), (rr, b * .8)], O, X, RUBBER,
              [TYRE, TYRE, (.02, .019, .018), TYRE, TYRE] * n, n=n, out=O)
    # chrome rim faces inwards only: its outside is under the tyre
    a.revolve([(rr + .008, -b * .82), (rr - .012, -b * .5), (rr - .012, b * .5), (rr + .008, b * .82)], O, X, METAL, CHROME, n=n, out=None)
    k = n * 3
    for i in range(len(a.F) - k, len(a.F)):
        a.F[i].reverse()
    a.revolve([(0, -hubw / 2), (drum, -hubw / 2), (drum, hubw / 2), (0, hubw / 2)], O, X, METAL, STEEL, n=10)
    for i in range(spokes):
        t = 2 * math.pi * i / spokes
        s = 1 if i % 2 else -1
        q = .5 * (1 if i % 4 < 2 else -1)
        p0 = Vector((s * hubw * .42, math.cos(t - q) * drum * .9, math.sin(t - q) * drum * .9))
        p1 = Vector((0, math.cos(t) * (rr - .010), math.sin(t) * (rr - .010)))
        d = (p1 - p0).normalized()
        e = d.cross(Vector(X)).normalized() * .003
        f = d.cross(e).normalized() * .003
        a.add([p0 + e, p0 - e * .5 + f, p0 - e * .5 - f, p1 + e, p1 - e * .5 + f, p1 - e * .5 - f],
              [[0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], METAL, CHROME)


def place(veh, name, hub, R, w, fn, key=None):
    """Build a wheel with fn(acc) at the origin and register it at its hub. Wheels with
    the same key share one mesh."""
    a = veh.part(name, hub)
    fn(a)
    a.transform((0, 0), Matrix.Translation(Vector(hub)))
    veh.wheels[name] = (tuple(hub), R, w, key or name)


def four(v, x, yf, yr, R, w, fn):
    """fn(acc, side) for each corner; left and right meshes are shared front to back."""
    for n, s, y in (("Wheel_FL", 1, yf), ("Wheel_FR", -1, yf), ("Wheel_RL", 1, yr), ("Wheel_RR", -1, yr)):
        place(v, n, (s * x, y, R), R, w, lambda a, s=s: fn(a, s), "Wheel_Left" if s > 0 else "Wheel_Right")
