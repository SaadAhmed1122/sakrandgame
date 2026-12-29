"""Things of the battle that are not weapons: loot, what a fighter wears, crates, parachutes and the aeroplane.

M_Cloth and M_VehPaint parts are near white: the game colours them per level through aInst.z (0xRRGGBB). Without a tint they are black.
WEAR_ models: origin at the head end of their bone in the resting body, so `bone matrix x rest position of the bone` places them."""
import math

from arms import BLACK, GREY, OLIVE, STEEL, slab
from kit import DK, FA, ME, PL, W, A, Mesh, lin, quad, rot

CL, PT, GL = 'M_Cloth', 'M_VehPaint', 'M_Glass'
HEAD, CHEST = A([0, .012, 1.545]), A([0, .01, 1.22])          # rig.py: BONES['Head'], BONES['Chest']
GREEN, WHITE = '#2f8f57', '#f1efe8'


def far(rows):
    lo = Mesh()
    for c, s, mat, col in rows:
        lo.box(c, s, mat, col)
    return lo


def plus(m, c, r, col, y=None, w=.32):
    """Plus sign for first aid, green or white: lies on top (y None) or stands on the front side."""
    for a, b in ((r, r * w), (r * w, r)):
        if y is None:
            quad(m, [(c[0] - a, c[1] - b, c[2]), (c[0] + a, c[1] - b, c[2]), (c[0] + a, c[1] + b, c[2]), (c[0] - a, c[1] + b, c[2])], PL, col, normal=(0, 0, 1))
        else:
            quad(m, [(c[0] - a, y, c[2] - b), (c[0] + a, y, c[2] - b), (c[0] + a, y, c[2] + b), (c[0] - a, y, c[2] + b)], PL, col, normal=(0, -1, 0))


def bandage():
    m = Mesh()
    m.tube([(-.045, 0, .036), (.045, 0, .036)], .036, 8, FA, WHITE)
    for s in (-1, 1):
        m.ngon([(s * .0455, .014 * math.cos(k * math.pi / 2), .036 + .014 * math.sin(k * math.pi / 2)) for k in range(4)], FA, '#b9b4a6', (s, 0, 0))
    m.grid([[(-.045, -.020, .006), (.045, -.020, .006)], [(-.045, -.095, .004), (.045, -.110, .004)]], FA, False, None, '#dcd8cc', out=(0, -.05, -1), smooth=False)
    return m, far([((0, 0, .036), (.09, .06, .07), FA, WHITE)]), []


def case(size, body, sign, bag=False):
    x, y, z = size
    m = Mesh()
    m.box((0, 0, z / 2), size, FA if bag else PL, body, taper=.94)
    m.box((0, 0, z * .62), (x * 1.01, y * 1.01, z * .05), PL, STEEL, skip='zZ')
    m.tube([(-x * .2, 0, z), (-x * .16, 0, z + .035), (x * .16, 0, z + .035), (x * .2, 0, z)], .008, 4, PL, BLACK, False)
    plus(m, (0, -y * .22, z + .002), y * .22, sign)
    plus(m, (0, 0, z * .40), z * .26, sign, -y / 2 - .002)
    return m


def first_aid():
    return case((.24, .16, .11), WHITE, GREEN), far([((0, 0, .055), (.24, .16, .11), PL, WHITE), ((0, 0, .112), (.06, .06, .004), PL, GREEN)]), []


def med_kit():
    m = case((.40, .24, .20), GREEN, WHITE, True)
    for s in (-1, 1):
        m.box((s * .215, 0, .075), (.035, .16, .12), FA, '#256f45', skip='z', taper=.9)
    return m, far([((0, 0, .10), (.44, .24, .20), FA, GREEN), ((0, 0, .202), (.10, .10, .004), PL, WHITE)]), []


def drink():
    m = Mesh()
    m.lathe([(.026, 0), (.034, .010), (.034, .045), (.034, .088), (.034, .122), (.026, .132), (0, .130)], 8, PL, '#ffffff', cols=['#c9ced2', '#e08a1e', '#f4e6c0', '#e08a1e', '#c9ced2', '#a9afb4'])
    return m, far([((0, 0, .066), (.06, .06, .132), PL, '#e08a1e')]), []


