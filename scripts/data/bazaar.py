"""The roofed bazaar in the middle of the town: closed rows of shops that differ from each other, stalls on bare walls, cloth roofs and carts."""
import math
import random
import re
from pathlib import Path

from shapely import affinity
from shapely.geometry import Point, box
from shapely.strtree import STRtree

LANES = (76, 659, 653, 75, 73)       # road numbers: Shahi Bazaar and the cloth and shoe lanes that cross it
AREA = (-60, 72, 40, 258)            # west, east, south, north
GOODS = Path(__file__).resolve().parents[2] / "src/data/shopGoods.ts"
OPEN = (1, 2, 4, 5, 6, 8, 9, 10, 1, 2, 5, 6, 9, 7, 11, 3)   # shop models of the lanes; those named twice are more common. 3 is a closed store
CABIN = ("general", "sweets", "mobiles", "food")           # what a small cabin sells
STALL = (3.4, .56)                   # width and depth of PROP_WallStall
SETBACK = (.36, .66, .96, 1.26, 1.56, 1.86, 2.16, 2.46)   # how far the middle of a stall may stand from the edge of the lane: walls differ


def trades():
    """Trade of every invented signboard, and the number of each trade: both are kept in the game's own table."""
    s = GOODS.read_text(encoding="utf8")
    order = re.findall(r"'(\w+)'", s[s.index("TRADES = ["):s.index("] as const")])
    signs = re.findall(r"'(\w+)'", s[s.index("INVENTED: readonly Trade[] = ["):s.index("/** Boards of the first list")])
    assert len(signs) == 64 and set(signs) <= set(order), "the table in shopGoods.ts has changed"
    return signs, order


def steps(a, b, by=.3):
    while a < b:
        yield a
        a += by


def inside(x, y):
    return AREA[0] <= x <= AREA[1] and AREA[2] <= y <= AREA[3]


def lot(x, y, rot, w, d, y0=0.0):
    return affinity.translate(affinity.rotate(box(-w / 2, y0, w / 2, y0 + d), rot, origin=(0, 0)), x, y)


def fill_lanes(town, roads, signs):
    """Shops close every hole in the rows that is wide enough."""
    n = 0
    for i in LANES:
        r = roads[i]; s = 2.0
        while s < r["line"].length - 2:
            for side in (1, -1):
                x, y, th, plot = town.lot_at(r, s, side, 4.0, 7.0)
                if inside(x, y) and town.clear(plot) and not town.touches(plot):
                    town.inst["BLDG_Shop_01"].append([round(x, 1), round(y, 1), round(th, 1), 1, signs[n % len(signs)]]); town.blocked.append(plot.buffer(-.02)); town.lots.append(plot); n += 1
            s += .5
    print("bazaar: new shops in the lanes", n)


