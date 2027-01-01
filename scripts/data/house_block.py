"""One block of houses between roads: turns traced outlines into houses, shops and yard walls that nobody can get stuck behind.

Blocks do not touch each other, so real_houses.py works on several at once. Metres, x east and y north.
"""
import math
import random

from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union
from shapely.strtree import STRtree

from outlines import FACES, GATE, body, lot, pieces, polygons, rounded, solid, split

STOREY, PARAPET = 3.2, .5
SLIT = 1.3                     # narrower gaps between houses are closed: people would get stuck in them
PASSAGE = 1.9                  # width of an alley that is cut to a yard nobody could reach
PERSON = .65                   # room that somebody needs on each side
ALLEY = 2.6                    # gaps narrower than this stay open: they lead to the houses behind
SHOP = 4, 7                    # width and depth of a shop model
LOW, TALL, HIGH = (1, 2, 3, 4), (5, 6, 7, 8), (9, 10)   # shop models with one, two and three storeys
LOOSE = 2.1                    # metres from a wall to the middle of a tree or a thing in a yard
#: What stands in yards, and how often.
YARD = [("TREE_Neem", 34), ("TREE_Acacia", 8), ("TREE_Palm", 7), ("PROP_Charpoy", 15), ("PROP_WaterDrums", 9), ("PROP_BrickPile", 9), ("PROP_Goat", 9), ("PROP_GoatLying", 6), ("PROP_Buffalo", 3)]
WIDE = ("PROP_Charpoy", "PROP_BrickPile", "PROP_Buffalo")
SIDE = dict(join_style="mitre")


