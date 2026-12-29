"""Reusable building parts: shutters, doors, windows, railings, goods, roof clutter."""
import math

from meshlib import nz, shade, lin

GOODS = ["#c8332f", "#e0b321", "#2f7f4a", "#2c5fa8", "#e8e2d4", "#d96a2b", "#7a3f86", "#3aa3a8", "#c94f7c", "#8d5a34", "#f0d9a0", "#3b3b40"]
CLOTH = ["#b3262d", "#1e6f6a", "#d9a521", "#5b2f73", "#d4537d", "#244f93", "#e6ddc9", "#3f7d3a"]
STEEL = "#6f7478"
PIPE = "#8c8f90"
RUST = "#7a5238"
CEMENT = "#a49d90"


# ---- openings --------------------------------------------------------
def shutter(b, x0, x1, z0, z1, y, up=0.0, col=1.0, mat="M_Shutter", band=None):
    """Roller shutter: slats come from the texture; guides, bottom rail and hasps are modelled. up: 0 closed .. 1 open."""
    zb = z0 + (z1 - z0) * up
    n = 4 if band else 1
    for i in range(n):
        a, c = zb + (z1 - zb) * i / n, zb + (z1 - zb) * (i + 1) / n
        b.face([(x0, y, a), (x1, y, a), (x1, y, c), (x0, y, c)], mat, band if band and i % 2 else col)
    b.box(x0, y - .05, zb - .02, x1, y, zb + .07, mat, shade(col, .6), skip="blrd")
    for x in (x0, x1 - .06):
        b.box(x, y - .07, z0, x + .06, y, z1, mat, shade(col, .5), skip="btd" + ("l" if x == x0 else "r"))
    if up < .3:
        for x in (x0 + .3, x1 - .3):
            b.box(x - .05, y - .09, zb + .01, x + .05, y - .05, zb + .13, "M_Metal", .3, skip="bd")
    with b.lod1():
        b.face([(x0, y, zb), (x1, y, zb), (x1, y, z1), (x0, y, z1)], mat, shade(col, .75))


def steel_door(b, x0, x1, z0, z1, y, mat="M_PaintTint", col=1.0, trim=None, ajar=0, spikes=False, ribs=3):
    """Two-leaf pressed steel door: frame, ribs, cross rails, sliding bolt. ajar: degrees of the right leaf."""
    trim = shade(col, .7) if trim is None else trim
    w = (x1 - x0) / 2
    for side in (0, 1):
        with b.at(x1 if side else x0, y, 0, rz=(-ajar if side else 0)):
            a, c = (-w, 0) if side else (0, w)
            with b.both():
                b.face([(a, 0, z0), (c, 0, z0), (c, 0, z1), (a, 0, z1)], mat, col)
            if ajar:
                b.face([(c, .03, z0), (a, .03, z0), (a, .03, z1), (c, .03, z1)], mat, shade(col, .5))
            for k in range(ribs):
                xx = a + (c - a) * (k + .5) / ribs
                b.bar((xx, -.03, z0 + .1), (xx, -.03, z1 - .1), .06, mat, col, .03)
            for zz in (z0 + .05, z0 + (z1 - z0) * .42, z1 - .05):
                b.bar((a, -.045, zz), (c, -.045, zz), .1, mat, trim)
            for xx in (a + .035, c - .035):
                b.bar((xx, -.045, z0), (xx, -.045, z1), .07, mat, trim)
            if spikes:
                for k in range(5):
                    xx = a + (c - a) * (k + .5) / 5
                    b.face([(xx - .03, 0, z1), (xx + .03, 0, z1), (xx, 0, z1 + .16)], mat, trim)
                    b.face([(xx + .03, 0, z1), (xx - .03, 0, z1), (xx, 0, z1 + .16)], mat, trim)
    zc, m = z0 + (z1 - z0) * .47, (x0 + x1) / 2
    if not ajar:
        b.box(m - .22, y - .08, zc, m + .16, y - .045, zc + .04, "M_Metal", .4, skip="b")


