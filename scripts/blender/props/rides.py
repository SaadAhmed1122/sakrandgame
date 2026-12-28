"""Parked motorbikes and the camel cart."""
import math
import numpy as np
from kit import *                                   # noqa: F403
from kit import A, Mesh, lin, rot


def bike(tank, seat='#15130f', turn=18, rack=True, visor=False, seg=12):
    """Generic 70-125 cc commuter, front towards -Y, about 1.9 m long."""
    m = Mesh()
    c = lin(tank)
    for y, w in ((-.62, .065), (.60, .075)):
        q = Mesh()
        wheel(q, (0, 0, 0), .285, w, seg, rim='#9da2a6', n_spokes=4, spoke_w=.007, depth=.17, hub=.05)
        m.merge(q, rot('z', turn if y < 0 else 0), (0, y, .285))
    P = [[(x * w, y, z) for x, z in ((-1, z0), (-.75, z1), (.75, z1), (1, z0))] for y, w, z0, z1 in ((-.40, .09, .74, .86), (-.24, .145, .68, .91), (-.02, .125, .68, .86), (.06, .08, .70, .80))]
    m.grid(P, PL, False, None, A([[c * .7, c * 1.25, c * 1.25, c * .7]] * 4), out=(0, -.15, .60))                    # tank
    P = [[(x * w, y, z + (.035 if abs(x) < .8 else 0)) for x in (-1, -.6, .6, 1)] for y, w, z in ((.0, .10, .755), (.22, .125, .765), (.46, .12, .79), (.70, .10, .83))]
    m.grid(P, RB, False, None, seat, out=(0, .3, .2))                                                               # seat
    m.box((0, .30, .69), (.17, .62, .13), PL, c * .9, skip='Z')                                                      # side panels
    m.box((0, .0, .38), (.22, .34, .20), ME, '#6d7174')                                                            # engine
    for k in range(2):
        m.box((0, -.13, .53 + .075 * k), (.17 + .02 * k, .17, .05), ME, '#a4a8ab')
    m.tube([(.12, -.15, .46), (.15, -.24, .32), (.15, .10, .25), (.16, .75, .33)], [.018, .020, .026, .042], 5, ME, '#c9cdd0')   # exhaust
    m.tube([(0, -.38, .80), (0, -.28, .45), (0, .10, .28), (0, .58, .30)], .022, 4, ME, '#26282a', False)
    R = rot('z', turn)
    o = A([0, -.38, 0])
    f = lambda x, y, z: tuple(o + R @ (A([x, y, z]) - o))
    for s in (-1, 1):
        m.tube([f(s * .065, -.40, .86), f(s * .065, -.62, .285)], .018, 4, ME, '#c0c4c7', False)
        m.tube([f(0, -.40, .93), f(s * .16, -.40, 1.00), f(s * .33, -.30, 1.00)], .012, 4, ME, '#c0c4c7', False)
        m.tube([f(s * .24, -.35, 1.0), f(s * .34, -.29, 1.0)], .019, 4, RB, '#151515')
        quad(m, [f(s * .20, -.37, 1.0), f(s * .215, -.37, 1.0), f(s * .262, -.37, 1.13), f(s * .248, -.37, 1.13)], ME, IRON)
        quad(m, [f(s * .20 + i, -.37, 1.11 + j) for i, j in ((0, 0), (s * .11, 0), (s * .11, .07), (0, .07))], ME, '#8a9094')
        m.box((s * .10, .62, .60), (.03, .05, .34), ME, '#c0c4c7', rot('x', 18), skip='zZ')                          # rear shocks
        m.box((s * .115, .70, .74), (.045, .05, .05), PL, '#e08a1a')
        m.box(f(s * .12, -.50, .88), (.045, .05, .05), PL, '#e08a1a', R)
    m.lathe([(.0, -.02), (.085, 0), (.075, .07), (0, .10)], 8, PL, c, f(0, -.535, .87), R @ rot('x', -90))            # headlamp shell
    m.ngon([f(.072 * math.cos(a), -.558, .87 + .072 * math.sin(a)) for a in np.arange(8) * math.pi / 4], 'M_Glass', '#ffffff', R @ A([0, -1, 0]))
    for y0, a0, a1, col, r in ((-.62, 22, 158, c, .305), (.60, 5, 128, c * .8, .315)):                              # mudguards
        an = np.radians(np.linspace(a0, a1, 5))
        rows = [[(x, y0 + r * math.cos(a), .285 + r * math.sin(a)) for a in an] for x in (-.05, .05)]
        if y0 < 0:
            rows = [[f(*q) for q in w] for w in rows]
        m.grid(rows, PL, False, None, col, out=(0, y0, .285))
    m.box((0, .80, .72), (.11, .05, .07), 'M_TailLight', '#ffffff')
    m.box((0, .83, .59), (.20, .012, .12), PL, '#d8b52a')
    if rack:
        for s in (-1, 1):
            m.tube([(s * .09, .62, .84), (s * .09, .92, .87)], .010, 3, ME, '#b4b8bb', False)
        m.box((0, .80, .87), (.20, .22, .012), ME, '#b4b8bb')
    m.tube([(.08, .05, .30), (.24, .10, .0)], .010, 3, ME, IRON, False)                                              # side stand
    return m


