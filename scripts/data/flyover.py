"""Piers of the flyover on the N-5. See docs/DECISIONS.md, D85."""
import math

from shapely.geometry import LineString

COLUMN, EDGE, SPAN = .55, 1.5, 16    # radius of a column; metres between a road below and a row of columns; longest span


def piers(roads):
    """Rows of columns under each deck, clear of the roads below: middle point, direction of the deck in degrees, height under the deck."""
    out = []
    for r in roads:
        if not r["bridge"] or max(r["z"]) < 3: continue
        ln, L = r["line"], r["line"].length
        below = []
        for o in roads:
            if o["bridge"] or max(o["z"]) > .05: continue
            g = LineString(o["line"].coords).buffer(o["width"] / 2 + EDGE + COLUMN, cap_style="flat").intersection(ln)
            below += [sorted((ln.project(p), ln.project(q))) for part in getattr(g, "geoms", [g]) if part.geom_type == "LineString" and part.length > 1 for p, q in [(part.interpolate(0), part.interpolate(part.length))]]
        rows = [0.0]
        for a, b in sorted(below): rows += [a, b]
        rows = sorted({round(s, 1) for s in rows if 2 < s < L - 2} | {0.0, round(L, 1)})
        inside = lambda s: any(a + .05 < s < b - .05 for a, b in below)
        rows = [s for s in rows if not inside(s)]
        more = [u + (v - u) * k / n for u, v in zip(rows, rows[1:]) for n in [math.ceil((v - u) / SPAN)] for k in range(1, n) if not inside(u + (v - u) * k / n)]
        for s in sorted(rows + more):
            if not 1 < s < L - 1: continue
            p, q = ln.interpolate(s), ln.interpolate(min(L, s + .5)); p0 = ln.interpolate(max(0, s - .5)); z = min(r["z"])
            out.append([round(p.x, 2), round(p.y, 2), round(math.degrees(math.atan2(q.y - p0.y, q.x - p0.x)) % 360, 1), round(z - .9, 2)])
    return out
