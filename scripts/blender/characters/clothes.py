"""Kameez, shirt, sleeves, shalwar, waistcoat, collar, shawl and dupatta. Reference height 1.75 m."""
import math
import numpy as np
from meshkit import A, catmull, lin, snap_edge, ss, unit
from rig import ANK, ARM_DIR, ELB, FORE_DIR, HAND_L, HIP, KNE, LO_L, SHO, UP_L, WRI, mirror, w_arm, w_leg, w_trunk

NC = 36
EXP = 2.35
# z: half width, front depth, back depth, centre y
MAN = {1.475: (.060, .054, .058, .026), 1.455: (.078, .064, .072, .026), 1.430: (.128, .082, .092, .024), 1.395: (.176, .098, .104, .022),
       1.335: (.192, .116, .112, .018), 1.255: (.190, .126, .110, .014), 1.15: (.178, .124, .104, .012), 1.04: (.172, .122, .106, .010),
       .94: (.180, .126, .122, .008), .84: (.196, .134, .136, .008), .74: (.208, .138, .142, .008), .64: (.220, .144, .148, .008),
       .56: (.230, .150, .154, .008), .49: (.238, .154, .160, .008)}
WOMAN = {1.475: (.054, .050, .054, .026), 1.455: (.070, .060, .066, .026), 1.430: (.114, .076, .084, .024), 1.395: (.156, .096, .096, .022),
         1.335: (.172, .126, .104, .016), 1.255: (.172, .146, .102, .012), 1.15: (.158, .128, .096, .012), 1.04: (.158, .120, .102, .010),
         .94: (.180, .124, .126, .008), .84: (.202, .132, .142, .008), .74: (.214, .138, .148, .008), .64: (.226, .144, .154, .008),
         .56: (.237, .150, .160, .008), .47: (.248, .156, .167, .008)}
SHIRT = {1.475: (.060, .054, .058, .026), 1.455: (.078, .064, .072, .026), 1.430: (.128, .082, .092, .024), 1.395: (.176, .098, .104, .022),
         1.335: (.190, .114, .112, .018), 1.255: (.186, .122, .108, .014), 1.15: (.172, .118, .100, .012), 1.04: (.166, .116, .102, .010),
         .975: (.168, .116, .106, .008), .935: (.164, .112, .104, .008)}
TROUSER_TOP = {.96: (.164, .112, .106, .008), .90: (.176, .118, .122, .008), .84: (.182, .118, .126, .008), .80: (.184, .116, .124, .008)}
ROWS_LONG = [1.475, 1.453, 1.430, 1.413, 1.395, 1.365, 1.335, 1.295, 1.255, 1.20, 1.15, 1.095, 1.04, .94, .82, .70, .59]
ROWS_SHIRT = [1.475, 1.453, 1.430, 1.413, 1.395, 1.365, 1.335, 1.295, 1.255, 1.15, 1.04, .935]
LEFT = NC // 4
RIGHT = 3 * NC // 4
HW = 3                                    # armhole half width in columns


def section(tab, z, n=NC, grow=0.0, belly=0.0):
    zs = sorted(tab)
    w, f, b, yc = catmull(zs, [tab[k] for k in zs], z)
    f += belly * math.exp(-((z - 1.06) / .11) ** 2)
    w += .5 * belly * math.exp(-((z - 1.04) / .12) ** 2)
    out = []
    for c in range(n):
        a = 2 * math.pi * c / n
        s, k = math.sin(a), math.cos(a)
        x = (w + grow) * math.copysign(abs(s) ** (2 / EXP), s)
        d = (f if k > 0 else b) + grow
        y = yc - math.copysign(abs(k) ** (2 / EXP), k) * d
        out.append((x, y, z))
    return A(out)


