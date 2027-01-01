"""Puts houses with their real outlines on the finished map, game/data/city.json.

Run after place_lane.py. Running it twice changes nothing. See docs/DECISIONS.md, D83 and D84. The outlines were traced by a computer
from aerial pictures (Microsoft, CDLA Permissive 2.0, see CREDITS.md). They have no heights, names or uses: those are invented.
Roads, landmarks, real shops, the bazaar and the family's lane keep their places; the outlines are cut around them.
"""
import json
import math
import os
import random
import re
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

from house_block import Block
from outlines import body, collision, lot, pack, pieces, polygons

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / "game/data/city.json"
OUTLINES = ROOT / "reference/map-data/sakrand-buildings.json"    # metres east and north of the map origin
FOOT = ROOT / "src/data/map_footprints.json"
SOLIDS = [ROOT / f"scripts/blender/{d}/colliders.json" for d in ("buildings", "landmarks")]
CABIN = "BLDG_Shop_11"         # a small shop with a yard behind it; its low rear wall can be climbed, so the ground behind stays free
MAIN = ("secondary", "tertiary", "primary", "trunk")
SETBACK = {"asphalt": 2.6, "brick": .7, "dirt": .7}   # from the edge of a road to a front wall, as in compile_city.py
CENTRE = Point(0, 100)
HOME = 45                      # metres around the family home that stay as they are, D75 and D76
BAZAAR, CHOWK = 120, 45        # metres around a bazaar, and around a crossing or market hall, where the invented rows of shops stay
KEEP_SHOP = .42                # share of the invented shops in lanes that stay, where a real building stands
#: Boards below 64 that belong to real shops: REAL_TOO in src/data/shopGoods.ts. From 64 on all boards do.
REAL_BOARDS = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23, 24, 27, 28}
COURTS = {"dargah": 26, "sugar_mill": 24, "university": 30}   # half width of the open ground in front of them, as in compile_city.py
#: Run-up and landing of the jumps in src/gameplay/content/stunts.ts, one direction for each: from, to. Nothing may be built there.
JUMPS = (((415, 990), (380, 905)), ((-859, 738), (-859, 632)), ((2672, 1597), (2609, 1659)), ((-1989, 487), (-1953, 399)), ((1664, 1321), (1664, 1188)), ((2087, 1372), (2122, 1286)))
DRIVE = 30                     # metres from the front of the Town Committee gate to the end of the yard behind it
QUIET = 60                     # metres from a landmark without animals in the yards
REACH, WHOLE = 14, 60000       # ground around houses that belongs to their block; blocks between roads up to this many square metres are treated as a whole
TOWN = 1100                    # metres from the centre: no fields closer than this
CELL = 170                     # fields, as in compile_city.py


def shop_share(cls, td, bazaar):
    """Share of the walls along a road that have a shop."""
    if cls == "trunk": return .5
    if cls in MAIN: return .8 if td < 1100 else .5 if td < 2000 else .3
    if cls != "residential" and cls != "living_street": return .1
    return .42 if bazaar < 200 else .3 if td < 700 else .16 if td < 1500 else .07


