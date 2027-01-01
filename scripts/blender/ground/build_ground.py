"""Blender: build Sakrand's ground from city.json -> world_ground.glb (one node per 1 km tile).

Run: Blender -b --python scripts/blender/ground/build_ground.py
Materials (textures are assigned by name in Godot; UV unit = 1 m):
 M_Dirt M_FieldSoil M_RoadAsphalt M_RoadBrick M_RoadBlocks M_RoadDirt M_Paint M_Water M_Concrete M_Ballast M_Rail M_Pavement M_Kerb
 M_FlyAjrak M_FlyFlowers M_WallBlue: the painted flyover
Road vertex colour red: 1 at the centre, 0 at the frayed edge (shader blends to dust there).
"""
import bpy, json, math, sys
from collections import defaultdict
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]
from clean_save import save_blend  # noqa: E402
import street_parts as parts  # noqa: E402
R = Path(__file__).resolve().parents[3]; D = json.loads((R / "game/data/city.json").read_text())
TILE = 1024.0
COL = dict(M_Dirt=(.68,.56,.38), M_FieldSoil=(.42,.31,.2), M_RoadAsphalt=(.16,.16,.16), M_RoadBrick=(.5,.4,.3), M_RoadDirt=(.62,.5,.34), M_Paint=(.9,.88,.8), M_Water=(.2,.33,.3), M_Concrete=(.55,.52,.47), M_Ballast=(.35,.31,.27), M_Rail=(.3,.2,.15), M_Pavement=(.55,.45,.36), M_Kerb=(.6,.5,.2),
           M_RoadBlocks=(.5,.5,.48), M_FlyAjrak=(.4,.08,.1), M_FlyFlowers=(.2,.35,.7), M_WallBlue=(.6,.78,.86))
buf = defaultdict(lambda: ([], [], [], []))   # (tile, mat) -> verts, faces, uvs, colours


def tile(x, y): return (math.floor(x / TILE), math.floor(y / TILE))
def quad(mat, p, uv=None, c=(1, 1, 1, 1), t=None):
    """p: 3 or 4 points counter-clockwise from above; c: one value or one per point."""
    cx, cy = sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p); V, F, U, C = buf[(t or tile(cx, cy), mat)]; i = len(V)
    V.extend(p); F.append(tuple(range(i, i + len(p)))); U.extend(uv or [(q[0], q[1]) for q in p]); C.extend([(k, k, k, 1) for k in c] if len(c) == len(p) and not (len(c) == 4 and c == (1, 1, 1, 1)) else [(1, 1, 1, 1)] * len(p))


def normals(P):
    """Per-point unit miter normal (left side) with limited miter length."""
    out = []
    for i in range(len(P)):
        a = P[max(0, i - 1)]; b = P[min(len(P) - 1, i + 1)]; p = P[i]
        def n(u, v):
            l = math.hypot(v[0] - u[0], v[1] - u[1]) or 1; return (-(v[1] - u[1]) / l, (v[0] - u[0]) / l)
        n1 = n(a, p) if i else n(p, b); n2 = n(p, b) if i < len(P) - 1 else n1
        mx, my = n1[0] + n2[0], n1[1] + n2[1]; l = math.hypot(mx, my)
        if l < .3: out.append(n1); continue
        mx, my = mx / l, my / l; k = min(1.8, 1 / max(.3, mx * n1[0] + my * n1[1])); out.append((mx * k, my * k))
    return out


def ribbon(mat, P, offs, z, edge=None, uvlen=True, paved=None):
    """Strip through P. offs: lateral offsets, left positive, descending; edge: red value per offset. paved(x, y): another asphalt road is there, so nothing frays."""
    N = normals(P); s = 0.0
    rows = []
    for i, p in enumerate(P):
        if i: s += math.dist(P[i - 1][:2], p[:2])
        pz = (p[2] if len(p) > 2 else 0) + z; rows.append((s, [(p[0] + N[i][0] * o, p[1] + N[i][1] * o, pz) for o in offs]))
    for (s0, a), (s1, b) in zip(rows, rows[1:]):
        for k in range(len(offs) - 1):
            e = edge or [1] * len(offs)
            c = [v or (1 if paved and paved(q[0], q[1]) else 0) for v, q in ((e[k], a[k]), (e[k + 1], a[k + 1]), (e[k + 1], b[k + 1]), (e[k], b[k]))]
            quad(mat, [a[k], a[k + 1], b[k + 1], b[k]], [(offs[k], s0), (offs[k + 1], s0), (offs[k + 1], s1), (offs[k], s1)], c)


