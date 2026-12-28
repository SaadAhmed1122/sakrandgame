"""Town institutions: bank branch, government school, government office, green-tiled bazaar mosque."""
import math

from meshlib import Builder, opening_profile, shade
from furnish import bench, bulb, chair, lamp_post, table, tube_light
from houses import door
from parts import (ac_unit, chajja, cloth_awning, dish, drain, pipe, posters, rebar, shutter, streaks, tank, window)
from sites import bush, flagpole, kerb, mass, pad, post, slab, tree, walls

P, C, B, WD, ST, PW, MB, PL = "M_Plaster", "M_Concrete", "M_Brick", "M_Wood", "M_Metal", "M_PlasterWhite", "M_Marble", "M_Plastic"
TILE = "M_TileBlueWhite"


# ---- shared pieces ---------------------------------------------------
def ground(b, x0, y0, x1, y1, z, mat, col=1.0, cell=3.0, far=8.0):
    """Level surface in cells (metres, near and far), so that baked shade stays beside the walls in both levels."""
    for level, size in ((b.lod0, cell), (b.lod1, far)):
        n, m = max(1, round((x1 - x0) / size)), max(1, round((y1 - y0) / size))
        X = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
        Y = [y0 + (y1 - y0) * i / m for i in range(m + 1)]
        with level():
            for a, c in zip(X, X[1:]):
                for d, e in zip(Y, Y[1:]):
                    b.face([(a, d, z), (c, d, z), (c, e, z), (a, e, z)], mat, col)


def joints(b, x0, x1, y, zs, holes, mat, col, w=.018):
    """Horizontal tile joints on a wall at y, interrupted at the openings."""
    for z in zs:
        x = x0
        for h in sorted(q for q in holes if q[2] - .03 < z < q[3] + .03) + [(x1, x1)]:
            if h[0] - x > .05:
                b.bar((x, y - .004, z), (h[0], y - .004, z), w, mat, col)
            x = h[1]


def shell(b, x0, y0, x1, y1, h, mat, col=1.0, parapet=.8, roof="M_Roof", sides="lrb"):
    """Plain walls behind a separately built front, with roof slab, inner parapet and coping."""
    zr, t = h - parapet, .18
    with b.both():
        if "l" in sides:
            b.face([(x0, y1, 0), (x0, y0, 0), (x0, y0, h), (x0, y1, h)], mat, col)
        if "r" in sides:
            b.face([(x1, y0, 0), (x1, y1, 0), (x1, y1, h), (x1, y0, h)], mat, col)
        if "b" in sides:
            b.face([(x1, y1, 0), (x0, y1, 0), (x0, y1, h), (x1, y1, h)], mat, col)
    ground(b, x0, y0, x1, y1, zr, roof)
    for a, c, d, e, s in ((x0, y0, x1, y0 + t, "dflr"), (x0, y1 - t, x1, y1, "dblr"),
                          (x0, y0 + t, x0 + t, y1 - t, "dlfb"), (x1 - t, y0 + t, x1, y1 - t, "drfb")):
        b.box(a, c, zr, d, e, h, mat, shade(col, .9), skip=s, top=.95)


def arch_frame(b, h, y, w, d, mat, col=1.0, sill=True):
    """Raised band round an opening (x0, x1, z0, z1, kind), d proud of the wall at y."""
    x0, x1, z0, z1 = h[:4]
    k = h[4] if len(h) > 4 else "rect"
    I = [(x0, z0)] + opening_profile(x0, x1, z1, k) + [(x1, z0)]
    O = [(x0 - w, z0)] + opening_profile(x0 - w, x1 + w, z1 + w, k) + [(x1 + w, z0)]
    q = y - d
    for i, o, i2, o2 in zip(I, O, I[1:], O[1:]):
        b.face([(i[0], q, i[1]), (i2[0], q, i2[1]), (o2[0], q, o2[1]), (o[0], q, o[1])], mat, col)
        b.face([(o[0], q, o[1]), (o2[0], q, o2[1]), (o2[0], y, o2[1]), (o[0], y, o[1])], mat, shade(col, .85))
        b.face([(i2[0], q, i2[1]), (i[0], q, i[1]), (i[0], y, i[1]), (i2[0], y, i2[1])], mat, shade(col, .7))
    if sill:
        b.box(x0 - w - .05, y - d - .08, z0 - .12, x1 + w + .05, y, z0, mat, col, skip="b")


def arch_glass(b, h, y, col, mat=WD, rows=2):
    """Glazing that fills an arched opening, with a mullion, glazing bars and a rail at the spring line."""
    x0, x1, z0, z1 = h[:4]
    top = opening_profile(x0, x1, z1, h[4])
    b.face([(x0, y, z0), (x1, y, z0)] + [(x, y, z) for x, z in reversed(top)], "M_Glass")
    spring, m = top[0][1], (x0 + x1) / 2
    b.bar((m, y - .03, z0), (m, y - .03, z1 - .02), .06, mat, col)
    for x in (x0 + .035, x1 - .035):
        b.bar((x, y - .03, z0), (x, y - .03, spring), .07, mat, col)
    for i in range(rows + 1):
        z = z0 + .035 + (spring - z0 - .035) * i / rows
        b.bar((x0, y - .035, z), (x1, y - .035, z), .06, mat, col)


def arcade(b, x0, x1, y, n, w, floors, h, mat, col, trim, t=.3, kind="arch"):
    """Arched verandah front along x with n bays. floors: [(sill, crown), ...]; the ground floor is open to walk through."""
    p = (x1 - x0) / n
    cx = [x0 + p * (i + .5) for i in range(n)]
    b.wall(x0, x1, 0, h, y, mat, col, [(c - w / 2, c + w / 2, z0, z1, kind) for c in cx for z0, z1 in floors], t, back=True)
    edge = [x0] + [v for c in cx for v in (c - w / 2, c + w / 2)] + [x1]
    for a, c in zip(edge[::2], edge[1::2]):
        b.box(a - (.03 if a > x0 else 0), y - .04, 0, c + (.03 if c < x1 else 0), y + t + .03, .7, mat, trim, skip="d")
        b.solid(a, y, c, y + t, h)
    for z0, _ in floors[1:]:
        for c in cx:   # painted panel under each upper arch
            b.box(c - w / 2 + .1, y - .03, z0 - .72, c + w / 2 - .1, y, z0 - .14, mat, trim, skip="bd")
            b.box(c - w / 2 - .06, y - .07, z0 - .06, c + w / 2 + .06, y + t + .03, z0 + .02, mat, trim)


