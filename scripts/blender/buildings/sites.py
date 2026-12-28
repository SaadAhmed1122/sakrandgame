"""Pieces shared by the landmarks: pads, sheds, yard walls, trees, lattice masts, stacks."""
import math

from meshlib import shade
from parts import pipe

def mass(b, *a, **k):
    """Box in both levels of detail."""
    with b.both():
        b.box(*a, **k)


def pad(b, x0, y0, x1, y1, mat, col=1.0, z=.05):
    """Ground surface of a lot."""
    with b.both():
        b.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], mat, col)


def kerb(b, x0, x1, y, w=.2, h=.22, cols=("#e0b01c", "#232323"), n=None):
    """Striped kerb along x."""
    n = n or max(2, round((x1 - x0) / 1.0))
    for i in range(n):
        a, c = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        b.box(a, y, 0, c, y + w, h, "M_Concrete", cols[i % len(cols)], skip="dlr")


def slab(b, x0, x1, y0, y1, z, t, mat, col=1.0, under=.7):
    """Flat roof plate in both levels, darker below."""
    with b.both():
        b.box(x0, y0, z, x1, y1, z + t, mat, col, skip="d")
        b.face([(x0, y1, z), (x1, y1, z), (x1, y0, z), (x0, y0, z)], mat, shade(col, under))


def post(b, x, y, z0, z1, w, mat, col=1.0):
    """Square post: four sides near, one plane far."""
    h = w / 2
    b.box(x - h, y - h, z0, x + h, y + h, z1, mat, col, skip="td")
    with b.lod1():
        b.face([(x - h, y, z0), (x + h, y, z0), (x + h, y, z1), (x - h, y, z1)], mat, col)


