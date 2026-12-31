"""Bake grime, weld, create Blender objects, save .blend, export .glb, write colliders.json, check the contract."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import meshlib as ml

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from clean_save import save_blend  # noqa: E402

COLLIDERS = Path(__file__).with_name("colliders.json")
DUST = (.66, .53, .38)
RAYS = []
for _i in range(20):   # cosine weighted hemisphere, fixed set
    _u, _a = (_i + .5) / 20, _i * 2.399963
    _r = math.sqrt(_u)
    RAYS.append((_r * math.cos(_a), _r * math.sin(_a), math.sqrt(1 - _u)))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ml._TEXT.clear()


def material(name):
    m = bpy.data.materials.get(name)
    if m is None:
        hexc, rough, metal = ml.MATS[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*ml.lin(hexc), 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        m.use_backface_culling = True
    return m


def visibility(tree, q, n, t, w, reach):
    s = 0.0
    for rx, ry, rz in RAYS:
        v = t * rx + w * ry + n * rz
        hit = tree.ray_cast(q, v, reach)[3]
        if v.z < -.05 and q.z > 0 and q.z / -v.z < reach:
            g = q.z / -v.z
            hit = g if hit is None else min(hit, g)
        s += 1.0 if hit is None else .75 * hit / reach
    return s / len(RAYS)


def bake(b, reach=1.6, ao=.8, splash=1.0, indoor=None):
    """Multiply corner colours by ambient occlusion, ground splash, roof dust and mottle; average shared corners.
    Inside the box `indoor` there is only a light occlusion: rooms are swept and painted."""
    tree = BVHTree.FromPolygons(b.v, [f[0] for f in b.faces])
    out, groups = [], {}
    for idx, mat, uv, cols, smooth in b.faces:
        P = [b.v[i] for i in idx]
        c = sum(P, Vector()) / len(P)
        n = sum(((P[k] - P[0]).cross(P[k + 1] - P[0]) for k in range(1, len(P) - 1)), Vector())
        if mat in ml.CLEAN or n.length < 1e-10:
            out.append(cols)
            continue
        n.normalize()
        room = indoor is not None and indoor[0] < c.x < indoor[2] and indoor[1] < c.y < indoor[3] and c.z < indoor[4]
        t = n.orthogonal().normalized()
        w = n.cross(t)
        res = []
        for i, p, col in zip(idx, P, cols):
            d = c - p
            q = p + d * min(.35, .07 / max(d.length, 1e-4)) + n * .012
            k = (1 - (ao * .4 if room else ao) * (1 - visibility(tree, q, n, t, w, reach))) * (.86 + .14 * ml.nz(p, .9))
            g = [k, k, k]
            if room:
                pass
            elif abs(n.z) < .6 and p.z < 1.0:
                s = splash * (1 - max(0, p.z)) ** 1.6 * (.5 + .5 * ml.nz(p, 2.1, 9))
                g = [k * (1 - s * (1 - v)) for v in DUST]
            elif n.z > .7:
                g = [k * (1 - .75 * (1 - v)) for v in (.9, .82, .68)]
            cc = [max(.004, col[j] * g[j]) for j in range(3)]
            if smooth:
                key = i
            else:
                key = (*(round(v, 3) for v in p), *(round(v, 1) for v in n), mat, *(round(v, 2) for v in col))
            r = groups.setdefault(key, [0, 0, 0, 0])
            for j in range(3):
                r[j] += cc[j]
            r[3] += 1
            res.append(r)
        out.append(res)
    fix = lambda r: tuple(round(r[j] / r[3], 3) for j in range(3)) if isinstance(r, list) else r
    b.faces = [(f[0], f[1], f[2], [fix(r) for r in c], f[4]) for f, c in zip(b.faces, out)]


def mesh_object(name, b):
    """One joined mesh. Flat faces are welded by position; smooth primitives keep their own vertices."""
    used, V, F, S, seen = {}, [], [], [], set()
    for f in b.faces:
        ids = []
        for i in f[0]:
            key = ("s", i) if f[4] else tuple(round(v, 4) for v in b.v[i])
            if key not in used:
                used[key] = len(V)
                V.append(b.v[i])
            ids.append(used[key])
        if len(set(ids)) == len(ids):
            if frozenset(ids) in seen:   # back of a two-sided sheet: needs its own vertices
                ids = list(range(len(V), len(V) + len(ids)))
                V.extend(b.v[i] for i in f[0])
            seen.add(frozenset(ids))
            F.append(ids)
            S.append(f)
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F)
    names = sorted({f[1] for f in S})
    for n in names:
        me.materials.append(material(n))
    me.polygons.foreach_set("material_index", [names.index(f[1]) for f in S])
    me.polygons.foreach_set("use_smooth", [f[4] for f in S])
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", [round(k, 4) for f in S for q in f[2] for k in q])
    ca = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    ca.data.foreach_set("color", [k for f in S for c in f[3] for k in (*c, 1.0)])
    me.color_attributes.active_color = ca
    me.color_attributes.render_color_index = 0
    me.update()
    assert not me.validate(verbose=True, clean_customdata=False), f"{name}: invalid mesh"
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def save(name, cols):
    """Write the .blend, the .glb and this file's entries in colliders.json."""
    save_blend(ml.BLENDS / f"{name}.blend")
    glb = ml.MODELS / f"{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", export_yup=True, export_vertex_color="ACTIVE",
                              export_all_vertex_colors=False, export_materials="EXPORT", export_animations=False,
                              export_lights=False, export_cameras=False)
    d = json.loads(COLLIDERS.read_text()) if COLLIDERS.exists() else {}
    d.update(cols)
    COLLIDERS.write_text("{\n" + ",\n".join(f'"{k}": {json.dumps(d[k])}' for k in sorted(d)) + "\n}\n")
    print(f"FILE {name}.glb {glb.stat().st_size / 1024:.0f} KB")


