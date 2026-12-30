"""Builds a realistic person: CHAR_<id>.glb plus the raw maps that paint.py turns into textures.

Run: Blender -b --python-exit-code 1 --python scripts/blender/people/build.py -- player   (or man, woman, shirt)   then: .venv/bin/python scripts/blender/people/paint.py player
Needs MPFB in Blender and the CC0 pack `makehuman_system_assets` unpacked in build/makehuman (docs/ASSET_PIPELINE.md).
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'characters'), str(HERE.parent)]
import bmesh                                 # noqa: E402
import bpy                                   # noqa: E402
import numpy as np                           # noqa: E402
from mathutils import Vector                 # noqa: E402
import atlas                                 # noqa: E402
import drape                                 # noqa: E402
import crowd                                 # noqa: E402
from bake import bake_skin, bake_suit         # noqa: E402
from human import Human         # noqa: E402
from meshkit import A, ss                    # noqa: E402
from person import CURL, FAMILIES, PEOPLE     # noqa: E402
from rig import ORDER, REF_H, make_armature  # noqa: E402
from sandal import sandals                   # noqa: E402
from weights import leg_weights, set_weights, skin_weights, trouser_weights  # noqa: E402

ROOT = HERE.parents[2]
PACK, OUT, MODELS = ROOT / 'build/makehuman', ROOT / 'build/people', ROOT / 'game/assets/models'
#: triangles of the full model: always the nearest person on screen
LIMIT = {'head': 3400, 'hand': 760, 'foot': 420, 'shirt': 5200, 'legs': 1900, 'vest': 2100, 'collar': 600, 'shoes': 1100, 'hair': 2400}
MAX_FULL, PHONE, FAR = 18000, 9000, 1500            # near, near on weak phones (Body_LOD0), far (Body_LOD1)


def tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def decimate(ob, target):
    if tris(ob) > target:
        drape.apply(ob, 'DECIMATE', ratio=target / tris(ob), use_collapse_triangulate=True, use_symmetry=False)
    ob.data.validate()


def material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


def piece(name, V, F, UV, mat, W):
    ob = drape.obj(name, V, F)
    layer = ob.data.uv_layers.new(name='UVMap')
    layer.data.foreach_set('uv', np.concatenate([np.asarray(u, float) for u in UV]).ravel())
    ob.data.materials.append(material(mat))
    set_weights(ob, W)
    return ob


def source_faces(ob):
    uv = np.empty(len(ob.data.loops) * 2)
    ob.data.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    return [(tuple(p.vertices), uv[list(p.loop_indices)]) for p in ob.data.polygons]


def compact(faces):
    used = sorted({i for f in faces for i in f})
    at = {v: k for k, v in enumerate(used)}
    return used, [tuple(at[i] for i in f) for f in faces]


def skin_pieces(h, limit=LIMIT):
    """The parts of the skin that show: head, neck, hands and feet."""
    groups = {'head': [], 'hand': [], 'foot': []}
    for f, uv in source_faces(h.ob):
        if not all(h.body[i] for i in f):
            continue
        c, where = h.V[list(f)].mean(0), atlas.piece_of(uv.mean(0))
        if where is None:
            continue
        near = 'head' if where in ('head', 'neck') else 'foot' if where[:4] in ('foot', 'ankl') else 'hand'
        if near == 'head' and (c[2] < 1.405 or abs(c[0]) > .14 or drape.over_seam(c) < (-.03 if c[1] < -.02 and abs(c[0]) < .035 else .002)) or near == 'hand' and drape.along_arm(c) < .222 or near == 'foot' and c[2] > .16:
            continue
        groups[near].append((f, atlas.place(where, uv)))
    out = []
    for name, l in groups.items():
        used, F = compact([f for f, _ in l])
        ob = piece('skin_' + name, h.V[used], F, [u for _, u in l], 'M_PersonSkin', h.W[used])
        decimate(ob, limit[name] * (1 if name == 'head' else 2))
        out.append(ob)
    return out


def head_parts(h, pid, limit=LIMIT):
    """Eyes, lashes and hair: they follow the head."""
    out, W = [], np.zeros(len(ORDER))
    W[ORDER.index('Head')] = 1
    for key, mat in (('eyes', 'M_PersonEye'), ('lash', 'M_PersonHair'), ('hair', 'M_PersonHair')):
        if key not in h.parts:
            continue
        src, P = source_faces(h.parts[key]), h.part(key)
        U = np.concatenate([u for _, u in src])
        if key == 'hair':
            lo, hi = U.min(0), U.max(0)
            np.save(OUT / f'{pid}_hair.npy', np.array([*lo, *hi]))
            a, b, c, d = atlas.HAIR
            move = lambda u: A([a, b]) + (u - lo) / (hi - lo) * A([c - a, d - b])           # noqa: E731
        else:
            move = lambda u, k=key: atlas.place(k, u)                                      # noqa: E731
        ob = piece('part_' + key, P, [f for f, _ in src], [move(u) for _, u in src], mat, np.tile(W, (len(P), 1)))
        decimate(ob, limit.get(key, 10 ** 6))
        out.append(ob)
    return out


def light(high, target, name):
    ob = high.copy()
    ob.data = high.data.copy()
    ob.name = name
    bpy.context.scene.collection.objects.link(ob)
    ob.vertex_groups.clear()
    decimate(ob, target)
    return ob


CUT = .912                               # the hem of the waistcoat is at .885


def hide_covered(ob, *over):
    """Drop the part of the shirt that the waistcoat covers completely: at the hip along a clean line, elsewhere with one row to spare."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, CUT), plane_no=(0, 0, 1))
    bm.to_mesh(ob.data)
    bm.free()
    bvh = drape.tree(*over)
    P, gone = drape.verts(ob), set()
    for i, p in enumerate(P):
        o = drape.bones(p, 'trunk')
        d = A(p) - o
        q, _, _, _ = bvh.ray_cast(Vector(p), Vector(d / max(np.linalg.norm(d), 1e-6)), .035)
        close = bvh.find_nearest(Vector(p), .022 if p[2] < 1.0 else .013)[0] is not None
        if (q is not None or close) and abs(p[0]) < .24 and CUT + 1e-4 < p[2] < 1.40:
            gone.add(i)
    rim = {i for f in drape.faces(ob) if not all(k in gone for k in f) for i in f if P[i][2] > 1.06}
    delete(ob, gone - rim)


