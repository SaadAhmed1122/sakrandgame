"""Mesh builder for landmarks: collects faces in metres, bakes grime into `Col`, exports GLB, .blend, colliders.

A file holds one joined mesh `<name>` (LOD0), one `<name>_LOD1`, sign quads and FX empties. Collision goes to
colliders.json as axis-aligned boxes [cx, cy, half_w, half_d, height, vehicles_only] standing on the ground.

Blender space: z up, front faces -Y, origin at the centre of the front edge. Deterministic, no operators
that depend on UI state. Colours are given as sRGB hex and stored linear (glTF COLOR_0 is linear).
"""
import json
import math
import os
import re
from contextlib import contextmanager
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
MODELS = ROOT / "game/assets/models"
BLENDS = ROOT / "assets/blender"
COLLIDERS = Path(__file__).with_name("colliders.json")
TEXTURES = ROOT / "game/assets/textures"

# name: (fallback colour, roughness, metallic)
MATERIALS = {
    "M_Sign": ("#d8d8d0", .5, 0), "M_Brick": ("#a5815c", .9, 0), "M_BrickOchre": ("#b98c39", .9, 0),
    "M_BrickRed": ("#8f2c28", .9, 0), "M_Plaster": ("#d9d2c3", .9, 0), "M_PlasterWhite": ("#eceae4", .8, 0),
    "M_Concrete": ("#a8a295", .9, 0), "M_Roof": ("#a89a80", .95, 0), "M_Marble": ("#d2d3d2", .3, 0),
    "M_Paving": ("#9c8062", .95, 0), "M_Asphalt": ("#4b4a48", .95, 0), "M_Dirt": ("#b89f76", 1, 0),
    "M_Grass": ("#5c7a35", 1, 0), "M_TileBlueWhite": ("#8fb0d0", .2, 0), "M_TileNavy": ("#1a2c74", .2, 0),
    "M_TileRed": ("#9b202a", .2, 0), "M_DomePattern": ("#7fbfe4", .6, 0), "M_FloralPanel": ("#4a65ac", .25, 0),
    "M_Metal": ("#b9bcbe", .45, .8), "M_MetalRust": ("#8b5a3a", .8, .4), "M_MetalCorrugated": ("#c0b8a4", .6, .3),
    "M_Wood": ("#7a5433", .7, 0), "M_Fabric": ("#e8e6e0", .95, 0), "M_Plastic": ("#dddddd", .5, 0),
    "M_Glass": ("#2c3a42", .1, 0), "M_Dark": ("#0b0b0c", 1, 0), "M_Emissive": ("#ffffff", .5, 0),
    "M_Lettering": ("#ffffff", .6, 0), "M_Jali": ("#9a9a96", .8, 0),
}
CLEAN = {"M_Sign", "M_Glass", "M_Dark", "M_Emissive"}
WHITE = "#ffffff"
AO_DIST = 1.6
_DIRS = [Vector((x, y, z)).normalized() for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if x or y or z]


def linear(c):
    """sRGB hex or tuple to a linear rgb tuple."""
    if isinstance(c, str):
        c = tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))
        return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)
    return tuple(c[:3])


class Part:
    def __init__(self):
        self.v, self.f, self.mat, self.uv, self.col = [], [], [], [], []