def window(b, x0, x1, z0, z1, y, mat="M_Plastic", fcol="#5a4632", bars=4, glass="#1a2429", sill=None, curtain=None, gcol="#2a2c2e", panes=2):
    """Window set back at y: dark glass, frame, mullions, security grille, optional sill (mat, colour)."""
    b.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], "M_Glass")
    if curtain:
        xc = x0 + (x1 - x0) * .38
        b.face([(x0, y - .01, z0), (xc, y - .01, z0), (xc - .1, y - .01, z1), (x0, y - .01, z1)], "M_Fabric", shade(curtain, .45))
    f = .06
    for z in (z0 + f / 2, z1 - f / 2):
        b.bar((x0, y - .03, z), (x1, y - .03, z), f, mat, fcol)
    for i in range(panes + 1):
        x = x0 + f / 2 + (x1 - x0 - f) * i / panes
        b.bar((x, y - .03, z0), (x, y - .03, z1), f, mat, fcol)
    if bars:
        for i in range(bars):
            x = x0 + (x1 - x0) * (i + .5) / bars
            b.bar((x, y - .1, z0), (x, y - .1, z1), .02, mat, gcol)
        for t in (.2, .8):
            z = z0 + (z1 - z0) * t
            b.bar((x0, y - .104, z), (x1, y - .104, z), .024, mat, gcol)
    if sill:
        b.box(x0 - .07, y - .28, z0 - .07, x1 + .07, y - .02, z0, sill[0], sill[1], skip="b")


def chajja(b, x0, x1, z, y, d, mat, col=1.0, t=.08, drop=.0):
    """Concrete sunshade ledge projecting d in front of y."""
    lo, hi = z - drop, z + t - drop
    with b.both():
        b.face([(x0, y - d, lo), (x1, y - d, lo), (x1, y - d, hi), (x0, y - d, hi)], mat, col)
        b.face([(x0, y - d, hi), (x1, y - d, hi), (x1, y, z + t), (x0, y, z + t)], mat, col)
        b.face([(x0, y, z), (x1, y, z), (x1, y - d, lo), (x0, y - d, lo)], mat, shade(col, .8))
    b.face([(x0, y, z), (x0, y - d, lo), (x0, y - d, hi), (x0, y, z + t)], mat, col)
    b.face([(x1, y - d, lo), (x1, y, z), (x1, y, z + t), (x1, y - d, hi)], mat, col)


def side_wall(b, s, hw, y0, y1, h, base=None, zb=1.0, low=True):
    """Breaks up a blank side wall (s: -1 left, 1 right): roof edge, two framed ventilators, optional painted base (material, colour).
    low: roof edge and ventilators are in the simple model too; the base always is."""
    def quad(ya, yb, za, zc, out, mat, col):
        x = s * (hw + out)
        b.face([(x, ya, za), (x, yb, za), (x, yb, zc), (x, ya, zc)][::s], mat, col)
    far = b.both if low else b.lod0
    if base:
        with b.both():
            quad(y0, y1, 0, zb, .006, *base)
    with far():
        quad(y0, y1, h - .13, h, .004, "M_Concrete", .95)
    for y in (y0 + 1.1, y0 + 3.4):
        quad(y - .42, y + .42, h - 1.17, h - .68, .004, "M_Concrete", 1.1)
        with far():
            quad(y - .33, y + .33, h - 1.08, h - .77, .009, "M_Dark", 1.0)


def streaks(b, x0, x1, ztop, y, mat, col=1.0, n=4, length=.9):
    """Soft rain streaks: opaque quads 5 mm proud, dark at the top centre and wall-coloured at the edges."""
    k, c0 = shade(col, 1), shade(col, .6)
    r = b.rng
    for i in range(n):
        x = x0 + (x1 - x0) * (i + .2 + .6 * r.random()) / n
        w, h = .04 + .08 * r.random(), length * (.4 + .6 * r.random())
        q = y - .008
        b.face([(x - w, q, ztop - h * .8), (x, q, ztop - h), (x, q, ztop), (x - w, q, ztop)], mat, [k, k, c0, k])
        b.face([(x, q, ztop - h), (x + w, q, ztop - h * .8), (x + w, q, ztop), (x, q, ztop)], mat, [k, k, k, c0])


def patch(b, x, z, w, h, y, mat, col=1.0, n=9):
    """Irregular patch (fallen plaster, repair) facing -Y."""
    r = b.rng
    pts = []
    for i in range(n):
        t = math.tau * i / n
        pts.append((x + w / 2 * math.cos(t) * (.62 + .38 * r.random()), y - .009, z + h / 2 * math.sin(t) * (.62 + .38 * r.random())))
    b.face(pts, mat, col)