def hidden_front(ob, z):
    """Above z the kameez covers the fronts of the legs and what lies between them."""
    def covered(f):
        c, n = f.calc_center_median(), f.normal
        return c.z > z and (n.y < -.30 or c.y < .03 and abs(c.x) < .09 and n.x * c.x < 0 and abs(n.x) > .35)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if covered(f)], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()


def slim_under(ob, hem):
    """Trousers get slimmer where the kameez covers them: in the simpler models single corners came through it."""
    P = drape.verts(ob)
    for i, p in enumerate(P):
        k = .30 * float(ss(p[2], hem - .01, hem + .05))
        if k:
            P[i] = p + (A(drape.bones(p, 'legs')) - p) * A([k, k, 0])
    drape.set_verts(ob, P)


def lining(ob):
    """Drop the inside of the waistcoat, except next to its edge."""
    P, out = drape.verts(ob), set()
    N = A([v.normal for v in ob.data.vertices])
    inner = A([N[i] @ (p - drape.bones(p, 'trunk')) < 0 for i, p in enumerate(P)])
    near = {i for f in drape.faces(ob) if not all(inner[k] for k in f) for i in f}
    out = {i for i in range(len(P)) if inner[i]} - near
    delete(ob, out)


def delete(ob, which):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in which], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()


def unwrap(ob, centre):
    """Cut every garment into a front and a back, like a tailor, and lay both flat."""
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    ob.data.uv_layers.new(name='UVMap')
    P = drape.verts(ob)
    side = [bool(np.mean([P[i][1] - centre(P[i])[1] for i in p.vertices]) > 0) for p in ob.data.polygons]
    left = [bool(np.mean([P[i][0] for i in p.vertices]) > 0) for p in ob.data.polygons]
    by = {}
    for k, p in enumerate(ob.data.polygons):
        for e in p.edge_keys:
            by.setdefault(e, []).append(k)
    split = ob.name.startswith('legs')
    for e in ob.data.edges:
        f = by.get(tuple(sorted(e.vertices)), [])
        e.use_seam = len(f) == 2 and (side[f[0]] != side[f[1]] or split and left[f[0]] != left[f[1]])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0)
    bpy.ops.object.mode_set(mode='OBJECT')


