"""Builds kit_props.glb, kit_flora.glb, the far-tree cells of T_Foliage_albedo.png and colliders.json.
Run after scripts/tools/make_leaf_textures.py:  Blender -b --python scripts/blender/props/build.py
With `-- props` only the props are rebuilt: plants, leaf atlas and plant colliders stay as they are.
Previews: scripts/blender/props/preview.py"""
import json
import struct
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
import bpy                                           # noqa: E402
import numpy as np                                   # noqa: E402
import kit                                           # noqa: E402  (adds the character toolkit to the path)
from clean_save import save_blend                    # noqa: E402
import arms                                          # noqa: E402
import battle                                        # noqa: E402
import bazaar                                        # noqa: E402
import flora                                         # noqa: E402
import living                                        # noqa: E402
import market                                        # noqa: E402
import rides                                         # noqa: E402
import stalls                                        # noqa: E402
import stage                                         # noqa: E402
import street                                        # noqa: E402

ROOT = HERE.parents[2]
MODELS, BLENDS, ATLAS = ROOT / 'game/assets/models', ROOT / 'assets/blender', ROOT / 'game/assets/textures/T_Foliage_albedo.png'
SPECS = {  # preview colour, roughness, metallic; the game replaces these by name
    'M_Metal': ('#ffffff', .5, .3), 'M_MetalRust': ('#e0b090', .8, .2), 'M_MetalCorrugated': ('#d8d8d8', .6, .2), 'M_Wood': ('#ffffff', .8, 0), 'M_Fabric': ('#ffffff', .95, 0), 'M_Rubber': ('#ffffff', .92, 0),
    'M_Plastic': ('#ffffff', .45, 0), 'M_Brick': ('#c98a62', .9, 0), 'M_Concrete': ('#ffffff', .9, 0), 'M_Asphalt': ('#5a5854', .95, 0), 'M_Glass': ('#40484c', .1, 0), 'M_Dark': ('#8a8480', .95, 0),
    'M_Emissive': ('#ffffff', .5, 0), 'M_Lettering': ('#ffffff', .6, 0), 'M_TailLight': ('#b8281e', .3, 0), 'M_Banner': ('#d8c49a', .8, 0), 'M_Billboard': ('#7fa2b8', .7, 0), 'M_Ajrak': ('#ffffff', .95, 0), 'M_Goods': ('#a08a70', .7, 0), 'M_Hide': ('#ffffff', .9, 0), 'M_Shutter': ('#9aa4a8', .6, .2), 'M_Bark': ('#b0a08c', .95, 0), 'M_Foliage': ('#ffffff', .85, 0),
    'M_Cloth': ('#ffffff', .9, 0), 'M_VehPaint': ('#ffffff', .35, 0)}
PROPS = {
    'PROP_Billboard': street.billboard, 'PROP_BrickPile': market.brick_pile, 'PROP_Charpoy': market.charpoy, 'PROP_CrateStack': market.crate_stack, 'PROP_DrinkCrates': market.drink_crates,
    'PROP_FruitStall': market.fruit_stall, 'PROP_Handcart': market.handcart, 'PROP_ParkedBikes': rides.parked_bikes, 'PROP_SackPile': market.sack_pile, 'PROP_StreetBanner': street.street_banner,
    'PROP_StreetLight': street.street_light, 'PROP_UtilityPole': street.utility_pole, 'PROP_LatticePylon': street.lattice_pylon, 'PROP_WaterDrums': market.water_drums, 'PROP_RoadSign_Blue': street.road_sign, 'PROP_CamelCart': rides.camel_cart,
    'PROP_MilkCans': market.milk_cans, 'PROP_Guardrail': street.guardrail, 'PROP_Barrier': street.barrier, 'PROP_TrafficCone': street.traffic_cone, 'PROP_CaneStack': market.cane_stack,
    'PROP_PlasticChair': market.plastic_chair, 'PROP_Table': market.table, 'PROP_ClothStall': market.cloth_stall, 'PROP_AjrakBundle': market.ajrak_bundle, 'PROP_Parcel': market.parcel,
    'PROP_CricketWicket': market.cricket_wicket, 'PROP_CanalBridge': street.canal_bridge, 'PROP_StringLights': street.string_lights,
    'PROP_BazaarRoof': bazaar.bazaar_roof_a, 'PROP_BazaarRoofB': bazaar.bazaar_roof_b, 'PROP_VegCart': bazaar.veg_cart, 'PROP_QingqiRow': bazaar.qingqi_row, 'PROP_PavingWork': bazaar.paving_work,
    'PROP_HighwayGantry': bazaar.gantry, 'PROP_ShoeWall': bazaar.shoe_wall, 'PROP_WallStall': stalls.wall_stall, **living.LIVING, **arms.ARMS, **battle.BATTLE_PROPS}
FLORA = {'TREE_Acacia': flora.acacia, 'TREE_Neem': flora.neem, 'TREE_Palm': flora.palm, 'TREE_Banana': flora.banana, 'FLORA_Shrub': flora.shrub, 'FLORA_DryGrass': flora.drygrass,
         'CROP_Sugarcane': flora.sugarcane, 'CROP_Cotton': flora.cotton, 'CROP_Wheat': flora.wheat}
