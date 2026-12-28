"""Geometry core for the vehicle builders: one accumulator (Acc) of polygons with
material, colour and UV per face, plus primitives, lofts and conformal decals.

Space: Blender metres, z up, vehicles face -Y, driver's left is +X.
"""
import math
from collections import defaultdict

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

import art_cells

# name: (fallback base colour, roughness, metallic, alpha)
MATERIALS = {
    "M_VehPaint": ((0.86, 0.86, 0.85), 0.32, 0.0, 1.0),
    "M_VehTruckArt": ((1.0, 1.0, 1.0), 0.45, 0.0, 1.0),
    "M_Metal": ((1.0, 1.0, 1.0), 0.28, 0.9, 1.0),
    "M_Plastic": ((1.0, 1.0, 1.0), 0.5, 0.0, 1.0),
    "M_Rubber": ((1.0, 1.0, 1.0), 0.85, 0.0, 1.0),
    "M_Dark": ((0.012, 0.012, 0.013), 0.8, 0.0, 1.0),
    "M_Glass": ((0.022, 0.028, 0.032), 0.06, 0.0, 1.0),
    "M_HeadLight": ((0.46, 0.50, 0.53), 0.08, 0.0, 1.0),
    "M_TailLight": ((0.55, 0.012, 0.01), 0.2, 0.0, 1.0),
    "M_BeaconRed": ((0.7, 0.015, 0.012), 0.2, 0.0, 1.0),
    "M_BeaconBlue": ((0.012, 0.05, 0.75), 0.2, 0.0, 1.0),
    "M_Crop": ((1.0, 1.0, 1.0), 0.8, 0.0, 1.0),
}
PAINT, ART, METAL, PLASTIC = "M_VehPaint", "M_VehTruckArt", "M_Metal", "M_Plastic"
RUBBER, DARK = "M_Rubber", "M_Dark"
GLASS, HEAD, TAIL = "M_Glass", "M_HeadLight", "M_TailLight"
NO_GRIME = {GLASS, HEAD, TAIL, "M_BeaconRed", "M_BeaconBlue"}


def hexc(h):
    """sRGB hex to linear rgb."""
    h = h.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


WHITE = (1.0, 1.0, 1.0)
CHROME = (0.78, 0.79, 0.80)
STEEL = (0.42, 0.43, 0.44)
IRON = (0.09, 0.09, 0.095)
BLACK = (0.018, 0.018, 0.02)
TYRE = (0.026, 0.025, 0.024)
GREY = (0.16, 0.16, 0.165)
AMBER = hexc("E8830C")
YELLOW = hexc("F2BE1A")
RED = hexc("C2201C")


def lerp(a, b, t):
    return a + (b - a) * t


def smooth01(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def curve(pts):
    """Smooth monotone-ish interpolation through (x, y) points; clamps outside."""
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    n = len(xs)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])
                  for i in range(1, n - 1)] + [d[-1]]

    def f(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = next(k for k in range(n - 1) if x <= xs[k + 1])
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        t2, t3 = t * t, t * t * t
        return ((2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i]
                + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1])
    return f


def rpoly(pts, r, n=3):
    """Polygon with rounded corners; r is one radius or one per corner."""
    out, k = [], len(pts)
    for i in range(k):
        p = Vector(pts[i])
        a, b = Vector(pts[i - 1]) - p, Vector(pts[(i + 1) % k]) - p
        ri = min(r[i] if isinstance(r, (list, tuple)) else r, a.length * .49, b.length * .49)
        if ri < 1e-5:
            out.append(tuple(p))
            continue
        p0, p1 = p + a.normalized() * ri, p + b.normalized() * ri
        for j in range(n + 1):
            t = j / n
            out.append(tuple(p0 * (1 - t) ** 2 + p * 2 * t * (1 - t) + p1 * t * t))
    return out


def rrect(cx, cy, w, h, r, n=3):
    return rpoly([(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2),
                  (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)], r, n)


def ellipse(cx, cy, rx, ry, n=16):
    return [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n))
            for i in range(n)]


