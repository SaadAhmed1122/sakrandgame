"""Shapes of houses: cleaning and dividing traced outlines, and the boxes that the game collides with.

Used by house_block.py and real_houses.py. All numbers are metres, x east and y north.
"""
import math

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

PLOT, BIG = 10.5, 190          # outlines above BIG square metres are several houses: they are split into plots about this wide
JOIN, SLANT, FLAT = .2, 1.0, .2  # collision boxes: corners this close count as one, width of the steps along a slanted wall, slant that needs no steps
GATE = 2.5                     # width of the open gate in a yard wall, as in src/world/houses.ts
_bodies = {}


def polygons(g):
    return [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and not q.is_empty]


def solid(g, least=9.0):
    """Without slivers and needles that no wall could follow."""
    out = []
    for q in polygons(g.buffer(-.9, join_style="mitre").buffer(.9, join_style="mitre")):
        q = Polygon(q.exterior).simplify(.2)
        if q.is_valid and q.area >= least:
            out.append(q)
    return out


def rounded(p):
    """Corners on whole centimetres, counter-clockwise, as they are stored. Corners that fall together become one."""
    c = [(round(x, 2), round(y, 2)) for x, y in p.exterior.coords]
    c = [q for i, q in enumerate(c) if i == 0 or q != c[i - 1]]
    return orient(Polygon(c)) if len(c) > 3 else Polygon()


def lot(row, w, d, gap=0.0):
    """Ground of something that stands on a front line: row is x, y and the direction in degrees."""
    return affinity.translate(affinity.rotate(box(-w / 2 - gap, -gap, w / 2 + gap, d + gap), row[2], origin=(0, 0)), row[0], row[1])


def split(p):
    """Cuts a merged block into plots across its longer side, and along it when it is deep."""
    if p.area < BIG:
        return [p]
    c = list(p.minimum_rotated_rectangle.exterior.coords)
    a, b = math.dist(c[0], c[1]), math.dist(c[1], c[2])
    if a < b:
        c, a, b = c[1:] + c[1:2], b, a
    turn, o = math.degrees(math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0])), c[0]
    flat = affinity.rotate(p, -turn, origin=o)
    x0, y0, x1, y1 = flat.bounds
    nx, ny = max(1, round((x1 - x0) / PLOT)), max(1, round((y1 - y0) / 12.5)) if y1 - y0 > 17 else 1
    parts = []
    for i in range(nx):
        for j in range(ny):
            cell = box(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, x0 + (x1 - x0) * (i + 1) / nx, y0 + (y1 - y0) * (j + 1) / ny)
            parts += solid(affinity.rotate(flat.intersection(cell), turn, origin=o))
    return parts


def crossings(c, x):
    """Where an upright line cuts the outline: (y, slope) from below."""
    out = []
    for (x0, y0), (x1, y1) in zip(c, c[1:] + c[:1]):
        if (x0 > x) != (x1 > x):
            s = (y1 - y0) / (x1 - x0)
            out.append((y0 + (x - x0) * s, s))
    return sorted(out)


def collision(pts):
    """Boxes that together cover the outline: x, y, half width, half depth, radians. The game does the same in src/world/houses.ts."""
    n = len(pts)
    a, b = max(((pts[i], pts[(i + 1) % n]) for i in range(n)), key=lambda e: math.dist(*e))
    t = math.atan2(b[1] - a[1], b[0] - a[0]); cos, sin = math.cos(t), math.sin(t)
    flat = [(x * cos + y * sin, y * cos - x * sin) for x, y in pts]
    xs = []
    for x in sorted(p[0] for p in flat):
        if not xs or x - xs[-1] > JOIN: xs.append(x)
    xs[-1] = max(p[0] for p in flat)
    slabs = []
    for x0, x1 in zip(xs, xs[1:]):
        steep = max((abs(s) for _, s in crossings(flat, (x0 + x1) / 2)), default=0) * (x1 - x0)
        steps = 1 if steep < FLAT else math.ceil((x1 - x0) / SLANT)
        for k in range(steps):
            u0, u1 = x0 + (x1 - x0) * k / steps, x0 + (x1 - x0) * (k + 1) / steps
            v = [q[0] for q in crossings(flat, (u0 + u1) / 2)]
            for v0, v1 in zip(v[::2], v[1::2]):
                last = next((r for r in slabs if abs(r[1] - u0) < .01 and abs(r[2] - v0) < .12 and abs(r[3] - v1) < .12), None)
                if last: last[1] = u1
                elif v1 - v0 > .15: slabs.append([u0, u1, v0, v1])
    out = []
    for u0, u1, v0, v1 in slabs:
        u, v = (u0 + u1) / 2, (v0 + v1) / 2
        out.append((u * cos - v * sin, u * sin + v * cos, (u1 - u0) / 2, (v1 - v0) / 2, t))
    return out


def body(p):
    """An outline as the game feels it: its collision boxes."""
    if p.wkb not in _bodies:
        made = [affinity.translate(affinity.rotate(box(-w, -d, w, d), t, origin=(0, 0), use_radians=True), x, y) for x, y, w, d, t in collision(list(p.exterior.coords)[:-1])]
        _bodies[p.wkb] = made[0] if len(made) == 1 else unary_union(made)
    return _bodies[p.wkb]


def pieces(wall):
    """Solid parts of a yard wall: its gate stands open."""
    a, b, at = Point(wall[:2]), Point(wall[2:4]), wall[5]
    line = LineString([a, b])
    if not at: return [line.buffer(.12)]
    return [LineString([a, line.interpolate(at - GATE / 2)]).buffer(.12), LineString([line.interpolate(at + GATE / 2), b]).buffer(.12)]


FACES = {"plain": 0, "street": 1, "yard": 2, "hidden": 3}
PER = 24                       # faces in one number, two bits each


def pack(houses):
    """All houses as one list of whole numbers, read by src/world/houses.ts. For each house: number of corners, height in decimetres,
    look (storeys, style, shade), the first corner and the way from corner to corner in centimetres, then what each wall looks at."""
    out = []
    for h in houses:
        c = [(round(x * 100), round(y * 100)) for x, y in list(h["poly"].exterior.coords)[:-1]]
        out += [len(c), round(h["h"] * 10), (h["floors"] * 8 + h["style"]) * 64 + h["tint"], *c[0]]
        for a, b in zip(c, c[1:]): out += [b[0] - a[0], b[1] - a[1]]
        for i in range(0, len(c), PER): out.append(sum(f << (2 * k) for k, f in enumerate(h["face"][i:i + PER])))
    return dict(count=len(houses), data=out)