class Block:
    """area: its ground. lanes: roads with their edges. real: outlines. plots: ground that is taken. ways: ground in front of doors that stays free.
    blocks: what stands on the plots. roads: (line, share of street walls with a shop, main road). signs: boards of invented shops.
    spare: (row, plot) of invented shops that may go when they are the last thing that closes a yard."""

    def __init__(self, seed, area, lanes, real, plots, ways, blocks, roads, signs, halls, spare):
        self.rng, self.area, self.lanes, self.real = random.Random(seed), area, lanes, real
        self.plots, self.ways, self.blocks, self.roads, self.signs, self.halls = list(plots), list(ways), list(blocks), roads, signs, halls
        self.main = unary_union([r[0] for r in roads if r[2]])
        self.spare, self.gone = list(spare), []
        self.shops, self.notes = [], dict(alleys=0, built=0, left=0, rooms=0)

    def run(self):
        houses = self.connect(self.open_shops(self.fill_slits(self.cut())))
        houses = [self.describe(rounded(self.smooth(p))) for p in houses]
        houses = [h for h in houses if h["poly"].is_valid and h["poly"].area > 5]
        self.faces(houses); walls = self.unlock(houses, self.yards(houses)); self.faces(houses)
        return houses, walls, self.shops, self.gone, self.furnish(houses, walls), self.notes

    def taken(self):
        return unary_union([self.lanes.buffer(.1), *self.plots, *self.ways])

    def cut(self):
        """Outlines without roads, shops and landmarks, divided into houses. They may overlap a little: the larger one wins."""
        taken = self.taken(); parts = []
        for p in self.real:
            for s in solid(p.difference(taken)):
                parts += [s] if p.wkb in self.halls else split(s)
        done = []
        for p in sorted(parts, key=lambda q: (-q.area, q.bounds)):
            over = [o for o in done if o.intersects(p)]
            done += [q for q in map(rounded, solid(p.difference(unary_union(over))) if over else [p]) if q.is_valid and q.area >= 9]
        return done

    def fill_slits(self, houses):
        """Houses in an old quarter stand wall to wall: the outlines were only traced a little too small."""
        if not houses: return houses
        everything = unary_union(houses + self.plots); r = SLIT / 2
        gaps = everything.buffer(r, **SIDE).buffer(-r, **SIDE).difference(everything.buffer(.005)).difference(self.taken())
        return self.give(houses, [g for g in polygons(gaps) if g.area > .05])

    def give(self, houses, parts):
        """Every piece of ground goes to the house that it touches most."""
        houses, tree = list(houses), STRtree(houses)
        for g in parts:
            wide = g.buffer(.03, **SIDE); near = [int(i) for i in tree.query(wide, predicate="intersects")]
            if not near: continue
            i = max(near, key=lambda k: wide.intersection(houses[k]).area)
            whole = houses[i].union(wide.difference(unary_union([houses[k] for k in near if k != i])))
            best = max(polygons(whole), key=lambda q: q.area, default=None)
            if best is not None: houses[i] = Polygon(best.exterior)
        return houses

    def street_walls(self, p):
        """Straight walls that look at a road close by: both ends, the way they look, and the road."""
        c = list(orient(p).simplify(.25).exterior.coords)
        for a, b in zip(c, c[1:]):
            n = math.dist(a, b)
            if n < SHOP[0] + .3: continue
            nx, ny = (b[1] - a[1]) / n, -(b[0] - a[0]) / n; m = Point((a[0] + b[0]) / 2 + nx * .2, (a[1] + b[1]) / 2 + ny * .2)
            if self.lanes.distance(m) > 2.4 or not self.lanes.intersects(LineString([m, (m.x + nx * 4, m.y + ny * 4)])): continue
            yield a, b, n, nx, ny, min(self.roads, key=lambda r: r[0].distance(m))

    def open_shops(self, houses):
        """Many houses along a street have shops in their front."""
        tree, lots = STRtree(houses), []
        fixed = unary_union([self.lanes, *self.plots]); last = -1
        for p in houses:
            for a, b, n, nx, ny, (_, share, main) in self.street_walls(p):
                if self.rng.random() > share: continue
                many = int((n - .2) / (SHOP[0] + .05)); many = many if main else min(many, self.rng.choice((1, 1, 2)))
                start = (n - many * (SHOP[0] + .05)) * self.rng.random(); turn = math.degrees(math.atan2(ny, nx)) + 90
                for k in range(many):
                    at = (start + (k + .5) * (SHOP[0] + .05)) / n
                    row = [round(a[0] + (b[0] - a[0]) * at, 1), round(a[1] + (b[1] - a[1]) * at, 1), round(turn % 360, 1), 1]
                    ground = lot(row, *SHOP); front = lot([row[0] + nx * .1, row[1] + ny * .1, row[2] + 180], SHOP[0], 2)
                    inside = sum(ground.intersection(houses[int(i)]).area for i in tree.query(ground))
                    if inside < .75 * ground.area or ground.intersection(fixed).area > .6 or front.intersection(unary_union(self.plots + lots)).area > .2: continue
                    if any(front.intersection(houses[int(i)]).area > .3 for i in tree.query(front)) or any(ground.intersection(q).area > .2 for q in lots): continue
                    last = self.rng.choice([s for s in self.signs if s != last]); model = self.rng.choice(self.rng.choices((LOW, TALL, HIGH), (35, 50, 15) if main else (68, 30, 2))[0])
                    lots.append(ground.buffer(.04, **SIDE)); self.ways.append(lot([row[0], row[1], row[2] + 180], SHOP[0], 3)); self.shops.append((model, [*row, last]))
        if not lots: return houses
        self.plots += lots; self.blocks += lots; shops = unary_union(lots)
        return [q for p in houses for q in (solid(p.difference(shops)) if p.intersects(shops) else [p])]

    def way_out(self, g, open_):
        """Shortest straight alley from a closed yard to open ground that does not run through a shop."""
        ways, from_, (x0, y0, x1, y1) = [LineString(nearest_points(g, open_))], [g.representative_point()], g.bounds
        from_ += [q for i in range(int((x1 - x0) // 9) + 1) for j in range(int((y1 - y0) // 9) + 1) if g.contains(q := Point(x0 + 4.5 + 9 * i, y0 + 4.5 + 9 * j))][:40]
        for c in from_:
            for k in range(32):
                ray = LineString([c, (c.x + 45 * math.cos(k * math.tau / 32), c.y + 45 * math.sin(k * math.tau / 32))]); hit = ray.intersection(open_)
                if not hit.is_empty: ways.append(LineString([c, nearest_points(c, hit)[1]]).difference(g))
        for w in sorted(ways, key=lambda q: q.length):
            if w.is_empty: continue
            alley = w.buffer(PASSAGE / 2, cap_style="square")
            if not any(alley.intersects(b) for b in self.blocks): return alley
        return self.open_gap(ways) if g.area > 40 else None

    def open_gap(self, ways):
        """An invented shop makes room for the way into a large yard that has no other."""
        for w in sorted((w for w in ways if not w.is_empty), key=lambda q: q.length):
            alley = w.buffer(PASSAGE / 2, cap_style="square"); hit = [(r, p) for r, p in self.spare if p.intersects(alley)]
            if len(hit) != 1 or any(alley.intersects(b) and not hit[0][1].contains(b.representative_point()) for b in self.blocks): continue
            row, plot = hit[0]; self.gone.append(row); self.spare.remove(hit[0]); self.plots = [p for p in self.plots if not p.equals(plot)]
            self.blocks = [b for b in self.blocks if not plot.contains(b.representative_point())]
            return alley
        return None

    def free(self, things):
        """Ground where the middle of a person can be, in connected pieces: those that lead out, and the others."""
        ground = polygons(self.area.buffer(3).difference(unary_union(things)).buffer(-PERSON))
        out = [g for g in ground if g.intersects(self.lanes) or not self.area.contains(g)]; ids = {id(g) for g in out}
        return out, [g for g in ground if id(g) not in ids and g.area > .01]

    def connect(self, houses):
        """Nobody may be trapped: every yard is reached from a lane, through an alley where there is no other way. Tiny ones are built over."""
        lost, taken = [], self.taken()
        for _ in range(6):
            out, lost = self.free([body(h) for h in houses] + self.blocks)
            if not lost or not out: break
            small, open_ = [], unary_union(out)
            for g in lost:
                way = self.way_out(g, open_)
                if way is None or g.area < 9 and not any(g.intersects(p) for p in self.plots + self.ways): small.append(g.buffer(PERSON + .02, **SIDE).difference(unary_union([*self.plots, taken]))); continue
                houses = [q for h in houses for q in (solid(h.difference(way)) if h.intersects(way) else [h])]; self.notes["alleys"] += 1
            houses = self.give(houses, [q for s in small for q in polygons(s)]); self.notes["built"] += len(small)
        self.notes["left"] += len(lost)
        return [max(parts, key=lambda q: q.area) for h in houses if (parts := [Polygon(q.exterior) for q in polygons(h.difference(self.lanes)) if q.area > 6])]

    def smooth(self, p):
        """Steps in a wall that nobody can see are left over from joining the pieces. Each would cost as much as a real wall."""
        for reach in (.3, .2, .1):
            q = p.simplify(reach)
            if q.is_valid and q.geom_type == "Polygon" and abs(q.area / p.area - 1) < .03 and q.distance(self.lanes) > 0 and not any(q.intersection(b).area > .05 for b in self.blocks if b.intersects(q)): return q
        return p

    def describe(self, p):
        """Height and look are invented: the outlines have none."""
        r, busy, hall = self.rng, not self.main.is_empty and p.distance(self.main) < 22, p.area > 420
        floors = 1 if hall else 1 + (r.random() < (0 if p.area < 26 else .72 if busy else .34)) + (busy and p.area > 60 and r.random() < .22)
        h = r.choice((5.2, 5.8, 6.6)) if hall else floors * STOREY + PARAPET + r.choice((-.4, -.2, 0, .1, .3)) - (.5 if p.area < 26 else 0)
        return dict(poly=p, floors=floors, h=round(h, 1), style=r.choices(range(5), (30, 0, 30, 0, 40) if hall else (38, 6, 26, 20, 10))[0], tint=r.randint(0, 59))

    def faces(self, houses):
        """What every wall looks at decides whether it gets a door, windows or nothing at all."""
        polys = [h["poly"] for h in houses]; everything = polys + self.plots; tree = STRtree(everything)
        for i, h in enumerate(houses):
            c = list(h["poly"].exterior.coords)
            h["face"] = [FACES[self.face(a, b, i, h["h"], houses, everything, tree)] for a, b in zip(c, c[1:])]

    def face(self, a, b, i, height, houses, everything, tree):
        n = math.dist(a, b); nx, ny = (b[1] - a[1]) / n, -(b[0] - a[0]) / n
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)

        def hit(reach):
            ray = LineString([(m[0] + nx * .05, m[1] + ny * .05), (m[0] + nx * reach, m[1] + ny * reach)])
            return any(j != i for j in tree.query(ray, predicate="intersects"))
        strip = LineString([(a[0] + nx * .15, a[1] + ny * .15), (b[0] + nx * .15, b[1] + ny * .15)])
        if any(j != i and j < len(houses) and houses[j]["h"] >= height and everything[j].intersection(strip).length > n * .97 for j in tree.query(strip, predicate="intersects")): return "hidden"
        if hit(1.6) or n < 1.5: return "plain"
        out = LineString([m, (m[0] + nx * 4, m[1] + ny * 4)])
        return "street" if self.lanes.distance(Point(m[0] + nx * .2, m[1] + ny * .2)) < 3.4 and not hit(3.4) and self.lanes.intersects(out) else "yard"

    def yards(self, houses):
        """Walls close the open sides of yards along the lanes; wide pieces get a gate."""
        if not houses: return []
        built = unary_union([h["poly"] for h in houses]); near = unary_union([built.buffer(.3), *[p.buffer(.2) for p in self.plots], *self.ways]); out = []   # shops stay open to the lane
        for block in polygons(self.area.buffer(-1).difference(self.lanes)):
            edge = block.exterior.simplify(.3).intersection(self.lanes.buffer(.3)).difference(near)
            for g in getattr(edge, "geoms", [edge]):
                if g.geom_type != "LineString" or g.length < ALLEY or g.length > 26: continue
                pts = list(g.coords)
                for a, b in zip(pts, pts[1:]):
                    n = math.dist(a, b)
                    if n < .8 or built.distance(Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) > 9: continue
                    if n > 1.2 and not LineString([a, b]).parallel_offset(.5, "left").intersects(block): a, b = b, a          # the yard lies on the left
                    gate = round(GATE / 2 + .5 + self.rng.random() * (n - GATE - 1), 1) if n > GATE + 1.1 else 0
                    out.append([*(round(v, 2) for v in (*a, *b)), self.rng.choice((1.9, 2.1, 2.3, 2.5)), gate, self.rng.randint(0, 59)])
        return out

    def furnish(self, houses, walls):
        """Trees and things of everyday life in yards and on open plots. Somebody can always walk around them."""
        if not houses: return []
        solid_ = unary_union([*[h["poly"] for h in houses], *self.blocks, *[p for w in walls for p in pieces(w)]])
        room = self.area.buffer(-.5).difference(unary_union([solid_.buffer(LOOSE, quad_segs=2), self.lanes.buffer(.9), *self.ways])); out = []
        for g in sorted((q for q in polygons(room) if q.area > .6), key=lambda q: q.bounds):
            x0, y0, x1, y1 = g.bounds; here, most = [], min(8, int(g.area / 260 + .35 + .5 * self.rng.random()))
            for _ in range(most * 4):
                p = Point(x0 + self.rng.random() * (x1 - x0), y0 + self.rng.random() * (y1 - y0))
                kind = self.rng.choices([k for k, _ in YARD], [n for _, n in YARD])[0]; tree = kind.startswith("TREE")
                if len(here) >= most or not g.contains(p) or any(p.distance(q) < 5 for q in here) or kind in WIDE and p.distance(solid_) < LOOSE + .6: continue
                here.append(p)
                out.append((kind, [round(p.x, 1), round(p.y, 1), round(self.rng.uniform(0, 360), 1), round(self.rng.uniform(.75, 1.15), 2) if tree else 1, 0 if tree else self.rng.randint(0, 7)]))
        return out

    def unlock(self, houses, walls):
        """A wall without a gate goes when it is the last thing that closes a yard. What stays closed on all sides becomes a store room."""
        stands = unary_union([body(h["poly"]) for h in houses] + self.blocks)
        while True:
            _, lost = self.free([stands, *[p for w in walls for p in pieces(w)]])
            wide = [g.buffer(PERSON + .25) for g in lost]
            shut = [w for w in walls if not w[5] and any(g.intersects(LineString([w[:2], w[2:4]])) for g in wide)]
            if not shut: break
            walls = [w for w in walls if w not in shut]
        taken = unary_union([stands, self.taken()])
        for g in wide:
            for q in polygons(g.buffer(.3, **SIDE).difference(taken).buffer(-.1).buffer(.08, **SIDE)):
                q = rounded(q.simplify(.05))
                if q.is_valid and q.area > 1: houses.append(dict(poly=q, floors=1, h=round(2.4 + .3 * self.rng.random(), 1), style=0, tint=self.rng.randint(0, 59))); self.notes["rooms"] += 1
        return walls
