"""Architectural forms on top of core.Builder: arched walls, jali, domes, finials, minarets, stairs, text."""
import math
from dataclasses import dataclass

import bpy

from core import ROOT, WHITE

SKY, SKY_D, GOLD = "#3f9fdc", "#2f86c4", "#d9a83c"
TEAL, TURQ, NAVY = "#1c7f86", "#46bccb", "#1a2c74"
CREAM, OFFWHITE = "#e9dfc4", "#f2f0ea"
_text_cache = {}


@dataclass
class Op:
    """Opening. kind: point, round, seg (shallow brick arch) or flat. walk: leaves a gap in the collision."""
    cx: float
    w: float
    sill: float
    spring: float
    rise: float = 0.
    kind: str = "point"
    n: int = 8
    walk: bool = False

    def height(self, x):
        s = min(1., abs(x - self.cx) / (self.w / 2))
        if self.kind == "flat" or not self.rise:
            return self.spring
        k = {"point": .42, "round": 0., "seg": 0.}[self.kind]
        f = 1 - s * s if self.kind == "seg" else (1 - k) * math.sqrt(1 - s * s) + k * (1 - s)
        return self.spring + self.rise * f

    def curve(self):
        if self.kind == "flat" or not self.rise:
            xs = [-1, 1]
        elif self.kind == "seg":
            xs = [-1 + 2 * i / self.n for i in range(self.n + 1)]
        else:
            xs = [-math.cos(math.pi * i / self.n) for i in range(self.n + 1)]
        return [(self.cx + x * self.w / 2, self.height(self.cx + x * self.w / 2)) for x in xs]

    def outline(self):
        c = self.curve()
        return [(c[0][0], self.sill)] + c + [(c[-1][0], self.sill)]

    @property
    def top(self):
        return self.spring + self.rise

    def grown(self, d):
        return Op(self.cx, self.w + 2 * d, self.sill, self.spring, self.rise + d if self.rise else 0, self.kind, self.n)


def _strip(b, xa, xb, za, zb, ta, tb, y, levels, mat, col, flip):
    """Vertical strip facing -Y (or +Y with flip), split at the given heights."""
    A = [za] + [min(max(l, za), ta) for l in levels] + [ta]
    B = [zb] + [min(max(l, zb), tb) for l in levels] + [tb]
    V, F = [], []
    for p, q in zip(A, B):
        V += [(xa, y, p), (xb, y, q)]
    for i in range(len(A) - 1):
        l, r = A[i + 1] - A[i] > 1e-4, B[i + 1] - B[i] > 1e-4
        k = 2 * i
        f = (k, k + 1, k + 3, k + 2) if l and r else (k, k + 1, k + 2) if l else (k, k + 1, k + 3) if r else None
        if f:
            F.append(f[::-1] if flip else f)
    if F:
        used = sorted({i for f in F for i in f})
        m = {o: n for n, o in enumerate(used)}
        b.add([V[i] for i in used], [tuple(m[i] for i in f) for f in F], mat, col)


def wall(b, x0, x1, z0, z1, mat, col=WHITE, y=0., t=.3, ops=(), back=None, top=True, ends=True, topf=None,
         brk=(), step=3., hit=True, reveal=None):
    """Wall in the local XZ plane, front at y, body to y + t. back: None, or (mat, col). topf(x): gable line."""
    topf = topf or (lambda x: z1)
    xs = {x0, x1, *[x for x in brk if x0 < x < x1]}
    for o in ops:
        xs.update(x for x, _ in o.curve())
    n = max(1, round((x1 - x0) / step))
    for i in range(1, n):
        x = x0 + (x1 - x0) * i / n
        if all(abs(x - o.cx) > o.w / 2 + .25 for o in ops) and all(abs(x - q) > .2 for q in xs):
            xs.add(x)
    xs = sorted(xs)
    xs = [x for i, x in enumerate(xs) if not i or x - xs[i - 1] > 1e-5]
    h = z1 - z0
    levels = [z0 + .6, z1 - .5] if h > 2 else []
    rm, rc = reveal or (mat, col)
    for xa, xb in zip(xs, xs[1:]):
        op = next((o for o in ops if abs((xa + xb) / 2 - o.cx) < o.w / 2), None)
        ta, tb = topf(xa), topf(xb)
        spans = [(z0, z0, ta, tb)] if op is None else [(op.height(xa), op.height(xb), ta, tb)]
        if op and op.sill > z0 + 1e-4:
            spans.append((z0, z0, op.sill, op.sill))
        for za, zb, ua, ub in spans:
            _strip(b, xa, xb, za, zb, ua, ub, y, levels, mat, col, False)
            if back:
                _strip(b, xa, xb, za, zb, ua, ub, y + t, levels, *back, True)
        if top:
            b.quad((xa, y, ta), (xb, y, tb), (xb, y + t, tb), (xa, y + t, ta), mat, col)
    for o in ops:
        _reveal(b, o, y, t, z0, rm, rc)
    if ends:
        for x, s in ((x0, 0), (x1, 1)):
            q = [(x, y + t, z0), (x, y, z0), (x, y, topf(x)), (x, y + t, topf(x))]
            b.quad(*(q[::-1] if s else q), mat, col)
    if hit:
        _wall_hits(b, x0, x1, z0, max(topf(x) for x in xs), y, t, ops)


