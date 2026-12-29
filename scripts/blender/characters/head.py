"""Head, neck, ears, eyes, brows, hair and beard. Local frame: chin at z = 0, crown at z = .228."""
import math
import numpy as np
from meshkit import A, lin, snap_edge, ss
from rig import w_spine

CHIN = 1.522          # world height of the chin at reference scale
P_EXP = 2.3
# zf, zb, yf, yb, w : height and depth of the front and back of each ring, half width
_TABLE = [
    (-.100, -.050, -.036, .094, .062), (-.062, -.018, -.036, .078, .0500), (-.024, .018, -.041, .074, .0495),
    (-.008, .038, -.066, .077, .0560), (.0, .050, -.087, .082, .0615), (.010, .060, -.0965, .086, .0645),
    (.020, .068, -.0985, .089, .0665), (.0285, .075, -.0945, .091, .0680), (.0375, .082, -.0975, .093, .0692),
    (.0440, .088, -.0970, .094, .0700), (.0510, .093, -.0985, .095, .0708), (.0585, .098, -.0975, .096, .0715),
    (.0660, .103, -.0980, .0965, .0722), (.0735, .108, -.0985, .097, .0728), (.0830, .114, -.0985, .097, .0733),
    (.0930, .120, -.0980, .097, .0737), (.1035, .126, -.0970, .097, .0738), (.1115, .131, -.0965, .097, .0738),
    (.1195, .136, -.0975, .097, .0737), (.1290, .142, -.0995, .096, .0737), (.1430, .152, -.0990, .094, .0742),
    (.1640, .170, -.0930, .088, .0745), (.1870, .190, -.0810, .079, .0670), (.2080, .209, -.0580, .059, .0520),
    (.2210, .221, -.0370, .038, .0345), (.2262, .2245, -.0190, .020, .0180), (.2285, .2255, -.0005, .001, .0006)]
ROW_Z = [-.100, -.030, -.008, .0, .0140, .0285, .0375, .0440, .0510, .0575, .0680, .0755, .0870, .1045, .1115, .1185, .1290, .1480, .1720, .1950, .2110, .2205, .2262, .2285]
ROWS = [tuple(float(np.interp(z, [t[0] for t in _TABLE], [t[k] for t in _TABLE])) for k in range(5)) for z in ROW_Z]
EYE_R, EYE_C = ROW_Z.index(.1115), 4       # grid row and column of the pupil
XF = [0, .0075, .0150, .0230, .0315, .0400, .0520, .0640]
SIDE = [90, 102, 114, 130, 146, 163]
FEMALE_W = .955


def columns():
    half = [math.degrees(math.asin((x / .0705) ** (P_EXP / 2))) for x in XF] + SIDE
    return A(half + [180.0] + [360 - a for a in half[:0:-1]])


PHI = columns()
NC = len(PHI)


def fold(phi):
    return phi if phi <= 180 else 360 - phi


def g(x, c, s):
    return math.exp(-((x - c) / s) ** 2 / 2)


def features(x, z, f):
    """Outward (towards -Y) displacement of the front of the face."""
    ax = abs(x)
    ns = f.get('nose', 1.0)
    prof = np.interp(z, [.055, .0635, .0680, .0735, .0790, .0870, .0980, .1115, .1230, .135], [0, .004, .0175, .0238, .0236, .0190, .0135, .0070, .0035, 0])
    wid = np.interp(z, [.066, .0735, .083, .098, .112, .125], [.0118, .0122, .0098, .0074, .0064, .0085]) * f.get('nose_w', 1.0)
    d = ns * prof * g(ax, 0, wid)
    d += .0085 * g(ax, .0160 * f.get('nose_w', 1), .0050) * g(z, .0715, .0062)
    d -= .0095 * g(ax, .0315, .0135) * g(z, .1100, .0110)          # socket
    d -= .0030 * g(ax, .0140, .0050) * g(z, .1120, .0100)
    d += f.get('brow', 1.0) * .0042 * g(ax, .0270, .0170) * g(z, .1290, .0060)
    d += .0050 * g(ax, .0480, .0130) * g(z, .0900, .0120) * f.get('cheek', 1.0)
    d -= .0030 * g(ax, .0470, .0120) * g(z, .0520, .0140) * f.get('gaunt', 1.0)
    lip = f.get('lips', 1.0)
    d += lip * .0045 * g(ax, 0, .0150) * g(z, .0375, .0042)
    d += lip * .0042 * g(ax, .0045, .0140) * g(z, .0510, .0042)
    d -= .0042 * g(ax, 0, .0210) * g(z, .0443, .0025)
    d -= .0022 * g(ax, .0265, .0050) * g(z, .0440, .0060)
    d += f.get('chin', 1.0) * .0050 * g(ax, 0, .0130) * g(z, .0120, .0090)
    d += .0020 * g(ax, .0240, .0070) * g(z, .0560, .0090)           # muzzle beside the mouth
    return d


