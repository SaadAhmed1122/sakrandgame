"""Pictures of fighters with weapons and gear, and a measurement of all clips that hold a weapon.

Run: Blender -b --python scripts/blender/characters/battle_sheet.py [-- measure,hold,moves,wear,items]
Weapons and gear are placed by the numbers of the report (anim.GUN_R, bone heads), so the pictures test those numbers."""
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy                                 # noqa: E402
import numpy as np                         # noqa: E402
from mathutils import Matrix               # noqa: E402
import anim                                # noqa: E402
import stage                               # noqa: E402
import verify as v                         # noqa: E402
from clips import CLIPS                    # noqa: E402
from meshkit import lin, preview_material  # noqa: E402
from rig import BONES                      # noqa: E402

GUN_CLIPS = [c for c in CLIPS if c.startswith('gun_')]
TINT = {'M_Cloth': '#5f6b45', 'M_VehPaint': '#4d5a3c'}
PROPS = {}


def load_props():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(stage.ROOT / 'game/assets/models/kit_props.glb'))
    for o in set(bpy.data.objects) - before:
        o.hide_render = True
        if o.type != 'MESH' or not o.name.startswith(('ARM', 'ITEM', 'WEAR', 'SUPPLY', 'PERSON', 'FALLEN', 'PLANE', 'PROP_CricketBat')):
            continue
        for a in o.data.color_attributes:
            a.name = 'Col'
        for i, m in enumerate(o.data.materials):
            key = m.name.split('.')[0]
            new = bpy.data.materials.get('PB_' + key)
            if new is None:
                new = bpy.data.materials.new('PB_' + key)
                new.use_nodes = True
                new.use_backface_culling = True
                preview_material(new, (TINT.get(key, {'M_Dark': '#555250', 'M_Glass': '#40484c'}.get(key, '#ffffff')), .7, 0))
            o.data.materials[i] = new
        PROPS[o.name] = o


def put(name, M):
    o = bpy.data.objects.new('i', PROPS[name].data)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = M
    return o


def on_bone(arm, bone, R, at):
    """Skin matrix of the bone times a place in the resting body."""
    bpy.context.view_layer.update()
    skin = arm.matrix_world @ arm.pose.bones[bone].matrix @ arm.data.bones[bone].matrix_local.inverted()
    return skin @ (Matrix.Translation(list(at)) @ Matrix(np.asarray(R).tolist()).to_4x4())


def arm_with(arm, gun):
    return put(gun, on_bone(arm, 'Hand_R', anim.GUN_R, anim.GUN_AT))


def wear(arm, *things):
    for name, bone in (('WEAR_helmet', 'Head'), ('WEAR_vest', 'Chest'), ('WEAR_pack', 'Chest')):
        if name in things:
            put(name, on_bone(arm, bone, np.eye(3), BONES[bone][0]))


def measure(acts):
    """From the baked curves: palms, muzzle, wrists, elbows."""
    arm = v.person('man_a')
    arm.scale = (1, 1, 1)
    skin = lambda b: np.array((arm.pose.bones[b].matrix @ arm.data.bones[b].matrix_local.inverted()))
    bad = []
    print('clip             palms m min..max   barrel yaw, pitch deg    wrist bend L R   wrist twist L R   elbow behind/below R   palms z')
    for c in GUN_CLIPS:
        D, Y, W, T, E, Z = [], [], [], [], [], []
        for f in range(round(CLIPS[c][0] * 60) + 1):
            v.pose(arm, acts[c], f / 60)
            bpy.context.view_layer.update()
            S = {b: skin(b) for b in ('Hand_L', 'Hand_R', 'LowerArm_L', 'LowerArm_R', 'UpperArm_L', 'UpperArm_R', 'Chest')}
            at = lambda b, p: S[b][:3, :3] @ np.asarray(p, float) + S[b][:3, 3]
            pl, pr = at('Hand_L', anim.PALM['L']), at('Hand_R', anim.PALM['R'])
            D.append(np.linalg.norm(pl - pr))
            aim = S['Hand_R'][:3, :3] @ anim.GUN_R @ np.array([0, -1, 0])
            Y.append((math.degrees(math.atan2(aim[0], -aim[1])), math.degrees(math.asin(aim[2]))))
            bend, tw = [], []
            for s, d in (('L', anim.FORE_DIR), ('R', anim.mirror(anim.FORE_DIR))):
                q = S['Hand_' + s][:3, :3] @ S['LowerArm_' + s][:3, :3].T
                d2 = S['LowerArm_' + s][:3, :3] @ d
                bend.append(math.degrees(math.acos(np.clip(d2 @ (q @ d2), -1, 1))))
                tw.append(abs(2 * anim.twist_about(q, d2)))
            W.append(bend)
            T.append(tw)
            e = S['Chest'][:3, :3].T @ (at('LowerArm_R', anim.HEAD['LowerArm_R']) - at('UpperArm_R', anim.HEAD['UpperArm_R']))
            E.append(e)
            Z.append((pl[2], pr[2]))
        D, Y, W, T, E, Z = map(np.array, (D, Y, W, T, E, Z))
        print(f'{c:16s} {D.min():.4f}..{D.max():.4f}  yaw {Y[:, 0].min():6.1f}..{Y[:, 0].max():6.1f} pitch {Y[:, 1].min():6.1f}..{Y[:, 1].max():6.1f}   {W[:, 0].max():4.0f} {W[:, 1].max():4.0f}   {T[:, 0].max():4.0f} {T[:, 1].max():4.0f}   {E[:, 1].min():+.2f} {E[:, 2].max():+.2f}   L {Z[:, 0].min():.2f}..{Z[:, 0].max():.2f} R {Z[:, 1].min():.2f}..{Z[:, 1].max():.2f}')
        if c != 'gun_reload' and (D.min() < .294 or D.max() > .306):
            bad.append((c, 'palms drift'))
        if W.max() > 75:
            bad.append((c, 'broken wrist', round(W.max())))
        if c in ('gun_aim', 'gun_aim_walk', 'gun_crouch', 'gun_crouch_walk') and np.abs(Y).max() > 1:
            bad.append((c, 'barrel not level or not forward'))
    print('GUN PROBLEMS:', bad or 'none')
    bpy.data.objects.remove(arm)
    return bad