def gate_leaf(b, x, y, w, h, rz, col, mat=ST):
    """Iron gate leaf hinged at (x, y): sheet below, bars and spikes above, seen from both sides."""
    with b.at(x, y, 0, rz=rz):
        with b.both():
            for o in (1, -1):
                b.face([(0, 0, .12), (w, 0, .12), (w, 0, 1.1), (0, 0, 1.1)][::o], mat, col)
        with b.lod1():
            for o in (1, -1):
                b.face([(0, 0, 1.1), (w, 0, 1.1), (w, 0, h), (0, 0, h)][::o], mat, shade(col, .8))
        for xx in (0, w - .06):
            b.box(xx, -.03, .08, xx + .06, .03, h, mat, shade(col, .75))
        for z in (.12, 1.08, h - .22):
            b.box(.06, -.028, z, w - .06, .028, z + .06, mat, shade(col, .75), skip="lr")
        k = max(3, round(w / .19))
        for i in range(k):
            xx = .06 + (w - .12) * (i + .5) / k
            b.box(xx - .014, -.014, 1.14, xx + .014, .014, h, mat, shade(col, .75), skip="td")
            for o in (1, -1):
                b.face([(xx - .035, 0, h), (xx + .035, 0, h), (xx, 0, h + .15)][::o], mat, "#e0b040")


def solar(b, x, y, z, n=4, tilt=20):
    """Row of n roof panels, low edge towards -Y, on a steel frame."""
    w, l, t = 1.04, 1.9, math.radians(tilt)
    with b.at(x, y, z + .3, rx=tilt):
        with b.lod1():
            b.face([(0, 0, 0), (n * w, 0, 0), (n * w, l, 0), (0, l, 0)], PL, "#1a2c50")
        for i in range(n):
            a = i * w
            b.box(a, 0, -.04, a + w - .04, l, 0, PL, "#b9bec4", top=shade("#1a2c50", 1))
            for k in (1, 2):
                b.face([(a + .03, l * k / 3 - .008, .004), (a + w - .07, l * k / 3 - .008, .004), (a + w - .07, l * k / 3 + .008, .004), (a + .03, l * k / 3 + .008, .004)], PL, "#8fa0b8")
            m = a + (w - .04) / 2
            b.face([(m - .008, .03, .004), (m + .008, .03, .004), (m + .008, l - .03, .004), (m - .008, l - .03, .004)], PL, "#8fa0b8")
    for i in range(n + 1):
        xx = x + min(i * w, n * w - .06) + .02
        for yy in (.15, 1.7):
            pipe(b, (xx, y + yy * math.cos(t), z), (xx, y + yy * math.cos(t), z + .28 + yy * math.sin(t)), .025, ST, 1.0, 4)


def onion(b, x, y, z, R, H, col, drum, n=20, rows=8, low=8, band="#e9e4d2", gold="#e0b040"):
    """Dome on a banded drum with a gilt finial. Returns the height of the tip."""
    b.lathe([(R * .93, z), (R * .93, z + drum)], PW, band, n, x, y)
    b.lathe([(R * .94, z + drum * .3), (R * .97, z + drum * .34), (R * .97, z + drum * .56), (R * .94, z + drum * .6)], PW, shade(col, .45), n, x, y)
    b.lathe([(R * .93, z + drum - .02), (R * 1.07, z + drum + .05), (R * 1.07, z + drum + .17), (R * .98, z + drum + .2)], PW, band, n, x, y)
    z += drum + .18
    prof = []
    for i in range(rows):
        a = math.pi / 2 * i / rows
        prof.append((R * math.cos(a) ** .92 * (1 + .12 * math.sin(2 * a)), z + H * .94 * math.sin(a)))
    prof.append((.03 * R, z + H))
    b.lathe(prof, PW, lambda r, c: shade(col, 1 if c % 2 else .9), n, x, y)
    f = R * .42 + .35
    b.lathe([(R * .16, z + H * .965), (.05 * f, z + H + .12 * f), (.15 * f, z + H + .28 * f), (.05 * f, z + H + .44 * f), (.1 * f, z + H + .56 * f),
             (.035 * f, z + H + .68 * f), (.004, z + H + f)], PL, gold, 8, x, y)
    with b.lod1():
        b.lathe([(R * .95, z - drum - .18), (R * .95, z)], PW, band, low, x, y)
        b.lathe([(R, z), (R * 1.0, z + H * .36), (R * .77, z + H * .67), (R * .3, z + H * .93), (.07 * f, z + H), (.01, z + H + f)], PW, col, low, x, y)
    return z + H + f


