"""Puts the houses of the family's lane on the finished map, game/data/city.json, and the family home into its row.

Run after place_home.py. Running it twice changes nothing. See docs/DECISIONS.md, D76. The invented shops of both rows give way,
together with those of the two side streets that would stand inside the new houses.
"""
import json
import math
from pathlib import Path

CITY = Path(__file__).resolve().parents[2] / "game/data/city.json"
WEST = 25.5                    # metres east of the map origin where both rows begin
NORTH_Y, SOUTH_Y = (57.2, 338.2), (50.6, 332.4)   # a point on each front line, from the shops that stood there
SLOPE = math.tan(math.radians(-1.8))
#: asset: (side, metres from WEST along the row, width, depth)
ROW = {
    "LANDMARK_LaneNorth": ("n", 0, 42.5, 8),
    "LANDMARK_FamilyHouse": ("n", 42.5, 8, 17),
    "LANDMARK_LaneCorner": ("n", 50.5, 14, 9),
    "LANDMARK_LaneSouth": ("s", 0, 63, 7),
}


def front(side, x):
    px, py = NORTH_Y if side == "n" else SOUTH_Y
    return round(x, 1), round(py + (x - px) * SLOPE, 1), 358.2 if side == "n" else 178.2


def corners(x, y, rot, w, d):
    a = math.radians(rot)
    c, s = math.cos(a), math.sin(a)
    return [(x + u * c - v * s, y + u * s + v * c) for u, v in ((-w / 2, 0), (w / 2, 0), (w / 2, d), (-w / 2, d))]


def overlap(p, q, gap=.1):
    """Separating axis test of two rectangles; touching side walls are allowed."""
    for poly in (p, q):
        for i in range(2):
            ex, ey = poly[i + 1][0] - poly[i][0], poly[i + 1][1] - poly[i][1]
            n = math.hypot(ex, ey)
            a, b = ([(x * -ey + y * ex) / n for x, y in r] for r in (p, q))
            if max(a) < min(b) + gap or max(b) < min(a) + gap:
                return False
    return True


def main():
    city = json.loads(CITY.read_text(encoding="utf8"))
    inst = city["instances"]
    if "LANDMARK_LaneNorth" in inst:
        print("the lane is already in place")
        return
    lots = []
    for asset, (side, at, w, d) in ROW.items():
        x, y, rot = front(side, WEST + at + w / 2)
        inst[asset] = [[x, y, rot, 1, 0]]
        lots.append(corners(x, y, rot, w, d))
    real, gone = [(s["x"], s["y"]) for s in city["shops"]], 0
    for kind, rows in inst.items():
        if not kind.startswith("BLDG_"):
            continue
        w, d = (4, 7) if kind.startswith("BLDG_Shop") else (9, 10)
        for r in [r for r in rows if any(overlap(corners(*r[:3], w, d), lot) for lot in lots)]:
            assert all(math.dist(r[:2], k) > 2 for k in real), f"a real shop stands here: {kind} {r}"
            rows.remove(r)
            gone += 1
    for kind in ("PROP_Charpoy", "PROP_UtilityPole"):   # nothing may stand in a doorway or inside a wall
        for r in inst[kind]:
            if WEST - 1 < r[0] < WEST + 64:
                for side, sign in (("n", 1), ("s", -1)):
                    fy = front(side, r[0])[1]
                    out = .35 if kind == "PROP_UtilityPole" else 1.3   # poles stand against the wall: the lane is narrow and the game starts here
                    if -.2 < (r[1] - fy) * sign + out and abs(r[1] - fy) < 3:
                        r[1] = round(fy - sign * out, 1)
    home = next(p for p in city["places"] if p["id"] == "safehouse")
    x, y, rot = inst["LANDMARK_FamilyHouse"][0][:3]
    home.update(x=x, y=y, rot=rot, road=[x, round(336.3 + (x - 22.1) * (333.9 - 336.3) / 75, 1)])
    CITY.write_text(json.dumps(city, ensure_ascii=False, separators=(",", ":")), encoding="utf8", newline="\n")
    print(f"{gone} invented shops gave way; home at {x} {y}")


main()