def bounds(ob):
    P = [v.co for v in ob.data.vertices]
    return [f(p[i] for p in P) for f in (min, max) for i in range(3)]


def check(ob, limit, half_w, depth, heights, problems):
    """Measure one object and append every contract violation to problems."""
    x0, y0, z0, x1, y1, z1 = bounds(ob)
    mats = [m.name for m in ob.data.materials]
    t = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    n = ob.name
    rules = ((0 < t <= limit, f"{t} triangles > {limit}"), (all(m in ml.MATS for m in mats), f"materials {mats}"),
             (x0 >= -half_w - .011 and x1 <= half_w + .011, f"x {x0:.3f} {x1:.3f}"),
             (y0 >= -1.21 and y1 <= depth + .011 and z0 >= -.31, f"y {y0:.3f} {y1:.3f} z {z0:.3f}"),
             (heights[0] <= z1 <= heights[1], f"height {z1:.2f}"),
             (ob.data.color_attributes[0].name == "Col" and len(ob.data.uv_layers) == 1, "attributes"))
    problems.extend(f"{n}: {msg}" for ok, msg in rules if not ok)
    return t, (x0, y0, x1, y1, z1), mats


def check_sign(ob):
    """Exactly one M_Sign board of 3.9 x 0.98 m with a full 0..1 UV."""
    me = ob.data
    s = [p for p in me.polygons if me.materials[p.material_index].name == "M_Sign"]
    assert len(s) == 1, f"{ob.name}: {len(s)} sign boards"
    P = [me.vertices[i].co for i in s[0].vertices]
    assert abs((P[1] - P[0]).length - 3.9) < .003 and abs((P[2] - P[1]).length - .98) < .003
    assert [tuple(round(k) for k in me.uv_layers[0].data[i].uv) for i in s[0].loop_indices] == [(0, 0), (1, 0), (1, 1), (0, 1)]


def build_kit(name, makers, width, depth, heights, limits):
    """makers: {id: function() -> Builder}. Each becomes `<id>` and `<id>_LOD1`."""
    reset()
    cols, bad = {}, []
    for nid, fn in makers.items():
        b = fn()
        bake(b.hi)
        bake(b.low, splash=.3)
        out = []
        for ob, lim in ((mesh_object(nid, b.hi), limits[0]), (mesh_object(f"{nid}_LOD1", b.low), limits[1])):
            out.append(check(ob, lim, width / 2, depth, heights, bad))
            if "Shop" in nid:
                check_sign(ob)
        assert b.cols, f"{nid}: no colliders"
        cols[nid] = b.cols
        (t, bb, mats), (t1, bb1, _) = out
        if abs(bb[4] - bb1[4]) > 2.3:
            bad.append(f"{nid}: LOD1 height {bb1[4]:.2f} against {bb[4]:.2f}")
        print(f"KIT {nid}: LOD0 {t}, LOD1 {t1} tris, x {bb[0]:.2f}..{bb[2]:.2f} y {bb[1]:.2f}..{bb[3]:.2f} h {bb[4]:.2f} m, {len(mats)} materials")
    assert not bad, "\n".join(bad)
    save(name, cols)


def build_landmark(name, fn, lot, limits=(14000, 900)):
    reset()
    b = fn()
    bake(b.hi, 2.2, indoor=b.indoor)
    bake(b.low, 2.2, splash=.3)
    main = mesh_object(name, b.hi)
    low = mesh_object(f"{name}_LOD1", b.low)
    for i, q in enumerate(b.signs):
        s = ml.Builder()
        s.face(q, "M_Sign", 1.0, [(0, 0), (1, 0), (1, 1), (0, 1)])
        mesh_object(f"{name}_Sign_{i + 1:02d}", s.hi).parent = main
    count = {}
    for kind, p in b.fx:
        count[kind] = count.get(kind, 0) + 1
        e = bpy.data.objects.new(f"FX_{kind}_{count[kind]:02d}", None)
        e.location, e.parent = p, main
        bpy.context.scene.collection.objects.link(e)
    bad = []
    t, bb, mats = check(main, limits[0], lot[0] / 2, lot[1], (2, 45), bad)
    t1, bb1, _ = check(low, limits[1], lot[0] / 2, lot[1], (2, 45), bad)
    assert b.cols, f"{name}: no colliders"
    print(f"LANDMARK {name}: LOD0 {t}, LOD1 {t1} tris, x {bb[0]:.2f}..{bb[2]:.2f} y {bb[1]:.2f}..{bb[3]:.2f} h {bb[4]:.2f} (LOD1 {bb1[4]:.2f}), "
          f"{len(mats)} materials, {len(b.cols)} colliders, {len(b.signs)} signs, fx {count}")
    assert not bad, "\n".join(bad)
    save(name, {name: b.cols})
