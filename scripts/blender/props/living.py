"""Animals that stand by the roadside, and the small things people carry: tray, bag, sack, bat, ball. Also the shop shutter.

Animals face -Y. Their UV map holds no texture but movement: u is how much a point follows the head, v how much it follows the tail.
Things that are carried have their origin where the hand holds them."""
import math

from kit import FA, ME, PL, W, A, Mesh, lin, lod_boxes, quad, rot, sack, ss
from rides import ring_y

HI, SH = 'M_Hide', 'M_Shutter'


def body(m, rings, col, belly=.62, n=8):
    """rings: (y, z, half width, half height); darker below."""
    P = [ring_y(y, z, w, h, n) for y, z, w, h in rings]
    b = lin(col)
    C = A([[b * (belly + (1.12 - belly) * (math.sin(2 * math.pi * k / n) * .5 + .5)) for k in range(n)] for _ in rings])
    m.grid(P, HI, True, None, C)


def moves(m, neck, nose, tail_y, tail_z):
    """Write the movement map: the head follows from the neck (y) to the nose, the tail below its root."""
    for f, mat, u in zip(m.F, m.M, range(len(m.U))):
        if mat != HI:
            continue
        out = []
        for i in f:
            _, y, z = m.V[i]
            tail = float(ss(z, tail_z, tail_z - .35)) if y > tail_y else 0.0
            out.append((float(ss(y, neck, nose)), 1 - tail))
        m.U[u] = out


def legs(m, rows, col, hoof, r=(.07, .04, .032), n=5):
    for x, y, top, knee in rows:
        s = 1 if x > 0 else -1
        m.tube([(x * .9, y, top), (x, y + knee, top * .48), (x, y, .06)], r, n, HI, col, False, up=(0, 1, 0))
        m.tube([(x, y, .075), (x + .002 * s, y - .012, 0)], [r[2] * 1.05, r[2] * 1.45], n, HI, hoof, False, up=(0, 1, 0))


def goat(lying=False):
    """Sindhi goat: long hanging ears, arched nose, short back-swept horns. The coat is pale; the game tints it."""
    m, col, dz = Mesh(), '#efe7da', -.34 if lying else 0
    body(m, [(-.40, .60 + dz, .05, .08), (-.34, .59 + dz, .115, .165), (-.18, .575 + dz, .145, .185), (.06, .57 + dz, .165, .195), (.26, .59 + dz, .145, .175), (.38, .62 + dz, .09, .115), (.41, .63 + dz, .03, .05)], col)
    top = .98 + dz
    m.tube([(0, -.30, .64 + dz), (0, -.43, .80 + dz), (0, -.50, top - .04)], [.115, .075, .062], 7, HI, col, False, up=(1, 0, 0))
    body(m, [(-.45, top, .035, .04), (-.50, top + .005, .062, .070), (-.57, top - .02, .056, .060), (-.65, top - .07, .040, .042), (-.705, top - .11, .032, .032), (-.72, top - .12, .012, .014)], col, .8, 7)
    for s in (-1, 1):
        m.tube([(s * .050, -.49, top + .03), (s * .098, -.50, top - .04), (s * .100, -.515, top - .19), (s * .085, -.52, top - .24)], [.018, .036, .036, .008], 4, HI, '#cbb59c', False, up=(0, 1, 0), squash=.4)
        m.tube([(s * .028, -.49, top + .055), (s * .045, -.44, top + .13), (s * .062, -.37, top + .15)], [.017, .012, .003], 4, HI, '#5d5145', False)
        m.box((s * .058, -.56, top + .012), (.012, .022, .018), HI, '#17120e')
    m.tube([(0, .39, .67 + dz), (0, .47, .71 + dz), (0, .50, .60 + dz)], [.03, .034, .008], 4, HI, col, False)
    if lying:
        for s in (-1, 1):
            m.tube([(s * .10, -.30, .20), (s * .15, -.46, .10), (s * .13, -.24, .04)], [.05, .036, .03], 5, HI, col, True)
            m.tube([(s * .13, .26, .22), (s * .21, .08, .10), (s * .19, .30, .04)], [.075, .045, .03], 5, HI, col, True)
    else:
        legs(m, ((.085, -.27, .50, -.01), (-.085, -.29, .50, -.01), (.09, .27, .52, .05), (-.09, .30, .52, .05)), col, '#3b332b', (.055, .030, .024))
        m.tube([(0, .20, .43), (0, .22, .34)], [.075, .045], 5, HI, '#dcb7a3')
    moves(m, -.34, -.62, .40, .74 + dz)
    lo = Mesh()
    lo.box((0, 0, .58 + dz), (.28, .78, .34), HI, '#e2d9ca', taper=.7)
    lo.box((0, -.50, top - .06), (.13, .30, .24), HI, '#e2d9ca')
    if not lying:
        for y in (-.28, .28):
            lo.box((0, y, .22), (.20, .06, .44), HI, '#b9ad9c', skip='zZ')
    moves(lo, -.34, -.62, .40, .74 + dz)
    return m, lo, [[0, 0, .24, .45, .8 + dz]]


