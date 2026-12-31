"""What the people of the town wear on head and shoulders: caps, a wound turban, a scarf that falls like cloth."""
import math
import bmesh
import bpy
import numpy as np
from mathutils import Vector
import body as old
import drape
import headwear as hw
from cloth import touch
from meshkit import A, Mesh, lin, ss
from rig import ORDER, w_spine


def old_part(name, build):
    """Something made by the first character builder, as an object."""
    m = Mesh()
    build(m)
    for i, mat in enumerate(m.M):
        if mat in old.BASE_PARTS:
            m.M[i] = 'M_CharBase'
            m.U[i] = [(0.0, 0.0)] * len(m.U[i])
    return m.build(name, old.MATERIALS, weld=True)


def clear(ob, bvh, gap, rounds=2):
    """Lift everything that lies inside or too close to what is worn below."""
    P = drape.verts(ob)
    for _ in range(rounds):
        q, m, d = touch(bvh, P)
        low = (d < gap) & (d > -.09)
        P[low] = q[low] + m[low] * gap
    drape.set_verts(ob, P)


def widen(ob, bvh, gap, z0):
    """Headwear for the size of this head: compared around its lower edge."""
    P, c = drape.verts(ob), A([0, hw.OFF])
    k = 1.0
    for x, y, z in P[(P[:, 2] > z0) & (P[:, 2] < z0 + .06)]:
        d = A([x, y]) - c
        r = np.linalg.norm(d)
        hit = bvh.ray_cast(Vector((*(c + d / r * .3), z)), Vector((*(-d / r), 0)), .3)
        if hit[0] is not None:
            k = max(k, (.3 - hit[3] + gap) / r)
    P[:, :2] = c + (P[:, :2] - c) * min(k, 1.18)
    drape.set_verts(ob, P)


def turban(m, sp):
    """One long cloth wound round the head: rolls that cross each other, a flat crown and a hanging end."""
    n, k = 26, 8
    rng, base = np.random.default_rng(sp['seed'] + 31), lin(sp['turban'])
    ph = rng.random() * 6
    rolls = [(.146, .007, .006, 0), (.161, .012, .010, 2.4), (.177, .015, .011, 4.4), (.193, .012, .010, .9), (.209, .004, .007, 3.1), (.221, -.012, .005, 5.2)]
    for i, (z, grow, tilt, turn) in enumerate(rolls):
        rows, cols = [], []
        for c in range(n):
            a = 2 * math.pi * c / n
            up = z + tilt * math.cos(a + ph + turn) + (.006 * math.cos(a) if i < 2 else 0)
            w, f, b = hw.head_ring(min(up, .215), grow)
            s, co = math.sin(a), math.cos(a)
            fat = 1 + .16 * math.sin(3 * a + turn * 2)
            row, q = [], []
            for j in range(k):
                t = 2 * math.pi * j / k + .5 * math.sin(2 * a + turn)       # the cloth is twisted a little
                crease = 1 - .20 * (j % 2)
                r, h = .0105 * fat * crease * math.cos(t), .0175 * fat * crease * math.sin(t)
                row.append(((w + r) * s, hw.OFF - ((f if co > 0 else b) + r) * co, hw.CHIN + up + h))
                q.append(base * (.62 + .38 * ss(math.cos(t), -.6, .5)) * (1.06 if j % 2 == 0 else .84))
            rows.append(row)
            cols.append(q)
        rows.append(rows[0])
        cols.append(cols[0])
        m.grid(A(rows), 'M_ClothTrim', True, None, A(cols), w=[[hw.H] * k] * len(rows))
    top = [hw.ring(z, g, n) for z, g in ((.200, .004), (.222, .010), (.236, .004))]
    m.grid(A(top), 'M_ClothTrim', True, None, base * .82, w=[[hw.H] * n] * 3)
    m.ngon(top[-1], 'M_ClothTrim', base * .8, (0, 0, 1), True, w=hw.H)
    tail = [[(-.050 + .022 * j - .010 * i, hw.OFF + y + .007 * (j % 2), hw.CHIN + z) for j in range(4)] for i, (z, y) in enumerate(((.160, .118), (.07, .120), (-.02, .112), (-.10, .122), (-.17, .132)))]
    W = [[hw.H] * 4, [hw.H] * 4, [{'Neck': 1}] * 4, [{'Chest': 1}] * 4, [{'Chest': 1}] * 4]
    m.grid(A(tail), 'M_ClothTrim', False, None, A([[.72, 1.0, .78, .95]] * 5)[..., None] * base, w=W, out=(-.03, 0, 1.5))


