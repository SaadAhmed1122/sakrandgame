"""The people of the town: a face of their own, the clothes of their family in their own colours, and what they wear on head and shoulders."""
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / 'characters'), str(HERE.parent)]
import bmesh                                 # noqa: E402
import bpy                                   # noqa: E402
import numpy as np                           # noqa: E402
from mathutils import Vector                 # noqa: E402
from mathutils.kdtree import KDTree          # noqa: E402
import atlas                                 # noqa: E402
import beard                                 # noqa: E402
import body as old                           # noqa: E402
import clothes as cl                         # noqa: E402
import drape                                 # noqa: E402
import limbs                                 # noqa: E402
import wear                                  # noqa: E402
from cast import spec                        # noqa: E402
from human import Human                      # noqa: E402
from meshkit import A, lin, ss         # noqa: E402
from person import BROW, CROWD, CURL         # noqa: E402
from rig import w_trunk                      # noqa: E402

BORDER = .535                                # women: a coloured band below this height
FULL, NEAR, FAR, CROWD_FAR = 11000, 4600, 800, 260
STANDS_FOR_ALL = {'man_a', 'woman_b'}        # their third model is every man or woman far away
LIMIT = {'head': 2300, 'hand': 330, 'foot': 230, 'hair': 1000, 'eyes': 120}
CLOTH = {'shirt': 2300, 'legs': 1000, 'vest': 1000, 'collar': 460, 'shoes': 520}                   # the collar whole: its two layers are 4 mm apart
PROTECT = {'Head', 'Hand_L', 'Hand_R'}
BASE = .80                                   # how bright undyed cloth is in the picture
VEST = .70                                   # and the waistcoat, which everybody dyes


def copy(o):
    c = o.copy()
    c.data = o.data.copy()
    bpy.context.scene.collection.objects.link(c)
    return c


def colour(ob, rgb=None, where=None):
    """Vertex colours; `where(polygon)` limits it. Without rgb only makes sure that there are some."""
    me = ob.data
    col = me.color_attributes.get('Col')
    if col is None:
        col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        col.data.foreach_set('color', np.ones(len(me.loops) * 4))
    me.color_attributes.active_color = col
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    if rgb is not None:
        for p in me.polygons:
            if where is None or where(p):
                for i in p.loop_indices:
                    col.data[i].color = (*rgb, 1)


def cut_line(ob, z, apart=False):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, z), plane_no=(0, 0, 1))
    if apart:                                                         # two pieces: the line stays when triangles go
        bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if all(abs(v.co.z - z) < 1e-5 for v in e.verts)])
    bm.to_mesh(ob.data)
    bm.free()


def dye(o, plain, hexa, where=None):
    """A colour of its own that the game does not tint."""
    me = o.data
    if where is None:
        me.materials.clear()
        me.materials.append(plain)
    else:
        me.materials.append(plain)
        for p in me.polygons:
            if where(p):
                p.material_index = len(me.materials) - 1
    colour(o, np.minimum(lin(hexa) / BASE, 1), where)


def garments(sp, low, b):
    """Copies of the family's clothes in the colours of this person."""
    out = {k: copy(o) for k, o in low.items() if not (k == 'shoes' and sp.get('shoes'))}
    layer = low['shirt'].data.materials[0].name
    plain = b.material(layer + 'Plain')
    fixed = sp.get('cloth_mat') == 'M_ClothTrim'
    for k, o in out.items():
        b.decimate(o, CLOTH[k])
        if k == 'shirt' and sp.get('hem_col'):
            cut_line(o, BORDER, True)
        colour(o)
        if k in ('shirt', 'collar') and fixed:
            dye(o, plain, sp['cloth_col'])
        elif k == 'legs' and sp.get('leg_mat') == 'M_ClothTrim':
            dye(o, plain, sp['leg_col'])
        elif k == 'vest':
            colour(o, lin(sp['vest']) / VEST)
        if k == 'shirt' and sp.get('hem_col'):
            dye(o, plain, sp['hem_col'], lambda p: p.center.z < BORDER)
        belly(o, sp.get('belly', 0))
    return out


def keep(ob, much, edges=0):
    """How much of its detail a part keeps in the simpler models; `edges`: the same for its open edges."""
    a = ob.data.attributes.get('keep') or ob.data.attributes.new('keep', 'FLOAT', 'POINT')
    v = np.full(len(ob.data.vertices), float(much))
    count = {}
    for p in ob.data.polygons:
        for e in p.edge_keys:
            count[e] = count.get(e, 0) + 1
    for e, n in count.items():
        if n == 1:
            v[list(e)] = max(much, edges)
    a.data.foreach_set('value', v)


