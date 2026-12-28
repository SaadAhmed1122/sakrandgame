"""Site furniture shared by the landmarks: walls, windows, planting, kerbs, lattice steelwork."""
import math

from core import WHITE

HEDGES = ("#ffffff", "#e4f0cc", "#f6ffd8")      # M_Grass is already green


def jitter(i, k=1.):
    """Repeatable pseudo-random value in -1..1."""
    s = math.sin(i * 12.9898 * k + 4.1414) * 43758.5453
    return 2 * (s - math.floor(s)) - 1


def window(b, x, z, w, h, y=0., frame="#e9e4d6", glass="M_Glass", col=WHITE, bars=0, sill=True, mat="M_PlasterWhite", bar="#24272b"):
    """Framed window on a wall facing -Y."""
    b.quad((x - w / 2, y - .012, z), (x + w / 2, y - .012, z), (x + w / 2, y - .012, z + h), (x - w / 2, y - .012, z + h), glass, col)
    f = .07
    for q in ((x - w / 2 - f, z, x - w / 2, z + h), (x + w / 2, z, x + w / 2 + f, z + h), (x - w / 2 - f, z + h, x + w / 2 + f, z + h + f)):
        b.box(q[0], y - .06, q[1], q[2], y, q[3], mat, frame, skip="kb")
    b.box(x - .025, y - .04, z, x + .025, y, z + h, mat, frame, skip="kbt")
    if sill:
        b.box(x - w / 2 - .15, y - .14, z - .1, x + w / 2 + .15, y, z, mat, frame, skip="k")
    for i in range(bars):
        zz = z + h * (i + .5) / bars
        b.box(x - w / 2, y - .09, zz - .012, x + w / 2, y - .065, zz + .012, "M_Metal", bar, skip="klr")


def run_wall(b, x0, y0, x1, y1, h=2.4, mat="M_Brick", col=WHITE, cap="#cfc8ba", pitch=8., pillar=None, t=.24, capmat="M_Concrete"):
    """Axis-aligned boundary wall with pillars and coping."""
    along_x = abs(x1 - x0) > abs(y1 - y0)
    x0, x1, y0, y1 = min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1)
    e = t / 2
    q = (x0, y0 - e, x1, y0 + e) if along_x else (x0 - e, y0, x0 + e, y1)
    b.box(q[0], q[1], 0, q[2], q[3], h, mat, col, skip="bt", hit=True)
    b.box(q[0] - .04, q[1] - .05, h, q[2] + .04, q[3] + .05, h + .1, capmat, cap, skip="")
    L = x1 - x0 if along_x else y1 - y0
    n = max(1, round(L / pitch))
    for i in range(n + 1):
        d = min(max(L * i / n, .2), L - .2)
        x, y = (x0 + d, y0) if along_x else (x0, y0 + d)
        b.box(x - .2, y - .2, 0, x + .2, y + .2, h + .16, pillar or mat, col)


def tuft(b, x, y, r=.35, h=.45, seed=0, col="#a5a35c", n=5):
    """Dry grass clump of bent blades, visible from every side."""
    for i in range(n):
        a = math.tau * i / n + jitter(seed + i)
        c, s = math.cos(a), math.sin(a)
        w, k = .05, h * (.75 + .3 * jitter(seed + i, 2.))
        p = [(x - s * w, y + c * w, 0), (x + s * w, y - c * w, 0), (x + c * r, y + s * r, k)]
        b.add(p, [(0, 1, 2)], "M_Grass", col)
        b.add([(q[0] + c * .004, q[1] + s * .004, q[2]) for q in p], [(2, 1, 0)], "M_Grass", col)