def _reveal(b, o, y, t, z0, mat, col):
    P, n = o.outline(), 0
    V = [(x, yy, z) for x, z in P for yy in (y, y + t)]
    n = len(P)
    b.add(V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n - 1)], mat, col)
    if o.sill > z0 + 1e-4:
        l, r = P[0][0], P[-1][0]
        b.quad((l, y, o.sill), (r, y, o.sill), (r, y + t, o.sill), (l, y + t, o.sill), mat, col)


def _wall_hits(b, x0, x1, z0, z1, y, t, ops):
    x = x0
    for o in sorted((o for o in ops if o.walk), key=lambda o: o.cx):
        l, r = o.cx - o.w / 2, o.cx + o.w / 2
        if l > x:
            b.hit(x, y, z0, l, y + t, z1)
        if z1 > o.top + .05:
            b.hit(l, y, o.top, r, y + t, z1)
        x = r
    if x1 > x:
        b.hit(x, y, z0, x1, y + t, z1)


def _offset(P, d):
    out = []
    for i, p in enumerate(P):
        a, c = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]
        def nrm(u, v):
            l = math.dist(u, v) or 1
            return -(v[1] - u[1]) / l, (v[0] - u[0]) / l
        n1 = nrm(a, p) if i else nrm(p, c)
        n2 = nrm(p, c) if i < len(P) - 1 else n1
        mx, my = n1[0] + n2[0], n1[1] + n2[1]
        l = math.hypot(mx, my) or 1
        k = min(1.6, 1 / max(.4, (mx * n1[0] + my * n1[1]) / l)) / l
        out.append((p[0] + mx * k * d, p[1] + my * k * d))
    return out


def ribbon(b, P, y, inner, outer, depth, mat, col=WHITE, inside=True):
    """Raised band along an XZ polyline, offset to the left of its direction, in front of plane y."""
    A, B, n = _offset(P, inner), _offset(P, outer), len(P)
    V = [(x, yy, z) for Q, yy in ((A, y - depth), (B, y - depth), (A, y), (B, y)) for x, z in Q]
    run = [0.]
    for p, q in zip(P, P[1:]):
        run.append(run[-1] + math.dist(p, q))
    F, U = [], []
    for i in range(n - 1):
        F.append((n + i, i, i + 1, n + i + 1))
        U.append([(run[i], outer), (run[i], inner), (run[i + 1], inner), (run[i + 1], outer)])
        F += [(3 * n + i, n + i, n + i + 1, 3 * n + i + 1), (i, 2 * n + i, 2 * n + i + 1, i + 1)][:2 if inside else 1]
        U += [[(run[i], 0), (run[i], depth), (run[i + 1], depth), (run[i + 1], 0)]] * (2 if inside else 1)
    F += [(0, n, 3 * n, 2 * n), (2 * n - 1, n - 1, 3 * n - 1, 4 * n - 1)]
    U += [[(0, inner), (0, outer), (depth, outer), (depth, inner)]] * 2
    b.add(V, F, mat, col, U)


