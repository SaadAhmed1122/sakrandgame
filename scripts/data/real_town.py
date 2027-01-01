"""Puts the real shops and offices of shops.txt at their real positions, after the invented town around them was generated.

A real shop takes over an invented shop front when one stands within a few metres; otherwise it gets its own lot on the nearest
kerb and the invented buildings on that lot go. The rest of the town does not change.
"""
import math, sys
from shapely.geometry import Point, box
from shapely.strtree import STRtree
from shapely import affinity
from register import load

TAKE_OVER = 9.0
# width, depth, how far the real position may be from the kerb lot
# Shop fronts that suit the trade: 2, 4, 5 and 9 are open with a lit counter, 12 is a workshop, 6, 8 and 10 have a floor above.
FRONTS = {"grocery": (5, 2, 4, 9), "food": (5, 2, 9), "clothes": (9, 2, 6, 8), "mobile": (9, 5, 10), "medical": (9, 2, 10), "clinic": (10, 9), "market": (4, 2, 9), "workshop": (12, 4), "school": (10, 8), "office": (10, 8), "bank": (10,), "hall": (10,)}
LOT = {"": (4.0, 7.0, 100), "LANDMARK_Bank": (14, 14, 90), "LANDMARK_Office": (22, 18, 130), "LANDMARK_School": (36, 30, 160),
       "LANDMARK_GreenMosque": (30, 28, 90), "LANDMARK_Mosque": (28, 26, 120), "LANDMARK_FuelStation": (34, 28, 130),
       "LANDMARK_AlSafe": (22, 18, 90), "LANDMARK_PoliceStation": (26, 22, 130), "LANDMARK_WhiteRose": (26, 24, 160), "LANDMARK_BusTerminal": (34, 28, 160), "LANDMARK_TownCommitteeGate": (10, 5, 90)}


