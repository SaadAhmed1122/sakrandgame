"""Re-imports a .glb and asserts names, pivots, sizes, triangles and materials; also
derives the vehicles.json record from the re-imported file."""
import bpy
from mathutils import Vector

from vlib import MATERIALS

# id: (length, width, height, max triangles)
SPEC = {"motorbike": (2.0, .75, 1.1, 3500), "rickshaw": (2.7, 1.3, 1.8, 4000), "van": (3.3, 1.45, 1.9, 4000),
        "sedan": (4.6, 1.75, 1.45, 5000), "truck": (8.5, 2.5, 3.8, 6500), "tractor_trolley": (3.6, 1.9, 2.4, 4500),
        "trolley": (5.5, 2.3, 3.2, 2500), "bus": (11.0, 2.5, 3.3, 5000), "police_pickup": (5.2, 1.85, 1.9, 5500),
        "ambulance": (4.8, 1.9, 2.3, 4500), "chingchi": (2.95, 1.3, 2.0, 4800), "loader": (3.3, 1.42, 1.87, 5000),
        "donkey_cart": (3.7, 1.25, 1.47, 3200), "hatchback": (3.3, 1.40, 1.42, 4500)}
LOD1 = 500
FOUR = ["Wheel_FL", "Wheel_FR", "Wheel_RL", "Wheel_RR"]
WHEELS = {"motorbike": ["Wheel_F", "Wheel_R"], "rickshaw": ["Wheel_F", "Wheel_RL", "Wheel_RR"], "chingchi": ["Wheel_F", "Wheel_RL", "Wheel_RR"],
          "donkey_cart": ["Wheel_RL", "Wheel_RR"],
          "truck": FOUR + ["Wheel_ML", "Wheel_MR"], "bus": FOUR + ["Wheel_ML", "Wheel_MR"], "trolley": ["Wheel_TL", "Wheel_TR"]}
EMPTIES = ["Seat_Driver", "Seat_Passenger", "Door_Driver", "Cam_Hood", "Exhaust"]
EXTRA = {"motorbike": ["Handlebar"], "rickshaw": ["Handlebar"], "trolley": ["Load_Cane", "Hitch"],
         "tractor_trolley": ["Hitch"], "police_pickup": ["Lightbar"], "ambulance": ["Lightbar"], "loader": ["Load_Cargo"],
         "chingchi": ["Handlebar", "Seat_Passenger2", "Seat_PassengerBack", "Seat_PassengerBack2"],
         "donkey_cart": ["Load_Cargo", "Leg_FL", "Leg_FR", "Leg_RL", "Leg_RR"]}
BODY_MATS = {"M_VehPaint", "M_Plastic", "M_Metal", "M_Glass", "M_Dark", "M_Rubber", "M_VehTruckArt"}
WIDE = .42      # mirrors and tassels may pass the body width by this much in total


def expected(vid):
    n = ["Body"] + WHEELS.get(vid, FOUR) + EXTRA.get(vid, [])
    if vid != "trolley":
        n += EMPTIES
    if vid not in ("trolley", "donkey_cart"):
        n += ["Lights_Front", "Glass"]
    return n + ["Lights_Rear"]


def _span(pts):
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    return lo, Vector([max(p[i] for p in pts) for i in range(3)])