def resample(pts, step):
    out = [Vector(pts[0])]
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        k = max(1, math.ceil((b - a).length / step))
        out += [a.lerp(b, i / k) for i in range(1, k + 1)]
    return out


def bez(p0, p1, p2, p3, n=8):
    p0, p1, p2, p3 = map(Vector, (p0, p1, p2, p3))
    return [p0 * (1 - t) ** 3 + p1 * 3 * t * (1 - t) ** 2 + p2 * 3 * t * t * (1 - t) + p3 * t ** 3
            for t in (i / n for i in range(n + 1))]


def spline(pts, sub=4):
    """Catmull-Rom through 3D points."""
    p = [Vector(q) for q in pts]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        for s in range(sub):
            t = s / sub
            out.append(0.5 * ((2 * p[i]) + (p[i + 1] - p[i - 1]) * t
                              + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t * t
                              + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3))
    return out + [p[-2]]


def basis(d):
    d = Vector(d).normalized()
    up = Vector((0, 0, 1)) if abs(d.z) < 0.95 else Vector((0, 1, 0))
    s = d.cross(up).normalized()
    return d, s, s.cross(d).normalized()


class Acc:
    """Polygon soup: V verts, F faces, and per face material, colour, uv list or None,
    and K: whether the face belongs to the far LOD."""

    def __init__(self):
        self.V, self.F, self.M, self.C, self.U, self.K = [], [], [], [], [], []
        self.core = False       # True: faces also feed the LOD1 mesh

    # ---- core -------------------------------------------------------------
    def add(self, verts, faces, mat, col=WHITE, uvs=None, out=None, inward=False):
        """Closed parts are oriented by signed volume, open ones by the point `out`."""
        verts = [Vector(v) for v in verts]
        s = 0.0
        ref = Vector(out) if out is not None else sum(verts, Vector()) / len(verts)
        for f in faces:
            a = verts[f[0]] - ref
            for i in range(1, len(f) - 1):
                s += a.dot((verts[f[i]] - ref).cross(verts[f[i + 1]] - ref))
        flip = (s < 0) != inward
        base = len(self.V)
        self.V += verts
        for i, f in enumerate(faces):
            u = uvs[i] if uvs else None
            f = [base + j for j in f]
            if flip:
                f = f[::-1]
                u = u[::-1] if u else None
            self.F.append(f)
            self.M.append(mat[i] if isinstance(mat, list) else mat)
            self.C.append(col[i] if isinstance(col, list) else col)
            self.U.append(u)
            self.K.append(self.core)
        return self

    def mark(self):
        return len(self.F), len(self.V)

    def mirror(self, mark):
        f0, v0 = mark
        n = len(self.V)
        for v in self.V[v0:n]:
            self.V.append(Vector((-v.x, v.y, v.z)))
        for i in range(f0, len(self.F)):
            assert min(self.F[i]) >= v0, "mirror range uses older vertices"
            self.F.append([j - v0 + n for j in self.F[i]][::-1])
            self.M.append(self.M[i])
            c = self.C[i]
            self.C.append((lambda p, c=c: c(Vector((-p.x, p.y, p.z)))) if callable(c) else c)
            self.U.append(art_cells.unmirror(self.U[i][::-1]) if self.U[i] else None)
            self.K.append(self.K[i])

    def transform(self, mark, mat4):
        for i in range(mark[1], len(self.V)):
            self.V[i] = mat4 @ self.V[i]

    def tris(self):
        return sum(len(f) - 2 for f in self.F)

    def surface(self, f0=0, f1=None):
        return Surface([v.copy() for v in self.V], [list(f) for f in self.F[f0:f1]])

    # ---- primitives -------------------------------------------------------
    def box(self, c, size, mat, col=WHITE, bevel=0.0, seg=1, rot=None, taper=None):
        """taper=(sx, sy) scales the top face; rot = Euler tuple in degrees."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            if taper and v.co.z > 0:
                v.co.x *= taper[0]
                v.co.y *= taper[1]
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if bevel > 0:
            b = min(bevel, min(size) * 0.49)
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=seg, profile=0.5,
                            affect='EDGES')
        self._from_bm(bm, c, rot, mat, col)
        return self

    def _from_bm(self, bm, c, rot, mat, col):
        m = Matrix.Translation(Vector(c))
        if rot:
            r = [math.radians(a) for a in rot]
            m = m @ (Matrix.Rotation(r[2], 4, 'Z') @ Matrix.Rotation(r[1], 4, 'Y')
                     @ Matrix.Rotation(r[0], 4, 'X'))
        bm.verts.index_update()
        self.add([m @ v.co for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces],
                 mat, col)
        bm.free()

    def prism(self, outline, axis, a, b, mat, col=WHITE, bevel=0.0, seg=1):
        """Extrude a 2D outline. axis 'X': (y, z); 'Y': (x, z); 'Z': (x, y)."""
        def put(p, h):
            return {'X': (h, p[0], p[1]), 'Y': (p[0], h, p[1]), 'Z': (p[0], p[1], h)}[axis]
        bm = bmesh.new()
        lo = [bm.verts.new(put(p, a)) for p in outline]
        hi = [bm.verts.new(put(p, b)) for p in outline]
        n = len(outline)
        f0, f1 = bm.faces.new(lo), bm.faces.new(hi)
        for i in range(n):
            bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        if bevel > 0:
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            es = list({e for f in (f0, f1) for e in f.edges})
            bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=seg, profile=0.5, affect='EDGES')
        self._from_bm(bm, (0, 0, 0), None, mat, col)
        return self

    def loft(self, loops, mat, col=WHITE, caps=True, closed=True, ring=False, out=None):
        """Skin equal-length loops. ring=True joins last loop to first."""
        n, k = len(loops[0]), len(loops)
        verts = [p for lp in loops for p in lp]
        faces = []
        for i in range(k if ring else k - 1):
            i2 = (i + 1) % k
            for j in range(n if closed else n - 1):
                j2 = (j + 1) % n
                faces.append([i * n + j, i * n + j2, i2 * n + j2, i2 * n + j])
        if caps and not ring:
            faces += [list(range(n))[::-1], [(k - 1) * n + j for j in range(n)]]
        self.add(verts, faces, mat, col, out=out)
        return self

    def cyl(self, p0, p1, r0, mat, col=WHITE, r1=None, n=12, caps=True):
        r1 = r0 if r1 is None else r1
        p0, p1 = Vector(p0), Vector(p1)
        _, s, t = basis(p1 - p0)
        loops = [[p + (s * math.cos(2 * math.pi * i / n) + t * math.sin(2 * math.pi * i / n)) * r
                  for i in range(n)] for p, r in ((p0, r0), (p1, r1))]
        self.loft(loops, mat, col, caps=caps)
        return self

    def tube(self, pts, r, mat, col=WHITE, n=6, ring=False, caps=True):
        """Swept round tube with parallel transport; r number or list."""
        pts = [Vector(p) for p in pts]
        k = len(pts)
        rs = r if isinstance(r, (list, tuple)) else [r] * k
        tang = []
        for i in range(k):
            a = pts[i - 1] if (i or ring) else pts[0]
            b = pts[(i + 1) % k] if (i < k - 1 or ring) else pts[-1]
            tang.append((b - a).normalized())
        _, s, _ = basis(tang[0])
        loops = []
        for i in range(k):
            s = (s - tang[i] * s.dot(tang[i])).normalized()
            t = tang[i].cross(s)
            loops.append([pts[i] + (s * math.cos(2 * math.pi * (j + .5) / n)
                                    + t * math.sin(2 * math.pi * (j + .5) / n)) * rs[i]
                          for j in range(n)])
        self.loft(loops, mat, col, caps=caps, ring=ring)
        return self

    def revolve(self, prof, c, axis, mat, col=WHITE, n=24, closed=False, arc=None, out=None):
        """prof: (radius, height along axis). closed: profile is a loop."""
        d, s, t = basis(axis)
        c = Vector(c)
        verts, faces = [], []
        k = len(prof)
        a0, a1 = arc if arc else (0, 2 * math.pi)
        m = n if not arc else n + 1
        for i in range(m):
            a = a0 + (a1 - a0) * i / n
            u = s * math.cos(a) + t * math.sin(a)
            verts += [c + u * r + d * h for r, h in prof]
        for i in range(n):
            i2 = (i + 1) % m
            for j in range(k if closed else k - 1):
                j2 = (j + 1) % k
                f = [i * k + j, i * k + j2, i2 * k + j2, i2 * k + j]
                if prof[j][0] < 1e-6:
                    f = [f[0], f[1], f[2]]
                elif prof[j2][0] < 1e-6:
                    f = [f[0], f[1], f[3]]
                faces.append(f)
        self.add(verts, faces, mat, col, out=out)
        return self

    def ball(self, c, r, mat, col=WHITE, n=10, m=6):
        r = (r, r, r) if isinstance(r, (int, float)) else r
        prof = [(max(0.0, math.sin(math.pi * i / m)), -math.cos(math.pi * i / m)) for i in range(m + 1)]
        prof[0], prof[-1] = (0.0, -1.0), (0.0, 1.0)
        k = self.mark()
        self.revolve(prof, (0, 0, 0), (0, 0, 1), mat, col, n=n)
        self.transform(k, Matrix.Translation(Vector(c)) @ Matrix.Diagonal((*r, 1)))
        return self

    def grid(self, P, mat, col=WHITE, out=None, inward=False, uvcell=None):
        """Open quad grid of points P[i][j]; uvcell maps it over an art cell."""
        n, m = len(P), len(P[0])
        verts = [p for row in P for p in row]
        faces, uvs = [], []
        for i in range(n - 1):
            for j in range(m - 1):
                faces.append([i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j])
                if uvcell:
                    q = ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))
                    uvs.append([art_cells.uv(uvcell, b / (m - 1), a / (n - 1)) for a, b in q])
        self.add(verts, faces, mat, col, uvs or None, out=out, inward=inward)
        return self

    def slab(self, P, th, mat, col=WHITE):
        """Closed sheet with thickness th from a point grid (offset along its normals)."""
        n, m = len(P), len(P[0])
        P = [[Vector(p) for p in row] for row in P]
        N = []
        for i in range(n):
            for j in range(m):
                a = P[min(i + 1, n - 1)][j] - P[max(i - 1, 0)][j]
                b = P[i][min(j + 1, m - 1)] - P[i][max(j - 1, 0)]
                N.append(a.cross(b).normalized())
        top = [p for r in P for p in r]
        verts = top + [p - k * th for p, k in zip(top, N)]
        q = n * m
        f = []
        for i in range(n - 1):
            for j in range(m - 1):
                a, b, c, d = i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j
                f += [[a, b, c, d], [d + q, c + q, b + q, a + q]]
        rim = ([j for j in range(m)] + [i * m + m - 1 for i in range(1, n)]
               + [(n - 1) * m + j for j in range(m - 2, -1, -1)] + [i * m for i in range(n - 2, 0, -1)])
        for a, b in zip(rim, rim[1:] + rim[:1]):
            f.append([b, a, a + q, b + q])
        self.add(verts, f, mat, col)
        return self

    def art(self, p00, p10, p11, p01, cell, out, sub=(1, 1), rect=(0, 0, 1, 1), bulge=0.0):
        """Flat painted panel; corners bottom-left, bottom-right, top-right, top-left
        as seen from outside. rect selects part of the cell."""
        p00, p10, p11, p01 = map(Vector, (p00, p10, p11, p01))
        nx, ny = sub
        nrm = (p10 - p00).cross(p01 - p00).normalized()
        verts, faces, uvs = [], [], []
        for j in range(ny + 1):
            for i in range(nx + 1):
                s, t = i / nx, j / ny
                p = p00.lerp(p10, s).lerp(p01.lerp(p11, s), t)
                verts.append(p + nrm * bulge * 16 * s * (1 - s) * t * (1 - t))

        def uv(i, j):
            return art_cells.uv(cell, lerp(rect[0], rect[2], i / nx), lerp(rect[1], rect[3], j / ny))
        for j in range(ny):
            for i in range(nx):
                q = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
                faces.append([b * (nx + 1) + a for a, b in q])
                uvs.append([uv(a, b) for a, b in q])
        self.add(verts, faces, ART, WHITE, uvs, out=out, inward=False)
        return self

    # ---- conformal details -------------------------------------------------
    def ribbon(self, surf, view, pts, w, mat=DARK, col=WHITE, off=0.005, step=None, closed=False):
        """Strip of width w lying on a surface. pts are 2D in `view` (see Surface.VIEWS)."""
        if closed:
            pts = list(pts) + [pts[0]]
        L = []
        for a, b in zip(pts, pts[1:]):
            run = [h for h in (surf.proj(view, *p) for p in resample([a, b], .03)) if h]
            run = _simplify(run, .0022)
            L += run[1:] if L and run and (run[0][0] - L[-1][0]).length < 1e-6 else run
        if len(L) < 2:
            raise ValueError(f"ribbon missed the surface: {view} {pts[:2]}")
        A, B = [], []
        for i, (p, n) in enumerate(L):
            t = L[min(i + 1, len(L) - 1)][0] - L[max(i - 1, 0)][0]
            if closed and i in (0, len(L) - 1):
                t = L[1][0] - L[-2][0]
            s = n.cross(t).normalized() * (w / 2)
            A.append(p + n * off + s)
            B.append(p + n * off - s)
        self.add(A + B, [[i, i + 1, len(A) + i + 1, len(A) + i] for i in range(len(A) - 1)],
                 mat, col, out=sum((p - n * 5 for p, n in L), Vector()) / len(L))
        return self

    def patch(self, surf, view, outline, mat, col=WHITE, off=0.004, dome=0.0, uvcell=None, part=(0, 1)):
        """Lens, badge or panel cut out of the surface itself (so it never sinks in),
        lifted by off and domed outwards by dome. part = horizontal span of the art cell."""
        o = [Vector(p) for p in outline]
        if sum(p.x * q.y - q.x * p.y for p, q in zip(o, o[1:] + o[:1])) < 0:
            o.reverse()
        cx, cy = sum(p.x for p in o) / len(o), sum(p.y for p in o) / len(o)
        lo = Vector((min(p.x for p in o), min(p.y for p in o)))
        hi = Vector((max(p.x for p in o), max(p.y for p in o)))
        verts, faces, uvs, back = [], [], [], Vector()
        for poly in surf.cut(view, o, lo, hi):
            f = []
            for p, n, q in poly:
                r = max(abs(q.x - cx) / max(hi.x - cx, cx - lo.x), abs(q.y - cy) / max(hi.y - cy, cy - lo.y))
                f.append(len(verts))
                verts.append(p + n * (off + dome * max(0, 1 - r * r)))
                back += (p - n) / len(poly)
            faces.append(f)
            if uvcell:
                uvs.append([art_cells.uv(uvcell, lerp(*part, 1 - s if view == 'B' else s), (q.y - lo.y) / (hi.y - lo.y))
                            for s, q in (((q.x - lo.x) / (hi.x - lo.x), q) for _, _, q in poly)])
        if not faces:
            raise ValueError(f"patch missed the surface: {view} {cx:.2f},{cy:.2f}")
        self.add(verts, faces, mat, col, uvs if uvcell else None, out=back / len(faces))
        return self


def _simplify(L, tol):
    """Douglas-Peucker on (point, normal) samples."""
    if len(L) < 3:
        return L
    a, d = L[0][0], L[-1][0] - L[0][0]
    k = max(range(1, len(L) - 1), key=lambda i: (L[i][0] - a - d * ((L[i][0] - a).dot(d) / d.length_squared)).length)
    if (L[k][0] - a - d * ((L[k][0] - a).dot(d) / d.length_squared)).length < tol:
        return [L[0], L[-1]]
    return _simplify(L[:k + 1], tol)[:-1] + _simplify(L[k:], tol)


class Surface:
    """Ray target for conformal details. Views: L (+X side; y,z), F (front; x,z),
    B (rear; x,z), T (top; x,y)."""
    VIEWS = {
        'L': lambda a, b: (Vector((9, a, b)), Vector((-1, 0, 0))),
        'F': lambda a, b: (Vector((a, -20, b)), Vector((0, 1, 0))),
        'B': lambda a, b: (Vector((a, 20, b)), Vector((0, -1, 0))),
        'T': lambda a, b: (Vector((a, b, 9)), Vector((0, 0, -1))),
    }

    def __init__(self, verts, faces):
        self.tree = BVHTree.FromPolygons(verts, faces)
        vn = defaultdict(Vector)            # smooth normals for smooth offsets
        self.faces, self.verts = faces, verts
        for f in faces:
            n = (verts[f[2]] - verts[f[0]]).cross(verts[f[-1]] - verts[f[1]])
            for i in f:
                vn[i] += n
        self.vn = vn

    def proj(self, view, a, b):
        o, d = self.VIEWS[view](a, b)
        p, n, i, _ = self.tree.ray_cast(o, d)
        if p is None:
            return None
        return p, (n if n.dot(d) < 0 else -n)


    AXES = {'L': (1, 2, 0, 1), 'F': (0, 2, 1, -1), 'B': (0, 2, 1, 1), 'T': (0, 1, 2, 1)}

    def cut(self, view, outline, lo, hi):
        """Intersect a counter-clockwise 2D outline with every visible surface triangle.
        Yields polygons of (point, smooth normal, 2D position)."""
        iu, iv, iw, sg = self.AXES[view]
        for f in self.faces:
            for i in range(1, len(f) - 1):
                t = [f[0], f[i], f[i + 1]]
                q = [Vector((self.verts[k][iu], self.verts[k][iv])) for k in t]
                if min(p.x for p in q) > hi.x or max(p.x for p in q) < lo.x or min(p.y for p in q) > hi.y \
                        or max(p.y for p in q) < lo.y:
                    continue
                area = (q[1] - q[0]).cross(q[2] - q[0])
                if abs(area) < 1e-7:
                    continue
                poly = list(outline)
                for k in range(3):
                    a, d = q[k], (q[(k + 1) % 3] - q[k]) * (1 if area > 0 else -1)
                    out = []
                    for m, p in enumerate(poly):
                        r = poly[m - 1]
                        dp, dr = d.cross(p - a), d.cross(r - a)
                        if (dp >= 0) != (dr >= 0):
                            out.append(r.lerp(p, dr / (dr - dp)))
                        if dp >= 0:
                            out.append(p)
                    poly = out
                    if not poly:
                        break
                res = []
                for p in poly:
                    w1 = (p - q[0]).cross(q[2] - q[0]) / area
                    w2 = (q[1] - q[0]).cross(p - q[0]) / area
                    w = (1 - w1 - w2, w1, w2)
                    pos = sum((self.verts[k] * x for k, x in zip(t, w)), Vector())
                    res.append((pos, sum((self.nrm(k) * x for k, x in zip(t, w)), Vector()).normalized(), p))
                if len(res) < 3:
                    continue
                c = sum((r[2] for r in res), Vector((0, 0))) / len(res)
                hit = self.proj(view, c.x, c.y)
                if hit and abs(hit[0][iw] - sum(r[0][iw] for r in res) / len(res)) < .03:
                    yield res

    def nrm(self, k):
        return self.vn[k].normalized()


def cable_chain(a, p0, p1, sag, n, r, mat=METAL, col=CHROME):
    """Decorative hanging chain of small diamond links."""
    p0, p1 = Vector(p0), Vector(p1)
    for i in range(n):
        t = (i + .5) / n
        c = p0.lerp(p1, t) - Vector((0, 0, sag * 4 * t * (1 - t)))
        d = (p1 - p0) / n * .62 - Vector((0, 0, sag * 4 * (1 - 2 * t) / n * .62))
        _, s, u = basis(d)
        w = s if i % 2 else u
        q = u if i % 2 else s
        a.add([c - d, c + w * r, c + d, c - w * r, c + q * r * .45, c - q * r * .45],
              [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]],
              mat, col)
