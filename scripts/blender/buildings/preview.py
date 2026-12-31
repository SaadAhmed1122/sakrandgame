"""EEVEE previews of the exported .glb files with the project's textures assigned by material name (preview only)."""
import math

import bpy
from mathutils import Vector

import export
import meshlib as ml

TEX = ml.ROOT / "game/assets/textures"
OUT = ml.ROOT / "screenshots/assets"
SRC = {"M_Shutter": "Shutter", "M_PaintTint": "Plaster", "M_Brick": "Brick", "M_BrickOchre": "BrickOchre", "M_BrickRed": "BrickRed",
       "M_Plaster": "Plaster", "M_PlasterWhite": "Plaster", "M_Concrete": "Concrete", "M_Roof": "RoofDust", "M_Marble": "Marble",
       "M_Paving": "BrickPaver", "M_Asphalt": "Asphalt", "M_Dirt": "Dirt", "M_TileBlueWhite": "TileBlueWhite", "M_Metal": "Metal",
       "M_MetalRust": "MetalRust", "M_MetalCorrugated": "Corrugated", "M_Wood": "Wood", "M_Fabric": "Fabric", "M_Ajrak": "Ajrak"}
ATLAS = {"M_Sign": ("sign_atlas.png", 8, 24), "M_Banner": ("banner_atlas.png", 1, 8), "M_Billboard": ("billboard_atlas.png", 2, 4), "M_Goods": ("goods_atlas.png", 4, 4)}
TINTS = ["#a9573f", "#e8dcbc", "#7fa56c", "#7d98a8", "#a99bb8", "#dccf9a", "#58a9b4", "#d8d4c8", "#c98a5a", "#5f86ad"]


def tex(N, L, coords, file, data=False):
    t = N.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(str(TEX / file), check_existing=True)
    if data:
        t.image.colorspace_settings.name = "Non-Color"
    L.new(coords, t.inputs[0])
    return t.outputs[0]


def mix(N, L, a, c):
    m = N.new("ShaderNodeMix")
    m.data_type, m.blend_type = "RGBA", "MULTIPLY"
    m.inputs[0].default_value = 1
    L.new(a, m.inputs[6])
    L.new(c, m.inputs[7])
    return m.outputs[2]


def dress(m):
    """Rebuild one contract material: texture x Col (x object tint), or an atlas cell from the object property `cell`."""
    name = m.name.split(".")[0]
    N, L = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    base = b.inputs["Base Color"]
    for l in list(base.links):
        L.remove(l)
    m["dressed"] = True
    uv = N.new("ShaderNodeUVMap").outputs[0]
    mp = N.new("ShaderNodeVectorMath")
    mp.operation = "MULTIPLY_ADD"
    L.new(uv, mp.inputs[0])
    if name in ATLAS:
        f, cols, rows = ATLAS[name]
        a = N.new("ShaderNodeAttribute")
        a.attribute_type, a.attribute_name = "OBJECT", "cell"
        mp.inputs[1].default_value = (1 / cols, 1 / rows, 1)
        L.new(a.outputs["Vector"], mp.inputs[2])
        L.new(tex(N, L, mp.outputs[0], f), base)
        return
    if name == "M_Foliage":
        t = N.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(str(TEX / "T_Foliage_albedo.png"), check_existing=True)
        clip = N.new("ShaderNodeMath")
        clip.operation = "GREATER_THAN"
        clip.inputs[1].default_value = .42
        L.new(uv, t.inputs[0])
        L.new(t.outputs[1], clip.inputs[0])
        L.new(clip.outputs[0], b.inputs["Alpha"])
        vc = N.new("ShaderNodeVertexColor")
        L.new(mix(N, L, t.outputs[0], vc.outputs[0]), base)
        return
    if name == "M_Glass":
        b.inputs["Roughness"].default_value = .06
        base.default_value = (.02, .035, .045, 1)
        return
    if name == "M_Dark":
        base.default_value = (*ml.lin(ml.MATS[name][0]), 1)
        return
    col = N.new("ShaderNodeVertexColor")
    col.layer_name = ""   # the active one: the importer renames Col
    out = col.outputs[0]
    if name in SRC:
        mp.inputs[1].default_value = (.5, .5, .5)
        nm = N.new("ShaderNodeNormalMap")
        nm.inputs[0].default_value = .8
        L.new(tex(N, L, mp.outputs[0], f"T_{SRC[name]}_normal.png", True), nm.inputs[1])
        L.new(nm.outputs[0], b.inputs["Normal"])
        out = mix(N, L, tex(N, L, mp.outputs[0], f"T_{SRC[name]}_albedo.png"), out)
    elif name not in ("M_Plastic", "M_Lettering", "M_Emissive", "M_Rubber"):
        r = N.new("ShaderNodeRGB")
        r.outputs[0].default_value = (*ml.lin(ml.MATS[name][0]), 1)
        out = mix(N, L, r.outputs[0], out)
    if name in ("M_PaintTint", "M_Shutter"):
        out = mix(N, L, N.new("ShaderNodeObjectInfo").outputs["Color"], out)
    L.new(out, base)
    if name in ("M_Metal", "M_MetalCorrugated"):
        b.inputs["Metallic"].default_value = .3
    if name == "M_Emissive":
        L.new(out, b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = 4


def load(name):
    """Import one .glb and dress its materials. Returns {node name: object}."""
    old = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ml.MODELS / f"{name}.glb"))
    new = [o for o in bpy.data.objects if o not in old]
    for o in new:
        for s in o.material_slots:
            if not s.material.get("dressed"):
                same = bpy.data.materials.get(s.material.name.split(".")[0])
                if same and same.get("dressed"):
                    s.material = same
                else:
                    dress(s.material)
    return {o.name: o for o in new}