def vary(inst, roads, used, signs):
    """No two neighbours with the same front or trade, no board twice within sight. Real shops keep what they have."""
    rng, (trade, _) = random.Random(82), trades()
    lanes = [roads[i]["line"] for i in LANES]
    rows = [(k, r) for k, rs in inst.items() if k.startswith("BLDG_Shop") for r in rs]
    here = [(k, r) for k, r in rows if inside(r[0], r[1]) and min(ln.distance(Point(r[0], r[1])) for ln in lanes) < 6]
    done = [(int(k[-2:]), r) for k, r in here if id(r) in used]
    for k, r in sorted(((k, r) for k, r in here if id(r) not in used), key=lambda e: (e[1][0] // 12, e[1][1], e[1][0])):
        near = [(m, o, math.dist(o[:2], r[:2])) for m, o in done]; close = [(m, o) for m, o, d in near if d < 9]
        model = min(rng.sample(OPEN, len(OPEN)), key=lambda m: sum(m == o for o, _ in close))
        def cost(v):
            t = trade[v]; again = sum(3 for _, o, d in near if o[4] == v and d < 45) + sum(2 for _, o in close if o[4] < 64 and trade[o[4]] == t)
            return again + (9 if model == 11 and t not in CABIN else 0) + (1 if t == "office" else 0)
        r[4] = min(rng.sample(signs, len(signs)), key=cost)
        inst[k] = [o for o in inst[k] if o is not r]; inst[f"BLDG_Shop_{model:02d}"].append(r); done.append((model, r))
    tools = [v for v in signs if trade[v] == "hardware"]    # an open workshop sells no sweets, anywhere in the town
    for r in inst["BLDG_Shop_12"]:
        if id(r) not in used: r[4] = tools[int(abs(r[0]) * 7 + abs(r[1]) * 3) % len(tools)]
    print("bazaar: shops told apart", len(done))


def wall_stalls(roads, inst, put, off_road):
    """The side walls of corner houses face the lanes: narrow stalls lean against them."""
    size = lambda k: (4.0, 7.0) if "Shop" in k else (9.0, 10.0)
    walls = [lot(*r[:3], *size(k)) for k, rs in inst.items() if k.startswith("BLDG_") for r in rs if AREA[0] - 15 < r[0] < AREA[1] + 15 and AREA[2] - 15 < r[1] < AREA[3] + 15]
    tree, taken, n, (w, d) = STRtree(walls), [], 0, STALL
    hit = lambda g: any(walls[j].intersects(g) for j in tree.query(g))
    _, order = trades(); kinds = [order.index(t) for t in ("garments", "shoes", "cosmetics", "crockery", "ajrak", "books", "mobiles", "cloth", "general", "spices")]
    for i in LANES:
        r = roads[i]
        for back, s in ((b, k) for b in SETBACK for k in steps(1.8, r["line"].length - 1.8)):
            p, q = r["line"].interpolate(s), r["line"].interpolate(s + .3); a = math.atan2(q.y - p.y, q.x - p.x); half = r["width"] / 2 + back
            for side in (1, -1):
                nx, ny = -math.sin(a) * side, math.cos(a) * side; x, y = p.x + nx * half, p.y + ny * half; th = math.degrees(math.atan2(-ny, -nx)) + 90
                if not inside(x, y): continue
                own, behind = lot(x, y, th, w, d, -d / 2), [lot(x + (u * math.cos(a)), y + (u * math.sin(a)), th, .3, .42, d / 2) for u in (-1.45, 0, 1.45)]
                ends = [(x + u * math.cos(a), y + u * math.sin(a)) for u in (-w / 2, w / 2)]
                if hit(own) or not all(hit(b) for b in behind) or any(own.distance(t) < .5 for t in taken) or not all(off_road(*e, .04) for e in ends): continue
                if any(facing(walls[j], x, y) for j in tree.query(own.buffer(1.2))): continue
                put("PROP_WallStall", x, y, th, 1, kinds[n % len(kinds)]); taken.append(own); n += 1
    print("bazaar: stalls on bare walls", n)


def facing(house, x, y):
    """Does the point lie in front of this house, where its door is? The first side of every lot is its front."""
    (ax, ay), (bx, by), (cx, cy), *_ = sorted_front(house)
    ex, ey = bx - ax, by - ay; n = math.hypot(ex, ey); t = ((x - ax) * ex + (y - ay) * ey) / n
    return -1 < t < n + 1 and ((x - ax) * ey - (y - ay) * ex) / n > 0


def sorted_front(house):
    """Corners of a lot from its front left corner on: box() starts at the right front corner and goes round by the back."""
    c = list(house.exterior.coords)[:-1]
    return [c[3], c[0], c[1], c[2]]


def dress_bazaar(roads, shops, put, off_road):
    """What the videos of the town show: lanes roofed with cloth, rows of Qingqis, vegetable carts, paving work, highway signs."""
    def along(r, x0, x1, y0, y1, step):
        ln = r["line"]; s = step / 2
        while s < ln.length:
            p, q = ln.interpolate(s), ln.interpolate(min(ln.length, s + .5))
            if x0 <= p.x <= x1 and y0 <= p.y <= y1: yield p.x, p.y, math.atan2(q.y - p.y, q.x - p.x)
            s += step
    home = next(s for s in shops if s["id"] == "faqeer_grocery"); n = 0
    for i in LANES:
        area = AREA if i != 73 else (-60, 72, 76, 215)
        for x, y, a in along(roads[i], *area, 6.0):
            n += 1
            if math.dist((x, y), (home["x"], home["y"])) < 9 or n % 9 == 0: continue  # light falls in here and there
            put("PROP_BazaarRoof" if n % 2 else "PROP_BazaarRoofB", x, y, math.degrees(a) + 90)
    def kerb(name, x, y, along_, half):
        """At the kerb nearest to a point, front to the road, clear of every lane."""
        r = min((r for r in roads if r["surface"] == "asphalt"), key=lambda r: r["line"].distance(Point(x, y))); ln = r["line"]; s0 = ln.project(Point(x, y))
        for ds in (0, 6, -6, 12, -12, 20, -20, 30, -30):
            s = s0 + along_ + ds
            if not 1 < s < ln.length - 1: continue
            p, q = ln.interpolate(s), ln.interpolate(s + .5); a = math.atan2(q.y - p.y, q.x - p.x)
            side = 1 if (x - p.x) * -math.sin(a) + (y - p.y) * math.cos(a) >= 0 else -1
            for sd in (side, -side):
                o = (r["width"] / 2 + half + .25) * sd; kx, ky = p.x - math.sin(a) * o, p.y + math.cos(a) * o
                if off_road(kx, ky, half - .1): put(name, kx, ky, math.degrees(a) + (0 if sd < 0 else 180)); return True
        return False
    done = [kerb("PROP_QingqiRow", *p, 0, 1.5) for p in [(-75, 25), (-32, 82), (60, 420), (70, 33), (336, 412), (8, -110), (-102, 150), (-150, 200), (83, 202), (-300, 300), (40, -170), (90, 262)]]
    done += [kerb("PROP_VegCart", x, y, k * 3.2, .8) for x, y in [(-10, -40), (20, -200), (75, 100)] for k in range(-3, 4)]
    done += [kerb("PROP_PavingWork", *p, 0, .9) for p in [(-60, 105), (-420, 400)]]
    done += [kerb("PROP_ShoeWall", x, y, k * 3.4, .5) for x, y in [(62, 48), (72, 90)] for k in range(3)]
    hw = [r for r in roads if r["cls"] == "trunk" and not r["bridge"] and max(r["z"]) < .05]
    for x, y in [(-1500, 300), (-2300, 1800), (-1900, 1200)]:
        r = min(hw, key=lambda r: r["line"].distance(Point(x, y))); ln = r["line"]; s = ln.project(Point(x, y)); p, q = ln.interpolate(s), ln.interpolate(s + .5 if s < ln.length - 1 else s - .5)
        a = math.atan2(q.y - p.y, q.x - p.x) * (1 if s < ln.length - 1 else 1); put("PROP_HighwayGantry", p.x, p.y, math.degrees(a) - 90)
    print("bazaar roofs", n, "kerb dressing", sum(done), "of", len(done))