LIMIT = {'PROP_UtilityPole': 120, 'PROP_LatticePylon': 700, 'PROP_StreetLight': 150, 'PROP_ParkedBikes': 1800,
         'PROP_BazaarRoof': 520, 'PROP_BazaarRoofB': 520, 'PROP_VegCart': 1500, 'PROP_QingqiRow': 2400, 'PROP_PavingWork': 1500, 'PROP_HighwayGantry': 1500, 'PROP_ShoeWall': 1500, **arms.ARM_LIMIT, **battle.BATTLE_LIMIT}
LIMIT_FAR = {'PROP_ParkedBikes': 200, 'PROP_QingqiRow': 260, **{f'PROP_{n}': 150 for n in ('LatticePylon', 'BazaarRoof', 'BazaarRoofB', 'VegCart', 'PavingWork', 'HighwayGantry', 'ShoeWall')}, **battle.BATTLE_FAR}
EMPTIES = {'PROP_StreetLight': {'FX_Light_01': (0, -1.8, 7.0)}, **arms.ARM_EMPTIES}


def limit(name):
    return LIMIT.get(name, {'TREE': 450, 'FLOR': 40, 'CROP': 40}.get(name[:4], 700))


def tris(ob):
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def grime(m, top=.45, low=.72):
    """Darken everything near the ground a little; objects keep their own colour above `top` metres."""
    for f, c in zip(m.F, m.C):
        for k, i in enumerate(f):
            z = m.V[i][2]
            if z < top:
                q = low + (1 - low) * max(0, z) / top
                c[k] = (c[k][0] * q, c[k][1] * q * .99, c[k][2] * q * .97)


def leaf_normals(ob, crown):
    """Leaf cards take the normal of the whole crown, so a tree is lit as one soft volume.
    Cards are turned so that their front side looks outwards: a renderer that mirrors normals on back faces then stays bright."""
    ctr, up = crown
    me = ob.data
    leaf = {i for i, m in enumerate(me.materials) if m.name == 'M_Foliage'}
    for p in me.polygons:
        if p.material_index in leaf and np.asarray(p.normal) @ (np.asarray(p.center) - ctr) < 0:
            p.flip()
    me.update()
    ids = {i for i, m in enumerate(me.materials) if m.name == 'M_Foliage'}
    out = [tuple(n.vector) for n in me.corner_normals]
    for p in me.polygons:
        if p.material_index in ids:
            for li in p.loop_indices:
                v = np.asarray(me.vertices[me.loops[li].vertex_index].co) - ctr
                v = v / (np.linalg.norm(v) or 1) + np.asarray([0, 0, up])
                out[li] = tuple(v / (np.linalg.norm(v) or 1))
    me.normals_split_custom_set(out)


def make(table):
    obs, boxes = {}, {}
    for name, fn in table.items():
        r = fn()
        m, lo, col = r[:3]
        if name.startswith('PROP_') and name != 'PROP_CanalBridge' and name not in living.HELD and name not in living.ANIMALS:
            grime(m)
            grime(lo)
        ob = m.build(name, SPECS, weld=not name.startswith(('CROP', 'FLORA')))
        far = lo.build(f'{name}_LOD1', SPECS)
        far.parent = ob
        if len(r) > 3:
            leaf_normals(ob, r[3])
            leaf_normals(far, r[3])
        for e, at in EMPTIES.get(name, {}).items():
            q = bpy.data.objects.new(e, None)
            bpy.context.scene.collection.objects.link(q)
            q.location, q.parent = at, ob
        obs[name] = ob
        if col:
            boxes[name] = [[round(float(x), 3) for x in b] for b in col]
    return obs, boxes


