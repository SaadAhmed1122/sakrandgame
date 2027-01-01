"""Main Road as it is: two carriageways with a low concrete divider between them, lattice pylons on it and carts along it. See docs/DECISIONS.md, D85.

OpenStreetMap has both carriageways, but so close together that they overlap. Here they get their real width and distance.
The town around them was generated before, so nothing else on the map moves.
"""
import math
import random

from shapely.geometry import LineString, Point
from shapely.ops import substring

WIDTH, GAP = 6.8, .4                  # metres: a carriageway, and the divider between the two
HALF = (WIDTH + GAP) / 2              # from the middle of the street to the middle of a carriageway
APRON = 2.5                           # metres between the road and the shop fronts
TAPER = 25                            # metres over which the carriageways come together at both ends of the street
#: Real points, latitude and longitude, seen in street pictures of August 2026.
CHOWK = (26.13602, 68.27327)          # the middle of Cinema Chowk, without a divider
END = (26.1434, 68.2665)              # the divider ends here
STRIPED = ((26.1322, 68.2766), (26.1295, 68.2788))   # black and yellow paint is left on it
WHITE = (26.1397, 68.2714)            # painted white from here to its end
MARKET = ((26.1364, 68.2732), (26.1391, 68.2723))    # carts stand along both sides of it
OPEN_CHOWK, LONGEST = 30, 120         # half the length of the open square; metres without a gap at most
LINK = 6                              # width of the crossing in a gap that has no side street
PYLON, CART = 45, 10.5                # metres from one to the next


def _pair(roads):
    """Both carriageways: the second one starts where the first one ends, and the other way round."""
    for m in roads:
        if m["name"] != "Main Road" or not m["oneway"]: continue
        a, b = m["line"].coords[0], m["line"].coords[-1]
        for h in roads:
            if h is not m and h["oneway"] and h["cls"] == m["cls"] and math.dist(h["line"].coords[0], b) < .5 and math.dist(h["line"].coords[-1], a) < .5: return m, h
    raise SystemExit("Main Road has no second carriageway")


def _side(line, s, off):
    """A point beside the line: `off` metres to the left. At a bend it keeps its distance from both stretches."""
    p, a, b = line.interpolate(s), line.interpolate(max(0, s - .4)), line.interpolate(min(line.length, s + .4))
    before, after = math.atan2(p.y - a.y, p.x - a.x) if s > .4 else None, math.atan2(b.y - p.y, b.x - p.x) if s < line.length - .4 else None
    before, after = after if before is None else before, before if after is None else after
    turn = math.atan2(math.sin(after - before), math.cos(after - before)) / 2; t = before + turn; k = off / max(.8, math.cos(turn))
    return (p.x - math.sin(t) * k, p.y + math.cos(t) * k)


