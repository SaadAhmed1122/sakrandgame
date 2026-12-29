"""Small deterministic mesh toolkit shared by the character, prop and flora builders.

Colours are given as sRGB hex or tuples and stored LINEAR in the corner attribute `Col` (glTF COLOR_0).
"""
import math
import bpy
import numpy as np

A = np.asarray


def lin(c):
    """sRGB hex string / tuple -> linear rgb array."""
    if isinstance(c, str):
        c = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = A(c, float)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def ss(x, a, b):
    """Smoothstep from a to b (a may be larger than b)."""
    t = np.clip((A(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    v = A(v, float)
    return v / (np.linalg.norm(v) or 1)


def rot(axis, deg):
    """3x3 rotation about 'x', 'y', 'z' or a vector."""
    a = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}.get(axis) if isinstance(axis, str) else unit(axis)
    x, y, z = a
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    K = A([[0, -z, y], [z, 0, -x], [-y, x, 0]], float)
    return np.eye(3) + s * K + (1 - c) * (K @ K)


def catmull(xs, table, x):
    """Smooth monotone-ish interpolation of table rows (xs ascending) at x."""
    xs, T = A(xs, float), A(table, float)
    if x <= xs[0]:
        return T[0]
    if x >= xs[-1]:
        return T[-1]
    i = int(np.searchsorted(xs, x) - 1)
    h = xs[i + 1] - xs[i]
    t = (x - xs[i]) / h

    def slope(k):
        if k == 0 or k == len(xs) - 1:
            j = min(k, len(xs) - 2)
            return (T[j + 1] - T[j]) / (xs[j + 1] - xs[j])
        return (T[k + 1] - T[k - 1]) / (xs[k + 1] - xs[k - 1])
    m0, m1 = slope(i) * h, slope(i + 1) * h
    return ((2 * t**3 - 3 * t**2 + 1) * T[i] + (t**3 - 2 * t**2 + t) * m0 + (-2 * t**3 + 3 * t**2) * T[i + 1] + (t**3 - t**2) * m1)


def snap_edge(P, F):
    """Slides the first points outside a garment (F < 0) onto its true outline, so it is cut along a curve and not along the grid.
    Columns wrap around. Returns new points and field."""
    Q, G = P.copy(), F.copy()
    nr, nc = F.shape
    for r in range(nr):
        for c in range(nc):
            if F[r, c] >= 0:
                continue
            for ring in (((0, 1), (0, -1), (1, 0), (-1, 0)), ((1, 1), (1, -1), (-1, 1), (-1, -1))):
                hits = [(r + i, (c + j) % nc) for i, j in ring if 0 <= r + i < nr and F[r + i, (c + j) % nc] > 0]
                if hits:
                    Q[r, c] = np.mean([P[r, c] + (P[h] - P[r, c]) * F[r, c] / (F[r, c] - F[h]) for h in hits], axis=0)
                    G[r, c] = 0
                    break
    return Q, G


class Mesh:
    """Accumulates parts, then becomes one Blender mesh."""

    def __init__(self):
        self.V, self.W, self.F, self.M, self.U, self.C, self.S = [], [], [], [], [], [], []

    def add(self, verts, faces, mat, uv=None, col=(1, 1, 1), w=None, smooth=True):
        """uv, col: one value, one per vertex, or one list per face corner. w: list of {bone: weight}."""
        b, nv = len(self.V), len(verts)
        self.V.extend([tuple(map(float, v)) for v in verts])
        self.W.extend(w if w is not None else [None] * nv)
        col = lin(col) if isinstance(col, str) else col
        one = not hasattr(col[0], '__len__')
        for i, f in enumerate(faces):
            self.F.append(tuple(b + k for k in f))
            self.M.append(mat)
            self.S.append(smooth)
            self.C.append([tuple(col)] * len(f) if one else [tuple(col[k]) for k in f] if len(col) == nv and not hasattr(col[0][0], '__len__') else [tuple(q) for q in col[i]])
            if uv is None:
                self.U.append(self._box_uv([verts[k] for k in f]))
            else:
                self.U.append([tuple(uv[k]) for k in f] if len(uv) == nv and not hasattr(uv[0][0], '__len__') else [tuple(q) for q in uv[i]])
        return b

    @staticmethod
    def _box_uv(p):
        p = A(p, float)
        n = np.abs(np.cross(p[1] - p[0], p[2] - p[0]))
        k = int(np.argmax(n))
        a, b = [(1, 2), (0, 2), (0, 1)][k]
        return [(q[a], q[b]) for q in p]

    # ---- grids and lofts ----
    def grid(self, P, mat, closed=True, uv=None, col=(1, 1, 1), fcol=None, w=None, mask=None, smooth=True, out=None, flip=None, sym=False):
        """P[r][c]: rows x columns of points. uv[r][c] needs one more column when closed.
        fcol[r][c]: per-face colour. mask[r][c]: keep face. Orientation is automatic unless flip is given."""
        P = A(P, float)
        nr, nc = P.shape[:2]
        fc = nc if closed else nc - 1
        if uv is None:
            uv = metric_uv(P, closed)
        faces, uvs, cols = [], [], []
        col = lin(col) if isinstance(col, str) else A(col, float)
        if flip is None:
            s = 0.0
            for r in range(nr - 1):
                ctr = (P[r].mean(0) + P[r + 1].mean(0)) / 2 if out is None else A(out, float)
                for c in range(fc):
                    a, b, d = P[r][c], P[r][(c + 1) % nc], P[r + 1][c]
                    e = P[r + 1][(c + 1) % nc]
                    n = np.cross(e - a, d - b)
                    s += n @ ((a + b + d + e) / 4 - ctr)
            flip = s < 0
        for r in range(nr - 1):
            for c in range(fc):
                if mask is not None and not mask[r][c]:
                    continue
                c2 = (c + 1) % nc
                q = [(r, c, c), (r, c2, c + 1), (r + 1, c2, c + 1), (r + 1, c, c)]
                pts = [tuple(np.round(P[i][j], 7)) for i, j, _ in q]
                q = [k for n, k in enumerate(q) if pts[n] != pts[n - 1]]
                if len(q) < 3:
                    continue
                if flip:
                    q = q[::-1]
                if len(q) == 4 and sym:                         # mirrored diagonals left and right
                    k = 1 if (P[r][c][0] + P[r][(c + 1) % nc][0]) * (1 if not flip else 1) > 0 else 0
                    k ^= int(flip)
                    q = q[k:] + q[:k]
                    q = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
                else:
                    q = [q]
                for t in q:
                    faces.append([i * nc + j for i, j, _ in t])
                    uvs.append([uv[i][k] for i, _, k in t])
                    if fcol is not None:
                        cols.append([fcol[r][c]] * len(t))
                    elif col.ndim == 3:
                        cols.append([col[i][j] for i, j, _ in t])
                    else:
                        cols.append([col] * len(t))
        ww = None if w is None else [w[r][c] for r in range(nr) for c in range(nc)]
        self.add(P.reshape(-1, 3), faces, mat, uvs, cols, ww, smooth)
        return flip

    def tube(self, path, radii, n, mat, col=(1, 1, 1), caps=True, smooth=True, w=None, up=(0, 0, 1), squash=1.0, uvscale=1.0):
        """Round tube along path. radii: number or list."""
        path = A(path, float)
        m = len(path)
        radii = np.broadcast_to(A(radii, float), (m,))
        rings, ref = [], None
        for i in range(m):
            t = unit(path[min(i + 1, m - 1)] - path[max(i - 1, 0)])
            if ref is None:
                ref = A(up, float) if abs(t @ unit(up)) < .95 else A([1., 0, 0])
            a = unit(np.cross(t, ref))
            b = np.cross(a, t)
            ref = b
            rings.append([path[i] + radii[i] * (math.cos(2 * math.pi * k / n) * a + squash * math.sin(2 * math.pi * k / n) * b) for k in range(n)])
        ww = None if w is None else [[w[i]] * n for i in range(m)]
        c = lin(col) if isinstance(col, str) else col
        uv = metric_uv(A(rings), True) * uvscale
        self.grid(rings, mat, True, uv, c, w=ww, smooth=smooth)
        if caps:
            for r, s in ((0, -1), (m - 1, 1)):
                if radii[r] > 1e-4:
                    self.ngon(rings[r], mat, c, s * (path[min(r + 1, m - 1)] - path[max(r - 1, 0)]), smooth=False, w=None if w is None else w[r])

    def ngon(self, pts, mat, col=(1, 1, 1), normal=None, smooth=False, uv=None, w=None):
        pts = A(pts, float)
        if normal is not None:
            nn = sum(np.cross(pts[i] - pts[0], pts[i + 1] - pts[0]) for i in range(1, len(pts) - 1))
            if nn @ A(normal, float) < 0:
                pts = pts[::-1]
                uv = None if uv is None else uv[::-1]
        self.add(pts, [list(range(len(pts)))], mat, uv, col, None if w is None else [w] * len(pts), smooth)

    def box(self, c, s, mat, col=(1, 1, 1), R=None, skip='', taper=1.0, ao=None):
        """Box centred at c with size s. skip: any of 'xXyYzZ' faces to leave out. taper scales the top."""
        h = A(s, float) / 2
        corners = A([[sx * h[0] * (taper if sz > 0 else 1), sy * h[1] * (taper if sz > 0 else 1), sz * h[2]] for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)])
        P = (corners if R is None else corners @ A(R).T) + A(c, float)
        Fs = {'z': (0, 2, 3, 1), 'Z': (4, 5, 7, 6), 'y': (0, 1, 5, 4), 'Y': (2, 6, 7, 3), 'x': (0, 4, 6, 2), 'X': (1, 3, 7, 5)}
        F = [f for k, f in Fs.items() if k not in skip]
        uv = [self._box_uv(corners[list(f)]) for f in F]
        col = lin(col) if isinstance(col, str) else A(col, float)
        cols = col if ao is None else [col * (ao if i < 4 else 1) for i in range(8)]
        self.add(P, F, mat, uv, cols, None, False)

    def cyl(self, a, b, r, n, mat, col=(1, 1, 1), r2=None, caps=True, smooth=True):
        self.tube([a, b], [r, r if r2 is None else r2], n, mat, col, caps, smooth)

    def lathe(self, prof, n, mat, col=(1, 1, 1), c=(0, 0, 0), R=None, smooth=True, cols=None):
        """prof: [(radius, z)...] bottom to top."""
        P = A([[(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for k in range(n)] for r, z in prof], float)
        P = (P if R is None else P @ A(R).T) + A(c, float)
        fc = None if cols is None else [[lin(q)] * n for q in cols]
        self.grid(P, mat, True, None, col, fcol=fc, smooth=smooth)

    def merge(self, o, R=None, t=(0, 0, 0), s=1.0):
        R = np.eye(3) if R is None else R
        b = len(self.V)
        self.V.extend([tuple(R @ (A(v) * s) + A(t, float)) for v in o.V])
        self.F.extend([tuple(b + k for k in f) for f in o.F])
        for k in 'WMUCS':
            getattr(self, k).extend(getattr(o, k))

    def tris(self):
        return sum(len(f) - 2 for f in self.F)

    # ---- Blender ----
    def build(self, name, materials, scale=1.0, weld=False):
        used, mp, seen = [], {}, {}
        for i in sorted({i for f in self.F for i in f}):           # weld coincident points so seams shade smoothly
            key = tuple(round(k, 5) for k in self.V[i]) if weld else i
            if key not in seen:
                seen[key] = len(used)
                used.append(i)
            mp[i] = seen[key]
        V = [tuple(k * scale for k in self.V[i]) for i in used]
        me = bpy.data.meshes.new(name)
        me.from_pydata(V, [], [[mp[i] for i in f] for f in self.F])
        names = [m for m in materials if m in set(self.M)]
        missing = set(self.M) - set(names)
        assert not missing, f'{name}: unknown materials {missing}'
        for n in names:
            me.materials.append(material(n, materials[n]))
        me.polygons.foreach_set('material_index', [names.index(m) for m in self.M])
        me.polygons.foreach_set('use_smooth', self.S)
        uv = me.uv_layers.new(name='UVMap')
        uv.data.foreach_set('uv', [x for f in self.U for q in f for x in q])
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        ca.data.foreach_set('color', [x for f in self.C for q in f for x in (min(1, max(0, q[0])), min(1, max(0, q[1])), min(1, max(0, q[2])), 1.0)])
        me.color_attributes.active_color_index = 0
        me.color_attributes.render_color_index = 0
        assert len(me.polygons) == len(self.F)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if any(w for w in self.W):
            groups = {}
            for new, old in enumerate(used):
                w = sorted((self.W[old] or {}).items(), key=lambda t: -t[1])[:4]
                w = [q for i, q in enumerate(w) if i < 2 or q[1] >= .15]          # two influences for most vertices
                tot = sum(x for _, x in w)
                assert tot > 0, f'{name}: unweighted vertex {self.V[old]}'
                for bone, x in w:
                    if x / tot > .004:
                        g = groups.get(bone) or groups.setdefault(bone, ob.vertex_groups.new(name=bone))
                        g.add([new], x / tot, 'REPLACE')
        return ob


def metric_uv(P, closed):
    """Arc length UV in metres; one extra column when closed."""
    P = A(P, float)
    nr, nc = P.shape[:2]
    Q = np.concatenate([P, P[:, :1]], 1) if closed else P
    du = np.linalg.norm(np.diff(Q, axis=1), axis=2)
    u = np.concatenate([np.zeros((nr, 1)), np.cumsum(du, 1)], 1)
    u = u - u[:, -1:] / 2
    dv = np.linalg.norm(np.diff(Q, axis=0), axis=2).mean(1)
    v = np.concatenate([[0], np.cumsum(dv)])
    return np.dstack([u, np.repeat(-v[:, None], Q.shape[1], 1)])


def material(name, spec):
    """spec: (srgb colour, roughness, metallic[, image path, alpha])."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_backface_culling = False
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    col, rough, metal = spec[:3]
    b.inputs['Base Color'].default_value = (*lin(col), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


def preview_material(m, spec, image=None, alpha=False, uvscale=1.0):
    """Rewire a material for renders only: base colour x Col (x image)."""
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    at = nt.nodes.new('ShaderNodeVertexColor')
    at.layer_name = 'Col'
    mul = nt.nodes.new('ShaderNodeVectorMath')
    mul.operation = 'MULTIPLY'
    nt.links.new(at.outputs['Color'], mul.inputs[0])
    mul.inputs[1].default_value = lin(spec[0])
    out = mul.outputs[0]
    if image:
        im = nt.nodes.new('ShaderNodeTexImage')
        im.image = bpy.data.images.load(str(image), check_existing=True)
        uv = nt.nodes.new('ShaderNodeUVMap')
        mp = nt.nodes.new('ShaderNodeVectorMath')
        mp.operation = 'SCALE'
        mp.inputs['Scale'].default_value = uvscale
        nt.links.new(uv.outputs[0], mp.inputs[0])
        nt.links.new(mp.outputs[0], im.inputs[0])
        mul2 = nt.nodes.new('ShaderNodeVectorMath')
        mul2.operation = 'MULTIPLY'
        nt.links.new(at.outputs['Color'], mul2.inputs[0])
        nt.links.new(im.outputs['Color'], mul2.inputs[1])
        out = mul2.outputs[0]
        if alpha:
            gt = nt.nodes.new('ShaderNodeMath')
            gt.operation = 'GREATER_THAN'
            gt.inputs[1].default_value = .45
            nt.links.new(im.outputs['Alpha'], gt.inputs[0])
            nt.links.new(gt.outputs[0], b.inputs['Alpha'])
    nt.links.new(out, b.inputs['Base Color'])
