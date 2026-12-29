"""Turns accumulators into Blender objects, derives the far LOD, writes .blend and .glb."""
import math
import os
import sys

import bpy
from mathutils import Vector

from vlib import ART, DARK, GLASS, HEAD, MATERIALS, METAL, NO_GRIME, PAINT, RUBBER, TAIL, TYRE, Acc, lerp, smooth01

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clean_save import save_blend  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
MODELS = os.path.join(ROOT, "game", "assets", "models")
BLENDS = os.path.join(ROOT, "assets", "blender")
DUST = (0.62, 0.50, 0.36)
LOD1_MAX = 490
FLAT = "M_Plastic"       # carries every untinted colour of the far LOD
GRIME_BY_MAT = {RUBBER: .45, "M_Plastic": .7}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    base, rough, metal, _ = MATERIALS[name]
    m = bpy.data.materials.new(name)
    m.use_backface_culling = True
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs["Base Color"].default_value = (*base, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    m.diffuse_color = (*base, 1)
    return m


def grime(col, p, h, amount):
    """Road dust: strong at the ground, fading out at height h, softly uneven."""
    n = 0.5 + 0.25 * math.sin(p.x * 5.1 + p.y * 3.7) + 0.25 * math.sin(p.y * 7.9 - p.z * 9.3)
    k = amount * (1 - smooth01((p.z - 0.05) / h)) * (0.75 + 0.5 * n)
    k = max(0.0, min(0.9, k))
    return tuple(lerp(c, c * 0.35 + d * 0.5, k) for c, d in zip(col, DUST))


def weld(acc, keep=None):
    """Merge equal vertices, drop degenerate and doubled faces. Plain Python, so face
    order and per face data survive. Yields verts and (face, material, colour, uv)."""
    index, verts, remap, seen, faces = {}, [], {}, set(), []
    for fi, f in enumerate(acc.F):
        if keep and not keep[fi]:
            continue
        g, gu, u = [], [], acc.U[fi]
        for j, i in enumerate(f):
            if i not in remap:
                v = acc.V[i]
                k = (round(v.x * 2e4), round(v.y * 2e4), round(v.z * 2e4))
                if k not in index:
                    index[k] = len(verts)
                    verts.append(v)
                remap[i] = index[k]
            r = remap[i]
            if r not in g:
                g.append(r)
                gu.append(u[j] if u else None)
        if len(g) < 3:
            continue
        a, area = verts[g[0]], Vector()
        for i in range(1, len(g) - 1):
            area += (verts[g[i]] - a).cross(verts[g[i + 1]] - a)
        key = tuple(sorted(g))
        if area.length < 1e-8 or key in seen:
            continue
        seen.add(key)
        faces.append((g, acc.M[fi], acc.C[fi], gu if u else None))
    return verts, faces


def build_mesh(name, verts, faces, origin, gr, sharp=38.0):
    o = Vector(origin)
    mats = []
    for f in faces:
        if f[1] not in mats:
            mats.append(f[1])
    me = bpy.data.meshes.new(name)
    me.from_pydata([v - o for v in verts], [], [f[0] for f in faces])
    for m in mats:
        me.materials.append(material(m))
    uvl = me.uv_layers.new(name="UVMap")
    col = me.color_attributes.new("Col", 'BYTE_COLOR', 'CORNER')
    li = 0
    for f, m, c, u in faces:
        for j, i in enumerate(f):
            p = verts[i]
            # untextured faces get one continuous mapping in metres, so vertices stay shared
            uvl.data[li].uv = u[j] if u else (p.y - o.y, p.z + p.x - o.z - o.x)
            k = c(p) if callable(c) else c
            col.data[li].color = (*(k if m in NO_GRIME else grime(k, p, gr[0], gr[1] * GRIME_BY_MAT.get(m, 1))), 1)
            li += 1
    me.polygons.foreach_set("material_index", [mats.index(f[1]) for f in faces])
    me.polygons.foreach_set("use_smooth", [True] * len(faces))
    me.color_attributes.active_color = col
    if me.validate():
        raise ValueError(f"{name}: invalid mesh was repaired")
    me.set_sharp_from_angle(angle=math.radians(sharp))
    me.update()
    return me


def link(ob, parent=None, loc=(0, 0, 0)):
    bpy.context.scene.collection.objects.link(ob)
    ob.location, ob.parent = loc, parent
    return ob


def weighted(ob):
    m = ob.modifiers.new("wn", 'WEIGHTED_NORMAL')
    m.keep_sharp, m.weight = True, 70


class Vehicle:
    def __init__(self, vid, grime_h=0.9, grime_k=0.42):
        self.id, self.name = vid, f"VEH_{vid}"
        self.parts, self.empties = {}, {}
        self.grime = (grime_h, grime_k)
        self.far = Acc()        # hand-made extras that only the far LOD gets
        self.far_plain = set()  # stripe colours that the far LOD repaints with far quads
        self.wheels = {}        # name -> (hub, radius, width, share key)

    def part(self, name, origin=(0, 0, 0)):
        if name not in self.parts:
            self.parts[name] = (Acc(), origin)
        return self.parts[name][0]

    def empty(self, name, p):
        self.empties[name] = tuple(p)

    # ---- far LOD -----------------------------------------------------------
    def _lod1_wheels(self, a):
        n = 7 if len(self.wheels) > 4 else 8
        rim = getattr(self, "lod_rim", (.45, .46, .47))
        for hub, R, w, _ in self.wheels.values():
            s = 1 if hub[0] > 0 else -1
            c = [(math.sin(2 * math.pi * i / n), -math.cos(2 * math.pi * i / n)) for i in range(n)]
            two = abs(hub[0]) < .01 or getattr(self, "lod_inner", False)
            V = [Vector(hub) + Vector((s * x, q * y, q * z)) for x, q in ((-w / 2, R), (w / 2, R), (w / 2, R * .6)) for y, z in c]
            F = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
            a.add(V[:2 * n], F, FLAT, TYRE, out=hub)
            for q in ((s, -s) if two else (s,)):
                W = [Vector((hub[0] + q * w / 2, v.y, v.z)) for v in V[n:]]
                a.add(W, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], FLAT, TYRE, out=(-q * 9, *hub[1:]))
                a.add(W[n:], [list(range(n))], FLAT, rim, out=(-q * 9, *hub[1:]))

    def _lod1(self):
        """Everything marked core, reduced to tinted paint, one flat
        material and the art sheet, then decimated to fit."""
        far = self.far
        self._lod1_wheels(far)
        groups = {}
        for n, (acc, _) in self.parts.items():
            if n in self.wheels:
                continue
            verts, faces = weld(acc, acc.K)
            for f in faces:
                groups.setdefault(f[1] if f[1] in (ART, GLASS) else PAINT, []).append((verts, f))
        left = LOD1_MAX - far.tris()
        for key in sorted(groups, key=[ART, GLASS, PAINT].index):      # paint takes what is left
            g = groups[key]
            a = Acc()
            for verts, (f, m, c, u) in g:
                c = (1, 1, 1) if not callable(c) and c in self.far_plain else c
                if m not in (PAINT, ART) and not callable(c):
                    b = MATERIALS[m][0] if m in (GLASS, HEAD, TAIL, DARK) else (.6, .6, .6) if m == METAL else (1, 1, 1)
                    c = tuple(x * y for x, y in zip(c, b))
                i0 = len(a.V)
                a.V += [verts[i] for i in f]
                a.F.append(list(range(i0, i0 + len(f))))
                a.M.append(m if m in (ART, PAINT) else FLAT)
                a.C.append(c)
                a.U.append(u)
                a.K.append(True)
            v, fs = weld(a)
            me = build_mesh("tmp", v, fs, (0, 0, 0), self.grime, 45)
            n = sum(len(f[0]) - 2 for f in fs)
            if key == GLASS or (key == PAINT and n > left):
                me = self._reduce(me, key == GLASS, left / n)
            me.calc_loop_triangles()
            left -= len(me.loop_triangles)
            me.name = "part"
            yield me
        v, fs = weld(far)
        yield build_mesh("part", v, fs, (0, 0, 0), self.grime, 45)

    @staticmethod
    def _reduce(me, flat, ratio):
        ob = link(bpy.data.objects.new("tmp", me))
        d = ob.modifiers.new("d", 'DECIMATE')
        if flat:
            d.decimate_type, d.angle_limit = 'DISSOLVE', math.radians(14)
        else:
            d.ratio, d.use_collapse_triangulate = ratio, True
            d.use_symmetry, d.symmetry_axis = True, 'X'
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(ob)
        return me

    def _join_lod1(self):
        obs = [link(bpy.data.objects.new("lod", m)) for m in self._lod1()]
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = obs[-1]
        bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = ob.data.name = self.name + "_LOD1"
        ob.data.set_sharp_from_angle(angle=math.radians(42))
        ob.select_set(False)
        weighted(ob)

    # ---- output ------------------------------------------------------------
    def write(self):
        reset()
        root = link(bpy.data.objects.new(self.name, None))
        shared = {}
        for n, (acc, o) in self.parts.items():
            key = self.wheels[n][3] if n in self.wheels else n
            if key not in shared:
                v, f = weld(acc)
                shared[key] = build_mesh(key, v, f, o, self.grime)
            weighted(link(bpy.data.objects.new(n, shared[key]), root, o))
        for n, p in self.empties.items():
            e = link(bpy.data.objects.new(n, None), root, p)
            e.empty_display_size = 0.15
        self._join_lod1()
        os.makedirs(MODELS, exist_ok=True)
        for me in [m for m in bpy.data.meshes if not m.users]:
            bpy.data.meshes.remove(me)
        save_blend(os.path.join(BLENDS, self.name + ".blend"))
        path = os.path.join(MODELS, self.name + ".glb")
        # bake the normals here: the exporter would otherwise un-share the wheel meshes
        dg = bpy.context.evaluated_depsgraph_get()
        baked = {}
        for ob in [o for o in bpy.data.objects if o.type == 'MESH']:
            if ob.data.name not in baked:
                baked[ob.data.name] = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        for ob in [o for o in bpy.data.objects if o.type == 'MESH']:
            new = baked[ob.data.name]
            ob.modifiers.clear()
            ob.data = new
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True,
                                  export_apply=False, export_vertex_color='ACTIVE',
                                  export_animations=False, export_cameras=False,
                                  export_lights=False, export_skins=False, export_morph=False)
        return path


assert RUBBER in MATERIALS
