"""Re-imports the exported .glb files, applies the shared clips, measures the motion and renders contact sheets.

Run: Blender -b --python scripts/blender/characters/verify.py [-- sheet,sheet]
Sheets: lineup, faces, motion (all clips), lod
"""
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy                                 # noqa: E402
import numpy as np                         # noqa: E402
import stage                               # noqa: E402
from body import MATERIALS                 # noqa: E402
from cast import CAST, spec                # noqa: E402
from clips import CLIPS, FEET, SPEED       # noqa: E402

FPS = 60
IMG = {'M_Ajrak': (stage.TEX / 'T_Char_Ajrak.png', False, 1.0)}
if not IMG['M_Ajrak'][0].exists():
    IMG = {'M_Ajrak': (stage.TEX / 'T_Ajrak_albedo.png', False, .5)}


#: plain colours for the pictures of the realistic people, whose real ones are painted textures
PLAIN = {'Skin': ('#b58a68', .6, 0), 'Hair': ('#1b1411', .5, 0), 'Eye': ('#e8e4dc', .2, 0), 'Suit': ('#c9c2b2', .88, 0)}


def look(key):
    return MATERIALS.get(key) or next((v for k, v in PLAIN.items() if k in key), ('#9a9186', .8, 0))


def load(name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(stage.ROOT / f'game/assets/models/{name}.glb'), bone_heuristic='BLENDER')
    return [o for o in bpy.data.objects if o not in before]


def load_clips():
    bpy.context.scene.render.fps = FPS
    before = set(bpy.data.actions)
    objs = load('CHAR_anims')
    acts = {a.name.split('.')[0]: a for a in bpy.data.actions if a not in before}
    lens = {k: (a.frame_range[1] - a.frame_range[0]) / FPS for k, a in acts.items()}
    assert set(acts) == set(CLIPS), sorted(acts)
    for k, (T, _) in CLIPS.items():
        assert abs(lens[k] - T) < 2e-3, (k, lens[k], T)
    for o in objs:
        bpy.data.objects.remove(o)
    return acts


