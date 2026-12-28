"""Trees and crops. Leaves are cards on the shared atlas T_Foliage_albedo.png; trunks use M_Bark.
Every function returns (mesh, far mesh, colliders, crown) where crown = (centre, up bias) shapes the leaf normals."""
import math
import numpy as np
from kit import *                                   # noqa: F403
from kit import A, Mesh, lin, rot, unit

FO, BK = 'M_Foliage', 'M_Bark'
CELLS = {'neem': (0, 0, 1, 1), 'acacia': (1, 0, 1, 1), 'shrub': (2, 0, 1, 1), 'drygrass': (3, 0, 1, 1), 'palm': (0, 1, 1, 2), 'banana': (1, 1, 1, 2), 'sugarcane': (2, 1, 1, 2),
         'wheat': (3, 1, 1, 1), 'cotton': (3, 2, 1, 1), 'far_neem': (0, 3, 1, 1), 'far_acacia': (1, 3, 1, 1), 'far_palm': (2, 3, 1, 1), 'far_banana': (3, 3, 1, 1)}   # same table as make_leaf_textures.py
PAD = 3 / 1024
FAR = {'TREE_Neem': ('far_neem', 9.0), 'TREE_Acacia': ('far_acacia', 9.6), 'TREE_Palm': ('far_palm', 9.6), 'TREE_Banana': ('far_banana', 4.2)}      # far card and its size in metres


def cuv(cell, u, v):
    c, r, w, h = CELLS[cell]
    x0, x1, y0, y1 = c / 4 + PAD, (c + w) / 4 - PAD, 1 - (r + h) / 4 + PAD, 1 - r / 4 - PAD
    return x0 + (x1 - x0) * u, y0 + (y1 - y0) * v


def card(m, foot, up, side, cell, c0, c1, u=(0, 1)):
    """Leaf card: foot = middle of the lower edge, up and side = full edge vectors, c0/c1 = colour at foot/tip."""
    f, up, s = A(foot, float), A(up, float), A(side, float) / 2
    m.add([f - s, f + s, f + s + up, f - s + up], [[0, 1, 2, 3]], FO, [cuv(cell, u[0], 0), cuv(cell, u[1], 0), cuv(cell, u[1], 1), cuv(cell, u[0], 1)], [tuple(c0), tuple(c0), tuple(c1), tuple(c1)], None, True)


def grey(x, warm=0.0):
    return np.clip(A([x * (1 + warm), x, x * (1 - warm)]), 0, 1)


def bark(m, path, radii, n=6, col='#c9b49a'):
    m.tube(path, radii, n, BK, col, False)


def frond(m, foot, yaw, rise, length, width, droop, cell, c0, c1, seg=4, fold=.25, cols=2):
    """Arching leaf: a strip with a folded midrib, falling along a curve."""
    d, s = A([math.cos(yaw), math.sin(yaw), 0]), A([-math.sin(yaw), math.cos(yaw), 0])
    P, U, C = [], [], []
    p, a = A(foot, float), rise
    for r in range(seg + 1):
        t = r / seg
        n = A([-math.sin(a) * d[0], -math.sin(a) * d[1], math.cos(a)])
        P.append([p + s * width * q / 2 + n * abs(q) * width * -fold for q in np.linspace(-1, 1, cols + 1)])
        U.append([cuv(cell, (q + 1) / 2, t) for q in np.linspace(-1, 1, cols + 1)])
        C.append([c0 + (c1 - c0) * t] * (cols + 1))
        a -= droop / seg * (1 + t)
        p = p + (d * math.cos(a) + A([0, 0, 1]) * math.sin(a)) * length / seg
    m.grid(P, FO, False, A(U), A(C), flip=False)


def far(name, extra_flat=None):
    cell, s = FAR[name]
    m = Mesh()
    for k in range(3 if name != 'TREE_Banana' else 2):
        a = math.pi * k / (3 if name != 'TREE_Banana' else 2) + .3
        card(m, (0, 0, 0), (0, 0, s), (s * math.cos(a), s * math.sin(a), 0), cell, grey(1), grey(1))
    if extra_flat:                                                                   # lid so the crown is solid from above
        cell2, z, r = extra_flat
        for k in range(2):
            a = k * math.pi / 2 + .5
            d, q = A([math.cos(a), math.sin(a), 0]), A([-math.sin(a), math.cos(a), 0])
            card(m, -d * r + A([0, 0, z + .05 * k]), d * 2 * r, q * 2 * r, cell2, grey(.8), grey(.95))
    return m