def row(name, figures, turns=(90, 20), height=.98, ortho=None, gap=1.5):
    """One picture strip: figures are (character, clip, time, weapon or None, gear)."""
    out = []
    for j, turn in enumerate(turns):
        y = row.y = row.y + 24
        n = len(figures)
        for i, (cid, clip, t, gun, gear) in enumerate(figures):
            a = v.person(cid, (i - (n - 1) / 2) * gap, y, turn)
            v.pose(a, row.acts[clip], t)
            if gun == 'bat':
                L, R = (np.array(on_bone(a, 'Hand_' + s, np.eye(3), anim.PALM[s]))[:3, 3] for s in 'LR')
                up = (L - R) / np.linalg.norm(L - R)
                x = np.cross(up, [0, 0, 1.])
                x = x / np.linalg.norm(x)
                put('PROP_CricketBat', Matrix.Translation(list(L + up * .05)) @ Matrix(np.column_stack([x, np.cross(up, x), up]).tolist()).to_4x4())
            elif gun:
                arm_with(a, gun)
            wear(a, *gear)
            if clip == 'chute':
                put('PERSON_chute', a.matrix_world)
        p = stage.SHOTS / f'_{name}{j}.png'
        stage.shoot(p, (0, y, height), (0, y - 11, height + .55), ortho=ortho or n * gap)
        out.append(p)
    v.joined(out, stage.SHOTS / f'{name}.png')


row.y, row.acts = -210, {}


