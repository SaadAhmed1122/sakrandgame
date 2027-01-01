"""Road furniture, poles, signs, bridge. Same conventions as market.py."""
import math
import numpy as np
from kit import *                                   # noqa: F403
from kit import A, Mesh, lin, rot


def billboard():
    m = Mesh()
    for x in (-1.9, 1.9):
        m.tube([(x, .10, 0), (x, .10, 7.0)], .11, 7, ME, '#8d9298', False)
        m.box((x, .10, .12), (.55, .55, .24), CO, '#c9c2b2', skip='z')
        for z in (4.5, 6.5):
            m.box((x, .06, z), (.10, .16, .10), ME, IRON, skip='yY')
    board(m, -3, 3, -.06, 4, 7, 'M_Billboard')
    quad(m, [(-3, .0, 4), (3, .0, 4), (3, .0, 7), (-3, .0, 7)], 'M_MetalCorrugated', '#a9a59a', normal=(0, 1, 0))
    for z, s in ((3.96, -1), (7.04, 1)):
        m.box((0, -.03, z), (6.16, .12, .09), ME, '#5b6066')
    for x in (-3.04, 3.04):
        m.box((x, -.03, 5.5), (.09, .12, 3.0), ME, '#5b6066', skip='zZ')
    m.tube([(-1.9, .1, 1.0), (1.9, .1, 3.6)], .035, 4, ME, '#7a7f85', False)
    m.tube([(1.9, .1, 1.0), (-1.9, .1, 3.6)], .035, 4, ME, '#7a7f85', False)
    for x in (-1.6, 0, 1.6):                                                        # flood lights on arms
        m.tube([(x, -.06, 3.95), (x, -.75, 3.75)], .018, 3, ME, IRON, False)
        m.box((x, -.80, 3.78), (.30, .16, .10), ME, '#33363a', rot('x', 28), skip='Z')
        quad(m, [(x + i * .13, -.80 + j * .065, 3.835) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'M_Emissive', '#fff2cc', normal=(0, 0, 1))
    lo = Mesh()
    board(lo, -3, 3, -.06, 4, 7, 'M_Billboard')
    quad(lo, [(-3.05, 0, 3.95), (3.05, 0, 3.95), (3.05, 0, 7.05), (-3.05, 0, 7.05)], 'M_MetalCorrugated', '#a9a59a', normal=(0, 1, 0))
    for x in (-1.9, 1.9):
        lo.box((x, .1, 2), (.2, .2, 4), ME, '#8d9298', skip='zZ')
    return m, lo, [[-1.9, .1, .28, .28, 7], [1.9, .1, .28, .28, 7]]


def street_banner():
    m = Mesh()
    n = 8
    xs = np.linspace(-4, 4, n + 1)
    z = lambda x, t: 5.0 + t - .10 * (1 - (x / 4) ** 2)
    y = lambda x, t: .05 * math.sin(x * 1.9 + t)
    for back in (False, True):
        P = [[(x, y(x, t) + (.004 if back else -.004), z(x, t)) for x in xs] for t in (0, 1)]
        uv = A([[((1 - c / n) if back else c / n, t) for c in range(n + 1)] for t in (0, 1)])
        m.grid(P, 'M_Banner', False, uv, (1, 1, 1), out=(0, -9 if back else 9, 5.5))
    lo = Mesh()
    for back in (False, True):
        board(lo, -4, 4, .003 if back else -.003, 4.92, 5.94, 'M_Banner', back=back)
    for s in (-1, 1):
        m.tube([(s * 4.25, 0, 0), (s * 4.25, 0, 6.3)], [.055, .04], 6, ME, '#8a8f94')
        m.box((s * 4.25, 0, .08), (.30, .30, .16), CO, '#bdb5a4', skip='z')
        for q in (z(4, 0), z(4, 1)):
            m.tube([(s * 4, y(s * 4, 0), q), (s * 4.25, 0, q + .04)], .008, 3, FA, '#d9d2bd', False)
        lo.box((s * 4.25, 0, 3.15), (.1, .1, 6.3), ME, '#8a8f94', skip='zZ')
    return m, lo, [[-4.25, 0, .12, .12, 6.3], [4.25, 0, .12, .12, 6.3]]


def street_light():
    m = Mesh()
    m.tube([(0, 0, 0), (0, 0, .9), (0, 0, .92), (0, 0, 6.55)], [.105, .10, .072, .048], 7, ME, '#9aa0a4', False)
    m.box((0, 0, .06), (.36, .36, .12), CO, '#bdb5a4', skip='z')
    m.tube([(0, 0, 6.5), (0, -.25, 6.92), (0, -.80, 7.08), (0, -1.50, 7.08)], [.042, .038, .034, .030], 5, ME, '#9aa0a4', False)
    P = [[(x * w, yy, zz) for x, zz in ((-1, 7.03), (-.7, 7.12), (.7, 7.12), (1, 7.03))] for yy, w in ((-1.42, .06), (-1.55, .13), (-1.95, .13), (-2.08, .07))]
    m.grid(P, ME, False, None, '#6f757a', out=(0, -1.75, 6.8))
    quad(m, [(i * .11, -1.75 + j * .21, 7.03) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'M_Emissive', '#ffe2a8', normal=(0, 0, -1))
    m.box((.085, 0, 1.25), (.05, .14, .30), ME, '#6f757a', skip='x')
    lo = Mesh()
    lo.tube([(0, 0, 0), (0, 0, 6.9)], [.10, .05], 4, ME, '#9aa0a4', False)
    lo.box((0, -.8, 7.06), (.06, 1.6, .06), ME, '#9aa0a4', skip='yY')
    lo.box((0, -1.75, 7.08), (.24, .62, .09), ME, '#6f757a', skip='z')
    quad(lo, [(i * .11, -1.75 + j * .28, 7.03) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'M_Emissive', '#ffe2a8', normal=(0, 0, -1))
    return m, lo, [[0, 0, .15, .15, 7]]


def _pole(m, h=8.1):
    P = [[(sx * q, sy * q, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, z in ((.15, 0), (.085, h))]
    m.grid(P, CO, True, None, A([[lin('#8f8878')] * 4, [lin('#c9c2b2')] * 4]), smooth=False)
    m.ngon(P[-1], CO, '#c9c2b2', (0, 0, 1))


def _insulator(m, x, z, h=.17, col='#6b2f22'):
    m.lathe([(.022, z - h), (.055, z - h * .55), (.0, z)], 4, PL, col, (x, 0, 0))


def utility_pole():
    m = Mesh()
    _pole(m, 7.44)
    m.box((0, -.105, 7.37), (2.05, .075, .10), RU, '#8a7a6c', skip='xX')
    for s in (-1, 1):
        m.box((s * .36, -.105, 7.13), (.80, .02, .045), RU, '#7d6e62', rot('y', -s * 32), skip='xXYz')
        _insulator(m, s * .9, 7.60)
    _insulator(m, 0, 7.60)
    m.tube([(0, 0, 7.36), (0, 0, 7.45)], .03, 3, RU, IRON, False)
    m.box((0, -.10, 6.35), (.62, .05, .07), RU, '#8a7a6c', skip='xX')
    for s in (-1, 1):                                                               # low-voltage spools
        m.box((s * .24, -.14, 6.43), (.07, .07, .10), PL, '#d8d2c4', skip='zY')
    P = [[(q * math.cos(a), -.13, 5.45 + q * 1.15 * math.sin(a)) for a in np.arange(6) * math.pi / 3] for q in (.24, .16)]
    m.grid(P, RB, True, None, lin('#17171a'), out=(0, 9, 5.45))                     # coil of spare cable
    lo = Mesh()
    _pole(lo, 7.44)
    lo.box((0, -.1, 7.37), (2.05, .08, .1), RU, '#8a7a6c', skip='xX')
    for x in (-.9, 0, .9):
        lo.box((x, 0, 7.51), (.07, .07, .18), PL, '#6b2f22', skip='zZ')
    lo.box((0, -.13, 5.45), (.44, .03, .46), RB, '#2a2a2c', skip='xXzZY')
    return m, lo, [[0, 0, .18, .18, 8]]


def lattice_pylon():
    """Steel lattice mast that carries the power line along the divider of Main Road, on a square concrete foot."""
    top, rust = 9.4, '#8a8079'
    half = lambda z: .30 - .19 * z / top
    def mast(m, levels, thick, n):
        corner = lambda k, z: (half(z) * (1, 1, -1, -1)[k % 4], half(z) * (-1, 1, 1, -1)[k % 4], z)
        for k in range(4):
            m.tube([corner(k, .4), corner(k, top)], thick, n, ME, rust, False)
        zs = [.5 + (top - .5) * (i / levels) ** .9 for i in range(levels + 1)]
        for i, (u, v) in enumerate(zip(zs, zs[1:])):
            for k in range(4):
                m.tube([corner(k + i % 2, u), corner(k + 1 - i % 2, v)], thick * .55, 3, ME, rust, False)
        m.box((0, 0, .22), (.62, .62, .44), CO, '#bdb5a4', skip='z')
        m.box((0, 0, 7.42), (2.1, .09, .09), ME, '#6f6a66')
        for x in (-.9, 0, .9):
            m.box((x, 0, 7.53), (.07, .07, .16), PL, '#6b2f22', skip='z')
    m, lo = Mesh(), Mesh()
    mast(m, 9, .032, 4)
    mast(lo, 3, .036, 3)
    m.box((0, 0, 8.7), (1.2, .07, .07), ME, '#6f6a66')
    for s in (-1, 1):
        m.tube([(s * .2, 0, 6.9), (s * .85, 0, 7.4)], .02, 3, ME, '#6f6a66', False)
    P = [[(q * math.cos(a), -.27, 5.2 + q * 1.15 * math.sin(a)) for a in np.arange(6) * math.pi / 3] for q in (.26, .17)]
    m.grid(P, RB, True, None, lin('#17171a'), out=(0, 9, 5.2))                      # coil of spare cable
    m.box((0, .36, 3.4), (.42, .22, .62), ME, '#8d9298')                             # meter box
    return m, lo, [[0, 0, .31, .31, 9.4]]


def road_sign():
    m = Mesh()
    m.tube([(2.3, .10, 0), (2.3, .10, 6.6)], [.12, .10], 8, ME, '#a4a9ad')
    m.box((2.3, .10, .10), (.6, .6, .2), CO, '#bdb5a4', skip='z')
    for z in (5.25, 6.35):
        m.tube([(2.3, .10, z), (-1.5, .10, z)], .055, 5, ME, '#a4a9ad')
    m.box((-.2, 0, 5.8), (3.3, .06, 1.7), PL, '#1b4f9c', skip='y')
    y = -.032
    quad(m, [(-1.85, y + .001, 4.95), (1.45, y + .001, 4.95), (1.45, y + .001, 6.65), (-1.85, y + .001, 6.65)], PL, '#eef2f4', normal=(0, -1, 0))
    quad(m, [(-1.80, y - .002, 5.0), (1.40, y - .002, 5.0), (1.40, y - .002, 6.6), (-1.80, y - .002, 6.6)], PL, '#1b4f9c', normal=(0, -1, 0))
    def bar(x0, x1, z0, z1, col='#eef2f4', d=.005):
        quad(m, [(x0, y - d, z0), (x1, y - d, z0), (x1, y - d, z1), (x0, y - d, z1)], PL, col, normal=(0, -1, 0))
    def arrow(cx, cz, a, L=.42):
        R = lambda p: (cx + p[0] * math.cos(a) - p[1] * math.sin(a), y - .005, cz + p[0] * math.sin(a) + p[1] * math.cos(a))
        quad(m, [R(p) for p in ((-.04, -L / 2), (.04, -L / 2), (.04, L * .2), (-.04, L * .2))], PL, '#eef2f4', normal=(0, -1, 0))
        m.ngon([R(p) for p in ((-.12, L * .18), (.12, L * .18), (0, L / 2))], PL, '#eef2f4', (0, -1, 0))
    arrow(-1.45, 6.28, 0)
    arrow(-1.45, 5.80, math.pi / 2)
    arrow(-1.45, 5.32, -math.pi / 2)
    for z, w in ((6.28, 1.9), (5.80, 1.45), (5.32, 1.7)):                             # blank name plates, no text on purpose
        bar(-1.05, -1.05 + w, z - .09, z + .09)
        bar(-1.02, -1.02 + w - .06, z - .065, z + .065, '#2a62b4', .009)
    bar(-1.7, 1.3, 6.02, 6.035)
    bar(-1.7, 1.3, 5.55, 5.565)
    lo = lod_boxes([((-.2, 0, 5.8), (3.3, .08, 1.7), PL, '#2c5ea8')])
    lo.box((2.3, .1, 3.3), (.2, .2, 6.6), ME, '#a4a9ad', skip='zZ')
    lo.box((1.8, .1, 5.8), (1.0, .06, 1.1), ME, '#a4a9ad', skip='xXzZ')
    return m, lo, [[2.3, .1, .3, .3, 6.6]]


def guardrail():
    m = Mesh()
    prof = [(-.02, .42), (-.075, .47), (-.075, .52), (-.02, .57), (-.02, .61), (-.075, .66), (-.075, .71), (-.02, .76)]
    P = [[(x, y, z) for y, z in prof] for x in (-2, 0, 2)]
    m.grid(P, ME, False, None, A([[lin('#b4b8ba') * (.8 if k in (3, 4) else 1) for k in range(8)]] * 3), out=(0, 9, .6), smooth=False)
    Q = [[(x, y + .012, z) for y, z in prof] for x in (-2, 2)]
    m.grid(Q, ME, False, None, '#8d9294', out=(0, -9, .6), smooth=False)
    for x in (-1.0, 1.0):
        m.box((x, .09, .40), (.16, .16, .80), CO, '#c9c2b2', skip='z', taper=.85)
        m.box((x, .0, .59), (.10, .03, .20), ME, IRON, skip='zZ')
        m.box((x, -.078, .69), (.05, .008, .035), PL, '#e0a81e', skip='zZY')
    lo = Mesh()
    lo.box((0, -.03, .59), (4, .06, .34), ME, '#b4b8ba', skip='xXz')
    for x in (-1, 1):
        lo.box((x, .09, .4), (.16, .16, .8), CO, '#c9c2b2', skip='z')
    return m, lo, [[0, .03, 2.0, .12, .8]]


def barrier():
    m = Mesh()
    n = 8
    for z in (.92, .58):
        for k in range(n):
            x = -.95 + 1.9 * (k + .5) / n
            m.box((x, 0, z), (1.9 / n, .035, .20), PL, '#c8262a' if k % 2 else '#f0ece2', skip=('' if k == 0 else 'x') + ('' if k == n - 1 else 'X'))
    for x in (-.78, .78):
        for s in (-1, 1):
            m.tube([(x, 0, 1.08), (x, s * .30, 0)], .020, 4, ME, '#d8a81e', False)
        m.tube([(x, -.19, .36), (x, .19, .36)], .012, 3, ME, IRON, False)
        octa(m, (x, 0, 1.13), .045, '#e07a1a')
    lo = lod_boxes([((0, 0, .92), (1.9, .04, .2), PL, '#d8807c'), ((0, 0, .58), (1.9, .04, .2), PL, '#d8807c')])
    for x in (-.78, .78):
        lo.box((x, 0, .5), (.04, .4, 1.0), ME, '#b08a1e', skip='zZ')
    return m, lo, [[0, 0, .96, .2, 1.1]]


def traffic_cone():
    m = Mesh()
    m.box((0, 0, .02), (.36, .36, .04), PL, '#c4481a', skip='z')
    prof = [(.135, .04), (.105, .22), (.088, .32), (.062, .47), (.047, .56), (.028, .68), (0, .69)]
    m.lathe(prof, 12, PL, cols=['#e2561c', '#f2efe6', '#e2561c', '#f2efe6', '#e2561c', '#b8420f'])
    lo = Mesh()
    lo.lathe([(.17, 0), (.105, .22), (.047, .56), (.0, .69)], 5, PL, cols=['#d2501c', '#f0b89c', '#e2561c'])
    return m, lo, []


def canal_bridge():
    """Deck 8 m wide and 14 m long along Y; deck top at z = 0.02, parapets, girders and abutments down to -2.6."""
    m = Mesh()
    quad(m, [(-3.55, -7, .02), (3.55, -7, .02), (3.55, 7, .02), (-3.55, 7, .02)], 'M_Asphalt', '#ffffff', normal=(0, 0, 1))
    m.box((0, 0, -.21), (8, 14, .40), CO, '#b9b2a2', skip='Z')
    for s in (-1, 1):
        m.box((s * 3.78, 0, .09), (.46, 14, .22), CO, '#c4bdac', skip='z')
        for k in range(8):
            y = -6.75 + 13.5 * k / 7
            m.box((s * 3.86, y, .60), (.24, .28, .84), CO, '#cfc8b8', skip='z')
            m.box((s * 3.86, y, 1.05), (.30, .34, .07), CO, ['#d9b52a', '#26262a'][k % 2])
        for z in (.48, .86):
            m.box((s * 3.86, 0, z), (.10, 13.5, .12), CO, '#bdb6a6', skip='yY')
    for x in (-2.8, -.95, .95, 2.8):
        m.box((x, 0, -.68), (.40, 13.4, .56), CO, '#a39c8c', skip='yYZ')
    for y in (-2.4, 2.4):
        m.box((0, y, -1.02), (7.4, .8, .26), CO, '#aaa392')
        for x in (-2.9, 0, 2.9):
            m.cyl((x, y, -2.6), (x, y, -1.1), .32, 8, CO, '#989181', caps=False)
    for s in (-1, 1):
        m.box((0, s * 6.75, -1.5), (8, .5, 2.2), BR, '#c9b59a', skip='zZ')
        for q in (-1, 1):
            m.box((q * 4.3, s * 7.1, -.9), (.35, 1.6, 2.4), BR, '#c9b59a', rot('z', q * s * 24), skip='z')
    lo = Mesh()
    quad(lo, [(-3.55, -7, .02), (3.55, -7, .02), (3.55, 7, .02), (-3.55, 7, .02)], 'M_Asphalt', '#ffffff', normal=(0, 0, 1))
    lo.box((0, 0, -.4), (8, 14, .8), CO, '#b0a998', skip='Z')
    for s in (-1, 1):
        lo.box((s * 3.86, 0, .5), (.24, 13.8, 1.0), CO, '#c4bdac', skip='z')
        lo.box((0, s * 2.4, -1.7), (6.4, .6, 1.8), CO, '#989181', skip='zZ')
    return m, lo, [[-3.86, 0, .16, 6.9, 1.1], [3.86, 0, .16, 6.9, 1.1]]


def string_lights():
    """8 m festoon along X between two hooks at z = 4.6, sagging 0.5 m, with paper buntings."""
    m = Mesh()
    z = lambda x: 4.6 - .5 * (1 - (x / 4) ** 2)
    m.tube([(x, 0, z(x)) for x in np.linspace(-4, 4, 13)], .009, 3, RB, '#1c1c1c', False)
    cols = ['#ffd45a', '#ff5a48', '#62d46a', '#5aa8ff', '#ff9ad0']
    for k in range(25):
        x = -3.84 + .32 * k
        octa(m, (x, 0, z(x) - .075), .042, cols[k % 5], 'M_Emissive', 1.35)
        if k < 24:
            x2 = x + .16
            m.ngon([(x2 - .11, 0, z(x2) - .01), (x2 + .11, 0, z(x2) - .01), (x2, .02, z(x2) - .24)], FA, cols[(k + 2) % 5], (0, -1, 0))
    lo = Mesh()
    xs = np.linspace(-4, 4, 9)
    lo.grid([[(x, 0, z(x) + .015) for x in xs], [(x, 0, z(x) - .015) for x in xs]], RB, False, None, '#1c1c1c', out=(0, 9, 4))
    for k in range(8):
        x = -3.5 + k
        quad(lo, [(x + i * .06, 0, z(x) - .08 + j * .07) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'M_Emissive', cols[k % 5], normal=(0, -1, 0))
    return m, lo, []
