"""Loose things: sacks, drums, tyres, crates, charpoys, chairs, umbrellas, lamps."""
import math

from meshlib import nz, shade
from parts import cable


def _sup(t, e):
    c = math.cos(t)
    return math.copysign(abs(c) ** e, c)


def sack(b, x, y, z, mat="M_Fabric", col="#d8c49a", rz=0, s=1.0, n=6):
    """Full sack lying flat."""
    def ring(k, zz):
        return [(.36 * k * _sup(math.tau * (i + .5) / n, .6), .22 * k * _sup(math.tau * (i + .5) / n - math.pi / 2, .6), zz) for i in range(n)]
    with b.at(x, y, z, rz=rz, s=s):
        b.grid([ring(.88, 0), ring(1, .1), ring(.72, .2)], mat, col, closed=True)
        b.face(ring(.72, .2), mat, col)


def sack_pile(b, x, y, z, mat="M_Fabric", nx=3, nz_=4, col="#d8c49a"):
    """Bonded stack of sacks, about .72 m per sack along x."""
    for k in range(nz_):
        for i in range(nx - (k % 2)):
            sack(b, x + (i + .5 * (k % 2)) * .7, y + .03 * b.rng.random(), z + k * .18, mat, shade(col, .8 + .2 * b.rng.random()), 4 * (b.rng.random() - .5) * 2)


def drum(b, x, y, z, mat="M_Plastic", col="#2d62a5", r=.28, h=.88, n=8):
    """Oil or water drum with one swage ring and a dark rim."""
    b.lathe([(r, z), (r, z + h * .45), (r * 1.05, z + h * .5), (r, z + h * .55), (r, z + h)], mat, col, n, x, y)
    b.face([(x + r * math.cos(math.tau * i / n), y + r * math.sin(math.tau * i / n), z + h) for i in range(n)], mat, shade(col, .55))


def tyre(b, x, y, z, mat="M_Rubber", r=.3, w=.18, flat=True, col=.03, rz=0, n=8):
    """Tyre lying flat, or standing with its axle along the local x axis."""
    with b.at(x, y, z + (0 if flat else r), rz=rz, ry=0 if flat else 90):
        o = 0 if flat else -w / 2
        i = r * .55
        p = [(r * .9, o), (r, o + w * .5), (r * .9, o + w), (i, o + w * .8), (i, o + w * .1)]
        b.lathe(p if flat else p + [p[0]], mat, col, n)


def heap(b, x, y, z, r, mat, col, h=.3, n=8, sy=1.0):
    """Lumpy mound."""
    g = b.rng
    R = []
    for k, t in ((1, 0), (.7, .62), (.01, 1)):
        ring = []
        for i in range(n):
            a = math.tau * i / n
            u, v = .88 + .2 * g.random(), .88 + .2 * g.random()
            ring.append((x + math.cos(a) * r * k * u, y + math.sin(a) * r * sy * k * v, z + h * t * (.85 + .3 * g.random() if 0 < t < 1 else 1)))
        R.append(ring)
    b.grid(R, mat, lambda i, k: shade(col, .72 + .28 * nz((i * 3.1, k * 2.3, x), 1.7)), closed=True, smooth=False)


def crate(b, x, y, z, mat="M_Wood", col="#d8b080", w=.5, d=.34, h=.28, fill=None, rz=0):
    """Slatted box, optionally heaped with produce."""
    with b.at(x, y, z, rz=rz):
        b.box(-w / 2, -d / 2, 0, w / 2, d / 2, h, mat, col, skip="td")
        b.bar((-w / 2, -d / 2 - .006, h * .5), (w / 2, -d / 2 - .006, h * .5), .03, "M_Dark")
        q = [(-w / 2, -d / 2, h * .85), (w / 2, -d / 2, h * .85), (w / 2, d / 2, h * .85), (-w / 2, d / 2, h * .85)]
        b.face(q, "M_Plastic", shade(fill, .8) if fill else .05)
        if fill:
            heap(b, 0, 0, h * .85, w * .44, "M_Plastic", fill, .14, 6, d / w)