def chai():
    """Small flask with its cup on top."""
    m = Mesh()
    m.lathe([(.036, 0), (.040, .008), (.040, .060), (.040, .085), (.040, .150), (.030, .166), (.031, .200), (0, .204)], 8, PL, '#ffffff', cols=['#4a4d52', '#a3342b', '#e7c46a', '#a3342b', '#8f959a', '#c4c9cc', '#d9dde0'])
    return m, far([((0, 0, .10), (.07, .07, .20), PL, '#a3342b')]), []


def ammo(size, body, tip, long, n):
    """Open box with rounds standing in it."""
    x, y, z = size
    m = Mesh()
    m.box((0, 0, z / 2), size, PL, body, skip='Z')
    quad(m, [(-x / 2, -y / 2, z), (x / 2, -y / 2, z), (x / 2, y / 2, z), (-x / 2, y / 2, z)], DK, (1, 1, 1), normal=(0, 0, 1))
    m.box((0, -y / 2 - .001, z * .5), (x * .7, .004, z * .4), PL, '#e8dfc6', skip='xXzZY')
    r = min(x / n * .36, .016)
    for k in range(n):
        c = (-x / 2 + x / n * (k + .5), 0, z)
        m.cyl(c, (c[0], c[1], z + long), r, 5, ME, tip, r2=r * (.45 if long < .05 else .95), caps=False)
        m.ngon([(c[0] + r * (.45 if long < .05 else .95) * math.cos(1.2566 * i), r * (.45 if long < .05 else .95) * math.sin(1.2566 * i), z + long) for i in range(5)], ME, lin(tip) * 1.1, (0, 0, 1))
    return m, far([((0, 0, z / 2), size, PL, body), ((0, 0, z + long * .4), (x * .8, r * 2, long * .8), ME, tip)]), []


def scope(length, r, col):
    """Foot of the mount is the origin, so the model also fits on FX_Scope of a weapon. Looks along -Y."""
    m, z = Mesh(), .026 + r
    a, b = length / 2, r * .62
    rows = [(a, r * .92), (a * .55, r * .92), (a * .40, b), (-a * .30, b), (-a * .55, r), (-a, r)]
    m.tube([(0, y, z) for y, _ in rows], [q for _, q in rows], 7, PL, col, False)
    for y, q, s in ((a, r * .92, 1), (-a, r, -1)):
        m.ngon([(q * math.cos(2 * math.pi * k / 7), y, z + q * math.sin(2 * math.pi * k / 7)) for k in range(7)], GL, (1, 1, 1), (0, s, 0))
    m.box((0, .005, z / 2), (.014, length * .42, z), ME, BLACK, skip='z')
    m.box((0, 0, z + b + .004), (.014, .014, .014), ME, GREY, skip='z')
    return m, far([((0, 0, z), (r * 1.7, length, r * 1.7), PL, col)]), []


def muzzle():
    m = Mesh()
    m.tube([(0, .075, .020), (0, .068, .020), (0, -.068, .020), (0, -.075, .020)], [.015, .020, .020, .015], 7, ME, STEEL)
    for y in (-.045, -.015, .015):
        m.tube([(0, y + .006, .020), (0, y - .006, .020)], .0212, 7, ME, BLACK, False)
    return m, far([((0, 0, .02), (.036, .15, .036), ME, STEEL)]), []


def magazine():
    m = Mesh()
    slab(m, [(.040, .000), (.045, .110), (.030, .200), (-.020, .200), (-.012, .110), (-.022, .000)], .014, ME, STEEL)
    m.box((0, .008, .012), (.034, .072, .024), PL, BLACK)
    m.box((0, .005, .206), (.014, .040, .012), ME, '#c79a45', skip='z')
    return m, far([((0, .008, .10), (.028, .058, .20), ME, STEEL)]), []