# ---- bank ------------------------------------------------------------
def bank():
    """Two-storey branch with a tiled front, shuttered glass doors, ATM cabin and roof solar. Lot 14 x 14."""
    b = Builder(321)
    X, y, H = 6.6, 2.0, 8.1
    cream, grey, body = "#f3e6c8", "#8d9296", "#e6d9bd"
    pad(b, -7, 0, 7, 14, "M_Paving")
    D, Wn = (-2.6, 1.4, .15, 3.0), (-5.9, -3.7, 1.0, 2.7)
    b.wall(-X, X, 0, 3.5, y, MB, cream, [D, Wn], .3)
    U = [(c - .75, c + .75, 5.75, 7.1) for c in (-4.75, -1.9, .7, 3.1, 5.25)]
    b.wall(-X, X, 3.5, H, y, MB, cream, U, .22)
    joints(b, -X, X, y, [.8 + .6 * i for i in range(12)], [D, Wn] + U, MB, "#a39a86")
    shell(b, -X, y, X, 13.7, H, P, body, .9)
    for x0, x1 in ((-X, -X + .5), (-3.35, -2.85), (1.65, 2.15), (X - .5, X)):   # grey tiled pilasters
        with b.both() if abs(x0 + x1) < X else b.lod0():   # at the corners they would darken the plain far wall
            b.box(x0, y - .1, 0, x1, y, H, MB, grey, skip="bdt")
    for x0, x1 in ((-X + .5, -3.35), (2.15, X - .5)):
        b.box(x0, y - .04, 0, x1, y, .8, MB, grey, skip="blrd")
    mass(b, -X - .1, y - .16, H, X + .1, y + .22, H + .16, MB, grey)
    b.box(-X, y - .14, 5.42, X, y, 5.56, MB, grey, skip="b")
    for i, u in enumerate(U):
        window(b, *u, y + .12, panes=2, bars=0, fcol="#c8ccd0", mat=PL, curtain="#d8d2c0" if i % 2 else None)
        chajja(b, u[0] - .15, u[1] + .15, 7.2, y, .4, C)
    window(b, *Wn, y + .16, panes=3, bars=9, fcol="#c8ccd0", sill=(MB, grey))
    # entrance: rolled shutter in front of two glass leaves
    shutter(b, D[0], D[1], D[2], D[3], y + .12, .74, "#dfe3e6", ST, "#a9afb4")
    gy, m = y + .27, (D[0] + D[1]) / 2
    b.face([(D[0], gy, D[2]), (D[1], gy, D[2]), (D[1], gy, D[3]), (D[0], gy, D[3])], "M_Glass")
    for x in (D[0] + .05, m - .95, m - .03, m + .03, m + .95, D[1] - .05):
        b.bar((x, gy - .03, D[2]), (x, gy - .03, D[3]), .07, ST, "#d8dce0")
    for z in (D[2] + .06, 2.2):
        b.bar((D[0], gy - .035, z), (D[1], gy - .035, z), .1, ST, "#d8dce0")
    for x in (m - .14, m + .14):
        b.box(x - .02, gy - .1, .95, x + .02, gy - .06, 1.55, ST, "#e8ecef")
    b.box(D[0] - .3, y - .75, 0, D[1] + .3, y + .3, .15, MB, "#d8d4c8", skip="bd")
    cloth_awning(b, D[0] - .35, D[1] + .35, y - 1.45, 2.72, y - .02, 3.32, "M_Fabric", ("#7d858b", "#f0e8d4"), 12, .05, .16)
    for x in (D[0] - .3, D[1] + .3):
        b.tube([(x, y - 1.42, 2.7), (x, y, 2.5)], .02, ST)
    # sign board for the bank name
    mass(b, -4.3, y - .28, 3.42, 3.1, y - .1, 5.36, PL, "#d9dbdc")
    b.sign_quad(-.6, y - .3, 4.39, 7.2, low="#cfcfca")
    for x in (-3.4, -.6, 2.2):   # lamps over the board
        b.tube([(x, y - .12, 5.36), (x, y - .7, 5.6)], .018, ST, .6)
        b.box(x - .2, y - .82, 5.54, x + .2, y - .66, 5.62, ST, .5)
    b.marker("Light", -.6, y - .8, 5.4)
    # ATM cabin
    a0, a1, ay = 3.6, 6.5, .55
    A = (4.0, 5.1, .12, 2.3)
    b.wall(a0, a1, 0, 2.95, ay, MB, "#dfe2e2", [A], .15)
    with b.both():
        b.box(a0, ay, 0, a1, y, 2.95, MB, "#dfe2e2", skip="fbdt")
        b.box(a0 - .12, ay - .2, 2.95, a1 + .1, y, 3.12, MB, grey, skip="b")
    b.face([(A[0], ay + .12, A[2]), (A[1], ay + .12, A[2]), (A[1], ay + .12, A[3]), (A[0], ay + .12, A[3])], "M_Glass")
    for x in (A[0] + .04, A[1] - .04):
        b.bar((x, ay + .08, A[2]), (x, ay + .08, A[3]), .08, ST, "#d8dce0")
    for z in (A[2] + .05, 1.15, A[3] - .04):
        b.bar((A[0], ay + .075, z), (A[1], ay + .075, z), .08, ST, "#d8dce0")
    b.box(A[1] - .2, ay, 1.0, A[1] - .16, ay + .05, 1.5, ST, "#e8ecef")
    b.box(a0 + .15, ay - .06, 2.42, a1 - .15, ay, 2.86, "M_Emissive", "#dfe6ea", skip="b")
    b.face([(5.4, ay - .01, 1.0), (6.2, ay - .01, 1.0), (6.2, ay - .01, 2.1), (5.4, ay - .01, 2.1)], PL, "#c9ced2")
    b.box(5.5, ay - .03, 1.6, 6.1, ay, 1.95, "M_Dark", 1.0, skip="b")
    b.box(A[0] - .15, ay - .4, 0, A[1] + .15, ay, .12, C, 1.0, skip="bd")
    b.marker("Light", 4.6, ay - .3, 2.5)
    b.box(6.1, ay - .16, 2.3, 6.22, ay, 2.38, PL, "#e8e8e4")   # camera
    # forecourt
    chair(b, 2.65, 1.25, .05, 8, "#e8e4da")
    b.box(-6.5, .45, .05, -4.7, 1.45, .2, C, 1.0, skip="d")   # generator
    mass(b, -6.4, .5, .2, -4.8, 1.4, 1.35, ST, "#c9b56a", skip="d")
    for i in range(6):
        b.box(-6.25 + .12 * i, .485, .5, -6.18 + .12 * i, .5, 1.1, "M_Dark", 1.0, skip="btdlr")
    b.box(-5.3, .47, .7, -4.95, .5, 1.1, PL, "#3a3f44", skip="b")
    b.tube([(-5.0, 1.1, 1.35), (-5.0, 1.1, 1.8), (-5.0, .95, 1.88)], .04, "M_MetalRust", 1.0, 5)
    for x in (-3.4, 2.2):
        b.lathe([(.2, .05), (.27, .45), (.25, .48)], C, 1.0, 8, x, .8)
        bush(b, x, .8, .42, .3)
    # sides, back and roof
    for s in (-1, 1):
        with b.at(s * X, 7.8, 0, rz=90 * s):
            for x in (-3.4, .4, 3.8):
                window(b, x - .6, x + .6, 5.4, 6.7, -.02, panes=2, bars=0, mat=PL, fcol="#c8ccd0")
            ac_unit(b, -1.9, 0, 5.6)
            ac_unit(b, 1.8, 0, 2.6)
            streaks(b, -5, 5, H - .05, 0, P, body, 5, 1.2)
    ac_unit(b, -6.05, y - .1, 4.0)
    ac_unit(b, 4.6, y, 4.2)
    ac_unit(b, 5.6, y, 4.2)
    with b.at(0, 13.7, 0, rz=180):
        for x in (-4, 0, 4):
            window(b, x - .5, x + .5, 5.4, 6.4, -.02, panes=1, bars=0, mat=PL, fcol="#c8ccd0")
        drain(b, 5.8, 0, .1, 7.2)
        drain(b, -5.8, 0, .1, 7.2)
    zr = H - .9
    solar(b, -5.9, 3.6, zr, 5)
    solar(b, -5.9, 6.4, zr, 5)
    mass(b, 1.6, 9.0, zr, 5.8, 13.2, zr + 2.5, P, body, skip="d")   # stair head
    b.box(1.45, 8.85, zr + 2.5, 5.95, 13.35, zr + 2.62, C)
    door(b, 2.2, 3.1, zr + 2.0, 8.97, zr + .05, "#9ab0b8")
    tank(b, 3.0, 11.2, zr + 2.62, .65, 1.25)
    tank(b, -2.4, 11.6, zr, .65, 1.3, col="#e8e5da")
    dish(b, -4.6, 11.4, zr, .7)
    b.solid(-X, y, X, 13.7, H)
    b.solid(a0, ay, a1, y, 3.1)
    b.solid(-6.5, .45, -4.7, 1.45, 1.4)
    b.solid(2.4, 1.0, 2.9, 1.5, .9)
    return b