def banana_bunch(b, x, y, z, mat="M_Plastic", col="#e6d25a", rz=0, s=1.0, tiers=3):
    """Hanging or heaped stem of bananas: tiers of flared fingers."""
    with b.at(x, y, z, rz=rz, s=s):
        for t in range(tiers):
            k = 1 - .15 * t
            r = [(.05, .05 + t * .18), (.2 * k, .08 + t * .18), (.23 * k, .22 + t * .18)]
            rows = [[(q * math.cos(math.tau * i / 7 + t), q * math.sin(math.tau * i / 7 + t), zz + (.04 if i % 2 else 0)) for i in range(7)] for q, zz in r]
            b.grid(rows, "M_Plastic", lambda a, i: shade(col, (.55 if i % 2 else 1) * (.7 + .15 * a)), closed=True, smooth=False)
        if tiers > 1:
            b.tube([(0, 0, 0), (0, 0, .75)], .03, "M_Plastic", "#7c7a3a")


def charpoy(b, x, y, z=0, rz=0, cloth="#a3242c", bolster="#8d1f2a", wood="M_Wood", fab="M_Fabric", L=1.9, W=.95):
    """Rope bed with turned legs, a cloth with a gold border and an optional bolster."""
    wc = "#f0c890"
    with b.at(x, y, z, rz=rz):
        for sx in (-1, 1):
            for sy in (-1, 1):
                b.lathe([(.03, 0), (.055, .3), (.05, .52)], wood, wc, 4, sx * (L / 2 - .05), sy * (W / 2 - .05))
        w, l = W / 2, L / 2
        for sy in (-1, 1):
            b.box(-l, sy * (w - .04) - .03, .39, l, sy * (w - .04) + .03, .45, wood, wc, skip="lr")
        for sx in (-1, 1):
            b.box(sx * (l - .04) - .03, -w, .39, sx * (l - .04) + .03, w, .45, wood, wc, skip="fb")
        c = cloth or "#d8c79c"
        rows = [[(u, v, zz) for u in (-l + .06, 0, l - .06)] for v, zz in ((-w + .03, .455), (0, .425), (w - .03, .455))]
        b.grid(rows, "M_Ajrak" if cloth == "ajrak" else fab, 1.0 if cloth == "ajrak" else c)
        for o in ((1, -1) if cloth else ()):
            y1 = -o * (w + .005)
            for z0, z1, k in ((.24, .46, "#7a1a22" if cloth == "ajrak" else shade(cloth, .8)), (.18, .24, "#d9a521")):
                b.face([(-l * .92, y1, z0), (l * .92, y1, z0), (l * .92, y1, z1), (-l * .92, y1, z1)][::o], fab, k)
        if bolster:
            b.cyl((-l * .8, -w * .8, .56), (-l * .8, w * .8, .56), .11, fab, bolster, 7, caps="td")


def chair(b, x, y, z=0, rz=0, col="#e0b01c", mat="M_Plastic"):
    """Moulded plastic armchair; the sitter faces -Y."""
    with b.at(x, y, z, rz=rz):
        for sx in (-1, 1):
            for y0, y1, h in ((-.24, -.19, .62), (.26, .19, .42)):
                b.tube([(sx * .25, y0, 0), (sx * .22, y1, h)], .028, mat, col)
            b.box(sx * .22 - .035, -.23, .61, sx * .22 + .035, .2, .64, mat, col, skip="fbd")
        b.box(-.21, -.21, .39, .21, .21, .42, mat, col, skip="b")
        for i in range(3):
            xx = -.14 + i * .14
            q = [(xx - .055, .2, .42), (xx + .055, .2, .42), (xx + .055, .26, .82), (xx - .055, .26, .82)]
            b.face(q, mat, shade(col, .9))
            b.face(q[::-1], mat, shade(col, .8))
        b.box(-.22, .24, .8, .22, .27, .9, mat, col, skip="d")