def far_cells(obs, tmp):
    """Renders the finished trees flat and unlit for the bottom row of the leaf atlas."""
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 32
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = 512
    sc.render.image_settings.file_format, sc.render.image_settings.color_mode = 'PNG', 'RGBA'
    sc.view_settings.view_transform, sc.view_settings.look = 'Standard', 'None'
    cam = bpy.data.objects.new('FarCam', bpy.data.cameras.new('FarCam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = 'ORTHO'
    mats = {}
    for name in ('M_Foliage', 'M_Bark'):                                             # flat copies: colour only
        m = bpy.data.materials.new(name + '_flat')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out, em, tr, mix = (nt.nodes.new(t) for t in ('ShaderNodeOutputMaterial', 'ShaderNodeEmission', 'ShaderNodeBsdfTransparent', 'ShaderNodeMixShader'))
        at, mul = nt.nodes.new('ShaderNodeVertexColor'), nt.nodes.new('ShaderNodeVectorMath')
        at.layer_name, mul.operation = 'Col', 'MULTIPLY'
        nt.links.new(at.outputs['Color'], mul.inputs[0])
        if name == 'M_Foliage':
            im, gt = nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeMath')
            im.image = bpy.data.images.load(str(ATLAS), check_existing=True)
            gt.operation, gt.inputs[1].default_value = 'GREATER_THAN', .42
            nt.links.new(im.outputs['Color'], mul.inputs[1])
            nt.links.new(im.outputs['Alpha'], gt.inputs[0])
            nt.links.new(gt.outputs[0], mix.inputs[0])
        else:
            mul.inputs[1].default_value = kit.lin('#8f8068')
            mix.inputs[0].default_value = 1
        nt.links.new(mul.outputs[0], em.inputs[0])
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs[0])
        mats[name] = m
    paths = {}
    for o in sc.objects:
        o.hide_render = True
    for name, (cell, size) in flora.FAR.items():
        ob = obs[name]
        ob.hide_render = False
        keep = [s.material for s in ob.material_slots]
        for s in ob.material_slots:
            s.material = mats[s.material.name]
        cam.data.ortho_scale = size * 1.0
        cam.location, cam.rotation_euler = (0, -40, size / 2), (np.pi / 2, 0, 0)
        paths[cell] = tmp / f'{cell}.png'
        sc.render.filepath = str(paths[cell])
        bpy.ops.render.render(write_still=True)
        for s, k in zip(ob.material_slots, keep):
            s.material = k
        ob.hide_render = True
        co = np.array([v.co for v in ob.data.vertices])
        reach = max(abs(co[:, 0]).max(), abs(co[:, 1]).max()) * 2, co[:, 2].max()
        assert reach[0] <= size * 1.12 and reach[1] <= size, f'{name}: far card {size} m is too small for {reach}'
    for m in mats.values():
        bpy.data.materials.remove(m)
    bpy.data.objects.remove(cam)
    for o in sc.objects:
        o.hide_render = False
    return paths


def glb_json(path):
    b = Path(path).read_bytes()
    return json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]])


def export(path, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs.values():
        o.select_set(True)
        for c in o.children:
            c.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE',
                              export_all_vertex_colors=False, export_cameras=False, export_lights=False, export_animations=False)


def check(path, names):
    g = glb_json(path)
    top = {g['nodes'][i]['name'] for i in g['scenes'][0]['nodes']}
    assert top == set(names), f'{path.name}: top nodes differ {top ^ set(names)}'
    rows, bad = [], []
    for nd in g['nodes']:
        n = nd['name']
        if 'mesh' not in nd:
            assert n.startswith('FX_'), n
            continue
        pr = g['meshes'][nd['mesh']]['primitives']
        t = sum(g['accessors'][p['indices']]['count'] // 3 for p in pr)
        base = n.removesuffix('_LOD1')
        cap = LIMIT_FAR.get(base, 60) if n != base else limit(base)
        bad += [f'{n}: {t} triangles, limit {cap}'] * (t > cap) + [f'{n}: {len(pr)} materials'] * (len(pr) > 5)
        for p in pr:
            assert g['materials'][p['material']]['name'] in SPECS and 'COLOR_0' in p['attributes'] and 'TEXCOORD_0' in p['attributes'], n
        rows.append((n, t, len(pr)))
    assert not bad, bad
    have = {r[0] for r in rows}
    assert have == set(names) | {f'{n}_LOD1' for n in names}, 'missing mesh or LOD1'
    assert not g.get('images'), 'textures must stay outside the kit'
    far = {n: t for n, t, _ in rows}
    for n, t, k in rows:
        if not n.endswith('_LOD1'):
            print(f'{n:22s} {t:5d} tris  {k} mats  LOD1 {far[n + "_LOD1"]:4d}  limit {limit(n)}')
    print(path.name, path.stat().st_size // 1024, 'KB')


def paste(paths, python):
    """Pillow lives in the project .venv, not in Blender, so the pasting runs there."""
    import subprocess
    subprocess.run([str(python), str(HERE / 'paste_far.py'), str(ATLAS)] + [f'{c}={p}' for c, p in paths.items()], check=True)


def main():
    import tempfile
    kits, boxes = [('kit_props', PROPS), ('kit_flora', FLORA)], {}
    if '--' in sys.argv and 'props' in sys.argv[sys.argv.index('--') + 1:]:
        kits.pop()
        boxes = {k: v for k, v in json.loads((HERE / 'colliders.json').read_text()).items() if k in FLORA}
    for file, table in kits:
        stage.reset()
        obs, b = make(table)
        boxes.update(b)
        over = {n: tris(o) for n, o in obs.items() if tris(o) > limit(n)}
        assert not over, f'over budget: {over}'
        if file == 'kit_flora':
            with tempfile.TemporaryDirectory() as d:
                paste(far_cells(obs, Path(d)), ROOT / '.venv/bin/python')
        export(MODELS / f'{file}.glb', obs)
        check(MODELS / f'{file}.glb', table)
        save_blend(BLENDS / f'{file}.blend')
    (HERE / 'colliders.json').write_text('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(boxes.items())) + '\n}\n')
    print('PROPS OK', len(PROPS), 'props', len(FLORA), 'plants', len(boxes), 'with colliders')


if __name__ == '__main__':
    main()