def band(b, o, y, inner, outer, depth, mat, col=WHITE, arch_only=False, inside=True):
    ribbon(b, o.curve() if arch_only else o.outline(), y, inner, outer, depth, mat, col, inside)


def panel(b, o, y, mat, col=WHITE):
    """Filled opening shape facing -Y."""
    for (xa, za), (xb, zb) in zip(o.curve(), o.curve()[1:]):
        _strip(b, xa, xb, o.sill, o.sill, za, zb, y, [], mat, col, False)


def jali(b, o, y, col=OFFWHITE):
    """Pierced screen of staggered bricks (texture M_Jali, white on near-black)."""
    panel(b, o, y, "M_Jali", col)


def dome(b, x, y, z, R, H, mat="M_PlasterWhite", col=OFFWHITE, n=24, ribs=0, rib_col=SKY, rib_w=.12, rib_h=.045,
         rows=7, bulge=.04, base=0., t0=0., t1=1., uv=None):
    """Low dome. Returns the function height(r)."""
    def at(t):
        a = t * math.pi / 2
        return R * math.cos(a) ** .94 * (1 + bulge * math.sin(2 * a)), H * math.sin(a)
    prof = [(R * 1.0, -base)] if base else []
    prof += [at(t0 + (t1 - t0) * i / rows) for i in range(rows + 1)]
    if t1 >= 1:
        prof[-1] = (0, H)
    b.lathe(x, y, z, prof, n, mat, col, uv=uv)
    for i in range(ribs):
        a, V, F = math.tau * (i + .5) / ribs, [], []
        tx, ty = -math.sin(a), math.cos(a)
        for k in range(rows):
            t = k / rows * .93
            r, h = at(t)
            w = min(rib_w, r * math.tau / ribs * .6) / 2
            for s, e in ((-1, -.01), (0, rib_h), (1, -.01)):
                rr, hh = r + e * math.cos(t * 1.57), h + e * math.sin(t * 1.57)
                V.append((x + rr * math.cos(a) + tx * w * s, y + rr * math.sin(a) + ty * w * s, z + hh))
        for k in range(rows - 1):
            for j in range(2):
                F.append((3 * k + j, 3 * k + j + 1, 3 * k + j + 4, 3 * k + j + 3))
        b.add(V, F, mat, rib_col)
    return lambda r: z + H * math.sqrt(max(0., 1 - (r / R) ** 2))


def finial(b, x, y, z, h, col=SKY, ring=GOLD, skirt=.40, lobes=10, n=8, mat="M_PlasterWhite", beads=3):
    """Turned finial: scalloped skirt, flared neck, stacked beads with gilt rings, spear tip."""
    if skirt:
        prof = [(skirt, -.02, .11), (skirt * .62, .06, .03), (.10, .27, 0), (.058, .42, 0)]
        b.lathe(x, y, z, [(r * h, q * h, col, a) for r, q, a in prof], lobes * 2, mat, col)
    p, z0, room = [(.05, .42 if skirt else .0, ring)], .42 if skirt else .1, .80
    step = (room - z0) / beads
    for i in range(beads):
        c, r = z0 + step * (i + .5), min(.075, step * .62) * (1 - .12 * i)
        p += [(r * .5, c - step * .46, ring), (r * .92, c - step * .24, col), (r, c + step * .08, col), (r * .5, c + step * .44, ring)]
    p += [(.055, .85, col), (0, 1., col)]
    b.lathe(x, y, z, [(r * h, q * h, c) for r, q, c in p], n, mat, col)


def leaf(b, x, z, ang, l, w, y, mat, col):
    """Flat relief leaf in the XZ plane, just proud of plane y."""
    c, s = math.cos(ang), math.sin(ang)
    b.add([(x + l * t * c - w * u * s, y - .008, z + l * t * s + w * u * c) for t, u in ((0, 0), (.45, -.5), (1, 0), (.45, .5))],
          [(0, 1, 2, 3)], mat, col)


def blossom(b, x, z, r, y, mat, col, n=6):
    for i in range(n):
        leaf(b, x, z, math.pi / 2 + math.tau * i / n, r, r * 3.0 / n, y, mat, col)