def posters(b, spots, y, mat="M_Plastic", tilt=3):
    """Paper bills in plain colours. spots: [(x, z, w, h, colour)]."""
    for x, z, w, h, c in spots:
        with b.at(x, y - .008, z, ry=(b.rng.random() - .5) * 2 * tilt):
            b.face([(0, 0, 0), (w, 0, 0), (w, 0, h), (0, 0, h)], mat, shade(c, .8))
            b.face([(w * .1, -.004, h * .55), (w * .9, -.004, h * .55), (w * .9, -.004, h * .9), (w * .1, -.004, h * .9)], mat, shade("#f0ead8", .75))


def plinth(b, x0, x1, d, z, mat, col=1.0, step=.32, n=6, chip=.07):
    """Raised floor edge with a broken front lip and a worn lower step in front of y = 0."""
    r = b.rng
    xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    e = [(r.random() ** 2 * chip, r.random() ** 2 * chip) for _ in xs]
    e[0] = e[-1] = (0, 0)
    y0 = -.06
    for i in range(n):
        a, c, p, q = xs[i], xs[i + 1], e[i], e[i + 1]
        b.face([(a, y0, 0), (c, y0, 0), (c, y0, z - .05 - q[1]), (a, y0, z - .05 - p[1])], mat, shade(col, .9))
        b.face([(a, y0, z - .05 - p[1]), (c, y0, z - .05 - q[1]), (c, y0 + .04 + q[0], z), (a, y0 + .04 + p[0], z)], mat, shade(col, .75))
        b.face([(a, y0 + .04 + p[0], z), (c, y0 + .04 + q[0], z), (c, d, z), (a, d, z)], mat, col)
    with b.lod1():
        b.box(x0, y0, 0, x1, d, z, mat, col, skip="lrbd")
    if step:
        a, c = x0 + (x1 - x0) * .2, x1 - (x1 - x0) * .2
        b.prism([(a, y0 - step), (c - .12, y0 - step), (c, y0 - step + .1), (c, y0), (a, y0)], 0, z * .5, mat, shade(col, .92))


def interior(b, x0, x1, z0, z1, y0, y1, mat="M_Plaster", front=.5, back=.1, tint="#cfc6b2", floor="#7d7468", fmat="M_Concrete"):
    """Room seen from the street, darkening with depth."""
    ti, tb, fl, fb = shade(tint, front), shade(tint, back), shade(floor, front), shade(floor, back)
    b.face([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], mat, [ti, tb, tb, ti])
    b.face([(x1, y1, z0), (x1, y0, z0), (x1, y0, z1), (x1, y1, z1)], mat, [tb, ti, ti, tb])
    b.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], fmat, [fl, fl, fb, fb])
    b.face([(x0, y1, z1), (x1, y1, z1), (x1, y0, z1), (x0, y0, z1)], mat, [tb, tb, ti, ti])
    b.face([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], mat, tb)
    with b.lod1():
        b.face([(x0, y0 + .02, z0), (x1, y0 + .02, z0), (x1, y0 + .02, z1), (x0, y0 + .02, z1)], "M_Dark")


def shelves(b, x0, x1, z0, z1, y, mat="M_Plastic", rows=4, per=7, d=.3, k=.6, frame="#7c5a3a", tops=False):
    """Wall rack of boxed and folded goods facing -Y: one quad per item (tops adds its upper face)."""
    r = b.rng
    h = (z1 - z0) / rows
    b.face([(x0, y + d * .6, z0), (x1, y + d * .6, z0), (x1, y + d * .6, z1), (x0, y + d * .6, z1)], mat, shade(frame, k * .6))
    for i in range(rows):
        z = z0 + h * i
        b.box(x0, y, z, x1, y + d * .6, z + .03, mat, shade(frame, k), skip="blrd")
        x = x0 + .02
        run = r.choice(GOODS)
        while x < x1 - .06:
            w = min((x1 - x0) / per * (.6 + .8 * r.random()), x1 - x - .01)
            if r.random() < .6:
                run = r.choice(GOODS)
            hh = h * (.45 + .42 * r.random())
            yy, e, zt = y + .03 + .1 * r.random(), x + w * .92, z + .03 + hh
            c = shade(run, min(1, k * (1 + .4 * r.random())))
            b.face([(x, yy, z + .03), (e, yy, z + .03), (e, yy, zt), (x, yy, zt)], mat, c)
            if tops:
                b.face([(x, yy, zt), (e, yy, zt), (e, y + d * .6, zt), (x, y + d * .6, zt)], mat, shade(c, .8))
            x += w