class MainRoad:
    def __init__(self, roads, to_xy):
        self.roads, self.xy = roads, to_xy
        self.m, self.h = _pair(roads)
        near = lambda p, ln: ln.interpolate(ln.project(Point(p)))
        old = list(self.m["line"].coords)
        self.middle = LineString([((p[0] + q.x) / 2, (p[1] + q.y) / 2) for p in old for q in [near(p, self.h["line"])]])
        self._move(old)
        self.links = self._links()
        self.dividers = self._dividers()

    def at(self, place): return self.middle.project(Point(self.xy(*place)))

    def _move(self, old):
        """New lines for both carriageways. Side streets keep their junctions: every shared corner moves along."""
        L = self.middle.length; off = lambda s: HALF * min(1, s / TAPER, (L - s) / TAPER)
        corner = {}
        stations = [self.middle.project(Point(p)) for p in self.middle.coords]
        for p, s in zip(old, stations): corner[p] = _side(self.middle, s, off(s))
        shared = {p for r in self.roads if r is not self.h for p in r["line"].coords}
        twin = {}
        for q in self.h["line"].coords:
            if q not in shared or q in corner: continue
            s = self.middle.project(Point(q)); corner[q] = _side(self.middle, s, -off(s)); twin[s] = corner[q]
        # The second carriageway has a corner beside each corner of the first one, and one at each junction of its own.
        full = [s for s in (TAPER, L - TAPER) if all(abs(s - t) > 1 for t in stations)]     # here both have their whole distance
        for s in stations + full:
            if all(abs(s - t) > 3 for t in twin): twin[s] = _side(self.middle, s, -off(s))
        self.m["line"] = LineString([p for _, p in sorted([(s, corner[p]) for s, p in zip(stations, old)] + [(s, _side(self.middle, s, HALF)) for s in full])])
        self.h["line"] = LineString([twin[s] for s in sorted(twin, reverse=True)])
        ends = (corner[old[0]], corner[old[-1]])
        self.h["line"] = LineString([ends[1], *[p for p in self.h["line"].coords if min(math.dist(p, e) for e in ends) > 1], ends[0]])
        for r in self.roads:
            if r in (self.m, self.h): continue
            pts = list(r["line"].coords)
            if any(p in corner for p in pts): r["line"] = LineString([corner.get(p, p) for p in pts])
        for r in (self.m, self.h): r.update(width=WIDTH, divided=True, name="Main Road")

    def _crossings(self):
        """Where a road leads from one carriageway to the other: metres along the street, and how wide it is."""
        out = []
        for r in self.roads:
            if r in (self.m, self.h): continue
            g = r["line"].intersection(self.middle)
            for p in getattr(g, "geoms", [g]):
                if p.geom_type == "Point": out.append((self.middle.project(p), r["width"]))
        return sorted(out)

    def _links(self):
        """More ways across where the divider would be longer than LONGEST, best of all at a side street."""
        last, first = self.at(END), TAPER; stops = [first, *[s for s, _ in self._crossings() if first < s < last], last]; made = []
        sides = {self.middle.project(Point(p)) for r in self.roads if r not in (self.m, self.h) for p in r["line"].coords if Point(p).distance(self.m["line"]) < .1}
        corners = [self.m["line"].coords[i] for i in range(len(self.m["line"].coords))]
        for a, b in zip(stops, stops[1:]):
            n = math.ceil((b - a) / LONGEST)
            for i in range(1, n):
                want = a + (b - a) * i / n; near = [s for s in sides if abs(s - want) < 28]; s = min(near, key=lambda t: abs(t - want)) if near else want
                made.append(self._link(s, corners))
        return made

    def _link(self, s, corners):
        p = next((c for c in corners if abs(self.middle.project(Point(c)) - s) < .6), _side(self.middle, s, HALF)); q = None
        for r, side in ((self.m, 1), (self.h, -1)):
            at = p if side > 0 else _side(self.middle, s, -HALF); pts = list(r["line"].coords); near = min(pts, key=lambda c: math.dist(c, at))
            if math.dist(near, at) < 3: at = near
            else:
                k = next(i for i in range(1, len(pts)) if r["line"].project(Point(pts[i])) > r["line"].project(Point(at))); pts.insert(k, at); r["line"] = LineString(pts)
            p, q = (at, q) if side > 0 else (p, at)
        self.roads.append(dict(name="Main Road", cls="service", width=LINK, surface="asphalt", oneway=False, bridge=False, line=LineString([p, q])))
        return self.middle.project(Point(p))

    def _dividers(self):
        """Straight pieces of the divider: both ends, and its paint: 0 bare, 1 black and yellow, 2 white."""
        c = self.at(CHOWK); gaps = [(c - OPEN_CHOWK, c + OPEN_CHOWK)] + [(s - w / 2 - 2.2, s + w / 2 + 2.2) for s, w in self._crossings()]
        a, b, white = *sorted(map(self.at, STRIPED)), self.at(WHITE); cuts = [a, b, white]; out, s, last = [], TAPER + 4, self.at(END)
        free = []
        for g0, g1 in sorted(gaps):
            if g0 > s: free.append((s, min(g0, last)))
            s = max(s, g1)
            if s >= last: break
        if s < last: free.append((s, last))
        for s0, s1 in free:
            marks = [s0, *[k for k in cuts if s0 < k < s1], s1]
            for u, v in zip(marks, marks[1:]):
                if v - u < 3: continue
                mid = (u + v) / 2; paint = 1 if a < mid < b else 2 if mid > white else 0
                pts = list(substring(self.middle, u, v).simplify(.04).coords)
                out += [[round(k, 2) for k in (*p, *q)] + [paint] for p, q in zip(pts, pts[1:]) if math.dist(p, q) > .2]
        self.free = free
        return out

    def make_room(self, inst, shops):
        """Where the street became wider, the rows of shops step back a little, each real shop together with its door."""
        n = 0
        for kind, rows in inst.items():
            if not kind.startswith("BLDG_"): continue
            for r in rows:
                p = Point(r[:2]); ln = min((self.m["line"], self.h["line"]), key=p.distance); q = ln.interpolate(ln.project(p)); d = p.distance(q); lack = WIDTH / 2 + APRON - d
                a = math.radians(r[2] - 90); faces = ((q.x - p.x) * math.cos(a) + (q.y - p.y) * math.sin(a)) / (d or 1)
                if not (0 < lack < 3 and faces > .85): continue
                was = r[:2]; r[0], r[1] = round(r[0] - math.cos(a) * lack, 1), round(r[1] - math.sin(a) * lack, 1); n += 1
                for s in shops:
                    if math.dist((s["x"], s["y"]), was) < 1.1 and s["rot"] == r[2]: s["x"], s["y"] = round(s["x"] + r[0] - was[0], 1), round(s["y"] + r[1] - was[1], 1)
        return n

    def rejoin(self, places):
        """Places along the street get their point on the new carriageway beside them."""
        for p in places:
            if self.middle.distance(Point(p["road"])) > 8: continue
            here = Point(p["x"], p["y"]); q = min((r["line"].interpolate(r["line"].project(here)) for r in self.roads if r["cls"] not in ("track", "service")), key=here.distance)
            p["road"] = [round(q.x, 1), round(q.y, 1)]

    def beside_divider(self, x, y): return any(u - 4 < self.middle.project(Point(x, y)) < v + 4 for u, v in self.free) and self.middle.distance(Point(x, y)) < 14

    def free_gate(self, gate, inst, wires):
        """Nothing stands in the entrance of the Town Committee: poles move beside its towers, with their wires."""
        x, y, rot = gate[:3]; a = math.radians(rot); ux, uy = math.cos(a), math.sin(a)
        for k, rows in inst.items():
            if not k.startswith(("PROP_", "TREE_")): continue
            for r in list(rows):
                u, v = (r[0] - x) * ux + (r[1] - y) * uy, (r[0] - x) * uy - (r[1] - y) * ux
                if abs(u) > 5.2 or not -30 < v < 7: continue
                if k not in ("PROP_UtilityPole", "PROP_StreetLight"): rows.remove(r); continue
                d = (5.6 if u > 0 else -5.6) - u; was = r[:2]; r[0], r[1] = round(r[0] + d * ux, 1), round(r[1] + d * uy, 1)
                for w in wires:
                    for p in w:
                        if p == was: p[0], p[1] = r[:2]

    def dress_chowk(self, put, off_road, built):
        """Cinema Chowk: rickshaws wait and large trees give shade around the open square."""
        cx, cy = self.xy(*CHOWK); n = 0
        for k in range(24):
            a = k * math.tau / 24
            for d in (13, 16, 19, 22, 25):
                x, y = cx + math.cos(a) * d, cy + math.sin(a) * d; here = Point(x, y)
                if n % 2 == 0 and k % 3 == 0 and off_road(x, y, .9) and not built(here.buffer(1.3)): put("TREE_Neem", x, y, k * 40, 1.15 + .1 * (k % 3)); n += 1; break
                if n % 2 and off_road(x, y, 1.3) and not built(here.buffer(2.4)):
                    r = min(self.roads, key=lambda r: r["line"].distance(here))["line"]; q = r.interpolate(r.project(here)); put("PROP_QingqiRow", x, y, math.degrees(math.atan2(q.y - y, q.x - x)) + 90); n += 1; break
        return n

    def dress(self, put, wires):
        """Pylons that carry the power line, and in the market stretch the carts. Has its own random numbers, so that nothing else on the map moves."""
        rng, chain, carts = random.Random(85), [], 0
        turn = lambda s: math.degrees(math.atan2(self.middle.interpolate(s + 1).y - self.middle.interpolate(s).y, self.middle.interpolate(s + 1).x - self.middle.interpolate(s).x))
        stood = -1e9
        for u, v in self.free:
            s = max(u + 2, stood + PYLON)
            while s < v - 2:
                p = self.middle.interpolate(s); put("PROP_LatticePylon", p.x, p.y, turn(s) + 90)
                if chain and s - stood > 110: wires.append(chain); chain = []
                chain.append([round(p.x, 1), round(p.y, 1)]); stood = s; s += PYLON
        if len(chain) > 1: wires.append(chain)
        a, b = sorted(map(self.at, MARKET))
        for side in (1, -1):
            for u, v in self.free:
                s = max(u, a) + 2.5 + rng.uniform(0, 3)
                while s < min(v, b) - 2.5:
                    x, y = _side(self.middle, s, side * (GAP / 2 + .6))
                    put(rng.choices(["PROP_VegCart", "PROP_Handcart", "PROP_FruitStall"], [5, 3, 2])[0], x, y, turn(s) + (180 if side > 0 else 0), 1, rng.randint(0, 7)); carts += 1
                    s += CART * rng.uniform(.75, 1.35)
        return carts