def parked_bikes():
    m, lo = Mesh(), Mesh()
    for k, (x, y, col, turn, yaw, kw) in enumerate(((-.78, .02, '#a81f22', 24, 4, {}), (0, -.05, '#17191d', 28, -3, {'rack': False}), (.78, .05, '#1f4f94', 20, 7, {'seat': '#4a2418'}))):
        R = rot('z', yaw) @ rot('y', 7)
        m.merge(bike(col, turn=turn, **kw), R, (x, y, .0))
        q = Mesh()
        for yy, t in ((-.62, turn), (.60, 0)):
            w = Mesh()
            P = [[(xx, r * math.cos(a), r * math.sin(a)) for a in np.arange(6) * math.pi / 3] for xx, r in ((0, .20), (.0, .29))]
            w.grid(P, RB, True, None, '#1a1a1a', out=(9, 0, 0))
            q.merge(w, rot('z', t), (0, yy, .285))
        q.box((0, -.17, .78), (.24, .42, .18), PL, col, skip='z')
        q.box((0, .33, .77), (.22, .68, .10), RB, '#1b1815', skip='z')
        q.box((0, 0, .44), (.2, .5, .3), ME, '#7c8083', skip='zZ')
        q.box((0, -.40, 1.0), (.62, .03, .03), ME, '#b0b4b7', rot('z', turn), skip='xXz')
        lo.merge(q, R, (x, y, 0))
    return m, lo, [[0, 0, 1.12, .95, 1.0]]


def loft(m, rings, mat, col, shade=None):
    C = None
    b = lin(col)
    n = len(rings[0])
    C = A([[b * (.72 + .36 * (math.sin(2 * math.pi * k / n) * .5 + .5)) for k in range(n)] for _ in rings])
    m.grid(rings, mat, True, None, C)


def ring_y(y, z, w, h, n=8, x=0):
    return [(x + w * math.cos(2 * math.pi * k / n), y, z + h * math.sin(2 * math.pi * k / n)) for k in range(n)]