def drape(P, sp, amp=.013, z0=1.02, z1=.50):
    """Vertical cloth folds growing towards the hem. Returns points and a shading factor per vertex."""
    rng = np.random.default_rng(sp['seed'] + 7)
    ph, ph2 = rng.random(2) * 6.28
    k = 5 + int(rng.integers(0, 2))
    Q, sh = P.copy(), np.ones(P.shape[:2])
    for r in range(P.shape[0]):
        for c in range(P.shape[1]):
            x, y, z = P[r, c]
            a = 2 * math.pi * c / P.shape[1]
            wave = .7 * math.sin(k * a + ph + .5 * math.sin(6 * z)) + .3 * math.sin((k + 2) * a + ph2)
            g = float(ss(z, z0, z1)) * amp
            n = unit((x, y * 1.6, 0))
            Q[r, c] = P[r, c] + n * wave * g + A([0, 0, .010 * wave * float(ss(z, .65, .48))])
            body = .035 * math.sin(3 * a + 9 * z + ph) * (1 if z < 1.40 else .3)
            sh[r, c] = 1 + .42 * wave * float(ss(z, z0 + .05, z1)) + body
            if 1.0 < z < 1.40 and abs(x) > .11:
                sh[r, c] -= .16 * float(ss(abs(x), .11, .185))      # shade under the arm
    return Q, sh


def trunk_grid(sp):
    tab = {'man': MAN, 'woman': WOMAN, 'shirt': SHIRT}[sp['cut']]
    zs = ROWS_SHIRT if sp['cut'] == 'shirt' else ROWS_LONG + [min(tab)]
    P = A([section(tab, z, belly=sp.get('belly', 0)) for z in zs])
    for r, z in enumerate(zs):                                       # collar line drops in front
        P[r, :, 2] -= .020 * float(ss(z, 1.39, 1.46)) * (P[r, :, 1] < .02)
    if sp['cut'] == 'shirt':
        sh = 1 + .05 * np.sin(np.arange(NC) * 1.7 + 3 * P[:, :, 2] * 9)
        sh = np.where((np.abs(P[:, :, 0]) > .12) & (P[:, :, 2] < 1.38), sh - .14, sh)
        return zs, P, sh
    P2, sh = drape(P, sp, sp.get('fold', .019), 1.02, zs[-1])
    return zs, P2, sh


def tint(sh, base):
    return np.clip(sh, .3, 1.25)[..., None] * lin(base)


def hole_face(zs, r, c):
    r0, r1 = armhole(zs)
    return r0 <= r < r1 and any(s - HW <= c < s + HW for s in (LEFT, RIGHT))


def armhole(zs):
    rows = [i for i, z in enumerate(zs) if 1.25 <= z <= 1.431]
    return rows[0], rows[-1]


