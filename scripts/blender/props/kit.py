"""Shared pieces for props: colours, wheels, fruit, sacks, cloth."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'characters'))
import numpy as np                                   # noqa: E402
from meshkit import A, Mesh, lin, rot, ss, unit      # noqa: E402,F401

WOOD, PALE, IRON, STEEL = '#b08a62', '#d8bd92', '#4a4d52', '#b9bdc0'
W, ME, RU, PL, RB, FA, CO, DK, BR = 'M_Wood', 'M_Metal', 'M_MetalRust', 'M_Plastic', 'M_Rubber', 'M_Fabric', 'M_Concrete', 'M_Dark', 'M_Brick'


def quad(m, pts, mat, col=(1, 1, 1), uv=None, normal=None):
    pts = A(pts, float)
    if normal is not None and np.cross(pts[1] - pts[0], pts[2] - pts[0]) @ A(normal, float) < 0:
        pts = pts[::-1]
        uv = uv[::-1] if uv else None
    m.add(pts, [[0, 1, 2, 3]], mat, uv, col, None, False)


def board(m, x0, x1, y, z0, z1, mat, col=(1, 1, 1), back=False):
    """Vertical quad facing -Y (or +Y) with 0..1 UV that reads left to right for the viewer."""
    p = [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]
    uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
    if back:
        p = [p[1], p[0], p[3], p[2]]
    m.add(p, [[0, 1, 2, 3]], mat, uv, col, None, False)


def spokes(m, c, r, n, w, col, mat=ME, axis='x'):
    for k in range(n):
        a = math.pi * k / n
        d, t = A([0, math.cos(a), math.sin(a)]), A([0, -math.sin(a), math.cos(a)])
        P = [d * r + t * w, d * r - t * w, -d * r - t * w, -d * r + t * w]
        P = [p + A([.006 * (k % 2 * 2 - 1), 0, 0]) for p in P]
        quad(m, [A(c) + p for p in P], mat, col)


def wheel(m, c, r, width, seg, tyre='#1a1a1a', rim=STEEL, n_spokes=5, spoke_w=.006, depth=.12, hub=.03, hubcaps=True):
    """Spoked wheel, axle along X."""
    prof = [(r * (1 - depth), -width / 2), (r, -width / 2 * .7), (r, width / 2 * .7), (r * (1 - depth), width / 2)]
    P = [[(c[0] + x, c[1] + q * math.cos(2 * math.pi * k / seg), c[2] + q * math.sin(2 * math.pi * k / seg)) for k in range(seg)] for q, x in prof]
    m.grid(P, RB, True, None, lin(tyre))
    if n_spokes:
        spokes(m, c, r * (1 - depth * .7), n_spokes, spoke_w, rim)
        m.cyl((c[0] - width * .9, c[1], c[2]), (c[0] + width * .9, c[1], c[2]), hub, 5, ME, rim, caps=hubcaps)


def fruit(m, c, r, col, n=5, squash=.94, mat=PL):
    c = A(c, float)
    base = lin(col)
    prof = [(0, -1), (.86, -.45), (.92, .40), (0, 1)]
    P = [[c + r * A([q * math.cos(2 * math.pi * k / n + z), q * math.sin(2 * math.pi * k / n + z), z * squash]) for k in range(n)] for q, z in prof]
    C = A([[base * s] * n for s in (.5, .72, 1.05, 1.18)])
    m.grid(P, mat, True, None, C)


def octa(m, c, r, col, mat=PL, sz=1.0, half=False):
    """Eight-sided bead; half leaves out the underside, for fruit that lies in a heap."""
    c, b = A(c, float), lin(col)
    P = [[c + A([0, 0, -r * sz])] * 4, [c + r * A([math.cos(k * math.pi / 2 + .4), math.sin(k * math.pi / 2 + .4), 0]) for k in range(4)], [c + A([0, 0, r * sz])] * 4]
    C = A([[b * q] * 4 for q in (.55, .92, 1.2)])
    if half:                                                                         # blunt dome: square foot, turned square top
        foot = [(r * math.cos(k * math.pi / 2), r * math.sin(k * math.pi / 2), -r * .45) for k in range(4)]
        head = [(r * .72 * math.cos(k * math.pi / 2 + math.pi / 4), r * .72 * math.sin(k * math.pi / 2 + math.pi / 4), r * .62) for k in range(4)]
        F = [f for k in range(4) for f in ((k, (k + 1) % 4, 4 + k), ((k + 1) % 4, 4 + (k + 1) % 4, 4 + k))] + [(4, 5, 6, 7)]
        m.add([c + A(p) for p in foot + head], F, mat, None, [tuple(b * .72)] * 4 + [tuple(b * 1.12)] * 4)
        return
    m.grid(P, mat, True, None, C)


def pile(m, c, nx, ny, r, col, rng, levels=2, fn=fruit, **k):
    for lv in range(levels):
        for i in range(nx - lv):
            for j in range(ny - lv):
                p = A([(i - (nx - lv - 1) / 2) * r * 2.02, (j - (ny - lv - 1) / 2) * r * 2.02, r * .9 + lv * r * 1.5]) + rng.uniform(-.1, .1, 3) * r
                b = lin(col) * rng.uniform(.82, 1.12)
                fn(m, A(c) + p, r, np.clip(b, 0, 1) ** (1 / 2.2), **k)


def sack(m, c, size, col, yaw=0, n=8, mat=FA, short=False):
    """Stuffed sack lying flat."""
    sx, sy, sz = A(size) / 2
    R = rot('z', yaw)
    rows = []
    ts = (-1, -.72, .72, 1) if short else (-1, -.72, 0, .72, 1)
    for t in ts:
        w = {1: .55, .72: .96, 0: 1.0}[abs(t)]
        h = {1: .16, .72: .84, 0: 1.0}[abs(t)]
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            ring.append(A(c) + R @ A([t * sx, sy * w * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)), sz + sz * h * math.copysign(abs(math.sin(a)) ** .8, math.sin(a))]))
        rows.append(ring)
    b = lin(col)
    C = A([[b * (.55 + .45 * (math.sin(2 * math.pi * k / n) * .5 + .5)) * q for k in range(n)] for q in ((.75, 1, 1, .75) if short else (.75, 1, 1.05, 1, .75))])
    m.grid(rows, mat, True, None, C)
    for r in (0, -1):
        m.ngon(rows[r], mat, b * .6, R @ A([-1 if r == 0 else 1, 0, 0]))


def canopy(m, x0, x1, y0, y1, z, drop, cols, n=6, fringe=.16):
    """Striped cloth roof sagging between poles, with a scalloped front edge."""
    xs = np.linspace(x0, x1, n + 1)
    ym = (y0 + y1) / 2
    rows = [[(x, y0, z - drop) for x in xs], [(x, ym, z - .06) for x in xs], [(x, y1, z) for x in xs]]
    fc = [[lin(cols[c % len(cols)]) for c in range(n)] for _ in range(2)]
    m.grid(rows, FA, False, None, fcol=fc, out=(ym, ym, z - 9), smooth=False)
    for y, zz, d in ((y0, z - drop, -1), (y1, z, 1)):
        for c in range(n):
            quad(m, [(xs[c], y, zz), (xs[c + 1], y, zz), (xs[c + 1], y + .01 * d, zz - fringe * (1 if c % 2 else .7)), (xs[c], y + .01 * d, zz - fringe * (.7 if c % 2 else 1))], FA, lin(cols[c % len(cols)]) * .85, normal=(0, d, 0))


def skirt(m, x0, x1, y0, y1, z1, z0, col, n=8, folds=.025):
    """Table cloth hanging on the front and both sides."""
    b = lin(col)
    path = [(x0, y1), (x0, y0)] + [(x0 + (x1 - x0) * k / n, y0) for k in range(1, n)] + [(x1, y0), (x1, y1)]
    top = [(x, y, z1) for x, y in path]
    bot = [(x * (1.02 if abs(x) > 0 else 1), y - folds * (k % 2) * (y == y0), z0) for k, (x, y) in enumerate(path)]
    C = A([[b * (1.05 if k % 2 else .8) for k in range(len(path))], [b * (.85 if k % 2 else .5) for k in range(len(path))]])
    m.grid([top, bot], FA, False, None, C, out=((x0 + x1) / 2, (y0 + y1) / 2 + .1, (z0 + z1) / 2), smooth=False)
    quad(m, [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], FA, b, normal=(0, 0, 1))


def lod_boxes(rows):
    """[(centre, size, material, colour)...] -> mesh for the far version; bottoms are skipped."""
    m = Mesh()
    for c, s, mat, col in rows:
        m.box(c, s, mat, col, skip='z')
    return m
