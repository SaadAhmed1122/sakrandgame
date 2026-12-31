"""Sindhi topi, turban, skull cap, police peaked cap."""
import math
import numpy as np
from meshkit import A, lin, ss
from clothes import head_ring

CHIN = 1.522
OFF = .012
H = {'Head': 1}


def ring(z, grow, n, dz=None, p=.92):
    w, f, b = head_ring(z, grow)
    out = []
    for c in range(n):
        a = 2 * math.pi * c / n
        s, k = math.sin(a), math.cos(a)
        zz = z + (dz(a) if dz else 0)
        out.append((w * math.copysign(abs(s) ** p, s), OFF - (f if k > 0 else b) * math.copysign(abs(k) ** p, k), CHIN + zz))
    return out


#: Pictures on the sheet T_Veh_TruckArt that a cap can wear: x, y, width, height of 2048 (scripts/blender/vehicles/art_cells.py).
BANDS = {'diamonds': (0, 1024, 1024, 128), 'flowers': (0, 1152, 1024, 128)}
STAR = (768, 1536, 256, 256)


def art_uv(cell, s, t):
    x, y, w, h = cell
    return (x + s * w) / 2048, 1 - (y + (1 - t) * h) / 2048


def topi(m, sp):
    """Round Sindhi cap: an embroidered band with an arched opening over the forehead, a star with little mirrors on the flat top."""
    n = 32
    band = BANDS[sp['topi']]

    def notch(a):
        k = abs(math.atan2(math.sin(a), math.cos(a)))
        return .030 * float(ss(k, .66, .10)) - .004 * float(ss(k, 1.2, 3.1))
    levels = [(.156, .0120, 1.0, .04), (.176, .0130, .72, .34), (.202, .0145, .25, .72), (.2260, .0165, 0, .96)]
    # a stiff straight band: every row has the outline of the head at one height
    rows = [[(x, y, z + CHIN + notch(2 * math.pi * c / n) * q) for c, (x, y, _) in enumerate(ring(.170, g, n))] for z, g, q, _ in levels]
    side = [[art_uv(band, c / n, t) for c in range(n + 1)] for *_, t in levels]
    ctr = A([0, OFF, CHIN + .236])
    top = [tuple(ctr + (A(p) - ctr) * A([.55, .55, .10])) for p in rows[-1]]
    m.grid(A(rows), 'M_Topi', True, side, w=[[H] * n] * len(rows))

    def star(r):
        return [art_uv(STAR, .5 + r * math.sin(2 * math.pi * c / n), .5 + r * math.cos(2 * math.pi * c / n)) for c in range(n + 1)]
    m.grid(A([rows[-1], top]), 'M_Topi', True, [star(.47), star(.26)], w=[[H] * n] * 2, out=(0, OFF, CHIN + .1))
    m.ngon(top, 'M_Topi', (1, 1, 1), (0, 0, 1), True, uv=star(.26)[:n], w=H)


def skullcap(m, sp):
    n = 16
    rows = [ring(z, g, n) for z, g in ((.166, .011), (.190, .0140), (.215, .0140))]
    ctr = A([0, OFF, CHIN + .236])
    rows.append([tuple(ctr + (A(p) - ctr) * A([.5, .5, .2])) for p in rows[-1]])
    base = lin(sp['skullcap'])
    m.grid(A(rows), 'M_ClothTrim', True, None, A([[base * (q if c % 2 else 1) for c in range(n)] for q in (.55, .8, .82, 1)]), w=[[H] * n] * 4)
    m.ngon(rows[-1], 'M_ClothTrim', base, (0, 0, 1), True, w=H)