# ---- school ----------------------------------------------------------
def school():
    """Government school: striped wall, open gate, paved yard, L-shaped two-storey block with arcades. Lot 36 x 30."""
    b = Builder(322)
    cream, green, yellow = "#f1e4c3", "#3f8a5e", "#e0b440"
    ground(b, -18, 0, 18, 30, .05, "M_Paving")
    G = 2.2
    walls(b, -18, 0, 18, 30, 2.2, P, cream, (-G - .7, G + .7), .25)
    for x0, x1 in ((-18, -G - .7), (G + .7, 18)):
        with b.both():
            b.box(x0, -.07, 0, x1, 0, .7, P, green, skip="bdlr")
        b.box(x0, -.075, .84, x1, 0, 1.0, P, yellow, skip="blr")
        n = 6
        for i in range(n):   # painted panels, no lettering
            a = x0 + (x1 - x0) * (i + .5) / n
            b.face([(a - .55, -.012, 1.3), (a + .55, -.012, 1.3), (a + .55, -.012, 1.95), (a - .55, -.012, 1.95)], P, ("#8fc0d8", "#e8c860", "#d98a6a", "#9fd0a0")[i % 4])
    for s in (-1, 1):
        x = s * (G + .35)
        mass(b, x - .35, -.1, 0, x + .35, .6, 3.6, P, green, skip="d")
        b.box(x - .42, -.17, 3.4, x + .42, .67, 3.56, P, cream)
        b.box(x - .4, -.15, 0, x + .4, .65, .4, C, 1.0, skip="d")
        b.solid(x - .35, -.1, x + .35, .6, 3.6)
        gate_leaf(b, s * (G + .02), .55, 2.1, 2.5, 90 - 5 * s, "#2f7d58")
        b.solid(*((-G - .3, .6, -G, 2.7) if s < 0 else (G, .6, G + .3, 2.7)), 2.5)
    mass(b, -3.1, .1, 3.6, 3.1, .4, 5.3, P, cream)
    mass(b, -3.25, .02, 5.3, 3.25, .48, 5.44, P, green)
    b.sign_quad(0, .07, 4.45, 6.0, low="#2f7a55")
    # classrooms: a wing on the left and the main block at the back share one arcade line
    XL, XV, XW, XR, YF, YV, YR, YB = -17.5, -7.3, -9.8, 17.5, 8.0, 19.0, 21.5, 29.5
    H, F2, FL = 7.2, 3.7, [(.15, 3.1), (4.7, 6.7)]
    arcade(b, XV, XR, YV, 8, 2.3, FL, H, P, cream, green)
    with b.at(XV, YF, 0, rz=90):
        arcade(b, 0, YV - YF, 0, 4, 2.0, FL, H, P, cream, green)
    mass(b, XV - .36, YV - .06, 0, XV + .06, YV + .36, H, P, cream, skip="td")
    b.solid(XV - .36, YV - .06, XV + .06, YV + .36, H)

    def rooms(n, p, off):
        out = []
        for i in range(n):
            c = off + p * i
            for z in (.15, F2):
                out.append((c - .55, c + .55, z, z + 2.3) if i % 2 else (c - .85, c + .85, z + .95, z + 2.4))
        return out

    def storeys(x0, x1, y, holes):   # one wall per floor, so that each is shaded on its own
        for z0, z1 in ((.15, F2 - .18), (F2, H - .06)):
            b.wall(x0, x1, z0, z1, y, P, cream, [h for h in holes if z0 <= h[2] < z1], .2, low=False)

    def fit(holes, y):
        for h in holes:
            if h[3] - h[2] > 2:
                door(b, h[0], h[1], h[3], y + .15, h[2], "#5fa582", PL)
            else:
                window(b, *h, y + .15, panes=3, bars=5, fcol="#3f8a5e")
    R = rooms(8, 3.1, XV + 1.55)
    storeys(XW, XR, YR, R)
    fit(R, YR)
    with b.at(XW, YF, 0, rz=90):
        Q = rooms(4, 2.75, 1.375)
        storeys(0, YR - YF, 0, Q)
        fit(Q, 0)
    E = [(-16.7, -14.7, 1.1, 2.6), (-13.0, -11.0, 1.1, 2.6), (-16.7, -14.7, 4.7, 6.2), (-13.0, -11.0, 4.7, 6.2),
         (-9.4, -7.75, .15, 3.1, "arch"), (-9.4, -7.75, 4.7, 6.7, "arch")]
    b.wall(XL, XV, 0, H, YF, P, cream, E, .25, back=True)
    for h in E[:4]:
        window(b, *h, YF + .15, panes=3, bars=6, fcol="#3f8a5e", sill=(P, green))
        chajja(b, h[0] - .15, h[1] + .15, h[3] + .1, YF, .5, C)
    b.solid(XV - .45, YF, XV, YF + .25, H)
    with b.both():
        b.face([(XL, YB, 0), (XL, YF, 0), (XL, YF, H), (XL, YB, H)], P, cream)
        b.face([(XR, YV, 0), (XR, YB, 0), (XR, YB, H), (XR, YV, H)], P, cream)
        b.face([(XR, YB, 0), (XL, YB, 0), (XL, YB, H), (XR, YB, H)], P, cream)
    ground(b, XL, YF, XV, YB, H, "M_Roof")
    ground(b, XV, YV, XR, YB, H, "M_Roof")
    b.face([(XR - .25, YR, 0), (XR - .25, YV, 0), (XR - .25, YV, H), (XR - .25, YR, H)], P, cream)
    b.solid(XR - .25, YV, XR, YR, H)
    b.solid(XL, YF, XW, YB, H)
    b.solid(XW, YR, XR, YB, H)
    for z, t in ((F2 - .18, .18), (H - .06, .05)):   # verandah ceilings and the upper floor
        b.box(XW, YV + .3, z, XR, YR, z + t, C, 1.0, skip="lrfb")
        b.box(XW, YF + .2, z, XV - .3, YV + .3, z + t, C, 1.0, skip="lrfb")
    b.box(XW, YV - .3, 0, XR, YR, .15, C, 1.0, skip="lbd")
    b.box(XW, YF - .3, 0, XV + .3, YV - .3, .15, C, 1.0, skip="bd")
    for z in (3.62, H - .42):   # green string courses
        mass(b, XL - .08, YF - .1, z, XV + .1, YF, z + .2, P, green, skip="b")
        mass(b, XV, YF, z, XV + .1, YV - .1, z + .2, P, green, skip="lfb")
        mass(b, XV, YV - .1, z, XR + .08, YV, z + .2, P, green, skip="bl")
    t, z = .2, H + .7
    for q in ((XL, YF, XV, YF + t), (XL, YF + t, XL + t, YB - t), (XL, YB - t, XR, YB), (XR - t, YV, XR, YB - t), (XV - t, YF + t, XV, YV), (XV - t, YV, XR - t, YV + t)):
        mass(b, q[0], q[1], H, q[2], q[3], z, P, cream, skip="d")
        b.box(max(XL - .05, q[0] - .04), q[1] - .04, z, min(XR + .05, q[2] + .04), q[3] + .04, z + .09, P, green, skip="d")
    mass(b, 2.0, YV - .06, H + .7, 8.4, YV + .26, H + 1.7, P, cream)
    mass(b, 1.85, YV - .14, H + 1.7, 8.55, YV + .34, H + 1.84, P, green)
    for i in range(3):   # crest panels
        b.box(2.6 + 1.9 * i, YV - .1, H + .85, 4.0 + 1.9 * i, YV - .06, H + 1.55, P, green if i % 2 else yellow, skip="b")
    with b.at(XL, YB, 0, rz=-90):
        for i in range(6):
            for z in (1.3, 4.9):
                window(b, 1.2 + 3.5 * i, 2.7 + 3.5 * i, z, z + 1.3, -.02, panes=2, bars=0, fcol="#3f8a5e")
    with b.at(0, YB, 0, rz=180):
        for i in range(9):
            for z in (1.3, 4.9):
                window(b, -16.4 + 3.9 * i, -14.9 + 3.9 * i, z, z + 1.3, -.02, panes=2, bars=0, fcol="#3f8a5e")
    with b.at(XR, YR, 0, rz=90):
        for x in (1.6, 5.0):
            for z in (1.3, 4.9):
                window(b, x, x + 1.5, z, z + 1.3, -.02, panes=2, bars=0, fcol="#3f8a5e")
        drain(b, .2, 0, .1, H)
    tank(b, -13.5, 24, H, .8, 1.5)
    tank(b, -11.6, 24, H, .8, 1.5, col="#e8e5da")
    mass(b, 11.8, 24.6, H, 15.8, 28.6, H + 2.4, P, cream, skip="d")
    slab(b, 11.6, 16.0, 24.4, 28.8, H + 2.4, .12, C)
    door(b, 13.3, 14.3, H + 2.05, 24.57, H + .03, "#5fa582", PL)
    solar(b, 2, 24, H, 4)
    for i in range(4):
        bench(b, XV + 3.1 * (2 * i + 1) + 1.55, YR - .35, .15, 1.8)
        tube_light(b, XV + 3.1 * (2 * i + 1), YR - 1.2, 3.42, fx=(i % 2 == 0))
    # yard: flag dais, trees in brick rings, marked court, taps
    for i in range(3):
        mass(b, 5.6 - 1.5 + .3 * i, 12.2 - 1.5 + .3 * i, .13 * i, 5.6 + 1.5 - .3 * i, 12.2 + 1.5 - .3 * i, .13 * (i + 1), B, 1.0, skip="d")
    b.solid(4.1, 10.7, 7.1, 13.7, .4)
    with b.at(0, 0, .39):
        flagpole(b, 5.6, 12.2, 8.6, "#1f7a48")
    for x, y, h, r in ((12.6, 6.2, 7.2, 3.0), (-13.4, 3.9, 6.4, 2.6), (13.4, 14.4, 6.0, 2.4)):
        tree(b, x, y, 0, h, r)
        b.lathe([(1.15, .02), (1.15, .45), (.9, .45), (.9, .2)], B, 1.0, 10, x, y, smooth=False)
        b.face([(x + .9 * math.cos(math.tau * i / 10), y + .9 * math.sin(math.tau * i / 10), .3) for i in range(10)], "M_Dirt")
        b.solid(x - 1.05, y - 1.05, x + 1.05, y + 1.05, .5)
    for q in ((-5.5, 6.5, -5.42, 16.5), (.92, 6.5, 1.0, 16.5), (-5.5, 6.5, 1, 6.58), (-5.5, 16.42, 1, 16.5), (-5.5, 11.46, 1, 11.54)):
        b.face([(q[0], q[1], .062), (q[2], q[1], .062), (q[2], q[3], .062), (q[0], q[3], .062)], PL, "#d8d2c0")
    mass(b, 15.6, 8.6, 0, 17.4, 11.6, .5, TILE, 1.0, skip="d")
    b.box(16.9, 8.6, .5, 17.4, 11.6, 1.2, TILE, 1.0, skip="d")
    for i in range(4):
        b.tube([(16.9, 9.0 + .7 * i, 1.0), (16.7, 9.0 + .7 * i, 1.02), (16.68, 9.0 + .7 * i, .9)], .022, ST)
    b.solid(15.6, 8.6, 17.4, 11.6, 1.2)
    for s in (-1, 1):
        kerb(b, *sorted((s * 3.4, s * 10.0)), 2.6, .18, .25, (green, "#f0e8d0"), 8)
        for i in range(5):
            bush(b, s * (4.0 + 1.35 * i), 1.6, .02, .55)
    lamp_post(b, 9.4, 17.8, 0, 6, 1.2)
    b.solid(9.3, 17.7, 9.5, 17.9, 6)
    return b


