"""Hands with separate fingers, feet with chappals, closed shoes."""
import math
import numpy as np
from meshkit import A, lin, rot, unit
from rig import ANK, FORE_DIR, HAND_L, WRI, mirror, w_leg


def build_hand(m, sp, side):
    s = 1 if side == 'L' else -1
    size = sp.get('hand', 1.0)
    d = FORE_DIR
    t = unit(A([0, -1, 0]) - (A([0, -1, 0]) @ d) * d)      # thumb side (forward)
    n = np.cross(t, d)                                      # back of hand
    n = n if n[0] > 0 else -n                               # outward for the left hand
    skin = lin(sp['skin'])
    W = {'Hand_' + side: 1}

    def P(u, v, w):
        q = WRI + size * (u * d + v * t + w * n)
        return q if s > 0 else mirror(q)
    rings, cols = [], []
    ang, u0, w0 = 0.0, .086, 0.0
    prof = [(-.030, .026, .020, 0, 0), (.030, .034, .0175, .002, 0), (.086, .0410, .0130, .001, 0)]
    for L, da, hv, hw in ((.036, 18, .0385, .0095), (.026, 30, .0345, .0085), (.017, 24, .0240, .0050)):   # finger block, relaxed curl
        ang += da * sp.get('curl', 1.0)
        u0 += L * math.cos(math.radians(ang))
        w0 -= L * math.sin(math.radians(ang))
        prof.append((u0, hv, hw, .001, w0))
    n8 = [(1, 0), (.62, .95), (-.62, .95), (-1, 0), (-.62, -.95), (.62, -.95)]
    for i, (u, hv, hw, cv, w) in enumerate(prof):
        rings.append([P(u, cv + hv * a, w + hw * b) for a, b in n8])
        cols.append([skin * q * (.9 if i == 3 else 1) for q in (.92, 1, 1, .92, 1.2, 1.2)])
    m.grid(A(rings), 'M_Skin', True, None, A(cols), w=[[W] * 6] * len(rings))
    m.ngon(rings[-1], 'M_Skin', skin * .8, d if s > 0 else mirror(d), True, None, W)
    pts = [P(.012, .020, -.004), P(.052, .050, -.016), P(.086, .057, -.030)]
    m.tube(pts, [.0140, .0118, .0062], 5, 'M_Skin', skin, True, True, [W] * 3, up=tuple(n))


def foot_rings(grow, zadd):
    """Heel to toe: (y offset from ankle, half width, x shift, top z, bottom z)."""
    base = [(.056, .021, .0, .056, .016), (.010, .034, .0, .088, .014), (-.050, .038, .003, .076, .014),
            (-.130, .048, .007, .041, .014), (-.172, .043, .003, .031, .014), (-.196, .024, -.003, .024, .015)]
    return [(y, w + grow, dx, z1 + zadd, z0) for y, w, dx, z1, z0 in base]


def build_foot(m, sp, side):
    s = 1 if side == 'L' else -1
    shoes = sp.get('shoes')
    skin = lin(sp['skin']) * .92
    W = {'Foot_' + side: 1}
    c = ANK
    rr = foot_rings(.004 if shoes else 0, .006 if shoes else 0)
    rings, cols = [], []
    base = lin(shoes) if shoes else skin
    for i, (y, w, dx, z1, z0) in enumerate(rr):
        ring, cc = [], []
        for k in range(8):
            a = 2 * math.pi * k / 8
            v, h = math.cos(a), math.sin(a)
            z = (z0 + z1) / 2 + (z1 - z0) / 2 * math.copysign(abs(h) ** (.75 if h < 0 else 1.0), h)
            ring.append((s * (c[0] + dx + w * math.copysign(abs(v) ** .85, v)), c[1] + y, z))
            toe = .55 if (not shoes and i >= 4 and k in (1, 3)) else 1
            cc.append(base * toe * (.72 if h < -.3 else 1))
        rings.append(ring)
        cols.append(cc)
    mat = 'M_ClothTrim' if shoes else 'M_Skin'
    m.grid(A(rings), mat, True, None, A(cols), w=[[W] * 8] * len(rings))
    for r, d in ((0, 1), (-1, -1)):
        m.ngon(rings[r], mat, base * .9, (0, d, 0), True, None, W)
    z = [.17, .055]
    m.tube([(s * c[0], c[1] + o, q) for q, o in zip(z, (0, -.002))], [.040 if not shoes else .048, .038 if not shoes else .046], 7, mat, base, False, True,
           [w_leg((c[0], c[1], q), side) for q in z], up=(0, 1, 0))
    build_sole(m, sp, side, s, c, rr, W, bool(shoes))
    if not shoes:
        build_straps(m, sp, s, c, W)


def build_sole(m, sp, side, s, c, rr, W, shoes):
    out = [(c[0] + dx + w + .005, c[1] + y) for y, w, dx, _, _ in rr[1:-1]]
    inn = [(c[0] + dx - w - .005, c[1] + y) for y, w, dx, _, _ in rr[1:-1]][::-1]
    lp = [(c[0], c[1] + .069)] + out + [(c[0] + .004, c[1] - .208)] + inn
    col = lin('#0e0d0d' if shoes else sp.get('sole', '#3a2a1c'))
    lo, hi = [(s * x, y, .0) for x, y in lp], [(s * x, y, .018) for x, y in lp]
    m.grid(A([lo, hi]), 'M_ClothTrim', True, None, col, w=[[W] * len(lp)] * 2, smooth=False)
    if not shoes:
        m.ngon(hi, 'M_ClothTrim', col * 1.7, (0, 0, 1), False, None, W)
    m.ngon(lo, 'M_ClothTrim', col * .6, (0, 0, -1), False, None, W)


def build_straps(m, sp, s, c, W):
    """Peshawari style: crossed vamp bands and a heel strap."""
    col = lin(sp.get('strap', '#4a2c18'))

    def over(y0, y1, w0, w1, top0, top1, lift=.005):
        rows = []
        for j, dy in ((0, -1), (1, 1)):
            row = []
            for t in np.linspace(0, 1, 5):
                a = math.pi * (1 - t)
                y = y0 + (y1 - y0) * t + dy * (w0 + (w1 - w0) * t)
                y_ = y
                R = foot_rings(.004, .0)
                w = np.interp(-y_, [-r[0] for r in R], [r[1] for r in R])
                dx = np.interp(-y_, [-r[0] for r in R], [r[2] for r in R])
                top = np.interp(-y_, [-r[0] for r in R], [r[3] for r in R])
                z = .016 + (top - .012 + lift) * math.sin(a) ** .8 if 0 < t < 1 else .012
                row.append((s * (c[0] + dx + w * math.cos(a) * 1.02), c[1] + y, z))
            rows.append(row)
        m.grid(A(rows), 'M_ClothTrim', False, None, col, w=[[W] * 5] * 2, out=(s * c[0], c[1] + (y0 + y1) / 2, .02))
    over(-.088, -.088, .030, .030, 0, 0)
    rows = [[(s * (c[0] + .042 * math.sin(a)), c[1] + .012 + .050 * math.cos(a), z + .012 * math.cos(a)) for a in np.linspace(-1.9, 1.9, 5)] for z in (.040, .055)]
    m.grid(A(rows), 'M_ClothTrim', False, None, col, w=[[W] * 5] * 2, out=(s * c[0], c[1], .04))
