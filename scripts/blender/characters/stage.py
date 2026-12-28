"""Preview stage: light, ground, camera and EEVEE render settings. Used only for screenshots."""
import math
from pathlib import Path
import bpy
from mathutils import Vector
from meshkit import lin, preview_material

ROOT = Path(__file__).resolve().parents[3]
TEX = ROOT / 'game/assets/textures'
SHOTS = ROOT / 'screenshots/assets'


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def stage(w, h, ground='#b9a684', samples=24):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = samples
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    wd = bpy.data.worlds.new('W')
    sc.world = wd
    wd.use_nodes = True
    bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (*lin('#b8cbe0'), 1)
    bg.inputs[1].default_value = .75
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sun.data.energy = 3.4
    sun.data.angle = .03
    sun.data.color = (1, .93, .82)
    sun.rotation_euler = (math.radians(48), 0, math.radians(-32))
    sc.collection.objects.link(sun)
    me = bpy.data.meshes.new('Ground')
    me.from_pydata([(-200, -200, 0), (200, -200, 0), (200, 200, 0), (-200, 200, 0)], [], [(0, 1, 2, 3)])
    g = bpy.data.objects.new('Ground', me)
    mt = bpy.data.materials.new('GroundM')
    mt.use_nodes = True
    b = next(n for n in mt.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*lin(ground), 1)
    b.inputs['Roughness'].default_value = 1
    me.materials.append(mt)
    sc.collection.objects.link(g)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    return sc


def shoot(path, target, frm, ortho=None, lens=50):
    sc = bpy.context.scene
    cam = sc.camera
    cam.location = frm
    cam.rotation_euler = (Vector(target) - Vector(frm)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho:
        cam.data.ortho_scale = ortho
    cam.data.lens = lens
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def dress(specs, images=None):
    """Make vertex colours (and optional images) visible on every known material."""
    for m in bpy.data.materials:
        key = m.name.split('.')[0]
        if key in specs and not m.get('dressed'):
            im = (images or {}).get(key)
            preview_material(m, specs[key], im[0] if im else None, bool(im and im[1]), im[2] if im else 1.0)
            m['dressed'] = 1