class Builder:
    def __init__(self, name):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.name, self.parts, self.hulls, self.novehicle = name, {}, [], []
        self.empties, self.signs, self.M = [], [], Matrix.Identity(4)
        self.part("Main")

    # ---- state ---------------------------------------------------------
    def part(self, name):
        self.cur = self.parts.setdefault(name, Part())
        return self

    @contextmanager
    def at(self, x=0., y=0., z=0., deg=0.):
        old = self.M
        self.M = old @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(deg), 4, "Z")
        try:
            yield self
        finally:
            self.M = old

    # ---- geometry ------------------------------------------------------
    def add(self, verts, faces, mat, col=WHITE, uvs=None, cols=None):
        """uvs: one list of (u, v) per face, else box projection in metres. cols: one colour per face."""
        assert mat in MATERIALS, mat
        p, base = self.cur, len(self.cur.v)
        world = [self.M @ Vector(v) for v in verts]
        p.v.extend(world)
        flat = None if cols else linear(col)
        for i, f in enumerate(faces):
            p.f.append(tuple(base + k for k in f))
            p.mat.append(mat)
            p.uv.append(uvs[i] if uvs else self._box_uv([world[k] for k in f]))
            p.col.append(flat or linear(cols[i]))

    @staticmethod
    def _box_uv(q):
        n = Vector((0, 0, 0))
        for a, b in zip(q, q[1:] + q[:1]):
            n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
        if n.length < 1e-12 or abs(n.normalized().z) > .75:
            return [(v.x, v.y) for v in q]
        n.normalize()
        t = Vector((-n.y, n.x, 0)).normalized()
        k = 1 / max(.3, math.sqrt(1 - n.z * n.z))       # keep metres along a slope
        return [(v.dot(t), v.z * k) for v in q]

    def quad(self, a, b, c, d, mat, col=WHITE, uv=None):
        self.add([a, b, c, d], [(0, 1, 2, 3)], mat, col, [uv] if uv else None)

    def box(self, x0, y0, z0, x1, y1, z1, mat, col=WHITE, skip="b", hit=False, step=None):
        """skip: letters of faces to leave out: b t f k l r (bottom top front back left right)."""
        if hit:
            self.hit(x0, y0, z0, x1, y1, z1)
        zs = [z0, z1]
        if step or z1 - z0 > 1.5:
            zs = sorted({z0, min(z1, z0 + .6), z1}) if z0 < .3 else zs
        V, F = [], []
        for z in zs:
            V += [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
        for i in range(len(zs) - 1):
            for k, s in enumerate("frkl"):
                if s not in skip:
                    a, b = i * 4 + k, i * 4 + (k + 1) % 4
                    F.append((a, b, b + 4, a + 4))
        if "t" not in skip:
            n = len(V) - 4
            F.append((n, n + 1, n + 2, n + 3))
        if "b" not in skip:
            F.append((3, 2, 1, 0))
        self.add(V, F, mat, col)

    def plane(self, x0, y0, x1, y1, z, mat, col=WHITE, cell=None):
        nx = max(1, round((x1 - x0) / cell)) if cell else 1
        ny = max(1, round((y1 - y0) / cell)) if cell else 1
        V = [(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, z) for j in range(ny + 1) for i in range(nx + 1)]
        w = nx + 1
        self.add(V, [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)
                     for j in range(ny) for i in range(nx)], mat, col)

    def lathe(self, x, y, z, prof, n, mat, col=WHITE, turn=0., arc=math.tau, uv=None):
        """prof: (r, z[, colour of the band above[, lobe amplitude]]). uv(k, i, t) overrides metres."""
        closed = abs(arc - math.tau) < 1e-6
        m, V, rows = (n if closed else n + 1), [], []
        rmax, run = max(p[0] for p in prof), 0.
        for k, p in enumerate(prof):
            if k:
                run += math.dist(p[:2], prof[k - 1][:2])
            rows.append(run)
            amp = p[3] if len(p) > 3 else 0
            for i in range(m):
                a = turn + arc * i / n
                r = p[0] * (1 + (amp if i % 2 else -amp))
                V.append((x + r * math.cos(a), y + r * math.sin(a), z + p[1]))
        F, U, C = [], [], []
        for k in range(len(prof) - 1):
            c = prof[k][2] if len(prof[k]) > 2 and prof[k][2] else col
            for i in range(n):
                j = (i + 1) % m
                f = [k * m + i, k * m + j, (k + 1) * m + j, (k + 1) * m + i]
                at = [(k, i), (k, i + 1), (k + 1, i + 1), (k + 1, i)]
                if prof[k][0] < 1e-6:
                    f, at = f[1:], at[1:]
                    f[0], at[0] = k * m, (k, i)
                    f = [k * m, f[1], f[2]]
                elif prof[k + 1][0] < 1e-6:
                    f, at = f[:3], at[:3]
                F.append(tuple(f))
                C.append(c)
                U.append([uv(kk, ii / n) if uv else (rmax * arc * ii / n, rows[kk]) for kk, ii in at])
        self.add(V, F, mat, col, U, C)

    def cyl(self, x, y, z0, z1, r0, mat, col=WHITE, r1=None, n=12, cap=True, turn=0.):
        prof = [(r0, 0), (r0 if r1 is None else r1, z1 - z0)] + ([(0, z1 - z0)] if cap else [])
        self.lathe(x, y, z0, prof, n, mat, col, turn)

    def beam(self, a, b, w, mat, col=WHITE, h=None, caps=False):
        """Square bar from a to b."""
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        s = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((0, 1, 0))).normalized() * w / 2
        u = s.cross(d).normalized() * (h or w) / 2
        V = [p + o for p in (a, b) for o in (-s - u, s - u, s + u, -s + u)]
        F = [(k, k + 4, (k + 1) % 4 + 4, (k + 1) % 4) for k in range(4)]
        if caps:
            F += [(0, 1, 2, 3), (7, 6, 5, 4)]
        self.add(V, F, mat, col)

    def tube(self, pts, r, mat, col=WHITE, n=8):
        pts, V, F = [Vector(p) for p in pts], [], []
        side = None
        for i, p in enumerate(pts):
            d = ((pts[min(i + 1, len(pts) - 1)] - p).normalized() + (p - pts[max(i - 1, 0)]).normalized()).normalized()
            if side is None:
                side = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0)))
            side = (side - d * side.dot(d)).normalized()
            up = side.cross(d)
            V += [p + (side * math.cos(math.tau * k / n) + up * math.sin(math.tau * k / n)) * r for k in range(n)]
        for i in range(len(pts) - 1):
            F += [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for k in range(n)]
        self.add(V, F, mat, col)

    # ---- collision and markers ------------------------------------------
    def hit(self, x0, y0, z0, x1, y1, z1, novehicle=False):
        """Ground collider. Parts above head height and floors low enough to step on are ignored."""
        if z0 > 1.9 or z1 < .25:
            return
        q = [self.M @ Vector((x, y, z1)) for x in (x0, x1) for y in (y0, y1)]
        xs, ys = [p.x for p in q], [p.y for p in q]
        box = (min(xs), min(ys), max(xs), max(ys), q[0].z)
        (self.novehicle if novehicle else self.hulls).append(box)

    def empty(self, name, x, y, z):
        self.empties.append((name, self.M @ Vector((x, y, z))))

    def light(self, x, y, z):
        n = sum(e[0].startswith("FX_Light") for e in self.empties) + 1
        self.empty(f"FX_Light_{n:02d}", x, y, z)

    def sign(self, x, y, z, w):
        """4:1 board facing local -Y, centred on x, bottom at z. The world assigns its atlas cell."""
        h = w / 4
        self.signs.append([self.M @ Vector(p) for p in
                           ((x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h))])

    # ---- output ----------------------------------------------------------
    def finish(self, max_tris, lot):
        low = self.parts.pop("LOD1")
        full = weld(self.parts.values())
        self.root = self._mesh(self.name, full, Shader([full]))
        self._mesh(f"{self.name}_LOD1", weld([low]), Shader([low])).parent = None
        for i, q in enumerate(self.signs):
            p = Part()
            p.v, p.f, p.mat = q, [(0, 1, 2, 3)], ["M_Sign"]
            p.uv, p.col = [[(0, 0), (1, 0), (1, 1), (0, 1)]], [(1, 1, 1)]
            self._mesh(f"{self.name}_Sign_{i + 1:02d}", p, None)
        for n, loc in self.empties:
            o = self._link(bpy.data.objects.new(n, None))
            o.location, o.empty_display_size = loc, .3
        stats = self._check(max_tris, lot, low)
        self._colliders(lot)
        self._write()
        return stats

    def _link(self, o):
        bpy.context.scene.collection.objects.link(o)
        o.parent = getattr(self, "root", None)
        return o

    def _mesh(self, name, p, shade):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in p.v], [], p.f)
        slots = sorted(set(p.mat))
        for s in slots:
            me.materials.append(material(s))
        me.polygons.foreach_set("material_index", [slots.index(m) for m in p.mat])
        me.polygons.foreach_set("use_smooth", [True] * len(p.f))
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for f in p.uv for uv in f for c in uv])
        me.update()
        col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        col.data.foreach_set("color", shade.colours(p, me) if shade else [1.] * (4 * len(me.loops)))
        me.color_attributes.active_color = col
        self._sharpen(me)
        assert not me.validate(), f"{name}: invalid geometry"
        return self._link(bpy.data.objects.new(name, me))

    @staticmethod
    def _sharpen(me, limit=math.cos(math.radians(38))):
        by_edge = {}
        for poly in me.polygons:
            for k in poly.edge_keys:
                by_edge.setdefault(k, []).append(poly.normal)
        me.edges.foreach_set("use_edge_sharp", [
            len(n) != 2 or n[0].dot(n[1]) < limit for n in (by_edge.get(e.key, ()) for e in me.edges)])

    def _colliders(self, lot):
        out = []
        for kind, boxes in ((0, self.hulls), (1, self.novehicle)):
            keep = []
            for q in sorted(set(boxes), key=lambda q: -(q[2] - q[0]) * (q[3] - q[1])):
                if not any(k[0] <= q[0] + .02 and k[1] <= q[1] + .02 and k[2] >= q[2] - .02 and k[3] >= q[3] - .02
                           and k[4] >= q[4] - .3 for k in keep):
                    keep.append(q)
            out += [[round(v, 2) for v in ((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, (q[2] - q[0]) / 2,
                                           (q[3] - q[1]) / 2, q[4])] + [kind] for q in keep]
        assert out, "no collision"
        for cx, cy, hw, hd, h, _ in out:
            assert abs(cx) + hw <= lot[0] / 2 + .1 and cy - hd >= -1.3 and cy + hd <= lot[1] + .1 and h > 0
        data = json.loads(COLLIDERS.read_text()) if COLLIDERS.exists() else {}
        data[self.name] = out
        rows = [f'  "{k}": {json.dumps(data[k])}' for k in sorted(data)]
        COLLIDERS.write_text("{\n" + ",\n".join(rows) + "\n}\n")
        self.boxes = out

    def _check(self, max_tris, lot, low):
        lo, hi, tris = Vector((1e9,) * 3), Vector((-1e9,) * 3), 0
        used, zones = set(), {}
        for n, p in self.parts.items():
            t = sum(len(f) - 2 for f in p.f)
            tris += t
            zones[n] = t
            used.update(p.mat)
            for v in p.v:
                lo, hi = Vector(map(min, lo, v)), Vector(map(max, hi, v))
        print("ZONES", self.name, tris, zones, flush=True)
        w, d = lot
        lod1 = sum(len(f) - 2 for f in low.f)
        assert 0 < lod1 <= max_tris[1], f"{self.name}: LOD1 {lod1} triangles"
        lz = max(v.z for v in low.v)
        assert abs(lz - hi.z) < 1.5, f"{self.name}: LOD1 height {lz:.1f}, LOD0 {hi.z:.1f}"
        max_tris = 10 ** 9 if os.environ.get("DRAFT") else max_tris[0]
        assert set(low.mat) <= set(MATERIALS)
        assert tris <= max_tris, f"{self.name}: {tris} triangles"
        assert lo.x >= -w / 2 - .01 and hi.x <= w / 2 + .01, f"{self.name}: x {lo.x:.2f}..{hi.x:.2f}, lot {w}"
        assert lo.y >= -1.21 and hi.y <= d + .01, f"{self.name}: y {lo.y:.2f}..{hi.y:.2f}, lot {d}"
        assert lo.z >= -.6, f"{self.name}: z {lo.z:.2f}"
        assert used <= set(MATERIALS), used
        names = [o.name for o in bpy.data.objects]
        assert self.name in names and not [n for n in names if re.search(r"\.\d{3}$", n)], names
        return dict(name=self.name, tris=tris, lod1=lod1, zones=zones, size=tuple(round(c, 1) for c in hi - lo),
                    hits=len(self.hulls) + len(self.novehicle), materials=len(used))

    def _write(self):
        MODELS.mkdir(parents=True, exist_ok=True)
        BLENDS.mkdir(parents=True, exist_ok=True)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(BLENDS / f"{self.name}.blend"), compress=True)
        out = MODELS / f"{self.name}.glb"
        bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True, export_apply=True,
                                  export_vertex_color="NAME", export_vertex_color_name="Col",
                                  export_all_vertex_colors=False, export_image_format="NONE",
                                  export_cameras=False, export_lights=False, export_animations=False)
        assert out.stat().st_size > 10_000, out


