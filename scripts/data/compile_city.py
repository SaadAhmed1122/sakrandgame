"""Compile OpenStreetMap data into game/data/city.json.

Deterministic. Real: roads, canals, railway, named places, fields, station
footprint. Generated: individual buildings and street props, placed along the
real roads (OSM holds only 17 footprints). Data (c) OpenStreetMap contributors, ODbL.
"""
from __future__ import annotations
import json, math, random, sys
from collections import defaultdict
from pathlib import Path
from shapely.geometry import LineString, Point, Polygon, box, MultiLineString
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree
from shapely import affinity
import real_town
from animals import graze
from boulevard import dress_bypass

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "reference/map-data/sakrand-osm.json"
OUT = ROOT / "game/data/city.json"
LAT0, LON0 = 26.13806, 68.27306
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110800
B = (-3780, -3650, 4180, 4080)
BOX = box(*B)
WIDTH = dict(trunk=10.5, trunk_link=7, primary=10, primary_link=7, secondary=9, tertiary=8.5,
             unclassified=5.5, residential=4.6, living_street=4, service=4.5, track=3.2)
SURF = dict(residential="brick", living_street="brick", track="dirt", unclassified="dirt", service="dirt")
ASSET = {  # id: (width, depth)
    "SHOP": (4.0, 7.0), "HOUSE": (9.0, 10.0)}
N_SHOP, N_HOUSE = 12, 10
rng = random.Random(1853)
# These five were first placed by eye. The town is generated around their old lots, then they move to their real positions.
MOVES = {"al_safe": ("LANDMARK_AlSafe", 26.14640, 68.27472), "police": ("LANDMARK_PoliceStation", 26.13721, 68.27470),
         "white_rose": ("LANDMARK_WhiteRose", 26.13907, 68.25880), "bus_stop": ("LANDMARK_BusTerminal", 26.13927, 68.25965)}  # the terminal on the carriageway that leads into town
SINDHRI_CHOWK = (26.13788, 68.27204)
# Names of streets that OSM leaves out: the unnamed road nearest to each point.
STREETS = [("Shah Abdul Latif Road", -1373, 547), ("Shah Abdul Latif Road", -374, 766), ("Pir Zakri Road", -582, 827), ("Lailabad Road", 223, 91), 
           ("Khabarab Road", -1300, 0), ("Court Road", 147, -145), ("Court Road", 728, -296), ("Hyderabad Road", 102, -327), ("Civil Hospital Road", 565, -409), ("Bukhari Gali", -268, 162),
           ("Jhanda Gali", -131, 268), ("Shahi Bazar Road", 34, 173), ("Khadar Road", 747, 252)]


def xy(p): return ((p["lon"] - LON0) * KX, (p["lat"] - LAT0) * KY)
def ll(lat, lon): return ((lon - LON0) * KX, (lat - LAT0) * KY)
def r1(p): return [round(p[0], 1), round(p[1], 1)]
def lines(g):
    if g.is_empty: return []
    if g.geom_type == "LineString": return [g]
    return [x for x in getattr(g, "geoms", []) if x.geom_type == "LineString"]


def load():
    els = json.loads(SRC.read_text())["elements"]
    roads, canals, rails, fields = [], [], [], []
    for e in els:
        t, g = e.get("tags", {}), [xy(p) for p in e.get("geometry", []) if p]
        if len(g) < 2: continue
        if "highway" in t:
            c = t["highway"]
            if c not in WIDTH: continue
            for ln in lines(LineString(g).intersection(BOX)):
                if ln.length < 3: continue
                w = WIDTH[c]
                paved = c in ("trunk", "trunk_link", "primary", "primary_link", "secondary", "tertiary")
                roads.append(dict(name=t.get("name:en") or t.get("name", ""), cls=c, width=w,
                    surface="asphalt" if paved or t.get("surface") == "asphalt" else SURF[c],
                    oneway=t.get("oneway") == "yes" or c in ("trunk", "trunk_link"),
                    bridge="bridge" in t or "Flyover" in t.get("name", ""), line=ln))
        elif t.get("waterway") in ("canal",):
            for ln in lines(LineString(g).intersection(BOX)):
                canals.append(dict(name=t.get("name:en") or t.get("name", ""), width=9.0 if "Distributary" in t.get("name", "") else 5.0, line=ln))
        elif "railway" in t and "building" not in t:
            for ln in lines(LineString(g).intersection(BOX)): rails.append(ln)
        elif t.get("landuse") in ("farmland", "forest") and len(g) > 3:
            p = Polygon(g).buffer(0).intersection(BOX)
            for q in getattr(p, "geoms", [p]):
                if q.geom_type == "Polygon" and q.area > 400:
                    crop = "forest" if t["landuse"] == "forest" else t.get("crop", "")
                    fields.append((crop, q))
    return roads, canals, rails, fields