def keep_features(face, eyes, canon):
    """Lids and lips stay whole in the simpler model: they move (scripts/face_codes.mjs)."""
    P, E = drape.verts(face), drape.verts(eyes)
    mid = [E[E[:, 0] * s > 0].mean(0) for s in (1, -1)]
    a = face.data.attributes['keep'].data
    for i, p in enumerate(P):
        c = canon(p)
        lips = abs(c[0]) < .027 and 1.550 < c[2] < 1.584 and c[1] < -.055
        if lips or min(np.linalg.norm(p - m) for m in mid) < .021:
            a[i].value = 1.08


def hide_under(ob, over, press=0.0):
    """Cloth below other cloth goes, but for two rows at the edge: nothing can come through. press: metres those rows are pushed inwards."""
    bvh, P = drape.tree(over), drape.verts(ob)
    ob.data.update()
    N = A([v.normal for v in ob.data.vertices])
    gone = {i for i, p in enumerate(P) if .70 < p[2] and bvh.ray_cast(Vector(p), Vector(N[i]), .035)[0] is not None}
    for _ in range(2):
        rim = {i for f in drape.faces(ob) if not all(k in gone for k in f) for i in f}
        gone -= rim
    if press:
        for i, p in enumerate(P):
            if .70 < p[2] and i not in gone and bvh.ray_cast(Vector(p), Vector(N[i]), .05)[0] is not None:
                P[i] = p - N[i] * press
        drape.set_verts(ob, P)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in gone], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()


def follow(ob, at, b, only=lambda p: True):
    """Moves with the clothes below it."""
    from rig import ORDER
    P = drape.verts(ob)
    W = np.zeros((len(P), len(ORDER)))
    names = {g.index: g.name for g in ob.vertex_groups}
    for i, p in enumerate(P):
        if only(p):
            W[i] = at(p)
        else:
            for g in ob.data.vertices[i].groups:
                W[i, ORDER.index(names[g.group])] = g.weight
    b.set_weights(ob, W / W.sum(1, keepdims=True))


def mark_tips(ob, picture, box, at):
    """Simpler models show hair without cutting it out: note which faces are mostly air. `box`, `at`: where the picture lies in the atlas."""
    img = bpy.data.images.load(str(picture))
    w, h = img.size
    alpha = np.array(img.pixels[:], np.float32).reshape(h, w, 4)[..., 3]
    uv, a = ob.data.uv_layers['UVMap'].data, ob.data.attributes.new('tips', 'FLOAT', 'FACE')
    (a0, b0, a1, b1), lo, hi = box, at[:2], at[2:]
    mix = A([(i, j, 6 - i - j) for i in range(7) for j in range(7 - i)]) / 6
    for p in ob.data.polygons:
        q = lo + (A([uv[i].uv for i in p.loop_indices[:3]]) - A([a0, b0])) / A([a1 - a0, b1 - b0]) * (hi - lo)
        t = mix @ q
        a.data[p.index].value = 1 - alpha[np.clip((t[:, 1] * h).astype(int), 0, h - 1), np.clip((t[:, 0] * w).astype(int), 0, w - 1)].mean()


def drop_tips(ob):
    a = ob.data.attributes.get('tips')
    if a is None:
        return
    gone = {i for i, d in enumerate(a.data) if d.value > .42}
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in gone], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()


def tuck_neck(ob):
    """The neck below the collar gets a little thinner, so that it stays inside when triangles go."""
    P = drape.verts(ob)
    k = 1 - .07 * ss(P[:, 2], 1.462, 1.440)
    P[:, 0] *= k
    P[:, 1] = .026 + (P[:, 1] - .026) * k
    drape.set_verts(ob, P)
    shear(ob, (0, 0, 1.415), (0, 0, -1))


def belly(o, much):
    if much:
        P = drape.verts(o)
        k = much * np.exp(-((P[:, 2] - 1.05) / .12) ** 2) * ss(P[:, 1], .03, -.05)
        P[:, 1] -= k
        drape.set_verts(o, P)


