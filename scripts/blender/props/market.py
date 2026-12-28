"""Street and market props. Every function returns (mesh, far mesh, colliders). Front is -Y, metres, origin at ground centre."""
import math
import numpy as np
from kit import *                                   # noqa: F403
from kit import A, Mesh, lin, rot


def charpoy():
    m = Mesh()
    for x in (-.93, .93):
        for y in (-.42, .42):
            m.lathe([(.028, 0), (.040, .10), (.026, .20), (.044, .36), (.040, .50), (.0, .52)], 6, W, '#8a4a2c', (x, y, 0))
    for y in (-.42, .42):
        m.tube([(-.95, y, .43), (.95, y, .43)], .028, 5, W, WOOD, False)
    for x in (-.93, .93):
        m.tube([(x, -.43, .43), (x, .43, .43)], .026, 5, W, WOOD, False)
    nx, ny = 12, 5
    P = [[(-.91 + 1.82 * c / nx, -.40 + .80 * r / ny, .432 - .035 * math.sin(math.pi * r / ny) * math.sin(math.pi * c / nx) ** .5) for c in range(nx + 1)] for r in range(ny + 1)]
    fc = [[lin('#d9c08e' if (r + c) % 2 else '#a9824e') for c in range(nx)] for r in range(ny)]
    m.grid(P, FA, False, None, fcol=fc, out=(0, 0, -5))
    Q = [[(x, y, z) for x in (-.55, -.1, .35, .80)] for y, z in ((-.462, .30), (-.452, .458), (-.15, .418), (.15, .418), (.445, .458))]
    m.grid(Q, 'M_Ajrak', False, None, '#ffffff', out=(0, 0, -5))
    m.tube([(-.72, -.36, .505), (-.72, -.30, .505), (-.72, .30, .505), (-.72, .36, .505)], [.05, .095, .095, .05], 8, FA, '#a3232b')
    lo = lod_boxes([((0, 0, .435), (1.9, .88, .05), FA, '#b9945c'), ((.12, 0, .46), (1.35, .9, .02), 'M_Ajrak', '#ffffff'), ((-.72, 0, .51), (.17, .68, .14), FA, '#a3232b')])
    for x in (-.93, .93):
        lo.box((x, 0, .2), (.05, .86, .06), W, '#8a4a2c', skip='zZ')
    return m, lo, [[0, 0, .97, .46, .5]]


def fruit_stall():
    m, rng = Mesh(), np.random.default_rng(3)
    x0, x1, y0, y1 = -.95, .95, -.50, .45
    skirt(m, x0, x1, y0, y1, .78, .06, '#a8212b', 9)
    for x in (x0 + .03, x1 - .03):
        for y, h in ((y0, 2.14), (y1, 2.35)):
            m.cyl((x, y, 0), (x, y, h), .022, 4, W, WOOD, caps=False)
    canopy(m, x0 - .12, x1 + .12, y0 - .30, y1 + .08, 2.38, .22, ('#b3262e', '#ead9b4'), 7)
    m.box((0, .24, .90), (1.86, .40, .22), FA, '#8c1c25', skip='zY')
    pile(m, (-.58, -.20, .78), 4, 3, .055, '#ee7a16', rng, 2, octa, half=True)                      # oranges
    pile(m, (.02, -.21, .78), 4, 3, .049, '#c0202a', rng, 1, octa, half=True)                       # apples
    pile(m, (-.62, .24, 1.01), 3, 2, .062, '#f0a22a', rng, 1, octa, half=True)                      # mangoes
    for k in range(7):                                                             # banana hands
        x = .40 + .075 * k
        t = A([x, -.20 + .02 * (k % 2), .80])
        m.tube([t + A([0, -.13, .02]), t + A([.01, -.02, .075]), t + A([0, .10, .03])], [.008, .024, .010], 4, PL, '#e9bf2c' if k % 3 else '#cfae2a', False)
    for x, r in ((.05, .12), (.32, .11), (.60, .125)):                             # water melons
        fruit(m, (x, .24, 1.01 + r * .8), r, '#3c6b2c', 6, .92)
    m.box((.0, -.545, .56), (.62, .012, .26), PL, '#e9dfc6', skip='zxXY')
    lo = lod_boxes([((0, -.02, .42), (1.9, .95, .72), FA, '#a8212b'), ((-.58, -.2, .84), (.42, .32, .13), PL, '#e5761a'), ((.3, -.05, .86), (1.1, .5, .16), PL, '#9a8a2c')])
    lo.box((0, -.1, 2.24), (2.14, 1.3, .16), FA, '#cf8274')
    for x in (x0, x1):
        lo.box((x, 0, 1.5), (.05, .9, 1.4), W, WOOD, skip='xXzZ')
    return m, lo, [[0, 0, .98, .52, 1.1]]