def build_graph(roads):
    """Split roads where they share a vertex; snap to 0.5 m."""
    key = lambda p: (round(p[0] * 2), round(p[1] * 2))
    use = defaultdict(int)
    for r in roads:
        pts = list(r["line"].coords)
        for i, p in enumerate(pts): use[key(p)] += 2 if i in (0, len(pts) - 1) else 1
    ids, nodes, edges = {}, [], []
    def nid(p):
        k = key(p)
        if k not in ids: ids[k] = len(nodes); nodes.append(r1(p))
        return ids[k]
    for ri, r in enumerate(roads):
        pts = list(r["line"].coords); last = 0; acc = 0.0; since = 0.0
        a = nid(pts[0])
        for i in range(1, len(pts)):
            since += math.dist(pts[i - 1], pts[i])
            # every vertex becomes a node: edges stay straight, so agents follow the drawn road
            b = nid(pts[i])
            if b != a: edges.append([a, b, round(math.dist(pts[i - 1], pts[i]), 1), r["cls"], ri]); a = b
    return nodes, edges


def lift_flyover(roads, nodes, edges, top=6.6, ramp=170.0):
    """Append z to graph nodes and road points: bridges at `top`, eased ramps along connected trunk roads."""
    import heapq
    adj = defaultdict(list); dist = {}
    for a, b, l, c, ri in edges: adj[a].append((b, l, c)); adj[b].append((a, l, c))
    heap = []
    for a, b, l, c, ri in edges:
        if roads[ri]["bridge"] and c == "trunk":
            for n in (a, b): heap.append((0.0, n)); dist[n] = 0.0
    heapq.heapify(heap)
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist.get(u, 1e9) or d > ramp: continue
        for v, l, c in adj[u]:
            if c in ("trunk", "trunk_link") and d + l < dist.get(v, 1e9): dist[v] = d + l; heapq.heappush(heap, (d + l, v))
    for i, n in enumerate(nodes):
        t = max(0.0, 1 - dist.get(i, 1e9) / ramp); n.append(round(top * t * t * (3 - 2 * t), 2))
    z = {(n[0], n[1]): n[2] for n in nodes}
    for r in roads: r["z"] = [z.get(tuple(r1(p)), 0.0) for p in r["line"].coords]


def subdivide(roads):
    """Long trunk segments near the flyover need extra points so the ramp is smooth."""
    br = [r["line"] for r in roads if r["bridge"] and r["cls"] == "trunk"]
    for r in roads:
        if r["cls"] in ("trunk", "trunk_link") and not r["bridge"] and br and min(r["line"].distance(b) for b in br) < 5: r["line"] = r["line"].segmentize(14)


def dress_bazaar(roads, shops, put, off_road):
    """What the videos of the town show: lanes roofed with cloth, rows of Qingqis, vegetable carts, paving work, highway signs."""
    def along(r, x0, x1, y0, y1, step):
        ln = r["line"]; s = step / 2
        while s < ln.length:
            p, q = ln.interpolate(s), ln.interpolate(min(ln.length, s + .5))
            if x0 <= p.x <= x1 and y0 <= p.y <= y1: yield p.x, p.y, math.atan2(q.y - p.y, q.x - p.x)
            s += step
    home = next(s for s in shops if s["id"] == "faqeer_grocery"); n = 0
    for i in (76, 659, 653, 75, 73):  # Shahi Bazaar lane and the cloth and shoe lanes that cross it
        area = (-60, 72, 40, 258) if i != 73 else (-60, 72, 76, 215)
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


