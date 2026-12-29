"""Weapons and throwables of the battle. Generic, invented designs: no maker, no marks, no copy of a known model.

Weapon frame: origin in the middle of the pistol grip, barrel along -Y, up +Z. The left palm lies under the fore-end at y = -0.30.
POINTS holds muzzle, sight line, fore-end and magazine of every weapon; build.py writes them as FX_ empties."""
import math

from kit import DK, ME, PL, RB, W, Mesh, lin, quad

BLACK, STEEL, GREY, TAN, OLIVE, WALNUT = '#34373b', '#5c6167', '#7d838a', '#a08a62', '#66704c', '#8a5a36'
BORE = .055
FORE = (0, -.30, .017)                      # underside of every fore-end, where the left palm lies


def slab(m, outline, w, mat, col, x=0.0, top=1.15, low=.72):
    """Side outline [(y, z)...] with thickness 2w; lighter above, darker below."""
    base, zs = lin(col), [z for _, z in outline]
    lo, hi = min(zs), max(zs) - min(zs) or 1
    shade = [base * (low + (top - low) * (z - lo) / hi) for _, z in outline]
    sides = [[(x + s * w, y, z) for y, z in outline] for s in (-1, 1)]
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1]))
    n = len(outline)
    F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    if area < 0:
        F = [f[::-1] for f in F]
    m.add(sides[0] + sides[1], F, mat, None, shade + shade, None, False)
    for s, ring in zip((-1, 1), sides):
        m.ngon(ring, mat, (1, 1, 1), (s, 0, 0))
        flip = tuple(map(float, ring[0])) != m.V[-n]
        m.C[-1] = [tuple(c) for c in (shade[::-1] if flip else shade)]


def pipe(m, y0, y1, r, col, z=BORE, n=6, mat=ME, r2=None, cap=True):
    """Tube along the barrel from y0 (back) to y1 (front), closed in front."""
    m.tube([(0, y0, z), (0, y1, z)], [r, r2 or r], n, mat, col, False)
    if cap:
        q = r2 or r
        ring = [(q * math.cos(2 * math.pi * k / n), y1, z + q * math.sin(2 * math.pi * k / n)) for k in range(n)]
        m.ngon(ring, mat, lin(col) * .45, (0, -1, 0))


def grip(m, col, mat=PL):
    slab(m, [(.016, .024), (-.022, .024), (-.010, -.080), (.034, -.086)], .015, mat, col)
    m.box((0, -.062, -.022), (.007, .058, .005), ME, BLACK, skip='yY')           # trigger guard and trigger
    m.box((0, -.090, .000), (.007, .005, .044), ME, BLACK, skip='zZ')
    m.box((0, -.044, .004), (.005, .006, .030), ME, STEEL, skip='zZ')


def sights(m, back, front, z, foot, foot2, col=BLACK):
    """Rear and front sight, each standing on the part whose top is at foot and foot2."""
    m.box((0, back, (z + foot) / 2), (.018, .008, z - foot), ME, col, skip='z')
    m.box((0, front, (z + foot2) / 2), (.006, .009, z - foot2), ME, col, skip='z')


def far(rows):
    lo = Mesh()
    for y0, y1, z0, z1, w, mat, col in rows:
        lo.box((0, (y0 + y1) / 2, (z0 + z1) / 2), (w, abs(y1 - y0), z1 - z0), mat, col)
    return lo


def pistol():
    """Large sidearm with a barrel shroud, so that the left hand has a place on it."""
    m = Mesh()
    grip(m, BLACK)
    slab(m, [(.050, .030), (.050, .078), (-.170, .078), (-.170, .020), (.020, .020)], .015, ME, STEEL)
    slab(m, [(.054, .074), (.044, .094), (-.160, .094), (-.170, .074)], .012, ME, BLACK)
    slab(m, [(-.165, .074), (-.345, .070), (-.345, .024), (-.330, .017), (-.165, .017)], .017, PL, TAN)
    pipe(m, -.345, -.385, .0095, BLACK, .052)
    slab(m, [(.030, -.080), (-.012, -.074), (-.014, -.094), (.034, -.100)], .017, PL, STEEL)
    sights(m, .035, -.325, .104, .090, .066)
    return m, far([(.05, -.17, .02, .092, .03, ME, BLACK), (-.17, -.37, .02, .072, .034, PL, TAN), (.03, -.02, -.095, .03, .03, PL, BLACK)]), []