def items():
    v.fresh(1900, 1150)
    load_props()
    guns = [n for n in ('ARM_pistol', 'ARM_smg', 'ARM_carbine', 'ARM_rifle', 'ARM_shotgun', 'ARM_sniper')]
    small = ['ARM_frag', 'ARM_smoke', 'ARM_stun', 'ITEM_bandage', 'ITEM_first_aid', 'ITEM_med_kit', 'ITEM_drink', 'ITEM_chai', 'ITEM_ammo_light', 'ITEM_ammo_heavy', 'ITEM_ammo_shell', 'ITEM_ammo_long',
             'ITEM_scope2', 'ITEM_scope4', 'ITEM_muzzle', 'ITEM_magazine', 'ITEM_helmet', 'ITEM_vest', 'ITEM_pack', 'WEAR_helmet', 'WEAR_vest', 'WEAR_pack', 'FALLEN_box']
    side = Matrix.Rotation(math.radians(-90), 4, 'Z')
    out = []
    for tag in ('', '_LOD1'):
        made = []
        for i, n in enumerate(guns):
            made.append(put(n + tag, Matrix.Translation(((i % 3 - 1) * 1.15 + .15, 0, .95 - (i // 3) * .42)) @ side))
        p = stage.SHOTS / f'_g{tag}.png'
        stage.shoot(p, (0, 0, .75), (-.9, -6, 1.5), ortho=3.6)
        out.append(p)
        for o in made:
            bpy.data.objects.remove(o)
    v.joined(out, stage.SHOTS / 'battle_weapons.png')
    x = y = 0
    for i, n in enumerate(small):
        w = .30 if i < 16 else .62
        if i in (8, 16):
            x, y = 0, y - (.42 if i == 8 else .8)
        put(n, Matrix.Translation((x - 1.15, y, .28 if n.startswith('WEAR_v') or n.startswith('WEAR_p') else 0)) @ Matrix.Rotation(math.radians(-24), 4, 'Z'))
        x += w if i < 16 else (.36 if i < 19 else .52)
    stage.shoot(stage.SHOTS / 'battle_items.png', (.05, -.55, .08), (.05, -5, 3.4), ortho=3.1)
    y = 60
    for n, dx in (('SUPPLY_crate', 0), ('SUPPLY_chute', 0), ('PERSON_chute', 8), ('SUPPLY_chute_LOD1', 15), ('PERSON_chute_LOD1', 22)):
        put(n, Matrix.Translation((dx, y, 0)) @ Matrix.Rotation(math.radians(-25), 4, 'Z'))
    stage.shoot(stage.SHOTS / 'battle_chutes.png', (11, y, 3.6), (9, y - 25, 1.8), ortho=31)
    out = []
    for i, (z, dz) in enumerate(((0, 9), (30, -14))):
        put('PLANE', Matrix.Translation((0, 160 + 80 * i, z)) @ Matrix.Rotation(math.radians(-38), 4, 'Z'))
        put('PLANE_LOD1', Matrix.Translation((27, 160 + 80 * i, z)) @ Matrix.Rotation(math.radians(-38), 4, 'Z'))
        p = stage.SHOTS / f'_p{i}.png'
        stage.shoot(p, (13, 160 + 80 * i, z + 3), (6, 112 + 80 * i, z + 3 + dz), ortho=52)
        out.append(p)
    v.joined(out, stage.SHOTS / 'battle_plane.png')


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    want = argv[0].split(',') if argv else ['measure', 'hold', 'moves', 'wear', 'items']
    bad = []
    if 'measure' in want:
        stage.reset()
        bad = measure(v.load_clips())
    if {'hold', 'moves', 'wear'} & set(want):
        v.fresh(2200, 620)
        load_props()
        row.acts = v.load_clips()
    if 'hold' in want:
        times = (('gun_idle', 0), ('gun_aim', 0), ('gun_run', .1), ('gun_run', .3), ('gun_crouch', 0), ('gun_reload', .5), ('gun_reload', .9))
        for gun in ('rifle', 'pistol'):
            row(f'battle_{gun}', [('man_a', c, t, f'ARM_{gun}', ()) for c, t in times], (90, 0, -60))
        row('battle_air', [('man_a', 'skydive', 0, None, ()), ('man_a', 'skydive', .6, None, ('WEAR_helmet', 'WEAR_pack')), ('man_a', 'chute', 0, None, ()), ('man_a', 'chute', 1, None, ('WEAR_pack',))], (90, 25), 1.05, 7.6, 1.9)
    if 'moves' in want:
        g = 'ARM_rifle'
        row('battle_gaits', [('man_a', c, t, g, ()) for c, t in (('gun_walk', .1), ('gun_walk', .6), ('gun_sprint', .05), ('gun_sprint', .3), ('gun_aim_walk', .1), ('gun_aim_walk', .6), ('gun_crouch_walk', .1), ('gun_crouch_walk', .7), ('gun_jump', .5))], (90, 20), .98, 12.6, 1.4)
        row('battle_throw', [('player', 'throw', t, None, ()) for t in (0, .24, .38, .45, .52, .62)] + [('player', 'swing', t, 'bat', ()) for t in (0, .15, .25, .32, .41)], (90, 20), .98, 14.3, 1.3)
        row('battle_heal_out', [('man_b', 'heal', t, None, ()) for t in (0, .3, .6)] + [('man_b', 'out', t, None, ()) for t in (.15, .3, .45, .6, .75, 1.0)], (90, 20), .8, 13.5, 1.5)
    if 'wear' in want:
        G = ('WEAR_helmet', 'WEAR_vest', 'WEAR_pack')
        row('battle_wear', [(c, k, 0, 'ARM_carbine', G) for c, k in (('man_a', 'gun_idle'), ('player', 'gun_aim'), ('man_b', 'gun_crouch'), ('woman_a', 'gun_idle'), ('man_ajrak', 'gun_sprint'), ('elder', 'gun_idle'))], (90, 20, 180), 1.0, 8.4, 1.3)
    if 'items' in want:
        items()
    assert not bad, bad
    print('BATTLE SHEET OK')


if __name__ == '__main__':
    main()
