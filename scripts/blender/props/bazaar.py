"""Covered bazaar, Qingqi rank, road works, highway gantry. Same conventions as market.py.
The game culls back faces, so every cloth here is two sheets a few millimetres apart."""
import math
from pathlib import Path
import bpy
import numpy as np
from kit import *                                   # noqa: F403
from kit import A, Mesh, lin, rot

FONT = Path(__file__).resolve().parents[3] / 'game/assets/fonts/NotoSans.ttf'
EM, GL, TA, TI, LE = 'M_Emissive', 'M_Glass', 'M_TailLight', 'M_MetalCorrugated', 'M_Lettering'


def sheet(m, P, fcol, side, gap=.012, mat=FA, mask=None, under=.9, smooth=True):
    """Cloth seen from both sides. side: unit direction of the outer face. Both layers share their diagonals (sym), or they would cut through each other."""
    P, s = A(P, float), A(side, float)
    ctr, F = P.reshape(-1, 3).mean(0), A(fcol, float)
    m.grid(P, mat, False, None, fcol=F, out=ctr - s * 50, mask=mask, smooth=smooth, sym=True)
    m.grid(P - s * gap, mat, False, None, fcol=F * under, out=ctr + s * 50, mask=mask, smooth=smooth, sym=True)


# ---- covered bazaar lane: cloth between 4.3 and 5.2 m, above the shop signs and the chase camera ----
XS = np.linspace(-3.5, 3.5, 9)
YS = (-3.0, -2.0, -1.0, 0.0, 1.0, 2.0, 3.0)
BULBS = ((-.9, 0, 4.12), (1.05, -2.98, 4.06))
POST_TOP = 5.17


def lane_z(x):
    """Height of the cross ropes. The same on both ends of every module, so rows join in any order."""
    return 4.64 + .44 * (abs(x) / 3.5) ** 1.8