def weld(parts):
    """Join parts and share vertices closer than 0.2 mm, dropping collapsed or repeated faces."""
    out, index, seen = Part(), {}, set()
    for p in parts:
        ids = []
        for v in p.v:
            k = (round(v.x * 5000), round(v.y * 5000), round(v.z * 5000))
            if k not in index:
                index[k] = len(out.v)
                out.v.append(v)
            ids.append(index[k])
        for f, m, uv, c in zip(p.f, p.mat, p.uv, p.col):
            g, u = [], []
            for i, t in zip(f, uv):
                if ids[i] not in g:
                    g.append(ids[i])
                    u.append(t)
            key = frozenset(g)
            if len(g) < 3 or key in seen:
                continue
            seen.add(key)
            for lst, val in ((out.f, tuple(g)), (out.mat, m), (out.uv, u), (out.col, c)):
                lst.append(val)
    used = sorted({i for f in out.f for i in f})
    m = {o: n for n, o in enumerate(used)}
    out.v, out.f = [out.v[i] for i in used], [tuple(m[i] for i in f) for f in out.f]
    return out


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = True
    c, rough, metal = MATERIALS[name]
    s = m.node_tree.nodes["Principled BSDF"]
    s.inputs["Base Color"].default_value = (*linear(c), 1)
    s.inputs["Roughness"].default_value = rough
    s.inputs["Metallic"].default_value = metal
    m.diffuse_color = (*linear(c), 1)
    return m