def split(P, step):
    """The same line with points at most `step` metres apart."""
    out = [P[0]]
    for a, b in zip(P, P[1:]):
        n = max(1, math.ceil(math.dist(a[:2], b[:2]) / step)); out += [[a[k] + (b[k] - a[k]) * i / n for k in range(3)] for i in range(1, n + 1)]
    return out


def kerb(P, off, z, clear, w=.24, high=.17):
    """Raised kerb at `off` with gaps where clear(x, y) says no. The shader paints the black and yellow blocks along v."""
    fine = split(P, 4); N = normals(fine); run, s = [], 0.0
    def flush():
        if len(run) > 2:
            keep = [q for i, q in enumerate(run) if i in (0, len(run) - 1) or q[2]]             # straight stretches need no points in between
            for (a, n, _, sa), (b, m, _, sb) in zip(keep, keep[1:]):
                at = lambda p, k, o, h: (p[0] + k[0] * o, p[1] + k[1] * o, p[2] + h)
                for (o0, h0), (o1, h1) in (((off + w / 2, 0), (off + w / 2, z + high)), ((off + w / 2, z + high), (off - w / 2, z + high)), ((off - w / 2, z + high), (off - w / 2, 0))):
                    quad("M_Kerb", [at(a, n, o0, h0), at(a, n, o1, h1), at(b, m, o1, h1), at(b, m, o0, h0)], [(o0 + h0, sa), (o1 + h1, sa), (o1 + h1, sb), (o0 + h0, sb)])
        run.clear()
    corners = {tuple(p) for p in P}
    for i, (p, n) in enumerate(zip(fine, N)):
        if i: s += math.dist(fine[i - 1][:2], p[:2])
        if clear(p[0] + n[0] * off, p[1] + n[1] * off): run.append((p, n, tuple(p) in corners, s))
        else: flush()
    flush()