def handcart():
    m, rng = Mesh(), np.random.default_rng(5)
    for x in (-.80, .80):
        for y in (-.36, .36):
            wheel(m, (x * .70, y * 1.12, .29), .29, .04, 9, n_spokes=4, rim='#7d8084', hubcaps=False)
    m2 = Mesh()
    m2.merge(m, rot('z', 90))                                                      # wheels roll along X, the pushing direction
    m = m2
    for y in (-.56, .56):
        m.box((0, y, .56), (1.0, .035, .05), ME, IRON, skip='xX')
        for x in (-.41, .41):
            m.box((x, y, .44), (.035, .03, .30), ME, IRON, skip='zZ' + ('Y' if y < 0 else 'y'))
    m.box((0, 0, .66), (1.90, 1.16, .05), W, '#6d8f8a')
    for y in (-.565, .565):
        m.box((0, y, .73), (1.90, .025, .11), W, '#b5452c', skip='z')
    for x in (-.94, .94):
        m.box((x, 0, .73), (.025, 1.10, .11), W, '#b5452c', skip='z')
    m.tube([(.95, -.40, .70), (1.25, -.40, .86), (1.25, .40, .86), (.95, .40, .70)], .018, 4, ME, '#7a6a58', False)
    sack(m, (-.60, .22, .685), (.52, .42, .22), '#c9b98e', 8, 6, short=True)
    pile(m, (-.10, -.18, .69), 3, 3, .080, '#c8392b', rng, 1, octa, half=True)                # tomatoes
    pile(m, (.55, -.22, .69), 3, 2, .082, '#8a5a7c', rng, 1, octa, half=True)                 # onions
    pile(m, (.40, .28, .69), 3, 3, .082, '#5c8a38', rng, 1, octa, half=True)                  # greens
    lo = lod_boxes([((0, 0, .69), (1.9, 1.16, .10), W, '#6d8f8a'), ((-.1, 0, .78), (1.6, .9, .08), PL, '#a0603c')])
    for x in (-.40, .40):
        lo.box((x, 0, .29), (.42, 1.02, .42), RB, '#3a3a3a', skip='zZ')
    return m, lo, [[.05, 0, 1.05, .6, .95]]