def head_grid(f):
    """Returns P[row][col] in local coordinates."""
    P = np.zeros((len(ROWS), NC, 3))
    fw, jaw = f.get('width', 1.0), f.get('jaw', 1.0) * .90
    for r, (zf, zb, yf, yb, w) in enumerate(ROWS):
        neck = r < 2
        w = w * (f.get('neck', 1.0) if neck else fw * (jaw + (1 - jaw) * float(ss(zf, .01, .09))))
        for c, phi in enumerate(PHI):
            a = math.radians(phi)
            s, k = math.sin(a), math.cos(a)
            x = w * math.copysign(abs(s) ** (2 / P_EXP), s)
            ky = abs(k) ** (2 / P_EXP)
            y0 = 0.008
            y = y0 + (yf - y0) * ky if k > 0 else y0 + (yb - y0) * ky
            t = (1 - k) / 2
            z = zf + (zb - zf) * t
            if k > .1 and not neck:
                y -= features(x, z, f) * float(ss(k, .1, .4))
            if r == EYE_R and .020 < abs(x) < .043:
                y += .0060                                        # eye opening
            P[r, c] = (x, y, z)
    keep = [0, 1, 2, 3, 5, 7, 9, 11, 12, 14, 15] + list(range(17, len(ROWS)))      # the back of the head needs far fewer rows than the face
    for r in range(len(ROWS)):
        src = max(k for k in keep if k <= r)
        for c in range(NC):
            if fold(PHI[c]) > 113:
                P[r, c] = P[src, c]
    return P


def head_colors(P, sp):
    skin, lip = lin(sp['skin']), lin(sp.get('lip', '#8d4f41'))
    C = np.zeros(P.shape)
    for r in range(P.shape[0]):
        for c in range(NC):
            x, y, z = P[r, c]
            ax = abs(x)
            k = 1 - .16 * g(ax, .030, .013) * g(z, .1100, .0110)
            k *= 1 - .45 * float(ss(z, -.004, -.03)) * float(ss(y, -.075, -.02)) * (1 if y < .03 else .4)
            k *= 1 - .22 * g(ax, .0215, .004) * g(z, .069, .005)
            col = skin * k
            col = col * (1 + A([.10, -.02, -.03]) * g(ax, .042, .014) * g(z, .082, .014))
            if y < -.05:
                m = max(g(z, .0375, .0045), g(z, .0510, .0036)) * float(ss(ax, .0255, .0165))
                k2 = .75 if sp.get('kohl') else .6
                col = col * (1 - k2 * m) + lip * k2 * m
                m = g(z, .0443, .0016) * float(ss(ax, .0265, .0190))
                col = col * (1 - .75 * m)
                if r == EYE_R + 1 and .018 < ax < .046:       # lash line
                    col = col * (.30 if sp.get('kohl') else .42)
                if r == EYE_R - 1 and .020 < ax < .043:
                    col = col * (.62 if sp.get('kohl') else .8)
            st = sp.get('stubble', 0)
            if st:
                m = st * float(ss(z, .066, .05)) * float(ss(abs(math.degrees(math.atan2(x, -y))), 95, 70)) * float(ss(z, -.03, -.005))
                m = max(m, st * .6 * g(z, .0600, .0030) * float(ss(ax, .034, .022)) if y < -.05 else 0)
                col = col * (1 - m) + lin('#2a211c') * m
            C[r, c] = col
    return C