def buffalo():
    """Kundi buffalo: heavy black body, low head, horns curled into a ring, bony hips."""
    m, col = Mesh(), '#38322e'
    rings = [(-.90, 1.02, .12, .18), (-.80, 1.00, .25, .36), (-.52, .97, .32, .42), (-.08, .93, .40, .44), (.36, .94, .39, .42), (.68, 1.04, .35, .32), (.90, 1.05, .23, .25), (.98, 1.02, .08, .12)]
    P = []
    for y, z, w, h in rings:          # flat back, slab sides, and the hips stand out as two corners
        hip = .06 if .6 < y < .75 else 0
        P.append([(math.copysign(abs(math.cos(a)) ** .75, math.cos(a)) * w, y, min(z + h * math.sin(a), 1.35) + (hip if .5 < math.sin(a) < .95 else 0)) for a in (2 * math.pi * k / 12 + .001 for k in range(12))])
    b = lin(col)
    m.grid(P, HI, True, None, A([[b * (.55 + .6 * (math.sin(2 * math.pi * k / 12) * .5 + .5)) for k in range(12)] for _ in rings]))
    m.tube([(0, -.78, 1.06), (0, -1.05, 1.10), (0, -1.24, 1.12)], [.27, .19, .15], 8, HI, col, False, up=(1, 0, 0), squash=1.15)
    body(m, [(-1.10, 1.18, .09, .10), (-1.18, 1.17, .145, .155), (-1.30, 1.09, .130, .150), (-1.42, 1.00, .108, .125), (-1.52, .92, .118, .110), (-1.585, .885, .112, .085), (-1.61, .875, .06, .045)], col, .7, 8)
    for s in (-1, 1):
        m.tube([(s * .08, -1.16, 1.27), (s * .22, -1.12, 1.31), (s * .34, -1.00, 1.33), (s * .36, -.86, 1.40), (s * .27, -.80, 1.49), (s * .17, -.88, 1.50)], [.055, .055, .048, .038, .024, .006], 5, HI, '#1f1b18', False)
        m.tube([(s * .12, -1.13, 1.17), (s * .25, -1.10, 1.12), (s * .36, -1.11, 1.04)], [.028, .068, .012], 5, HI, '#4a4039', False, up=(0, 1, 0), squash=.4)
        m.box((s * .138, -1.24, 1.17), (.014, .034, .026), HI, '#0c0a09')
        m.box((s * .055, -1.592, .915), (.03, .02, .022), HI, '#0c0a09')
    legs(m, ((.22, -.62, .80, -.02), (-.22, -.68, .80, -.02), (.23, .70, .86, .08), (-.23, .64, .86, .08)), col, '#141210', (.125, .070, .058), 6)
    m.tube([(0, .98, 1.12), (0, 1.07, .92), (0, 1.07, .55), (0, 1.06, .42)], [.035, .024, .018, .040], 4, HI, col, False)
    m.lathe([(.05, .44), (.15, .50), (.17, .58)], 7, HI, '#6b544b', (0, .55, 0))
    moves(m, -.90, -1.40, .99, 1.05)
    lo = Mesh()
    lo.box((0, .02, .95), (.78, 1.9, .84), HI, '#342e2a', taper=.75)
    lo.box((0, -1.24, 1.06), (.28, .64, .30), HI, '#342e2a', rot('x', 24))
    for y in (-.65, .67):
        lo.box((0, y, .30), (.56, .15, .60), HI, '#241f1c', skip='zZ')
    lo.box((0, -.95, 1.36), (.7, .20, .10), HI, '#1f1b18')
    moves(lo, -.90, -1.40, .99, 1.05)
    return m, lo, [[0, .1, .44, 1.15, 1.4]]


def tea_tray():
    """Steel tray with a kettle and four small glasses. Origin: middle of the tray, between the hands."""
    m = Mesh()
    m.lathe([(.0, 0), (.20, 0), (.225, .022), (.218, .022), (.195, .006), (0, .006)], 12, ME, '#cfd3d6')
    m.lathe([(.05, .006), (.072, .03), (.072, .085), (.045, .115), (.012, .122), (.012, .14), (0, .142)], 9, ME, '#aeb4b8', (-.07, .04, 0))
    m.tube([(-.005, .04, .05), (.045, .04, .10)], [.014, .008], 4, ME, '#aeb4b8')
    m.tube([(-.12, .04, .10), (-.10, .04, .17), (-.04, .04, .17), (-.02, .04, .10)], .006, 3, PL, '#2a2622', False)
    for x, y in ((.09, -.06), (.02, -.11), (.10, .07), (-.06, -.09)):
        m.lathe([(.018, .006), (.024, .062), (0, .060)], 6, PL, '#a8662f', (x, y, 0), cols=['#c98d55', '#8d4f22'])
    return m, lod_boxes([((0, 0, .02), (.36, .36, .04), ME, '#b9bdc0')]), []