def smg():
    m = Mesh()
    grip(m, BLACK)
    slab(m, [(.080, .022), (.080, .084), (-.200, .084), (-.200, .018)], .019, PL, OLIVE)
    slab(m, [(-.200, .080), (-.345, .076), (-.345, .024), (-.335, .017), (-.200, .017)], .021, PL, BLACK)
    pipe(m, -.345, -.425, .012, STEEL, r2=.012)
    pipe(m, -.385, -.415, .017, BLACK)
    slab(m, [(-.092, .022), (-.128, .022), (-.138, -.165), (-.102, -.168)], .013, ME, STEEL)
    for z in (.070, .034):                                                       # folding wire stock
        m.tube([(0, .075, z), (0, .225, z - .012)], .006, 4, ME, STEEL, False)
    slab(m, [(.222, .078), (.222, -.020), (.236, -.024), (.236, .080)], .014, RB, BLACK)
    m.box((.021, -.02, .064), (.006, .10, .014), DK, '#ffffff', skip='x')
    sights(m, .055, -.325, .108, .082, .074)
    return m, far([(.08, -.20, .02, .084, .038, PL, OLIVE), (-.20, -.41, .02, .078, .04, PL, BLACK), (-.095, -.135, -.165, .02, .026, ME, STEEL), (.236, .08, .02, .07, .02, ME, BLACK), (.03, -.015, -.085, .02, .028, PL, BLACK)]), []


def rifle():
    m = Mesh()
    grip(m, BLACK)
    slab(m, [(.075, .022), (.075, .084), (-.185, .084), (-.185, .020)], .019, ME, BLACK)
    slab(m, [(.070, .078), (.070, .034), (.130, .022), (.238, -.040), (.238, .076)], .016, W, WALNUT)
    slab(m, [(.238, -.044), (.238, .079), (.252, .076), (.252, -.042)], .018, RB, BLACK)
    slab(m, [(-.185, .082), (-.430, .078), (-.430, .026), (-.415, .017), (-.185, .017)], .023, W, WALNUT)
    pipe(m, -.430, -.620, .010, STEEL)
    pipe(m, -.575, -.620, .015, BLACK)
    slab(m, [(-.078, .022), (-.136, .022), (-.150, -.075), (-.176, -.160), (-.124, -.176), (-.094, -.080)], .013, ME, STEEL)
    pipe(m, -.400, -.520, .007, BLACK, .080, 4)
    m.box((.021, -.03, .062), (.006, .09, .014), DK, '#ffffff', skip='x')
    m.box((-.026, -.075, .066), (.018, .012, .010), ME, STEEL, skip='X')
    sights(m, .030, -.530, .112, .082, .060)
    return m, far([(.075, -.185, .02, .084, .038, ME, BLACK), (.25, .07, -.012, .074, .032, W, WALNUT), (-.185, -.43, .02, .08, .045, W, WALNUT), (-.43, -.62, .044, .068, .022, ME, STEEL), (-.09, -.15, -.165, .02, .026, ME, STEEL)]), []