def counter(b, x0, x1, y0, y1, z0, h, mat="M_Plastic", body="#8a5a34", goods=True, k=.7, per=6):
    """Glass-fronted counter with goods on show."""
    b.box(x0, y0, z0, x1, y1, z0 + h * .35, "M_Wood", shade("#e0b080", k), skip="db")
    if goods:
        shelves(b, x0 + .03, x1 - .03, z0 + h * .36, z0 + h * .94, y0 + .06, mat, 2, per, .3, k)
    b.box(x0, y0, z0 + h * .95, x1, y1, z0 + h, mat, shade("#b9c6c6", k), skip="db")
    for x in (x0 + .015, x1 - .015):
        b.bar((x, y0, z0 + h * .35), (x, y0, z0 + h * .95), .03, mat, shade("#b9bcbc", k))


def snack_strips(b, x0, x1, z1, y, mat="M_Plastic", n=8, drop=.8, k=.85):
    """Hanging strips of small bright packets."""
    r = b.rng
    for i in range(n):
        x = x0 + (x1 - x0) * (i + .5) / n
        c = r.choice(GOODS[:10])
        h = drop / 5
        for j in range(r.randint(3, 5)):
            z = z1 - j * h
            t = .02 * math.sin(i * 2.1 + j)
            b.face([(x - .06, y + t, z - h * .92), (x + .06, y - t, z - h * .92), (x + .055, y, z), (x - .055, y, z)], mat, shade(c, k * (.75 + .25 * r.random())))


# ---- shade and structure --------------------------------------------
def corrugated(b, x0, x1, y0, z0, y1, z1, mat="M_MetalCorrugated", pitch=.3077, amp=.028, col="#f0ece2", rust="#b07a55", under=.5):
    """Corrugated sheet from the front edge (y0, z0) to the back (y1, z1): coarse folds modelled, fine ones in the texture."""
    n = max(2, round((x1 - x0) / pitch)) * 2
    seed = b.rng.random() * 50
    R = [[(x0 + (x1 - x0) * c / n, y, z + (amp if c % 2 else -amp)) for c in range(n + 1)] for y, z in ((y0, z0), (y1, z1))]
    a, d = lin(col), lin(rust)

    def tone(r, c):
        k = min(1, max(0, (nz((c * .13, r * .7, seed), 1.4) - .42) * 3 + (.25 if r == 0 else 0)))
        return tuple(a[i] * (1 - k) + d[i] * k for i in range(3))
    L = math.dist((y0, z0), (y1, z1))
    b.grid(R, mat, tone, lambda r, c: (x0 + (x1 - x0) * c / n, L * r), smooth=False)
    b.face([(x1, y0, z0 - amp), (x0, y0, z0 - amp), (x0, y1, z1 - amp), (x1, y1, z1 - amp)], mat, under)
    with b.lod1():
        b.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], mat, col)
        b.face([(x1, y0, z0 - .02), (x0, y0, z0 - .02), (x0, y1, z1 - .02), (x1, y1, z1 - .02)], mat, under)


def cloth_awning(b, x0, x1, y0, z0, y1, z1, mat="M_Fabric", cols=("#b3262d", "#e6ddc9"), n=8, sag=.09, valance=.2):
    """Sagging striped cloth with a scalloped front edge."""
    R = []
    for t in (0, .5, 1):
        R.append([(x0 + (x1 - x0) * c / n, y0 + (y1 - y0) * t,
                   z0 + (z1 - z0) * t - sag * math.sin(math.pi * t) - .03 * math.sin(math.pi * 3 * c / n)) for c in range(n + 1)])
    for c in range(n):
        s = cols[c % len(cols)]
        b.grid([[row[c], row[c + 1]] for row in R], mat, s, two=True)
        a, d = R[0][c], R[0][c + 1]
        m = ((a[0] + d[0]) / 2, a[1] - .015, min(a[2], d[2]) - valance)
        lo, ro = (a[0], a[1], a[2] - valance * .65), (d[0], d[1], d[2] - valance * .65)
        b.face([lo, m, ro, d, a], mat, s)
    with b.lod1():
        c = tuple(sum(shade(k, 1)[i] for k in cols) / len(cols) for i in range(3))
        b.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], mat, c)
        b.face([(x1, y0, z0 - .02), (x0, y0, z0 - .02), (x0, y1, z1 - .02), (x1, y1, z1 - .02)], mat, shade(c, .5))
        b.face([(x0, y0, z0 - valance), (x1, y0, z0 - valance), (x1, y0, z0), (x0, y0, z0)], mat, c)