class Town:
    def __init__(self, inst, roads, solid, blocked, bounds, to_xy, used):
        self.inst, self.blocked, self.bounds, self.xy, self.used = inst, list(blocked), bounds, to_xy, used
        self.roads = [r for r in roads if r["cls"] not in ("track", "trunk_link", "primary_link") and not r["bridge"] and max(r["z"]) < .05]
        self.tree = STRtree([r["line"] for r in self.roads])
        self.solid = [g for s in solid for g in getattr(s, "geoms", [s])]; self.stree = STRtree(self.solid)
        self.lots, self.holes = [], []

    def nearest_road(self, p):
        r = self.roads[self.tree.nearest(p)]
        return r, r["line"].interpolate(r["line"].project(p))

    def lot_at(self, r, s, side, w, d, gap=0.0):
        ln = r["line"]; m = ln.interpolate(s); q, q0 = ln.interpolate(min(ln.length, s + .5)), ln.interpolate(max(0, s - .5))
        a = math.atan2(q.y - q0.y, q.x - q0.x); nx, ny = -math.sin(a) * side, math.cos(a) * side
        off = r["width"] / 2 + (2.6 if r["surface"] == "asphalt" else .7) + (4 if r["cls"] == "trunk" else 0) + gap
        fx, fy = m.x + nx * off, m.y + ny * off; th = math.degrees(math.atan2(-ny, -nx)) + 90
        return fx, fy, th % 360, affinity.translate(affinity.rotate(box(-w / 2 + .05, .05, w / 2 - .05, d), th, origin=(0, 0)), fx, fy)

    def clear(self, lot):
        return self.bounds.contains(lot) and not any(self.solid[i].intersects(lot) for i in self.stree.query(lot)) and not any(lot.intersects(b) for b in self.blocked)

    def find(self, x, y, w, d, reach):
        """The clear lot whose middle comes closest to the real position; a shop is measured at its door."""
        best, here, gap = None, Point(x, y), .4 if d > 8 else 0
        for i in self.tree.query(here.buffer(reach)):
            r = self.roads[i]; ln = r["line"]; at = ln.project(here)
            for k in range(int(reach // 2) * 2 + 1):
                s = at + (k + 1) // 2 * 2 * (1 if k % 2 else -1)
                if not w / 2 <= s <= ln.length - w / 2: continue
                for side in (1, -1):
                    fx, fy, th, lot = self.lot_at(r, s, side, w, d, gap)
                    far = math.dist((x, y), (lot.centroid.x, lot.centroid.y) if d > 8 else (fx, fy))
                    if far < reach and (best is None or far < best[0]) and self.clear(lot): best = (far, fx, fy, th, lot)
        return best

    def raze(self, lot):
        gone = 0
        for k in self.inst:
            if not k.startswith("BLDG_"): continue
            w, d = (4.0, 7.0) if "Shop" in k else (9.0, 10.0); keep = []
            for row in self.inst[k]:
                if math.dist(row[:2], (lot.centroid.x, lot.centroid.y)) < 40 and lot.intersects(affinity.translate(affinity.rotate(box(-w / 2 + .1, .1, w / 2 - .1, d - .1), row[2], origin=(0, 0)), row[0], row[1])):
                    gone += 1; self.holes.append(row[:3])
                else: keep.append(row)
            self.inst[k] = keep
        return gone

    def build(self, asset, x, y, sign=0):
        w, d, reach = LOT[asset]; best = self.find(x, y, w, d, reach)
        if not best: return None
        far, fx, fy, th, lot = best; self.raze(lot)
        row = [round(fx, 1), round(fy, 1), round(th % 360, 1), 1, sign]
        self.inst[asset or "BLDG_Shop_%02d" % (1 + sign % 10)].append(row); self.used.add(id(row))
        self.blocked.append(lot.buffer(.02)); self.lots.append(lot)
        return far, row

    def shop(self, x, y, sign):
        near = [r for k, rs in self.inst.items() if k.startswith("BLDG_Shop") for r in rs if id(r) not in self.used and math.dist(r[:2], (x, y)) < TAKE_OVER]
        if not near: return self.build("", x, y, sign)
        row = min(near, key=lambda r: math.dist(r[:2], (x, y))); row[4] = sign; self.used.add(id(row))
        f = math.radians(row[2] + 90)
        self.blocked.append(affinity.translate(affinity.rotate(box(-1.9, .1, 1.9, 6.9), row[2], origin=(0, 0)), row[0], row[1]))
        return math.dist(row[:2], (x, y)), row

    def dress(self, row, kind, n):
        """Swap the front of a real shop for one that suits its trade; the lot stays the same."""
        fronts = FRONTS.get(kind)
        if not fronts: return
        for k, rs in self.inst.items():
            if k.startswith("BLDG_Shop") and any(x is row for x in rs):
                rs[:] = [x for x in rs if x is not row]; break
        self.inst["BLDG_Shop_%02d" % fronts[n % len(fronts)]].append(row)

    def fill_holes(self, signs):
        """A house gave way to a narrower shop: other shops close the gap in the street front."""
        n = 0
        for x, y, _ in self.holes:
            best = self.find(x, y, 4.0, 7.0, 9)
            if best and not self.touches(best[4]):
                _, fx, fy, th, lot = best; self.inst["BLDG_Shop_%02d" % (1 + n % 12)].append([round(fx, 1), round(fy, 1), round(th, 1), 1, signs[n % len(signs)]]); self.blocked.append(lot); self.lots.append(lot); n += 1
        return n

    def touches(self, lot):
        c = lot.centroid
        for k, rs in self.inst.items():
            if not k.startswith("BLDG_"): continue
            w, d = (4.0, 7.0) if "Shop" in k else (9.0, 10.0)
            for r in rs:
                if math.dist(r[:2], (c.x, c.y)) < 16 and lot.intersects(affinity.translate(affinity.rotate(box(-w / 2 + .1, .1, w / 2 - .1, d - .1), r[2], origin=(0, 0)), r[0], r[1])): return True
        return False

    def place(self, e, row):
        """Shops are entered from the kerb, so their point is a step in front of the door."""
        a = math.radians(row[2] - 90); step = 0 if e["asset"] else .9
        x, y = row[0] + math.cos(a) * step, row[1] + math.sin(a) * step; _, q = self.nearest_road(Point(row[0], row[1]))
        return dict(id=e["id"], name=e["name"], name_ur=e["name_ur"], name_sd=e["name_sd"], x=round(x, 1), y=round(y, 1), kind=e["kind"], **({"sign": e["sign"]} if "sign" in e else {}), rot=row[2], road=[round(q.x, 1), round(q.y, 1)])


def settle(town, moves, places):
    """Landmarks first (they need the most room), then the shops in the order of the file. Returns the shop list for city.json."""
    for pid, (asset, x, y) in moves.items():
        p = next(p for p in places if p["id"] == pid); got = town.build(asset, x, y)
        if not got: sys.exit(f"no lot for {pid}")
        p.update({k: v for k, v in town.place(dict(id=pid, kind=p["kind"], asset=asset, name=p["name"], name_ur=p["name_ur"], name_sd=p["name_sd"]), got[1]).items()})
        print(f"moved {pid}: {got[0]:.0f} m from its real position")
    out, off, lost = {}, [], []
    entries = load()
    for e in sorted(entries, key=lambda e: not e["asset"]):
        x, y = town.xy(e["lat"], e["lon"])
        got = town.build(e["asset"], x, y, e["sign"]) if e["asset"] else town.shop(x, y, e["sign"])
        if not got: lost.append(e["id"]); continue
        if not e["asset"]: town.dress(got[1], e["kind"], len(off))
        off.append((round(got[0]), e["id"])); out[e["id"]] = town.place(e, got[1])
    print("filled gaps", town.fill_holes([10, 11, 25, 26, 32, 33, 39, 46, 47, 51, 54, 58, 59, 60]))
    off.sort(reverse=True); print(f"real places {len(out)}, median {off[len(off) // 2][0]} m off, furthest {off[:8]}")
    if lost: sys.exit(f"no room for {lost}")
    return [out[e["id"]] for e in entries]
