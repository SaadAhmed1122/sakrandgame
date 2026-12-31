"""Narrow stalls that lean against a bare wall. The goods are a photograph (scripts/blender/goods); the variant of each stall chooses the trade."""
from kit import W, Mesh, quad

GOODS, EM, TI = 'M_Goods', 'M_Emissive', 'M_MetalCorrugated'
HALF, CUT = 1.62, 1 / 3


def picture(m, x0, x1, low, high, u0, u1, v0, v1, col=(1, 1, 1)):
    """Part of the photograph between two edges, each (y, z)."""
    p = [(x0, *low), (x1, *low), (x1, *high), (x0, *high)]
    m.add(p, [[0, 1, 2, 3]], GOODS, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], col, None, False)


def wall_stall():
    m = Mesh()
    m.box((0, .245, 1.35), (2 * HALF + .1, .03, 1.7), W, '#7a5a3c', skip='zxX')
    picture(m, -HALF, HALF, (.2, .82), (.2, 2.16), 0, 1, CUT + 2 * CUT * .28, 1)
    picture(m, -HALF, HALF, (-.27, .3), (.13, .84), 0, 1, 0, CUT)
    m.box((0, -.02, .15), (2 * HALF, .5, .3), W, '#8a6a48', skip='zZY')
    for s in (-1, 1):
        x = s * HALF
        quad(m, [(x, -.27, .3), (x, .26, .3), (x, .26, .84), (x, .13, .84)], W, '#6d4a30', normal=(s, 0, 0))
        m.box((x, .1, 1.3), (.05, .05, 2.6), W, '#6d4a30', skip='zZ')
        m.tube([(x, .1, 2.0), (x, -.4, 2.33)], .014, 3, W, '#8f8a80', False)
    for k in range(5):                                        # goods that hang from the edge of the roof
        x = -1.3 + .65 * k
        picture(m, x - .13, x + .13, (-.3, 1.72 - .07 * (k % 2)), (-.3, 2.2), .1 + .16 * k, .18 + .16 * k, .62, .86)
        quad(m, [(x - .13, -.29, 1.72 - .07 * (k % 2)), (x + .13, -.29, 1.72 - .07 * (k % 2)), (x + .13, -.29, 2.2), (x - .13, -.29, 2.2)], W, '#8a7a64', normal=(0, 1, 0))
    m.tube([(-HALF, -.3, 2.21), (HALF, -.3, 2.21)], .012, 4, W, '#8f8a80', False)
    for k in range(4):                                        # lapped tin sheets
        x0, x1, z = -1.72 + .86 * k, -.82 + .86 * k, .012 * (k % 2)
        q = [(x0, -.5, 2.3 + z), (x1, -.5, 2.3 + z), (x1, .28, 2.62 + z), (x0, .28, 2.62 + z)]
        uv = [(x0, 0), (x1, 0), (x1, .85), (x0, .85)]
        quad(m, q, TI, ('#c9c2b4', '#b08a6c', '#bdb8ac', '#a89a88')[k], uv, (0, 0, 1))
        quad(m, [(x, y, zz - .01) for x, y, zz in q], TI, '#8f887c', uv, (0, 0, -1))
    m.box((0, -.5, 2.25), (3.46, .025, .15), W, '#9a5a3a', skip='zZxX')      # strip along the edge: the roof is seen from the side as well
    m.tube([(0, -.05, 2.42), (0, -.05, 2.24)], .006, 3, W, '#1c1c1c', False)
    m.cyl((0, -.05, 2.12), (0, -.05, 2.24), .035, 6, EM, '#ffe6b0')
    lo = Mesh()
    picture(lo, -HALF, HALF, (.2, .84), (.2, 2.2), 0, 1, CUT + 2 * CUT * .28, 1)
    picture(lo, -HALF, HALF, (-.27, .0), (.13, .84), 0, 1, 0, CUT)
    quad(lo, [(-1.72, -.5, 2.3), (1.72, -.5, 2.3), (1.72, .28, 2.62), (-1.72, .28, 2.62)], TI, '#b5aa9a', normal=(0, 0, 1))
    quad(lo, [(-1.72, -.5, 2.29), (1.72, -.5, 2.29), (1.72, .28, 2.61), (-1.72, .28, 2.61)], TI, '#8f887c', normal=(0, 0, -1))
    lo.box((0, -.5, 2.25), (3.46, .025, .15), W, '#9a5a3a', skip='zZxXY')
    return m, lo, [(0, 0, 1.62, .26, 2.3)]