# ---- what a fighter wears ----
def dome(m, c, n, rx, ry, rows, mat, col):
    """rows: (share of the radius, height above c in front, the same at the back)."""
    P = []
    for q, zf, zb in rows:
        P.append([(c[0] + q * rx * math.sin(2 * math.pi * k / n), c[1] - q * ry * math.cos(2 * math.pi * k / n), c[2] + zf + (zb - zf) * (1 - math.cos(2 * math.pi * k / n)) / 2) for k in range(n)])
    b = lin(col)
    m.grid(P, mat, True, None, A([[b * s] * n for s in (.72, .86, 1.0, 1.06, 1.1)[:len(rows)]]))
    return P


def helmet(c, n, straps=True):
    """Shell from above the brow to the nape. c is the middle of the head at the height of the brow."""
    m = Mesh()
    P = dome(m, c, n, .119, .137, ((1.03, .008, -.062), (1.0, .040, .000), (.84, .092, .078), (.48, .132, .126), (.0, .146, .146)), PT, '#e9e9e4')
    b = lin(BLACK)
    rim = [[(c[0] + (x - c[0]) * q, c[1] + (y - c[1]) * q, z + dz) for x, y, z in P[0]] for q, dz in ((.86, .004), (1.05, -.006), (1.05, .008), (1.0, .012))]
    m.grid(rim[0 if straps else 1:], PL, True, None, b, smooth=False)
    if straps:
        for s in (-1, 1):
            m.tube([(s * .108, c[1] - .015, c[2] - .015), (s * .092, c[1] - .035, c[2] - .095), (s * .012, c[1] - .098, c[2] - .148)], .006, 3, FA, OLIVE, False)
    return m


def wear_helmet():
    m = helmet(A([0, .010, 1.668]) - HEAD, 10)
    return m, far([((0, 0, .180), (.215, .250, .150), PT, '#d9d9d4')]), []


def ring(z, rx, y0, y1, n, power=.72):
    out = []
    for k in range(n):
        a = 2 * math.pi * (k + .5) / n
        c, s = math.cos(a), math.sin(a)
        out.append((rx * math.copysign(abs(c) ** power, c), (y1 if s > 0 else -y0) * math.copysign(abs(s) ** power, s), z))
    return out


def vest_body(m, n, dz=0.0):
    """Ring around the ribs, plates above it in front and behind, two shoulder straps."""
    rows = [ring(z + dz, rx, y0, y1, n) for z, rx, y0, y1 in ((1.035, .206, -.158, .156), (1.13, .210, -.160, .158), (1.285, .206, -.154, .160))]
    m.grid(rows, CL, True, None, A([[lin('#e6e4dc') * q] * n for q in (.62, .92, 1.0)]))
    for y, y2, s in ((-.146, -.108, -1), (.152, .150, 1)):                                   # upper plates
        lo, hi = [(-.150, y, 1.275 + dz), (.150, y, 1.275 + dz)], [(-.112, y2, 1.425 + dz), (.112, y2, 1.425 + dz)]
        m.grid([lo, hi], CL, False, None, '#e6e4dc', out=(0, 0, 1.33 + dz), smooth=False)
    for s in (-1, 1):
        pts = [(s * .088, -.106, 1.415), (s * .092, -.055, 1.490), (s * .092, .050, 1.496), (s * .088, .150, 1.415)]
        m.grid([[(x + dx, y, z + dz) for dx in (-.026, .026)] for x, y, z in pts], CL, False, None, '#a9a79f', out=(s * .09, .03, 1.38 + dz))


def pouches(m, y, z, dz=0.0):
    for x in (-.090, 0, .090):
        m.box((x, y - .014, z + dz), (.074, .036, .105), CL, '#bdbbb2', skip='Y', taper=.94)
        m.box((x, y - .034, z + .034 + dz), (.078, .008, .040), CL, '#8f8d86', skip='Yz')


def shifted(m, by):
    m.V = [(x - by[0], y - by[1], z - by[2]) for x, y, z in m.V]
    return m


def wear_vest():
    m = Mesh()
    vest_body(m, 12)
    pouches(m, -.155, 1.115)
    lo = far([((0, 0, 1.17), (.40, .31, .27), CL, '#d2d0c8'), ((0, .02, 1.36), (.23, .27, .13), CL, '#d2d0c8')])
    return shifted(m, CHEST), shifted(lo, CHEST), []


