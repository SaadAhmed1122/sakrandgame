"""The bypass as people know it: double lamps on the strip between the carriageways and a row of big trees along the outside."""
import math, random
from shapely.geometry import Point

REACH = 3600                    # metres from the middle of town
LAMP_STEP, TREE_STEP = 34, 19
LOOSE = ("PROP_BrickPile", "PROP_Charpoy", "PROP_ParkedBikes", "PROP_SackPile", "PROP_WaterDrums")
GAP = (12.2, 24)                # distance between the two centre lines where a lamp fits in the middle


def _along(ln, step, start):
    s = start
    while s < ln.length - 1:
        p, q = ln.interpolate(s), ln.interpolate(s + .5); yield p, math.atan2(q.y - p.y, q.x - p.x); s += step


def dress_bypass(roads, inst, put, free, off_road, town):
    """Has its own random numbers, so that nothing else on the map moves."""
    rng = random.Random(75); trunk = [r["line"] for r in roads if r["cls"] == "trunk" and not r["bridge"]]
    boards = [Point(b[0], b[1]) for b in inst["PROP_Billboard"]]; lamps, trees = [], 0
    def between(x, y):
        """On the strip in the middle: a carriageway close by on two opposite sides."""
        at = Point(x, y); near = [t for t in (ln.interpolate(ln.project(at)) for ln in trunk) if t.distance(at) < GAP[1] / 2 + 1]
        return any((a.x - x) * (b.x - x) + (a.y - y) * (b.y - y) < 0 for i, a in enumerate(near) for b in near[:i])
    for name in LOOSE: inst[name][:] = [r for r in inst[name] if not between(r[0], r[1])]     # nobody parks or stores bricks there
    for ln in trunk:
        for p, a in _along(ln, LAMP_STEP, 9):
            if p.distance(town) > REACH: continue
            twin = min((o for o in trunk if o is not ln), key=p.distance, default=None)
            if twin is None: continue
            t = twin.interpolate(twin.project(p)); x, y = (p.x + t.x) / 2, (p.y + t.y) / 2
            if not GAP[0] < p.distance(t) < GAP[1] or not off_road(x, y, .45) or any(math.dist((x, y), l) < LAMP_STEP * .8 for l in lamps): continue
            lamps.append((x, y))
            for turn in (0, 180): put("PROP_StreetLight", x, y, math.degrees(a) + turn)
        off = 10.5 / 2 + 6.6
        for p, a in _along(ln, TREE_STEP, rng.uniform(4, TREE_STEP)):
            x, y = p.x - math.sin(a) * off + rng.uniform(-.8, .8), p.y + math.cos(a) * off + rng.uniform(-.8, .8); at = Point(x, y)
            if p.distance(town) > REACH or rng.random() < .12 or not off_road(x, y, 1.5) or not free(at.buffer(1.2)) or any(at.distance(b) < 9 for b in boards): continue
            put(rng.choice(["TREE_Neem", "TREE_Neem", "TREE_Neem", "TREE_Acacia"]), x, y, rng.uniform(0, 360), rng.uniform(1.15, 1.6)); trees += 1
    return len(lamps), trees