def flower_panel(b, o, y, col=WHITE):
    """Pointed panel showing one flowering plant of the sky-blue dome pattern (one repeat is 0.5 x 1 m)."""
    kx, kz = .36 / o.w, .93 / (o.top - o.sill)
    for (xa, za), (xb, zb) in zip(o.curve(), o.curve()[1:]):
        q = [(xa, o.sill), (xb, o.sill), (xb, zb), (xa, za)]
        b.quad(*[(x, y, z) for x, z in q], "M_DomePattern", col, [(.5 + (x - o.cx) * kx, .04 + (z - o.sill) * kz) for x, z in q])


def cornice(b, x0, x1, y, z, mat, col, d=.12, h=.14, teeth=None, tcol=None, tw=.16, tgap=.1):
    """Projecting course along the front, with optional dentils below."""
    b.box(x0, y - d, z, x1, y, z + h, mat, col, skip="k")
    if teeth:
        n = max(1, int((x1 - x0) / (tw + tgap)))
        p = (x1 - x0) / n
        for i in range(n):
            x = x0 + p * i + (p - tw) / 2
            b.box(x, y - d * .75, z - teeth, x + tw, y, z, mat, tcol or col, skip="kt")


def merlons(b, x0, x1, y, z, mat, col, pitch=.45, h=.42, t=.12, style="lotus"):
    """Parapet row: pointed lotus merlons, or diamonds joined at the corners."""
    n = max(1, round((x1 - x0) / pitch))
    p = (x1 - x0) / n
    for i in range(n):
        x = x0 + p * (i + .5)
        if style == "diamond":
            q = [(x, z), (x + p / 2, z + h / 2), (x, z + h), (x - p / 2, z + h / 2)]
        else:
            q = [(x - p * .42, z), (x + p * .42, z), (x + p * .44, z + h * .45), (x, z + h), (x - p * .44, z + h * .45)]
        m = len(q)
        V = [(a, y, c) for a, c in q] + [(a, y + t, c) for a, c in q]
        b.add(V, [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))]
              + [((k + 1) % m, k, k + m, (k + 1) % m + m) for k in (range(m) if style != "diamond" else (1, 2))], mat, col)


def balustrade(b, x0, x1, y, z, h, mat, col, post=2.4, t=.12, cap=None, hit=True, fill="M_Jali"):
    """Railing along X: posts and cap rail with a pierced panel between them."""
    n = max(1, round((x1 - x0) / post))
    p = (x1 - x0) / n
    b.box(x0, y - .02, z + h - .1, x1, y + t + .02, z + h, mat, cap or col, skip="b" if z < 1.6 else "")
    for yy, f in ((y + .03, 1), (y + t - .03, -1)):
        q = [(x0, yy, z), (x1, yy, z), (x1, yy, z + h - .1), (x0, yy, z + h - .1)]
        b.quad(*(q if f > 0 else q[::-1]), fill, col)
    for i in range(n + 1):
        x = x0 + p * i
        b.box(x - .1, y - .04, z, x + .1, y + t + .04, z + h + .08, mat, col)
    if hit:
        b.hit(x0, y, z, x1, y + t, z + h)


def stairs(b, x0, x1, y0, y1, z0, z1, n, mat, col=WHITE, hit=True):
    """Solid flight rising towards +Y."""
    rise, run = (z1 - z0) / n, (y1 - y0) / n
    P = []
    for i in range(n):
        P += [(y0 + run * i, z0 + rise * i), (y0 + run * i, z0 + rise * (i + 1))]
    P.append((y1, z1))
    V = [(x, y, z) for y, z in P for x in (x0, x1)]
    b.add(V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(P) - 1)], mat, col)
    for x, s in ((x0, 1), (x1, -1)):
        for i in range(n):
            ya, zb = y0 + run * i, z0 + rise * (i + 1)
            q = [(x, ya + run, z0), (x, ya, z0), (x, ya, zb), (x, ya + run, zb)]
            b.quad(*(q if s > 0 else q[::-1]), mat, col)
    if hit:
        b.hit(x0, y0, z0, x1, y1, z1)