def fit(ob, bvh, gap, z0, z1):
    """A stiff cap takes the outline of this head between two heights, with the same gap all round."""
    P, c, n = drape.verts(ob), A([0, hw.OFF]), 48
    want, have = np.zeros(n), np.zeros(n)
    low = (P[:, 2] < z1)
    around = np.arctan2(P[:, 0], P[:, 1] - c[1])
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi
        d = A([math.sin(a), math.cos(a)])
        for z in np.linspace(z0, z1, 6):
            hit = bvh.ray_cast(Vector((*(c + d * .3), z)), Vector((*(-d), 0)), .3)
            if hit[0] is not None:
                want[i] = max(want[i], .3 - hit[3] + gap)
        near = low & (np.cos(around - a) > .97)
        have[i] = np.linalg.norm(P[near, :2] - c, axis=1).min()
    want = (np.roll(want, 1) + 2 * want + np.roll(want, -1)) / 4
    k = np.interp(around, 2 * math.pi * np.arange(n) / n - math.pi, want / have, period=2 * math.pi)
    P[:, :2] = c + (P[:, :2] - c) * k[:, None]
    drape.set_verts(ob, P)


def headwear(sp, head_bvh):
    out = []
    for key, fn in (('topi', hw.topi), ('skullcap', hw.skullcap), ('turban', turban), ('cap', hw.police_cap)):
        if sp.get(key):
            ob = old_part('wear', lambda m, fn=fn: fn(m, sp))
            if key != 'turban':
                drape.apply(ob, 'SUBSURF', levels=1, subdivision_type='SIMPLE')
            if key == 'topi':
                fit(ob, head_bvh, .009, 1.690, 1.722)
            else:
                widen(ob, head_bvh, .004, 1.655)
                clear(ob, head_bvh, .005, rounds=2)
            a = ob.data.attributes.new('keep', 'FLOAT', 'POINT')
            a.data.foreach_set('value', [.35 if key == 'turban' else .6] * len(a.data))
            out.append(ob)
    return out


def neck_cover():
    """A scarf does not follow the neck: it spans from the head to the shoulders."""
    rings = ((1.700, .070, -.020, .104), (1.640, .078, -.020, .112), (1.585, .086, .030, .112), (1.530, .096, .066, .108), (1.485, .118, .084, .098), (1.440, .160, .094, .100), (1.400, .165, .085, .090))
    R = A([[(rx * math.sin(a), .022 - (f if math.cos(a) > 0 else b) * math.cos(a), z) for a in 2 * math.pi * np.arange(40) / 40] for z, rx, f, b in rings])
    n = len(rings)
    F = [(r * 40 + c, r * 40 + (c + 1) % 40, (r + 1) * 40 + (c + 1) % 40, (r + 1) * 40 + c) for r in range(n - 1) for c in range(40)]
    return R.reshape(-1, 3), [*F, tuple(range(39, -1, -1)), tuple((n - 1) * 40 + c for c in range(40))]


def scarf_edge(sp):
    """Height of the lower edge: one end hangs lower in front, the other lies over the shoulder."""
    s = 1 if sp['seed'] % 2 else -1

    def edge(p):
        return 1.235 - .42 * s * p[0] + .10 * abs(p[0]) if p[1] < .02 else 1.13 + .30 * s * p[0] + .15 * abs(p[0])
    return edge


def scarf(sp, below, under, body):
    """The dupatta: a sheet over hair and shoulders, open at the face, that falls as cloth."""
    V, F = neck_cover()
    ob = drape.obj('wear', V, F)
    sheet = drape.obj('sheet', *body)
    sheet.data.update()
    P = drape.verts(sheet)
    drape.set_verts(sheet, P + A([v.normal for v in sheet.data.vertices]) * (.017 + .013 * ss(P[:, 2], 1.52, 1.44))[:, None])
    parts = [ob, sheet]
    for o in parts:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.join()
    drape.apply(ob, 'REMESH', mode='VOXEL', voxel_size=.0105, use_smooth_shade=True)
    drape.apply(ob, 'SMOOTH', factor=.5, iterations=10)
    edge = scarf_edge(sp)
    drape.drop(ob, lambda p: p.z < edge(p) or abs(p.x) > .225 or p.z < 1.375 and abs(p.x) > .150 or p.z < 1.33 and abs(p.y - .012) < .052)
    drape.drop(ob, lambda p: p.y < .012 and (p.x / .070) ** 2 + ((p.z - 1.634) / .118) ** 2 < 1)
    biggest(ob)
    drape.even_edges(ob, 10)
    low = lambda p: float(ss(p[2], 1.50, 1.40))                       # noqa: E731
    drape.fall(ob, under, lambda p: ss(p[2], 1.50, 1.56), lambda p, d: .02 + .10 * low(p) * (1 - abs(d[2])), lambda p: .012 + .035 * low(p), frames=70, gap=.007)
    drape.even_edges(ob, 6)
    clear(ob, below, .006, rounds=1)
    return ob


