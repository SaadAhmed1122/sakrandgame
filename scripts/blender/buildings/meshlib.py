"""Parametric mesh builder: primitives with metre UVs, colours in `Col`, collider boxes and a LOD1 written alongside.

Axes: x right, y back, z up; fronts face -Y. `Col` holds LINEAR multipliers (paint colour x grime).
"""
import math
import random
from contextlib import contextmanager
from pathlib import Path

import bpy
from mathutils import Matrix, Vector, noise

ROOT = Path(__file__).resolve().parents[3]
MODELS = ROOT / "game/assets/models"
BLENDS = ROOT / "assets/blender"
FONT = ROOT / "game/assets/fonts/Anton-Regular.ttf"

# fallback colour, roughness, metallic (Godot replaces every material by name)
MATS = {
    "M_Sign": ("#d8d4c8", .6, 0), "M_Banner": ("#d8d4c8", .7, 0), "M_Billboard": ("#d8d4c8", .6, 0),
    "M_Goods": ("#a08a70", .7, 0),
    "M_Shutter": ("#cfc8bd", .6, .2), "M_PaintTint": ("#e4dfd3", .8, 0),
    "M_Brick": ("#b08a5e", .95, 0), "M_BrickOchre": ("#c6933a", .95, 0), "M_BrickRed": ("#8d302a", .95, 0),
    "M_Plaster": ("#d9d2c3", .92, 0), "M_PlasterWhite": ("#eeeae0", .9, 0), "M_Concrete": ("#a8a295", .92, 0),
    "M_Roof": ("#ad9e83", .97, 0), "M_Marble": ("#d5d5d3", .3, 0), "M_Paving": ("#a48a6d", .95, 0),
    "M_Asphalt": ("#4a4846", .93, 0), "M_Dirt": ("#b8a078", .97, 0), "M_Grass": ("#7d8a4a", .97, 0),
    "M_TileBlueWhite": ("#a9c1d0", .2, 0), "M_TileNavy": ("#1c2a5a", .2, 0), "M_TileRed": ("#a3222b", .25, 0),
    "M_Metal": ("#aeb1b3", .45, .8), "M_MetalRust": ("#8a746a", .75, .5), "M_MetalCorrugated": ("#a69f8f", .65, .35),
    "M_Wood": ("#8a6440", .75, 0), "M_Fabric": ("#dedcd7", .95, 0), "M_Rubber": ("#ffffff", .9, 0),
    "M_Plastic": ("#ffffff", .55, 0), "M_Glass": ("#28343a", .08, 0), "M_Dark": ("#0b0a09", .95, 0),
    "M_Emissive": ("#ffffff", .5, 0), "M_Lettering": ("#ffffff", .5, 0),
    "M_Ajrak": ("#5e2436", .95, 0), "M_Foliage": ("#6a8c3a", .85, 0), "M_Bark": ("#6d5a45", .95, 0),
}
CLEAN = {"M_Sign", "M_Banner", "M_Billboard", "M_Goods", "M_Emissive", "M_Foliage"}


def lin(h):
    """'#rrggbb' sRGB to a linear tuple."""
    out = []
    for i in (1, 3, 5):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return tuple(out)


def shade(c, k):
    """Scale a colour ('#hex', grey float or tuple) by k and return a linear tuple."""
    c = lin(c) if isinstance(c, str) else (c, c, c) if isinstance(c, (int, float)) else c
    return tuple(max(0., min(1., v * k)) for v in c)


def nz(p, s=1.0, seed=0.0):
    """Smooth noise 0..1 at a point."""
    return .5 + .5 * max(-1, min(1, 1.4 * noise.noise(Vector((p[0] * s + seed, p[1] * s + 7.3, p[2] * s + 3.1)))))


class Mesh:
    """Raw vertex and face lists for one level of detail. Face: (indices, material, uvs, colours, smooth)."""

    def __init__(self):
        self.v, self.faces = [], []

    def tris(self):
        return sum(len(f[0]) - 2 for f in self.faces)


