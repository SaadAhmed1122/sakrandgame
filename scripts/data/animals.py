"""Goats and buffalo beside the quiet roads, placed after everything else on the map."""
from __future__ import annotations
import math, random
from collections import defaultdict
from shapely.geometry import Point


def graze(roads, inst, put, free, off_road, calm, town):
    """Goats and buffalo beside quiet roads. Every road has its own random numbers, so a change in one street moves no animal in another."""
    taken, count = defaultdict(list), 0
    for name, rows in inst.items():
        if name.startswith(("PROP_", "TREE_")):
            for r in rows: taken[(r[0] // 8, r[1] // 8)].append((r[0], r[1], 2.6 if name.startswith("PROP_") else 1.3))
    def clear(x, y, size):
        near = [o for i in (-1, 0, 1) for j in (-1, 0, 1) for o in taken[(x // 8 + i, y // 8 + j)]]
        return free(Point(x, y).buffer(size)) and off_road(x, y, size * .8) and all(math.dist((x, y), o[:2]) > o[2] + size * .6 for o in near)
    for i, r in enumerate(roads):
        own = random.Random(1947000 + i)
        if r["cls"] not in ("residential", "living_street", "unclassified", "track") or r["bridge"]: continue
        ln, s = r["line"], own.uniform(5, 60)
        while s < r["line"].length - 5:
            p, q = ln.interpolate(s), ln.interpolate(s + .5); a = math.atan2(q.y - p.y, q.x - p.x); sg = own.choice((1, -1)); far = p.distance(town) > 1300
            s += own.uniform(45, 110)
            if not calm(p): continue
            buffalo = own.random() < (.55 if far else .16)
            for k in range(own.choice((1, 1, 2)) if buffalo else own.choice((1, 2, 3))):
                size = 1.25 if buffalo else .55; off = r["width"] / 2 + size + own.uniform(.3, 1.5); t = k * (2.6 if buffalo else 1.35) * own.uniform(.9, 1.2)
                x, y = p.x + math.cos(a) * t - math.sin(a) * off * sg, p.y + math.sin(a) * t + math.cos(a) * off * sg
                if not clear(x, y, size): continue
                name = "PROP_Buffalo" if buffalo else own.choice(("PROP_Goat", "PROP_Goat", "PROP_GoatLying"))
                put(name, x, y, math.degrees(a) + (own.uniform(-35, 35) if buffalo else own.uniform(0, 360)), own.uniform(.92, 1.08), own.choice((0, 2, 2)) if buffalo else own.randint(0, 3))
                taken[(x // 8, y // 8)].append((x, y, size)); count += 1
    return count
