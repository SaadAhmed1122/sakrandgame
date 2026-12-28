"""EEVEE previews of a finished landmark. Textures are assigned by material name here only, never exported."""
import json
import math

import bpy
from mathutils import Vector

from core import ROOT, TEXTURES, linear

SHOTS = ROOT / "screenshots/assets"
SPEC = json.loads((ROOT / "src/render/materials.json").read_text())["materials"]      # what the game itself uses


def _image(name, kind):
    im = bpy.data.images.load(str(TEXTURES / f"T_{name}_{kind}.png"), check_existing=True)
    im.colorspace_settings.name = "sRGB" if kind == "albedo" else "Non-Color"
    return im


def dress(mat):
    """Texture x base x Col with the layer, UV scale and base colour of materials.json."""
    key = mat.name
    spec = SPEC[key]
    tex, k = None if spec["layer"] == "Flat" else spec["layer"], spec.get("uv", 1)
    base = (*(c ** 2.2 for c in spec.get("base", (1, 1, 1))), 1)
    t, links = mat.node_tree, mat.node_tree.links
    bsdf = t.nodes["Principled BSDF"]
    vc = t.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mul = t.nodes.new("ShaderNodeMix")
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs[0].default_value = 1
    links.new(vc.outputs[0], mul.inputs[7])
    mul.inputs[6].default_value = base
    bsdf.inputs["Roughness"].default_value = spec.get("rough", .8)
    bsdf.inputs["Metallic"].default_value = 0
    if key == "M_Emissive":
        links.new(vc.outputs[0], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.
    if tex:
        uv, mp = t.nodes.new("ShaderNodeUVMap"), t.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (k, k, 1)
        mp.inputs["Location"].default_value = (0, 1 - k, 0)
        links.new(uv.outputs[0], mp.inputs[0])
        nodes = {}
        for kind in ("albedo", "normal", "orm"):
            n = nodes[kind] = t.nodes.new("ShaderNodeTexImage")
            n.image = _image(tex, kind)
            links.new(mp.outputs[0], n.inputs[0])
        tint = t.nodes.new("ShaderNodeVectorMath")
        tint.operation = "MULTIPLY"
        tint.inputs[1].default_value = base[:3]
        links.new(nodes["albedo"].outputs[0], tint.inputs[0])
        links.new(tint.outputs[0], mul.inputs[6])
        nm, sep = t.nodes.new("ShaderNodeNormalMap"), t.nodes.new("ShaderNodeSeparateColor")
        links.new(nodes["normal"].outputs[0], nm.inputs["Color"])
        links.new(nm.outputs[0], bsdf.inputs["Normal"])
        links.new(nodes["orm"].outputs[0], sep.inputs[0])
        links.new(sep.outputs[1], bsdf.inputs["Roughness"])
        bsdf.inputs["Metallic"].default_value = spec.get("metal", 0)
    links.new(mul.outputs[2], bsdf.inputs["Base Color"])


def stage(sun=(-40, 130), night=False):
    sc = bpy.context.scene
    w = bpy.data.worlds.new("Sky")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    ramp, tc, sep = (nt.nodes.new(k) for k in ("ShaderNodeValToRGB", "ShaderNodeTexCoord", "ShaderNodeSeparateXYZ"))
    e = ramp.color_ramp.elements
    e[0].color, e[1].color = (.62, .72, .80, 1), (.20, .38, .66, 1)
    e[1].position = .55
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs[2], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = .75
    li = bpy.data.lights.new("Sun", "SUN")
    li.energy, li.angle, li.color = 3.6, .01, (1, .94, .84)
    o = bpy.data.objects.new("Sun", li)
    sc.collection.objects.link(o)
    o.rotation_euler = (math.radians(48), 0, math.radians(sun[0]))
    me = bpy.data.meshes.new("Ground")
    me.from_pydata([(-600, -600, -.03), (600, -600, -.03), (600, 600, -.03), (-600, 600, -.03)], [], [(0, 1, 2, 3)])
    g = bpy.data.materials.new("Ground")
    g.use_nodes = True
    g.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*linear("#b89f76"), 1)
    g.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
    me.materials.append(g)
    sc.collection.objects.link(bpy.data.objects.new("Ground", me))
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 24
    sc.eevee.use_shadows = True
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.exposure = -.35
    for m in bpy.data.materials:
        if m.name in SPEC:
            dress(m)


def show(lod1):
    """Render either LOD0 with signs, or LOD1 alone."""
    for ob in bpy.data.objects:
        if ob.type == "MESH" and ob.name != "Ground":
            ob.hide_render = ob.name.endswith("_LOD1") != lod1


def shoot(name, views, size=(1200, 800)):
    """views: (tag, camera, target, focal length[, sun azimuth])."""
    SHOTS.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    cam.data.clip_end = 2000
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = size
    for tag, loc, aim, lens, *sun in views:
        cam.location, cam.data.lens = loc, lens
        cam.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        show(tag.startswith("lod1"))
        if sun:
            bpy.data.objects["Sun"].rotation_euler[2] = math.radians(sun[0])
        sc.render.image_settings.file_format = "PNG"
        sc.render.filepath = str(SHOTS / f"{name}_{tag}.png")
        bpy.ops.render.render(write_still=True)