def bag(m, y, z0, z1, w, d):
    """Rucksack that hangs behind y; the front of the wearer is -Y."""
    h = z1 - z0
    rows = []
    for q, ww, dd in ((0, .80, .72), (.12, 1.0, 1.0), (.72, .96, .92), (.94, .82, .70), (1.0, .60, .44)):
        k = w / 2 * ww
        rows.append([(-k, y, z0 + q * h), (-k, y + d * dd * .66, z0 + q * h), (-k * .66, y + d * dd, z0 + q * h), (k * .66, y + d * dd, z0 + q * h), (k, y + d * dd * .66, z0 + q * h), (k, y, z0 + q * h)])
    m.grid(rows, CL, True, None, A([[lin('#e6e4dc') * q] * 6 for q in (.55, .85, 1, 1.05, 1.08)]))
    m.ngon(rows[0], CL, '#8a8880', (0, 0, -1))
    m.ngon(rows[-1], CL, '#e6e4dc', (0, 0, 1))
    m.box((0, y + d * 1.0 + .018, z0 + h * .34), (w * .60, .046, h * .36), CL, '#c3c1b8', skip='y', taper=.92)
    for s in (-1, 1):
        m.box((s * w * .24, y + d * .955, z0 + h * .62), (.022, .016, h * .20), PL, BLACK, skip='yzZ')


def wear_pack():
    m = Mesh()
    bag(m, .135, 1.035, 1.455, .310, .150)
    m.tube([(-.13, .215, 1.485), (.13, .215, 1.485)], .040, 6, FA, OLIVE)                    # rolled mat
    for s in (-1, 1):
        pts = [(s * .105, .150, 1.430), (s * .110, .055, 1.500), (s * .112, -.060, 1.482), (s * .122, -.126, 1.380), (s * .150, -.150, 1.230), (s * .205, -.050, 1.120), (s * .150, .150, 1.080)]
        m.tube(pts, .019, 3, CL, '#8f8d86', False)
    lo = far([((0, .235, 1.245), (.30, .15, .42), CL, '#d2d0c8'), ((0, .235, 1.49), (.27, .075, .075), FA, OLIVE)])
    return shifted(m, CHEST), shifted(lo, CHEST), []


def item_helmet():
    return helmet((0, 0, .064), 8, False), far([((0, 0, .10), (.23, .26, .17), PT, '#d9d9d4')]), []


def item_vest():
    """Lies on its back on the ground."""
    m = Mesh()
    slab(m, [(.235, .000), (.235, .080), (-.235, .080), (-.235, .000)], .190, CL, '#d2d0c8')
    for s in (-1, 1):
        m.box((s * .105, .275, .045), (.060, .10, .040), CL, '#a9a79f', skip='z')
        m.box((s * .100, -.110, .098), (.150, .130, .036), CL, '#bdbbb2', skip='z', taper=.92)
        m.box((s * .197, -.06, .040), (.018, .20, .060), CL, '#8f8d86', skip='z')
    m.box((0, .110, .086), (.240, .160, .012), CL, '#e6e4dc', skip='z')
    return m, far([((0, 0, .05), (.40, .52, .10), CL, '#d2d0c8')]), []


def item_pack():
    m = Mesh()
    bag(m, -.09, 0, .42, .30, .16)
    P = [(-.15, -.0895), (.15, -.0895)]
    quad(m, [(x, y, z) for z in (.03, .39) for x, y in (P if z < .1 else P[::-1])], CL, '#a9a79f', normal=(0, -1, 0))
    for s in (-1, 1):
        m.tube([(s * .09, -.09, .38), (s * .10, -.135, .24), (s * .11, -.09, .06)], .013, 3, CL, '#8f8d86', False)
    return m, far([((0, 0, .21), (.30, .20, .42), CL, '#d2d0c8')]), []