# ---- office ----------------------------------------------------------
def office():
    """Old government office: ochre plaster, maroon trims, arched verandah and high stepped parapet. Lot 22 x 18."""
    b = Builder(323)
    ochre, maroon, wood = "#ecbc58", "#7a2430", "#5b9079"
    ground(b, -11, 0, 11, 18, .05, "M_Paving", cell=2.5)
    walls(b, -11, 0, 11, 18, 1.1, P, ochre, (-2.5, 2.5), .3, "f", cap=None)
    walls(b, -11, .3, 11, 18, 2.0, P, ochre, None, .25, "lrb")
    for x0, x1 in ((-11, -2.5), (2.5, 11)):
        mass(b, x0, -.06, 1.1, x1, .36, 1.24, P, maroon, skip="d")
        b.box(x0, -.04, 0, x1, 0, .35, P, maroon, skip="bdlr")
    for s in (-1, 1):
        x = s * 2.25
        mass(b, x - .3, -.12, 0, x + .3, .48, 2.0, P, ochre, skip="d")
        b.box(x - .33, -.15, 0, x + .33, .51, .35, P, maroon, skip="d")
        b.box(x - .38, -.2, 2.0, x + .38, .56, 2.14, P, maroon)
        b.lathe([(.2, 2.14), (.26, 2.32), (.18, 2.52), (.01, 2.62)], P, ochre, 8, x, .18)
        b.solid(x - .3, -.12, x + .3, .48, 2.1)
    # verandah and rooms
    X, y, yr, yb, H, top = 9.6, 6.6, 9.4, 17.3, 4.3, 5.7
    arcade(b, -X, X, y, 5, 2.7, [(.15, 3.4)], H, P, ochre, maroon, .4)
    pitch = 2 * X / 5
    for i in range(5):
        c = -X + pitch * (i + .5)
        arch_frame(b, (c - 1.35, c + 1.35, .71, 3.4, "arch"), y, .16, .05, P, maroon, sill=False)
        b.box(c - .14, y - .1, 3.38, c + .14, y, 3.74, P, "#f0dcae", skip="b")   # keystone
    for i in range(6):   # slim pilasters
        x = -X + pitch * i
        b.box(max(-X, x - .2), y - .1, .71, min(X, x + .2), y, H, P, "#e8b55c", skip="bd")
        b.box(max(-X, x - .26), y - .13, 3.75, min(X, x + .26), y, 3.9, P, maroon, skip="b")
    W = []
    for i in range(5):
        c = -X + pitch * (i + .5)
        W.append((c - .7, c + .7, .15, 2.7) if i in (0, 2, 4) else (c - .9, c + .9, 1.0, 2.6))
    vents = [(-X + pitch * (i + .5) - .4, -X + pitch * (i + .5) + .4, 3.2, 3.6) for i in range(5)]
    b.wall(-X, X, .15, H, yr, P, "#f2d59a", W + vents, .22, low=False)
    for i, h in enumerate(W):
        if i % 2:
            window(b, *h, yr + .14, panes=4, bars=8, mat=WD, fcol="#6b3a2a", sill=(P, maroon))
        else:
            door(b, h[0], h[1], h[3], yr + .14, .15, wood, PL)
        b.box(h[0] - .12, yr - .03, h[3], h[1] + .12, yr, h[3] + .14, P, maroon, skip="b")
    for v in vents:
        b.face([(v[0], yr + .14, v[2]), (v[1], yr + .14, v[2]), (v[1], yr + .14, v[3]), (v[0], yr + .14, v[3])], "M_Dark")
    b.box(-X, yr - .02, .15, W[0][0], yr, 1.0, P, maroon, skip="bdlr")
    for (_, a, *_r), (c, *_s) in zip(W, W[1:] + [(X,)]):
        b.box(a, yr - .02, .15, c, yr, 1.0, P, maroon, skip="bdlr")
    shell(b, -X, yr, X, yb, 5.0, P, ochre, .7)
    for x, o in ((-X, 1), (X, -1)):   # verandah ends, arched like the front
        with b.at(x, y if o < 0 else yr, 0, rz=-90 * o):
            h = (.75, 2.25, .15, 3.2, "arch")
            b.wall(0, yr - y, 0, H, 0, P, ochre, [h], .3, back=True)
            b.solid(0, 0, .75, .3, H)
            b.solid(2.25, 0, yr - y, .3, H)
    b.box(-X - .3, y - .5, 0, X + .3, yr, .15, C, 1.0, skip="bd")
    slab(b, -X - .35, X + .35, y - .45, yr + .1, H, .16, P, maroon, .8)
    # parapet: stepped up in the middle to carry the board
    for x0, x1, z in ((-X, -5.2, top - .35), (-5.2, -3.1, top), (-3.1, 3.1, 6.45), (3.1, 5.2, top), (5.2, X, top - .35)):
        mass(b, x0, y + .05, H + .16, x1, y + .4, z, P, ochre, skip="d")
        mass(b, x0 - (.08 if x0 <= 0 else 0), y - .03, z, x1 + (.08 if x1 >= 0 else 0), y + .48, z + .14, P, maroon)
    for s in (-1, 1):
        for i in range(4):   # pierced panels
            x = s * (5.85 + 1.05 * i)
            b.box(x - .32, y + .03, H + .42, x + .32, y + .05, top - .6, "M_Dark", 1.0, skip="b")
            b.bar((x, y + .015, H + .42), (x, y + .015, top - .6), .09, P, "#f0dcae")
            b.bar((x - .32, y + .015, (H + top - .18) / 2), (x + .32, y + .015, (H + top - .18) / 2), .09, P, "#f0dcae")
        b.lathe([(.2, top - .21), (.27, top - .02), (.18, top + .2), (.01, top + .32)], P, "#f0dcae", 8, s * (X - .25), y + .22)
        b.lathe([(.22, 6.59), (.3, 6.8), (.2, 7.05), (.01, 7.2)], P, "#f0dcae", 8, s * 2.8, y + .22)
    b.box(-2.75, y - .02, 4.68, 2.75, y + .05, 6.2, WD, "#8a5a40", skip="b")
    b.sign_quad(0, y - .045, 5.44, 5.2, low="#2f6b4a")
    with b.at(0, yb, 0, rz=180):
        for x in (-7, -2.5, 2.5, 7):
            window(b, x - .7, x + .7, 1.2, 2.6, -.02, panes=2, bars=0, mat=WD, fcol="#6b3a2a")
    for s in (-1, 1):
        with b.at(s * X, (yr + yb) / 2, 0, rz=90 * s):
            for x in (-2.2, 2.0):
                window(b, x - .7, x + .7, 1.2, 2.6, -.02, panes=2, bars=6, mat=WD, fcol="#6b3a2a")
                chajja(b, x - .9, x + .9, 2.75, 0, .5, C)
            drain(b, 3.5, 0, .1, 4.4)
            streaks(b, -3.6, 3.6, 4.98, 0, P, ochre, 5, 1.1)
    b.solid(-X, yr, X, yb, 5.0)
    # verandah furniture and yard
    bench(b, -5.9, yr - .35, .15, 1.9)
    bench(b, 5.9, yr - .35, .15, 1.9)
    table(b, 2.6, 8.7, .15, 1.2, .6, .76, WD, "#d8a878")
    chair(b, 2.6, 9.12, .15, 0, "#8a5a34")
    b.solid(2.0, 8.4, 3.2, 9.0, .8)
    for x in (-3.84, 3.84):
        bulb(b, x, 8.0, 3.95)
    mass(b, 5.1, 4.2, .95, 7.9, 4.3, 2.35, WD, "#a87850")   # notice board
    b.box(5.2, 4.18, 1.05, 7.8, 4.2, 2.25, "M_Fabric", "#3f6a50", skip="b")
    b.box(4.95, 4.0, 2.35, 8.05, 4.5, 2.43, "M_MetalCorrugated", 1.0)
    posters(b, [(5.35 + .6 * i, 1.2 + .12 * (i % 2), .42, .6 + .1 * (i % 3), ("#f0ead8", "#e8dca0", "#dfe6ee", "#f0ead8")[i]) for i in range(4)], 4.18)
    for x in (5.2, 7.8):
        post(b, x, 4.25, 0, 2.35, .1, WD, "#a87850")
    b.solid(5.1, 4.15, 7.9, 4.35, 2.4)
    with b.at(0, 0, 0):
        for i in range(2):
            b.lathe([(1.1 - .3 * i, .2 * i), (1.1 - .3 * i, .2 * (i + 1)), (.02, .2 * (i + 1) + .01)], P, maroon if i else ochre, 8, -5.4, 3.4, smooth=False)
        flagpole(b, -5.4, 3.4, 8.2, "#1f7a48")
        b.solid(-6.2, 2.6, -4.6, 4.2, .5)
    bench(b, -8.6, 4.6, .05, 1.8, 20)
    bench(b, 9.3, 3.0, .05, 1.8, 90)
    tree(b, -9.0, 2.4, 0, 5.8, 1.9)
    for i in range(4):
        bush(b, 3.6 + .95 * i, .9, .02, .4)
        b.lathe([(.16, .15), (.22, .45), (.2, .48)], "M_BrickRed", 1.0, 7, (-7.7, -3.84, 3.84, 7.7)[i], y - .28)
        bush(b, (-7.7, -3.84, 3.84, 7.7)[i], y - .28, .45, .24)
    kerb(b, -2.5, -2.3, 1.2, 4.9, .16, (maroon, "#f0e8d0"), 1)
    kerb(b, 2.3, 2.5, 1.2, 4.9, .16, (maroon, "#f0e8d0"), 1)
    streaks(b, -X + .2, -5.4, top - .4, y + .05, P, ochre, 3, .5)
    streaks(b, 5.4, X - .2, top - .4, y + .05, P, ochre, 3, .5)
    tank(b, -6.4, 14, 4.3)
    tank(b, 6.8, 15, 4.3, col="#e8e5da")
    rebar(b, 9.2, 16.9, 5.0, .6)
    return b