def pipe(b, p0, p1, r=.025, mat="M_Metal", col=1.0, n=4):
    b.cyl(p0, p1, r, mat, col, n, caps="")


def railing(b, x0, x1, z, h, y, mat="M_Metal", col="#5a5f63", step=.25, cross=False):
    """Steel railing along x, seen from both sides through thin uprights."""
    b.bar((x0, y - .02, z + h), (x1, y - .02, z + h), .05, mat, col, .05)
    b.bar((x0, y - .01, z + .1), (x1, y - .01, z + .1), .035, mat, col)
    n = max(1, round((x1 - x0) / step))
    for i in range(n + 1):
        x = x0 + .02 + (x1 - x0 - .04) * i / n
        b.bar((x, y, z), (x, y, z + h), .025 if i % 4 else .045, mat, col, 0 if i % 4 else .04)
    if cross:
        b.bar((x0, y - .01, z + h * .7), (x1, y - .01, z + h * .7), .03, mat, col)


def balusters(b, x0, x1, z, h, y, mat="M_Concrete", col=1.0, step=.4, t=.14, n=4):
    """Precast concrete balustrade along x."""
    b.box(x0, y, z, x1, y + t, z + .08, mat, col, skip="dlr")
    b.box(x0, y - .02, z + h - .1, x1, y + t + .02, z + h, mat, col)
    k = max(1, round((x1 - x0) / step))
    H = h - .18
    for i in range(k):
        b.lathe([(.035, z + .08), (.075, z + .08 + H * .4), (.035, z + h - .1)], mat, col, n, x0 + (x1 - x0) * (i + .5) / k, y + t / 2)
    with b.lod1():
        b.box(x0, y, z + h - .14, x1, y + t, z + h, mat, col, skip="lr")
        for i in range(3):
            x = x0 + (x1 - x0) * (i + .5) / 3
            b.face([(x - .1, y, z), (x + .1, y, z), (x + .1, y, z + h - .14), (x - .1, y, z + h - .14)], mat, col)


def jali(b, x0, x1, z, h, y, mat="M_Brick", col=1.0, cell=.44, t=.12):
    """Openwork parapet: two courses of piers with gaps and a coping."""
    n = max(1, round((x1 - x0) / cell))
    w = (x1 - x0) / n
    c = (h - .08) / 2
    for i in range(2):
        for k in range(n + i):
            a = x0 + (k - .5 * i) * w + .07
            b.box(max(x0, a), y, z + c * i, min(x1, a + w * .6), y + t, z + c * (i + 1), mat, shade(col, .85 + .15 * ((k * 7 + i) % 3) / 2), skip="td")
    with b.both():
        b.box(x0, y - .01, z + h - .08, x1, y + t + .01, z + h, "M_Concrete", 1.0, skip="lr")


# ---- roof clutter ----------------------------------------------------
def tank(b, x, y, z, r=.55, h=1.1, mat="M_Plastic", col="#2d62a5", stand=.3, n=8, low=True):
    """Ribbed plastic water tank on brick feet."""
    if stand:
        for dx in (-.35, .35):
            b.box(x + dx - .1, y - .4, z, x + dx + .1, y + .4, z + stand, "M_Brick", 1.0, skip="dt")
    z += stand
    c = lambda i, k: shade(col, .75 if i in (1,) else 1)
    b.lathe([(r, z), (r * .97, z + h * .45), (r, z + h * .5), (r * .98, z + h * .82), (r * .35, z + h), (r * .33, z + h * 1.1)], mat, c, n, x, y)
    b.face([(x + r * .33 * math.cos(math.tau * i / n), y + r * .33 * math.sin(math.tau * i / n), z + h * 1.1) for i in range(n)], mat, col)
    if low:
        with b.lod1():
            b.box(x - r * .85, y - r * .85, z - stand, x + r * .85, y + r * .85, z + h, mat, col, skip="db")