HAIRLINES = {
    'short': [(0, .176), (28, .178), (45, .168), (58, .138), (72, .110), (80, .082), (90, .080), (97, .122), (115, .118), (131, .072), (150, .044), (180, .040)],
    'crop': [(0, .180), (28, .181), (45, .171), (58, .144), (72, .122), (80, .100), (90, .100), (97, .126), (115, .122), (131, .085), (150, .060), (180, .055)],
    'woman': [(0, .192), (14, .184), (28, .172), (45, .150), (58, .122), (72, .098), (90, .080), (115, .06), (180, .02)],
}


def shell(m, P, field, thick, mat, colf, off, keep=None, soft=.012):
    """Copy of head grid pushed out by thick where field > 0 and sunk below the skin elsewhere, so the edge is a clean intersection."""
    nr = P.shape[0]
    ctr = A([0, .008, .10])
    Q, S = P.copy(), np.zeros(P.shape[:2])
    for r in range(nr):
        for c in range(NC):
            S[r, c] = field(fold(PHI[c]), P[r, c])
    raw = S.copy()
    P, S = snap_edge(P, S)
    for r in range(nr):
        for c in range(NC):
            s = S[r, c]
            o = -.0035 + (.0035 + thick(fold(PHI[c]), P[r, c])) * float(ss(s, -.004, soft))
            d = P[r, c] - A([0, .008, min(max(P[r, c][2], .03), .13)])
            Q[r, c] = P[r, c] + d / (np.linalg.norm(d) + 1e-9) * o
    mask = [[max(raw[r, c], raw[r + 1, c], raw[r, (c + 1) % NC], raw[r + 1, (c + 1) % NC]) > 0 and (keep is None or keep(r, c)) for c in range(NC)] for r in range(nr - 1)]
    C = A([[colf(r, c, P[r, c]) for c in range(NC)] for r in range(nr)])
    W = [[w_spine(P[r, c][2] + CHIN) for c in range(NC)] for r in range(nr)]
    m.grid(Q + off, mat, True, None, C, w=W, mask=mask, out=ctr + off)


def add_eyes(m, P, off, sp):
    """Two shallow eyeballs with iris and pupil in vertex colour."""
    R = .0122
    for s in (1, -1):
        lid = min(P[EYE_R - 1, EYE_C][1], P[EYE_R + 1, EYE_C][1])
        c = A([s * .0315, lid + R + .0004, .1113])
        white, iris = lin('#b3a99d'), lin(sp.get('eye', '#3d2415'))
        for ring, col in (((0, .27), iris * .12), ((.27, .60), iris), ((.60, .95), white)):
            V, F = [], []
            n = 7
            for q in ring:
                th = math.asin(q)
                V += [c + R * A([math.sin(th) * math.cos(2 * math.pi * k / n), -math.cos(th), math.sin(th) * math.sin(2 * math.pi * k / n)]) for k in range(n)]
            if ring[0] == 0:
                F = [list(range(n, 2 * n))]
            else:
                F = [[k, (k + 1) % n, n + (k + 1) % n, n + k] for k in range(n)]
            m.add(A(V) + off, F, 'M_Skin', None, col, [{'Head': 1}] * len(V))
        add_lids(m, c + off, R, sp)


def add_lids(m, c, R, sp):
    """Upper and lower eyelid: bands of skin just above the eyeball. The edge of the upper one is the lash line."""
    skin, kohl = lin(sp['skin']), sp.get('kohl')
    across = [math.radians(a) for a in (-68, -38, 0, 38, 68)]
    for edge, back, lash in ((24, 80, .22 if kohl else .34), (-31, -80, .55 if kohl else .80)):
        rows, cols = [], []
        for t, k in ((0, lash), (.22, .86), (1, .97)):
            row = []
            for a in across:
                e = math.radians((edge + (back - edge) * t) * (1 - (.55 if edge > 0 else .45) * (abs(a) / 1.19) ** 2 * (1 - t)))       # almond shape
                q = R * (1.045 + .03 * (t > 0))
                row.append(c + q * A([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)]))
            rows.append(row)
            cols.append([skin * k] * len(across))
        m.grid(A(rows), 'M_Skin', False, None, A(cols), w=[[{'Head': 1}] * len(across)] * 3, out=c)


