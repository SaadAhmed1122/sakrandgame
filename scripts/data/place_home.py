"""Moves the family home to its place in the finished map, game/data/city.json.

Run after compile_city.py, or alone: the OpenStreetMap extract is not needed. Running it twice changes nothing.
See docs/DECISIONS.md, D75. Two invented shops give way, and invented
shops close the gap where the home stood before. Nothing else on the map moves.
"""
import json
import math
from pathlib import Path

CITY = Path(__file__).resolve().parents[2] / "game/data/city.json"
ASSET, WIDTH = "LANDMARK_FamilyHouse", 8.0
TARGET = (58.1, 338.3)      # metres east and north of the map origin
OLD_WIDTH, SHOP = 16.0, 4.0


def ahead(row, right, front=0.0):
    """A point beside (right) and in front of a building, seen from its own front line."""
    a = math.radians(row[2])
    return row[0] + right * math.cos(a) + front * math.sin(a), row[1] + right * math.sin(a) - front * math.cos(a)


def nearest_on_road(roads, x, y):
    best = (math.inf, 0, 0)
    for r in roads:
        if r["cls"] in ("track", "service"):
            continue
        for (ax, ay, *_), (bx, by, *_) in zip(r["pts"], r["pts"][1:]):
            dx, dy = bx - ax, by - ay
            t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1)))
            best = min(best, (math.dist((x, y), (ax + t * dx, ay + t * dy)), ax + t * dx, ay + t * dy))
    return best


def main():
    city = json.loads(CITY.read_text(encoding="utf8"))
    inst, home = city["instances"], next(p for p in city["places"] if p["id"] == "safehouse")
    if "LANDMARK_LaneNorth" in inst:
        print("the home stands in its lane already (place_lane.py)")
        return
    old = inst[ASSET][0]
    if math.dist(old[:2], TARGET) < 6:
        print("the home is already in place")
        return
    shops = [(math.dist(r[:2], TARGET), k, r) for k, rows in inst.items() if k.startswith("BLDG_Shop") for r in rows]
    pair = sorted(shops, key=lambda s: s[0])[:2]
    (_, _, a), (_, _, b) = pair
    assert abs(math.dist(a[:2], b[:2]) - SHOP) < .3 and a[2] == b[2], f"not two neighbours in one row: {a} {b}"
    known = {(s["x"], s["y"]) for s in city["shops"]}
    for _, kind, row in pair:
        assert all(math.dist(row[:2], k) > 2 for k in known), "a real shop stands here"
        inst[kind].remove(row)
    row = [round((a[0] + b[0]) / 2, 1), round((a[1] + b[1]) / 2, 1), a[2], 1, 0]
    inst[ASSET] = [row]
    for i in range(int(OLD_WIDTH // SHOP)):   # the two shops that made room, and two of their kind, fill the old lot
        x, y = ahead(old, (i + .5) * SHOP - OLD_WIDTH / 2)
        _, kind, was = pair[i % 2]
        inst[kind if i < 2 else f"BLDG_Shop_{(3, 8)[i - 2]:02d}"].append([round(x, 1), round(y, 1), old[2], 1, was[4]])
    _, rx, ry = nearest_on_road(city["roads"], row[0], row[1])
    home.update(x=row[0], y=row[1], rot=row[2], road=[round(rx, 1), round(ry, 1)])
    CITY.write_text(json.dumps(city, ensure_ascii=False, separators=(",", ":")), encoding="utf8", newline="\n")
    print(f"home at {row[:3]}, {math.dist(row[:2], TARGET):.1f} m from the given point, road at {home['road']}")


main()