class Shader:
    """Grime: short-range occlusion, dust splash near the ground and faint blotches."""

    def __init__(self, parts):
        V, F = [], []
        for p in parts:
            b = len(V)
            V += p.v
            F += [tuple(b + i for i in f) for f, m in zip(p.f, p.mat) if m != "M_Glass"]
        b = len(V)
        V += [Vector(v) for v in ((-400, -400, 0), (400, -400, 0), (400, 400, 0), (-400, 400, 0))]
        F.append((b, b + 1, b + 2, b + 3))
        self.tree = BVHTree.FromPolygons(V, F)

    def occlusion(self, p, n):
        hit = total = 0.
        for d in _DIRS:
            k = d.dot(n)
            if k < .2:
                continue
            total += k
            r = self.tree.ray_cast(p, d, AO_DIST)
            if r[3] is not None:
                hit += k * (1 - r[3] / AO_DIST)
        return hit / total

    def colours(self, p, me):
        out, cache = [], {}
        for poly, f, mat, base in zip(me.polygons, p.f, p.mat, p.col):
            if mat in CLEAN:
                out += [*base, 1.] * len(f)
                continue
            n, c = poly.normal, poly.center
            size = max((p.v[i] - c).length for i in f)
            strength = .5 if size < 1.7 else .22
            soft = .35 if mat == "M_Lettering" else 1.
            for i in f:
                v = p.v[i]
                key = (i, round(n.x, 1), round(n.y, 1), round(n.z, 1))
                if key not in cache:
                    q = v + (c - v) * min(.3, .06 / max(size, .01)) + n * .015
                    cache[key] = self.occlusion(q, n)
                k = 1 - strength * soft * cache[key]
                blot = .5 + .25 * math.sin(v.x * 1.7 + v.z * 2.3) + .25 * math.sin(v.y * 2.1 - v.z * 1.3 + v.x * .6)
                k *= 1 - .07 * blot * soft
                dust = math.exp(-max(v.z, 0) / .4) * (.55 + .45 * blot) * soft if abs(n.z) < .7 else 0.
                out += [base[0] * k * (1 - .20 * dust), base[1] * k * (1 - .27 * dust),
                        base[2] * k * (1 - .38 * dust), 1.]
        return out