# ---- crates, parachutes, aeroplane ----
def supply_crate():
    """1.5 m freight crate: ribbed sides, corner posts, two webbing belts, ring on top."""
    m, blue, pale = Mesh(), '#3d6f8e', '#d9d3c2'
    m.box((0, 0, .72), (1.40, 1.40, 1.16), ME, blue, skip='z')
    for x in (-.70, .70):
        for y in (-.70, .70):
            m.box((x, y, .72), (.13, .13, 1.30), ME, pale, skip='zZ')
            m.box((x, y, 1.38), (.17, .17, .07), ME, BLACK, skip='z')
    for x in (-.48, .48):
        m.box((x, 0, .07), (.16, 1.50, .14), W, '#a98a5e', skip='z')
    for y in (-1, 1):
        for x in (-.26, .26):                                                    # webbing, both sides and the top
            quad(m, [(x - .05, y * .706, .14), (x + .05, y * .706, .14), (x + .05, y * .706, 1.30), (x - .05, y * .706, 1.30)], FA, '#e0852c', normal=(0, y, 0))
        quad(m, [(y * .706, -.42, .50), (y * .706, .42, .50), (y * .706, .42, .98), (y * .706, -.42, .98)], PL, pale, normal=(y, 0, 0))
        m.box((0, y * .72, .92), (.30, .03, .05), ME, BLACK, skip='Y' if y < 0 else 'y')
    for x in (-.26, .26):
        quad(m, [(x - .05, -.70, 1.306), (x + .05, -.70, 1.306), (x + .05, .70, 1.306), (x - .05, .70, 1.306)], FA, '#e0852c', normal=(0, 0, 1))
    m.box((0, 0, 1.33), (.26, .26, .06), ME, BLACK, skip='z')
    return m, far([((0, 0, .70), (1.46, 1.46, 1.32), ME, blue), ((0, 0, .72), (1.48, .62, 1.36), FA, '#b98a55')]), []


def lines(m, pairs, r=.012, col='#d8d4c8'):
    for a, b in pairs:
        m.tube([a, b], r, 3, FA, col, False)


def both_sides(m, rows, cols, n):
    """Thin cloth seen from above and from below."""
    fc = [[lin(cols[k % len(cols)]) for k in range(n)] for _ in range(len(rows) - 1)]
    m.grid(rows, FA, True, None, fcol=fc)
    m.grid([[(x * .995, y * .995, z - .02) for x, y, z in r] for r in rows], FA, True, None, fcol=[[c * .55 for c in q] for q in fc], out=(0, 0, 60))