def build_trunk(m, sp, hide=None):
    """hide(p): signed distance inside a garment layer that covers the trunk; covered faces are dropped."""
    zs, P, sh = trunk_grid(sp)
    C = tint(sh, sp.get('cloth_col', '#ffffff'))
    mat = sp.get('cloth_mat', 'M_Cloth')
    r0, r1 = armhole(zs)
    slit_z = sp.get('slit', .80) if sp['cut'] != 'shirt' else -1
    W = [[w_trunk(P[r, c]) for c in range(NC)] for r in range(len(zs))]

    def in_hole(r, c):
        return r0 <= r < r1 and any(s - HW <= c < s + HW for s in (LEFT, RIGHT))
    G = A([[hide(P[r, c]) if hide else -1 for c in range(NC)] for r in range(len(zs))])

    def covered(r, c):
        return min(G[r, c], G[r + 1, c], G[r, (c + 1) % NC], G[r + 1, (c + 1) % NC]) > .008
    slit = [r for r, z in enumerate(zs) if z < slit_z]
    tr = sp.get('hem_col')

    def panel(rows, cols, gap):
        Q = P[np.ix_(rows, [c % NC for c in cols])].copy()
        if gap:
            for i, r in enumerate(rows):
                k = float(ss(zs[r], slit_z + .02, zs[-1]))
                mid = -1 if Q[i].mean(0)[1] < 0 else 1
                for j in (0, -1):
                    Q[i, j] += A([0, mid * .030 * k, 0]) + A([math.copysign(.006 * k, Q[i, j][0]), 0, 0])
        cc = C[np.ix_(rows, [c % NC for c in cols])]
        ww = [[W[r][c % NC] for c in cols] for r in rows]
        mask = [[not in_hole(r, c % NC) and not covered(r, c % NC) for c in cols[:-1]] for r in rows[:-1]]
        fold_in = rows[-1] == len(zs) - 1
        out = Q.mean((0, 1)) * A([1, 0, 1]) + A([0, .01, 0])
        n = len(rows) - 1
        if tr and fold_in:                                           # contrasting border 7 cm deep
            edge = Q[-1] + (Q[-2] - Q[-1]) * .55
            Q = np.concatenate([Q[:-1], edge[None], Q[-1:]])
            cc = np.concatenate([cc, cc[-1:]])
            ww.append(ww[-1])
            mask.append([True] * (len(cols) - 1))
            n += 1
        parts = [(0, n - 1, mat, None), (n - 1, n, 'M_ClothTrim', tr)] if tr and fold_in else [(0, n, mat, None)]
        for a, b, mt, tc in parts:
            q = Q[a:b + 1]
            c3 = cc[a:b + 1] if tc is None else tint(sh[np.ix_(rows, [c % NC for c in cols])][-1:].repeat(b - a + 1, 0), tc)
            m.grid(q, mt, False, uv_xy(q), c3, w=ww[a:b + 1], mask=mask[a:b], out=out, sym=True)
    if slit:
        s0 = slit[0] - 1
        panel(list(range(0, s0 + 1)), list(range(0, NC + 1)), False)
        rows = list(range(s0, len(zs)))
        panel(rows, list(range(RIGHT, RIGHT + NC // 2 + 1)), True)
        panel(rows, list(range(LEFT, LEFT + NC // 2 + 1)), True)
    else:
        panel(list(range(len(zs))), list(range(0, NC + 1)), False)
    for side in 'LR':
        build_sleeve(m, sp, P, W, sh, r0, r1, side)
    return zs, P, sh


def uv_xy(Q):
    """Metric UV for wrapped cloth: arc length across, height down."""
    d = np.linalg.norm(np.diff(Q, axis=1), axis=2).mean(0)
    u = np.concatenate([[0], np.cumsum(d)])
    u -= u[-1] / 2
    return np.dstack([np.repeat(u[None], Q.shape[0], 0), Q[:, :, 2]])


def build_sleeve(m, sp, P, W, sh, r0, r1, side):
    c0 = LEFT if side == 'L' else RIGHT
    a, b = c0 - HW, c0 + HW
    loop = [(r0, c) for c in range(a, b)] + [(r, b) for r in range(r0, r1)] + [(r1, c) for c in range(b, a, -1)] + [(r, a) for r in range(r1, r0, -1)]
    s = 1 if side == 'L' else -1
    sho, elb, wri = (SHO, ELB, WRI) if s > 0 else (mirror(SHO), mirror(ELB), mirror(WRI))
    d1, d2 = unit(elb - sho), unit(wri - elb)
    fwd = A([0, -1, 0])
    nk = len(loop)
    base = A([P[r, c % NC] for r, c in loop])
    # parametrise the loop by angle about the arm axis so columns do not twist
    ax1 = unit(np.cross(d1, fwd))
    ang = np.unwrap([math.atan2((q - sho) @ ax1, (q - sho) @ unit(fwd - (fwd @ d1) * d1)) for q in base])
    if ang[-1] < ang[0]:
        full = -2 * math.pi
    else:
        full = 2 * math.pi
    even = ang.mean() - full / 2 * (nk - 1) / nk + full * np.arange(nk) / nk
    L = UP_L + LO_L
    end = {'long': L - .012, 'rolled': UP_L + .07, 'half': UP_L - .035}[sp.get('sleeve', 'long')]
    slim = sp.get('sleeve_r', 1.0)
    ts = [.052, .150, UP_L - .02, UP_L + .05] + ([L - .075] if sp.get('hem_col') else []) + [L - .012]
    ts = [t for t in ts if t < end - .015] + [end]
    rings, cols, ws = [base], [A([sh[r, c % NC] for r, c in loop])], [[W[r][c % NC] for r, c in loop]]
    rng = np.random.default_rng(sp['seed'] + (3 if s > 0 else 5))
    for i, t in enumerate(ts):
        q = sho + d1 * t if t < UP_L else elb + d2 * (t - UP_L)
        d = unit(d1 * (1 - ss(t, UP_L - .06, UP_L + .06)) + d2 * ss(t, UP_L - .06, UP_L + .06))
        q = q - A([0, 0, .012]) if i == 0 else q
        rad = np.interp(t, [0, .06, .14, .24, .32, .42, L - .04, L], [.062, .064, .063, .060, .058, .055, .050, .044]) * slim
        d = unit(d + A([s * [.75, .15][i], 0, 0])) if i < 2 else d       # shoulder seam is vertical
        e2 = unit(np.cross(d, fwd))
        e1 = np.cross(e2, d)
        k = float(ss(i, -.6, 2.2))
        th = ang * (1 - k) + even * k
        wr = .0035 * np.sin(2 * th + 2.1 * i + rng.random() * 3)
        ring = [q + (rad * 1.06 + wr[j]) * math.cos(th[j]) * e1 + (rad + wr[j]) * math.sin(th[j]) * e2 for j in range(nk)]
        if i == 0:                                                   # half armhole, half sleeve; hug the armpit instead of cutting into the chest
            ring = [A(p_) * .45 + (base[j] + A([s * .030, 0, -.018])) * .55 for j, p_ in enumerate(ring)]
            ring = [A([s * max(s * p_[0], s * base[j][0] + .008), p_[1], p_[2]]) for j, p_ in enumerate(ring)]
        rings.append(ring)
        inner = np.clip([-(unit(p - q) @ A([s, 0, .25])) for p in A(ring)], -1, 1)
        cols.append(1 - .13 * np.maximum(inner, 0) + 14 * wr - (.10 if i in (2, 3) else 0))
        ws.append([w_arm(t, side, {'Chest': .45, 'Shoulder_' + side: .55}) for _ in range(nk)])
    C = tint(A(cols), sp.get('cloth_col', '#ffffff'))
    mat = sp.get('cloth_mat', 'M_Cloth')
    R = A(rings)
    if sp.get('hem_col'):
        n = len(rings) - 2
        m.grid(R[:n + 1], mat, True, None, C[:n + 1], w=ws[:n + 1])
        m.grid(R[n:], 'M_ClothTrim', True, None, tint(A(cols)[n:], sp['hem_col']), w=ws[n:])
    else:
        m.grid(R, mat, True, None, C, w=ws)
    if end < L - .05:
        forearm(m, sp, elb, wri, d2, side, end)


def forearm(m, sp, elb, wri, d2, side, end):
    skin = lin(sp['skin'])
    ts = [UP_L + .02, UP_L + .09, UP_L + LO_L + .004]
    rad = [np.interp(t, [UP_L - .06, UP_L, UP_L + .07, UP_L + LO_L], [.046, .043, .042, .0275]) for t in ts]
    d1 = unit(elb - (SHO if side == 'L' else mirror(SHO)))
    path = [elb + (d2 if t > UP_L else d1) * (t - UP_L) for t in ts]
    m.tube(path, rad, 7, 'M_Skin', skin, caps=False, w=[w_arm(t, side) for t in ts], up=(0, -1, 0))


def build_shalwar(m, sp):
    """Baggy shalwar (or straight trousers) as two leg tubes that overlap under the kameez."""
    straight = sp.get('legs') == 'trousers'
    if straight:
        prof = [(.865, .080, .092), (.74, .083, .096), (.62, .076, .086), (.50, .070, .078), (.38, .068, .076), (.055, .062, .080)]
    else:
        prof = [(.80, .100, .112), (.60, .102, .110), (.49, .099, .106), (.37, .097, .105), (.22, .085, .094), (.095, .053, .065)]
        if sp['cut'] == 'woman':
            prof = [(z, a * .95, b * .96) for z, a, b in prof]
    n = 10
    rng = np.random.default_rng(sp['seed'] + 11)
    mat = sp.get('leg_mat', 'M_Cloth')
    for s, side in ((1, 'L'), (-1, 'R')):
        rings, sh, W = [], [], []
        p0 = rng.random() * 6
        for i, (z, a, b) in enumerate(prof):
            t = A([HIP, KNE, ANK])
            cx = np.interp(z, t[::-1, 2], t[::-1, 0]) + (0 if straight else .003)
            cy = np.interp(z, t[::-1, 2], t[::-1, 1])
            am = 0 if straight else .007 * float(ss(z, .75, .25))
            ring, q = [], []
            for c in range(n):
                th = 2 * math.pi * c / n
                w = math.sin(2 * th + 2.4 * i + p0) * .6 + .4 * math.sin(3 * th - 1.7 * i)
                x, y = cx + (a + am * w) * math.sin(th), cy - (b + am * w) * math.cos(th)
                ring.append((s * max(x, .004 if z > .5 else .012), y, z + am * .8 * w))
                q.append(1 + .22 * w * (am / .007) - (.18 if abs(x) < .05 else 0))
            rings.append(ring)
            sh.append(q)
            W.append([w_leg(p, side) for p in ring])
        C = tint(A(sh), sp.get('leg_col', sp.get('cloth_col', '#ffffff')))
        m.grid(A(rings), mat, True, None, C, w=W)


def build_trouser_top(m, sp):
    zs = [.955, .90, .835]
    P = A([section(TROUSER_TOP, max(z, .80), 16) for z in zs])
    P[:, :, 2] = A(zs)[:, None]
    P[-1, :, :2] *= 1.0
    W = [[w_trunk(p, False) for p in row] for row in P]
    m.grid(P, sp['leg_mat'], True, None, tint(np.ones(P.shape[:2]), sp['leg_col']), w=W)
    B = A([section(SHIRT, .95, 16, grow=.006) for _ in range(2)])
    for r, z in enumerate((.966, .926)):
        B[r, :, 2] = z
    m.grid(B, 'M_ClothTrim', True, None, lin('#17120f'), w=[[w_trunk(p, False) for p in row] for row in B])
    y = section(SHIRT, .95, 24)[0][1]
    m.box((0, y - .008, .946), (.046, .006, .036), 'M_ClothTrim', '#b59a55', skip='Y')
    m.W[-8:] = [{'Hips': .95, 'Spine': .05}] * 8


def build_collar(m, sp):
    """Stand collar with a small opening in front, plus placket and buttons."""
    col = sp.get('collar_col', sp.get('cloth_col', '#ffffff'))
    mat = sp.get('collar_mat', sp.get('cloth_mat', 'M_Cloth'))
    n = 11
    f = sp.get('collar_w', 1.0)
    rows = []
    for dr, dz in ((.004, -.012), (.0035, .027), (-.0035, .010)):
        row = []
        for c in range(n):
            a = math.radians(9 + 342 * c / (n - 1))
            k = (1 - math.cos(a)) / 2
            row.append((f * (.0640 + dr) * math.sin(a), .026 - f * (.0700 + dr) * math.cos(a) * (1 if math.cos(a) > 0 else .98), 1.456 + .022 * float(ss(k, .05, .5)) + dz))
        rows.append(row)
    W = [[{'Chest': .7, 'Neck': .3}] * n] * 3
    m.grid(A(rows), mat, False, None, tint(A([[.9] * n, [1.05] * n, [.5] * n]), col), w=W, out=None, flip=None)


def front_y(P, zs, x, z):
    """Front surface y of the trunk grid at (x, z)."""
    r = int(np.clip(np.searchsorted(-A(zs), -z), 1, len(zs) - 1))
    t = (zs[r - 1] - z) / (zs[r - 1] - zs[r])
    ys = []
    for q in (r - 1, r):
        half = [P[q, c] for c in list(range(RIGHT, NC)) + list(range(0, LEFT + 1))]
        ys.append(np.interp(x, [p[0] for p in half], [p[1] for p in half]))
    return ys[0] * (1 - t) + ys[1] * t


def build_placket(m, sp, zs, P):
    col = lin(sp.get('placket_col', sp.get('cloth_col', '#ffffff')))
    mat = 'M_ClothTrim' if sp.get('placket_col') else sp.get('cloth_mat', 'M_Cloth')
    z = [1.442, 1.395, 1.335, 1.255, sp.get('placket_z', 1.20)]
    w = sp.get('placket_w', .016)
    rows = [[(x, front_y(P, zs, x, k) - o, k) for x, o in ((-w, -.001), (-w * .92, .0035), (w * .92, .0035), (w, -.001))] for k in z]
    W = [[w_trunk(p) for p in r] for r in rows]
    m.grid(A(rows), mat, False, None, tint(A([[.6, .95, .95, .6]] * 5), [1, 1, 1]) * col, w=W, out=(0, .02, 1.3))
    if sp.get('buttons', True):
        for k in (1.40, 1.33, 1.26):
            y = front_y(P, zs, 0, k) - .0045
            pts = [(.0055 * math.cos(t), y, k + .0055 * math.sin(t)) for t in np.arange(4) * math.pi / 2]
            m.ngon(pts, 'M_ClothTrim', sp.get('button_col', '#e9e2d0'), (0, -1, 0), w={'Chest': 1})


def build_pocket(m, sp, zs, P, x0=.045, x1=.115, z1=1.315, z0=1.225, col=None, mat=None):
    col = lin(col or sp.get('cloth_col', '#ffffff'))
    rows = [[(x, front_y(P, zs, x, z) - o, z) for x in np.linspace(x0, x1, 2)] for z, o in ((z1, .006), (z1 - .018, .0065), (z0, .005))]
    W = [[w_trunk(p) for p in r] for r in rows]
    m.grid(A(rows), mat or sp.get('cloth_mat', 'M_Cloth'), False, None, tint(A([[.62] * 2, [1.0] * 2, [.86] * 2]), [1, 1, 1]) * col, w=W, out=(x0, .05, z0))


def cloth_shell(m, P, zs, sh, field, off, mat, col, rows, uvs=1.0, soft=.02, sink=.006, shade=.0, holes=False, hem=None):
    """Garment layer over the trunk: raised by off(p) where field(p) > 0, sunk elsewhere."""
    lo, hi = rows
    idx = [i for i, z in enumerate(zs) if lo <= z <= hi]
    G = np.zeros((len(idx), NC))
    Q = np.zeros((len(idx), NC, 3))
    B = np.zeros((len(idx), NC, 3))
    for i, r in enumerate(idx):
        for c in range(NC):
            p = P[r, c]
            if hem is not None:                                       # slide the first covered row below the hem up onto it
                h = hem(p)
                if p[2] < h - 1e-6:
                    q = P[r - 1, c]
                    if q[2] <= h:
                        G[i, c] = -1
                        B[i, c] = B[i - 1, c]
                        continue
                    p = q + (p - q) * (q[2] - h) / (q[2] - p[2])
                    p[2] = h + 1e-5
            G[i, c], B[i, c] = field(p), p
    raw = G.copy()
    B, G = snap_edge(B, G)
    for i in range(len(idx)):
        for c in range(NC):
            p = B[i, c]
            up = .75 * float(ss(p[2], 1.37, 1.44))
            n = unit(A([p[0], (p[1] - .01) * 1.5, 0]) / (np.linalg.norm(p[:2]) + 1e-6) + A([0, 0, up]))
            k = float(ss(G[i, c], -.003, soft))
            Q[i, c] = p + n * (-sink + (sink + off(p)) * k)
    mask = [[max(raw[i, c], raw[i + 1, c], raw[i, (c + 1) % NC], raw[i + 1, (c + 1) % NC]) > 0 and not (holes and hole_face(zs, idx[i], c)) for c in range(NC)] for i in range(len(idx) - 1)]
    S = A([[sh[r, c] for c in range(NC)] for r in idx])
    C = tint(1 + (S - 1) * .8 - shade, col)
    W = [[w_trunk(P[r, c]) for c in range(NC)] for r in idx]
    from meshkit import metric_uv
    uv = metric_uv(Q, True)
    uv[:, :, 1] = np.repeat(Q[:, :1, 2], NC + 1, 1)
    m.grid(Q, mat, True, uv * uvs, C, w=W, mask=mask, out=(0, .012, 1.2), sym=True)


def waistcoat_field(sp):
    """Open or buttoned waistcoat with V neck and large armholes."""
    hem = .90

    def field(p):
        x, y, z = p
        ax = abs(x)
        v = 1.0
        if y < 0:
            gap = .012 + .055 * float(ss(z, 1.24, 1.46))
            v = ax - gap if sp.get('vest_open') else max(ax - gap, (1.26 - z) * .6)
        arm = max((math.hypot((y - .020) / .092, (z - 1.340) / .100) - 1) * .07, .158 - ax)      # round armhole below a broad shoulder
        return min(v * 1.2, arm, 1.462 - z, 1 if z >= hem else -1)
    return field


def build_waistcoat(m, sp, zs, P, sh):
    field = waistcoat_field(sp)
    cloth_shell(m, P, zs, sh, field, lambda p: .013 - .008 * float(ss(abs(p[0]), .12, .17) * ss(p[2], 1.32, 1.39)), 'M_ClothTrim', sp['vest'], (.81, 1.476), soft=.012, hem=lambda p: .90)
    if not sp.get('vest_open'):
        for k in (1.20, 1.13, 1.06, .99):
            y = front_y(P, zs, 0, k) - .0155
            m.ngon([(.016 + .0065 * math.cos(t), y, k + .0065 * math.sin(t)) for t in np.arange(4) * math.pi / 2], 'M_ClothTrim', '#b89b62', (0, -1, 0), w=w_trunk((0, y, k)))
    for s in (1, -1):
        rows = [[(s * x, front_y(P, zs, s * x, z) - o, z) for x, o in ((.055, .0165), (.085, .0165), (.115, .0165))] for z in (1.045, 1.030)]
        m.grid(A(rows), 'M_ClothTrim', False, None, lin(sp['vest']) * .45, w=[[w_trunk(p) for p in r] for r in rows], out=(s * .08, .05, 1.0))


def ajrak_hem(sp):
    if sp['ajrak'] == 'both':
        return lambda p: .86 if p[1] < .015 else 1.03
    return lambda p: .90 if p[1] < .015 else .97


def ajrak_field(sp):
    """Ajrak shawl. mode 'both': over both shoulders, ends hanging in front; 'left': folded over one shoulder."""
    mode = sp['ajrak']

    def strip(x, z, y):
        c, h = (.110, .068)
        return h - abs(x - c) + .02 * float(ss(z, 1.35, 1.44))

    def field(p):
        x, y, z = p
        side = z - 1.372 if abs(x) > .165 else 1
        if mode == 'both':
            f = strip(abs(x), z, y)
            if y >= .015:
                f = .05
            return min(f, side, 1.468 - z, 1 if z >= ajrak_hem(sp)(p) else -1)
        c = .105
        f = .070 - abs(x - c) + .015 * float(ss(z, 1.35, 1.44))
        return min(f, 1 if z >= ajrak_hem(sp)(p) else -1, side, 1.462 - z)
    return field


def build_ajrak(m, sp, zs, P, sh):
    field = ajrak_field(sp)
    cloth_shell(m, P, zs, sh, field, lambda p: .020 + .012 * float(ss(p[2], 1.30, .95)), 'M_Ajrak', '#ffffff', (.81, 1.476), soft=.02, sink=.012, hem=ajrak_hem(sp))


def head_ring(z, grow):
    """Half width, front and back of the skull at local height z with clearance."""
    w = np.interp(z, [-.10, -.02, .02, .06, .10, .15, .175, .20, .218, .232], [.060, .058, .066, .072, .077, .079, .074, .058, .036, .0])
    f = np.interp(z, [-.10, -.02, .02, .06, .10, .15, .175, .20, .218, .232], [.040, .045, .095, .098, .099, .099, .088, .062, .036, .0])
    b = np.interp(z, [-.10, -.02, .02, .06, .10, .15, .175, .20, .218, .232], [.086, .080, .085, .092, .098, .096, .088, .066, .040, .0])
    return w + grow, f + grow, b + grow


def build_dupatta(m, sp, zs, P):
    """Scarf over the hair, close round the face, falling over shoulders and chest."""
    from rig import w_spine
    CH = 1.522
    n = 17
    rows, W, S = [], [], []
    rng = np.random.default_rng(sp['seed'] + 21)
    ph = rng.random() * 6
    # local height, opening half angle, growth over the skull, then shoulder rows given by half width, front, back
    headr = [(.243, 60, .001), (.238, 56, .018), (.216, 42, .023), (.170, 46, .017), (.120, 58, .018), (.065, 60, .019), (.005, 45, .023)]
    for i, (z, op, gr) in enumerate(headr):
        w, f, b = head_ring(z, gr)
        row, sh = [], []
        for c in range(n):
            t = c / (n - 1) * 2 - 1
            a = math.radians(180 + t * (180 - op))
            s, k = math.sin(a), math.cos(a)
            wav = math.sin(5 * a + 1.3 * i + ph) * .003 * float(ss(z, .14, -.02))
            x = (w + wav) * math.copysign(abs(s) ** .9, s)
            y = .012 - (f if k > 0 else b + .012 * float(ss(z, .10, -.02))) * math.copysign(abs(k) ** .9, k)
            tilt = -.050 * (1 - abs(t)) ** 1.2 * float(ss(z, .20, .12)) + .010 * abs(t) * float(ss(z, .12, .16))
            row.append((x, y, CH + z + tilt))
            sh.append(1 + 40 * wav - (.25 if abs(t) > .97 else 0))
        rows.append(row)
        W.append([w_spine(p[2] + .05) for p in row])
        S.append(sh)
    tab = {1.455: (.122, .092, .108, .022), 1.425: (.172, .110, .124, .022), 1.385: (.212, .130, .134, .020), 1.32: (.230, .152, .137, .014), 1.25: (.232, .168, .134, .012), 1.17: (.230, .166, .130, .012)}
    drop = [1.45, 1.395, 1.30, 1.19]
    for i, z in enumerate(drop):
        zk = sorted(tab)
        w, f, b, yc = catmull(zk, [tab[k] for k in zk], z)
        row, sh = [], []
        for c in range(n):
            t = c / (n - 1) * 2 - 1
            op = (24, 4, -14, -24)[min(i, 3)]
            a = math.radians(180 + t * (180 - op) + (10 * float(ss(i, 0, 3)) if sp.get('dup_wrap', True) else 0))
            s, k = math.sin(a), math.cos(a)
            wav = math.sin(7 * a + .5 * i + ph) * .006 * float(ss(i, -1, 4))
            q = (1.0 + (.012 * t if i else 0))
            x = (w + wav) * q * math.copysign(abs(s) ** (2 / 2.2), s)
            y = yc - ((f if k > 0 else b) + wav + .006 * t) * math.copysign(abs(k) ** (2 / 2.2), k)
            slope = -.035 * abs(s) ** 2 * float(ss(z, 1.33, 1.44)) + (.030 * abs(s) ** 2 * float(ss(z, 1.33, 1.17)))
            row.append((x, y, z + slope - (.05 * math.cos(a) * float(ss(i, 3, 5)))))
            sh.append(1 + 28 * wav)
        rows.append(row)
        ww = []
        for p in row:
            w_ = w_trunk((p[0], p[1], max(p[2], 1.0)))
            if abs(p[0]) > .17:
                sd = 'L' if p[0] > 0 else 'R'
                k = .45 * float(ss(abs(p[0]), .17, .23))
                w_ = {a_: v * (1 - k) for a_, v in w_.items()}
                w_['UpperArm_' + sd] = w_.get('UpperArm_' + sd, 0) + k
            ww.append(w_)
        W.append(ww)
        S.append(sh)
    band = sp.get('dup_band')
    if band:                                                         # narrow border: split the last strip
        e = [tuple(A(a_) * .72 + A(b_) * .28) for a_, b_ in zip(rows[-1], rows[-2])]
        rows.insert(-1, e)
        W.insert(-1, W[-1])
        S.insert(-1, S[-1])
    R = A(rows)
    C = tint(A(S), sp['dupatta'])
    mat = sp.get('dup_mat', 'M_ClothTrim')
    k = len(rows) - 2 if band else len(rows) - 1
    from meshkit import metric_uv
    uv = metric_uv(R, False)
    m.grid(R[:k + 1], mat, False, uv[:k + 1], C[:k + 1], w=W[:k + 1], out=(0, .015, 1.45))
    if band:
        m.grid(R[k:], 'M_ClothTrim', False, None, tint(A(S)[k:], band), w=W[k:], out=(0, .015, 1.45))