def neem():
    m, rng = Mesh(), np.random.default_rng(11)
    bark(m, [(0, 0, -.1), (.03, .02, .5), (.10, .0, 1.6), (.02, .05, 2.7), (.05, 0, 4.4)], [.30, .21, .17, .15, .07])
    for a, z, L in ((.3, 2.3, 2.0), (1.9, 2.6, 2.1), (3.2, 2.2, 2.0), (4.6, 2.7, 1.9)):
        d = A([math.cos(a), math.sin(a), 0])
        bark(m, [A([.04, .02, z]), A([0, 0, z + .75]) + d * L * .5, A([0, 0, z + 1.8]) + d * L], [.10, .07, .03], 4)
    ctr = A([0, 0, 5.2])
    N = 128
    for k in range(N):                                                               # spray cards over a lumpy crown, stems inside
        z = 1 - 1.72 * (k + .5) / N
        a = k * 2.39996
        q = math.sqrt(max(0, 1 - z * z))
        n = A([math.cos(a) * q, math.sin(a) * q, z])
        lump = 1 + .13 * math.sin(3 * a + 1.3) * q + .10 * math.sin(5 * z + 2 * a)
        R = A([2.85, 2.75, 2.35]) * lump * rng.uniform(.74, 1.0)
        s = rng.uniform(1.45, 1.95)
        up = unit(n + A([0, 0, .55]) + rng.normal(0, .28, 3))
        side = unit(np.cross(up, n + rng.normal(0, .45, 3)))
        tip = ctr + n * R
        b = .62 + .30 * (z * .5 + .5) + rng.uniform(-.07, .07)
        card(m, tip - up * s * .72, up * s, side * s, 'neem', grey(b * .55), grey(b, rng.uniform(-.03, .06)))
    return m, far('TREE_Neem', ('neem', 5.4, 2.5)), [[0, 0, .24, .24, 3.0]], (ctr - A([0, 0, 1]), .25)


def acacia():
    m, rng = Mesh(), np.random.default_rng(12)
    bark(m, [(0, 0, -.1), (-.02, .0, .6), (.14, .05, 1.7), (.05, .10, 2.6)], [.24, .17, .14, .13], 6, '#a8957c')
    tips = []
    for a, L, h in ((.2, 2.2, 5.0), (1.5, 2.0, 5.3), (2.6, 2.3, 4.9), (3.9, 2.0, 5.2), (5.1, 2.3, 5.0)):
        d = A([math.cos(a), math.sin(a), 0])
        P = [A([.05, .10, 2.45]), A([.05, .05, 3.5]) + d * L * .42, A([0, 0, h]) + d * L]
        bark(m, P, [.10, .065, .025], 4, '#a8957c')
        tips.append(P[-1])
    N = 118
    for k in range(N):                                                               # wide flat umbrella in two thin tiers
        a, q = k * 2.39996, math.sqrt((k + .5) / N)
        r = 3.75 * q * (1 + .12 * math.sin(3 * a + .5))
        z = 5.75 - .75 * q ** 2 + rng.uniform(-.28, .18) - (.35 if k % 3 == 0 else 0)
        s = rng.uniform(1.35, 1.85)
        o = A([math.cos(a), math.sin(a), 0])
        up = unit(o * rng.uniform(.6, 1.3) + A([0, 0, rng.uniform(.30, .85)]) + rng.normal(0, .22, 3))
        side = unit(np.cross(up, A([0, 0, 1]) + rng.normal(0, .5, 3)))
        b = .74 + .14 * (z - 5.0) + rng.uniform(-.08, .08)
        card(m, o * r + A([0, 0, z]) - up * s * .55, up * s, side * s, 'acacia', grey(b * .6), grey(b, rng.uniform(-.02, .08)))
    return m, far('TREE_Acacia', ('acacia', 5.45, 3.3)), [[0, 0, .2, .2, 3.0]], (A([0, 0, 3.0]), .6)


def palm():
    m, rng = Mesh(), np.random.default_rng(13)
    H = 6.3
    zs = [-.1, .35, 1.6, 2.9, 4.2, 5.4, H]
    P = [(.16 * math.sin(z * .5), .10 * math.sin(z * .4 + 1) - .08, z) for z in zs]
    bark(m, P, [.33, .23, .20, .19, .185, .21, .15], 7, '#b7a184')
    top = A(P[-1])
    n = 22
    for k in range(n):
        a = k * 2.39996
        t = k / (n - 1)                                                              # 0 = young and upright, 1 = old and hanging
        rise = math.radians(78 - 78 * t)
        L = 2.9 + .5 * math.sin(k * 1.7)
        b = .95 - .32 * t + rng.uniform(-.05, .05)
        frond(m, top + A([math.cos(a), math.sin(a), 0]) * .10, a, rise, L, .95, math.radians(62 + 14 * t), 'palm', grey(b * .75), grey(b, .02 + .10 * t), 4 if k % 2 else 3, .22)
    for k in range(6):                                                               # dry skirt of old fronds
        a = k * math.pi / 3 + .4
        frond(m, top + A([math.cos(a) * .15, math.sin(a) * .15, -.18]), a, math.radians(-25), 1.8, .6, math.radians(55), 'palm', A([.75, .50, .26]), A([.72, .46, .25]), 2, .15, 1)
    for k in range(3):                                                               # date bunches
        a = k * 2.1 + .9
        octa(m, top + A([math.cos(a) * .42, math.sin(a) * .42, -.42]), .17, '#b8661e', BK, 1.6)
    return m, far('TREE_Palm'), [[0, 0, .24, .24, 6.0]], (top - A([0, 0, 1.2]), .4)


