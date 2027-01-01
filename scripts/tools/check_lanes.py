"""Fails if any solid prop collider stands in a driving lane: .venv/bin/python scripts/tools/check_lanes.py [city.json]"""
import json, math, sys
from collections import Counter
from pathlib import Path
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
ROOT = Path(__file__).resolve().parents[2]
city = json.loads(Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "game/data/city.json").read_text())
boxes = json.loads((ROOT / "scripts/blender/props/colliders.json").read_text())
lines = [LineString([p[:2] for p in r["pts"]]) for r in city["roads"]]; half = [r["width"] / 2 for r in city["roads"]]; tree = STRtree(lines)
ROOM = {True: .2}    # carts stand against the divider of Main Road; the only lane there runs 3.4 m from it
bad, worst = Counter(), []
for name, rows in city["instances"].items():
    if not name.startswith(("PROP_", "TREE_")): continue
    for x, y, rot, sc, _ in rows:
        a = math.radians(rot)
        for b in boxes.get(name, []):
            # collider boxes are [cx, cy, half_w, half_d, height] in the model's own x/y, turned like the model
            px, py = x + (b[0] * math.cos(a) - b[1] * math.sin(a)) * sc, y + (b[0] * math.sin(a) + b[1] * math.cos(a)) * sc
            deep = max((half[j] - ROOM.get(city["roads"][j].get("divided"), 0) - lines[j].distance(Point(px, py)) for j in tree.query(Point(px, py).buffer(20))), default=-1)
            if deep > .6: bad[name] += 1; worst.append((round(deep, 1), name, round(px), round(-py)))
print("colliders in a lane:", sum(bad.values()), dict(bad)); print(sorted(worst, reverse=True)[:20])
sys.exit(bool(bad))