def carbine():
    m = Mesh()
    grip(m, OLIVE)
    slab(m, [(.070, .024), (.085, .082), (-.180, .082), (-.180, .020)], .019, ME, STEEL)
    m.box((0, -.055, .089), (.016, .250, .014), ME, BLACK, skip='z')             # rail
    pipe(m, .075, .155, .014, BLACK, .058)
    slab(m, [(.140, .080), (.140, .030), (.160, .012), (.225, -.030), (.236, .078)], .016, PL, OLIVE)
    slab(m, [(-.180, .080), (-.390, .076), (-.390, .026), (-.378, .017), (-.180, .017)], .022, PL, OLIVE)
    for y in (-.23, -.29, -.35):                                                 # cooling slots
        for s in (-1, 1):
            quad(m, [(s * .0226, y - .018, .046), (s * .0226, y + .018, .046), (s * .0226, y + .018, .058), (s * .0226, y - .018, .058)], DK, (.6, .6, .6), normal=(s, 0, 0))
    pipe(m, -.390, -.520, .010, BLACK)
    pipe(m, -.485, -.520, .0145, STEEL)
    slab(m, [(-.080, .022), (-.134, .022), (-.146, -.135), (-.092, -.142)], .012, PL, BLACK)
    sights(m, .045, -.375, .114, .094, .074)
    return m, far([(.08, -.18, .02, .092, .038, ME, STEEL), (.235, .08, .0, .076, .03, PL, OLIVE), (-.18, -.39, .02, .078, .044, PL, OLIVE), (-.39, -.52, .044, .066, .022, ME, BLACK), (-.085, -.14, -.135, .02, .024, PL, BLACK)]), []


def shotgun():
    m = Mesh()
    grip(m, WALNUT, W)
    slab(m, [(.060, .020), (.080, .078), (-.190, .078), (-.190, .016)], .020, ME, STEEL)
    slab(m, [(.065, .074), (.060, .024), (.120, .010), (.232, -.052), (.232, .062)], .017, W, WALNUT)
    slab(m, [(.232, -.055), (.232, .065), (.248, .062), (.248, -.053)], .019, RB, '#8a3b2c')
    pipe(m, -.190, -.600, .0135, BLACK, .062, 7)
    pipe(m, -.190, -.500, .0115, STEEL, .034)
    m.tube([(0, -.225, .034), (0, -.235, .034), (0, -.375, .034), (0, -.385, .034)], [.014, .021, .021, .014], 7, W, WALNUT, True, False)   # pump
    m.box((0, -.480, .048), (.018, .016, .044), ME, BLACK, skip='zZ')
    m.box((.022, -.06, .050), (.005, .075, .022), DK, '#ffffff', skip='x')
    for i in range(4):                                                           # spare shells on the left side
        m.box((.025, -.005 - .028 * i - .075, .052), (.012, .018, .044), PL, '#a83a28', skip='x')
    m.box((0, -.590, .080), (.006, .010, .012), ME, '#c9a24a', skip='z')
    return m, far([(.07, -.19, .018, .078, .04, ME, STEEL), (.248, .06, -.022, .066, .034, W, WALNUT), (-.19, -.60, .046, .076, .027, ME, BLACK), (-.225, -.385, .014, .050, .040, W, WALNUT)]), []


def sniper():
    m = Mesh()
    grip(m, OLIVE)
    slab(m, [(.090, .060), (.090, .010), (-.200, .017), (-.420, .017), (-.440, .030), (-.440, .056), (-.10, .062)], .021, PL, OLIVE)
    slab(m, [(.090, .062), (.090, .012), (.145, .020), (.245, -.045), (.245, .080), (.130, .086)], .017, PL, OLIVE)
    slab(m, [(.245, -.048), (.245, .083), (.262, .080), (.262, -.046)], .019, RB, BLACK)
    pipe(m, .095, -.185, .018, STEEL, .066, 7)
    pipe(m, -.185, -.780, .0115, BLACK, .066, 6, r2=.0095)
    pipe(m, -.730, -.800, .0165, STEEL, .066)
    m.box((0, -.045, .090), (.015, .220, .014), ME, BLACK, skip='z')
    m.tube([(-.014, .060, .064), (-.050, .064, .046)], .0055, 4, ME, STEEL, False)                       # bolt
    m.box((-.052, .065, .042), (.016, .016, .016), ME, BLACK)
    slab(m, [(-.085, .020), (-.155, .020), (-.155, -.050), (-.090, -.058)], .013, ME, BLACK)
    for s in (-1, 1):                                                            # folded legs
        m.tube([(s * .012, -.425, .022), (s * .018, -.560, .034)], .0055, 4, ME, STEEL, True)
    sights(m, .035, -.700, .112, .094, .072)
    return m, far([(.09, -.44, .017, .060, .042, PL, OLIVE), (.262, .09, -.012, .082, .034, PL, OLIVE), (.095, -.185, .06, .096, .030, ME, STEEL), (-.185, -.80, .056, .077, .021, ME, BLACK), (-.09, -.155, -.055, .02, .026, ME, BLACK)]), []