def slat_crate(m, c, s, R, col, fill=None, rng=None):
    """Open wooden crate: dark core, three slats a side."""
    w, d, h = s
    c = A(c, float)
    m.box(c + A([0, 0, h * .46]), (w - .03, d - .03, h * .86), DK, '#4a3a2c', R, skip='z' + ('Z' if fill else ''))
    for k in range(3):
        z = h * (.16 + .33 * k)
        t = lin(col) * (1 + .12 * ((k * 7 + int(c[0] * 50)) % 3 - 1))
        for sx, sy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
            hw = (w if sx == 0 else d) / 2
            a = A([0, 1.0, 0]) if sx else A([1.0, 0, 0])
            o = A([sx * w / 2, sy * d / 2, z])
            pts = [c + R @ (o + a * i * hw + A([0, 0, j * h * .125])) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            quad(m, pts, W, t, uv=[(0, 0), (2 * hw, 0), (2 * hw, .1), (0, .1)], normal=R @ A([sx, sy, 0]))
    if fill:
        quad(m, [c + R @ A([i * w / 2 * .97, j * d / 2 * .97, h * .80]) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], DK, lin(fill), normal=(0, 0, 1))
        for i in range(4):
            for j in range(3):
                octa(m, c + R @ A([(i - 1.5) * w * .225, (j - 1) * d * .29, h * .86]), .062, np.clip(lin(fill) * rng.uniform(.8, 1.15), 0, 1) ** (1 / 2.2), half=True)


def crate_stack():
    m, rng = Mesh(), np.random.default_rng(6)
    s = (.56, .40, .30)
    spots = [((-.42, .02, 0), 3, None), ((.24, .06, 0), -4, None), ((-.44, .04, .30), -5, None), ((.20, .02, .30), 6, '#d8431f'), ((-.40, .02, .60), 9, '#e98f1c'), ((.78, -.12, 0), 24, '#6c9a35')]
    for p, y, f in spots:
        slat_crate(m, p, s, rot('z', y), PALE, f, rng)
    lo = lod_boxes([((-.42, .03, .45), (.58, .42, .90), W, '#a98c62'), ((.24, .04, .30), (.58, .42, .60), W, '#a98c62'), ((.78, -.12, .15), (.6, .5, .28), W, '#a98c62'), ((-.40, .02, .92), (.46, .3, .05), PL, '#e98f1c'), ((.2, .02, .62), (.46, .3, .05), PL, '#d8431f')])
    return m, lo, [[.12, 0, .95, .30, .75]]


def drink_crates():
    m = Mesh()
    s = (.44, .32, .26)
    cols = ['#c22a22', '#1f5fae', '#e0ae22', '#c22a22', '#2c8a4a']
    spots = [(-.26, 0, 0, 0), (.24, .02, 0, 1), (-.25, .02, .27, 2), (.25, 0, .27, 3), (-.24, 0, .54, 4)]
    for x, y, z, k in spots:
        b = lin(cols[k])
        top = k in (3, 4)
        m.box((x, y, z + .13), s, PL, b, skip='z' + ('Z' if top else ''))
        for sg in (-1, 1):
            m.box((x, y + sg * s[1] / 2, z + .17), (s[0] * .52, .010, .07), DK, '#3a3030', skip='zZxX' + ('Y' if sg < 0 else 'y'))
            m.box((x, y + sg * s[1] / 2, z + .245), (s[0] + .012, .016, .022), PL, b * 1.3, skip='z')
        if top:
            quad(m, [(x + i * .21, y + j * .15, z + .12) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], DK, b * .4, normal=(0, 0, 1))
            for i in range(4):
                for j in range(3):
                    q = ('#5a2a14', '#d8641a', '#2f6a3a')[(i + k) % 3]
                    m.tube([(x - .15 + .10 * i, y - .10 + .10 * j, z + .12), (x - .15 + .10 * i, y - .10 + .10 * j, z + .24), (x - .15 + .10 * i, y - .10 + .10 * j, z + .33)], [.030, .028, .011], 4, PL, q, False)
    lo = lod_boxes([((x, y, z + .13), s, PL, cols[k]) for x, y, z, k in spots])
    return m, lo, [[0, 0, .50, .19, .8]]


def sack_pile():
    m = Mesh()
    S = (.82, .46, .22)
    cols = ['#cdbb8e', '#e3dcc8', '#bfae84', '#d9ceb0']
    sp = [(-.44, -.26, 0, 4), (.44, -.24, 0, -5), (-.42, .24, 0, -3), (.46, .26, 0, 6), (0, -.02, .20, 88), (-.50, .0, .20, 93), (.50, .02, .20, 86), (.05, 0, .40, 8)]
    for k, (x, y, z, a) in enumerate(sp):
        sack(m, (x, y, z), S, cols[k % 4], a, 8)
    lo = lod_boxes([((0, 0, .11), (1.70, .94, .22), FA, '#c9ba92'), ((0, 0, .31), (1.44, .8, .2), FA, '#d3c7a6'), ((.05, 0, .51), (.78, .42, .18), FA, '#cdbb8e')])
    return m, lo, [[0, 0, .86, .5, .6]]


def brick_pile():
    m, rng = Mesh(), np.random.default_rng(8)
    m.box((-.12, .05, .30), (1.50, .80, .60), BR, '#e8c9a8', skip='z', ao=.6)
    m.box((-.20, .08, .70), (1.14, .62, .20), BR, '#dcb896', skip='z')
    n = 0
    for k in range(34):
        if k < 12:
            p, z = (-.72 + .24 * (k % 6), .05 + (.10 if k < 6 else -.13), .0), .635 if k % 6 in (0, 5) or k >= 6 else .835
        else:
            a = rng.uniform(-2.9, -.3) if k < 26 else rng.uniform(-.6, .8)
            p, z = (-.05 + math.cos(a) * rng.uniform(.82, 1.05), .02 + math.sin(a) * rng.uniform(.50, .72), 0), .037 + (.07 if k % 5 == 0 else 0)
        R = rot('z', rng.uniform(-25, 25) if k < 12 else rng.uniform(0, 180)) @ rot('x', 0 if k < 12 else rng.uniform(-7, 12))
        q = ['#d9a071', '#c4835a', '#e3b58a', '#a8654a'][int(rng.integers(0, 4))]
        m.box((p[0], p[1], z), (.225, .108, .072), CO, q, R, skip='z')
        n += 1
    lo = lod_boxes([((-.12, .05, .30), (1.5, .8, .6), BR, '#e8c9a8'), ((-.20, .08, .70), (1.14, .62, .2), BR, '#dcb896'), ((.55, -.25, .05), (.7, .8, .1), BR, '#d9b090')])
    return m, lo, [[-.10, .04, .80, .46, .8]]


def water_drums():
    m = Mesh()
    def drum(x, y, r, h, col, lid):
        b = lin(col)
        prof = [(r * .93, 0), (r, .05), (r, h * .30), (r * 1.045, h * .335), (r, h * .37), (r, h * .64), (r * 1.045, h * .675), (r, h * .71), (r * .97, h * .93), (r * .72, h)]
        c = [b * q for q in (.55, .85, .75, 1.1, .8, .92, 1.15, .95, 1.1)]
        P = [[(x + q * math.cos(2 * math.pi * k / 10), y + q * math.sin(2 * math.pi * k / 10), z) for k in range(10)] for q, z in prof]
        m.grid(P, PL, True, None, fcol=[[q] * 10 for q in c])
        m.ngon(P[-1], PL, lin(lid), (0, 0, 1))
        m.cyl((x + r * .3, y, h), (x + r * .3, y, h + .035), .04, 6, PL, '#222222')
    drum(-.50, .05, .285, .90, '#2360b4', '#1a4a90')
    drum(.14, .12, .285, .90, '#d96a1e', '#b85614')
    drum(.68, -.10, .22, .66, '#e8dcc0', '#cfc09c')
    m.tube([(-.05, -.42, .0), (-.05, -.42, .26)], [.12, .155], 8, PL, '#b23a5a')      # bucket
    quad(m, [(-.05 + i * .10, -.42 + j * .10, .22) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], DK, '#6b8790', normal=(0, 0, 1))
    lo = Mesh()
    for x, y, r, h, c in ((-.5, .05, .29, .9, '#2360b4'), (.14, .12, .29, .9, '#d96a1e'), (.68, -.1, .22, .66, '#e8dcc0')):
        lo.cyl((x, y, 0), (x, y, h), r, 6, PL, c)
    return m, lo, [[-.18, .08, .62, .30, .92], [.68, -.10, .22, .22, .68]]


def cloth_stall():
    m = Mesh()
    skirt(m, -1.0, 1.0, -.45, .40, .76, .08, '#23457a', 8)
    for x in (-1.0, 1.0):
        for y in (-.45, .45):
            m.cyl((x, y, 0), (x, y, 2.14 if y < 0 else 2.28), .022, 4, W, WOOD, caps=False)
    canopy(m, -1.12, 1.12, -.75, .55, 2.32, .18, ('#2c5f8f', '#e6dcc4'), 7)
    m.cyl((-1.0, .43, 1.98), (1.0, .43, 1.98), .016, 4, W, WOOD, caps=False)
    cols = [None, '#c23a5c', '#e2a72e', None, '#2f8a78', '#6a3a86']
    for k, c in enumerate(cols):                                                    # lengths of cloth hanging at the back
        xs = np.linspace(-.96 + .32 * k, -.96 + .32 * k + .28, 5)
        rows = [[(x, .41 - .02 * (i % 2) - o, z) for i, x in enumerate(xs)] for z, o in ((2.0, .02), (1.35, 0), (.84, .03))]
        m.grid(rows, 'M_Ajrak' if c is None else FA, False, None, '#ffffff' if c is None else c, out=(0, 9, 1.4), smooth=False)
    rng = np.random.default_rng(4)
    pal = ['#b3262e', '#ead9b4', '#1f3f7a', '#2f8a78', '#e2a72e', '#7a2c4c', '#dfe6ee']
    for k in range(4):                                                              # folded stacks
        for j in range(4):
            aj = (k + j) % 3 == 0
            m.box((-.70 + .46 * k + rng.uniform(-.02, .02), -.16, .79 + .058 * j), (.36, .30, .052), 'M_Ajrak' if aj else FA, '#ffffff' if aj else pal[(k * 3 + j) % 7], rot('z', rng.uniform(-5, 5)), skip='z')
    lo = lod_boxes([((0, -.02, .4), (2, .86, .72), FA, '#23457a'), ((0, .41, 1.42), (1.9, .05, 1.2), 'M_Ajrak', '#ffffff'), ((0, -.16, .88), (1.7, .3, .22), FA, '#a08a7a'), ((0, -.1, 2.2), (2.24, 1.3, .16), FA, '#8ba0b0')])
    return m, lo, [[0, 0, 1.02, .46, 1.0]]


def ajrak_bundle():
    m = Mesh()
    for k in range(4):
        m.box((.006 * (k % 2), 0, .035 + .07 * k), (.46 - .01 * k, .34, .064), 'M_Ajrak', (1, 1, 1) if k % 2 else (.85, .85, .85), rot('z', (k % 2) * 3 - 1), skip='z', ao=.7)
    for s, c in (((.475, .022, .29), (0, 0, .145)), ((.022, .355, .29), (0, 0, .145))):
        m.box(c, s, FA, '#d8c08a', skip='z')
    octa(m, (0, 0, .30), .028, '#d8c08a', FA)
    lo = lod_boxes([((0, 0, .145), (.46, .34, .29), 'M_Ajrak', '#ffffff')])
    return m, lo, []


def parcel():
    m = Mesh()
    m.box((0, 0, .15), (.44, .32, .30), PL, '#b58a56', skip='z', ao=.7)
    m.box((0, 0, .152), (.445, .055, .302), PL, '#d9bd84', skip='z')
    m.box((0, 0, .152), (.018, .326, .305), FA, '#e9e2cf', skip='z')
    m.box((.12, -.01, .3035), (.12, .09, .002), PL, '#f0ece0', skip='z')
    lo = lod_boxes([((0, 0, .15), (.44, .32, .30), PL, '#b58a56')])
    return m, lo, []


def milk_cans():
    m = Mesh()
    lo = Mesh()
    for x, y, h, a in ((-.26, .04, .62, 0), (.17, .10, .62, 40), (.0, -.27, .50, 75)):
        r = .17 * h / .62
        prof = [(r * .94, 0), (r, .03), (r, h * .60), (r * .62, h * .78), (r * .58, h * .88), (r * .74, h * .90), (r * .72, h * .97), (0, h)]
        m.lathe(prof, 9, ME, '#ccd0d2', (x, y, 0), cols=['#7c8082', '#c4c8ca', '#dfe2e4', '#9fa4a6', '#8a8e90', '#e4e7e8', '#d4d8da'])
        R = rot('z', a)
        for s in (-1, 1):
            q = [A([x, y, 0]) + R @ A([s * r * k, 0, z]) for k, z in ((.70, h * .75), (1.18, h * .70), (.98, h * .50))]
            m.tube(q, .012, 3, ME, '#a4a8aa', False)
        lo.lathe([(r, 0), (r, h * .62), (r * .7, h * .9), (0, h)], 4, ME, '#ccd0d2', (x, y, 0))
    return m, lo, [[0, 0, .42, .34, .6]]


def cane_stack():
    m, rng = Mesh(), np.random.default_rng(9)
    lv = 0
    for n in (9, 8, 7, 5):
        for i in range(n):
            y = (i - (n - 1) / 2) * .135 + rng.uniform(-.015, .015)
            z = .07 + lv * .115 + rng.uniform(-.008, .008)
            L = rng.uniform(1.05, 1.25)
            c = lin(['#8f9a4a', '#a89a52', '#7a8440', '#b3a35c'][int(rng.integers(0, 4))])
            dy = rng.uniform(-.04, .04)
            P = [(-L, y - dy, z), (-L * .33, y - dy * .3, z + .01), (L * .33, y + dy * .3, z), (L, y + dy, z)]
            m.tube(P[::3] if (i + lv) % 2 else P, .066, 4, W, np.clip(c * 1.6, 0, 1), False)
            for s, p in ((-1, P[0]), (1, P[-1])):
                quad(m, [(p[0], p[1] + .066 * math.cos(a), p[2] + .066 * math.sin(a)) for a in np.arange(4) * math.pi / 2], W, '#efe4b4', normal=(s, 0, 0))
        lv += 1
    for x in (-.55, .55):
        P = [(x, .66 * math.cos(a) * (1 if math.sin(a) < .5 else .75), max(.005, .24 + .30 * math.sin(a))) for a in np.linspace(-.8, math.pi + .8, 9)]
        m.tube(P, .016, 3, FA, '#c9a866', False)
    lo = lod_boxes([((0, 0, .15), (2.3, 1.24, .30), W, '#a8a860'), ((0, 0, .38), (2.2, .86, .18), W, '#b3a868')])
    return m, lo, [[0, 0, 1.2, .64, .5]]


def plastic_chair():
    m = Mesh()
    c = lin('#e0a81e')
    P = [[(x, y, z) for x, z in ((-.22, zz + .012), (-.1, zz - .006), (.1, zz - .006), (.22, zz + .012))] for y, zz in ((-.24, .42), (-.21, .435), (.19, .415), (.22, .43))]
    m.grid(P, PL, False, None, A([[c * q] * 4 for q in (.7, 1.05, .95, .8)]), out=(0, 0, -9))
    for k in range(5):
        x = -.17 + .085 * k
        m.grid([[(x - .030, .215 + d, z), (x + .030, .215 + d, z)] for d, z in ((0, .43), (.05, .64), (.10, .80))], PL, False, None, c, out=(0, -5, .6))
    m.tube([(-.235, .21, .43), (-.225, .30, .74), (-.15, .335, .85), (.15, .335, .85), (.225, .30, .74), (.235, .21, .43)], .020, 4, PL, c * 1.1, False)
    for s in (-1, 1):
        m.tube([(s * .235, .265, .64), (s * .27, .05, .655), (s * .265, -.19, .64), (s * .235, -.235, .43)], .019, 4, PL, c * 1.1, False)
        for y, yb in ((-.23, -.27), (.21, .27)):
            m.tube([(s * .215, y, .425), (s * .25, yb, 0)], [.028, .018], 4, PL, c * .85, False)
    lo = lod_boxes([((0, 0, .42), (.46, .46, .04), PL, '#e0a81e'), ((0, .27, .64), (.44, .03, .42), PL, '#e0a81e'), ((0, 0, .2), (.42, .42, .4), PL, '#8a6612')])
    return m, lo, [[0, .02, .26, .28, .8]]


def table():
    m = Mesh()
    m.box((0, 0, .735), (1.20, .75, .035), W, '#9a6a44')
    for y in (-.33, .33):
        m.box((0, y, .68), (1.08, .025, .08), W, '#7d5232', skip='xXZ')
    for x in (-.55, .55):
        m.box((x, 0, .68), (.025, .64, .08), W, '#7d5232', skip='yYZ')
        for y in (-.33, .33):
            m.box((x, y, .36), (.055, .055, .72), W, '#7d5232', skip='zZ')
    m.lathe([(.055, 0), (.075, .06), (.06, .12), (.02, .15), (0, .15)], 7, ME, '#c9ced0', (.18, .05, .752))              # tea pot and glasses
    m.tube([(.24, .05, .82), (.31, .05, .89)], [.014, .008], 4, ME, '#c9ced0', False)
    for x, y in ((-.05, -.12), (-.20, .08), (.36, -.14)):
        m.lathe([(.024, 0), (.032, .075), (0, .062)], 6, PL, '#a9562a', (x, y, .752))
    lo = lod_boxes([((0, 0, .735), (1.2, .75, .04), W, '#9a6a44')])
    for x in (-.55, .55):
        lo.box((x, 0, .36), (.05, .7, .72), W, '#6d4629', skip='zZ')
    return m, lo, [[0, 0, .6, .38, .76]]


def cricket_wicket():
    m = Mesh()
    for x in (-.095, 0, .095):
        m.lathe([(.017, 0), (.018, .66), (.013, .70), (0, .705)], 6, W, '#e2c793', (x, 0, 0), cols=['#e2c793', '#b3262e', '#e2c793'])
    for x in (-.048, .048):
        m.tube([(x - .052, 0, .712), (x - .02, 0, .712), (x + .02, 0, .712), (x + .052, 0, .712)], [.006, .011, .011, .006], 5, W, '#caa468')
    lo = Mesh()
    for x in (-.095, 0, .095):
        lo.box((x, 0, .355), (.03, .03, .71), W, '#e2c793', skip='z')
    return m, lo, []