class Builder:
    def __init__(self, seed=1):
        self.hi, self.low = Mesh(), Mesh()
        self.out = [self.hi]      # meshes that receive faces now
        self.cols, self.signs, self.fx = [], [], []
        self.indoor = None        # (x0, y0, x1, y1, top): kept free of street dust, see export.bake
        self.m = Matrix()
        self.rng = random.Random(seed)

    @contextmanager
    def at(self, x=0, y=0, z=0, rz=0, rx=0, ry=0, s=1):
        """Local frame: translate, then rotate (degrees), then scale."""
        old = self.m
        r = (Matrix.Rotation(math.radians(rz), 4, "Z") @ Matrix.Rotation(math.radians(rx), 4, "X")
             @ Matrix.Rotation(math.radians(ry), 4, "Y"))
        self.m = old @ Matrix.Translation((x, y, z)) @ r @ Matrix.Scale(s, 4)
        try:
            yield self
        finally:
            self.m = old

    @contextmanager
    def _to(self, meshes):
        old, self.out = self.out, meshes
        try:
            yield self
        finally:
            self.out = old

    def both(self):
        """Faces go to LOD0 and LOD1."""
        return self._to([self.hi, self.low])

    def lod1(self):
        """Faces go to LOD1 only."""
        return self._to([self.low])

    def lod0(self):
        return self._to([self.hi])

    # ---- faces -------------------------------------------------------
    def face(self, pts, mat, col=1.0, uv=None):
        """Planar polygon, counter-clockwise seen from outside. col: one colour or one per point."""
        pts = [Vector(p) for p in pts]
        cols = [shade(c, 1) for c in col] if isinstance(col, list) else [shade(col, 1)] * len(pts)
        uv = planar_uv(pts) if uv is None else uv
        w = [self.m @ p for p in pts]
        for o in self.out:
            parts = splash_split(w, uv, cols) if o is self.hi and len(w) == 4 else None
            for q, qu, qc in parts or [(w, uv, cols)]:
                i = len(o.v)
                o.v.extend(q)
                o.faces.append((list(range(i, i + len(q))), mat, qu, qc, False))

    def grid(self, rows, mat, col=1.0, uv=None, smooth=True, two=False, closed=False):
        """Rows of points (each row left to right, rows bottom to top) as a shared-vertex surface.
        col may be a function(r, c) -> colour."""
        n = len(rows[0])
        L = [[Vector(p) for p in r] for r in rows]
        us, vs = [0.0], [0.0]
        for c in range(1, n + (1 if closed else 0)):
            us.append(us[-1] + (L[0][c % n] - L[0][c - 1]).length)
        for r in range(1, len(L)):
            vs.append(vs[-1] + max(.001, (L[r][0] - L[r - 1][0]).length))
        fc = col if callable(col) else (lambda r, c: col)
        q = uv or (lambda rr, cc: (us[cc], vs[rr]))
        for o in self.out:
            base = len(o.v)
            o.v.extend(self.m @ p for r in L for p in r)
            for r in range(len(L) - 1):
                for c in range(n if closed else n - 1):
                    d = (c + 1) % n
                    quad = [(r, c, c), (r, d, c + 1), (r + 1, d, c + 1), (r + 1, c, c)]
                    idx = [base + a * n + b for a, b, _ in quad]
                    keep = [k for k in range(4) if (o.v[idx[k]] - o.v[idx[k - 1]]).length > .006]
                    if len(keep) > 2:
                        o.faces.append(([idx[k] for k in keep], mat, [q(quad[k][0], quad[k][2]) for k in keep],
                                        [shade(fc(*quad[k][:2]), 1) for k in keep], smooth))
        if two:
            self.grid([list(reversed(r)) for r in rows], mat, (lambda r, c: shade(fc(r, n - 1 - c), .7)), uv, smooth)

    # ---- solids ------------------------------------------------------
    def box(self, x0, y0, z0, x1, y1, z1, mat, col=1.0, skip="", top=None):
        """Axis box. skip: any of l r f b t d (left right front back top down)."""
        p = lambda i, j, k: ((x0, x1)[i], (y0, y1)[j], (z0, z1)[k])
        S = {"f": [(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)], "b": [(1, 1, 0), (0, 1, 0), (0, 1, 1), (1, 1, 1)],
             "l": [(0, 1, 0), (0, 0, 0), (0, 0, 1), (0, 1, 1)], "r": [(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)],
             "t": [(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)], "d": [(0, 1, 0), (1, 1, 0), (1, 0, 0), (0, 0, 0)]}
        for k, q in S.items():
            if k not in skip:
                self.face([p(*c) for c in q], mat, top if (k == "t" and top is not None) else col)

    def cbox(self, x0, y0, z0, x1, y1, z1, mat, col=1.0, ch=.03, top=True):
        """Box with chamfered upright edges (pillars, kerbs)."""
        poly = [(x0 + ch, y0), (x1 - ch, y0), (x1, y0 + ch), (x1, y1 - ch), (x1 - ch, y1), (x0 + ch, y1), (x0, y1 - ch), (x0, y0 + ch)]
        self.prism(poly, z0, z1, mat, col, top=top)

    def prism(self, poly, z0, z1, mat, col=1.0, top=True, bottom=False, topmat=None, topcol=None):
        """Extrude a counter-clockwise xy polygon."""
        run = 0.0
        for a, b in zip(poly, poly[1:] + poly[:1]):
            l = math.dist(a, b)
            self.face([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], mat, col, [(run, z0), (run + l, z0), (run + l, z1), (run, z1)])
            run += l
        if top:
            self.face([(*p, z1) for p in poly], topmat or mat, col if topcol is None else topcol)
        if bottom:
            self.face([(*p, z0) for p in reversed(poly)], mat, col)

    def cyl(self, p0, p1, r, mat, col=1.0, n=6, r2=None, caps="t", smooth=True):
        """Cylinder or cone from p0 to p1. caps: t (end), d (start)."""
        p0, p1 = Vector(p0), Vector(p1)
        r2 = r if r2 is None else r2
        ax = (p1 - p0).normalized()
        u = ax.orthogonal().normalized() if abs(ax.z) < .99 else Vector((1, 0, 0))
        w = ax.cross(u)
        ring = lambda c, q: [c + (u * math.cos(math.tau * i / n) + w * math.sin(math.tau * i / n)) * q for i in range(n)]
        a, b = ring(p0, r), ring(p1, r2)
        self.grid([a, b], mat, col, smooth=smooth, closed=True)
        if "t" in caps and r2 > .001:
            self.face(b, mat, col)
        if "d" in caps:
            self.face(a[::-1], mat, col)

    def lathe(self, prof, mat, col=1.0, n=8, x=0, y=0, smooth=True):
        """Revolve [(r, z), ...] (bottom to top) about a vertical axis."""
        rows = [[(x + r * math.cos(math.tau * i / n), y + r * math.sin(math.tau * i / n), z) for i in range(n)] for r, z in prof]
        self.grid(rows, mat, col, smooth=smooth, closed=True)

    def tube(self, pts, r, mat, col=1.0, n=3):
        """Thin tube through points."""
        pts = [Vector(p) for p in pts]
        rows = []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = d.cross(Vector((0, 0, 1)))
            u = Vector((1, 0, 0)) if u.length < .05 else u.normalized()
            w = d.cross(u)
            rows.append([p + (u * math.cos(math.tau * k / n) + w * math.sin(math.tau * k / n)) * r for k in range(n)])
        self.grid(rows, mat, col, closed=True)

    def bar(self, p0, p1, w, mat, col=1.0, d=0):
        """Upright or level flat bar facing -Y. d > 0 adds both side faces (or top and bottom) of that depth."""
        (x0, y, z0), (x1, _, z1) = p0, p1
        h = w / 2
        if abs(z1 - z0) > abs(x1 - x0):
            q = [((x0 - h, y, z0), (x0 + h, y, z0), (x1 + h, y, z1), (x1 - h, y, z1)),
                 ((x0 - h, y + d, z0), (x0 - h, y, z0), (x1 - h, y, z1), (x1 - h, y + d, z1)),
                 ((x0 + h, y, z0), (x0 + h, y + d, z0), (x1 + h, y + d, z1), (x1 + h, y, z1))]
        else:
            q = [((x0, y, z0 - h), (x1, y, z1 - h), (x1, y, z1 + h), (x0, y, z0 + h)),
                 ((x0, y, z0 + h), (x1, y, z1 + h), (x1, y + d, z1 + h), (x0, y + d, z0 + h)),
                 ((x0, y + d, z0 - h), (x1, y + d, z1 - h), (x1, y, z1 - h), (x0, y, z0 - h))]
        for f in q[:3 if d else 1]:
            self.face(f, mat, col)

    # ---- walls -------------------------------------------------------
    def wall(self, x0, x1, z0, z1, y, mat, col=1.0, holes=(), depth=.2, back=False, rcol=None, low=True):
        """Wall facing -Y with openings (x0, x1, z0, z1[, 'rect'|'arch'|'point']); reveals go back by depth.
        LOD1 gets one plain quad with panes instead of the openings: dark glass, or planks for a door."""
        if low and self.low not in self.out:
            with self.lod1():
                self.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], mat, col)
                if back:
                    self.face([(x1, y + depth, z0), (x0, y + depth, z0), (x0, y + depth, z1), (x1, y + depth, z1)], mat, col)
                for h in holes:
                    if (h[1] - h[0]) * (h[3] - h[2]) > .4:
                        door = h[2] < .3 and h[1] - h[0] < 1.3
                        self.face([(h[0], y - .03, h[2]), (h[1], y - .03, h[2]), (h[1], y - .03, h[3]), (h[0], y - .03, h[3])],
                                  "M_Wood" if door else "M_Glass", [.75, .75, .45, .45] if door else 1.0)
        xs = sorted({x0, x1, *(h[0] for h in holes), *(h[1] for h in holes)})
        for a, b in zip(xs, xs[1:]):
            inside = sorted((h[2], h[3]) for h in holes if h[0] <= a + 1e-6 and h[1] >= b - 1e-6)
            z = z0
            for h0, h1 in inside + [(z1, z1)]:
                for c, d in ((z, h0),):
                    if d - c > 1e-4:
                        self.face([(a, y, c), (b, y, c), (b, y, d), (a, y, d)], mat, col)
                        if back:
                            self.face([(b, y + depth, c), (a, y + depth, c), (a, y + depth, d), (b, y + depth, d)], mat, col)
                z = h1
        for h in holes:
            self._reveal(h, y, depth, mat, col if rcol is None else rcol, col, back, z0)

    def _reveal(self, h, y, depth, mat, rcol, col, back, floor):
        a, b, c, d = h[:4]
        kind = h[4] if len(h) > 4 else "rect"
        prof = [(a, c)] + opening_profile(a, b, d, kind) + [(b, c)]
        for i, (p, q) in enumerate(zip(prof, prof[1:])):
            self.face([(q[0], y, q[1]), (p[0], y, p[1]), (p[0], y + depth, p[1]), (q[0], y + depth, q[1])], mat, rcol)
        if c > floor + .01:
            self.face([(a, y, c), (a, y + depth, c), (b, y + depth, c), (b, y, c)][::-1], mat, rcol)
        if kind != "rect":
            for p, q in zip(prof[1:-1], prof[2:-1]):
                if min(p[1], q[1]) < d - 1e-5:
                    f = [(p[0], y, p[1]), (q[0], y, q[1])]
                    f += [(r[0], y, d) for r in (q, p) if r[1] < d - 1e-5]   # a triangle beside the apex
                    self.face(f, mat, col)
                    if back:
                        self.face([(u, y + depth, w) for u, _, w in reversed(f)], mat, col)

    # ---- text, collision, markers ------------------------------------
    def text(self, s, x, y, z, size, col="#ffffff", depth=0, mat="M_Lettering", align="CENTER", res=1, vertical=False):
        """Modelled lettering in the xz plane facing -Y; z is the baseline."""
        if vertical:
            for i, ch in enumerate(s):
                self.text(ch, x, y, z - i * size * 1.12, size, col, depth, mat, "CENTER", res)
            return
        for tri, side in text_faces(s, size, depth, align, res):
            self.face([(x + p[0], y - p[2], z + p[1]) for p in tri], mat, shade(col, .55 if side else 1))

    def solid(self, x0, y0, x1, y1, h, vehicles_only=False, z0=0):
        """Axis-aligned collider from z0 (normally the ground) to height h (rotate frames by multiples of 90 degrees only)."""
        P = [self.m @ Vector(p) for p in ((x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0))]
        a, b, c, d = min(p.x for p in P), max(p.x for p in P), min(p.y for p in P), max(p.y for p in P)
        self.cols.append([round(v, 3) for v in ((a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2, h)]
                         + ([int(vehicles_only), z0] if z0 else [1] if vehicles_only else []))

    def marker(self, kind, x, y, z):
        self.fx.append((kind, self.m @ Vector((x, y, z))))

    def sign_quad(self, x, y, z, w, tilt=0, low="#2f5f9a"):
        """Separate 4:1 M_Sign node for landmarks (centre x, z); a plain board in LOD1."""
        h = w / 8
        with self.at(x, y, z, rx=tilt):
            q = [(-w / 2, 0, -h), (w / 2, 0, -h), (w / 2, 0, h), (-w / 2, 0, h)]
            self.signs.append([self.m @ Vector(p) for p in q])
            with self.lod1():
                self.face(q, "M_Plastic", low)


def splash_split(w, uv, cols):
    """Cut tall upright quads that touch the ground, so that dirt splash stays near the ground."""
    for k in range(4):
        a, b, c, d = (w[(k + j) % 4] for j in range(4))
        if abs(a.z - b.z) < .01 and abs(c.z - d.z) < .01 and c.z - a.z > 1.6 and a.z < .5 and (b - a).length > .8:
            t = (.75 - a.z) / (c.z - a.z)
            u, q = [uv[(k + j) % 4] for j in range(4)], [cols[(k + j) % 4] for j in range(4)]
            mix = lambda p, r: tuple(p[n] * (1 - t) + r[n] * t for n in range(len(p)))
            m1, m2 = b.lerp(c, t), a.lerp(d, t)
            u1, u2, c1, c2 = mix(u[1], u[2]), mix(u[0], u[3]), mix(q[1], q[2]), mix(q[0], q[3])
            return [([a, b, m1, m2], [u[0], u[1], u1, u2], [q[0], q[1], c1, c2]), ([m2, m1, c, d], [u2, u1, u[2], u[3]], [c2, c1, q[2], q[3]])]
    return None


def opening_profile(a, b, top, kind):
    """Left to right head of an opening, from the left jamb to the right jamb."""
    if kind == "rect":
        return [(a, top), (b, top)]
    w = (b - a) / 2
    m = (a + b) / 2
    if kind == "arch":
        n = 6
        k = .8 if w > .8 else 1
        return [(m - w * math.cos(math.pi * i / n), top - w * k + w * k * math.sin(math.pi * i / n)) for i in range(n + 1)]
    n = 5 if w > 1.5 else 3
    rise = w * 1.1
    left = [(a + w * (i / n) ** 1.8, top - rise + rise * i / n) for i in range(n + 1)]
    return left + [(2 * m - x, z) for x, z in reversed(left[:-1])]


def planar_uv(p):
    n = Vector((0, 0, 0))
    for i in range(1, len(p) - 1):
        n += (p[i] - p[0]).cross(p[i + 1] - p[0])
    if n.length < 1e-9:
        return [(q.x, q.z) for q in p]
    n.normalize()
    if abs(n.z) > .8:
        return [(q.x, q.y) for q in p]
    u = Vector((-n.y, n.x, 0)).normalized()
    w = n.cross(u)
    return [(q.dot(u), q.dot(w)) for q in p]


_TEXT = {}


def text_faces(s, size, depth, align, res):
    key = (s, size, depth, align, res)
    if key not in _TEXT:
        cu = bpy.data.curves.new("t", "FONT")
        cu.body, cu.size, cu.extrude, cu.resolution_u, cu.align_x = s, size, depth / 2, res, align
        cu.font = bpy.data.fonts.load(str(FONT), check_existing=True)
        ob = bpy.data.objects.new("t", cu)
        bpy.context.scene.collection.objects.link(ob)
        me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        out = []
        for f in me.polygons:
            if f.normal.z > -.5:   # the back is never seen
                out.append(([tuple(me.vertices[i].co) for i in f.vertices], abs(f.normal.z) < .5))
        _TEXT[key] = out
        bpy.data.objects.remove(ob)
        bpy.data.curves.remove(cu)
    return _TEXT[key]