def camel(m, y0, col='#b98d5c'):
    """Dromedary: one hump, long curved neck, thin jointed legs, big feet. Head at -Y."""
    body = [(-.78, 1.42, .10, .14), (-.62, 1.40, .24, .30), (-.30, 1.37, .32, .36), (-.06, 1.40, .33, .39), (.24, 1.40, .33, .39), (.58, 1.37, .29, .33), (.82, 1.36, .12, .18)]
    hump = {-.30: .06, -.06: .36, .24: .34, .58: .05}
    rings = []
    for y, z, w, h in body:
        r = ring_y(y0 + y, z, w, h)
        r = [(x, yy, zz + hump.get(y, 0) * (1 if k == 2 else .52 if k in (1, 3) else 0)) for k, (x, yy, zz) in enumerate(r)]
        rings.append(r)
    loft(m, rings, FA, col)
    neck = [(y0 - .55, 1.36, .25), (y0 - .88, 1.22, .165), (y0 - 1.17, 1.30, .115), (y0 - 1.33, 1.60, .090), (y0 - 1.38, 1.95, .080)]
    m.tube([(0, y, z) for y, z, _ in neck], [r for *_, r in neck], 5, FA, col, False, up=(1, 0, 0))
    head = [ring_y(y0 - 1.26, 1.96, .055, .06, 6), ring_y(y0 - 1.38, 2.00, .088, .105, 6), ring_y(y0 - 1.54, 1.97, .066, .075, 6), ring_y(y0 - 1.70, 1.91, .052, .055, 6), ring_y(y0 - 1.76, 1.895, .040, .042, 6), ring_y(y0 - 1.77, 1.893, .0, .0, 6)]
    loft(m, head, FA, col)
    for s in (-1, 1):
        m.ngon([(s * .045, y0 - 1.36, 2.07), (s * .12, y0 - 1.31, 2.17), (s * .075, y0 - 1.30, 2.03)], FA, '#8f6a42', (0, -1, 0))
        quad(m, [(s * .084, y0 - 1.47 + i * .018, 2.0 + j * .014) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], PL, '#120d0a', normal=(s, 0, 0))
        for y, zt, kx in ((-.50, 1.22, -.02), (.58, 1.20, .07)):
            ph = .10 * s * (1 if y < 0 else -1)
            P = [(s * .19, y0 + y, zt), (s * .18, y0 + y + kx + ph * .4, .66), (s * .17, y0 + y - kx * .5 + ph, .10), (s * .17, y0 + y - .05 + ph, .0)]
            m.tube(P, [.115, .062, .042, .085], 4, FA, lin(col) * .88, False, up=(0, 1, 0))
    m.tube([(0, y0 + .84, 1.42), (0, y0 + .93, 1.15), (0, y0 + .92, .85)], [.03, .02, .035], 3, FA, '#6d4d30', False)


def camel_cart():
    m = Mesh()
    cy = 1.35
    camel(m, -1.15)
    P = [[(x, -1.15 + y, z) for x, z in ((-.365, 1.30), (-.262, 1.90), (0, 2.185), (.262, 1.90), (.365, 1.30))] for y in (-.06, .24)]
    m.grid(P, 'M_Ajrak', False, None, '#ffffff', out=(0, -1.0, 1.3))                                                 # saddle cloth over the hump
    m.box((0, cy, .92), (1.75, 2.7, .10), W, '#9a6f45', skip='z')
    for s in (-1, 1):
        m.box((s * .86, cy, 1.10), (.05, 2.7, .28), W, '#2f6f8a', skip='z')
        m.tube([(s * .46, cy - 1.30, .92), (s * .42, -1.45, 1.22)], [.045, .034], 4, W, WOOD, False)
        q = Mesh()
        wheel(q, (0, 0, 0), .42, .20, 10, '#232323', '#b5452c', 0, depth=.40)
        q.cyl((-.06, 0, 0), (.06, 0, 0), .262, 5, W, '#b5452c')
        m.merge(q, None, (s * .98, cy + .1, .42))
    m.box((0, cy + .1, .60), (1.8, .12, .56), W, '#7d5232', skip='xXzZ')
    for k, (x, y, z, a) in enumerate(((-.40, .72, .97, 90), (.40, .74, .97, 88), (-.40, 1.62, .97, 92), (.42, 1.60, .97, 86))):
        sack(m, (x, y, z), (.90, .66, .28), ['#cdbb8e', '#e3dcc8', '#bfae84'][k % 3], a, 6, short=True)
    lo = Mesh()
    lo.box((0, cy, 1.05), (1.75, 2.7, .40), W, '#a98a62', skip='z')
    y = -1.15
    lo.box((0, y, 1.45), (.62, 1.5, .72), FA, '#b98d5c', taper=.55)
    lo.box((0, y - 1.12, 1.55), (.20, .5, .75), FA, '#b98d5c', rot('x', -28), skip='zZ')
    lo.box((0, y - 1.50, 1.97), (.15, .48, .18), FA, '#b98d5c', skip='')
    for s in (-1, 1):
        lo.box((s * .9, cy + .1, .42), (.2, .74, .74), RB, '#2c2622', skip='zZyY')
    for yy in (-.5, .56):
        lo.box((0, y + yy, .6), (.44, .10, 1.2), FA, '#8f6a42', skip='zZxX')
    return m, lo, [[0, 1.35, 1.08, 1.4, 1.5], [0, -1.35, .35, 1.1, 2.0]]