def on_trunk(sp):
    """Shawl, apron, tie, bag and uniform, made for the old trunk and then laid on the new one."""
    zs, P, sh = cl.trunk_grid(sp)
    out = []
    if sp.get('ajrak'):
        out.append(('ajrak', lambda m: cl.build_ajrak(m, sp, zs, P, sh)))
    if sp.get('apron'):
        out.append(('apron', lambda m: cl.cloth_shell(m, P, zs, sh, old.apron_field, lambda p: .010, 'M_ClothTrim', sp['apron'], (.55, 1.16), soft=.01, hem=lambda p: .62)))
    if sp.get('tie'):
        out.append(('tie', lambda m: old.build_tie(m, sp, zs, P)))
    if sp.get('epaulette'):
        out.append(('uniform', lambda m: old.build_uniform_front(m, sp, zs, P)))
    if sp.get('bag'):
        out.append(('bag', lambda m: old.build_bag(m, sp, zs, P)))
    if sp['cut'] == 'shirt':
        out.append(('belt', lambda m: belt(m)))
    return out


def belt(m):
    B = A([cl.section(cl.SHIRT, .95, 24, grow=.012) for _ in range(2)])
    for r, z in enumerate((.957, .922)):
        B[r, :, 2] = z
    W = [[w_trunk(p, False) for p in row] for row in B]
    m.grid(B, 'M_ClothTrim', True, None, lin('#17120f'), w=W)
    y = B[0][:, 1].min()
    m.box((0, y - .006, .9395), (.042, .006, .034), 'M_ClothTrim', '#b59a55', skip='Y')
    m.W[-8:] = [{'Hips': .95, 'Spine': .05}] * 8


def straps(ob, below):
    P = drape.verts(ob)
    wear.clear(ob, below, .007)
    set_ = drape.verts(ob)
    set_[P[:, 1] > .105] = P[P[:, 1] > .105]                          # the bag itself keeps its shape
    drape.set_verts(ob, set_)


GAP = {'ajrak': .019, 'apron': .024, 'tie': .010, 'uniform': .005, 'belt': .006}


def shoes(sp):
    return wear.old_part('wear', lambda m: [limbs.build_foot(m, sp, s) for s in 'LR'])


def hidden(sp, q):
    """Is this point of the head (on the main character) under a cap, turban or scarf?"""
    on = CROWD[sp['id']].get('wear')
    if on == 'scarf':
        return q[2] > 1.768 or q[1] > .045 and q[2] > 1.50
    return q[2] > {'cap': 1.712, 'turban': 1.702, 'flat': 1.706}.get(on, 9)