def shopping_bag():
    """Plastic market bag. Origin: the handles in the hand."""
    m, blue = Mesh(), '#3f78b8'
    rows = [[(sx * w, sy * d, z) for sx, sy in ((-1, -1), (0, -1.25), (1, -1), (1, 1), (0, 1.25), (-1, 1))] for w, d, z in ((.05, .02, -.12), (.12, .055, -.20), (.145, .085, -.34), (.11, .06, -.42))]
    m.grid(rows, PL, True, None, A([[lin(blue) * k] * 6 for k in (1.15, 1.0, .85, .6)]))
    m.ngon(rows[-1], PL, '#27507f', (0, 0, -1))
    for s in (-1, 1):
        m.tube([(s * .05, 0, -.12), (s * .012, 0, 0)], .008, 3, PL, blue, False)
    return m, lod_boxes([((0, 0, -.28), (.26, .14, .28), PL, blue)]), []


def head_sack():
    """Full sack balanced on a ring of cloth. Origin: top of the head."""
    m = Mesh()
    m.lathe([(.07, -.03), (.115, 0), (.07, .035)], 8, FA, '#a8443a')
    sack(m, (0, 0, .02), (.66, .40, .27), '#c9b386', 0, 8)
    m.tube([(-.05, -.205, .15), (.05, -.205, .15)], .012, 3, FA, '#7c4b2c')
    return m, lod_boxes([((0, 0, .15), (.60, .36, .26), FA, '#b8a278')]), []


def cricket_bat():
    """Origin: top of the handle. The blade runs down -Z and its face looks to -Y."""
    m = Mesh()
    m.tube([(0, 0, 0), (0, 0, -.27)], [.017, .016], 6, PL, '#b3262e')
    sec = lambda w, f, b: [(-w, -f, 0), (0, -f - .004, 0), (w, -f, 0), (w, .004, 0), (0, b, 0), (-w, .004, 0)]
    rows = [[(x, y, z) for x, y, _ in sec(w, f, b)] for z, w, f, b in ((-.25, .017, .014, .016), (-.33, .050, .016, .022), (-.62, .054, .018, .044), (-.80, .054, .016, .028), (-.83, .040, .012, .014))]
    m.grid(rows, W, True, None, '#e6cb98')
    m.ngon(rows[-1], W, '#c8a870', (0, 0, -1))
    quad(m, [(-.036, -.0245, -.42), (.036, -.0245, -.42), (.036, -.0245, -.55), (-.036, -.0245, -.55)], PL, '#2c5fa8', normal=(0, -1, 0))
    return m, lod_boxes([((0, 0, -.42), (.09, .05, .82), W, '#e0c591')]), []


def tape_ball():
    """Tennis ball wrapped in white tape, as used in street cricket. A little larger than life so that it can be followed."""
    m = Mesh()
    r = .046
    m.lathe([(0, -r), (r * .75, -r * .66), (r, 0), (r * .75, r * .66), (0, r)], 8, PL, '#f4f2ec', cols=['#d8d4ca', '#f6f4ee', '#c8342c', '#f6f4ee'])
    return m, lod_boxes([((0, 0, 0), (.08, .08, .08), PL, '#f4f2ec')]), []


def brick_wicket():
    """Street wicket: a drink crate on end with a few bricks on top."""
    m, red = Mesh(), '#b5302a'
    for x in (-.16, .16):
        m.box((x, 0, .30), (.03, .28, .60), PL, red, skip='z')
    for z in (.02, .20, .39, .585):
        m.box((0, 0, z), (.30, .28, .03), PL, red)
    m.box((0, .13, .30), (.30, .02, .56), PL, '#8d231f')
    m.box((-.06, 0, .635), (.23, .11, .07), 'M_Brick', '#b86a4a', rot('z', 8))
    return m, lod_boxes([((0, 0, .33), (.35, .28, .66), PL, red)]), []


def shutter():
    """One square metre of roller shutter with its bottom rail; the game stretches it over the opening. Hangs down from the origin, faces -Y."""
    m = Mesh()
    uv = [(0, 0), (3.2, 0), (3.2, 4.6), (0, 4.6)]
    m.add([(-.5, 0, -1), (.5, 0, -1), (.5, 0, 0), (-.5, 0, 0)], [[0, 1, 2, 3]], SH, uv, (.78, .78, .78), None, False)
    m.box((0, -.02, -.98), (1, .04, .04), SH, (.4, .4, .4), skip='xXY')
    m.box((0, -.035, -.955), (.05, .03, .05), ME, '#6d7073', skip='Y')
    lo = Mesh()
    lo.add([(-.5, 0, -1), (.5, 0, -1), (.5, 0, 0), (-.5, 0, 0)], [[0, 1, 2, 3]], SH, uv, (.78, .78, .78), None, False)
    return m, lo, []


ANIMALS = {'PROP_Goat': goat, 'PROP_GoatLying': lambda: goat(True), 'PROP_Buffalo': buffalo}
HELD = {'PROP_TeaTray': tea_tray, 'PROP_ShoppingBag': shopping_bag, 'PROP_HeadSack': head_sack, 'PROP_CricketBat': cricket_bat, 'PROP_TapeBall': tape_ball, 'PROP_Shutter': shutter}
LIVING = {**ANIMALS, **HELD, 'PROP_BrickWicket': brick_wicket}
