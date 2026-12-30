"""Shalwar kameez as real cloth: it falls over the body under its own weight, so the folds are not painted.

Position based dynamics, written here because Blender's cloth simulation tears itself apart where layers touch, and gives no two equal results.
"""
import math
import bmesh
import bpy
import numpy as np
from mathutils import Vector
import clothes as cl
from cloth import apply, faces, fall, obj, set_verts, smooth_noise, tree, verts
from meshkit import A, Mesh, ss
from rig import ANK, ELB, HIP, KNE, SHO, WRI

MATERIALS = {'M_Cloth': ('#ffffff', .88, 0), 'M_ClothTrim': ('#ffffff', .88, 0)}


def bones(p, chain='arms'):
    """Nearest point on the line of bones inside the garment."""
    x, y, z = abs(p[0]), p[1], p[2]
    if chain == 'legs':
        line = [A([HIP[0], HIP[1], 1.0]), HIP, KNE, ANK]
    elif x > .16 and chain == 'arms':
        line = [A([.10, .022, 1.385]), SHO - A([0, 0, .012]), ELB, WRI, WRI + (WRI - ELB) * .3]
    else:
        return A([np.clip(p[0], -.07, .07), .015, min(z, 1.37)])
    best = None
    for a, b in zip(line, line[1:]):
        t = np.clip((A([x, y, z]) - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        q = a + (b - a) * t
        d = np.linalg.norm(q - A([x, y, z]))
        if best is None or d < best[0]:
            best = (d, q)
    return A([math.copysign(best[1][0], p[0]), *best[1][1:]])


def push_out(ob, bvh, gap, chain='arms'):
    """Fit the cut to this body: every point goes outwards from the bones until it lies over the skin."""
    P = verts(ob)
    for i, p in enumerate(P):
        o = bones(p, chain)
        d = p - o
        far = np.linalg.norm(d)
        if far < 1e-4:
            continue
        d, hit, at = d / far, 0.0, 0.0
        for _ in range(6):                                            # the last skin on the way out
            q, _, _, t = bvh.ray_cast(Vector(o + d * (at + 1e-4)), Vector(d), .30 - at)
            if q is None:
                break
            at += t + 1e-4
            if at < far + (.07 if chain != 'trunk' else .025):
                hit = at
        P[i] = o + d * max(far, hit + gap)
    set_verts(ob, P)


def garment(build, levels=2, weld=True):
    m = Mesh()
    build(m)
    ob = m.build('Cloth', MATERIALS, weld=weld)
    apply(ob, 'SUBSURF', levels=levels, subdivision_type='CATMULL_CLARK')
    return ob


def shalwar(sp, body):
    ob = garment(lambda m: cl.build_shalwar(m, sp), 3, weld=False)      # two legs that only touch
    straight = sp.get('legs') == 'trousers'
    side = np.where(verts(ob)[:, 0] > 0, 1.0, -1.0)                     # before push_out, which can move cloth through the other thigh
    push_out(ob, tree(body), .006, 'legs')

    def own_side(P):
        """The legs touch in the middle and never go into each other."""
        P[:, 0] = side * np.maximum(P[:, 0] * side, np.where(P[:, 2] < .785, .011, .002) if straight else .002)
        return P
    set_verts(ob, own_side(verts(ob)))
    return fall(ob, [body], lambda p: max(ss(p[2], .73, .78), ss(p[2], .125, .100)), lambda p, d: .012 if straight else .07 * abs(d[2]) + .09 * (1 - abs(d[2])), lambda p: .008 if straight else .03, bend=.2, limit=own_side)


def drop(ob, test):
    """Remove all points for which test is true, and what hangs on them."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if test(v.co)], context='VERTS')
    left, best = set(bm.verts), set()                                 # only the largest piece is the garment
    while left:
        todo = [left.pop()]
        piece = set(todo)
        while todo:
            for e in todo.pop().link_edges:
                for w in e.verts:
                    if w in left:
                        left.discard(w)
                        piece.add(w)
                        todo.append(w)
        best = max(best, piece, key=len)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in best], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()


def along_arm(p):
    """Metres from the elbow towards the hand; negative above the elbow."""
    q = A([abs(p[0]), p[1], p[2]])
    d = WRI - ELB
    return float((q - ELB) @ d / np.linalg.norm(d)) if q[0] > .25 else -1.0


def shell(body, ease, sections, hem, size=.0105):
    """The body made wider by ease(p), joined with a skirt, as one even net of threads."""
    ob = obj('Cloth', verts(body), faces(body))
    ob.data.update()
    N = A([v.normal for v in ob.data.vertices])
    P = verts(ob)
    set_verts(ob, P + N * A([ease(p) for p in P])[:, None])
    zs = [z for z in (1.14, 1.04, .94, .84, .74, .64, .56) if z > hem + .03] + [hem, hem - .05]
    R = A([cl.section(sections, max(z, min(sections)), 48) for z in zs])
    R[:, :, 2] = A(zs)[:, None]
    F = [(r * 48 + c, r * 48 + (c + 1) % 48, (r + 1) * 48 + (c + 1) % 48, (r + 1) * 48 + c) for r in range(len(zs) - 1) for c in range(48)]
    skirt = obj('Skirt', R.reshape(-1, 3), [*F, tuple(range(47, -1, -1)), tuple((len(zs) - 1) * 48 + c for c in range(48))])
    for o in (ob, skirt):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    skirt.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.join()
    apply(ob, 'REMESH', mode='VOXEL', voxel_size=size, use_smooth_shade=True)
    apply(ob, 'SMOOTH', factor=.5, iterations=6)
    return ob


NECK_Y = .026


def seam(a):
    """Height of the collar seam at angle a, 0 in front: low at the throat, high where the shoulders meet the neck."""
    k = (1 - math.cos(a)) / 2
    return 1.437 + .060 * float(ss(k, -.02, .52)) - .004 * float(ss(k, .6, 1))


def over_seam(p):
    """Metres above the collar seam; only near the neck."""
    if math.hypot(p[0], p[1] - NECK_Y) > .125:
        return -1.0
    return p[2] - seam(math.atan2(p[0], NECK_Y - p[1]))


def even_edges(ob, rounds=12):
    """A cut through square threads leaves steps; pull the edge straight."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    for _ in range(rounds):
        move = {}
        for v in bm.verts:
            n = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(n) == 2:
                move[v] = v.co * .4 + (n[0].co + n[1].co) * .3
            elif any(w.is_boundary for w in (e.other_vert(v) for e in v.link_edges)):
                move[v] = v.co * .5 + sum((e.other_vert(v).co for e in v.link_edges), Vector()) * (.5 / len(v.link_edges))
        for v, c in move.items():
            v.co = c
    bm.to_mesh(ob.data)
    bm.free()


def ring_on(bvh, z_of, grow, n=40, lift=0.0):
    """Points around the neck, `grow` metres off the surface that lies there."""
    out = []
    for k in range(n):
        a = 2 * math.pi * k / n
        d = Vector((math.sin(a), -math.cos(a), 0))
        z = z_of(a)
        o = Vector((0, NECK_Y, z))
        t, hit = 0, bvh.ray_cast(o, d, .2)
        while hit[0] is not None and hit[1].dot(d) < 0:              # the inside of the mouth and throat
            t += hit[3] + .0005
            hit = bvh.ray_cast(o + d * t, d, .2)
        t = min(t + hit[3], .085) if hit[0] is not None else .06
        out.append(o + d * (t + grow) + Vector((0, 0, lift)))
    return out


def collar(body, shirt):
    """Stand collar with a small gap in front, two layers thick."""
    skin, n = tree(body), 40
    angle = [2 * math.pi * k / n for k in range(n)]

    def around(up):
        """Smooth neck radius at `up` metres above the seam. Further down the ray would run out to the shoulders."""
        r = [math.hypot(q.x, q.y - NECK_Y) for q in ring_on(skin, lambda a: seam(a) + up, 0, n)]
        for _ in range(6):
            r = [r[k] * .5 + (r[k - 1] + r[(k + 1) % n]) * .25 for k in range(n)]
        return A(r)
    top = around(.034)
    foot = np.minimum(around(.006), top + .024)
    raised = [1 + .22 * float(ss(1 - math.cos(a), .25, .9)) for a in angle]                 # the shirt climbs the shoulders, so the collar stands higher there
    rows = []
    for lift, base, grow in ((-.014, foot, .0175), (.000, foot, .0145), (.018, (foot + top) / 2, .0118), (.036, top, .0105), (.0375, top, .0085), (.034, top, .0065), (.004, foot, .0060)):
        rows.append([(math.sin(a) * (r + grow), NECK_Y - math.cos(a) * (r + grow), seam(a) + lift * up) for a, r, up in zip(angle, base, raised)])
    keep = list(range(1, n))
    w = len(keep)
    F = [(r * w + k, r * w + k + 1, (r + 1) * w + k + 1, (r + 1) * w + k) for r in range(len(rows) - 1) for k in range(w - 1)]
    ob = obj('Collar', [tuple(row[k]) for row in rows for k in keep], F)
    Q = verts(shirt)
    for i, p in enumerate(Q):                                         # the edge of the shirt lies inside the collar
        k = float(ss(over_seam(p), -.012, -.002))
        if k > 0:
            q, m, _, _ = skin.find_nearest(Vector(p))
            Q[i] = p * (1 - k) + (A(q) + A(m) * .0045) * k
    set_verts(shirt, Q)
    return ob


def waistcoat(sp, body, shirt):
    """Tailored, so stiff: no drape, only soft creases. The shirt below is pressed under it."""
    ob = shell(body, lambda p: .024, {z: (w + .012, f + .012, b + .012, y) for z, (w, f, b, y) in cl.MAN.items()}, .86, .0095)
    apply(ob, 'SMOOTH', factor=.5, iterations=14)

    def cut(p):
        arm = p.z > 1.195 and abs(p.x) > .186 or p.z > 1.235 and abs(p.x) > .160 + .10 * (p.z - 1.25) - .012 * float(ss(p.z, 1.25, 1.33)) * float(ss(p.z, 1.43, 1.35))
        gap = .004 + .058 * float(ss(p.z, 1.235, 1.46))
        return p.z < .885 or arm or abs(p.x) > .235 or over_seam(p) > -.016 or p.z > 1.50 or (p.y < .02 and p.z > 1.235 and abs(p.x) < gap)
    drop(ob, cut)
    even_edges(ob, 20)
    P, bvh = verts(ob), tree(body)
    N = A([v.normal for v in ob.data.vertices])
    crease = smooth_noise(P * A([1.0, 1.0, .55]), 8)
    set_verts(ob, P + N * (crease * .0011)[:, None])
    push_out(ob, bvh, .014, chain='trunk')
    top, Q = tree(ob), verts(shirt)
    for i, p in enumerate(Q):                                         # press the shirt under the waistcoat
        q, m, _, d = top.find_nearest(Vector(p), .05)
        if q is None:
            continue
        side = (Vector(p) - q).dot(m)
        rest = (Vector(p) - q - m * side).length
        if rest < .004 and side > -.005:
            deep = .005 + .012 * float(ss(p[2], .885, .915) * ss(p[2], 1.06, .98))      # bending at the hip must not push it through
            Q[i] = A(q) - A(m) * deep + (A(p) - A(q) - A(m) * side)
    set_verts(shirt, Q)
    apply(ob, 'SOLIDIFY', thickness=.0045, offset=-1, use_rim=True)
    return ob


def flat_front(ob, under, rounds=60):
    """The front panel hangs flat between the hips; short folds there look like lumps."""
    P, ij = verts(ob), A([e.vertices[:] for e in ob.data.edges], int)
    k = (ss(abs(P[:, 0]), .15, .09) * ss(P[:, 1], .0, -.04) * ss(P[:, 2], .97, .92) * ss(P[:, 2], .52, .60))[:, None]
    n = np.bincount(ij.ravel(), minlength=len(P))[:, None]
    for _ in range(rounds):
        near = np.zeros_like(P)
        np.add.at(near, ij[:, 0], P[ij[:, 1]])
        np.add.at(near, ij[:, 1], P[ij[:, 0]])
        P = P + (near / n - P) * k * .6
    for i in np.nonzero(k[:, 0] > 0)[0]:                              # and never back into the legs
        hit = under.ray_cast(Vector((P[i][0], -1, P[i][2])), Vector((0, 1, 0)))[0]
        if hit is not None:
            P[i][1] = min(P[i][1], hit.y - .009)
    set_verts(ob, P)


def kameez(sp, body, legs):
    hem, slit, table = sp.get('hem', .50), .82, cl.WOMAN if sp['cut'] == 'woman' else cl.MAN
    tucked = sp['cut'] == 'shirt'
    arm_r = lambda p: float(ss(abs(p[0]), .19, .26))                                      # noqa: E731

    def ease(p):
        return .016 + .004 * arm_r(p) * (1 - float(ss(along_arm(p), .10, .22))) - .010 * float(ss(p[2], 1.40, 1.46)) * (abs(p[0]) < .12)
    ob = shell(body, ease, table, hem)
    drop(ob, lambda p: p.z < hem or over_seam(p) > .006 or along_arm(p) > np.linalg.norm(WRI - ELB) - .004)
    drop(ob, lambda p: p.z < slit and abs(p.y - .010) < .0062 and abs(p.x) > .1)               # open at both sides
    even_edges(ob)

    def grow(p, d):
        low, waist = float(ss(p[2], 1.15, .85)) * (1 - arm_r(p)), float(np.exp(-((p[2] - 1.12) / .12) ** 2)) * (1 - arm_r(p))
        return .015 + (.06 if tucked else .15) * arm_r(p) * (.25 + .75 * float(ss(along_arm(p), -.10, .02))) * abs(d[2]) + .09 * low * (1 - abs(d[2])) + .02 * waist * abs(d[2])
    fall(ob, [body, legs], lambda p: max(ss(over_seam(p), -.012, .004), ss(p[2], hem + .03, hem + .01) if tucked else 0), grow, lambda p: .020 + .03 * float(ss(p[2], 1.0, .6)) * (1 - arm_r(p)))
    if not tucked:
        flat_front(ob, tree(body, legs))
    even_edges(ob, 5)                                                 # a hem is sewn double and hangs straight
    return ob


def trousers(sp, body):
    """Two straight legs and a seat, sewn into one garment."""
    ob, seat = shalwar(sp, body), obj('Seat', verts(body), faces(body))
    seat.data.update()
    set_verts(seat, verts(seat) + A([v.normal for v in seat.data.vertices]) * .013)
    drop(seat, lambda p: p.z > 1.03 or p.z < .79 or abs(p.x) > .24)
    for o in (ob, seat):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    seat.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.join()
    apply(ob, 'REMESH', mode='VOXEL', voxel_size=.0075, use_smooth_shade=True)
    apply(ob, 'SMOOTH', factor=.5, iterations=8)
    drop(ob, lambda p: p.z > .962 or p.z < .066)
    push_out(ob, tree(body), .007, 'trunk')
    even_edges(ob)
    return ob