def bazaar_roof(pattern, pal, tin, tin_cols, seed):
    m, lo, rng = Mesh(), Mesh(), np.random.default_rng(seed)
    P = np.zeros((8, 9, 3))
    for r, y in enumerate(YS):
        for c, x in enumerate(XS):
            sag = .15 * math.sin(math.pi * (y % 3) / 3) * (1 - .55 * abs(x) / 3.5)         # hangs between the ropes at -3, 0 and 3
            inner = 0 < r < 6
            jx, jy = (rng.uniform(-.13, .13) if inner and 0 < c < 8 else 0), (rng.uniform(-.17, .17) if inner and r != 3 else 0)
            P[r, c] = (x + jx, y + jy, lane_z(x) - sag + (rng.uniform(-.03, .03) if inner and r != 3 else 0))
    P[7] = P[6] + A([0, .09, -.03])                                                        # tucked under the next module
    F = A([[lin(pal[k]) * rng.uniform(.86, 1.1) for k in row] for row in pattern + pattern[-1:]])
    r0, r1, c0, c1 = tin
    xa, xb = XS[c0] - (.22 if c0 else .04), XS[c1] + (.22 if c1 < 8 else .04)
    tin_z = lambda x: lane_z(xa) + (lane_z(xb) - lane_z(xa)) * (x - xa) / (xb - xa) + .035
    for r in range(r0, r1 + 1):                                                            # the cloth is nailed to the tin all round, no light gets in
        for c in range(c0, c1 + 1):
            P[r, c] = (XS[c], YS[r], tin_z(XS[c]) - .012)
    hole = [[not (r0 <= r < r1 and c0 <= c < c1) for c in range(8)] for r in range(7)]
    sheet(m, P, F, (0, 0, 1), mask=hole)
    n = r1 - r0                                                                            # rigid tin sheets close the opening, lapped like tiles
    for k in range(n):
        ya, yb = YS[r0 + k] - .20, YS[r0 + k + 1] + .20
        q = [(x, y, tin_z(x) + .022 * (k % 2)) for x, y in ((xa, ya), (xb, ya), (xb, yb), (xa, yb))]
        uv = [(ya, xa), (ya, xb), (yb, xb), (yb, xa)]
        quad(m, q, TI, tin_cols[k % len(tin_cols)], uv, (0, 0, 1))
        quad(m, [A(p) - A([0, 0, .01]) for p in q], TI, lin(tin_cols[k % len(tin_cols)]) * .8, uv, (0, 0, -1))
    for k, (x, w, h) in enumerate(((-2.3, .8, .24), (-1.1, .7, .20), (.3, .95, .22), (1.75, .8, .27))):  # loose hems at the middle rope
        c = lin(pal[pattern[2][(2 * k + 1) % 8]])
        xs = (x - w / 2, x, x + w / 2)
        sheet(m, [[(q, -.02, lane_z(q) - .03) for q in xs], [(q + .03, -.02 + .04 * (i % 2), lane_z(q) - .05 - h * (1 if i % 2 else .7)) for i, q in enumerate(xs)]], [[c * .95, c * .8]], (0, -1, 0), smooth=False)
    z = A(m.V)[:, 2]
    assert z.min() >= 4.3 and z.max() < 5.2, (z.min(), z.max())
    rope = '#cdb98c'
    for y in (-3.0, 0.0):
        m.tube([(x, y, lane_z(x) - .03) for x in XS[::2]], .016, 3, FA, rope, False)
    for s in (-1, 1):
        m.tube([(s * 3.4, -3, lane_z(3.4) - .03), (s * 3.4, 3, lane_z(3.4) - .03)], .016, 3, FA, rope, False)
        m.tube([(s * 3.4, -2.9, 0), (s * 3.4, -2.9, POST_TOP)], [.042, .034], 5, W, WOOD, True)
        m.tube([(s * 3.4, -2.9, POST_TOP - .02), (s * 3.4, 0, lane_z(3.4) + .03)], .010, 3, FA, rope, False)
    for x, y, z in BULBS:
        m.tube([(x, y, lane_z(x) - .03), (x, y, z + .10)], .007, 3, FA, '#1c1c1c', False)
        m.cyl((x, y, z + .05), (x, y, z + .12), .028, 5, FA, '#222222')
        octa(m, (x, y, z), .055, '#ffe6b0', EM, 1.25)
        octa(lo, (x, y, z), .06, '#ffe6b0', EM, 1.25)
    Q = P[[0, 1, 3, 5, 7]]                                                                 # far: same joins, fewer rows
    G = np.where(A(hole)[:, :, None], F, lin(tin_cols[0]))
    sheet(lo, Q[:, ::2], [[G[a, c + (c // 2 + a) % 2] for c in range(0, 8, 2)] for a in (0, 2, 3, 5)], (0, 0, 1), gap=.03)
    for s in (-1, 1):
        lo.box((s * 3.4, -2.9, POST_TOP / 2), (.08, .08, POST_TOP), W, WOOD, skip='zZ')
    return m, lo, []


def bazaar_roof_a():
    pal = {'r': '#b5282c', 'o': '#e07c26', 'w': '#e8dfc8', 'b': '#7f9fba', 'd': '#8e1f2a'}
    return bazaar_roof(['rrwwwoob', 'rrwwwoob', 'bbbwoorr', 'bbboodrr', 'wwboorrr', 'wwwbbroo'], pal, (2, 4, 6, 8), ('#b9b4aa', '#a8846a'), 21)


def bazaar_roof_b():
    pal = {'o': '#e58a2c', 'w': '#ece4d0', 'g': '#3f7d55', 'h': '#58946a', 'y': '#d9b24a', 'b': '#7f9fba'}
    return bazaar_roof(['owowowow', 'owowowow', 'owowowhh', 'gggggghh', 'gggghggy', 'ggghhgbb'], pal, (3, 5, 0, 2), ('#a9a59c', '#b5b0a4'), 34)


# ---- vegetable cart ----
def heap(m, c, R, col, rng, ring=7, r=.068):
    """Round heap: a dark mound with vegetables sitting in two rings and one on top."""
    c, b = A(c, float), lin(col)
    m.lathe([(R, 0), (R * .74, .10), (0, .17)], 8, PL, b * .5, c)
    for n, q, z in ((ring, .80, .055), (4, .40, .135), (1, 0, .19)):
        for k in range(n):
            a = math.tau * (k + rng.uniform(-.12, .12)) / n + n
            fruit(m, c + A([q * R * math.cos(a), q * R * math.sin(a), z]), r * rng.uniform(.92, 1.08), np.clip(b * rng.uniform(.8, 1.12), 0, 1) ** (1 / 2.2))


def veg_cart():
    m, rng, q = Mesh(), np.random.default_rng(12), Mesh()
    for x in (-.56, .56):
        for y in (-.42, .42):
            wheel(q, (y, x, .29), .29, .04, 8, n_spokes=4, rim='#7d8084', hubcaps=False)
    m.merge(q, rot('z', 90))
    for x in (-.56, .56):
        m.box((x, 0, .29), (.03, .86, .03), ME, IRON, skip='yY')
        for y in (-.36, .36):
            m.box((x, y, .46), (.04, .04, .34), ME, IRON, skip='zZ')
    m.box((0, 0, .66), (1.90, 1.16, .05), W, '#a9744a')
    for y in (-.565, .565):
        m.box((0, y, .73), (1.90, .025, .11), W, '#2f7a6a', skip='z')
    for x in (-.94, .94):
        m.box((x, 0, .73), (.025, 1.10, .11), W, '#2f7a6a', skip='z')
    m.tube([(.95, -.40, .70), (1.25, -.40, .86), (1.25, .40, .86), (.95, .40, .70)], .018, 4, ME, '#7a6a58', False)
    top = lambda x, y: 2.14 + .16 * (1 - max(abs(x) / 1.02, abs(y) / .72))
    for x in (-.90, .90):
        for y in (-.53, .53):
            m.cyl((x, y, .60), (x, y, top(x, y) - .012), .018, 4, W, WOOD, caps=False)
    xs, ys = (-1.02, -.51, 0, .51, 1.02), (-.72, 0, .72)
    cols = [lin('#e6dcc0'), lin('#c8452e')]
    sheet(m, [[(x, y, top(x, y)) for x in xs] for y in ys], [[cols[c % 2] for c in range(4)]] * 2, (0, 0, 1), gap=.01, smooth=False)
    for y in (-.72, .72):
        for c in range(4):
            sheet(m, [[(xs[c], y, 2.14), (xs[c + 1], y, 2.14)], [(xs[c], y * 1.01, 1.99), (xs[c + 1], y * 1.01, 2.02)]], [[cols[c % 2] * .85]], (0, math.copysign(1, y), 0), gap=.006, smooth=False)
    for x in (-1.02, 1.02):
        for c in range(2):
            sheet(m, [[(x, ys[c], 2.14), (x, ys[c + 1], 2.14)], [(x * 1.01, ys[c], 2.0), (x * 1.01, ys[c + 1], 2.0)]], [[cols[0 if x < 0 else 1] * .85]], (math.copysign(1, x), 0, 0), gap=.006, smooth=False)
    heap(m, (-.62, .20, .685), .27, '#b8925c', rng)                         # potatoes
    heap(m, (-.02, .22, .685), .24, '#8f4a66', rng, 6)                         # onions
    heap(m, (.60, .20, .685), .27, '#cc2f22', rng)                         # tomatoes
    m.lathe([(.20, .685), (.16, .75), (0, .80)], 7, PL, '#33601f', (-.60, -.36, 0))       # green chillies
    for k in range(28):
        a, d = rng.uniform(0, 6.28), .185 * rng.uniform(.05, 1) ** .6
        b, z = a + rng.uniform(-1, 1), float(np.interp(d, (0, .16, .20), (.812, .762, .70)))
        o = A([-.60 + d * math.cos(a), -.36 + d * math.sin(a), z])
        t = A([math.cos(b), math.sin(b), 0]) * .05
        m.tube([o - t, o + t], [.012, 0], 3, PL, lin('#5fa834') * rng.uniform(.7, 1.3), False)
    m.cyl((.10, -.36, .685), (.10, -.36, 1.17), .014, 4, ME, STEEL, caps=False)           # beam scale
    m.box((.10, -.36, .70), (.20, .14, .03), ME, IRON, skip='z')
    m.box((.10, -.36, 1.17), (.62, .02, .028), ME, STEEL)
    for s, z in ((-1, .86), (1, .90)):
        x = .10 + s * .29
        pan = [(x + .115 * math.cos(a), -.36 + .115 * math.sin(a), z) for a in np.arange(8) * math.pi / 4]
        m.ngon(pan, ME, '#c9ced0', (0, 0, 1))
        m.ngon([A(p) - A([0, 0, .012]) for p in pan], ME, '#7c8184', (0, 0, -1))
        for k in (0, 3, 5):
            m.tube([(x, -.36, 1.16), pan[k]], .004, 3, ME, IRON, False)
    for k in range(3):
        octa(m, (.39 + .05 * math.cos(k * 2.1), -.36 + .05 * math.sin(k * 2.1), .92), .042, '#cc2f22', half=True)
    lo = lod_boxes([((0, 0, .70), (1.9, 1.16, .14), W, '#8a6a4a'), ((-.62, .16, .81), (.46, .46, .14), PL, '#a8864f'), ((-.02, .2, .81), (.46, .36, .14), PL, '#8f4a66'), ((.6, .16, .81), (.46, .46, .14), PL, '#cc2f22'), ((-.6, -.36, .79), (.32, .3, .08), PL, '#3f7a26')])
    for x in (-.56, .56):
        lo.box((x, 0, .29), (.46, .88, .46), RB, '#3a3a3a', skip='zZ')
    lo.box((0, 0, 2.12), (2.04, 1.44, .22), FA, '#d89878', taper=.7)
    for x in (-.9, .9):
        for y in (-.53, .53):
            lo.box((x, y, 1.37), (.036, .036, 1.34), W, WOOD, skip='zZ')
    return m, lo, [[.05, 0, 1.05, .6, .95]]


# ---- Qingqi rank ----
def diamond(m, x, s, y, z, r, col, tall=1.0):
    quad(m, [(x, y - r, z), (x, y, z - r * tall), (x, y + r, z), (x, y, z + r * tall)], PL, col, normal=(s, 0, 0))


def flower(m, x, s, y, z, r, col='#c22a24', heart='#f3ead2'):
    """Six-petal flower and heart on a side panel; s is the side it faces."""
    for k in range(3):
        a = math.pi * k / 3
        u, v = A([0, math.cos(a), math.sin(a)]), A([0, -math.sin(a), math.cos(a)])
        quad(m, [A([x, y, z]) + p for p in (u * r, v * r * .3, -u * r, -v * r * .3)], PL, col, normal=(s, 0, 0))
    diamond(m, x + s * .004, s, y, z, r * .28, heart)


def qingqi(tank, turn, yel='#eab61c'):
    """Motorcycle front, open cabin with two benches face to face. Front towards -Y, about 2.8 m long."""
    m, Y = Mesh(), lin(yel)
    c, red, green = lin(tank), '#c22a24', '#23743c'
    fy = -1.10
    q = Mesh()
    wheel(q, (0, 0, 0), .28, .07, 10, rim='#9da2a6', n_spokes=3, spoke_w=.008, depth=.17, hubcaps=False)
    m.merge(q, rot('z', turn), (0, fy, .28))
    for s in (-1, 1):
        wheel(m, (s * .53, 1.13, .27), .27, .09, 9, rim='#c9a22a', n_spokes=3, spoke_w=.016, depth=.22, hubcaps=False)
    m.cyl((-.52, 1.13, .27), (.52, 1.13, .27), .03, 4, ME, IRON, caps=False)
    # motorcycle half
    P = [[(x * w, y, z) for x, z in ((-1, a), (-.75, b), (.75, b), (1, a))] for y, w, a, b in ((-.88, .09, .74, .87), (-.70, .145, .69, .92), (-.46, .11, .69, .85))]
    m.grid(P, PL, False, None, A([[c * .7, c * 1.25, c * 1.25, c * .7]] * 3), out=(0, -.65, .6))
    m.box((0, -.28, .80), (.25, .46, .10), RB, '#15130f', skip='z')
    m.box((0, -.52, .42), (.22, .36, .24), ME, '#6d7174')
    m.box((0, -.64, .60), (.18, .18, .14), ME, '#a4a8ab', skip='zZ')
    m.box((0, -.28, .62), (.16, .44, .26), PL, c * .9, skip='Z')
    m.tube([(0, -.86, .80), (0, -.72, .40), (0, .0, .40)], .025, 4, ME, '#26282a', False)
    R, o = rot('z', turn), A([0, -.88, 0])
    f = lambda x, y, z: tuple(o + R @ (A([x, y, z]) - o))
    w0 = A([0, fy, 0]) - A(f(0, fy, 0))                                                    # steering turns about the wheel here, so the fork follows it
    g = lambda x, y, z: tuple(A(f(x, y, z)) + w0 * ss(z, .95, .30))
    for s in (-1, 1):
        m.tube([g(s * .06, -.90, .90), g(s * .06, fy, .28)], .018, 3, ME, '#c0c4c7', False)
        m.tube([f(0, -.88, .94), f(s * .17, -.88, 1.01), f(s * .34, -.77, 1.0)], .013, 3, ME, '#c0c4c7', False)
        m.tube([f(s * .25, -.83, 1.005), f(s * .35, -.765, 1.0)], .020, 4, RB, '#151515')
        m.box((s * .18, -.45, .33), (.16, .06, .03), RB, '#1c1c1c')                       # foot pegs
    m.cyl(f(0, -.89, .90), f(0, -1.04, .90), .05, 7, PL, c, .09)
    m.ngon([f(.08 * math.cos(a), -1.043, .90 + .08 * math.sin(a)) for a in np.arange(7) * math.tau / 7], GL, '#ffffff', R @ A([0, -1, 0]))
    an = np.radians((25, 90, 150))
    guard = [[A([0, fy, .28]) + R @ A([x, .34 * math.cos(a), .34 * math.sin(a)]) for a in an] for x in (-.05, .05)]
    sheet(m, guard, [[c, c * .9]], (0, 0, 1), .006, PL)
    # cabin
    y0, y1, X = -.02, 1.36, .58
    m.box((0, (y0 + y1) / 2, .44), (2 * X, y1 - y0, .07), ME, '#55524c')
    for s in (-1, 1):
        x = s * (X + .012)
        for a, b in ((y0, .46), (.90, y1)):                                               # panels beside the benches, way in between them
            m.box((s * X, (a + b) / 2, .68), (.024, b - a, .42), PL, Y, skip='z')
            flower(m, x + s * .004, s, (a + b) / 2, .70, .115, red)
            for k in (a + .07, b - .07):
                for z in (.55, .83):
                    diamond(m, x + s * .004, s, k, z, .035, green)
        quad(m, [(x + s * .002, y0, .41), (x + s * .002, y1, .41), (x + s * .002, y1, .475), (x + s * .002, y0, .475)], PL, red, normal=(s, 0, 0))
        for y in (y0 + .02, y1 - .02):
            m.cyl((s * (X - .02), y, .47), (s * (X - .02), y, 1.69), .016, 4, ME, '#d8dadb', caps=False)
        m.tube([(s * .50, -.72, 1.70), (s * .56, y0 + .02, .86)], .014, 3, ME, '#d8dadb', False)
        m.box((s * .50, y1 + .02, .58), (.09, .03, .08), TA, '#ffffff', skip='y')
    for y, bk in ((.19, y0 + .05), (1.15, y1 - .05)):                                     # benches face to face
        m.box((0, y, .58), (1.10, .36, .22), PL, Y * .8, skip='zZ')
        m.box((0, y, .73), (1.12, .38, .08), RB, '#17140f')
        m.box((0, bk, .98), (1.10, .06, .30), RB, '#17140f')
    m.box((0, y1, .68), (2 * X, .024, .42), PL, Y, skip='z')                               # tail board
    for x, r, col in ((-.28, .06, green), (0, .11, red), (.28, .06, green)):
        quad(m, [(x - r, y1 + .016, .68), (x, y1 + .016, .68 - r), (x + r, y1 + .016, .68), (x, y1 + .016, .68 + r)], PL, col, normal=(0, 1, 0))
    # roof
    prof = [(x * .96, z) for x, z in ((-.62, 1.66), (-.60, 1.745), (0, 1.80), (.60, 1.745), (.62, 1.66))]
    sheet(m, [[(x, y, z) for x, z in prof] for y in (-.78, 1.42)], [[Y * .92, Y * 1.08, Y * 1.08, Y * .92]], (0, 0, 1), .02, PL, smooth=False)
    for y, d in ((-.78, -1), (1.42, 1)):
        m.ngon([(x, y + d * .004, z) for x, z in prof], PL, red, (0, d, 0))
        m.ngon([(x, y - d * .004, z) for x, z in prof], PL, lin(red) * .7, (0, -d, 0))
        for k in range(3):
            quad(m, [((k - 1) * .34 + i, y + d * .009, 1.71 + j) for i, j in ((-.045, 0), (0, -.035), (.045, 0), (0, .035))], PL, yel, normal=(0, d, 0))
    for s in (-1, 1):
        for k in range(7):
            diamond(m, s * .600, s, -.58 + .30 * k, 1.70, .05, (red, green)[k % 2], .6)
    return m


def qingqi_far(tank, yel='#eab61c'):
    q = Mesh()
    q.box((0, .32, 1.73), (1.19, 2.2, .12), PL, yel, taper=.96)
    q.box((0, .67, .66), (1.18, 1.38, .46), PL, '#d2a01c', skip='z')
    for y in (.02, 1.31):
        q.box((0, y, .98), (1.1, .05, .30), RB, '#1b1815', skip='zxX')
    for x in (-.56, .56):
        for y in (0, 1.34):
            q.tube([(x, y, .86), (x, y, 1.70)], .02, 3, ME, '#d8dadb', False)
    q.box((0, -.55, .62), (.22, .80, .52), PL, tank, skip='zY')
    q.box((0, -1.10, .30), (.07, .52, .52), RB, '#1e1e1e', skip='zZ')
    q.box((0, -.88, .98), (.66, .04, .05), ME, '#b0b4b7', skip='xXzY')
    q.box((0, 1.13, .22), (1.14, .46, .42), RB, '#1e1e1e', skip='zZ')
    return q


def qingqi_row():
    m, lo = Mesh(), Mesh()
    for x, y, yaw, tank, turn in ((-1.7, .03, 3, '#a81f22', 20), (0, -.05, -4, '#17191d', -14), (1.7, .04, 2, '#1f4f94', 26)):
        m.merge(qingqi(tank, turn), rot('z', yaw), (x, y, 0))
        lo.merge(qingqi_far(tank), rot('z', yaw), (x, y, 0))
    return m, lo, [[0, 0, 2.38, 1.45, 1.8]]


# ---- paving work ----
GREY, RED = '#a09c94', '#a8523c'


def block_stack(m, x, y, w, d, h, nx, ny, nz, rng, yaw=0):
    """Neat stack: one coloured face per paving block, no hidden faces."""
    R, cols = rot('z', yaw), (lin(GREY), lin(RED))
    tint = lambda k: cols[k] * rng.uniform(.78, 1.12)
    for ax, sg in ((0, -1), (0, 1), (1, -1), (1, 1)):
        n, a, b = (ny, d, w) if ax == 0 else (nx, w, d)
        at = lambda t, z: A([x, y, 0]) + R @ (A([sg * b / 2, t, z]) if ax == 0 else A([t, sg * b / 2, z]))
        P = [[at((i / n - .5) * a, h * k / nz) for i in range(n + 1)] for k in range(nz + 1)]
        m.grid(P, CO, False, None, fcol=[[tint(int(k >= nz / 2)) for i in range(n)] for k in range(nz)], out=(x, y, h / 2), smooth=False)
    P = [[A([x, y, 0]) + R @ A([(i / nx - .5) * w, (j / ny - .5) * d, h]) for i in range(nx + 1)] for j in range(ny + 1)]
    m.grid(P, CO, False, None, fcol=[[tint(1) for _ in range(nx)] for _ in range(ny)], out=(x, y, 0), smooth=False)


def paving_work():
    m, rng = Mesh(), np.random.default_rng(17)
    block_stack(m, -1.36, .42, .60, .66, .54, 3, 6, 7, rng, 2)
    block_stack(m, -.64, .44, .60, .60, .36, 3, 6, 5, rng, -4)
    for x, y, z, a, col in ((-.74, .40, .36, 12, GREY), (-.52, .52, .36, -20, RED), (-.30, -.10, .0, 35, RED), (-.14, -.26, 0, -15, GREY), (-.26, -.46, 0, 70, RED)):
        m.box((x, y, z + .03), (.20, .10, .06), CO, col, rot('z', a), skip='z')
    px, py, nx, ny = -1.66, -.76, 6, 7                                                     # laid patch in alternating courses
    for j in range(ny):
        for i in range(nx - (j % 2)):
            x, y = px + .10 + .20 * i + .10 * (j % 2), py + .05 + .10 * j
            quad(m, [(x + a * .096, y + b * .046, .045) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], CO, lin((GREY, RED)[(i + j // 2) % 3 == 0]) * rng.uniform(.85, 1.12), normal=(0, 0, 1))
    m.box((px + .60, py + .35, .02), (1.20, .70, .04), CO, '#8f8468', skip='z')
    ring = [[(.40 + r * (1 + rng.uniform(-.08, .08)) * math.cos(a), .18 + .93 * r * (1 + rng.uniform(-.06, .06)) * math.sin(a), z) for a in np.arange(11) * math.tau / 11] for r, z in ((.56, 0), (.43, .13), (.23, .33), (.07, .43))]
    m.grid(ring, CO, True, None, '#cfae78')
    m.ngon(ring[-1], CO, '#d6b680', (0, 0, 1), smooth=True)
    d = unit((.26, -.16, .95))                                                             # shovel, blade in the sand
    o, side = A([.42, .12, .36]), unit(np.cross(d, (0, 1, 0)))
    m.tube([o + d * .10, o + d * 1.02], .016, 5, W, PALE, False)
    m.tube([o + d * 1.02 - side * .06, o + d * 1.02 + side * .06], .017, 5, W, PALE)
    face = np.cross(side, d)
    blade = lambda e: [o + d * a + side * b + face * e for a, b in ((-.12, -.09), (-.12, .09), (.14, .10), (.20, .03), (.20, -.03), (.14, -.10))]
    m.ngon(blade(.006), ME, '#8d9296', face)
    m.ngon(blade(-.006), ME, '#7a7f83', -face)
    b, q = Mesh(), '#2c6e8a'                                                               # wheelbarrow, wheel towards -Y
    wheel(b, (0, -.58, .17), .17, .07, 9, rim='#c9a22a', n_spokes=3, spoke_w=.012, hubcaps=False)
    low = [(x, y, .27) for x, y in ((-.17, -.28), (.17, -.28), (.17, .20), (-.17, .20))]
    top = [(x, y, .55) for x, y in ((-.29, -.52), (.29, -.52), (.27, .34), (-.27, .34))]
    fl = b.grid([low, top], ME, True, None, q, smooth=False)
    b.grid([[(x * .95, y * .95, z + .012) for x, y, z in low], [(x * .95, y * .95, z) for x, y, z in top]], ME, True, None, lin(q) * .7, flip=not fl, smooth=False)
    quad(b, low, ME, lin(q) * .6, normal=(0, 0, -1))
    heapz = [[(x * k, -.07 + (y + .07) * k, z) for x, y in ((-.232, -.40), (.232, -.40), (.222, .27), (-.222, .27))] for k, z in ((1.0, .43), (.62, .53), (.18, .58))]
    b.grid(heapz, CO, True, None, '#cfae78')
    b.ngon(heapz[-1], CO, '#d6b680', (0, 0, 1))
    for s in (-1, 1):
        b.tube([(s * .05, -.58, .17), (s * .19, -.26, .25), (s * .22, .30, .30), (s * .25, .76, .56)], .017, 4, ME, IRON, False)
        b.tube([(s * .243, .64, .492), (s * .253, .80, .582)], .023, 4, RB, '#1a1a1a')
        b.tube([(s * .20, .12, .27), (s * .22, .22, .0)], .015, 4, ME, IRON, False)
    m.merge(b, rot('z', -7), (1.33, -.03, 0))
    lo = lod_boxes([((-1.36, .42, .27), (.6, .66, .54), CO, '#a4665a'), ((-.64, .44, .18), (.6, .6, .36), CO, '#a4776a'), ((px + .6, py + .35, .022), (1.2, .7, .044), CO, '#9c8a80')])
    lo.lathe([(.56, 0), (.24, .33), (0, .43)], 6, CO, '#cfae78', (.40, .18, 0))
    lo.box((1.33, -.12, .42), (.50, .80, .26), ME, q)
    lo.box((1.27, -.61, .17), (.07, .32, .32), RB, '#1e1e1e', skip='z')
    for s in (-1, 1):
        lo.box((1.38 + s * .23, .50, .42), (.035, .55, .035), ME, IRON, rot('x', 28), skip='yY')
    lo.tube([o, o + d * 1.02], .018, 3, W, PALE, False)
    return m, lo, [[-1.0, .43, .68, .35, .55], [.40, .18, .50, .46, .42], [1.33, .0, .32, .76, .58]]


# ---- highway gantry ----
def lettering(m, s, x, y, z, cap, col='#f4f7f8'):
    """Flat modelled letters facing -Y, centred on x; z is the baseline, cap the capital height."""
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.size, cu.resolution_u, cu.offset, cu.font = s, cap / .714, 1, .012, bpy.data.fonts.load(str(FONT), check_existing=True)
    ob = bpy.data.objects.new('t', cu)
    bpy.context.scene.collection.objects.link(ob)
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    V, F = [tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    mid = (min(v[0] for v in V) + max(v[0] for v in V)) / 2
    for f in F:
        m.ngon([(x - mid + V[i][0], y, z + V[i][1]) for i in f], LE, col, (0, -1, 0))


def gantry():
    m, lo, X = Mesh(), Mesh(), 7.55
    grey, blue, white = '#9ba1a5', '#1b4f9c', '#f4f7f8'
    for s in (-1, 1):
        m.box((s * X, 0, .20), (.64, .64, .40), CO, '#bdb5a4', skip='z')
        m.box((s * X, 0, .42), (.42, .42, .04), ME, '#7a7f83', skip='z')
        m.tube([(s * X, 0, .42), (s * X, 0, 7.92)], [.15, .12], 8, ME, grey)
        for z in (6.25, 7.70):
            m.box((s * X, .16, z), (.16, .36, .12), ME, '#7a7f83')                          # saddle that carries the rear chord
    zs, ys, n = (6.25, 7.70), (-.02, .30), 10
    for z in zs:
        for y in ys:
            m.tube([(-X, y, z), (X, y, z)], .05, 5, ME, grey, False)
    for k in range(n):                                                                     # lattice of the two truss faces
        a, b = -X + 2 * X * k / n, -X + 2 * X * (k + 1) / n
        for y in ys:
            m.tube([(a, y, zs[k % 2]), (b, y, zs[1 - k % 2])], .025, 3, ME, grey, False)
        for z in zs if k < n - 1 else ():
            m.tube([(b, ys[0], z), (b, ys[1], z)], .02, 3, ME, grey, False)
    for cx, sg, words in ((-3.55, -1, ('HYDERABAD', 'KARACHI')), (3.55, 1, ('NAWABSHAH', 'MORO'))):
        w, z0, z1, y = 6.2, 5.90, 7.98, -.22
        m.box((cx, y + .03, (z0 + z1) / 2), (w, .06, z1 - z0), PL, white, skip='Y')
        quad(m, [(cx - w / 2, y + .06, z0), (cx + w / 2, y + .06, z0), (cx + w / 2, y + .06, z1), (cx - w / 2, y + .06, z1)], ME, '#8b9094', normal=(0, 1, 0))
        quad(m, [(cx + i * (w / 2 - .06), y - .008, z) for i, z in ((-1, z0 + .06), (1, z0 + .06), (1, z1 - .06), (-1, z1 - .06))], PL, blue, normal=(0, -1, 0))
        ax, tx = cx + sg * 2.45, cx - sg * .55                                             # arrow on the outer side
        for P in ([(-.42, -.10), (.08, -.10), (.08, .10), (-.42, .10)], [(.06, -.34), (.46, 0), (.06, .34)]):
            m.ngon([(ax + sg * px, y - .018, 6.94 + pz) for px, pz in P], LE, white, (0, -1, 0))
        for t, z in zip(words, (7.12, 6.26)):
            lettering(m, t, tx, y - .018, z, .54, white)
        for x in (cx - 2.2, cx + 2.2):                                                     # brackets to the truss
            for z in zs:
                m.box((x, -.11, z), (.10, .12, .10), ME, '#6f757a', skip='yY')
        lo.box((cx, y + .03, (z0 + z1) / 2), (w, .06, z1 - z0), PL, blue)
        for z, k in ((7.38, 4.2), (6.52, 2.9 if sg < 0 else 2.1)):
            quad(lo, [(tx + i * k / 2, y - .03, z + j * .17) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], PL, '#9db4d2', normal=(0, -1, 0))
    for k in range(6):                                                                     # little flags on the top chord, over the cross struts
        x, green = -X + 2 * X * (k + 2.5) / n, k % 2 == 0
        m.tube([(x, .30, 7.70), (x, .30, 8.72)], .014, 3, ME, '#d8dadb', False)
        P = [[(x + t * .62, .30 + .05 * math.sin(t * 5 + k) - .05 * math.sin(k), z - .06 * t) for t in (0, .25, .62, 1)] for z in (8.28, 8.70)]
        c = [lin('#f0efe8'), lin('#1d6b3a'), lin('#1d6b3a')] if green else [lin('#c8342a'), lin('#f0efe8'), lin('#c8342a')]
        sheet(m, P, [c], (0, -1, 0), .006)
        for yy, d in ((.30, -1), (.31, 1)):
            quad(lo, [(x + i, yy, z) for i, z in ((0, 8.28), (.62, 8.24), (.62, 8.64), (0, 8.70))], FA, '#3f7d55' if green else '#cf6a60', normal=(0, d, 0))
    for s in (-1, 1):
        lo.box((s * X, 0, 3.96), (.27, .27, 7.92), ME, grey, skip='z')
        lo.box((s * X, 0, .20), (.64, .64, .40), CO, '#bdb5a4', skip='z')
    for z in zs:
        lo.box((0, .14, z), (2 * X, .30, .09), ME, grey, skip='xX')
    return m, lo, [[-X, 0, .32, .32, 7.9], [X, 0, .32, .32, 7.9]]


# ---- shoe rack ----
def shoe(m, at, R, col, sole, sandal):
    """About 0.26 m long; local frame: toe -Y, sole down. About 20 triangles."""
    c, put = lin(col), lambda P: [A(at) + R @ A(p) for p in P]
    outline = [(-.028, .125), (.028, .125), (.042, -.05), (.026, -.13), (-.026, -.13), (-.042, -.05)]
    if sandal:                                                                            # sole and crossed straps
        low, hi = put([(x, y, 0) for x, y in outline]), put([(x, y, .022) for x, y in outline])
        m.grid([low, hi], RB, True, None, sole, smooth=False)
        m.ngon(hi, RB, lin(sole) * 1.7, R @ A([0, 0, 1]))
        for s in (-1, 1):
            quad(m, put([(s * .044, -.035, .012), (s * .044, .005, .012), (-s * .008, -.045, .058), (-s * .008, -.085, .052)]), PL, c * (1 if s < 0 else 1.2), normal=R @ A([s, 0, 1]))
        return
    low, hi = put([(x, y, 0) for x, y in outline]), put([(-.024, .115, .085), (.024, .115, .085), (.030, -.03, .070), (.018, -.105, .036), (-.018, -.105, .036), (-.030, -.03, .070)])
    m.grid([low, hi], PL, True, None, A([[lin(sole)] * 6, [c] * 6]), smooth=False)
    m.ngon([hi[k] for k in (2, 3, 4, 5)], PL, c * 1.15, R @ A([0, -.4, 1]))
    m.ngon([hi[k] for k in (0, 1, 2, 5)], RB, '#221c18', R @ A([0, 0, 1]))


def bag(m, x, y, z, w, h, col, trim):
    m.box((x, y, z - h / 2), (w, .11, h), PL, col, taper=.80)
    m.box((x, y - .052, z - h * .30), (w * .80, .016, h * .36), PL, trim, skip='Y')
    m.tube([(x - w * .30, y, z - .01), (x - w * .14, y, 2.11), (x + w * .14, y, 2.11), (x + w * .30, y, z - .01)], .010, 3, RB, lin(trim) * .8, False)


def shoe_wall():
    m, rng = Mesh(), np.random.default_rng(29)
    m.box((0, .235, 1.12), (2.92, .03, 2.12), W, '#8d6f50', skip='zxXZ')
    for x in (-1.475, 1.475):
        m.box((x, .12, 1.10), (.05, .26, 2.20), W, '#6d4a30', skip='z')
        m.box((x, -.13, .24), (.05, .24, .48), W, '#6d4a30', skip='zY')
    m.box((0, .10, 2.175), (2.90, .22, .05), W, '#6d4a30', skip='xXY')
    m.box((0, -.235, .13), (2.90, .03, .26), W, '#a33a2c', skip='zxX')
    for y0, z0, y1, z1, c in ((-.25, .26, .02, .42, '#b98f62'), (.02, .42, .22, .62, '#a98058')):   # sloping shelf
        quad(m, [(-1.45, y0, z0), (1.45, y0, z0), (1.45, y1, z1), (-1.45, y1, z1)], W, c, normal=(0, -1, 1))
    for z in (.92, 1.28, 1.64):                                                            # wires carrying the hanging pairs
        m.tube([(-1.45, .16, z), (1.45, .16, z)], .008, 3, ME, STEEL, False)
    m.tube([(-1.45, .04, 2.11), (1.45, .04, 2.11)], .012, 4, ME, STEEL, False)
    pal = ['#c22f2a', '#e2a72e', '#2a5fa8', '#7a4526', '#d9558c', '#1f1c1a', '#2f8a78', '#e9e2d2', '#a8642c', '#6a3a86']
    for r, z in enumerate((.90, 1.26, 1.62)):
        for k in range(8):
            col = pal[(k * 3 + r * 4 + k // 4) % 10]
            R = rot('y', rng.uniform(-6, 6)) @ rot('x', 76)
            for s in (-1, 1):
                shoe(m, (-1.26 + .36 * k + s * .062, .145, z - .10 + .012 * s), R, col, '#3a2c22' if r % 2 else '#b98f62', r != 1)
    for k in range(7):
        col = pal[(k * 7 + 2) % 10]
        for s in (-1, 1):
            shoe(m, (-1.26 + .42 * k + s * .062, -.115, .345), rot('z', rng.uniform(-6, 6)) @ rot('x', 30.5), col, '#e9e2d2' if k % 2 else '#2a2420', k % 3 == 1)
    bp = [('#d8342e', '#f0c23a'), ('#e58a2c', '#7a2c4c'), ('#2f9a86', '#f0e6cc'), ('#d9558c', '#ffffff'), ('#e9c22e', '#c22f2a'), ('#3568b8', '#f0c23a'), ('#8a3f9a', '#f0c8d8')]
    for k, (a, b) in enumerate(bp):
        bag(m, -1.23 + .41 * k, .04, 1.98, .29 - .04 * (k % 2), .22 + .04 * (k % 3 == 0), a, b)
    lo = lod_boxes([((0, .235, 1.10), (3.0, .03, 2.20), W, '#8d6f50'), ((0, .12, 2.18), (3.0, .26, .05), W, '#6d4a30')])
    for r, z in enumerate((.80, 1.16, 1.52)):
        for k in range(6):
            cx = -1.21 + .484 * k
            quad(lo, [(cx + i * .19, .13, z + j * .11) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], PL, np.clip((lin(pal[(k * 3 + r * 4) % 10]) + lin('#8d6f50')) / 2, 0, 1), normal=(0, -1, 0))
    for k, (a, _) in enumerate(bp):
        lo.box((-1.23 + .41 * k, .04, 1.87), (.25, .10, .24), PL, a, skip='zY')
    lo.box((0, -.02, .22), (3.0, .44, .44), W, '#a07050', skip='zY')
    return m, lo, [[0, 0, 1.5, .25, 2.2]]