def shear(ob, at, up):
    """Cut long strips of hair where the cap begins."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=at, plane_no=up, clear_outer=True)
    bm.to_mesh(ob.data)
    bm.free()


def trim(ob, test):
    P = drape.verts(ob)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(test(P[v.index]) for v in f.verts)], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()


def human(pid, base):
    """The body of the family with the head of this person."""
    q, pack = CROWD[pid], sys.modules['__main__'].PACK
    macro = {**(base.get('base') or base['macro']), **q['macro']}
    parts = {'brow': pack / BROW.format(q['brow']), 'eyes': pack / 'eyes/low-poly/low-poly.mhclo'}
    if q.get('hair'):
        parts['hair'] = pack / f'hair/{q["hair"]}/{q["hair"]}.mhclo'
    h = Human(macro, q['targets'], parts, CURL)
    C = np.load(sys.modules['__main__'].OUT / 'canon.npy')
    me = h.ob.data
    N = np.zeros_like(h.V)
    for p in me.polygons:                                             # normals in our resting pose
        i = list(p.vertices)
        if all(h.body[k] for k in i):
            a = h.V[i]
            N[i] += np.cross(a[2] - a[0], a[-1] - a[1])
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    h.V = beard.grow(h.V, N, C, q)
    return h, C


def quarter(ob, slot):
    k = slot[1]
    uv = ob.data.uv_layers['UVMap'].data
    a = np.empty(len(uv) * 2)
    uv.foreach_get('uv', a)
    a = (a.reshape(-1, 2) + A([k % 2, k // 2])) / 2
    uv.foreach_set('uv', a.ravel())
    for i, m in enumerate(ob.data.materials):
        kind = m.name.removeprefix('M_Person')
        name = f'M_Crowd{kind}{slot[0]}'
        ob.data.materials[i] = bpy.data.materials.get(name) or bpy.data.materials.new(name)


def person(pid, base, low, b):
    sp, q = spec(pid), CROWD[pid]
    h, C = human(pid, base)
    kd = KDTree(len(h.V))
    for i, p in enumerate(h.V):
        kd.insert(Vector(p), i)
    kd.balance()
    canon = lambda p: C[kd.find(Vector(p))[1]]                        # noqa: E731
    skin, head = b.skin_pieces(h, LIMIT), b.head_parts(h, pid, LIMIT)
    if sp.get('shoes'):
        skin = [o for o in skin if not o.name.startswith('skin_foot')]
    for o in head:
        if o.name.startswith('part_hair'):
            style = sys.modules['__main__'].PACK / f'hair/{q["hair"]}'
            mark_tips(o, next(style.glob('*diffuse*.png')), atlas.HAIR, np.load(b.OUT / f'{pid}_hair.npy'))
    face, at = next(o for o in skin if o.name.startswith('skin_head')), b.skin_weights(h)
    tuck_neck(face)
    hair = [o for o in head if o.name.startswith('part_hair')]
    if q.get('wear'):
        for o in hair:
            shear(o, (0, .01, 1.700), (0, .28, 1))
    cloth = garments(sp, low, b)
    for o in (*cloth.values(), face):
        o['worn'] = 1
    extra = wear.headwear(sp, drape.tree(face, *hair))
    below = drape.tree(face, *cloth.values())
    for name, build in on_trunk(sp):
        ob = wear.old_part('wear', build)
        if name in ('ajrak', 'apron'):
            drape.apply(ob, 'SUBSURF', levels=1, subdivision_type='CATMULL_CLARK')
        if name in GAP:
            wear.clear(ob, below, GAP[name])
        if name == 'bag':
            drape.apply(ob, 'SUBSURF', levels=2, subdivision_type='SIMPLE')
            straps(ob, below)
            P = drape.verts(ob)
            P[:, 1] += .012 * ss(P[:, 1], .05, .10)
            drape.set_verts(ob, P)
        belly(ob, sp.get('belly', 0) if name != 'bag' else 0)
        follow(ob, at, b, (lambda p: p[1] < .105) if name == 'bag' else lambda p: True)
        keep(ob, 0 if name in ('ajrak', 'apron') else .95, .6)
        if name in ('ajrak', 'apron'):
            hide_under(cloth['shirt'], ob, .022 if name == 'ajrak' else 0)
        extra.append(ob)
    if sp.get('dupatta'):
        ob = wear.scarf(sp, below, [face, *cloth.values()], (h.V, [f for f, _ in b.source_faces(h.ob) if all(h.body[i] for i in f)]))
        b.decimate(ob, 2400)
        wear.clear(ob, below, .012, rounds=2)
        extra.append(wear.finish_scarf(ob, sp, b, at))
        hide_under(cloth['shirt'], ob)
        cloth.pop('collar').hide_render = True                        # nobody sees it under the scarf
    if sp.get('shoes'):
        extra.append(shoes(sp))
        shear(extra[-1], (0, 0, .074), (0, 0, 1))
    trim(face, lambda p: hidden(sp, canon(p)))
    brow = drape.obj('brow', h.part('brow'), [f for f, _ in b.source_faces(h.parts['brow'])])
    b.bake_skin(b.OUT, pid, skin, [*cloth.values(), *extra, *hair], brow, [u for _, u in b.source_faces(h.parts['brow'])], (.0040, .0010, -.0012))
    bpy.data.objects.remove(brow)
    for o in (*skin, *head):
        quarter(o, q['slot'])
    for k, o in cloth.items():
        keep(o, .8 if k == 'collar' else 0, .9 if k == 'shirt' and sp.get('hem_col') else .45)
    for o in (*skin, *head):
        keep(o, 0)
        if o is face:
            keep_features(face, next(e for e in head if e.name.startswith('part_eyes')), canon)
        colour(o)                                                     # joining keeps only what the first part has
    ob = b.join([*skin, *head, *cloth.values(), *extra], 'Body')
    b.decimate(ob, FULL)
    far = {'Body_LOD0': NEAR, 'Body_LOD1': FAR, **({'Body_LOD2': CROWD_FAR} if pid in STANDS_FOR_ALL else {})}
    arm, obs = b.bodies(ob, sp['height'], far, PROTECT)
    b.write(pid, arm, obs)
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and (o == h.ob or o in h.parts.values())]:
        bpy.data.objects.remove(o)


__all__ = ['person', 'math']