# ---- green mosque ----------------------------------------------------
TG, LG, RED, CR = "#1f7044", "#9fdcb0", "#b02a2c", "#f3ecd8"


def merlons(b, x0, x1, y, z, col, pitch=.62, h=.55, t=.12):
    """Row of pointed battlements along x."""
    n = round((x1 - x0) / pitch)
    w = (x1 - x0) / n
    for i in range(n):
        a = x0 + w * i + .05
        c = a + w - .1
        q = [(a, z), (c, z), (c, z + h * .5), ((a + c) / 2, z + h), (a, z + h * .5)]
        b.face([(x, y, zz) for x, zz in q], PW, col)
        b.face([(x, y + t, zz) for x, zz in reversed(q)], PW, shade(col, .85))
        for (p, r), (s, u) in zip(q[1:], q[2:] + q[:1]):
            b.face([(p, y, r), (p, y + t, r), (s, y + t, u), (s, y, u)], PW, shade(col, .9))
    with b.lod1():
        b.face([(x0, y, z), (x1, y, z), (x1, y, z + h * .7), (x0, y, z + h * .7)], PW, col)


def minaret(b, x, y):
    """Slim tower of about 17 m: tiled square foot, white shaft with green bands, two galleries, lantern and dome."""
    r8 = 8
    mass(b, x - .85, y - .85, 0, x + .85, y + .85, .7, MB, "#d8d4c8", skip="d")
    mass(b, x - .72, y - .72, .7, x + .72, y + .72, 5.4, TILE, TG, skip="td")
    b.box(x - .8, y - .8, 5.4, x + .8, y + .8, 5.62, PW, CR)
    for z in (1.5, 3.4):   # blind niches on the front
        h = (x - .3, x + .3, z, z + 1.4, "arch")
        arch_glass(b, h, y - .74, RED, rows=1)
        arch_frame(b, h, y - .72, .09, .05, WD, RED)
    b.lathe([(.62, 5.62), (.55, 5.9), (.5, 9.5)], PW, CR, r8, x, y)
    for z in (6.7, 7.7, 8.7):
        b.lathe([(.55, z), (.58, z + .05), (.57, z + .25), (.53, z + .3)], PW, TG, r8, x, y)

    def gallery(z, r):
        b.lathe([(r, z), (r * 1.25, z + .22), (r * 1.95, z + .5), (r * 1.95, z + .62), (r * .8, z + .63)], PW, CR, r8, x, y)
        b.lathe([(r * 1.85, z + .62), (r * 1.85, z + 1.15), (r * 1.7, z + 1.15), (r * 1.7, z + .62)], PW, LG, r8, x, y, smooth=False)
    gallery(9.5, .5)
    b.lathe([(.42, 10.1), (.38, 12.6)], PW, CR, r8, x, y)
    for z in (11.3, 12.0):
        b.lathe([(.4, z), (.45, z + .05), (.44, z + .2), (.39, z + .25)], PW, TG, r8, x, y)
    gallery(12.6, .38)
    b.lathe([(.2, 13.2), (.2, 14.6)], "M_Dark", 1.0, 6, x, y)
    for k in range(6):
        a = math.tau * (k + .5) / 6
        b.cyl((x + .4 * math.cos(a), y + .4 * math.sin(a), 13.2), (x + .4 * math.cos(a), y + .4 * math.sin(a), 14.6), .06, PW, RED, 4, caps="")
    b.lathe([(.3, 14.55), (.66, 14.62), (.66, 14.74), (.45, 14.8)], PW, CR, r8, x, y)
    b.lathe([(.46, 14.78), (.54, 15.05), (.46, 15.4), (.25, 15.72), (.05, 15.92)], PW, LG, 10, x, y)
    b.lathe([(.05, 15.88), (.13, 16.1), (.04, 16.3), (.09, 16.45), (.03, 16.6), (.004, 17.1)], PL, "#e0b040", 6, x, y)
    for a in (200, 340):   # loudspeakers on the upper gallery
        with b.at(x, y, 12.95, rz=a + 90):
            b.cyl((0, -.7, 0), (0, -1.05, 0), .05, ST, "#c8ccd0", 8, r2=.2, caps="")
            b.face([(.2 * math.cos(math.tau * i / 8), -1.04, .2 * math.sin(math.tau * i / 8)) for i in range(8)], "M_Dark")
    with b.lod1():
        b.lathe([(.55, 5.4), (.5, 9.6), (.95, 10.0), (.95, 10.6), (.4, 10.65), (.38, 12.6), (.74, 13.1), (.74, 13.7), (.36, 13.75), (.36, 14.6)], PW, CR, 6, x, y)
        b.lathe([(.62, 14.6), (.5, 15.3), (.06, 15.95), (.005, 17.1)], PW, LG, 6, x, y)
    b.solid(x - .85, y - .85, x + .85, y + .85, 17)


