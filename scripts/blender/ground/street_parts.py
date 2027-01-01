"""Parts of the ground that stand up: the divider of Main Road and the painted flyover. See docs/DECISIONS.md, D85.

Every function gets quad(material, points, uv) from build_ground.py. Points go counter-clockwise as seen from outside.
"""
import math

PAINTS = ("M_Concrete", "M_Kerb", "M_Paint")     # of a piece of divider: bare, black and yellow, white
FOOT, TOP, HIGH = .24, .17, .44                  # half width at the ground and at the top, height
COLUMNS, RADIUS, SIDES = (-4.2, 0, 4.2), .55, 10
HEAD, HEAD_LONG, HEAD_WIDE = 1.1, .75, 6.1       # cross head of a pier: height, half length along the deck, half width


def dividers(rows, quad):
    for x0, y0, x1, y1, paint in rows:
        L = math.dist((x0, y0), (x1, y1)); ux, uy = (x1 - x0) / L, (y1 - y0) / L; mat = PAINTS[paint]
        at = lambda s, o, z: (x0 + ux * s - uy * o, y0 + uy * s + ux * o, z)
        for (o0, z0), (o1, z1) in (((-FOOT, 0), (-TOP, HIGH)), ((-TOP, HIGH), (TOP, HIGH)), ((TOP, HIGH), (FOOT, 0))):
            quad(mat, [at(0, o0, z0), at(L, o0, z0), at(L, o1, z1), at(0, o1, z1)], [(o0 + z0, 0), (o0 + z0, L), (o1 + z1, L), (o1 + z1, 0)])
        for s, sg in ((0, 1), (L, -1)):
            quad(mat, [at(s, FOOT * sg, 0), at(s, -FOOT * sg, 0), at(s, -TOP * sg, HIGH), at(s, TOP * sg, HIGH)], [(0, 0), (.48, 0), (.4, HIGH), (.08, HIGH)])


def piers(rows, quad):
    """Round columns under a cross head with sloping ends, painted all over like an ajrak."""
    for x, y, deg, high in rows:
        a = math.radians(deg); ux, uy = math.cos(a), math.sin(a)
        at = lambda s, o, z: (x + ux * s - uy * o, y + uy * s + ux * o, z)
        for o in COLUMNS:
            ring = [(math.cos(k * math.tau / SIDES) * RADIUS, math.sin(k * math.tau / SIDES) * RADIUS) for k in range(SIDES + 1)]; part = math.tau * RADIUS / SIDES
            for k in range(SIDES):
                (s0, o0), (s1, o1) = ring[k], ring[k + 1]
                quad("M_FlyAjrak", [at(s0, o + o0, 0), at(s1, o + o1, 0), at(s1, o + o1, high - HEAD), at(s0, o + o0, high - HEAD)], [(k * part, 0), ((k + 1) * part, 0), ((k + 1) * part, high - HEAD), (k * part, high - HEAD)])
        lo, hi, n, w = high - HEAD, high, HEAD_LONG, HEAD_WIDE
        for sg in (1, -1):        # long sides, lower at the ends like a wing
            p = [at(n * sg, -w * sg, hi), at(n * sg, -w * sg, hi - .45), at(n * sg, -(w - 1.6) * sg, lo), at(n * sg, (w - 1.6) * sg, lo), at(n * sg, w * sg, hi - .45), at(n * sg, w * sg, hi)]
            uv = [(-w, hi), (-w, hi - .45), (-w + 1.6, lo), (w - 1.6, lo), (w, hi - .45), (w, hi)]
            for i, j, k in ((0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)): quad("M_FlyAjrak", [p[i], p[j], p[k]], [uv[i], uv[j], uv[k]])
            end = [at(-n * sg, w * sg, hi - .45), at(n * sg, w * sg, hi - .45), at(n * sg, w * sg, hi), at(-n * sg, w * sg, hi)]
            quad("M_FlyAjrak", end if sg < 0 else end[::-1], [(0, 0), (1.5, 0), (1.5, .45), (0, .45)])
            slope = [at(-n, (w - 1.6) * sg, lo), at(n, (w - 1.6) * sg, lo), at(n, w * sg, hi - .45), at(-n, w * sg, hi - .45)]
            quad("M_FlyAjrak", slope if sg < 0 else slope[::-1], [(0, 0), (1.5, 0), (1.5, 1.7), (0, 1.7)])
        quad("M_FlyAjrak", [at(-n, w - 1.6, lo), at(n, w - 1.6, lo), at(n, -w + 1.6, lo), at(-n, -w + 1.6, lo)][::-1], [(0, 0), (1.5, 0), (1.5, 9), (0, 9)])


def end_wall(p, toward, half, quad):
    """Light blue wall with a band of flowers that closes the earth bank under the end of a deck, with a painted kerb at its foot. toward: direction to the open side."""
    ux, uy = toward; z = p[2] - .9
    at = lambda s, o, h: (p[0] + ux * s - uy * o, p[1] + uy * s + ux * o, h)
    for mat, s, z0, z1 in (("M_WallBlue", .1, 0, z), ("M_FlyFlowers", .13, z * .42, z * .42 + 1.2), ("M_Kerb", .3, 0, .4)):
        uv = [(z0, -half), (z0, half), (z1, half), (z1, -half)] if mat == "M_Kerb" else [(-half / 1.2, 0), (half / 1.2, 0), (half / 1.2, 1), (-half / 1.2, 1)] if mat == "M_FlyFlowers" else [(-half, z0), (half, z0), (half, z1), (-half, z1)]
        quad(mat, [at(s, -half, z0), at(s, half, z0), at(s, half, z1), at(s, -half, z1)], uv)
    quad("M_Kerb", [at(.3, -half, .4), at(.3, half, .4), at(.1, half, .4), at(.1, -half, .4)], [(0, -half), (0, half), (.2, half), (.2, -half)])


def flowers(a, b, foot, high, quad, every=3.2, wide=1.5):
    """Painted panels on the white inner side of a parapet, from a to b as seen from the road: points of its foot, with their height."""
    L = math.dist(a[:2], b[:2]); n = int(L // every)
    for k in range(n):
        s0 = L * (k + .5) / n - wide / 2; p = [[a[i] + (b[i] - a[i]) * s / L for i in range(3)] for s in (s0, s0 + wide)]
        quad("M_FlyFlowers", [(*p[0][:2], p[0][2] + foot), (*p[1][:2], p[1][2] + foot), (*p[1][:2], p[1][2] + high), (*p[0][:2], p[0][2] + high)], [(0, 0), (wide / .8, 0), (wide / .8, (high - foot) / .8), (0, (high - foot) / .8)])
