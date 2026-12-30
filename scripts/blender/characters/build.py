"""Build every CHAR_<id>.glb, the shared CHAR_anims.glb and their .blend sources.

Run: Blender -b --python scripts/blender/characters/build.py [-- id,id]      `-- anims` builds the clips alone
"""
import json
import struct
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
import bpy                                   # noqa: E402
import numpy as np                           # noqa: E402
from mathutils import Matrix                 # noqa: E402
import anim                                  # noqa: E402
from body import MATERIALS, build_body       # noqa: E402
from cast import CAST, spec                  # noqa: E402
from clean_save import save_blend            # noqa: E402
from clips import BATTLE, CLIPS, LOOPS                      # noqa: E402
from recorded import SECONDS                                # noqa: E402
from rig import BONES, ORDER, REF_H, make_armature   # noqa: E402

ROOT = HERE.parents[2]
MODELS = ROOT / 'game/assets/models'
BLENDS = ROOT / 'assets/blender'
MAX0, MAX1 = 4200, 700
CROWD = {'man_a', 'woman_b'}         # their third model stands in for every man or woman far away
MAX2 = 260
MAX_PLAYER = 5200                    # always the nearest person on screen
REALISTIC = set(CAST)                # built by scripts/blender/people (D70); only made here when asked for by name
FAST = {*SECONDS, 'carry_walk', 'bowl', 'bat_wait', 'bat_hit', 'listen', 'crouch_walk', 'jump', 'knockdown', 'get_up', 'wave', *(BATTLE.keys() - {'gun_idle', 'gun_aim', 'gun_crouch', 'chute'})}
CLOSED = set(LOOPS) - {'wave'}         # last key = first key


def budget(cid):
    return MAX_PLAYER if cid == 'player' else MAX0


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def decimate(ob, target, protect=None):
    """Collapse to at most `target` triangles; protect: bone groups that keep more detail, as do points with a value in the attribute `keep`."""
    bpy.context.view_layer.objects.active = ob
    tris = tri_count(ob)
    goal = target
    while tri_count(ob) > target:
        goal -= 12
        md = ob.modifiers.new('dec', 'DECIMATE')
        md.ratio = goal / tri_count(ob)
        md.use_collapse_triangulate = True
        if protect:
            g = ob.vertex_groups.get('_keep') or ob.vertex_groups.new(name='_keep')
            own = ob.data.attributes.get('keep')
            for v in ob.data.vertices:
                k = max([e.weight * .85 if own else e.weight for e in v.groups if ob.vertex_groups[e.group].name in protect], default=0)
                k = max(k, own.data[v.index].value) if own else k
                g.add([v.index], 1 - .9 * k, 'REPLACE')
            md.vertex_group = '_keep'
        bpy.ops.object.modifier_apply(modifier=md.name)
        if protect:
            ob.vertex_groups.remove(ob.vertex_groups['_keep'])
    for v in ob.data.vertices:                           # collapse mixes groups: back to the strongest three
        gs = sorted(((g.weight, g.group) for g in v.groups), reverse=True)
        keep = [g for i, g in enumerate(gs) if i < 2 or (i == 2 and g[0] >= .15)]
        tot = sum(w for w, _ in keep)
        for _, i in gs[len(keep):]:
            ob.vertex_groups[i].remove([v.index])
        for w, i in keep:
            ob.vertex_groups[i].add([v.index], w / tot, 'REPLACE')
    ob.data.validate()
    return tris


def bind(ob, arm):
    ob.parent = arm
    md = ob.modifiers.new('Armature', 'ARMATURE')
    md.object = arm


def character(cid):
    sp = spec(cid)
    m = build_body(sp)
    arm = make_armature(1.0)
    ob = m.build('Body', MATERIALS, weld=True)
    lod = m.build('Body_LOD1', MATERIALS, weld=True)
    raw = decimate(ob, budget(cid), {'Head', 'Hand_L', 'Hand_R', 'LowerArm_L', 'LowerArm_R', 'Hips', 'Spine'})
    print(cid, 'raw', raw) if raw > budget(cid) else None
    decimate(lod, MAX1)
    far = m.build('Body_LOD2', MATERIALS, weld=True) if cid in CROWD else None
    if far:
        decimate(far, MAX2)
    for o in filter(None, (ob, lod, far)):
        bind(o, arm)
        o['tint'] = sp['tint']
    k = sp['height'] / REF_H
    arm.scale = (k, k, k)
    arm['height'] = sp['height']
    return arm, ob, lod, far