def hedge(b, x0, y0, x1, y1, h=.9, seed=0, cell=1.6):
    """Clipped hedge with an uneven top and slightly battered sides."""
    nx, ny = max(1, round((x1 - x0) / cell)), max(1, round((y1 - y0) / cell))
    top, V, F = {}, [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            edge = i in (0, nx) or j in (0, ny)
            k = seed + 31 * j + i
            px, py = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            ix = .1 if i == 0 else -.1 if i == nx else .15 * jitter(k)
            iy = .1 if j == 0 else -.1 if j == ny else .15 * jitter(k, 3.)
            top[i, j] = len(V)
            V.append((px + ix, py + iy, h * (.92 if edge else 1.03) + .07 * jitter(k, 2.)))
    F += [(top[i, j], top[i + 1, j], top[i + 1, j + 1], top[i, j + 1]) for j in range(ny) for i in range(nx)]
    ring = ([(i, 0) for i in range(nx)] + [(nx, j) for j in range(ny)] + [(i, ny) for i in range(nx, 0, -1)] + [(0, j) for j in range(ny, 0, -1)])
    base = len(V)
    for i, j in ring:
        V.append((x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, 0))
    m = len(ring)
    F += [(base + k, base + (k + 1) % m, top[ring[(k + 1) % m]], top[ring[k]]) for k in range(m)]
    b.add(V, F, "M_Grass", HEDGES[seed % 3])


def bush(b, x, y, r=.7, h=.9, seed=0):
    prof = [(r * .7, 0), (r, h * .45), (r * .72, h * .85), (0, h)]
    b.lathe(x, y, 0, prof, 7, "M_Grass", HEDGES[seed % 3], turn=jitter(seed) * 3)


def kerb(b, x0, y0, x1, y1, cols=("#2459a8", "#e08a2a"), seg=.9, h=.24, w=.2, mat="M_PlasterWhite"):
    """Painted kerb in alternating blocks, axis-aligned."""
    along_x = abs(x1 - x0) > abs(y1 - y0)
    L = max(abs(x1 - x0), abs(y1 - y0))
    n = max(1, round(L / seg))
    for i in range(n):
        a, c = L * i / n, L * (i + 1) / n
        if along_x:
            b.box(min(x0, x1) + a, y0 - w / 2, 0, min(x0, x1) + c, y0 + w / 2, h, mat, cols[i % len(cols)], skip="blr")
        else:
            b.box(x0 - w / 2, min(y0, y1) + a, 0, x0 + w / 2, min(y0, y1) + c, h, mat, cols[i % len(cols)], skip="bfk")


def mast(b, x, y, z0, z1, w0, w1, mat, col, n=6, bar=.12, sides=4):
    """Four-legged lattice tower with zigzag bracing."""
    at = lambda k, t: (x + (w0 + (w1 - w0) * t) / 2 * (1 if k in (1, 2) else -1),
                       y + (w0 + (w1 - w0) * t) / 2 * (1 if k in (2, 3) else -1), z0 + (z1 - z0) * t)
    for k in range(4):
        b.beam(at(k, 0), at(k, 1), bar, mat, col)
    for i in range(n):
        for k in range(sides):
            a, c = (k, (k + 1) % 4) if i % 2 else ((k + 1) % 4, k)
            b.beam(at(a, i / n), at(c, (i + 1) / n), bar * .55, mat, col)


def truss(b, p, q, h, mat, col, n=8, bar=.12, w=0.):
    """Vertical truss from p to q (bottom chord), optionally doubled at width w."""
    dx, dy = q[0] - p[0], q[1] - p[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L, dx / L
    for o in ((0.,) if not w else (-w / 2, w / 2)):
        at = lambda t, u: (p[0] + dx * t + nx * o, p[1] + dy * t + ny * o, p[2] + (q[2] - p[2]) * t + u * h)
        b.beam(at(0, 0), at(1, 0), bar, mat, col)
        b.beam(at(0, 1), at(1, 1), bar, mat, col)
        for i in range(n):
            b.beam(at(i / n, i % 2), at((i + 1) / n, (i + 1) % 2), bar * .6, mat, col)


def bench(b, x, y, w=1.8, col="#8a5a36", deg=0.):
    with b.at(x, y, 0, deg):
        for s in (-1, 1):
            b.box(s * w * .4 - .05, -.2, 0, s * w * .4 + .05, .22, .42, "M_Concrete", skip="b")
        b.box(-w / 2, -.24, .42, w / 2, .24, .49, "M_Wood", col, skip="")
        b.box(-w / 2, .2, .6, w / 2, .26, .95, "M_Wood", col, skip="")


def lamp(b, x, y, h=4.2, arm=.6):
    b.cyl(x, y, 0, h, .06, "M_Metal", "#5b6064", r1=.04, n=6, cap=False)
    b.tube([(x, y, h - .1), (x, y - arm * .6, h + .15), (x, y - arm, h + .1)], .025, "M_Metal", "#5b6064", 4)
    b.lathe(x, y - arm, h - .08, [(.0, 0, "#fff3d0"), (.14, 0), (.03, .16)], 8, "M_Metal", "#5b6064")
    b.light(x, y - arm, h - .12)


def water_tank(b, x, y, z, r=.7, h=1.4, col="#2b4f9c"):
    b.lathe(x, y, z, [(r, 0), (r, h * .75), (r * .9, h * .85), (r * .35, h), (0, h)], 12, "M_Plastic", col)


def gable_shed(b, x0, y0, x1, y1, h, rise, col="#d9d0b8", roof="#cfc6ad", along="x", louvres=0, over=.5, mat="M_MetalCorrugated", hit=True, skip="b"):
    """Corrugated shed; the ridge runs along the given axis."""
    b.box(x0, y0, 0, x1, y1, h, mat, col, skip=skip + "t", hit=hit)
    if along == "x":
        ym = (y0 + y1) / 2
        r = [(x0 - over, y0 - over, h - over * rise / (ym - y0)), (x1 + over, y0 - over, h - over * rise / (ym - y0)), (x1 + over, ym, h + rise), (x0 - over, ym, h + rise),
             (x0 - over, y1 + over, h - over * rise / (ym - y0)), (x1 + over, y1 + over, h - over * rise / (ym - y0))]
        gab = (((x0, y1, h), (x0, y0, h), (x0, ym, h + rise)), ((x1, y0, h), (x1, y1, h), (x1, ym, h + rise)))
    else:
        xm = (x0 + x1) / 2
        k = over * rise / (xm - x0)
        r = [(x0 - over, y1 + over, h - k), (x0 - over, y0 - over, h - k), (xm, y0 - over, h + rise), (xm, y1 + over, h + rise),
             (x1 + over, y1 + over, h - k), (x1 + over, y0 - over, h - k)]
        gab = (((x0, y0, h), (x1, y0, h), (xm, y0, h + rise)), ((x1, y1, h), (x0, y1, h), (xm, y1, h + rise)))
    b.add(r, [(0, 1, 2, 3), (3, 2, 5, 4)], mat, roof)
    b.add([(p[0], p[1], p[2] - .12) for p in r], [(3, 2, 1, 0), (4, 5, 2, 3)], mat, "#8b8574")
    for g in gab:
        b.add(g, [(0, 1, 2)], mat, col)
    for i in range(louvres):
        z = h * (.45 + .5 * i / louvres)
        b.box(x0 - .12, y0 - .12, z, x1 + .12, y1 + .12, z + .16, mat, "#e6dfca" if i % 2 else "#a39b86", skip="")