def lo_arch(b, cx, w, sill, spring, rise, y, mat="M_Dark", col=WHITE, kind="point"):
    """Painted-on opening for LOD1."""
    panel(b, Op(cx, w, sill, spring, rise, kind, 4), y - .03, mat, col)


def lo_dome(b, x, y, z, R, H, col, tip, tipcol, n=10, mat="M_PlasterWhite"):
    b.lathe(x, y, z, [(R, 0), (R * .86, H * .55), (R * .45, H * .9), (tip * .09, H, tipcol), (tip * .09, H + tip * .5, tipcol),
                      (0, H + tip, tipcol)], n, mat, col)


def text(b, s, x, y, z, size, col, depth=.04, mat="M_Lettering", align="CENTER", bold=.012, font="NotoSans.ttf",
         space=1.0, sides=False, res=2, wide=1.):
    """Modelled letters facing -Y. z is the baseline, size is the cap height in metres."""
    key = (s, font, align, space, bold, sides, res)
    if key not in _text_cache:
        c = bpy.data.curves.new("tmp", "FONT")
        c.font = bpy.data.fonts.load(str(ROOT / "game/assets/fonts" / font), check_existing=True)
        c.body, c.align_x, c.resolution_u, c.extrude, c.offset, c.space_character = s, align, res, .5 if sides else 0, bold, space
        if not sides:
            c.fill_mode = "FRONT" if c.dimensions == "2D" else c.fill_mode
        o = bpy.data.objects.new("tmp", c)
        bpy.context.scene.collection.objects.link(o)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        _text_cache[key] = ([tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons
                                                                  if not sides or not all(me.vertices[i].co.z < -.49 for i in p.vertices)])
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
        bpy.data.curves.remove(c)
    V, F = _text_cache[key]
    k = size / .714                      # cap height of Noto Sans is 0.714 em
    b.add([(x + p[0] * k * wide, y - (p[2] + .5 if sides else 1) * depth, z + p[1] * k) for p in V], F, mat, col)
    return x + max(p[0] for p in V) * k * wide      # right edge


def flag(b, x, y, z, w=1.8, h=1.2):
    """National flag of Pakistan, waving gently, visible from both sides."""
    green, white, n = "#0b5a33", "#f4f4f0", 8
    at = lambda i, u: (x + w * i / n, y + .12 * math.sin(i * .9) * i / n, z + h * u - .06 * (i / n) ** 2)
    for i in range(n):
        q = [at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)]
        for f in (q, [(p[0], p[1] + .012, p[2]) for p in q[::-1]]):
            b.quad(*f, "M_Fabric", white if i < n // 4 else green)
    cx, cz, r = x + w * .62, z + h * .5, h * .3
    yy = lambda px: y + .12 * math.sin((px - x) / w * n * .9) * (px - x) / w
    P = [(cx + r * math.cos(a), cz + r * math.sin(a)) for a in [math.radians(95 + 25.0 * k) for k in range(12)]]
    ox, oz, r2 = cx + r * .30, cz + r * .26, r * .84
    Q = [(ox + r2 * math.cos(a), oz + r2 * math.sin(a)) for a in [math.radians(112 + 21.9 * k) for k in range(12)]]
    S = [(cx + r * .45 + r * (.34 if k % 2 == 0 else .14) * math.cos(math.tau * k / 10 + .9),
          cz + r * .4 + r * (.34 if k % 2 == 0 else .14) * math.sin(math.tau * k / 10 + .9)) for k in range(10)]
    for e in (-.02, .02):
        V = [(px, yy(px) + e, pz - .02) for px, pz in P + Q]
        F = [(k, k + 1, k + 13, k + 12) for k in range(11)]
        b.add(V, F if e < 0 else [f[::-1] for f in F], "M_Fabric", white)
        f = tuple(range(10))
        b.add([(px, yy(px) + e, pz) for px, pz in S], [f if e < 0 else f[::-1]], "M_Fabric", white)


def flagpole(b, x, y, z, h):
    b.cyl(x, y, z, z + h, .06, "M_Metal", "#dddddd", r1=.035, n=8)
    b.lathe(x, y, z + h, [(.0, 0), (.08, .06), (.0, .16)], 8, "M_Metal", GOLD)
    flag(b, x + .04, y, z + h - 1.45)