def road_near(only=None, pad=-.2):
    """paved(x, y, me): is the point on another road than `me`? only: surface; pad: metres added to each side."""
    grid = defaultdict(list)
    for r in D["roads"]:
        if only and r["surface"] != only: continue
        for a, b in zip(r["pts"], r["pts"][1:]):
            for i in range(int(min(a[0], b[0]) // 60) - 1, int(max(a[0], b[0]) // 60) + 2):
                for j in range(int(min(a[1], b[1]) // 60) - 1, int(max(a[1], b[1]) // 60) + 2): grid[i, j].append((a, b, r["width"] / 2 + pad, r))
    def paved(x, y, me):
        for a, b, w, r in grid[int(x // 60), int(y // 60)]:
            if r is me: continue
            dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / ((dx * dx + dy * dy) or 1)))
            if math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < w: return True
        return False
    return paved


def dashes(P, off, z, w=.14, on=3.0, gap=5.0, skip=8.0):
    L = sum(math.dist(a[:2], b[:2]) for a, b in zip(P, P[1:])); s0 = 0.0; N = normals(P)
    for i, (a, b) in enumerate(zip(P, P[1:])):
        l = math.dist(a[:2], b[:2]); 
        if l < .01: continue
        ux, uy = (b[0] - a[0]) / l, (b[1] - a[1]) / l; nx, ny = -uy, ux; step = on + gap; k = math.ceil(s0 / step) * step - s0
        while k + on < l:
            if skip < s0 + k < L - skip:
                za = lambda t: a[2] + (b[2] - a[2]) * t / l + z
                q = [(a[0] + ux * t + nx * (off + o), a[1] + uy * t + ny * (off + o), za(t)) for t, o in ((k, w / 2), (k, -w / 2), (k + on, -w / 2), (k + on, w / 2))]; quad("M_Paint", q)
            k += step
        s0 += l


def main():
    x0, y0, x1, y1 = D["bounds"]; m = 600
    tx0, ty0 = tile(x0 - m, y0 - m); tx1, ty1 = tile(x1 + m, y1 + m)
    for i in range(tx0, tx1 + 1):
        for j in range(ty0, ty1 + 1):
            for a in range(4):
                for b in range(4):
                    s = TILE / 4; X, Y = i * TILE + a * s, j * TILE + b * s; quad("M_Dirt", [(X, Y, 0), (X + s, Y, 0), (X + s, Y + s, 0), (X, Y + s, 0)], t=(i, j))
    for f in D["fields"]:
        if f["crop"] != "forest": quad("M_FieldSoil", [(p[0], p[1], .012) for p in f["poly"]] if area(f["poly"]) > 0 else [(p[0], p[1], .012) for p in reversed(f["poly"])])
    Z = dict(track=.014, service=.016, residential=.018, living_street=.019, unclassified=.017, tertiary=.030, secondary=.034, primary=.038, primary_link=.036, trunk=.042, trunk_link=.040)
    deg = defaultdict(list); paved = road_near("asphalt"); crossed = road_near(pad=1.6); lane = road_near("asphalt", .25)
    gates = D["instances"]["LANDMARK_TownCommitteeGate"]; drive = lambda x, y: any(math.dist((x, y), g[:2]) < 6.5 for g in gates)     # no kerb across the way in
    for r in D["roads"]:
        P, w, c = r["pts"], r["width"], r["cls"]; h = w / 2; z = Z[c]; asp = r["surface"] == "asphalt"
        if len(P) < 2: continue
        blocks = r["surface"] == "brick" and c in ("tertiary", "secondary")            # a whole street of concrete blocks, up to the shop steps
        mat = "M_RoadAsphalt" if asp else "M_RoadBlocks" if blocks else "M_RoadBrick" if r["surface"] == "brick" else "M_RoadDirt"
        e = .9 if asp else 2.5 if blocks else .5
        offs, mine = [h + e, h - .3, 0, -h + .3, -h - e], lambda x, y, r=r: paved(x, y, r)
        fine = split(P, 6) if asp else P
        near = [tuple(mine(p[0] + n[0] * o, p[1] + n[1] * o) for o in (offs[0], offs[-1])) for p, n in zip(fine, normals(fine))] if asp else []
        beside = any(map(any, near)); corners = {tuple(p) for p in P}
        if beside:                                                                   # extra points only where a crossing begins or ends
            P = [p for i, p in enumerate(fine) if tuple(p) in corners or near[i] != near[i - 1] or near[i] != near[i + 1]]
        ribbon(mat, P, offs, z, [0, 1, 1, 1, 0], paved=mine if beside else None)
        for p in P: deg[(p[0], p[1])].append((h, z, mat, p[2]))
        raised = any(p[2] > .15 for p in P)
        town = asp and not raised and all(math.hypot(p[0], p[1] - 100) < 1100 for p in P)
        if town and c in ("tertiary", "secondary", "primary"):
            for sg in (1,) if r.get("divided") else (1, -1):                           # the divider is on the right
                o = [h + 2.5, h + .75] if sg > 0 else [-h - .75, -h - 2.5]; ribbon("M_Pavement", P, o, .02, [0, 1] if sg > 0 else [1, 0])
        if c == "trunk" and not raised: kerb(P, -h - .3, z, lambda x, y, r=r: not lane(x, y, r))                       # the strip between the carriageways
        if town and c in ("secondary", "primary") and not r.get("divided"):
            for sg in (1, -1): kerb(P, sg * (h + .55), z, lambda x, y, r=r: not crossed(x, y, r) and not drive(x, y))
        if c in ("trunk", "trunk_link", "primary"):
            for o in (h - .45, -h + .45): ribbon("M_Paint", P, [o + .07, o - .07], z + .012)
        if c == "trunk": dashes(P, 1.75, z + .012); dashes(P, -1.75, z + .012)
        elif c in ("primary", "secondary", "tertiary") and not blocks and not r.get("divided"): dashes(P, 0, z + .012)
        if raised:   # embankment walls, parapets and bridge deck
            N = normals(P)
            for i in range(len(P) - 1):
                a, b = P[i], P[i + 1]
                if max(a[2], b[2]) < .05: continue
                for sg in (1, -1):
                    q = [(p[0] + n[0] * sg * (h + e), p[1] + n[1] * sg * (h + e)) for p, n in ((a, N[i]), (b, N[i + 1]))]; q2 = [(p[0] + n[0] * sg * (h + e + .3), p[1] + n[1] * sg * (h + e + .3)) for p, n in ((a, N[i]), (b, N[i + 1]))]
                    lo = [a[2] - .9, b[2] - .9] if r["bridge"] else [-.1, -.1]; hi = [a[2] + min(.9, a[2] * 2), b[2] + min(.9, b[2] * 2)]
                    L = math.dist(a[:2], b[:2]); uv = [(0, lo[0]), (L, lo[1]), (L, hi[1]), (0, hi[0])]
                    out = [(*q2[0], lo[0]), (*q2[1], lo[1]), (*q2[1], hi[1]), (*q2[0], hi[0])]; inn = [(*q[0], lo[0]), (*q[1], lo[1]), (*q[1], hi[1]), (*q[0], hi[0])]
                    top = [(*q[0], hi[0]), (*q[1], hi[1]), (*q2[1], hi[1]), (*q2[0], hi[0])]
                    fly = r["bridge"]; quad("M_FlyAjrak" if fly else "M_Concrete", out if sg < 0 else out[::-1], uv if sg < 0 else uv[::-1])
                    if min(a[2], b[2]) > .8: parts.flowers(*[(*q_, p_[2]) for q_, p_ in (zip(q, (a, b)) if sg > 0 else zip(q[::-1], (b, a)))], .12, .78, lambda m, p, t: quad(m, [(x - n[0] * sg * .015, y - n[1] * sg * .015, k) for (x, y, k), n in zip(p, [N[i]] * 4)], t))
                    quad("M_Paint" if fly or min(a[2], b[2]) > .8 else "M_Concrete", inn[::-1] if sg < 0 else inn, uv[::-1] if sg < 0 else uv); quad("M_Concrete", top[::-1] if sg > 0 else top)
                if r["bridge"]:
                    k = h + e + .3; und = [(a[0] + N[i][0] * k, a[1] + N[i][1] * k, a[2] - .9), (b[0] + N[i + 1][0] * k, b[1] + N[i + 1][1] * k, b[2] - .9), (b[0] - N[i + 1][0] * k, b[1] - N[i + 1][1] * k, b[2] - .9), (a[0] - N[i][0] * k, a[1] - N[i][1] * k, a[2] - .9)]; quad("M_Concrete", und)
                    L = math.dist(a[:2], b[:2]); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
                    if i == 0: parts.end_wall(a, u, k, quad)
                    if i == len(P) - 2: parts.end_wall(b, (-u[0], -u[1]), k, quad)
    parts.dividers(D["dividers"], quad); parts.piers(D["piers"], quad)
    # rounded junctions
    for (x, y), l in deg.items():
        if len(l) < 2: continue
        h, z, mat, pz = max(l); n = 14; ring = [(x + math.cos(t * math.tau / n) * h, y + math.sin(t * math.tau / n) * h, pz + z + .002) for t in range(n)]
        for k in range(n): quad(mat, [(x, y, pz + z + .002), ring[k], ring[(k + 1) % n]], [(0, 0), (ring[k][0] - x, ring[k][1] - y), (ring[(k + 1) % n][0] - x, ring[(k + 1) % n][1] - y)], (1, .95, .95))
    # canals: raised earth banks with water between, broken where roads cross
    lines = [(r["pts"], r["width"] / 2 + 3) for r in D["roads"]] + [(r["pts"], 4) for r in D["rails"]]; grid = defaultdict(list)
    for P, w in lines:
        for a, b in zip(P, P[1:]):
            for i in range(int(min(a[0], b[0]) // 60) - 1, int(max(a[0], b[0]) // 60) + 2):
                for j in range(int(min(a[1], b[1]) // 60) - 1, int(max(a[1], b[1]) // 60) + 2): grid[i, j].append((a, b, w))
    def hit(x, y, pad):
        for a, b, w in grid[int(x // 60), int(y // 60)]:
            dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / ((dx * dx + dy * dy) or 1)))
            if math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < w + pad: return True
        return False
    def pieces(P, step, pad):
        run, acc = [], []
        for a, b in zip(P, P[1:]):
            n = max(1, int(math.dist(a[:2], b[:2]) // step))
            for i in range(n): acc.append((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, 0))
        acc.append((P[-1][0], P[-1][1], 0))
        for p in acc:
            if hit(p[0], p[1], pad):
                if len(run) > 1: yield run
                run = []
            else: run.append(p)
        if len(run) > 1: yield run
    for c in D["canals"]:
        w = c["width"] / 2
        ribbon("M_Water", c["pts"], [w + .5, -w - .5], .03)
        for P in pieces(c["pts"], 4, 1):
            for sg in (1, -1):
                N = normals(P); pr = [(w - .3, .0), (w + .6, .75), (w + 1.7, .8), (w + 3, 0)]
                for i in range(len(P) - 1):
                    f = lambda p, n, k, e: (p[0] + n[0] * sg * k[0], p[1] + n[1] * sg * k[0], k[1] * e)
                    e0 = min(1, i / 2); e1 = min(1, (len(P) - 2 - i) / 2)
                    for k0, k1 in zip(pr, pr[1:]):
                        q = [f(P[i], N[i], k0, e0), f(P[i], N[i], k1, e0), f(P[i + 1], N[i + 1], k1, e1), f(P[i + 1], N[i + 1], k0, e1)]; quad("M_RoadDirt", q if sg < 0 else q[::-1])
    for r in D["rails"]:
        for P in pieces(r["pts"], 8, -2):
            ribbon("M_Ballast", P, [1.9, 1.3, -1.3, -1.9], .03, [0, 1, 1, 0])
            for o in (.838, -.838):
                N = normals(P)
                for i in range(len(P) - 1):
                    for u, v in (((o + .035, .16), (o - .035, .16)), ((o - .035, .16), (o - .035, .03)), ((o + .035, .03), (o + .035, .16))):
                        quad("M_Rail", [(P[i][0] + N[i][0] * u[0], P[i][1] + N[i][1] * u[0], u[1]), (P[i][0] + N[i][0] * v[0], P[i][1] + N[i][1] * v[0], v[1]), (P[i + 1][0] + N[i + 1][0] * v[0], P[i + 1][1] + N[i + 1][1] * v[0], v[1]), (P[i + 1][0] + N[i + 1][0] * u[0], P[i + 1][1] + N[i + 1][1] * u[0], u[1])])
    export()


def area(p): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2


def export():
    bpy.ops.wm.read_factory_settings(use_empty=True); mats = {}
    for k, c in COL.items():
        m = bpy.data.materials.new(k); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1); m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .95; mats[k] = m
    tris = 0
    for (t, mat), (V, F, U, C) in sorted(buf.items()):
        ox, oy = t[0] * TILE, t[1] * TILE; n = f"GROUND_{t[0]}_{t[1]}_{mat}"; me = bpy.data.meshes.new(n)
        me.from_pydata([(x - ox, y - oy, z) for x, y, z in V], [], F); uv = me.uv_layers.new(name="UVMap"); uv.data.foreach_set("uv", [k for q in U for k in q])
        ca = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); ca.data.foreach_set("color", [k for q in C for k in q]); me.color_attributes.active_color = ca
        me.materials.append(mats[mat]); me.validate(); ob = bpy.data.objects.new(n, me); ob.location = (ox, oy, 0); bpy.context.scene.collection.objects.link(ob); tris += sum(len(f) - 2 for f in F)
    save_blend(R / "assets/blender/world_ground.blend")
    bpy.ops.export_scene.gltf(filepath=str(R / "game/assets/models/world_ground.glb"), export_format="GLB", export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_materials="EXPORT", export_animations=False)
    print("GROUND nodes", len(buf), "triangles", tris)


main()
