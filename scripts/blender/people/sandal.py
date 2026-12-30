"""Leather chappal: a sole that follows the outline of the foot, two crossed bands and a heel strap laid over the skin."""
import math
import numpy as np
from mathutils import Vector
import drape
from meshkit import A, ss


def outline(P, y0, y1, n=22):
    """Left and right edge of the foot at n places between heel and toe."""
    out = []
    for y in np.linspace(y0, y1, n):
        near = P[(np.abs(P[:, 1] - y) < .009) & (P[:, 2] < .05)]
        out.append((near[:, 0].min(), near[:, 0].max()) if len(near) else out[-1])
    e = A(out)
    for _ in range(3):
        e[1:-1] = e[1:-1] * .5 + (e[:-2] + e[2:]) * .25
    return e


def sole(P):
    y0, y1 = P[:, 1].max() - .006, P[:, 1].min() + .006
    ys, e, m = np.linspace(y0, y1, 22), outline(P, y0, y1), 9
    V, F = [], []
    for z, grow in ((.0, .004), (.012, .008), (.0165, .006)):
        for k, y in enumerate(ys):
            t = k / 21
            pinch = math.sqrt(max(0, 1 - (2 * t - 1) ** 8))
            mid, half = (e[k, 0] + e[k, 1]) / 2, (e[k, 1] - e[k, 0]) / 2 * pinch + grow
            V += [(mid + half * s, y + (.012 if t < .5 else -.012) * abs(2 * t - 1) ** 6, z) for s in np.linspace(-1, 1, m)]
    row = 22 * m
    for lay, up in ((0, False), (2, True)):
        for k in range(21):
            for c in range(m - 1):
                a = lay * row + k * m + c
                q = (a, a + 1, a + m + 1, a + m)
                F.append(q if not up else q[::-1])
    for lay in (0, 1):
        ring = [k * m for k in range(22)] + [21 * m + c for c in range(1, m)] + [k * m + m - 1 for k in range(20, -1, -1)] + [c for c in range(m - 2, 0, -1)]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            F.append((lay * row + a, lay * row + b, (lay + 1) * row + b, (lay + 1) * row + a))
    return V, F


def band(bvh, line, width, base, lift=.0035, n=14, m=5):
    """A strap: line(t) gives a point inside the foot and the way out."""
    V, F = [], []
    for i in range(n):
        o, d, side = line(i / (n - 1))
        for j in range(m):
            q = o + side * width * (j / (m - 1) - .5)
            hit = bvh.ray_cast(Vector(q), Vector(d), .12)
            p = A(hit[0]) if hit[0] is not None else q + d * .03
            edge = -.0012 if j in (0, m - 1) else 0
            V.append(tuple(p + d * (lift + edge)))
    for i in range(n - 1):
        for j in range(m - 1):
            a = base + i * m + j
            F.append((a, a + 1, a + m + 1, a + m))
    return V, F


def sandals(h):
    V, F = [], []
    for s in (1, -1):
        P = h.V[h.body & (h.V[:, 2] < .16) & (h.V[:, 0] * s > 0)]
        cx = float(P[:, 0].mean())
        bvh = drape.tree(drape.obj('foot', h.V, [tuple(p.vertices) for p in h.ob.data.polygons if all(h.body[i] for i in p.vertices) and h.V[p.vertices[0], 2] < .2 and h.V[p.vertices[0], 0] * s > 0]))
        parts = [sole(P)]

        def vamp(tilt):
            def line(t):
                a = math.pi * (t * 1.10 - .05)
                y = -.088 + tilt * math.cos(a)
                return A([cx + s * .008, y, .022]), A([math.cos(a), 0, math.sin(a)]), A([0, 1, 0])
            return line

        def heel(t):
            a = math.pi * (1.36 * t - .18)
            return A([cx, .012, .052 - .010 * math.sin(a)]), A([math.cos(a), math.sin(a), 0]), A([0, 0, 1])
        for line, w in ((vamp(.022), .034), (vamp(-.022), .034), (heel, .017)):
            parts.append(band(bvh, line, w, 0))
        for v, f in parts:
            b = len(V)
            V += v
            F += [tuple(b + i for i in q) for q in f]
    ob = drape.obj('Shoes', V, F)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


__all__ = ['sandals', 'ss']