class Town:
    def __init__(self, city):
        self.city, self.inst = city, city["instances"]
        self.roads = [(LineString([p[:2] for p in r["pts"]]), r) for r in city["roads"]]
        self.lanes = [l.buffer(r["width"] / 2 + SETBACK["asphalt" if r["cls"] in MAIN else r["surface"]]) for l, r in self.roads]
        self.lane_tree, self.main = STRtree(self.lanes), STRtree([l for l, r in self.roads if r["cls"] in MAIN])
        self.foot = json.loads(FOOT.read_text())
        self.solids = {k: v for f in SOLIDS for k, v in json.loads(f.read_text()).items()}
        self.rng = random.Random(83)
        self.bazaars = unary_union([Point(p["x"], p["y"]) for p in city["places"] if p["kind"] == "bazaar"])
        self.chowks = unary_union([Point(p["x"], p["y"]) for p in city["places"] if p["kind"] in ("shop", "chowk", "market")])
        self.home = Point(self.inst["LANDMARK_FamilyHouse"][0][:2]).buffer(HOME)
        self.plots, self.ways, self.blocks, self.courts, self.spare = [], [], [], [], []
        self.signs = [s for s in range(64) if s not in REAL_BOARDS]

    def solid_parts(self, kind, r):
        """What really stands on a plot: some shops are small cabins with open ground behind them."""
        if kind == CABIN: return [lot(r, 4, 7)]        # its walled yard is its own
        t, c, s = r[2], math.cos(math.radians(r[2])), math.sin(math.radians(r[2]))
        return [lot([r[0] + b[0] * c - (b[1] - b[3]) * s, r[1] + b[0] * s + (b[1] - b[3]) * c, t], 2 * b[2], 2 * b[3]) for b in self.solids.get(kind, []) if b[4] > .5 and (len(b) < 7 or b[6] < 1.5)]

    def landmark(self, kind, r):
        """Lot of a landmark: from the town map, or around everything solid on it."""
        if kind in self.foot: x, y, w, d = self.foot[kind]["lot"]
        else:
            b = self.solids[kind]; x, y = min(q[0] - q[2] for q in b), min(q[1] - q[3] for q in b)
            w, d = max(q[0] + q[2] for q in b) - x, max(q[1] + q[3] for q in b) - y
        c, s = math.cos(math.radians(r[2])), math.sin(math.radians(r[2])); u = x + w / 2
        return lot([r[0] + u * c - y * s, r[1] + u * s + y * c, r[2]], w, d), w

    def clear(self, real):
        """Takes invented buildings away, unless they belong to the bazaar, a main street or the family's lane. Notes the ground that is taken."""
        tree, gone = STRtree(real), Counter()
        for kind in [k for k in self.inst if k.startswith(("BLDG_", "LANDMARK_"))]:
            rows, shop = [], kind.startswith("BLDG_Shop")
            for r in self.inst[kind]:
                if kind.startswith("LANDMARK_"):
                    plot, w = self.landmark(kind, r); gap, front = .4, (w, 7)
                elif self.home.contains(Point(r[:2])): plot, gap, front = lot(r, *((4, 7) if shop else (9, 10))), .04, (4 if shop else 9, 3.5)
                elif shop and self.stays(r, real, tree): plot, gap, front = lot(r, 4, 7), .04, (4, 3)
                else: gone[kind[:9]] += 1; continue
                rows.append(r); self.plots.append(plot.buffer(gap, join_style="mitre")); self.ways.append(lot([r[0], r[1], r[2] + 180], *front)); self.blocks += self.solid_parts(kind, r)
                if kind == CABIN: self.ways.append(lot(r, 4, 9))
                elif shop and not self.known(r) and not self.home.contains(Point(r[:2])): self.spare.append((r, self.plots[-1]))
            self.inst[kind] = rows
        self.ways += [lot(r, 7, DRIVE) for r in self.inst["LANDMARK_TownCommitteeGate"]]
        self.ways += [self.home, *(LineString(j).buffer(3) for j in JUMPS)]     # nothing grows into them
        self.blocks += [Point(r[:2]).buffer(.25, quad_segs=2) for k, rows in self.inst.items() if k in ("PROP_UtilityPole", "PROP_StreetLight") or k.startswith("TREE_") for r in rows]
        places = {p["id"]: p for p in self.city["places"]}
        self.courts = [lot([places[k]["x"], places[k]["y"], places[k]["rot"] + 180], 2 * half, 95) for k, half in COURTS.items()]
        self.ways += self.courts
        print("invented buildings taken away:", dict(gone), "| left:", {n: sum(len(v) for k, v in self.inst.items() if k.startswith(n)) for n in ("BLDG_Hous", "BLDG_Shop")})

    @staticmethod
    def known(r):
        """Does this board belong to a shop that exists?"""
        return r[4] >= 64 or r[4] in REAL_BOARDS

    def stays(self, r, real, tree):
        p = Point(r[:2])
        if self.known(r) or p.distance(self.bazaars) < BAZAAR or p.distance(self.chowks) < CHOWK: return True
        near = [real[i] for i in tree.query(p.buffer(9))]; ground = lot(r, 4, 7)
        if self.main.query_nearest(p, max_distance=8.5).size and p.distance(CENTRE) < TOWN and any(q.distance(ground) < 1 for q in near): return True
        return sum(ground.intersection(q).area for q in near) > .55 * ground.area and p.distance(CENTRE) < TOWN and self.rng.random() < KEEP_SHOP

    def outlines(self):
        """Traced outlines without those of our landmarks. Halls are large buildings that stand alone: they are not divided into houses."""
        west, south, east, north = self.city["bounds"]; inside = prep(box(west + 5, south + 5, east - 5, north - 5))
        every = [p for p in (Polygon(c).buffer(0) for c in json.loads(OUTLINES.read_text())) if p.geom_type == "Polygon" and p.area > 8 and inside.contains(p)]
        tree = STRtree(every); halls = [p.area > 420 and len(tree.query(p.buffer(25))) < 9 for p in every]
        return every, halls

    def ground(self, real, halls):
        """Outlines cut by roads, water, rails and courts, and the ones that stand where a landmark stands taken out."""
        water = [LineString(c["pts"]).buffer(c["width"] / 2 + 2) for c in self.city["canals"]] + [LineString(r["pts"]).buffer(4) for r in self.city["rails"]]
        marks = [self.landmark(k, r)[0] for k, rows in self.inst.items() if k.startswith("LANDMARK_") for r in rows]
        keep_off = [*self.lanes, *water, *self.courts, self.home]; off, lots = STRtree(keep_off), STRtree(marks); out, hall = [], set()
        for p, h in zip(real, halls):
            if any(marks[i].intersection(p).area > .35 * p.area for i in lots.query(p)) or any(c.contains(p.centroid) for c in self.courts): continue
            cut = [keep_off[i] for i in off.query(p, predicate="intersects")]
            for q in polygons(p.difference(unary_union(cut)) if cut else p):
                if q.area > 8:
                    out.append(q)
                    if h: hall.add(q.wkb)
        return out, hall

    def work(self, real, halls):
        """One piece of work for each block between roads, and for each group of houses in the open country."""
        faces = list(polygonize(unary_union([l for l, _ in self.roads]))); inside, groups, closed = STRtree(faces), defaultdict(list), unary_union(faces)
        for p in real:
            k = inside.query(p.representative_point(), predicate="within"); groups[int(k[0]) if len(k) else -1].append(p)
        trees = {n: STRtree(getattr(self, n)) for n in ("plots", "ways", "blocks")}; spare = STRtree([p for _, p in self.spare]); lines = STRtree([l for l, _ in self.roads]); seed = 0
        for k, members in sorted(groups.items()):
            near = unary_union([p.buffer(REACH, quad_segs=2) for p in members]); tree = STRtree(members)
            if k >= 0 and faces[k].area < WHOLE: near = faces[k]
            if k < 0: near = near.difference(closed)     # blocks may not overlap: each puts walls along its own side of a lane
            for area in sorted((Polygon(g.exterior) for g in polygons(near)), key=lambda g: g.bounds):
                mine = [members[i] for i in sorted(tree.query(area, predicate="intersects"))]; seed += 1
                if k >= 0: area = max(polygons(area.intersection(faces[k])), key=lambda g: g.area)
                wide = area.buffer(12); lanes = unary_union([self.lanes[i] for i in self.lane_tree.query(wide, predicate="intersects")]).intersection(wide)
                roads = [(l, shop_share(r["cls"], l.distance(CENTRE) if r["cls"] in MAIN else area.distance(CENTRE), area.distance(self.bazaars)), r["cls"] in MAIN) for l, r in (self.roads[i] for i in lines.query(wide, predicate="intersects"))]
                things = {n: [getattr(self, n)[i] for i in sorted(t.query(wide, predicate="intersects"))] for n, t in trees.items()}
                yield seed, area, lanes, mine, things["plots"], things["ways"], things["blocks"], roads, self.signs, halls, [self.spare[i] for i in spare.query(area, predicate="intersects")]

    def tidy(self, houses, walls, shops):
        """Nothing loose may stand inside a wall, in a new shop or in the way through a gate."""
        tree, gone = STRtree([h["poly"].buffer(.25) for h in houses] + [LineString([w[:2], w[2:4]]).buffer(.4) for w in walls] + [lot([r[0], r[1], r[2]], 4, 7, .2) for _, r in shops]
                         + [LineString([w[:2], w[2:4]]).interpolate(w[5]).buffer(1.9) for w in walls if w[5]]), {}
        for kind, rows in self.inst.items():
            if not kind.startswith(("PROP_", "TREE_", "FLORA_")) or kind in ("PROP_BazaarRoof", "PROP_BazaarRoofB", "PROP_UtilityPole"): continue    # poles stand on the edge of the lane, in front of every wall
            reach = .3 if kind == "PROP_StreetLight" else .6 if kind.startswith("TREE_") else .9
            stay = [r for r in rows if not len(tree.query(Point(r[0], r[1]).buffer(reach), predicate="intersects"))]
            if len(stay) < len(rows): gone[kind.split("_", 1)[1]] = len(rows) - len(stay); self.inst[kind] = stay
        print("loose things that stood in the way:", gone)

    def furnish(self, things):
        """Trees and things in yards, chosen by each block; no animals close to a landmark."""
        marks, n = STRtree([self.landmark(k, r)[0] for k, rows in self.inst.items() if k.startswith("LANDMARK_") for r in rows]), Counter()
        for kind, row in things:
            if re.match("PROP_(Goat|Buffalo)", kind) and len(marks.query(Point(row[:2]).buffer(QUIET), predicate="intersects")): continue
            self.inst[kind].append(row); n[kind.split("_")[1]] += 1
        print("in yards:", dict(n))

    def fields(self, houses, things):
        """Crops leave the ground of houses and take the strips along country roads where invented houses stood."""
        water = [LineString(c["pts"]).buffer(c["width"] / 2 + 2) for c in self.city["canals"]] + [LineString(r["pts"]).buffer(4) for r in self.city["rails"]]
        stands = [*[h["poly"].buffer(4) for h in houses], *[l.buffer(r["width"] / 2 + (4 if r["surface"] == "asphalt" else 2)) for l, r in self.roads], *water, *[p.buffer(4) for p in self.plots], *[Point(r[:2]).buffer(3) for _, r in things], *self.courts, self.home]
        tree, old, crops = STRtree(stands), defaultdict(str), ("sugarcane", "cotton", "wheat", "banana", "sugarcane", "wheat")
        for f in self.city["fields"]: c = Polygon(f["poly"]).centroid; old[int(c.x // CELL), int(c.y // CELL)] = f["crop"]
        west, south, east, north = self.city["bounds"]; out = []

        def grow(x0, y0, x1, y1, crop, depth):
            part = box(x0, y0, x1, y1)
            if not len(tree.query(part, predicate="intersects")): out.append(dict(crop=crop, poly=[[round(x, 1), round(y, 1)] for x, y in ((x1, y0), (x1, y1), (x0, y1), (x0, y0))])); return
            if depth == 0: return
            xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
            for q in ((x0, y0, x1, ym - 1), (x0, ym + 1, x1, y1)) if y1 - y0 > x1 - x0 else ((x0, y0, xm - 1, y1), (xm + 1, y0, x1, y1)): grow(*q, crop, depth - 1)
        for i in range(int((east - west) // CELL) + 1):
            for j in range(int((north - south) // CELL) + 1):
                for x0, x1 in ((4, CELL / 2 - 2), (CELL / 2 + 2, CELL - 4)):
                    a, b, c, d = west + i * CELL + x0, south + j * CELL + 4, min(west + i * CELL + x1, east), min(south + (j + 1) * CELL - 4, north)
                    if c - a < 20 or d - b < 20 or Point((a + c) / 2, (b + d) / 2).distance(CENTRE) < TOWN: continue
                    crop = old.get((int((a + c) / 2 // CELL), int((b + d) / 2 // CELL))) or self.rng.choice(crops)
                    grow(a, b, c, d, crop, 4)
        print("fields:", len(self.city["fields"]), "->", len(out)); self.city["fields"] = out


def build(job):
    return Block(*job).run()


def main():
    city = json.loads(CITY.read_text(encoding="utf8"))
    if city.get("houses"):
        print("the real houses are already in place"); return
    town = Town(city); every, halls = town.outlines(); town.clear(every); real, hall = town.ground(every, halls)
    jobs = sorted(town.work(real, hall), key=lambda j: -len(j[3]))
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 2)) as pool: done = sorted(zip((j[0] for j in jobs), pool.map(build, jobs)), key=lambda d: d[0])
    houses, walls, shops, gone, things, notes = [], [], [], [], [], Counter()
    for _, (h, w, s, g, t, n) in done: houses += h; walls += w; shops += s; gone += g; things += t; notes.update(n)
    for kind in [k for k in town.inst if k.startswith("BLDG_Shop")]: town.inst[kind] = [r for r in town.inst[kind] if r not in gone]
    for model, row in shops: town.inst[f"BLDG_Shop_{model:02d}"].append(row)
    town.tidy(houses, walls, shops); town.furnish(things); town.fields(houses, things)
    city["houses"], city["yards"] = pack(houses), walls
    city["instances"] = {k: v for k, v in town.inst.items() if v}
    if "Microsoft" not in city["attribution"]: city["attribution"] += "; building outlines: Microsoft, CDLA Permissive 2.0"
    CITY.write_text(json.dumps(city, ensure_ascii=False, separators=(",", ":")), encoding="utf8", newline="\n")
    boxes = sum(len(collision(list(h["poly"].exterior.coords)[:-1])) for h in houses); walls_ = Counter(f for h in houses for f in h["face"])
    print(f"{len(every)} real outlines in {len(jobs)} blocks -> {len(houses)} houses, {boxes} collision boxes, {len(walls)} yard walls, {len(shops)} new shops, {len(gone)} opened for a yard; {dict(notes)}")
    print("walls: street %d, yard %d, plain %d, hidden %d" % tuple(walls_[k] for k in (1, 2, 0, 3)), "| size MB", round(CITY.stat().st_size / 1e6, 2))


if __name__ == "__main__": main()