def biggest(ob):
    """Only the largest connected piece: the inside of mouth and sleeves goes."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    left, best = set(bm.verts), []
    while left:
        todo, part = [left.pop()], []
        while todo:
            v = todo.pop()
            part.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in left:
                    left.remove(w)
                    todo.append(w)
        best = max(best, part, key=len)
    keep = set(best)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()


BAND = .035


def border_lines(ob, edge):
    """Edges along the line where the border begins: a plane for each side, front and back."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    for front in (True, False):
        y = -.1 if front else .1
        for s in (1, -1):
            z0 = edge((0, y, 0)) + BAND
            slope = (edge((s * .1, y, 0)) + BAND - z0) / (s * .1)
            part = [f for f in bm.faces if (f.calc_center_median().y < .02) == front and f.calc_center_median().x * s >= 0]
            geom = {*part, *(e for f in part for e in f.edges), *(v for f in part for v in f.verts)}
            bmesh.ops.bisect_plane(bm, geom=list(geom), plane_co=(0, 0, z0), plane_no=(-slope, 0, 1))
    bm.to_mesh(ob.data)
    bm.free()


def open_edges(me):
    count = {}
    for p in me.polygons:
        for e in p.edge_keys:
            count[e] = count.get(e, 0) + 1
    return [e for e, n in count.items() if n == 1]


def finish_scarf(ob, sp, b, at):
    """Colour, border, pattern and weights, after its triangles were reduced."""
    if sp.get('dup_band'):
        border_lines(ob, scarf_edge(sp))
    me, P, edge = ob.data, drape.verts(ob), scarf_edge(sp)
    uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    name = sp.get('dup_mat', 'M_CharBase')
    main, band = lin(sp['dupatta']), lin(sp['dup_band']) if sp.get('dup_band') else None
    me.materials.clear()
    me.materials.append(b.material(name))
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for f in me.polygons:
        c = f.center
        rgb = band if band is not None and c.z - edge(c) < BAND else main
        for i in f.loop_indices:
            p = P[me.loops[i].vertex_index]
            col.data[i].color = (*rgb, 1)
            uv.data[i].uv = (p[0] + .6 * p[1], -p[2]) if name == 'M_Ajrak' else (0, 0)
    if band is not None:                                              # border and sheet are two pieces: the line stays when triangles go
        bm = bmesh.new()
        bm.from_mesh(me)
        low = lambda f: f.calc_center_median().z - edge(f.calc_center_median()) < BAND         # noqa: E731
        bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if len(e.link_faces) == 2 and low(e.link_faces[0]) != low(e.link_faces[1])])
        bm.to_mesh(me)
        bm.free()
        P = drape.verts(ob)
    W = np.zeros((len(P), len(ORDER)))
    for i, p in enumerate(P):
        k = float(ss(p[2], 1.44, 1.50))                               # up here with the head, further down with the shirt
        for n, v in w_spine(p[2] + .05).items():
            W[i, ORDER.index(n)] = v * k
        if k < 1:
            W[i] += at(p) * (1 - k)
    b.set_weights(ob, W / W.sum(1, keepdims=True))
    a = me.attributes.new('keep', 'FLOAT', 'POINT')
    for f in me.polygons:
        if band is not None and abs(f.center.z - edge(f.center) - BAND) < .03:
            for i in f.vertices:
                a.data[i].value = .3
    for e in open_edges(me):
        for i in e:
            near = band is not None and abs(P[i][2] - edge(P[i]) - BAND) < .012
            a.data[i].value = 1 if near else max(a.data[i].value, .5)
    return ob


__all__ = ['headwear', 'scarf', 'finish_scarf', 'old_part', 'clear']