def check(vid, v, path, strict=True):
    """-> (report rows, vehicles.json record)"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    bpy.context.view_layer.update()
    obs = {o.name: o for o in bpy.data.objects}
    err, name = [], f"VEH_{vid}"

    def need(ok, msg):
        if not ok:
            err.append(f"{vid}: {msg}")
    root, far = obs.get(name), obs.get(name + "_LOD1")
    need(root and root.parent is None and far and far.parent is None and far.type == 'MESH', "root or LOD1 missing")
    want = set(expected(vid)) | {name, name + "_LOD1"}
    need(set(obs) == want, f"nodes differ: missing {want - set(obs)}, extra {set(obs) - want}")
    for o in obs.values():
        need(o in (root, far) or o.parent == root, f"{o.name} is not a child of the root")
        need(all(abs(o.matrix_world[i][j] - (i == j)) < 1e-5 for i in range(3) for j in range(3)), f"{o.name} rotated or scaled")
        if o.type == 'MESH':
            d = o.data
            need(len(d.color_attributes) > 0 and len(d.uv_layers) > 0, f"{o.name} lacks colour or uv")
            need(len(d.materials) > 0 and all(d.materials), f"{o.name} has no material")
    if err:
        raise AssertionError("\n".join(err))
    mats = {n: {m.name for m in o.data.materials} for n, o in obs.items() if o.type == 'MESH'}
    need(set().union(*mats.values()) <= set(MATERIALS), "unknown material")
    need(mats["Body"] <= BODY_MATS, f"Body materials {mats['Body'] - BODY_MATS}")
    need(mats.get("Lights_Front", {"M_HeadLight"}) == {"M_HeadLight"} and mats["Lights_Rear"] == {"M_TailLight"}, "lamp materials")
    need({"M_BeaconRed", "M_BeaconBlue"} <= mats.get("Lightbar", {"M_BeaconRed", "M_BeaconBlue"}), "beacon materials")

    def tris(o):
        o.data.calc_loop_triangles()
        return len(o.data.loop_triangles)
    near = [o for o in obs.values() if o.type == 'MESH' and o != far]
    n0, n1 = sum(map(tris, near)), tris(far)
    pts = [o.matrix_world @ q.co for o in near for q in o.data.vertices]
    lo, hi = _span(pts)
    flo, fhi = _span([q.co for q in far.data.vertices])
    L, Wd, H, mx = SPEC[vid]
    dx, dy = hi.x - lo.x, hi.y - lo.y
    need(abs(dy - L) <= .05 * L, f"length {dy:.2f} != {L}")
    need(Wd * .95 <= dx <= Wd + WIDE, f"width {dx:.2f} != {Wd}")
    need(abs(hi.z - H) <= .05 * H, f"height {hi.z:.2f} != {H}")
    need(abs(lo.z) < .02, f"lowest point {lo.z:.3f}")
    need(abs(lo.y + hi.y) < .06 * L, f"not centred in y: {lo.y:.2f}..{hi.y:.2f}")
    need(n0 <= mx, f"{n0} triangles > {mx}")
    need(n1 <= LOD1, f"LOD1 {n1} triangles > {LOD1}")
    need(abs((fhi - flo).y - dy) < .06 * L and abs(fhi.z - hi.z) < .13 * H and abs(flo.z) < .03, "LOD1 silhouette differs")
    rec = {"length": round(dy, 3), "width": Wd, "height": round(hi.z, 3)}
    rows = _wheels(vid, v, obs, rec, need)

    def gl(p):      # Blender -> glTF
        return [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
    if vid != "trolley":
        need(vid in ("motorbike", "rickshaw", "tractor_trolley", "chingchi") or obs["Seat_Driver"].location.x < 0, "driver must sit on the right")
        rec["seats"] = {k: gl(obs[k].location) for k in ("Seat_Driver", "Seat_Passenger", "Door_Driver")}
        rec["cam_hood"], rec["exhaust"] = gl(obs["Cam_Hood"].location), gl(obs["Exhaust"].location)
    else:
        rec["seats"] = {}
    if "Hitch" in obs:
        rec["hitch"] = gl(obs["Hitch"].location)
    if "Handlebar" in obs:
        rec["handlebar"] = gl(obs["Handlebar"].location)
    import os
    rows.insert(0, f"CHECK {vid}: LOD0 {n0}/{mx}, LOD1 {n1}/{LOD1}, {dy:.2f} x {dx:.2f} x {hi.z:.2f} m, "
                   f"{sum(len(m) for m in mats.values())} primitives, {os.path.getsize(path) // 1024} KB")
    if err and strict:
        raise AssertionError("\n".join(err))
    return rows + ["FAIL " + e for e in err], rec


def _wheels(vid, v, obs, rec, need):
    rows, rec["wheels"] = [], {}
    for n, (hub, R, w, _) in v.wheels.items():
        o = obs[n]
        q = [p.co for p in o.data.vertices]
        need((o.matrix_world.translation - Vector(hub)).length < 1e-4, f"{n} pivot")
        rr = max((p.y ** 2 + p.z ** 2) ** .5 for p in q)
        need(abs(rr - R) < .02, f"{n} radius {rr:.3f} != {R}")
        need(abs(max(p.z for p in q) + min(p.z for p in q)) < .03, f"{n} not centred")
        need(abs(hub[2] - R) < .01, f"{n} does not touch the ground")
        side = {"L": 1, "R": -1}.get(n[-1], 0) if len(n) > 7 else 0
        need(side == 0 or hub[0] * side > 0, f"{n} on the wrong side")
        rec["wheels"][n] = {"x": round(hub[0], 4), "y": round(hub[2], 4), "z": round(-hub[1], 4), "radius": R, "width": round(w, 3)}
        rows.append(f"WHEEL {vid} {n} R={R:.3f} w={w:.2f} hub=({hub[0]:.3f}, {hub[1]:.3f}, {hub[2]:.3f})")
    zs = [q["z"] for q in rec["wheels"].values()]
    rec["wheelbase"] = round(max(zs) - min(zs), 3)
    rec["track"] = round(max(q["x"] for q in rec["wheels"].values()) * 2, 3)
    return rows