def look(o, i):
    o.color = (*ml.lin(TINTS[(i * 7 + 3) % len(TINTS)]), 1)
    c = (i * 13 + 5) % 64
    o["cell"] = [(c % 8) / 8, 1 - (c // 8 + 1) / 24, 0.0]


def place(src, x, y, rz=0, i=0):
    """Linked copy with its own tint and sign cell."""
    o = src.copy()
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_mode = (x, y, 0), "XYZ"
    o.rotation_euler = (0, 0, math.radians(rz))
    look(o, i)
    return o


def scene(sun=(48, 0, -38), strength=4.0, size=160):
    """Empty scene with a dusty ground, a warm sun and a hazy sky."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "BLENDER_EEVEE"
    s.eevee.taa_render_samples = 32
    s.eevee.use_raytracing = True
    s.view_settings.look = "AgX - Medium High Contrast"
    s.view_settings.exposure = .3
    w = s.world = bpy.data.worlds.new("w")
    w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    tc, sp, rp = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeValToRGB")
    e = rp.color_ramp.elements
    e[0].position, e[0].color = .0, (*ml.lin("#d9cdb6"), 1)
    e[1].position, e[1].color = .45, (*ml.lin("#6f9fc9"), 1)
    L.new(tc.outputs["Generated"], sp.inputs[0])
    L.new(sp.outputs[2], rp.inputs[0])
    L.new(rp.outputs[0], N["Background"].inputs[0])
    N["Background"].inputs[1].default_value = .9
    l = bpy.data.lights.new("sun", "SUN")
    l.energy, l.color, l.angle = strength, (1, .93, .8), .009
    o = bpy.data.objects.new("sun", l)
    o.rotation_euler = [math.radians(a) for a in sun]
    s.collection.objects.link(o)
    b = ml.Builder()
    b.face([(-size, -size, -.01), (size, -size, -.01), (size, size, -.01), (-size, size, -.01)], "M_Dirt")
    dress(export.mesh_object("ground", b.hi).data.materials[0])
    return s


def shot(name, pos, target, lens=28, res=(1600, 900)):
    s = bpy.context.scene
    c = bpy.data.cameras.new("c")
    c.lens, c.clip_end = lens, 800
    o = bpy.data.objects.new("c", c)
    o.location = pos
    o.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    s.collection.objects.link(o)
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = res
    s.render.image_settings.file_format = "JPEG"
    s.render.image_settings.quality = 88
    OUT.mkdir(parents=True, exist_ok=True)
    s.render.filepath = str(OUT / f"{name}.jpg")
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", name)


def split(objs):
    return ({k: o for k, o in objs.items() if not k.endswith("_LOD1")}, {k: o for k, o in objs.items() if k.endswith("_LOD1")})


def kit_sheet(kit, pitch, cam, cols, res=(2200, 800)):
    scene()
    A, Z = split(load(kit))
    y, z, lens = cam
    for tag, K in (("", A), ("_LOD1", Z)):
        names = sorted(K)
        for i, k in enumerate(names):
            K[k].location.x = (i % cols - (cols - 1) / 2) * pitch
            look(K[k], i)
        for part in range(math.ceil(len(names) / cols)):
            for o in (*A.values(), *Z.values()):
                o.hide_render = True
            for i, k in enumerate(names):
                K[k].hide_render = i // cols != part
            shot(f"{kit}{tag}_{part + 1}", (0, y, z), (0, 0, z * .85), lens, res)


def street(name="street_shops"):
    """Twenty shops side by side along both sides of a 9 m bazaar road, seen at eye height."""
    scene(sun=(42, 0, 62))
    A, Z = split(load("kit_shops"))
    names = sorted(A)
    for i, n in enumerate([2, 6, 1, 11, 5, 4, 9, 8, 3, 12, 10, 2, 7, 1, 6, 11, 4, 5, 8, 3]):
        place(A[names[n - 1]], i * 4.0, 4.5, 0, i)
        place(A[names[(n * 5 + 3) % 12]], 76 - i * 4.0, -4.5, 180, i + 23)
    for o in (*A.values(), *Z.values()):
        o.hide_render = True
    R = (1920, 1080)
    shot(name, (-3, -2.4, 1.65), (22, 3.6, 2.6), 26, R)
    shot(name + "_close", (9.5, -1.6, 1.6), (14.5, 5, 2.0), 24, R)
    shot(name + "_front", (34, -4.4, 1.65), (36, 5, 3.0), 18, R)
    shot(name + "_lane", (64, .5, 1.65), (30, .8, 3.0), 30, R)


def houses_lane():
    scene(sun=(46, 0, 55))
    A, Z = split(load("kit_houses"))
    names = sorted(A)
    for i, n in enumerate([1, 7, 3, 10, 5, 2, 8, 6, 9, 4]):
        place(A[names[n - 1]], i * 9.3, 3, 0, i)
        place(A[names[(n * 3 + 4) % 10]], 84 - i * 9.3, -3, 180, i + 11)
    for o in (*A.values(), *Z.values()):
        o.hide_render = True
    shot("lane_houses", (-6, -1.2, 1.65), (22, 2.6, 2.6), 26, (1920, 1080))
    shot("roofs_houses", (-4, -14, 12), (36, 8, 2), 30, (1920, 1080))


def landmark(name):
    scene()
    A, Z = split(load(name))
    P = [o.matrix_world @ Vector(c) for o in A.values() if o.type == "MESH" for c in o.bound_box]
    for i, o in enumerate(A.values()):
        look(o, i + 2)
    w, d, h = max(p.x for p in P), max(p.y for p in P), max(p.z for p in P)
    r = max(w * 2, d)
    n = name.replace("LANDMARK_", "landmark_")
    for o in Z.values():
        look(o, 2)
        o.hide_render = True
    far = ((-w - r * .12, -r * .62 - 3, h * .45 + r * .22), (w * .05, d * .42, h * .22), 30)
    shot(n, *far)
    shot(n + "_eye", (w * .35, -max(6, r * .28), 1.65), (-w * .1, d * .5, max(1.8, h * .25)), 22)
    for o in A.values():
        o.hide_render = True
    for o in Z.values():
        o.hide_render = False
    shot(n + "_LOD1", *far, res=(800, 450))


def run(done):
    for n in done:
        if n == "kit_shops":
            kit_sheet("kit_shops", 4.6, (-21, 4.6, 28), 6)
            street()
        elif n == "kit_houses":
            kit_sheet("kit_houses", 10.5, (-27, 9, 22), 5)
            houses_lane()
        else:
            landmark(n)
