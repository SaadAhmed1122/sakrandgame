"""Screenshots of the props and plants from the exported GLB files: preview.py -- props,market,flora,crops,far
Bazaar, gantry, Qingqis, paving:  preview.py -- bazaar OUTPUT_FOLDER   (back faces culled, as in the game)"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy                                           # noqa: E402
import build                                         # noqa: E402  (before kit, which adds the characters folder with its own build.py)
import kit                                           # noqa: E402,F401
import stage                                         # noqa: E402

IM = {'M_Foliage': (stage.TEX / 'T_Foliage_albedo.png', True, 1), 'M_Ajrak': (stage.TEX / 'T_Char_Ajrak.png', False, 1.6)}


def load(kit_file):
    stage.reset()
    bpy.ops.import_scene.gltf(filepath=str(build.MODELS / f'{kit_file}.glb'))
    obs = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    for o in obs.values():
        for a in o.data.color_attributes:
            a.name = 'Col'
        o.hide_render = True
    stage.dress(build.SPECS, IM)
    return obs


def put(obs, name, x, y, yaw=0, s=1):
    src = obs[name]
    o = bpy.data.objects.new('i', src.data)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = (x, y, 0), (0, 0, math.radians(yaw)), (s, s, s)
    return o


def sheet(name, obs, rows, w, h, target, frm, lens=50, yaw=-22):
    made = [put(obs, n, x, y, yaw) for n, x, y in rows]
    stage.shoot(stage.SHOTS / f'{name}.png', target, frm, None, lens)
    for o in made:
        bpy.data.objects.remove(o)


want = sys.argv[sys.argv.index('--') + 1].split(',') if '--' in sys.argv else ['props', 'market', 'flora', 'crops', 'far']
if {'props', 'market', 'far'} & set(want):
    P = load('kit_props')
    stage.stage(2000, 1100)
    small = ['Charpoy', 'FruitStall', 'Handcart', 'ClothStall', 'CrateStack', 'DrinkCrates', 'SackPile', 'BrickPile', 'WaterDrums', 'MilkCans', 'CaneStack', 'Table', 'PlasticChair', 'AjrakBundle', 'Parcel', 'CricketWicket', 'TrafficCone', 'Barrier', 'Guardrail', 'ParkedBikes', 'CamelCart']
    place = [(-5.4, 0), (-2.6, 0), (0, 0), (2.7, 0), (5.2, 0), (-5.9, -2.2), (-3.9, -2.2), (-1.6, -2.2), (.7, -2.2), (2.4, -2.2), (4.7, -2.2), (-5.0, -4.0), (-3.7, -4.0), (-2.7, -4.0), (-1.9, -4.0), (-1.0, -4.0), (-.2, -4.0), (1.2, -4.0), (4.2, -4.0), (-4.6, 3.2), (2.4, 4.4)]
    for tag, key in (('', 'market'), ('_LOD1', 'far')):
        if key in want:
            sheet('props_market' if not tag else 'props_lod1', P, [(f'PROP_{n}{tag}', x, y) for n, (x, y) in zip(small, place)], 0, 0, (0, -.5, .6), (0, -13.5, 6.2), 44)
    if 'props' in want:
        big = [('PROP_Billboard', -11, 0), ('PROP_StreetBanner', 0, 0), ('PROP_StreetLight', 6.2, 0), ('PROP_UtilityPole', 8.6, 0), ('PROP_RoadSign_Blue', 12.5, 0), ('PROP_StringLights', 0, -3), ('PROP_CanalBridge', 22, 4)]
        sheet('props_street', P, big, 0, 0, (4, 0, 3.4), (2, -30, 5.5), 40, -12)
        sheet('props_bikes', P, [('PROP_ParkedBikes', 0, 0)], 0, 0, (0, 0, .55), (-2.6, -4.0, 1.7), 50, 0)
        sheet('props_camel', P, [('PROP_CamelCart', 0, 0)], 0, 0, (0, -.2, 1.1), (-6.4, -5.4, 2.4), 45, 0)
if {'flora', 'crops'} & set(want):
    F = load('kit_flora')
    stage.stage(2000, 1100, '#a58f68')
    if 'flora' in want:
        T = ['TREE_Neem', 'TREE_Acacia', 'TREE_Palm', 'TREE_Banana', 'FLORA_Shrub', 'FLORA_DryGrass']
        X = [-13, -4, 4, 9.5, 12.6, 14.3]
        sheet('flora_trees', F, [(n, x, 0) for n, x in zip(T, X)] + [(n + '_LOD1', x, 13) for n, x in zip(T, X)], 0, 0, (0, 2, 3.2), (0, -27, 5), 42, 10)
        sheet('flora_neem', F, [('TREE_Neem', 0, 0)], 0, 0, (0, 0, 3.8), (0, -11, 1.7), 32, 10)
    if 'crops' in want:
        rows = []
        for c, x0 in (('Sugarcane', -9), ('Cotton', -1), ('Wheat', 7)):
            rows += [(f'CROP_{c}', x0 + 2 * i - 2, 2 * j) for i in range(4) for j in range(9)]
        made = [put(F, n, x, y, (i * 137) % 360, .85 + ((i * 53) % 35) / 100) for i, (n, x, y) in enumerate(rows)]
        stage.shoot(stage.SHOTS / 'flora_crops.png', (-1, 3, .8), (-1, -11, 3.2), None, 34)
if 'bazaar' in want:
    out = Path(sys.argv[sys.argv.index('--') + 2])
    P = load('kit_props')
    stage.stage(1600, 1000)
    for mt in bpy.data.materials:
        mt.use_backface_culling = True

    def view(file, rows, target, frm, lens=40):
        made = [put(P, f'PROP_{n}', *at) for n, *at in rows]
        stage.shoot(out / f'{file}.png', target, frm, None, lens)
        for o in made:
            bpy.data.objects.remove(o)

    lane = [(n, 0, 6 * k) for k, n in enumerate(('BazaarRoof', 'BazaarRoofB', 'BazaarRoof', 'BazaarRoofB'))]
    view('roof_lane', lane, (0, 9, 3.6), (.6, -5.5, 1.7), 24)
    view('roof_up', lane[:3], (0, 5.2, 4.8), (-.4, 1.0, 1.7), 18)
    view('roof_top', lane[:3], (0, 5, 4.4), (-11, -7, 12), 38)
    view('roof_lod1', [(f'{n}_LOD1', x, y) for n, x, y in lane], (0, 9, 3.6), (.6, -5.5, 1.7), 24)
    for n, target, a, b, lens in (('VegCart', (0, 0, 1.05), (-2.6, -4.0, 2.3), (3.2, 3.6, 1.5), 45), ('QingqiRow', (0, 0, .85), (-4.6, -5.6, 2.6), (4.4, 5.4, 1.9), 42),
                                  ('PavingWork', (0, 0, .35), (-1.6, -4.4, 2.3), (2.4, 3.8, 1.9), 45), ('HighwayGantry', (0, 0, 5.2), (-2, -19, 1.7), (6, 17, 3), 30), ('ShoeWall', (0, 0, 1.05), (-1.3, -4.2, 1.7), (2.6, -2.8, 2.6), 42)):
        view(n, [(n, 0, 0)], target, a, lens)
        view(f'{n}_2', [(n, 0, 0)], target, b, lens)
        view(f'{n}_LOD1', [(f'{n}_LOD1', 0, 0)], target, a, lens)
    view('VegCart_close', [('VegCart', 0, 0)], (0, -.1, .85), (-.5, -1.9, 1.6), 40)
    view('Qingqi_close', [('QingqiRow', 0, 0)], (-1.5, 0, .9), (-4.0, -2.0, 1.5), 40)
    view('Gantry_close', [('HighwayGantry', 0, 0)], (-2.6, 0, 7.0), (-2.6, -8, 5.5), 36)
if 'living' in want:
    P = load('kit_props')
    stage.stage(1800, 900)
    rows = [('Goat', -3.2, 0, -60), ('Goat', -2.2, .6, 30), ('GoatLying', -1.2, 0, -30), ('Buffalo', 1.0, .4, -50), ('BrickWicket', 2.9, 0, -20), ('Shutter', 3.6, .6, 0)]
    held = [('TeaTray', -2.7, -1.6, .3), ('ShoppingBag', -1.8, -1.6, .5), ('HeadSack', -.8, -1.6, .2), ('CricketBat', .3, -1.6, .85), ('TapeBall', .9, -1.6, .1)]
    for tag in ('', '_LOD1'):
        made = [put(P, f'PROP_{n}{tag}', x, y, a) for n, x, y, a in rows]
        for n, x, y, z in held:
            made.append(put(P, f'PROP_{n}{tag}', x, y, -25))
            made[-1].location.z = z
        made[5].location.z = 1.2
        stage.shoot(stage.SHOTS / f'props_living{tag}.png', (0, 0, .6), (-1.0, -8.2, 2.6), None, 48)
        for o in made:
            bpy.data.objects.remove(o)
print('PREVIEW OK', want)