def banana():
    m, rng = Mesh(), np.random.default_rng(14)
    for j, (x, y, h, n) in enumerate(((0, .1, 1.75, 8), (-.62, -.32, 1.25, 6), (.55, -.42, 1.05, 5))):
        bark(m, [(x, y, -.05), (x * 1.04, y, h * .55), (x * 1.08, y, h)], [.13, .10, .07], 5, '#b9c47a')
        for k in range(n):
            a = k * 2.39996 + j * 1.1
            t = k / (n - 1)
            b = .98 - .25 * t + rng.uniform(-.05, .05)
            frond(m, (x * 1.08, y, h - .05), a, math.radians(80 - 45 * t), 1.55 + .18 * math.sin(k * 2.1) - .2 * (j > 0), .56, math.radians(55 + 30 * t), 'banana', grey(b * .8), grey(b, .03 * t), 3, .16)
    m.tube([(.02, .02, 1.72), (-.18, -.30, 1.70), (-.24, -.42, 1.30)], [.03, .10, .08], 5, BK, '#9db04a', False)          # fruit stem and bunch
    octa(m, (-.25, -.44, 1.12), .07, '#7a2c4c', BK, 1.7)
    return m, far('TREE_Banana'), [[0, .05, .16, .16, 1.8]], (A([0, 0, 1.0]), .4)


def shrub():
    m, rng = Mesh(), np.random.default_rng(15)
    for k in range(11):
        a = k * 2.39996
        r = .42 * math.sqrt((k + .3) / 11)
        s = rng.uniform(.75, 1.05)
        up = unit(A([math.cos(a) * r * 1.6, math.sin(a) * r * 1.6, 1]))
        b = rng.uniform(.72, .95)
        card(m, (math.cos(a) * r, math.sin(a) * r, -.04), up * s, A([-math.sin(a + .4 * k), math.cos(a + .4 * k), 0]) * s * 1.1, 'shrub', grey(b * .55), grey(b))
    lo = Mesh()
    for k in range(3):
        a = k * math.pi / 3
        card(lo, (0, 0, -.04), (0, 0, 1.0), (1.35 * math.cos(a), 1.35 * math.sin(a), 0), 'shrub', grey(.5), grey(.85))
    return m, lo, [], (A([0, 0, -.2]), .5)


def drygrass():
    m, rng = Mesh(), np.random.default_rng(16)
    for k in range(9):
        a = k * 2.39996
        r = .38 * math.sqrt(k / 9)
        s = rng.uniform(.50, .78)
        b = rng.uniform(.75, 1.0)
        card(m, (math.cos(a) * r, math.sin(a) * r, -.02), A([math.cos(a) * r * .5, math.sin(a) * r * .5, s]), A([math.cos(k * 1.1), math.sin(k * 1.1), 0]) * s * 1.15, 'drygrass', grey(b * .6), grey(b))
    lo = Mesh()
    for k in range(2):
        card(lo, (0, 0, -.02), (0, 0, .65), (.95 * math.cos(k * 1.57), .95 * math.sin(k * 1.57), 0), 'drygrass', grey(.6), grey(.9))
    return m, lo, [], (A([0, 0, -1.0]), 1.5)


def crop(cell, h, w, n, seed, lean, jitter):
    """2 x 2 m clump: n cards spread evenly, turned so that no view direction shows a gap."""
    m, rng = Mesh(), np.random.default_rng(seed)
    side = math.ceil(math.sqrt(n))
    k = 0
    for i in range(side):
        for j in range(side):
            if k >= n:
                break
            x, y = ((i + .5) / side - .5) * 2 + rng.uniform(-.1, .1), ((j + .5) / side - .5) * 2 + rng.uniform(-.1, .1)
            a = (k % 3) * math.pi / 3 + rng.uniform(-.25, .25)
            hh = h * rng.uniform(1 - jitter, 1 + jitter)
            b = rng.uniform(.78, 1.0)
            flip = (1, 0) if k % 2 else (0, 1)
            card(m, (x, y, -.03), A([rng.uniform(-lean, lean), rng.uniform(-lean, lean), hh]), A([math.cos(a), math.sin(a), 0]) * w, cell, grey(b * .50), grey(b, rng.uniform(-.03, .05)), flip)
            k += 1
    lo = Mesh()
    for q in range(4):
        a, o = q * math.pi / 2, .5
        card(lo, (-math.sin(a) * o, math.cos(a) * o, -.03), (0, 0, h), (2.1 * math.cos(a), 2.1 * math.sin(a), 0), cell, grey(.5), grey(.9))
    return m, lo, [], (A([0, 0, -2.0]), 1.5)


def sugarcane():
    return crop('sugarcane', 2.55, 1.35, 16, 21, .18, .10)


def cotton():
    return crop('cotton', .95, 1.00, 16, 22, .08, .10)


def wheat():
    return crop('wheat', .82, 1.15, 16, 23, .05, .06)