def main():
    roads, canals, rails, osm_fields = load()
    subdivide(roads)
    nodes, edges = build_graph(roads)
    lift_flyover(roads, nodes, edges)
    inst = defaultdict(list)
    road_u = unary_union([r["line"].buffer(r["width"] / 2 + (2.2 if r["surface"] == "asphalt" else 0.5), cap_style="flat") for r in roads])
    solid = [road_u] + [c["line"].buffer(c["width"] / 2 + 2) for c in canals] + [l.buffer(4) for l in rails]

    # --- hero landmarks and named places (real coordinates where known) -----------
    S = ll
    places = [
      # id, name, urdu, sindhi, (x,y), kind, landmark asset, rot, clear w,d
      ("dargah", "Dargah Pir Zakri", "درگاہ پیر ذاکری", "درگاهه پير ذاڪري", (-1443, 1352), "landmark", "LANDMARK_DargahPirZakri", 0, 64, 56),
      ("station", "Sakrand Junction", "سکرنڈ جنکشن", "سڪرنڊ جنڪشن", (40, 462), "landmark", "LANDMARK_SakrandJunction", 0, 46, 30),
      ("tower", "Sakrand 1853 Tower", "سکرنڈ ۱۸۵۳", "سڪرنڊ ۱۸۵۳", (-1330, 1180), "landmark", "LANDMARK_Tower1853", 0, 9, 9),
      ("sugar_mill", "Sakrand Sugar Mill", "سکرنڈ شوگر مل", "سڪرنڊ شگر مل", (1775, -2505), "industry", "LANDMARK_SugarMill", 0, 210, 150),
      ("university", "SBBUVAS University", "یونیورسٹی سکرنڈ", "يونيورسٽي سڪرنڊ", (560, -420), "campus", "LANDMARK_University", 0, 130, 90),
      ("hospital", "Civil Hospital Sakrand", "سول ہسپتال", "سول اسپتال", (497, 73), "hospital", "LANDMARK_CivilHospital", 0, 60, 40),
      ("mosque_gosia", "Gosia Masjid", "غوثیہ مسجد", "غوثيه مسجد", (-488, 610), "mosque", "LANDMARK_Mosque", 0, 28, 26),
      ("mosque_aqsa", "Masjid Al Aqsa", "مسجد اقصیٰ", "مسجد اقصيٰ", (-504, 719), "mosque", "LANDMARK_Mosque", 0, 28, 26),
      ("faizane_madina", "Faizane Madina", "فیضان مدینہ", "فيضان مدينه", S(26.13645, 68.27336), "mosque", "LANDMARK_Mosque", 0, 28, 26),
      ("town_committee", "Town Committee Gate", "ٹاؤن کمیٹی", "ٽائون ڪاميٽي", (-150, -40), "gate", "LANDMARK_TownCommitteeGate", 0, 14, 8),
      ("mallah_house", "Mallah House", "ملاح ہاؤس", "ملاح هائوس", (170, 330), "gate", "LANDMARK_MallahHouse", 0, 16, 14),
      ("al_safe", "Al Safe Super Market", "السیف سپر مارکیٹ", "السيف سپر مارڪيٽ", (-300, 380), "shop", "LANDMARK_AlSafe", 0, 22, 18),
      ("white_rose", "White Rose Restaurant", "وائٹ روز ریسٹورنٹ", "وائيٽ روز ريسٽورنٽ", (-1560, 700), "food", "LANDMARK_WhiteRose", 0, 26, 24),
      ("bus_stop", "Highway Bus Terminal", "بس ٹرمینل", "بس ٽرمينل", (-1500, 480), "bus", "LANDMARK_BusTerminal", 0, 34, 28),
      ("cng_five_star", "Five Star CNG", "فائیو اسٹار سی این جی", "فائيو اسٽار سي اين جي", (-1657, 835), "fuel", "LANDMARK_FuelStation", 0, 34, 28),
      ("fuel_bajwa", "Bajwa Petroleum", "باجوہ پیٹرولیم", "باجوه پيٽروليم", (-2622, 2114), "fuel", "LANDMARK_FuelStation", 0, 34, 28),
      ("fuel_khanzada", "Khanzada Petrol Station", "خانزادہ پیٹرول", "خانزاده پيٽرول", (-2746, 2216), "fuel", "LANDMARK_FuelStation", 0, 34, 28),
      ("fuel_south", "Sakrand South Fuel", "ساؤتھ فیول", "ڏکڻ فيول", (1802, -2964), "fuel", "LANDMARK_FuelStation", 0, 34, 28),
      ("flour_mill", "Iqbal Flour Mill", "اقبال فلور مل", "اقبال فلور مل", (120, 1597), "industry", "LANDMARK_FlourMill", 0, 66, 60),
      ("fruit_market", "Banana & Fruit Market", "کیلا و فروٹ منڈی", "ڪيلا ۽ فروٽ مارڪيٽ", (420, 900), "market", "LANDMARK_FruitMarket", 0, 46, 32),
      ("sabzi_mandi", "Sabzi Mandi", "سبزی منڈی", "سبزي منڊي", S(26.13642, 68.27300), "market", "LANDMARK_SabziMandi", 0, 30, 22),
      ("brick_kiln", "Brick Kiln", "بھٹہ", "بٺو", (-2300, -700), "industry", "LANDMARK_BrickKiln", 0, 60, 50),
      ("police", "Sakrand Police Station", "تھانہ سکرنڈ", "ٿاڻو سڪرنڊ", (-120, 230), "police", "LANDMARK_PoliceStation", 0, 26, 22),
      ("garage", "Bismillah Motor Workshop", "بسم اللہ موٹر ورکشاپ", "بسم الله موٽر ورڪشاپ", (-820, 640), "garage", "LANDMARK_Garage", 0, 22, 18),
      ("safehouse", "Family Home, Lailabad Colony", "لیلا آباد کالونی", "ليلا آباد ڪالوني", S(26.1409, 68.2736), "home", "LANDMARK_FamilyHouse", 0, 16, 16),
      ("grid", "HESCO Grid Station", "حیسکو گرڈ اسٹیشن", "حيسڪو گرڊ اسٽيشن", (-1000, 900), "industry", "LANDMARK_GridStation", 0, 40, 34),
      ("cricket", "Colony Cricket Ground", "کرکٹ گراؤنڈ", "ڪرڪيٽ گرائونڊ", (-620, 380), "sport", "LANDMARK_CricketGround", 0, 76, 76),
      ("cinema_chowk", "Cinema Chowk", "سنیما چوک", "سئنيما چوڪ", (-95, 40), "chowk", "", 0, 0, 0),
      ("sindhri_chowk", "Sindhri Chowk", "سندھڑی چوک", "سنڌڙي چوڪ", (-300, 200), "chowk", "", 0, 0, 0),
      ("nawabshah_mor", "Nawabshah Mor", "نوابشاہ موڑ", "نوابشاهه موڙ", (340, 420), "chowk", "", 0, 0, 0),
      ("bughio_market", "Bughio Market", "بگھیو مارکیٹ", "ٻگهيو مارڪيٽ", S(26.13769, 68.27296), "bazaar", "", 0, 0, 0),
      ("khanzada_market", "Khanzada Market", "خانزادہ مارکیٹ", "خانزاده مارڪيٽ", S(26.1402, 68.2726), "bazaar", "", 0, 0, 0),
      ("sarafa_bazaar", "Sarafa Bazaar", "صرافہ بازار", "صرافه بازار", S(26.1385, 68.2736), "bazaar", "", 0, 0, 0),
      ("shahi_bazaar", "Shahi Bazaar", "شاہی بازار", "شاهي بازار", S(26.13977, 68.27322), "bazaar", "", 0, 0, 0),
      ("madina_center", "Madina Shopping Center", "مدینہ شاپنگ سینٹر", "مدينه شاپنگ سينٽر", S(26.14041, 68.27245), "bazaar", "", 0, 0, 0),
      ("abrar_market", "Abrar Market", "ابرار مارکیٹ", "ابرار مارڪيٽ", S(26.13949, 68.27235), "bazaar", "", 0, 0, 0),
      ("harmain", "Harmain Super Store", "حرمین سپر اسٹور", "حرمين سپر اسٽور", S(26.14074, 68.27212), "shop", "", 0, 0, 0),
      ("bilal_books", "Bilal Book Store", "بلال بک اسٹور", "بلال بوڪ اسٽور", S(26.1413, 68.2729), "shop", "", 0, 0, 0),
      ("zulfiquare", "Zulfiquare Store", "ذوالفقار اسٹور", "ذوالفقار اسٽور", S(26.14194, 68.27326), "shop", "", 0, 0, 0),
      ("village", "Goth Haji Keerio", "گوٹھ حاجی کیریو", "ڳوٺ حاجي ڪيريو", (-2917, -102), "village", "", 0, 0, 0),
      ("cotton_field", "Cotton Fields", "کپاس کے کھیت", "ڦٽين جا کيت", (1500, -1900), "field", "", 0, 0, 0),
      ("canal_bridge", "Canal Bridge", "نہر پل", "واهه جي پل", (143, 884), "scenic", "", 0, 0, 0),
    ]
    main_lines = [r for r in roads if r["cls"] not in ("track", "service")]
    mtree = STRtree([r["line"] for r in main_lines])
    out_places, blocked = [], []
    for pid, en, ur, sd, pos, kind, asset, rot, w, d in places:
        p = Point(pos); r = main_lines[mtree.nearest(p)]; q = r["line"].interpolate(r["line"].project(p))
        x, y = pos
        if asset:
            # slide away from roads until the lot is clear, then face the nearest road
            best = None
            for rad in range(0, 260, 6):
                for k in range(1 if rad == 0 else 16):
                    a = k * math.tau / 16; cx, cy = x + rad * math.cos(a), y + rad * math.sin(a)
                    rr = main_lines[mtree.nearest(Point(cx, cy))]["line"]; qq = rr.interpolate(rr.project(Point(cx, cy)))
                    th = math.degrees(math.atan2(qq.y - cy, qq.x - cx)) + 90
                    lot = affinity.translate(affinity.rotate(box(-w / 2, -d / 2, w / 2, d / 2), th, origin=(0, 0)), cx, cy)
                    if any(lot.intersects(s) for s in solid) or any(lot.intersects(b) for b in blocked): continue
                    if not BOX.contains(lot): continue
                    best = (cx, cy, th, lot); break
                if best: break
            if not best:
                print("WARN no clear lot", pid, file=sys.stderr); continue
            cx, cy, th, lot = best; moved = math.dist((cx, cy), pos)
            if moved > 60: print(f"note {pid} moved {moved:.0f} m to clear roads", file=sys.stderr)
            f = math.radians(th - 90); fx, fy = cx + math.cos(f) * d / 2, cy + math.sin(f) * d / 2
            inst[asset].append([round(fx, 1), round(fy, 1), round(th % 360, 1), 1, 0]); blocked.append(lot.buffer(2))
            x, y, rot = fx, fy, th % 360
        else: x, y = q.x, q.y
        out_places.append(dict(id=pid, name=en, name_ur=ur, name_sd=sd, x=round(x, 1), y=round(y, 1), kind=kind, rot=round(rot, 1),
                               road=r1((q.x, q.y))))

    # --- buildings along real roads -------------------------------------------------
    grid = defaultdict(list)
    def cells(b): return [(i, j) for i in range(int(b[0] // 25), int(b[2] // 25) + 1) for j in range(int(b[1] // 25), int(b[3] // 25) + 1)]
    def add(g):
        for c in cells(g.bounds): grid[c].append(g)
    def free(g): return not any(g.intersects(o) for c in cells(g.bounds) for o in grid[c])
    for s in blocked: add(s)
    for r in roads:
        bw = r["width"] / 2 + (1.8 if r["surface"] == "asphalt" else 0.4); c = list(r["line"].coords)
        for a, b in zip(c, c[1:]):
            n = max(1, int(math.dist(a, b) // 40)); 
            for i in range(n):
                u = (a[0] + (b[0]-a[0])*i/n, a[1] + (b[1]-a[1])*i/n); v = (a[0] + (b[0]-a[0])*(i+1)/n, a[1] + (b[1]-a[1])*(i+1)/n)
                add(LineString([u, v]).buffer(bw))
    for g in solid[1:]:
        for q in getattr(g, "geoms", [g]):
            for ln in [q.exterior] if q.geom_type == "Polygon" else []: add(q)
    bazaar = [Point(p["x"], p["y"]) for p in out_places if p["kind"] in ("bazaar", "shop", "chowk", "market")]
    def bz(p): return min(math.dist((p.x, p.y), (b.x, b.y)) for b in bazaar)
    order = {c: i for i, c in enumerate(["tertiary", "secondary", "primary", "living_street", "residential", "unclassified", "trunk", "service", "track"])}
    segs = sorted(roads, key=lambda r: order.get(r["cls"], 9))
    shops = houses = 0
    town = Point(0, 100)
    for r in segs:
        ln, L = r["line"], r["line"].length
        if r["bridge"] or r["cls"] in ("trunk_link", "primary_link"): continue
        for side in (1, -1):
            s = 1.0
            while s < L - 1:
                p = ln.interpolate(s); q = ln.interpolate(min(L, s + 0.5)); a = math.atan2(q.y - p.y, q.x - p.x)
                bd = bz(p); td = p.distance(town)
                big = r["cls"] in ("tertiary", "secondary", "primary")
                shop_p = (0.97 if bd < 170 else 0.75 if big and td < 900 else 0.3 if big and td < 1900 else 0.12 if td < 500 else 0.05)
                if r["cls"] == "trunk": shop_p, fill = 0.8, 0.16
                elif r["cls"] == "track" or r["cls"] == "service": fill = 0.12
                elif big: fill = 0.96 if td < 1000 else 0.45 if td < 2000 else 0.12
                elif r["cls"] == "residential": fill = 0.93 if td < 1500 else 0.8
                else: fill = 0.35
                isshop = rng.random() < shop_p
                w, d = ASSET["SHOP"] if isshop else ASSET["HOUSE"]
                if rng.random() > fill: s += w * (1 if big else 1.4); continue
                m = ln.interpolate(min(L, s + w / 2)); set_ = r["width"] / 2 + (2.6 if r["surface"] == "asphalt" else 0.7) + (4 if r["cls"] == "trunk" else 0)
                nx, ny = -math.sin(a) * side, math.cos(a) * side
                fx, fy = m.x + nx * set_, m.y + ny * set_
                th = math.degrees(math.atan2(-ny, -nx)) + 90
                lot = affinity.translate(affinity.rotate(box(-w / 2 + .05, 0.05, w / 2 - .05, d), th, origin=(0, 0)), fx, fy)
                if BOX.contains(lot) and free(lot):
                    add(lot); k = rng.randint(1, N_SHOP if isshop else N_HOUSE)
                    inst[("BLDG_Shop_%02d" if isshop else "BLDG_House_%02d") % k].append([round(fx, 1), round(fy, 1), round(th % 360, 1), 1, rng.randint(0, 63)])
                    shops += isshop; houses += not isshop; s += w + (0 if isshop else rng.choice([0, 0, .6, 2]))
                else: s += 2.0

    # Hero landmarks keep an open forecourt. Filtered after placement, so the rest of the town stays as it is.
    HALF = {"dargah": 26, "sugar_mill": 24, "university": 30}; cleared = 0
    courts = [affinity.translate(affinity.rotate(box(-hw, -95, hw, 0), p["rot"], origin=(0, 0)), p["x"], p["y"]) for p in out_places for hw in [HALF.get(p["id"])] if hw]
    for k in [k for k in inst if k.startswith("BLDG_")]:
        keep = [r_ for r_ in inst[k] if not any(c.intersects(Point(r_[0], r_[1]).buffer(4)) for c in courts)]; cleared += len(inst[k]) - len(keep); inst[k] = keep
    print("cleared for forecourts", cleared)

    # the shop nearest to each real shop coordinate carries that shop's own sign (atlas order: make_signs.py)
    real = dict(madina_center=0, harmain=1, bilal_books=2, bughio_market=6, khanzada_market=7, zulfiquare=13, abrar_market=21, sarafa_bazaar=23, shahi_bazaar=19)
    extra = [((26.14106, 68.27279), 14), ((26.1417, 68.2731), 3), ((26.1415, 68.27305), 4), ((26.1412, 68.2728), 5), ((26.1410, 68.27285), 15), ((26.1407, 68.2727), 16), ((26.1396, 68.2733), 20), ((26.1402, 68.2724), 22), ((26.1385, 68.2737), 17)]
    spots = [((p["x"], p["y"]), real[p["id"]]) for p in out_places if p["id"] in real] + [(ll(*c), v) for c, v in extra]
    used = set()
    for (x, y), v in spots:
        row = min((r_ for k, rs in inst.items() if k.startswith("BLDG_Shop") for r_ in rs if id(r_) not in used), key=lambda r_: math.dist(r_[:2], (x, y))); used.add(id(row)); row[4] = v

    named = sorted(set(real.values()) | {v for _, v in extra} | {8, 9, 14, 17, 19, 24, 27, 28}); invented = [v for v in range(64) if v not in named]
    for k, rs in inst.items():  # a real name hangs only where that shop is
        if k.startswith("BLDG_Shop"):
            for r_ in rs:
                if id(r_) not in used and r_[4] in named: r_[4] = invented[r_[4] * 7 % len(invented)]
    solid_now = [road_u] + solid[1:]
    old = {(p["x"], p["y"]) for p in out_places if p["id"] in MOVES}
    for asset, *_ in MOVES.values(): inst[asset] = [r_ for r_ in inst[asset] if (r_[0], r_[1]) not in old]
    ghosts = [affinity.translate(affinity.rotate(box(-19, -2, 19, 30), p["rot"], origin=(0, 0)), p["x"], p["y"]) for p in out_places if p["id"] in MOVES]
    town_ = real_town.Town(inst, roads, solid_now, [b for b in blocked if not any(g.contains(b.centroid) for g in ghosts)] + courts, BOX, ll, used)
    shops_real = real_town.settle(town_, {k: (a, *ll(la, lo)) for k, (a, la, lo) in MOVES.items()}, out_places)
    for lot in town_.lots: add(lot)
    chowk = next(p for p in out_places if p["id"] == "sindhri_chowk"); q = Point(ll(*SINDHRI_CHOWK)); r = main_lines[mtree.nearest(q)]["line"]; q = r.interpolate(r.project(q))
    chowk.update(x=round(q.x, 1), y=round(q.y, 1), road=r1((q.x, q.y)))
    for name, x, y in STREETS:
        r = min((r for r in roads if not r["name"] or r["name"] == name), key=lambda r: r["line"].distance(Point(x, y)))
        d = r["line"].distance(Point(x, y)); print(f"{name}: {r['cls']}, {r['line'].length:.0f} m long, {d:.0f} m away")
        if d < 60: r["name"] = name

    # --- street props -----------------------------------------------------------------
    def put(a, x, y, rot, sc=1, var=0): inst[a].append([round(x, 1), round(y, 1), round(rot % 360, 1), round(sc, 2), var])
    # A kerb prop is placed from its own road, so check it against every other carriageway too (dual roads run side by side).
    road_grid = defaultdict(list)
    for r in roads:
        area = r["line"].buffer(r["width"] / 2 + 1)
        for c in cells(area.bounds): road_grid[c].append(r)
    def off_road(x, y, gap): return all(r["line"].distance(Point(x, y)) >= r["width"] / 2 + gap for r in road_grid[(int(x // 25), int(y // 25))])
    KERB_GAP, LANE_GAP = .6, -.06  # bazaar goods keep clear of the lanes; poles and lane clutter may touch the edge
    BANNER_HALF, POST_GAP = 4.2, -.35  # the posts stand just inside the edge of a 9 m road
    poles = []
    for r in roads:
        ln, L = r["line"], r["line"].length; big = r["cls"] in ("tertiary", "secondary", "primary"); 
        step = 32 if big else 38
        if r["cls"] in ("track", "trunk_link", "primary_link", "service") or r["bridge"] or L < 20: continue
        chain, s, k = [], 6.0, 0
        while s < L:
            p = ln.interpolate(s); q = ln.interpolate(min(L, s + .5)); 
            if q.equals(p): break
            a = math.atan2(q.y - p.y, q.x - p.x); off = r["width"] / 2 + (1.5 if r["surface"] == "asphalt" else .15); td = p.distance(town)
            x, y = p.x - math.sin(a) * off, p.y + math.cos(a) * off; x2, y2 = p.x + math.sin(a) * off, p.y - math.cos(a) * off
            deg = math.degrees(a)
            pole = next(((px, py, pd) for px, py, pd in ((x, y, deg), (x2, y2, deg + 180)) if off_road(px, py, LANE_GAP)), None)
            if pole: put("PROP_StreetLight" if big and k % 2 else "PROP_UtilityPole", *pole); chain.append([round(pole[0], 1), round(pole[1], 1)])
            if big and td < 1100:
                # the busy bazaar kerb: parked bikes, carts, crates, sacks
                for _ in range(5):
                    t2 = min(L, s + rng.uniform(2, step)); p2 = ln.interpolate(t2); sg = rng.choice((1, -1)); o2 = r["width"] / 2 + 1.1
                    a2 = rng.choices(["PROP_ParkedBikes", "PROP_Handcart", "PROP_CrateStack", "PROP_SackPile", "PROP_FruitStall", "PROP_DrinkCrates", "PROP_WaterDrums", "PROP_Charpoy"], [30, 14, 14, 10, 14, 8, 5, 5])[0]
                    kx, ky, var = p2.x - math.sin(a) * o2 * sg, p2.y + math.cos(a) * o2 * sg, rng.randint(0, 7)
                    if off_road(kx, ky, KERB_GAP): put(a2, kx, ky, deg + (0 if sg < 0 else 180), 1, var)
                if k % 4 == 1:
                    var = rng.randint(0, 7)  # both posts must miss every lane; a twin carriageway has no room for one
                    if all(off_road(p.x - math.sin(a) * h, p.y + math.cos(a) * h, POST_GAP) for h in (BANNER_HALF, -BANNER_HALF)): put("PROP_StreetBanner", p.x, p.y, deg + 90, 1, var)
            elif rng.random() < .3 and td < 2500:
                a2, var = rng.choice(["PROP_WaterDrums", "PROP_SackPile", "PROP_BrickPile", "PROP_Charpoy", "PROP_ParkedBikes"]), rng.randint(0, 7)
                if off_road(x2, y2, LANE_GAP): put(a2, x2, y2, deg, 1, var)
            if r["cls"] == "trunk" and k % 9 == 4:
                bx, by, var = x - math.sin(a) * 6, y + math.cos(a) * 6, rng.randint(0, 7)
                if off_road(bx, by, KERB_GAP): put("PROP_Billboard", bx, by, deg + 90, 1, var)
            s += step; k += 1
        if len(chain) > 1: poles.append(chain)

    dress_bazaar(roads, shops_real, put, off_road)

    # --- fields: OSM polygons, then the green belt outside town -------------------------
    fields = []; free_u = prep(unary_union(solid + [b for b in blocked]).buffer(2))
    crops = ["sugarcane", "cotton", "wheat", "banana", "sugarcane", "wheat"]
    g0 = 170
    for i in range(int((B[2] - B[0]) // g0) + 1):
        for j in range(int((B[3] - B[1]) // g0) + 1):
            c = box(B[0] + i * g0 + 4, B[1] + j * g0 + 4, B[0] + (i + 1) * g0 - 4, B[1] + (j + 1) * g0 - 4)
            for part in [box(c.bounds[0], c.bounds[1], (c.bounds[0] + c.bounds[2]) / 2 - 2, c.bounds[3]), box((c.bounds[0] + c.bounds[2]) / 2 + 2, c.bounds[1], c.bounds[2], c.bounds[3])]:
                if free_u.intersects(part) or not free(part): continue
                m = part.centroid; crop = next((f for f, q in osm_fields if q.contains(m)), None)
                crop = "forest" if crop == "forest" else (rng.choice(crop.split(";")) if crop else rng.choice(crops))
                fields.append(dict(crop=crop, poly=[r1(p) for p in part.exterior.coords[:-1]]))
    # trees along lanes, canals and roads
    n = 0
    for ln, off, step in [(c["line"], c["width"] / 2 + 3.5, 22) for c in canals] + [(r["line"], r["width"] / 2 + 5, 45) for r in roads if r["cls"] in ("unclassified", "trunk", "primary", "secondary")] + [(r["line"], r["width"] / 2 + 1.6, 60) for r in roads if r["cls"] == "residential"]:
        s = rng.uniform(0, step)
        while s < ln.length:
            p = ln.interpolate(s); q = ln.interpolate(min(ln.length, s + .5)); a = math.atan2(q.y - p.y, q.x - p.x); sg = rng.choice((1, -1))
            x, y = p.x - math.sin(a) * off * sg, p.y + math.cos(a) * off * sg
            if free(Point(x, y).buffer(.8)): put(rng.choice(["TREE_Neem", "TREE_Neem", "TREE_Acacia", "TREE_Palm"]), x, y, rng.uniform(0, 360), rng.uniform(.8, 1.3)); n += 1
            s += step * rng.uniform(.7, 1.3)

    print("bypass lamps %d trees %d" % dress_bypass(roads, inst, put, free, off_road, town))
    quiet = [Point(p["x"], p["y"]) for p in out_places if p["kind"] in ("mosque", "bazaar", "chowk", "market") or p["id"] in ("dargah", "tower", "station", "hospital")]
    animals = graze(roads, inst, put, free, off_road, lambda p: bz(p) > 120 and all(p.distance(o) > 75 for o in quiet) and all(math.dist((p.x, p.y), (o["x"], o["y"])) > 16 for o in out_places), town)

    districts = [dict(id=i, name=n_, x=x, y=y, r=rr) for i, n_, x, y, rr in [
        ("lailabad", "Lailabad Colony", 40, 330, 260), ("khanzada", "Khanzada Mohalla", -60, 240, 200), ("old_sakrand", "Old Sakrand", 0, -80, 260),
        ("asghar", "Asghar Colony", 120, 700, 260), ("hussainabad", "Hussainabad Colony", -400, 430, 320), ("wapda", "WAPDA Colony", -800, 860, 260),
        ("azeem", "Azeem Colony", 250, -450, 350), ("zanour", "Shah Nawaz Zanour Colony", 1100, 300, 350), ("dargah", "Dargah Pir Zakri", -1443, 1352, 250),
        ("mill", "Sugar Mill Zone", 1775, -2505, 500), ("bypass", "Sakrand Bypass", -1650, 750, 600), ("campus", "University Campus", 560, -420, 220)]]
    out = dict(attribution="© OpenStreetMap contributors, ODbL", bounds=list(B),
        roads=[dict(id=i, name=r["name"], cls=r["cls"], width=r["width"], surface=r["surface"], oneway=r["oneway"], bridge=r["bridge"], pts=[r1(p) + [z] for p, z in zip(r["line"].coords, r["z"])]) for i, r in enumerate(roads)],
        graph=dict(nodes=nodes, edges=edges), canals=[dict(name=c["name"], width=c["width"], pts=[r1(p) for p in c["line"].coords]) for c in canals],
        rails=[dict(pts=[r1(p) for p in l.coords]) for l in rails], fields=fields, wires=poles, instances=dict(sorted(inst.items())), places=out_places, shops=shops_real, districts=districts)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    # connectivity: agents and missions need one big component
    adj = defaultdict(list)
    for a, b, *_ in edges: adj[a].append(b); adj[b].append(a)
    seen, best = set(), 0
    for n0 in range(len(nodes)):
        if n0 in seen: continue
        st, c = [n0], 0; seen.add(n0)
        while st:
            u = st.pop(); c += 1
            for v in adj[u]:
                if v not in seen: seen.add(v); st.append(v)
        best = max(best, c)
    print(f"roads {len(roads)} nodes {len(nodes)} edges {len(edges)} largest component {best/len(nodes):.1%}")
    print(f"shops {shops} houses {houses} trees {n} animals {animals} fields {len(fields)} places {len(out_places)} canals {len(canals)} rails {len(rails)}")
    print({k: len(v) for k, v in inst.items() if not k.startswith("BLDG")}); print("size MB", OUT.stat().st_size / 1e6)


if __name__ == "__main__": main()