def person(cid, x=0, y=0, turn=0, lod=False):
    """Import a character with its own tint; returns the armature."""
    objs = load('CHAR_' + cid)
    arm = next(o for o in objs if o.type == 'ARMATURE')
    for o in objs:
        if o.type != 'MESH' or o.name.startswith('Icosphere'):
            if o is not arm:
                o.hide_render = True
            continue
        show = o.name.startswith('Body_LOD') == lod
        o.hide_render = not show
        for i, m in enumerate(o.data.materials):
            key = m.name.split('.')[0]
            nm = 'M_Cloth_' + cid if key == 'M_Cloth' else key
            sp = (spec(cid)['tint'], .88, 0) if key == 'M_Cloth' else look(key)
            new = bpy.data.materials.get('PV_' + nm)
            if new is None:
                new = bpy.data.materials.new('PV_' + nm)
                new.use_nodes = True
                im = IMG.get(key)
                stage.preview_material(new, sp, im[0] if im else None, False, im[2] if im else 1.0)
                b = next(n for n in new.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
                b.inputs['Roughness'].default_value = sp[1]
                for n in new.node_tree.nodes:
                    if n.type == 'VERTEX_COLOR':
                        n.layer_name = o.data.color_attributes[0].name
            o.data.materials[i] = new
    arm.location = (x, y, 0)
    arm.rotation_mode = 'XYZ'
    arm.rotation_euler = (0, 0, math.radians(turn))
    return arm


def pose(arm, act, t):
    """Freeze arm at time t of a clip by sampling the curves (each figure can show another time)."""
    for b in arm.pose.bones:
        b.rotation_mode = 'QUATERNION'
        b.matrix_basis.identity()
    bag = act.layers[0].strips[0].channelbags[0]
    f0 = act.frame_range[0]
    for fc in bag.fcurves:
        b = arm.pose.bones[fc.data_path.split('"')[1]]
        getattr(b, fc.data_path.rsplit('.', 1)[1])[fc.array_index] = fc.evaluate(f0 + t * FPS)


def verts(arm, only=None):
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ob = next(c for c in arm.children if c.type == 'MESH' and not c.name.startswith('Body_LOD'))
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    V = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', V)
    M = np.array(ev.matrix_world)
    V = V.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    ev.to_mesh_clear()
    return ob, V


def measure(acts):
    """Ground penetration, loop closure and foot slip against the stated speeds."""
    arm = person('player')
    k = arm.scale[0]
    ob, _ = verts(arm)
    gi = {g.name: g.index for g in ob.vertex_groups}
    foot = {s: [v.index for v in ob.data.vertices if any(g.group == gi['Foot_' + s] and g.weight > .9 for g in v.groups)] for s in 'LR'}
    bad = []
    print('clip          len   minZ    maxZ   loop(mm)  slip(m/s) max')
    for c, (T, _) in CLIPS.items():
        n = round(T * FPS)
        S = []
        for f in range(n + 1):
            pose(arm, acts[c], f / FPS)
            S.append(verts(arm)[1] / k)
        S = np.array(S)
        loop = np.abs(S[0] - S[-1]).max() * 1000
        slip = ''
        if c in SPEED:
            errs = []
            for s, ph0 in (('L', 0.0), ('R', .5)):
                for f in range(n):
                    ph = (f / n - ph0) % 1.0
                    if .01 < ph < FEET[c] - .03:
                        Z = S[f][foot[s]][:, 2]
                        i = np.array(foot[s])[np.argsort(Z)[:4]]
                        errs.append(abs((S[f + 1][i, 1] - S[f][i, 1]).mean() * FPS - SPEED[c]))
            slip = f'{np.mean(errs):.3f} {np.max(errs):.3f}'
        print(f'{c:12s} {T:4.2f} {S[:, :, 2].min():7.3f} {S[:, :, 2].max():7.3f} {loop:8.1f}   {slip}')
        if c not in ('sit', 'sit_talk', 'drive', 'ride', 'jump', 'fall'):
            bad += [(c, 'below ground')] if S[:, :, 2].min() < -.025 else []
        if c not in ('jump', 'knockdown', 'get_up', 'bowl', 'gun_jump', 'out'):
            bad += [(c, 'loop does not close')] if loop > 1.0 else []
    bpy.data.objects.remove(arm)
    print('MOTION PROBLEMS:', bad or 'none')
    return bad


def joined(paths, out, cols=1):
    ims = [bpy.data.images.load(str(p)) for p in paths]
    w, h = ims[0].size
    rows = math.ceil(len(ims) / cols)
    buf = np.zeros((h * rows, w * cols, 4), np.float32)
    for i, im in enumerate(ims):
        a = np.empty(w * h * 4, np.float32)
        im.pixels.foreach_get(a)
        r, c = i // cols, i % cols
        buf[(rows - 1 - r) * h:(rows - r) * h, c * w:(c + 1) * w] = a.reshape(h, w, 4)
    o = bpy.data.images.new('o', w * cols, h * rows)
    o.pixels.foreach_set(buf.ravel())
    o.filepath_raw = str(out)
    o.file_format = 'PNG'
    o.save()
    for p in paths:
        Path(p).unlink()


def fresh(w, h):
    stage.reset()
    stage.stage(w, h)
    stage.SHOTS.mkdir(parents=True, exist_ok=True)


def sheet_lineup(lod=False):
    fresh(2200, 620)
    acts = load_clips()
    ids = list(CAST)
    for j, turn in enumerate((0, 180)):
        for i, c in enumerate(ids):
            a = person(c, (i - 6) * .74, j * 60, turn, lod)
            pose(a, acts['idle'], .3 * i % 3)
    out = []
    for j in (0, 1):
        p = stage.SHOTS / f'_l{j}.png'
        stage.shoot(p, (0, j * 60, .90), (0, j * 60 - 14, 1.7), ortho=9.7)
        out.append(p)
    joined(out, stage.SHOTS / ('characters_lod1.png' if lod else 'characters_lineup.png'))


def sheet_faces():
    fresh(560, 620)
    ids = list(CAST)
    acts = load_clips()
    out = []
    for i, c in enumerate(ids):
        a = person(c, i * 6, 0, 0)
        pose(a, acts['idle'], 0)
        h = spec(c)['height']
        p = stage.SHOTS / f'_f{i}.png'
        stage.shoot(p, (i * 6, 0, h - .20), (i * 6 + .55, -1.9, h - .10), lens=105)
        out.append(p)
    joined(out, stage.SHOTS / 'characters_faces.png', 5)


def sheet_motion():
    fresh(2100, 420)
    acts = load_clips()
    n = 9
    out = []
    names = list(CLIPS)
    who = {'talk': 'man_cap', 'sit': 'man_ajrak', 'ride': 'man_b', 'drive': 'player', 'walk': 'man_a', 'run': 'player', 'crouch_idle': 'farmer', 'idle': 'woman_b', 'wave': 'woman_a', 'sprint': 'police', 'listen': 'man_young', 'explain': 'labourer', 'sit_talk': 'elder', 'carry': 'vendor', 'carry_walk': 'vendor', 'bowl': 'man_young', 'bat_wait': 'student_m', 'bat_hit': 'student_m'}
    for r, c in enumerate(names):
        T = CLIPS[c][0]
        seated = c in ('sit', 'sit_talk', 'drive', 'ride')
        for v, turn in enumerate((90, 20)):
            y = r * 40 + v * 20
            for i in range(n):
                a = person(who.get(c, 'player'), (i - (n - 1) / 2) * 1.35, y, turn)
                a.location.z = .47 if seated else 0
                pose(a, acts[c], T * i / (n - (0 if c in SPEED else 1)))
            p = stage.SHOTS / f'_m{r}_{v}.png'
            stage.shoot(p, (0, y, .98), (0, y - 9.5, 1.55), ortho=12.4)
            out.append(p)
    for k in range(0, len(names), 5):
        joined(out[k * 2:k * 2 + 10], stage.SHOTS / f'characters_motion_{k // 5 + 1}.png')
    print('rows, two each (side, front):', names)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    want = argv[0].split(',') if argv else ['measure', 'lineup', 'faces', 'motion', 'lod']
    if 'measure' in want:
        stage.reset()
        bad = measure(load_clips())
    if 'lineup' in want:
        sheet_lineup()
    if 'lod' in want:
        sheet_lineup(True)
    if 'faces' in want:
        sheet_faces()
    if 'motion' in want:
        sheet_motion()
    assert not ('measure' in want and bad), bad
    print('VERIFY OK')


if __name__ == '__main__':
    main()