def supply_chute():
    """Round canopy. Same origin as SUPPLY_crate: the lines end at its four top corners."""
    m, n = Mesh(), 12
    rows = [[(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for k in range(n)] for r, z in ((2.55, 5.10), (2.60, 5.55), (1.75, 6.55), (.28, 6.95))]
    both_sides(m, rows, ('#e0852c', '#efe9dc'), n)
    ends = [(x, y, 1.40) for x, y in ((.70, .70), (-.70, .70), (-.70, -.70), (.70, -.70))]
    lines(m, [(rows[0][k], ends[(k // 3) % 4]) for k in range(1, n, 1) if k % 3 != 0] + [(rows[0][k], ends[k // 3]) for k in (0,)], .014)
    lo = Mesh()
    P = [[(r * math.cos(math.pi * k / 3), r * math.sin(math.pi * k / 3), z) for k in range(6)] for r, z in ((2.6, 5.2), (1.7, 6.55), (0, 6.95))]
    both_sides(lo, P, ('#e0852c', '#efe9dc'), 6)
    return m, lo, []


def person_chute():
    """Curved wing with cells, flies towards -Y. Origin as for a person: feet; the lines end in the hands of the clip `chute`."""
    m, n = Mesh(), 9
    cols = ['#2f7f86', '#efe9dc', '#2f7f86', '#d2a53c', '#efe9dc', '#d2a53c', '#2f7f86', '#efe9dc', '#2f7f86']
    span, prof = [], ((-1.15, .02), (-.85, .30), (1.15, .06), (-.95, -.04))
    for i in range(n + 1):
        a = math.radians(-47 + 94 * i / n)
        q = 1 - .16 * abs(2 * i / n - 1) ** 2
        span.append([((4.1 + h) * math.sin(a), y * q, 1.75 + (4.1 + h) * math.cos(a)) for y, h in prof])
    fc = [[lin(cols[i]) * s for s in (1.05, 1.0, .55, .35)] for i in range(n)]
    m.grid(span, FA, True, None, fcol=fc, smooth=False)
    for r, s in ((0, -1), (-1, 1)):
        m.ngon(span[r], FA, cols[0], (s, 0, -.6))
    hand = lambda s: (s * .240, -.10, 1.91)
    lines(m, [(span[i][j], hand(-1 if i < n / 2 else 1)) for i in (0, 2, 4, 5, 7, 9) for j in (3, 2)], .009)
    lo = Mesh()
    lo.grid([span[i] for i in (0, 3, 6, 9)], FA, True, None, fcol=[[lin(c) * s for s in (1.05, 1.0, .55, .35)] for c in ('#2f7f86', '#d2a53c', '#2f7f86')], smooth=False)
    return m, lo, []


def fallen_box():
    """What is left of a fighter: a wooden chest with the lid a little open."""
    m = Mesh()
    m.box((0, 0, .17), (.72, .44, .34), W, '#9a7a52', skip='z')
    m.box((0, .015, .375), (.74, .46, .05), W, '#b7925f', rot('x', -7))
    for x in (-.25, .25):
        m.box((x, 0, .17), (.05, .46, .345), ME, STEEL, skip='zZ')
    m.box((0, -.232, .27), (.09, .022, .08), ME, '#c79a45', skip='Y')
    for s in (-1, 1):
        m.box((s * .375, 0, .22), (.03, .16, .035), ME, BLACK, skip='x' if s > 0 else 'X')
    return m, far([((0, 0, .195), (.74, .46, .39), W, '#a08058')]), []


def oval(y, z, w, h, n):
    return [(w * math.cos(2 * math.pi * (k + .5) / n), y, z + h * math.sin(2 * math.pi * (k + .5) / n)) for k in range(n)]


def foil(m, root, tip, col):
    """Wing or fin between two sections: (leading edge, trailing edge, half thickness, up vector)."""
    rows = []
    for (a, b, t, up) in (root, tip):
        a, b, u = A(a, float), A(b, float), A(up, float)
        rows.append([a, a + (b - a) * .3 + u * t, b, a + (b - a) * .3 - u * t])
    m.grid(rows, ME, True, None, A([[lin(col) * s for s in (1, 1.1, 1, .7)]] * 2), smooth=False)
    m.ngon(rows[1], ME, col, rows[1][0] - rows[0][0])


FUSELAGE = [(-10.6, 2.05, .25, .25), (-10.0, 2.05, .85, .80), (-8.6, 2.15, 1.45, 1.40), (-6.8, 2.10, 1.70, 1.85), (3.0, 2.10, 1.70, 1.85), (7.2, 2.75, 1.25, 1.25), (10.4, 3.45, .45, .50)]


def roof(x, y):
    """A point just above the skin of the nose."""
    (ya, za, wa, ha), (yb, zb, wb, hb) = FUSELAGE[1:3]
    t = (y - ya) / (yb - ya)
    w, h = wa + (wb - wa) * t, ha + (hb - ha) * t
    return x, y, za + (zb - za) * t + h * math.sqrt(max(0, 1 - (x / w) ** 2)) + .045


def plane_mesh(n, near):
    m, pale, trim = Mesh(), '#c9ccc6', '#6f8790'
    rows = [oval(*r, n) for r in FUSELAGE]
    m.grid(rows, ME, True, None, A([[lin(pale) * (.62 + .5 * (math.sin(2 * math.pi * (k + .5) / n) * .5 + .5)) for k in range(n)] for _ in rows]))
    for r, s in ((0, -1), (-1, 1)):
        m.ngon(rows[r], ME, pale, (0, s, 0))
    for s in (-1, 1):
        foil(m, ((s * 1.0, -3.2, 3.95), (s * 1.0, .60, 3.85), .26, (0, 0, 1)), ((s * 12.0, -2.2, 4.25), (s * 12.0, .10, 4.20), .10, (0, 0, 1)), pale)
        foil(m, ((s * .3, 7.9, 3.75), (s * .3, 10.4, 3.75), .11, (0, 0, 1)), ((s * 4.4, 8.9, 3.95), (s * 4.4, 10.5, 3.95), .05, (0, 0, 1)), pale)
        for x in ((3.7, 7.3) if near else (5.5,)):
            z = 3.72 + x * .025
            eng = [oval(y, z, w, w, 7 if near else 4) for y, w in ((-4.9, .34), (-4.4, .52), (-2.6, .48), (-.9, .16))]
            for r in eng:
                for i, p in enumerate(r):
                    r[i] = (p[0] + s * x, p[1], p[2])
            m.grid(eng, ME, True, None, trim)
            m.ngon(eng[0], ME, BLACK, (0, -1, 0))
            if near:
                for k in range(4):
                    d = A([math.cos(k * math.pi / 2 + .5), 0, math.sin(k * math.pi / 2 + .5)])
                    t = A([-d[2], .35, d[0]])
                    c = A([s * x, -5.0, z])
                    q = [c + d * .15 - t * .08, c + d * 1.75 - t * .12, c + d * 1.75 + t * .12, c + d * .15 + t * .08]
                    for nn in (-1, 1):
                        quad(m, [p + A([0, nn * .004, 0]) for p in q], PL, BLACK, normal=(0, nn, 0))
        if near:                                                                 # wheel fairings and side windows
            m.box((s * 1.62, .3, .72), (.75, 4.2, .95), ME, trim, taper=.8)
            for y in (-5.2, -3.6, -2.0, 1.6):
                quad(m, [(s * 1.69, y, 2.35), (s * 1.69, y + .42, 2.35), (s * 1.62, y + .42, 2.78), (s * 1.62, y, 2.78)], DK, (.8, .9, 1), normal=(s, 0, 0))
    foil(m, ((0, 6.6, 3.2), (0, 10.5, 3.6), .15, (1, 0, 0)), ((0, 9.2, 7.6), (0, 10.9, 7.6), .06, (1, 0, 0)), trim)
    if near:
        for x0, x1 in ((-.70, -.27), (-.22, .22), (.27, .70)):                   # cockpit
            quad(m, [roof(x0, -9.72), roof(x1, -9.72), roof(x1 * 1.25, -8.95), roof(x0 * 1.25, -8.95)], GL, (1, 1, 1), normal=(0, -1, 1))
        quad(m, [(-1.05, 3.6, .33), (1.05, 3.6, .33), (.80, 7.0, 1.42), (-.80, 7.0, 1.42)], ME, trim, normal=(0, .3, -1))   # ramp
    return m


def plane():
    return plane_mesh(12, True), plane_mesh(6, False), []


BATTLE_PROPS = {
    'ITEM_bandage': bandage, 'ITEM_first_aid': first_aid, 'ITEM_med_kit': med_kit, 'ITEM_drink': drink, 'ITEM_chai': chai,
    'ITEM_ammo_light': lambda: ammo((.13, .07, .07), '#8d6d3c', '#c79a45', .018, 5), 'ITEM_ammo_heavy': lambda: ammo((.16, .09, .09), '#56683f', '#c98a4a', .030, 5),
    'ITEM_ammo_shell': lambda: ammo((.15, .08, .07), '#3f4d70', '#b23a2a', .050, 4), 'ITEM_ammo_long': lambda: ammo((.15, .09, .11), '#5a4a63', '#d6b25c', .046, 4),
    'ITEM_scope2': lambda: scope(.13, .024, BLACK), 'ITEM_scope4': lambda: scope(.25, .029, STEEL), 'ITEM_muzzle': muzzle, 'ITEM_magazine': magazine,
    'ITEM_helmet': item_helmet, 'ITEM_vest': item_vest, 'ITEM_pack': item_pack, 'WEAR_helmet': wear_helmet, 'WEAR_vest': wear_vest, 'WEAR_pack': wear_pack,
    'SUPPLY_crate': supply_crate, 'SUPPLY_chute': supply_chute, 'PERSON_chute': person_chute, 'FALLEN_box': fallen_box, 'PLANE': plane}
BATTLE_LIMIT = {**{n: 180 if n.startswith('WEAR') else 120 for n in BATTLE_PROPS}, 'SUPPLY_crate': 220, 'SUPPLY_chute': 260, 'PERSON_chute': 260, 'FALLEN_box': 80, 'PLANE': 700}
BATTLE_FAR = {'PLANE': 220}
