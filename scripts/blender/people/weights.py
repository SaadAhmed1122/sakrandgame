"""Which bones move a point of the clothes."""
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
import drape
from human import top_weights
from meshkit import A, ss
from rig import ORDER, w_leg, w_trunk


def skin_weights(h):
    """Weights at any place: those of the nearest skin; below the waist the cloth hangs between both legs."""
    keep = np.nonzero(h.body)[0]
    kd = KDTree(len(keep))
    for k, i in enumerate(keep):
        kd.insert(Vector(h.V[i]), k)
    kd.balance()

    def at(p):
        w = np.zeros(len(ORDER))
        for _, k, d in kd.find_n(Vector(p), 8):
            w += h.W[keep[k]] / (d + .004)
        w /= w.sum()
        if abs(p[0]) < .235 and p[2] < 1.16:
            t = np.zeros(len(ORDER))
            for n, v in w_trunk(p).items():
                t[ORDER.index(n)] = v
            k = float(ss(p[2], 1.14, 1.02))
            w = w * (1 - k) + t * k
        return w
    return at


def leg_weights(ob):
    """Each leg of the trousers follows its own leg, also where it reaches over the middle."""
    P, group = drape.verts(ob), list(range(len(ob.data.vertices)))

    def find(i):
        while group[i] != i:
            group[i] = group[group[i]]
            i = group[i]
        return i
    for a, b in ob.data.edge_keys:
        group[find(a)] = find(b)
    root = A([find(i) for i in range(len(P))])
    W = np.zeros((len(P), len(ORDER)))
    for r in set(root):
        mine = root == r
        side = 'L' if P[mine][:, 0].mean() > 0 else 'R'
        for i in np.nonzero(mine)[0]:
            for n, v in w_leg((abs(P[i][0]), *P[i][1:]), side).items():
                W[i, ORDER.index(n)] = v
    return W


def trouser_weights(ob):
    P = drape.verts(ob)
    W = np.zeros((len(P), len(ORDER)))
    for i, p in enumerate(P):
        left, seat = float(ss(p[0], -.018, .018)), float(ss(p[2], .84, .93))
        for w, k in ((w_leg((abs(p[0]), *p[1:]), 'L'), left * (1 - seat)), (w_leg((abs(p[0]), *p[1:]), 'R'), (1 - left) * (1 - seat)), (w_trunk(p, False), seat)):
            for n, v in w.items():
                W[i, ORDER.index(n)] += v * k
    return W


def set_weights(ob, W):
    ob.vertex_groups.clear()
    for n in ORDER:
        ob.vertex_groups.new(name=n)
    for i, row in enumerate(top_weights(W, 4)):
        for n, v in row.items():
            ob.vertex_groups[n].add([i], v, 'REPLACE')