def green_mosque():
    """Bazaar mosque: dark green tiled front, light green domes, red-framed windows, two slim minarets. Lot 30 x 28."""
    b = Builder(324)
    XS, X, F, YB, H = 14.7, 10.6, 9.6, 27.0, 7.4
    side = "#dfe6cf"
    ground(b, -XS, .5, XS, 27.8, .12, MB, "#e6e2d2")
    # steps and low front wall
    for i in range(2):
        mass(b, -3.4 + .25 * i, -.7 + .45 * i, 0, 3.4 - .25 * i, .5, .06 * (i + 1), MB, "#d8d4c8", skip="bd")
    G = 2.4
    for s in (-1, 1):
        x0, x1 = sorted((s * (G + .6), s * XS))
        mass(b, x0, .5, 0, x1, .8, .95, PW, CR, skip="d")
        with b.both():
            b.box(x0, .46, .2, x1, .5, .75, TILE, TG, skip="bdlr")
        mass(b, x0, .42, .95, x1, .88, 1.05, MB, "#e6e2d2")
        b.solid(x0, .5, x1, .8, 1.05)
        for i in range(5):
            x = s * (G + 2.9 + 2.28 * i)
            b.box(x - .17, .4, 0, x + .17, .9, 1.25, PW, CR, skip="d")
            b.lathe([(.12, 1.25), (.17, 1.36), (.12, 1.5), (.01, 1.6)], PW, LG, 6, x, .65)
        x = s * (G + .3)
        mass(b, x - .3, .35, 0, x + .3, .95, 2.3, TILE, TG, skip="d")
        b.box(x - .38, .27, 2.3, x + .38, 1.03, 2.44, PW, CR)
        b.lathe([(.24, 2.44), (.32, 2.62), (.24, 2.85), (.03, 3.02)], PW, LG, 10, x, .65)
        b.lathe([(.03, 3.0), (.06, 3.1), (.004, 3.3)], PL, "#e0b040", 6, x, .65)
        b.solid(x - .3, .35, x + .3, .95, 2.4)
    walls(b, -XS, .8, XS, 27.8, 2.2, PW, side, None, .22, "lrb")
    # front: two tiled wings with arched windows, tall portal in the middle
    for s in (-1, 1):
        x0, x1 = sorted((s * 3.3, s * X))
        lo = [(s * c - .85, s * c + .85, 1.3, 4.4, "arch") for c in (5.0, 8.3)]
        hi = [(s * c - .5, s * c + .5, 5.15, 6.6, "arch") for c in (5.0, 8.3)]
        b.wall(x0, x1, 0, H, F, TILE, TG, lo + hi, .3, rcol=CR)
        for h in lo + hi:
            arch_glass(b, h, F + .2, RED, rows=3 if h in lo else 1)
            arch_frame(b, h, F, .17, .07, WD, RED)
        with b.both():
            b.box(x0, F - .06, 0, x1, F, .7, MB, "#c9d6c4", skip="bdlr")
        b.box(x0, F - .05, 4.78, x1, F, 4.92, PW, CR, skip="blr")
        b.box(s * 6.65 - .12, F - .07, .7, s * 6.65 + .12, F, H, PW, CR, skip="bd")
        mass(b, x0 - (.1 if s < 0 else 0), F - .22, H, x1 + (.1 if s > 0 else 0), F + .3, H + .22, PW, CR)
        merlons(b, x0, x1, F - .06, H + .22, LG)
        minaret(b, s * 11.9, F + .3)
    pf, pb, PH = F - .7, F + 1.3, 9.3
    A = (-2.0, 2.0, .15, 6.9, "point")
    b.wall(-3.3, 3.3, 0, PH, pf, TILE, TG, [A], pb - pf, rcol=CR)
    mass(b, -3.3, pf, 0, 3.3, pb, PH, TILE, TG, skip="fd")
    for x in (-2.95, 2.95):
        b.box(x - .22, pf - .08, .7, x + .22, pf, PH - .3, PW, CR, skip="bd")
    b.box(-3.17, pf - .08, PH - .75, 3.17, pf, PH - .3, PW, CR, skip="b")
    for i in range(7):   # small green lozenges on the frieze
        x = -2.4 + .8 * i
        b.face([(x, pf - .09, PH - .69), (x + .16, pf - .09, PH - .525), (x, pf - .09, PH - .36), (x - .16, pf - .09, PH - .525)], PW, TG)
    arch_frame(b, A, pf, .24, .1, PW, LG, sill=False)
    mass(b, -3.42, pf - .16, PH, 3.42, pb + .1, PH + .22, PW, CR)
    merlons(b, -3.3, 3.3, pf - .04, PH + .22, LG, .66, .65)
    D = (-1.05, 1.05, .15, 3.7, "arch")
    b.wall(-2.0, 2.0, .15, 6.95, pb, PW, CR, [D], .15, low=False)
    arch_glass(b, D, pb + .13, RED, rows=1)
    door(b, -1.05, 1.05, 2.72, pb + .1, .15, "#d8604c")
    arch_frame(b, D, pb, .16, .06, WD, RED, sill=False)
    h = (-.6, .6, 4.5, 5.9, "arch")
    arch_glass(b, h, pb - .02, RED, rows=1)
    arch_frame(b, h, pb, .12, .06, WD, RED)
    b.box(-2.0, pf - .5, .1, 2.0, pb, .15, MB, "#c9d6c4", skip="bd")
    # hall
    b.face([(-X, F + .3, H), (-3.3, F + .3, H), (-3.3, F + .3, H + .22), (-X, F + .3, H + .22)][::-1], PW, CR)
    for s in (-1, 1):
        with b.at(s * X, F if s > 0 else YB, 0, rz=90 * s):
            L = YB - F
            hs = [(L * k - .75, L * k + .75, 1.4, 4.3, "arch") for k in (.2, .4, .6, .8)]
            b.wall(0, L, 0, H, 0, PW, side, hs, .25)
            for h in hs:
                arch_glass(b, h, .17, RED, rows=2)
                arch_frame(b, h, 0, .14, .06, WD, RED)
            b.box(0, -.05, 0, L, 0, .7, PW, TG, skip="bdlr")
            mass(b, 0, -.12, H, L, .22, H + .3, PW, CR, skip="d")
            streaks(b, .4, L - .4, H - .02, 0, PW, side, 7, 1.1)
    with b.both():
        b.face([(X, YB, 0), (-X, YB, 0), (-X, YB, H), (X, YB, H)], PW, side)
        b.box(-X, YB - .22, H, X, YB + .1, H + .3, PW, CR, skip="d")
        b.box(-1.3, YB, 0, 1.3, YB + .6, 4.2, PW, side, skip="fd")   # mihrab
    ground(b, -X, F + .1, X, YB, H, "M_Roof")
    tip = onion(b, 0, 18.4, H, 4.3, 4.5, LG, 1.3, 24, 9, 12)
    for s in (-1, 1):
        onion(b, s * 7.2, 14.6, H, 1.9, 2.1, LG, .8, 16, 7, 8)
    assert tip < 17
    tank(b, -8.6, 24.4, H, .6, 1.2, col="#e8e5da")
    # courtyard
    n = 8
    ring = lambda r, z: [(8.8 + r * math.cos(math.tau * (i + .5) / n), 4.9 + r * math.sin(math.tau * (i + .5) / n), z) for i in range(n)]
    b.grid([ring(1.5, .12), ring(1.5, .62), ring(1.25, .62), ring(1.25, .4)], TILE, "#a8dcb8", closed=True, smooth=False)   # ablution pool
    b.face(ring(1.25, .42), "M_Glass")
    b.lathe([(.22, .3), (.18, .95), (.5, 1.1), (.52, 1.2), (.05, 1.15)], MB, "#e6e2d2", 8, 8.8, 4.9)
    for i in range(n):
        p = ring(2.05, .12)[i]
        b.box(p[0] - .2, p[1] - .2, .12, p[0] + .2, p[1] + .2, .42, MB, "#d8d4c8", skip="d")
    with b.lod1():
        b.lathe([(1.5, .12), (1.5, .62), (.02, .6)], TILE, "#a8dcb8", 6, 8.8, 4.9)
    b.solid(7.3, 3.4, 10.3, 6.4, .65)
    tree(b, -10.6, 4.6, .1, 6.4, 2.6)
    b.lathe([(1.1, .1), (1.1, .5), (.85, .5), (.85, .3)], MB, "#d8d4c8", 8, -10.6, 4.6, smooth=False)
    b.face([(-10.6 + .87 * math.cos(math.tau * i / 8), 4.6 + .87 * math.sin(math.tau * i / 8), .36) for i in range(8)], "M_Dirt")
    b.solid(-11.6, 3.6, -9.6, 5.6, .5)
    b.box(3.7, F - .55, .12, 5.7, F - .15, 1.0, WD, "#d8a878", skip="d")   # shoe rack
    for i in range(3):
        for j in range(5):
            b.box(3.8 + .37 * j, F - .57, .2 + .27 * i, 4.08 + .37 * j, F - .55, .4 + .27 * i, "M_Dark", 1.0, skip="btdlr")
    b.solid(3.7, F - .55, 5.7, F, 1.0)
    bulb(b, 0, F, 5.4)
    for s in (-1, 1):
        lamp_post(b, s * 6.0, 2.2, .1, 4.2, .8, 180)
        b.solid(s * 6.0 - .1, 2.1, s * 6.0 + .1, 2.3, 4)
        b.solid(min(s * 3.3, s * 2.0), pf, max(s * 3.3, s * 2.0), pb, PH)
        b.solid(min(s * 3.3, s * X), F, max(s * 3.3, s * X), pb, H)
    b.solid(-X, pb, X, YB + .6, H)
    b.solid(-XS + .3, 1.1, XS - .3, pf - .1, 2.5, True)   # vehicles keep out of the courtyard
    return b


LANDMARKS = {
    "LANDMARK_Bank": (bank, (14, 14), (9000, 900)),
    "LANDMARK_School": (school, (36, 30), (14000, 900)),
    "LANDMARK_Office": (office, (22, 18), (9000, 900)),
    "LANDMARK_GreenMosque": (green_mosque, (30, 28), (16000, 1100)),
}
