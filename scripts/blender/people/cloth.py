"""Cloth: a small position-based solver, and helpers to read and write Blender meshes."""
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from meshkit import A

GRAVITY, STEP = 1.6, 1 / 60      # light, because the threads are solved in few rounds and would stretch under full weight


def obj(name, V, F, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F])
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def verts(ob):
    P = np.empty(len(ob.data.vertices) * 3)
    ob.data.vertices.foreach_get('co', P)
    return P.reshape(-1, 3)


def set_verts(ob, P):
    ob.data.vertices.foreach_set('co', np.asarray(P, float).ravel())
    ob.data.update()


def faces(ob):
    return [tuple(p.vertices) for p in ob.data.polygons]


def apply(ob, kind, **values):
    bpy.context.view_layer.objects.active = ob
    md = ob.modifiers.new('m', kind)
    for k, v in values.items():
        setattr(md, k, v)
    bpy.ops.object.modifier_apply(modifier=md.name)


def tree(*obs):
    V, F = [], []
    for o in obs:
        b = len(V)
        V += [Vector(v) for v in verts(o)]
        F += [tuple(b + i for i in f) for f in faces(o)]
    return BVHTree.FromPolygons(V, F)


class Springs:
    """All pairs of points that keep their distance, solved together."""

    def __init__(self, ij, rest, stiff, n):
        self.i, self.j, self.rest, self.stiff = ij[:, 0], ij[:, 1], rest, stiff
        self.count = np.maximum(np.bincount(ij.ravel(), minlength=n), 1)[:, None]

    def solve(self, P, free, shrink_only=None):
        d = P[self.j] - P[self.i]
        L = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
        c = (L - self.rest) * self.stiff
        if shrink_only is not None:                                  # cloth resists pulling far more than pushing together
            c = np.where(c < 0, c * shrink_only, c)
        wi, wj = free[self.i], free[self.j]
        move = d / L[:, None] * (c / np.maximum(wi + wj, 1e-9))[:, None]
        D = np.zeros_like(P)
        for k in range(3):
            D[:, k] = np.bincount(self.i, move[:, k] * wi, len(P)) - np.bincount(self.j, move[:, k] * wj, len(P))
        return P + D / self.count * 1.7


def pairs(ob):
    """Threads (edges and diagonals) and bends (points two threads apart)."""
    F, edge, diag = faces(ob), set(), set()
    around = {}
    for f in F:
        n = len(f)
        for k in range(n):
            a, b = f[k], f[(k + 1) % n]
            edge.add((min(a, b), max(a, b)))
            around.setdefault(a, set()).add(b)
            around.setdefault(b, set()).add(a)
        if n == 4:
            diag |= {tuple(sorted((f[0], f[2]))), tuple(sorted((f[1], f[3])))}
    P, bend = verts(ob), set()
    for v, ns in around.items():
        ns = sorted(ns)
        for x, a in enumerate(ns):
            for b in ns[x + 1:]:
                u, w = P[a] - P[v], P[b] - P[v]
                if u @ w < -.8 * np.linalg.norm(u) * np.linalg.norm(w):
                    bend.add((a, b))
    return np.array(sorted(edge)), np.array(sorted(diag)), np.array(sorted(bend))


def fall(ob, under, pin, grow, leash, bend=.12, frames=110, gap=.005, rounds=14, seed=3, limit=None):
    """pin(p): 1 where the cloth is sewn to something. grow(p, d): how much longer than the cut a thread at p in direction d is: extra cloth has to fold.
    leash(p): how far the point may move from where the tailor put it."""
    P, n = verts(ob), len(ob.data.vertices)
    bvh, free = tree(*under), 1 - np.clip([float(pin(p)) for p in P], 0, 1)
    sets = []
    for ij, stiff in zip(pairs(ob), (1.0, .35, bend)):
        d = P[ij[:, 1]] - P[ij[:, 0]]
        L = np.linalg.norm(d, axis=1)
        mid, way = (P[ij[:, 0]] + P[ij[:, 1]]) / 2, d / np.maximum(L, 1e-9)[:, None]
        sets.append(Springs(ij, L * (1 + A([grow(m, w) for m, w in zip(mid, way)])), stiff, n))
    start, reach, v = P.copy(), A([leash(p) for p in P])[:, None], np.zeros_like(P)
    P = P + smooth_noise(P, seed) * (free[:, None] * .004)               # where a fold begins is chance
    for _ in range(frames):
        Q = P + (v * .97 * STEP - A([0, 0, GRAVITY]) * STEP ** 2) * free[:, None]
        planes = touch(bvh, Q)
        for r in range(rounds):
            Q = sets[0].solve(Q, free, .5)
            Q = sets[1].solve(Q, free, .3)
            Q = sets[2].solve(Q, free)
            off = Q - start
            far = np.linalg.norm(off, axis=1, keepdims=True)
            Q = start + off * np.minimum(1, reach / np.maximum(far, 1e-9))
            Q = keep_out(Q, planes, gap, free)
            if limit is not None:
                Q = limit(Q)
        v = np.clip((Q - P) / STEP, -1.5, 1.5)
        v[planes[2] < gap * 1.6] *= .35                               # friction on the skin
        P = Q
    set_verts(ob, P)
    return ob


def smooth_noise(P, seed):
    rng = np.random.default_rng(seed)
    k, ph = rng.normal(size=(24, 3)) * 34, rng.random((24, 3)) * 6.28
    return sum(np.sin((P @ k[i])[:, None] + ph[i]) for i in range(24)) / 5


def touch(bvh, P):
    q, m, d = np.zeros_like(P), np.zeros_like(P), np.zeros(len(P))
    for i, p in enumerate(P):
        a, b, _, _ = bvh.find_nearest(Vector(p))
        q[i], m[i] = a, b
        d[i] = (Vector(p) - a).dot(b)
    away = P - q
    far = np.linalg.norm(away, axis=1)
    out = (d > 0) & (far > .004)                                      # outside: push along the shortest way, not along one flat face
    m[out] = away[out] / far[out][:, None]
    return q, m, np.where(d > 0, far, d)


def keep_out(P, planes, gap, free):
    q, m, d = planes
    s = ((P - q) * m).sum(1)
    fix = (s < gap) & (d < .06) & (d > -.09)
    P[fix] += m[fix] * (gap - s[fix])[:, None] * np.minimum(free[fix] * 4, 1)[:, None]
    return P
