"""Renders shipped .glb files (LOD0 or LOD1) on dusty ground under sun and sky."""
import math
import os

import bpy
from mathutils import Vector

from finish import ROOT
from vlib import MATERIALS, hexc

SHOTS = os.path.join(ROOT, "screenshots", "assets")
ART_PNG = os.path.join(ROOT, "game", "assets", "textures", "T_Veh_TruckArt.png")
# livery used for M_VehPaint in previews only: the game tints the same material
LIVERY = {"motorbike": "B01418", "rickshaw": "1E7A3C", "van": "F2F1EC", "sedan": "E9E9E6", "hatchback": "F1F0EA", "truck": "D8342A",
          "tractor_trolley": "C3201C", "trolley": "2C6FA8", "bus": "F0EBDD", "police_pickup": "F3F3F1",
          "ambulance": "F6F6F3", "chingchi": "1B5F8C", "loader": "E9E6DC", "donkey_cart": "2C6FA8"}
DIRS = {"front": (.80, -1, .36), "rear": (-.80, 1, .40), "side": (1, 0, .10), "frontR": (-.8, -1, .36), "nose": (0, -1, .12),
        "top": (.3, -.5, 1.2), "sideR": (-1, 0, .1), "back": (0, 1, .15), "close": (.62, -1, .3), "rearL": (.8, 1, .4)}


def _materials(vid, objects):
    for o in objects:
        for slot in o.material_slots:
            m = slot.material
            base = m.name.split(".")[0]
            nt = m.node_tree
            if base not in MATERIALS or nt.nodes.get("livery"):
                continue
            b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
            col = MATERIALS[base][0]
            if base == "M_VehPaint":
                col = hexc(LIVERY[vid])
                b.inputs["Coat Weight"].default_value = .6
                b.inputs["Coat Roughness"].default_value = .08
            va = nt.nodes.new('ShaderNodeVertexColor')
            va.layer_name = o.data.color_attributes[0].name
            mix = nt.nodes.new('ShaderNodeMix')
            mix.name, mix.data_type, mix.blend_type = "livery", 'RGBA', 'MULTIPLY'
            mix.inputs[0].default_value = 1
            mix.inputs[7].default_value = (*col, 1)
            nt.links.new(va.outputs[0], mix.inputs[6])
            if base == "M_VehTruckArt" and os.path.exists(ART_PNG):
                t = nt.nodes.new('ShaderNodeTexImage')
                t.image = bpy.data.images.load(ART_PNG, check_existing=True)
                nt.links.new(t.outputs[0], mix.inputs[7])
            nt.links.new(mix.outputs[2], b.inputs["Base Color"])
            if "Light" in base or "Beacon" in base:
                b.inputs["Emission Color"].default_value = (*col, 1)
                b.inputs["Emission Strength"].default_value = .2


def _world(sc):
    w = sc.world = bpy.data.worlds.new("sky")
    w.use_nodes = True
    nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    tc, sep, ramp = (nt.nodes.new(t) for t in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeValToRGB'))
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs[2], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bg.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (.42, .33, .22, 1)
    e[1].position, e[1].color = 1.0, (.10, .22, .50, 1)
    for p, c in ((.02, (.80, .74, .62, 1)), (.25, (.38, .54, .78, 1))):
        e.new(p).color = c
    bg.inputs[1].default_value = .85


def _ground():
    bpy.ops.mesh.primitive_plane_add(size=400)
    gm = bpy.data.materials.new("ground")
    gm.use_nodes = True
    nt = gm.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    nz, rp = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeValToRGB')
    nz.inputs['Scale'].default_value, nz.inputs['Detail'].default_value = 3, 12
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    e = rp.color_ramp.elements
    e[0].color, e[1].color = (.30, .21, .125, 1), (.52, .40, .26, 1)
    e[0].position, e[1].position = .3, .7
    nt.links.new(nz.outputs[0], rp.inputs[0])
    nt.links.new(rp.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .95
    bpy.context.object.data.materials.append(gm)


def _load(vid, glb, lod):
    def one(path):
        old = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in old]
        hitch = next((o.matrix_world.translation.copy() for o in new if o.name.startswith("Hitch")), None)
        for o in list(new):
            if o.type == 'MESH' and o.name.split(".")[0].endswith("_LOD1") != bool(lod):
                new.remove(o)
                bpy.data.objects.remove(o)
        return new, hitch
    new, h1 = one(glb)
    _materials(vid, [o for o in new if o.type == 'MESH'])
    if vid == "tractor_trolley":
        n2, h2 = one(glb.replace("tractor_trolley", "trolley"))
        for o in n2:
            if o.parent is None:
                o.location += h1 - h2
        _materials("trolley", [o for o in n2 if o.type == 'MESH'])
        new += n2
    bpy.context.view_layer.update()
    return [o for o in new if o.type == 'MESH']


def render(vid, glb, views=("front", "rear", "side"), res=(1200, 760), out=None, lod=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    meshes = _load(vid, glb, lod)
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    c, r = (lo + hi) / 2, (hi - lo).length / 2
    sc = bpy.context.scene
    _ground()
    _world(sc)
    s = bpy.data.lights.new("sun", 'SUN')
    s.energy, s.angle, s.color = 3.6, .012, (1, .93, .82)
    so = bpy.data.objects.new("sun", s)
    so.rotation_euler = (math.radians(48), 0, math.radians(38))
    cam = bpy.data.cameras.new("c")
    co = bpy.data.objects.new("c", cam)
    sc.collection.objects.link(so)
    sc.collection.objects.link(co)
    sc.camera = co
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 32
    sc.eevee.use_raytracing = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.resolution_x, sc.render.resolution_y = res
    out = out or SHOTS
    os.makedirs(out, exist_ok=True)
    files = []
    for name in views:
        co.location = c + Vector(DIRS[name]).normalized() * r * (2.15 if name == "close" else 3.0)
        co.location.z = max(co.location.z, .25)
        co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.view_layer.update()
        inv = co.matrix_world.inverted()
        k = max(max(abs(q.x / q.z), abs(q.y / q.z) * res[0] / res[1]) for q in (inv @ p for p in pts))
        cam.lens = 18 / k * .92 * (1.7 if name == "close" else 1)
        f = os.path.join(out, f"VEH_{vid}{'_LOD1' if lod else ''}_{name}.png")
        sc.render.filepath = f
        bpy.ops.render.render(write_still=True)
        files.append(f)
    return files