def pack(obs):
    """All garments share one picture, at one scale."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=.006)
    bpy.ops.object.mode_set(mode='OBJECT')


def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    obs[0].name = obs[0].data.name = name
    return obs[0]


def garments(sp, h, body):
    legs = drape.trousers(sp, body) if sp['cut'] == 'shirt' else drape.shalwar(sp, body)
    shirt = drape.kameez(sp, body, legs)
    high = {'legs': legs, 'shirt': shirt, 'collar': drape.collar(body, shirt)}
    if sp.get('vest'):
        high['vest'] = drape.waistcoat(sp, body, shirt)
    if sp['cut'] != 'shirt':
        high['shoes'] = sandals(h)
    for k, o in high.items():
        o.name = 'high_' + k
    return high


def clothes(sp, high, weight):
    low = {}
    for k, o in high.items():
        low[k] = light(o, LIMIT.get(k, 10 ** 6) * (2 if k == 'vest' else 1), k + '_low')
        if k == 'vest':
            lining(low[k])
            decimate(low[k], 1500)
        if k == 'shirt' and 'vest' in high:
            hide_covered(low[k], high['vest'])
        if k == 'shirt' and sp['cut'] == 'woman':
            crowd.cut_line(low[k], crowd.BORDER)
        if k == 'legs' and sp['cut'] != 'shirt':                      # a striding thigh would come through the front of the kameez
            hidden_front(low[k], sp.get('hem', .50) + .12)
            slim_under(low[k], sp.get('hem', .50))
        unwrap(low[k], lambda p, k=k: drape.bones(p, 'legs' if k == 'legs' else 'arms' if k == 'shirt' else 'trunk') if k != 'shoes' else A([0, 0, 0]))
    pack(list(low.values()))
    layer = 'M_Suit' if sp['suit'] == 'SuitMan' else f"M_{sp['suit']}"
    for k, o in low.items():
        P = drape.verts(o)
        foot = A([[ORDER.index('Foot_L') == i and p[0] > 0 or ORDER.index('Foot_R') == i and p[0] <= 0 for i in range(len(ORDER))] for p in P], float)
        set_weights(o, foot if k == 'shoes' else trouser_weights(o) if k == 'legs' and sp['cut'] == 'shirt' else leg_weights(o) if k == 'legs' else A([weight(p) for p in P]))
        o.data.materials.clear()
        o.data.materials.append(material(layer if k in ('shirt', 'legs', 'collar') else layer + 'Plain'))
        if k == 'vest':
            crowd.colour(o, crowd.lin(sp['paint']['vest']) / crowd.VEST)
    return low


def finish(ob, arm, sp):
    """Vertex colours (white where all colour is in the picture), rig and smooth shading."""
    crowd.colour(ob)
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons))
    ob.parent = arm
    md = ob.modifiers.new('Armature', 'ARMATURE')
    md.object = arm


def simpler(ob, target, name, protect=None):
    lod = ob.copy()
    lod.data = ob.data.copy()
    lod.name = lod.data.name = name
    bpy.context.scene.collection.objects.link(lod)
    if protect:
        crowd.drop_tips(lod)
        exporter().decimate(lod, target, protect)
    else:
        decimate(lod, target)
    return lod


def exporter():
    """characters/build.py, which has the same file name as this one."""
    from importlib.util import module_from_spec, spec_from_file_location
    spec = spec_from_file_location('characters_build', HERE.parent / 'characters/build.py')
    mod = module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def bodies(ob, height, targets, protect=None):
    """The near model and its simpler ones, on the skeleton."""
    arm = make_armature(1.0)
    out = [ob, *(simpler(ob, n, name, protect) for name, n in targets.items())]
    for o in out:
        finish(o, arm, None)
    k = height / REF_H
    arm.scale, arm['height'] = (k, k, k), height
    return arm, out


def write(pid, arm, obs):
    path = MODELS / f'CHAR_{pid}.glb'
    exporter().export(path, (arm, *obs), False)
    print('PERSON OK', pid, *(tris(o) for o in obs), f'{path.stat().st_size / 1024:.0f} KB')
    for o in (*obs, arm):
        bpy.data.objects.remove(o)


def player(sp, h, body, low, skin, head):
    around = [body, *low.values(), *(o for o in head if o.name == 'part_hair')]
    body.hide_render = True
    brow = drape.obj('brow', h.part('brow'), [f for f, _ in source_faces(h.parts['brow'])])
    bake_skin(OUT, 'player', skin, around[1:], brow, [u for _, u in source_faces(h.parts['brow'])])
    for o in (*skin, *head, *low.values()):
        crowd.colour(o)
    ob = join([*skin, *head, *(crowd.copy(o) for o in low.values())], 'Body')
    arm, obs = bodies(ob, sp['height'], {'Body_LOD0': PHONE, 'Body_LOD1': FAR})
    assert tris(ob) <= MAX_FULL, tris(ob)
    write('player', arm, obs)


def main(family):
    f = FAMILIES[family]
    sp = PEOPLE['player'] if family == 'player' else f
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    parts = {k: PACK / v for k, v in PEOPLE['player']['parts'].items()}
    h = Human(sp['macro'] if family == 'player' else sp['base'], sp.get('targets', {}), parts, CURL)
    body = drape.obj('high_body', h.V, [f for f, _ in source_faces(h.ob) if all(h.body[i] for i in f)])
    high = garments(sp, h, body)
    low = clothes(sp, high, skin_weights(h))
    bake_suit(OUT, family, high, low, body)
    if family == 'player':
        np.save(OUT / 'canon.npy', h.V)
        player(sp, h, body, low, skin_pieces(h), head_parts(h, 'player'))
    for pid in f['members']:
        if pid != 'player':
            crowd.person(pid, sp, low, sys.modules[__name__])


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1])