def turban(m, sp):
    """Wound cloth: a bulged shell with diagonal creases and a hanging tail."""
    n = 18
    rng = np.random.default_rng(sp['seed'] + 31)
    ph = rng.random() * 6
    prof = [(.138, .004), (.148, .027), (.168, .042), (.189, .045), (.208, .041), (.226, .031)]
    rows, sh = [], []
    for i, (z, g) in enumerate(prof):
        row, q = [], []
        for c in range(n):
            a = 2 * math.pi * c / n
            crease = math.sin(i * 2.2 + 1.7 * math.sin(a + ph) + 2 * a)
            w, f, b = head_ring(min(z, .217), g + .0060 * crease * float(ss(i, 0, 2)))
            s, co = math.sin(a), math.cos(a)
            tilt = .010 * co + .007 * s
            row.append((w * math.copysign(abs(s) ** .95, s), OFF - (f if co > 0 else b + .006) * math.copysign(abs(co) ** .95, co), CHIN + z + tilt + (.012 * co if i < 3 else 0)))
            q.append(.88 + .34 * crease * (1 if i else 0) - (.40 if i == 0 else 0))
        rows.append(row)
        sh.append(q)
    ctr = A([0, OFF, CHIN + .243])
    rows.append([tuple(ctr + (A(p) - ctr) * A([.5, .5, .15])) for p in rows[-1]])
    sh.append([.8 + .25 * math.sin(6 * math.pi * c / n) for c in range(n)])
    base = lin(sp['turban'])
    m.grid(A(rows), 'M_ClothTrim', True, None, A(sh)[..., None] * base, w=[[H] * n] * len(rows))
    m.ngon(rows[-1], 'M_ClothTrim', base * .85, (0, 0, 1), True, w=H)
    tail = [[(-.062 + .033 * j, OFF + y + .006 * (j == 1), CHIN + z) for j in range(3)] for z, y in ((.165, .135), (.06, .134), (-.03, .128), (-.12, .150))]
    W = [[H] * 3, [H] * 3, [{'Neck': 1}] * 3, [{'Chest': 1}] * 3]
    m.grid(A(tail), 'M_ClothTrim', False, None, A([[.75, 1.05, .8]] * 4)[..., None] * base, w=W, out=(-.03, 0, 1.5))


def police_cap(m, sp):
    """Peaked cap: band, flared crown, visor, plain badge."""
    n = 18
    navy, band = lin('#1a2440'), lin('#0b0e18')
    rows = [ring(z, g, n, lambda a, q=q: q * math.cos(a)) for z, g, q in ((.158, .017, -.004), (.189, .0175, -.004), (.214, .040, .010), (.227, .041, .012))]
    ctr = A([0, OFF, CHIN + .240])
    rows.append([tuple(ctr + (A(p) - ctr) * A([.7, .7, .6])) for p in rows[-1]])
    m.grid(A(rows), 'M_ClothTrim', True, None, fcol=[[q] * n for q in (band, navy, navy * 1.15, navy * 1.1)], w=[[H] * n] * len(rows))
    m.ngon(rows[-1], 'M_ClothTrim', navy * 1.1, (0, 0, 1), True, w=H)
    A0 = [math.radians(d) for d in np.linspace(-62, 62, 8)]
    w, f, _ = head_ring(.158, .018)
    inner = [(w * math.sin(a), OFF - f * math.cos(a), CHIN + .160 - .004 * math.cos(a)) for a in A0]
    outer = [(x * 1.02, y - .050 * math.sin(math.pi * i / 7) ** .6, z - .024 * math.sin(math.pi * i / 7) ** .6) for i, (x, y, z) in enumerate(inner)]
    m.grid(A([inner, outer]), 'M_ClothTrim', False, None, lin('#0a0a0a'), w=[[H] * 8] * 2, out=(0, -.09, CHIN + .10))
    y = OFF - head_ring(.19, .030)[1] - .004
    pts = [(.0135 * math.sin(t) * (1 if i % 2 else .6), y - .006, CHIN + .202 + .0135 * math.cos(t) * (1 if i % 2 else .6)) for i, t in enumerate(np.arange(10) * math.pi / 5)]
    m.ngon(pts, 'M_ClothTrim', '#c9b26a', (0, -1, 0), w=H)
