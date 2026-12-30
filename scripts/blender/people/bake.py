"""Bakes folds, contact shade and positions of the fine model into maps (numpy files) for the light one."""
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
import drape

SIZE = 1024
PART = {'shirt_low': 1, 'legs_low': 2, 'collar_low': 3, 'vest_low': 4, 'shoes_low': 5}


def target(obs, name):
    """A material with an empty picture that the bake writes to."""
    im = bpy.data.images.new(name, SIZE, SIZE, float_buffer=True, alpha=True)
    im.colorspace_settings.name = 'Non-Color'
    im.generated_color = (0, 0, 0, 0)
    m = bpy.data.materials.new('bake')
    m.use_nodes = True
    n = m.node_tree.nodes.new('ShaderNodeTexImage')
    n.image = im
    m.node_tree.nodes.active = n
    old = [list(o.data.materials) for o in obs]
    for o in obs:
        o.data.materials.clear()
        o.data.materials.append(m)
    return im, old


def restore(obs, old):
    for o, l in zip(obs, old):
        o.data.materials.clear()
        for m in l:
            o.data.materials.append(m)


def bake(kind, obs, sources, name, samples=1, reach=.02):
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.samples, sc.cycles.use_denoising = 'CYCLES', samples, False
    im, old = target(obs, name)
    b = sc.render.bake
    b.margin, b.use_clear = 6, False
    for o in obs:
        src = sources.get(o.name) if sources else None
        for q in obs if src is not None else ():                      # the light models may not throw shade on each other
            q.hide_render = q is not o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        b.use_selected_to_active = src is not None
        if src is not None:
            src.select_set(True)
            b.cage_extrusion, b.max_ray_distance = reach, reach * 2.2
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type=kind)
    px = np.empty(SIZE * SIZE * 4, np.float32)
    im.pixels.foreach_get(px)
    restore(obs, old)
    return px.reshape(SIZE, SIZE, 4)


def brow_map(pos, brow, uvs, inner=(.0045, .001, -.0015)):
    """For every point of the face: where in the eyebrow picture it lies."""
    P, F = drape.verts(brow), drape.faces(brow)
    for s in (P[:, 0] > 0, P[:, 0] <= 0):                              # fuller than the picture was drawn for
        mid = np.poly1d(np.polyfit(P[s, 0], P[s, 2], 3))(P[s, 0])
        P[s, 2] = mid + (P[s, 2] - mid) * 1.7 + np.interp(abs(P[s, 0]), (.012, .035, .06), inner)      # a calm look
    T, U = [], []
    for f, u in zip(F, uvs):
        for k in range(1, len(f) - 1):
            T.append((f[0], f[k], f[k + 1]))
            U.append((u[0], u[k], u[k + 1]))
    bvh = BVHTree.FromPolygons([Vector(p) for p in P], T)
    out = np.full((SIZE, SIZE, 2), -1, np.float32)
    lo, hi = P.min(0) - .004, P.max(0) + .004
    near = np.all((pos[..., :3] > lo) & (pos[..., :3] < hi), axis=2) & (pos[..., 3] > .5)
    for y, x in np.argwhere(near):
        p = Vector(pos[y, x, :3])
        q, n, i, d = bvh.find_nearest(p, .016)
        if q is None or d > .001 and abs((p - q).dot(n)) < .9 * d:     # beside the brow, not on it
            continue
        a, b, c = (Vector(P[k]) for k in T[i])
        t = barycentric_transform(q, a, b, c, *(Vector((*w, 0)) for w in U[i]))
        out[y, x] = t[:2]
    return out


def only(show):
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.hide_render = o not in show


def bake_suit(out, name, high, low, body, extra=()):
    """The clothes of a family. The light models lie exactly in the fine ones; `extra`: what else throws shade."""
    suit, src = list(low.values()), {o.name: high[k] for k, o in low.items()}
    only({*high.values(), *suit, body, *extra})
    maps = {'suit_pos': bake('POSITION', suit, None, 'pos')}
    part = np.zeros((SIZE, SIZE), np.float32)
    for o in suit:                                                    # each garment alone, to know which texel belongs to which
        for q in suit:
            q.hide_render = q is not o
        part[(bake('POSITION', [o], None, 'one')[..., 3] > .5) & (part == 0)] = PART[o.name]
    maps['suit_part'] = part
    maps['suit_normal'] = bake('NORMAL', suit, src, 'nrm')
    maps['suit_shade'] = bake('AO', suit, src, 'ao', 48)
    np.savez_compressed(out / f'{name}_suit.npz', **maps)


def bake_skin(out, pid, skin, around, brow, brow_uv, inner=(.0045, .001, -.0015)):
    """`around`: clothes, hair and headwear that throw shade on the skin."""
    only({*skin, *around})
    maps = {'skin_pos': bake('POSITION', skin, None, 'spos'), 'skin_shade': bake('AO', skin, None, 'sao', 48)}
    maps['brow'] = brow_map(maps['skin_pos'], brow, brow_uv, inner)
    np.savez_compressed(out / f'{pid}_skin.npz', **maps)