def dish(b, x, y, z, r=.6, mat="M_Metal", col="#e8e8e4", rz=20):
    """Satellite dish with feed arm."""
    pipe(b, (x, y, z), (x, y, z + .7), .03, n=3)
    with b.at(x, y - .08, z + .75, rz=rz, rx=50):
        n = 9
        R = [[(q * math.cos(math.tau * i / n), q * math.sin(math.tau * i / n), zz) for i in range(n)] for q, zz in ((.002, 0), (r, r * .25))]
        b.grid(R, mat, col, closed=True, two=True)
        b.tube([(0, -r * .9, r * .24), (0, 0, r * .85)], .015, mat, 1.0)


def ac_unit(b, x, y, z, mat="M_Plastic", w=.8, col="#d3d0c4"):
    """Split AC outdoor unit on brackets in front of the wall at y."""
    y0 = y - .34
    b.box(x, y0, z, x + w, y - .04, z + .55, mat, col, skip="b")
    cx, cz, r = x + w * .4, z + .28, .21
    b.face([(cx + r * math.cos(math.tau * i / 8), y0 - .008, cz + r * math.sin(math.tau * i / 8)) for i in range(8)], "M_Dark")
    b.bar((cx - r, y0 - .015, cz), (cx + r, y0 - .015, cz), .025, mat, "#9a978d")
    b.bar((cx, y0 - .015, cz - r), (cx, y0 - .015, cz + r), .025, mat, "#9a978d")
    for xx in (x + .1, x + w - .1):
        b.tube([(xx, y0 + .05, z - .02), (xx, y, z - .3)], .018, "M_MetalRust")
    b.bar((x + w + .05, y - .02, z - .9), (x + w + .05, y - .02, z + .1), .035, mat, "#e6e2d5")


def rebar(b, x, y, z, h=.8, r=.13, n=3):
    """Column starter bars left for the next storey."""
    g = b.rng
    for i in range(n):
        dx, dy = (-r, r, r, -r)[i], (-r, -r, r, r)[i]
        b.tube([(x + dx, y + dy, z), (x + dx + .1 * (g.random() - .5), y + dy + .1 * (g.random() - .5), z + h * (.7 + .3 * g.random()))], .014, "M_MetalRust")


def cable(b, p0, p1, sag=.25, mat="M_Plastic", r=.013, seg=5, col=.02, two=False):
    """Slack cable as a thin ribbon facing -Y."""
    rows = [[], []]
    for i in range(seg + 1):
        t = i / seg
        x, y, z = (p0[k] + (p1[k] - p0[k]) * t - (4 * sag * t * (1 - t) if k == 2 else 0) for k in range(3))
        rows[0].append((x, y, z - r))
        rows[1].append((x, y, z + r))
    b.grid(rows, mat, col, smooth=False, two=two)


def drain(b, x, y, z0, z1, mat="M_Plastic", col="#8f8a80", r=.05):
    """Rain pipe on a wall at y with a kicked-out foot."""
    b.cyl((x, y - .07, z1), (x, y - .07, z0 + .2), r, mat, col, 5, caps="")
    b.cyl((x, y - .07, z0 + .2), (x, y - .2, z0 + .06), r, mat, col, 5, caps="")
    b.box(x - .08, y - .13, z0 + 1.2, x + .08, y, z0 + 1.24, "M_MetalRust", 1.0, skip="b")


def mast(b, x, y, z, h, mat="M_Metal"):
    """TV aerial."""
    pipe(b, (x, y, z), (x, y, z + h), .022, mat, n=3)
    za = z + h * .92
    b.tube([(x - .4, y, za), (x + .4, y, za)], .012, mat)
    for i in range(4):
        xx = x - .3 + i * .2
        b.tube([(xx, y - .25 + i * .03, za), (xx, y + .25 - i * .03, za)], .009, mat)


def laundry(b, x0, x1, y, z, mat="M_Fabric", n=4):
    """Washing on a line."""
    cable(b, (x0, y, z), (x1, y, z), .04, seg=2, r=.008)
    w = (x1 - x0) / n
    for i in range(n):
        c = b.rng.choice(CLOTH)
        a = x0 + w * i + .05
        h = .5 + .5 * b.rng.random()
        q = [(a, y, z - .06 - h), (a + w * .75, y + .05, z - .06 - h * .95), (a + w * .75, y, z - .05), (a, y, z - .05)]
        b.face(q, mat, c)
        b.face(q[::-1], mat, shade(c, .7))