def make_actions(arm):
    """Key all clips straight into action channel bags."""
    rest = {b: np.array(arm.data.bones[b].matrix_local.to_3x3()) for b in ORDER}
    head0 = np.array(arm.data.bones['Hips'].head_local)
    ad = arm.animation_data_create()
    for b in arm.pose.bones:
        b.rotation_mode = 'QUATERNION'
    for name, (T, fn) in CLIPS.items():
        n = round(T * anim.FPS)
        step = anim.KEY_STEP if name in FAST else 6
        frames = sorted(set(range(0, n, step)) | {n})
        quats, locs = {b: [] for b in ORDER}, []
        for f in frames:
            t = 0.0 if f == n and name in CLOSED else f / anim.FPS
            D, hp, _ = anim.solve(fn(t))
            for b in ORDER:
                p = BONES[b][2]
                Dp = D[p] if p else np.eye(3)
                q = Matrix((rest[b].T @ Dp.T @ D[b] @ rest[b]).tolist()).to_quaternion()
                if quats[b] and q.dot(quats[b][-1]) < 0:
                    q.negate()
                quats[b].append(q)
            locs.append(rest['Hips'].T @ (hp - head0))
        act = bpy.data.actions.new(name)
        slot = act.slots.new(id_type='OBJECT', name='Armature')
        strip = act.layers.new('Layer').strips.new(type='KEYFRAME')
        bag = strip.channelbag(slot, ensure=True)
        for b in ORDER:
            chans = [('rotation_quaternion', 4, [tuple(q) for q in quats[b]])] + ([('location', 3, [tuple(v) for v in locs])] if b == 'Hips' else [])
            for prop, dim, vals in chans:
                for i in range(dim):
                    fc = bag.fcurves.new(f'pose.bones["{b}"].{prop}', index=i)
                    fc.keyframe_points.add(len(frames))
                    fc.keyframe_points.foreach_set('co', [x for f, v in zip(frames, vals) for x in (f, v[i])])
                    fc.keyframe_points.foreach_set('interpolation', [1] * len(frames))
                    fc.update()
        act.use_fake_user = True
        tr = ad.nla_tracks.new()
        tr.name = name
        st = tr.strips.new(name, 0, act)
        st.action_slot = slot
        tr.mute = True
    ad.action = None


def export(path, objs, animations):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.scene.render.fps = anim.FPS
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_apply=False, export_yup=True, export_skins=True, export_influence_nb=4, export_all_influences=False,
                              export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_extras=True, export_cameras=False, export_lights=False,
                              export_animations=animations, export_animation_mode='ACTIONS', export_force_sampling=False, export_optimize_animation_size=False, export_def_bones=False, export_rest_position_armature=True)


def glb_json(path):
    b = Path(path).read_bytes()
    n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n])


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ids = [i for i in argv[0].split(',') if i != 'anims'] if argv else [i for i in CAST if i not in REALISTIC]
    MODELS.mkdir(parents=True, exist_ok=True)
    print('id            LOD0  LOD1  verts(glb)  KB')
    for cid in ids:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        arm, ob, lod, far = character(cid)
        t0, t1 = tri_count(ob), tri_count(lod)
        assert t0 <= budget(cid) and t1 <= MAX1 and (not far or tri_count(far) <= MAX2), (cid, t0, t1)
        path = MODELS / f'CHAR_{cid}.glb'
        export(path, (arm, ob, lod, far) if far else (arm, ob, lod), False)
        save_blend(BLENDS / f'CHAR_{cid}.blend')
        g = glb_json(path)
        assert {m['name'] for m in g['materials']} <= set(MATERIALS), g['materials']
        assert {'Armature', 'Body', 'Body_LOD1', *(['Body_LOD2'] if far else []), *ORDER} == {n['name'] for n in g['nodes']}, [n['name'] for n in g['nodes']]
        assert not g.get('animations')
        nv = sum(g['accessors'][p['attributes']['POSITION']]['count'] for p in g['meshes'][0]['primitives'])
        print(f'{cid:12s} {t0:5d} {t1:5d} {nv:8d} {path.stat().st_size / 1024:9.0f}')
    if not argv or 'anims' in ','.join(argv).split(','):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        arm = make_armature(1.0)
        make_actions(arm)
        path = MODELS / 'CHAR_anims.glb'
        export(path, (arm,), True)
        save_blend(BLENDS / 'CHAR_anims.blend')
        g = glb_json(path)
        got = {a['name']: max(g['accessors'][s['input']]['max'][0] for s in a['samplers']) for a in g['animations']}
        assert list(sorted(got)) == sorted(CLIPS), got
        for c, (T, _) in CLIPS.items():
            assert abs(got[c] - T) < 1e-3, (c, got[c], T)
        assert {'Armature', *ORDER} <= {n['name'] for n in g['nodes']}
        print('CHAR_anims', got, f'{path.stat().st_size / 1024:.0f} KB')
    print('CHARACTERS OK')


if __name__ == '__main__':
    main()