def table(b, x, y, z=0, w=.9, d=.9, h=.74, mat="M_Plastic", col="#e8e4da", rz=0):
    with b.at(x, y, z, rz=rz):
        b.box(-w / 2, -d / 2, h - .04, w / 2, d / 2, h, mat, col)
        for sx in (-1, 1):
            for sy in (-1, 1):
                cx, cy = sx * (w / 2 - .06), sy * (d / 2 - .06)
                b.box(cx - .025, cy - .025, 0, cx + .025, cy + .025, h - .04, mat, shade(col, .8), skip="td")


def bench(b, x, y, z=0, w=1.6, rz=0, mat="M_Wood", col="#f0c890"):
    with b.at(x, y, z, rz=rz):
        b.box(-w / 2, -.17, .42, w / 2, .17, .47, mat, col)
        for sx in (-1, 1):
            b.box(sx * (w / 2 - .12) - .04, -.15, 0, sx * (w / 2 - .12) + .04, .15, .42, mat, shade(col, .75), skip="td")


def umbrella(b, x, y, z=0, r=1.5, h=2.3, cols=("#e8e4da",), mat="M_Fabric", pole="M_Metal"):
    b.cyl((x, y, z), (x, y, z + h + .35), .025, pole, 1.0, 4, caps="")
    b.lathe([(.28, z), (.25, z + .1), (.03, z + .12)], "M_Concrete", 1.0, 6, x, y)
    n = 8
    e = [(x + r * math.cos(math.tau * i / n), y + r * math.sin(math.tau * i / n), z + h) for i in range(n)]
    for i in range(n):
        a, c = e[i], e[(i + 1) % n]
        k = cols[i % len(cols)]
        al, cl = (a[0], a[1], a[2] - .14), (c[0], c[1], c[2] - .14)
        b.face([a, c, (x, y, z + h + .42)], mat, k)
        b.face([c, a, (x, y, z + h + .39)], mat, shade(k, .6))
        b.face([al, cl, c, a], mat, shade(k, .9))
    with b.lod1():
        for i in range(0, n, 2):
            b.face([e[i], e[(i + 2) % n], (x, y, z + h + .42)], mat, cols[0])


def tube_light(b, x, y, z, w=1.1, fx=False):
    b.box(x - w / 2, y - .02, z, x + w / 2, y + .02, z + .04, "M_Emissive", "#eef4ff", skip="lrt")
    if fx:
        b.marker("Light", x, y, z - .05)


def bulb(b, x, y, z, fx=True, col="#ffdfae"):
    b.lathe([(.002, z), (.06, z + .06), (.02, z + .13)], "M_Emissive", col, 5, x, y)
    if fx:
        b.marker("Light", x, y, z - .05)


def lamp_post(b, x, y, z=0, h=6, arm=1.2, rz=0):
    """Yard lamp with an arm towards -Y."""
    with b.at(x, y, z, rz=rz):
        b.cyl((0, 0, 0), (0, 0, h), .07, "M_Metal", 1.0, 6, r2=.045)
        b.cyl((0, 0, h - .05), (0, -arm, h + .15), .03, "M_Metal", 1.0, 4, caps="")
        b.box(-.12, -arm - .4, h + .08, .12, -arm, h + .2, "M_Metal", "#8a8c8c")
        b.face([(-.09, -arm - .03, h + .075), (.09, -arm - .03, h + .075), (.09, -arm - .37, h + .075), (-.09, -arm - .37, h + .075)], "M_Emissive", "#fff0d0")
        b.marker("Light", 0, -arm - .2, h)


def festoon(b, p0, p1, n=8, sag=.4, mat="M_Plastic"):
    """Hanging wire with small bulbs."""
    cable(b, p0, p1, sag, mat, .012, 8, two=True)
    for i in range(n):
        t = (i + .5) / n
        x, y, z = (p0[k] + (p1[k] - p0[k]) * t for k in range(3))
        bulb(b, x, y, z - 4 * sag * t * (1 - t) - .12, False)