def frag():
    """Ribbed round body with a lever; stands on the ground."""
    m = Mesh()
    m.lathe([(.020, 0), (.036, .016), (.038, .040), (.026, .064), (.014, .070)], 7, PL, OLIVE, cols=['#4f5a3c', '#69764e', '#5c6845', '#75825a'])
    m.ngon([(.020 * math.cos(2 * math.pi * k / 7), .020 * math.sin(2 * math.pi * k / 7), 0) for k in range(7)], PL, '#3a4030', (0, 0, -1))
    m.box((0, 0, .080), (.024, .024, .022), ME, GREY, skip='z')
    m.box((0, -.030, .062), (.012, .008, .062), ME, GREY)
    lo = Mesh()
    lo.box((0, 0, .045), (.066, .066, .09), PL, OLIVE)
    return m, lo, []


def can(body, band):
    m = Mesh()
    m.lathe([(.0, 0), (.029, 0), (.029, .040), (.029, .070), (.029, .110), (.012, .118)], 7, PL, body, cols=[body, body, band, body, body])
    m.box((0, 0, .126), (.022, .022, .018), ME, GREY, skip='z')
    m.box((0, -.024, .100), (.011, .007, .056), ME, GREY, skip='Y')
    lo = Mesh()
    lo.box((0, 0, .066), (.054, .054, .132), PL, body)
    return m, lo, []


ARMS = {'ARM_pistol': pistol, 'ARM_smg': smg, 'ARM_rifle': rifle, 'ARM_carbine': carbine, 'ARM_shotgun': shotgun, 'ARM_sniper': sniper,
        'ARM_frag': frag, 'ARM_smoke': lambda: can('#8b949b', '#d8dadc'), 'ARM_stun': lambda: can('#3d434a', '#d8a531')}
# metres in the Blender frame (x left, -y forward, z up): muzzle, eye line above the rear sight, foot of a mounted scope, top of the magazine
POINTS = {'pistol': ((0, -.385, .052), (0, .035, .106), (0, -.050, .094), (0, .010, -.080)), 'smg': ((0, -.425, .055), (0, .055, .110), (0, -.040, .084), (0, -.110, .022)),
          'rifle': ((0, -.620, .055), (0, .030, .114), (0, -.050, .084), (0, -.107, .022)), 'carbine': ((0, -.520, .055), (0, .045, .116), (0, -.050, .096), (0, -.107, .022)),
          'shotgun': ((0, -.600, .062), (0, .040, .088), (0, -.050, .078), (0, -.340, .034)), 'sniper': ((0, -.800, .066), (0, .035, .114), (0, -.045, .097), (0, -.120, .020))}
ARM_EMPTIES = {f'ARM_{g}': {f'FX_Muzzle_{g}': p[0], f'FX_Sight_{g}': p[1], f'FX_Scope_{g}': p[2], f'FX_Magazine_{g}': p[3], f'FX_ForeEnd_{g}': FORE} for g, p in POINTS.items()}
ARM_LIMIT = {n: 90 if n in ('ARM_frag', 'ARM_smoke', 'ARM_stun') else 260 for n in ARMS}