def walls(b, x0, y0, x1, y1, h, mat, col=1.0, gate=None, t=.25, sides="lrbf", cap="M_Concrete"):
    """Boundary wall around a rectangle, with colliders. gate: (x from, x to) left open in the front wall."""
    parts = []
    if "f" in sides:
        parts += [(x0, y0, gate[0], y0 + t), (gate[1], y0, x1, y0 + t)] if gate else [(x0, y0, x1, y0 + t)]
    if "b" in sides:
        parts.append((x0, y1 - t, x1, y1))
    if "l" in sides:
        parts.append((x0, y0 + t, x0 + t, y1 - t))
    if "r" in sides:
        parts.append((x1 - t, y0 + t, x1, y1 - t))
    for a, c, d, e in parts:
        if d - a < .05:
            continue
        mass(b, a, c, 0, d, e, h, mat, col, skip="d")
        if cap:
            b.box(max(x0, a - .03), c - .03, h, min(x1, d + .03), min(y1, e + .03), h + .08, cap, 1.0, skip="d")
        b.solid(a, c, d, e, h)
        long_x = d - a > e - c
        n = int(max(d - a, e - c) // 4)
        for i in range(1, n):   # shallow piers break up long runs
            if long_x:
                x = a + (d - a) * i / n
                b.box(x - .18, c - .06, 0, x + .18, min(y1, e + .06), h, mat, shade(col, .95), skip="td")


def gable(b, x0, x1, y0, y1, ze, zr, mat="M_MetalCorrugated", col=1.0, ends=None):
    """Pitched roof with the ridge along x, seen from above and below. ends: (mat, colour) closes the gables."""
    ym = (y0 + y1) / 2
    with b.both():
        b.face([(x0, y0, ze), (x1, y0, ze), (x1, ym, zr), (x0, ym, zr)], mat, col)
        b.face([(x1, y1, ze), (x0, y1, ze), (x0, ym, zr), (x1, ym, zr)], mat, col)
        b.face([(x1, y0, ze - .05), (x0, y0, ze - .05), (x0, ym, zr - .05), (x1, ym, zr - .05)], mat, .45)
        b.face([(x0, y1, ze - .05), (x1, y1, ze - .05), (x1, ym, zr - .05), (x0, ym, zr - .05)], mat, .45)
        for x, o in ((x0, -1), (x1, 1)) if ends else ():
            b.face([(x, y0, ze), (x, y1, ze), (x, ym, zr)][::o], *ends)


def shed(b, x0, x1, y0, y1, ze, zr, bays=4, post_mat="M_Metal", post_col="#7fa8d0", roof=1.0, trusses=True):
    """Open market shed: tin roof on steel posts with simple trusses. Posts have colliders."""
    gable(b, x0 - .4, x1 + .4, y0 - .5, y1 + .5, ze, zr, col=roof)
    ym = (y0 + y1) / 2
    for i in range(bays + 1):
        x = x0 + (x1 - x0) * i / bays
        for y in (y0, y1):
            post(b, x, y, 0, ze + .08, .2, post_mat, post_col)
            b.box(x - .25, y - .25, 0, x + .25, y + .25, .3, "M_Concrete", skip="d")
            b.solid(x - .15, y - .15, x + .15, y + .15, ze)
        if trusses:
            b.tube([(x, y0, ze - .08), (x, y1, ze - .08)], .05, post_mat, post_col)
            for y in ((y0 + ym) / 2, ym, (y1 + ym) / 2):
                b.tube([(x, y, ze - .08), (x, y, ze + (zr - ze) * (1 - abs(y - ym) / (ym - y0)))], .035, post_mat, post_col)
    for y in (y0 - .45, y1 + .45):
        b.bar((x0 - .4, y, ze - .04), (x1 + .4, y, ze - .04), .16, "M_MetalRust", 1.0, .03)


def leaf_card(b, x, y, z, w, h, rz, lean=0.0, cell=(0, 0), col=1.0):
    """One upright spray from the foliage atlas, visible from both sides. cell: column, row from the top."""
    c, r = cell
    u0, v0 = c / 4 + .004, 1 - (r + 1) / 4 + .004
    U = [(u0, v0), (u0 + .242, v0), (u0 + .242, v0 + .242), (u0, v0 + .242)]
    with b.at(x, y, z, rz=rz):
        q = [(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, -h * lean, h), (-w / 2, -h * lean, h)]
        tones = [shade(col, k) for k in (.7, .7, 1.05, 1.05)]
        b.face(q, "M_Foliage", tones, U)
        b.face([q[k] for k in (1, 0, 3, 2)], "M_Foliage", [tones[k] for k in (1, 0, 3, 2)], [U[k] for k in (1, 0, 3, 2)])


def tree(b, x, y, z=0, h=5.0, r=2.0, collide=True):
    """Neem: bent trunk, a few limbs and leaning sprays; two crossed cards far away. Stays within r of the trunk."""
    g = b.rng
    fork = (x + .12, y + .08, z + h * .42)
    b.cyl((x, y, z), fork, .2, "M_Bark", 1.0, 6, r2=.13, caps="")
    for a in (.5, 2.5, 4.6):
        b.tube([fork, (x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, z + h * .66)], .06, "M_Bark")
    for ring, n, zz, k, lean in ((.52, 7, .3, 1.0, .35), (.3, 6, .46, 1.0, .25), (.1, 4, .58, .95, .12)):
        for i in range(n):
            a = math.tau * (i + .5 * g.random()) / n
            s = min(r * .95, h * .42) * k * (.85 + .15 * g.random())
            px, py = x + math.cos(a) * r * ring * .75, y + math.sin(a) * r * ring * .75
            leaf_card(b, px, py, z + h * zz, s * 1.02, s, math.degrees(a) + 90, lean, col=.85 + .3 * g.random())
    with b.lod1():
        b.face([(x - .15, y, z), (x + .15, y, z), (x + .15, y, z + h * .5), (x - .15, y, z + h * .5)], "M_Bark")
        for a in (0, 90):
            leaf_card(b, x, y, z + h * .3, r * 1.9, h * .7, a)
    if collide:
        b.solid(x - .25, y - .25, x + .25, y + .25, 3)


def bush(b, x, y, z=0, r=.45):
    """Shrub: three crossed sprays."""
    for a in (10, 70, 130):
        leaf_card(b, x, y, z - .03, r * 1.8, r * 1.9, a, cell=(2, 0))


def lattice(b, x, y, h, w0, w1, n, mat="M_Metal", col=1.0, r=.05, z=0):
    """Four-legged steel lattice tower."""
    c = lambda i, t: (x + (-1, 1, 1, -1)[i] * (w0 + (w1 - w0) * t) / 2, y + (-1, -1, 1, 1)[i] * (w0 + (w1 - w0) * t) / 2, z + h * t)
    for i in range(4):
        with (b.both() if i in (0, 2) else b.lod0()):
            b.tube([c(i, 0), c(i, 1)], r, mat, col)
    for k in range(n):
        for i in range(4):
            j = (i + 1) % 4
            a, d = (i, j) if k % 2 else (j, i)
            b.tube([c(a, k / n), c(d, (k + 1) / n)], r * .6, mat, col)
        b.tube([c(0, (k + 1) / n), c(1, (k + 1) / n)], r * .6, mat, col)


def stack(b, x, y, z, w, d, h, mat, col=1.0, steps=2):
    """Brick or crate stack with stepped, uneven top."""
    g = b.rng
    mass(b, x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h, mat, col, skip="d")
    for i in range(steps):
        a = x - w / 2 + (w * .8) * g.random() * .6
        e = min(x + w / 2, a + w * (.25 + .3 * g.random()))
        b.box(a, y - d / 2 + .05, z + h, e, y + d / 2 - .05, z + h + .1 + .25 * g.random(), mat, shade(col, .85 + .15 * g.random()), skip="d")


def ladder(b, x, y, z0, z1, mat="M_Metal", col=.8):
    for dx in (-.2, .2):
        b.bar((x + dx, y, z0), (x + dx, y, z1), .05, mat, col, .04)
    n = int((z1 - z0) / .5)
    for i in range(n):
        z = z0 + (i + .5) * (z1 - z0) / n
        b.bar((x - .2, y, z), (x + .2, y, z), .035, mat, col)


def flagpole(b, x, y, h=7, col="#2f7f4a", way=1):
    """Pole with a plain pennant."""
    pipe(b, (x, y, 0), (x, y, h), .04, "M_Metal", 1.0, 5)
    b.lathe([(.3, 0), (.3, .3), (.05, .34)], "M_Concrete", 1.0, 6, x, y)
    rows = [[(x + way * (.05 + .35 * i), y + .06 * math.sin(i * 1.7), h - dz - .03 * i) for i in range(5)] for dz in (.9, .1)]
    b.grid(rows, "M_Fabric", col, two=True)


def text_board(b, s, x, y, z, w, h, size, bg="#2f5f9a", fg="#ffffff", t=.1, legs=0, mat="M_Plastic"):
    """Painted board with modelled letters; z is the bottom edge."""
    mass(b, x - w / 2, y, z, x + w / 2, y + t, z + h, mat, bg)
    b.text(s, x, y - .02, z + (h - size * .74) / 2, size, fg)
    for i in range(legs):
        xx = x - w / 2 + w * (i + .5) / legs
        post(b, xx, y + t / 2 + .06, 0, z + h * .5, .1, "M_Metal", .8)
