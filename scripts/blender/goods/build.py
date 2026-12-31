"""Photographs the goods of sixteen trades for the shops: game/assets/textures/goods_atlas.png, 4 x 4 cells.

Upper two thirds of a cell: the back wall of the shop (3.3 x 2.2 m). Lower third: the display at the street (3.3 x 1.1 m, seen square to its slope).
Blender -b --python-exit-code 1 --python scripts/blender/goods/build.py -- [trade ...]     (no names: all; labels come from labels.py)
"""
import math
import subprocess
import sys
import tempfile
import time
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "buildings")]
import bpy  # noqa: E402
from meshlib import ROOT, Builder  # noqa: E402
from trades import TRADES  # noqa: E402

CELL, TEX, OUT = 1024, ROOT / "game/assets/textures", ROOT / "build/goods"
WALL = round(CELL * 2 / 3)
# roughness, metal, picture, how often it repeats per metre (0: the thing brings its own corners)
STUFF = {"PAINT": (.7, 0), "GLOSS": (.28, 0), "STEEL": (.24, 1), "GOLD": (.25, 1), "VELVET": (.95, 0), "BREAD": (.8, 0), "GRAIN": (.95, 0), "GLASS": (.05, 0), "GLOW": (.5, 0),
         "LABEL": (.42, 0, "packages", 0), "CLOTH": (.85, 0, "cloth", 0), "AJRAK": (.9, 0, TEX / "T_Ajrak_albedo.png", 2.6), "WOOD": (.6, 0, TEX / "T_Wood_albedo.png", .9),
         "JUTE": (.95, 0, TEX / "T_Fabric_albedo.png", 3), "TILE": (.2, 0, TEX / "T_TileBlueWhite_albedo.png", 2)}
METAL = {"STEEL": (.72, .73, .74), "GOLD": (.86, .56, .17)}


def material(name, labels):
    rough, metal, *pic = STUFF[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    t, p = m.node_tree, m.node_tree.nodes["Principled BSDF"]
    p.inputs["Roughness"].default_value, p.inputs["Metallic"].default_value = rough, metal
    col = t.nodes.new("ShaderNodeVertexColor"); col.layer_name = "Col"; out = col.outputs[0]
    def times(other):
        x = t.nodes.new("ShaderNodeMix"); x.data_type, x.blend_type = "RGBA", "MULTIPLY"; x.inputs[0].default_value = 1
        t.links.new(out, x.inputs[6])
        if isinstance(other, tuple): x.inputs[7].default_value = (*other, 1)
        else: t.links.new(other, x.inputs[7])
        return x.outputs[2]
    if pic:
        im = t.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(str(labels / f"{pic[0]}.png" if isinstance(pic[0], str) else pic[0])); uv = t.nodes.new("ShaderNodeUVMap")
        if pic[1]:
            s = t.nodes.new("ShaderNodeVectorMath"); s.operation = "SCALE"; s.inputs[3].default_value = pic[1]; t.links.new(uv.outputs[0], s.inputs[0]); t.links.new(s.outputs[0], im.inputs[0])
        out = times(im.outputs[0])
    if metal: out = times(METAL[name])
    if name == "GLOW":
        t.links.new(out, p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = 1.6
    if name == "GRAIN":
        n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 160; r = t.nodes.new("ShaderNodeMapRange"); r.inputs[3].default_value, r.inputs[4].default_value = .45, 1.5
        t.links.new(n.outputs[0], r.inputs[0]); out = times(r.outputs[0])
    t.links.new(out, p.inputs["Base Color"])
    return m


def to_mesh(b, mats):
    me = bpy.data.meshes.new("goods"); M = b.hi
    me.from_pydata([tuple(v) for v in M.v], [], [f[0] for f in M.faces])
    names = sorted({f[1] for f in M.faces}); slot = {n: i for i, n in enumerate(names)}
    for n in names: me.materials.append(mats[n])
    uv, col = me.uv_layers.new(name="UVMap"), me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    me.polygons.foreach_set("material_index", [slot[f[1]] for f in M.faces]); me.polygons.foreach_set("use_smooth", [f[4] for f in M.faces])
    uv.data.foreach_set("uv", [c for f in M.faces for q in f[2] for c in q]); col.data.foreach_set("color", [c for f in M.faces for q in f[3] for c in (*q, 1)])
    me.update(); ob = bpy.data.objects.new("goods", me); bpy.context.scene.collection.objects.link(ob)
    return ob


def area(name, at, size, power, turn):
    d = bpy.data.lights.new(name, "AREA"); d.shape = "RECTANGLE"; d.size, d.size_y, d.energy = *size, power
    o = bpy.data.objects.new(name, d); o.location, o.rotation_euler = at, turn; bpy.context.scene.collection.objects.link(o)


def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = "CYCLES"; s.cycles.samples, s.cycles.use_denoising = 48, True; s.view_settings.view_transform = "Standard"; s.render.image_settings.file_format = "PNG"
    pref = bpy.context.preferences.addons["cycles"].preferences; pref.compute_device_type = "METAL"; pref.get_devices(); s.cycles.device = "GPU"
    for d in pref.devices: d.use = True
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.92, .96, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .55
    area("tube", (0, -.75, 2.55), (2.6, .3), 34, (math.radians(-28), 0, 0)); area("street", (0, -3.4, 1.5), (4, 2.4), 60, (math.radians(-90), 0, math.pi))
    c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = 3.3; s.camera = bpy.data.objects.new("c", c); s.collection.objects.link(s.camera)
    return s


def shoot(s, b, mats, path, front):
    ob = to_mesh(b, mats); cam, a = s.camera, math.radians(30)
    if front: cam.location = (0, .275 - 4 * math.cos(a), .476 + 4 * math.sin(a)); cam.rotation_euler = (math.radians(60), 0, 0)
    else: cam.location, cam.rotation_euler = (0, -4, 1.1), (math.radians(90), 0, 0)
    s.render.resolution_x, s.render.resolution_y, s.render.filepath = CELL, CELL - WALL if front else WALL, str(path)
    bpy.ops.render.render(write_still=True); n = len(ob.data.polygons); me = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return n


def main():
    want = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; OUT.mkdir(parents=True, exist_ok=True); t0 = time.time()
    py = str(ROOT / ".venv/bin/python")
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([py, str(HERE / "labels.py"), d], check=True)
        s = studio(); mats = {n: material(n, Path(d)) for n in STUFF}
        for i, (name, back, front) in enumerate(TRADES):
            if want and name not in want: continue
            for fn, part in ((back, "wall"), (front, "front")):
                b = Builder(70 + i); fn(b, b.rng); n = shoot(s, b, mats, OUT / f"{name}_{part}.png", part == "front"); print(f"GOODS {name} {part}: {n} faces, {time.time() - t0:.0f} s", flush=True)
    subprocess.run([py, str(HERE / "join.py"), str(OUT), str(TEX / "goods_atlas.png"), *[t[0] for t in TRADES]], check=not want)  # after a few trades the others may still be missing


main()