def add_brows(m, P, off, sp):
    th = sp.get('brow_t', 1.0)
    for s in (1, -1):
        top, bot = [], []
        for x, z, h in ((.0150, .1258, .0024), (.0260, .1282, .0031), (.0385, .1278, .0023), (.0475, .1235, .0008)):
            y = surface_y(P, s * x, z) - .0018
            top.append((s * x, y, z + h * th))
            bot.append((s * x, y - .0004, z - h * th * .8))
        m.grid(A([top, bot]) + off, 'M_Hair', False, None, sp.get('brow_col', sp['hair']), w=[[{'Head': 1}] * 4] * 2, out=off + A([s * .03, .05, .12]))


def surface_y(P, x, z):
    """Front skin y at (x, z) by bilinear lookup in the head grid."""
    best = []
    cols = [c for c in range(NC) if fold(PHI[c]) < 80]
    pts = [(P[r, c][0], P[r, c][2], P[r, c][1]) for r in range(3, len(ROWS) - 1) for c in cols]
    for px, pz, py in pts:
        best.append((((px - x) ** 2 + (pz - z) ** 2), py))
    best.sort()
    w = [(1 / (d + 1e-7), y) for d, y in best[:4]]
    return sum(a * b for a, b in w) / sum(a for a, _ in w)


def add_moustache(m, P, off, sp, long=False):
    rows = [[], [], []]
    xs = [-.030, -.018, -.006, .006, .018, .030]
    for x in xs:
        ax = abs(x)
        zt = .0640 - .010 * (ax / .03) ** 2
        zb = .0525 - .007 * (ax / .03) ** 2 - (.004 if long else 0)
        for i, (z, o) in enumerate(((zt, .0008), ((zt + zb) / 2, .0052 if ax < .025 else .003), (zb, .0030 if ax < .025 else .0012))):
            rows[i].append((x, surface_y(P, x, z) - o, z))
    m.grid(A(rows) + off, 'M_Hair', False, None, sp.get('beard_col', sp['hair']), w=[[{'Head': 1}] * 6] * 3, out=off + A([0, .02, .06]))


def beard_field(style):
    top = [(0, .0300), (14, .0320), (24, .0450), (36, .0500), (50, .0560), (62, .0700), (74, .0930), (84, .1080), (92, .100), (100, .02)]

    def f(phi, p):
        zt = np.interp(phi, *zip(*top))
        lo = -.012 if style != 'long' else -.03
        return min(zt - p[2], (p[2] - lo) * .8, (98 - phi) * .0011)
    return f


def add_ears(m, P, off, sp):
    """Ear: helix rim, concha and lobe from three outline loops."""
    skin = lin(sp['skin'])
    out = [(-.010, .100), (.000, .118), (.014, .118), (.020, .101), (.010, .078), (-.005, .068)]
    for s in (1, -1):
        base_x = .0735 * sp.get('face', {}).get('width', 1)
        loops = []
        for k, (sc, dx) in enumerate(((.92, -.006), (1.0, .0085), (.62, .0040))):
            loops.append([(s * (base_x + dx + .14 * (y + .010) * (k > 0)), .012 + .005 + (y - .005) * sc, .095 + (z - .095) * sc) for y, z in out])
        C = [[skin * q] * 6 for q in (.8, 1.03, .55)]
        m.grid(A(loops) + off, 'M_Skin', True, None, C, w=[[{'Head': 1}] * 6] * 3, flip=s < 0)
        m.ngon(A(loops[-1]) + off, 'M_Skin', skin * .42, (s, 0, 0), True, None, {'Head': 1})


def build_head(m, sp):
    """sp: character spec. Hidden scalp is dropped under headwear."""
    f = sp.get('face', {})
    P = head_grid(f)
    off = A([0, .012 - .008, CHIN])
    C = head_colors(P, sp)
    W = [[w_spine(P[r, c][2] + CHIN) for c in range(NC)] for r in range(len(ROWS))]
    hidden = sp.get('scalp_hidden')

    def vis(r, c):
        if not hidden:
            return True
        p = (P[r, c] + P[r + 1, (c + 1) % NC]) / 2
        return hidden(fold((PHI[c] + PHI[(c + 1) % NC]) / 2 if c + 1 < NC else 359), p[2])
    covers = []
    if sp.get('hair_style') and not hidden:
        hl = HAIRLINES[sp['hair_style']]
        covers.append(lambda phi, p: p[2] - float(np.interp(phi, *zip(*hl))) - .014)
    if sp.get('beard'):
        bf = beard_field(sp['beard'])
        covers.append(lambda phi, p: bf(phi, p) - .010)

    def under(r, c):
        q = [(r, c), (r + 1, c), (r, (c + 1) % NC), (r + 1, (c + 1) % NC)]
        return any(min(fn(fold(PHI[j]), P[i, j]) for i, j in q) > 0 for fn in covers)
    collar = not sp.get('dupatta')                            # neck skin behind the stand collar is never seen
    mask = [[vis(r, c) and not under(r, c) and not (collar and r == 0 and 5 < c < NC - 6) for c in range(NC)] for r in range(len(ROWS) - 1)]
    m.grid(P + off, 'M_Skin', True, None, C, w=W, mask=mask, flip=None, out=None)
    add_eyes(m, P, off, sp)
    add_brows(m, P, off, sp)
    if sp.get('ears', True):
        add_ears(m, P, off, sp)
    rng = np.random.default_rng(sp['seed'])
    noise = rng.random((len(ROWS), NC))
    hs = sp.get('hair_style')
    if hs:
        line = HAIRLINES[hs]
        base = lin(sp['hair'])
        vol = sp.get('hair_vol', .012)
        grey = sp.get('temple_grey', 0)

        def thick(phi, p):
            side = 1 if p[0] > 0 else -1                                  # combed over from a parting on one side
            lock = math.sin(phi * .21 + side * 1.3 + p[2] * 34) * .55 + math.sin(phi * .47 - side * 2.1 + p[2] * 61) * .45
            part = -.0050 * math.exp(-((p[0] - .030) / .009) ** 2) * float(ss(p[2], .185, .215)) if hs != 'woman' else 0
            return (vol * (1 + .24 * lock) + part + .0030 * (noise[1, int(phi) % NC] - .5)) * (.30 + .70 * float(ss(p[2], .10, .19))) * (1.15 if phi < 50 else 1) * (float(ss(p[2], .176, .130)) if hidden and sp.get('ears', True) else 1)

        def colf(r, c, p):
            k = (.42 + 1.35 * noise[0, c]) * (.85 + .3 * noise[r, c]) * (.8 + .75 * float(ss(p[2], .13, .215)))       # strands, lighter on the crown
            q = base * k
            t = grey * float(ss(p[2], .15, .10))
            return q * (1 - t) + lin('#8d8780') * t
        # The hairline is never a clean curve: short locks reach over it.
        rough = 0 if hs == 'woman' else .0035
        m_field = lambda phi, p: p[2] - float(np.interp(phi, *zip(*line))) + rough * math.sin(phi * .62 + (2 if p[0] > 0 else 0))
        keep = None
        if hidden and sp.get('hair_cut'):
            keep = lambda r, c: sp['hair_cut'](P[r + 1, c][2] - .006)
        shell(m, P, m_field, thick, 'M_Hair', colf, off, keep)
    b = sp.get('beard')
    if b:
        bc = lin(sp.get('beard_col', sp['hair']))
        ln = {'short': .0055, 'full': .012, 'long': .020}[b]

        def bthick(phi, p):
            return ln * (.45 + .55 * float(ss(p[2], .06, .01))) * (.6 + .4 * float(ss(phi, 90, 40)))
        shell(m, P, beard_field(b), bthick, 'M_Hair', lambda r, c, p: bc * (.75 + .6 * noise[r, c]), off, soft=.010)
    if sp.get('moustache'):
        add_moustache(m, P, off, sp, sp['moustache'] == 'long')
    return P, off
