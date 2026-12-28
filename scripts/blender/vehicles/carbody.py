"""Car body shells: a lower body lofted around its plan outline with real wheel
arches, and a greenhouse with separate glass. Both are built for x >= 0 and mirrored."""
import math

import bmesh
from mathutils import Vector

from vlib import BLACK, DARK, GLASS, PAINT, PLASTIC, RUBBER, WHITE, lerp


class Lower:
    """spec: L, W, nose (depth), tail (depth), p (corner squareness), z0(y), S(y) shoulder
    height, crown(y), side/front/rear offset profiles over v in 0..1, arches
    [(y, z, R)], ys extra side stations, rows, barrel, flare, width(y) optional."""

    def __init__(self, a, **k):
        self.a = a
        self.p = 3.0
        self.barrel, self.flare = 0.02, 0.012
        self.width = None
        self.nn = 7
        self.mat_fn = None
        self.arch_mat = (PAINT, WHITE)
        self.__dict__.update(k)
        self._columns()
        self._shell()

    # plan view half width at y, before profile offsets
    def half(self, y):
        w = self.W / 2 * (self.width(y) if self.width else 1.0)
        m = 2 * y / self.L
        return w - self.barrel * abs(m) ** 2.5

    def _end(self, sgn, depth, p):
        y1 = sgn * (self.L / 2 - depth)
        A, out = self.half(y1), []
        for i in range(self.nn):
            t = math.pi / 2 * (i / (self.nn - 1))
            x, h = math.sin(t) ** (2 / p), math.cos(t) ** (2 / p)
            n = Vector((x ** (p - 1) / A, h ** (p - 1) / depth)).normalized() if i else Vector((0, 1))
            if i == self.nn - 1:
                n = Vector((1, 0))
            out.append((A * x, y1 + sgn * depth * h, n.x, sgn * n.y, None))
        return out

    def _columns(self):
        front, rear = self._end(-1, self.nose, self.p), self._end(1, self.tail, getattr(self, 'pr', self.p))
        ys = {}
        lo, hi = front[-1][1], rear[-1][1]
        for y in self.ys:
            ys[y] = None
        for (c, z, R) in self.arches:
            for y in list(ys):
                if abs(y - c) < R + .03:
                    del ys[y]
            ys[c - R - .006] = ys[c + R + .006] = None
            for i in range(self.na + 1 if hasattr(self, 'na') else 9):
                k = (self.na if hasattr(self, 'na') else 8)
                t = math.pi * i / k
                ys[c - R * math.cos(t)] = z + R * math.sin(t)
        side = [(self.half(y), y, 1.0, 0.0, ys[y]) for y in sorted(ys) if lo + .02 < y < hi - .02]
        self.cols = front + side + rear[::-1]
        self.i_front, self.i_rear = self.nn - 1, len(self.cols) - self.nn

    def top(self, x, y):
        w = max(self.half(y), .01)
        return self.S(y) + self.crown(y) * (1 - min(1, abs(x) / w) ** 2.4)

    def point(self, k, v):
        x, y, nx, ny, arch = self.cols[k]
        z0 = self.z0(y)
        zt = self.top(x, y) if abs(ny) > .02 else self.S(y)
        z = z0 + v * (zt - z0)
        if arch is not None:
            z = max(z, arch)
        vv = (z - z0) / (zt - z0)
        d = nx * nx * self.side(vv)
        d += ny * ny * (self.front(vv) if ny < 0 else self.rear(vv))
        for (c, zc, R) in self.arches:
            r = math.hypot(y - c, z - zc)
            if abs(ny) < .9:
                d += self.flare * math.exp(-((r - R) / .055) ** 2) * nx
        return Vector((max(0, x + nx * d), y + ny * d, z))

    def _shell(self):
        a, rows = self.a, self.rows
        G = [[self.point(k, v) for v in rows] for k in range(len(self.cols))]
        self.G = G
        self.f0 = len(a.F)
        n, m = len(G), len(rows)
        verts = [p for c in G for p in c]
        faces, mats, cols = [], [], []
        for k in range(n - 1):
            for r in range(m - 1):
                f = [k * m + r, (k + 1) * m + r, (k + 1) * m + r + 1, k * m + r + 1]
                c = sum((verts[i] for i in f), Vector()) / 4
                mc = self.mat_fn(k, r, c) if self.mat_fn else (PAINT, WHITE)
                faces.append(f)
                mats.append(mc[0])
                cols.append(mc[1])
        a.add(verts, faces, mats, cols, out=(0, 0, .5))
        self._arches()

    def _arches(self):
        a = self.a
        for (c, z, R) in self.arches:
            ks = [k for k, q in enumerate(self.cols) if q[4] is not None and abs(q[1] - c) <= R + 1e-6]
            edge = [self.G[k][0] for k in ks]
            lip = [p + Vector((-.035, 0, 0)) for p in edge]
            a.grid([edge, lip], *self.arch_mat, out=(edge[0].x, c, z), inward=True)
            xi = edge[0].x - .34
            inner = [Vector((xi, p.y, p.z)) for p in edge]
            a.grid([lip, inner], DARK, out=(xi, c, z), inward=True)
            mid = Vector((xi, c, z - .02))
            a.add(inner + [mid], [[i, i + 1, len(inner)] for i in range(len(inner) - 1)], DARK,
                  out=(xi - 1, c, z))

    def inner(self, col, th=.02, mat=PLASTIC, step=3):
        """Back side of the shell for open vehicles."""
        P = [[p - Vector((q[2], q[3], 0)) * th for p in g[::step]] for q, g in zip(self.cols, self.G)]
        for row in P:
            for p in row:
                p.x = max(p.x, 0)
        self.a.grid(P, mat, col, out=(0, 0, .5), inward=True)

    def floor(self, z, mat=PLASTIC, col=(.06, .06, .065)):
        """Horizontal plate inside the outline, seen from above and below."""
        ring = [Vector((q[0] * .97, q[1] * .99, z)) for q in self.cols]
        ring[0].x = ring[-1].x = 0
        n = len(ring)
        for up in (1, -1):
            self.a.add([p + Vector((0, 0, .004 * up)) for p in ring], [[i, i + 1, n - 2 - i, n - 1 - i] for i in range((n - 1) // 2)],
                       mat, col, out=(0, 0, z - up))

    def lid(self, y_a, y_b, mat=PAINT, col=WHITE, under=None):
        """Hood (from the nose) or deck (to the tail) covering y_a..y_b, plus one
        long row to the column nearest `under`, hidden below the windscreen."""
        front = y_a < self.cols[self.i_front][1]
        ends = range(self.nn) if front else range(len(self.cols) - 1, self.i_rear - 1, -1)
        loop = [self.G[k][-1] for k in ends]
        X = [p.x / loop[-1].x for p in loop]
        ks = [k for k in range(self.i_front, self.i_rear + 1) if y_a <= self.cols[k][1] <= y_b]
        if not front:
            ks = ks[::-1]
        if under is not None:
            ks.append(min(range(self.i_front, self.i_rear + 1), key=lambda k: abs(self.cols[k][1] - under)))

        def row(e, y, ze):
            return [Vector((e.x * s, y, self.top(e.x * s, y) if i < len(X) - 1 else ze))
                    for i, s in enumerate(X)]
        P = [loop]
        base = row(loop[-1], loop[-1].y, loop[-1].z)
        for t in (.16, .5):
            P.append([p.lerp(q, t) if i < len(X) - 1 else p for i, (p, q) in enumerate(zip(loop, base))])
            for q in P[-1][:-1]:
                q.z = self.top(q.x, q.y) - (1 - t) ** 3 * .012
        for k in ks:
            e = self.G[k][-1]
            r = row(e, e.y, e.z)
            r[-1] = e
            P.append(r)
        self.a.grid(P, mat, col, out=(0, loop[0].y * .8, -3))
        return P

    def tub(self, y_a, y_b, zf, inset=.07, col=(.05, .05, .055), floor_col=(.03, .03, .032), top_off=-.02,
            mat=PLASTIC):
        """Inside faces of doors and bulkheads plus the floor (x >= 0)."""
        ks = [k for k in range(len(self.cols)) if y_a <= self.cols[k][1] <= y_b and self.cols[k][2] > .5]
        up = [self.G[k][-1] + Vector((-inset, 0, top_off)) for k in ks]
        up = [Vector((0, up[0].y, up[0].z))] + up + [Vector((0, up[-1].y, up[-1].z))]
        dn = [Vector((p.x, p.y, zf)) for p in up]
        c = Vector((0, (y_a + y_b) / 2, zf + .3))
        self.a.grid([up, dn], mat, col, out=c, inward=True)
        self.a.add(dn, [list(range(len(dn)))], PLASTIC, floor_col, out=(0, c.y, -5))


def greenhouse(a, g, *, front, rear, sides, xb, xt, zb, zr, bow_side=.035, rows=(0, .06, .48, .93),
               drop=.05, bow=.05, crown=.03, seal=0, liner=None, nn=5, mat=PAINT,
               col=WHITE, front_glass=True, rear_glass=True, roof_mat=None, roof_ys=None, glass_rows=None,
               face_mat=None):
    """a gets pillars and roof, g gets glass.
    front/rear = (y base, y top, half width base, half width top, plan bow).
    sides = [(y base, y top, 'g', 'p' or 'o')]: glass, panel or open bay after each line.
    xb(y), xt(y), zb(x, y), zr(y): base half width, top half width, base and roof heights."""
    base, top, kind = [], [], []
    drop = drop if callable(drop) else (lambda y, d=drop: d)

    def end(e, rev, glass):
        yb, yt, wb, wt, b = e
        L = []
        for j in range(nn):
            s = j / (nn - 1)
            q = -b * (1 - s ** 2.2) if not rev else b * (1 - s ** 2.2)
            L.append((Vector((wb * s, yb + q, zb(wb * s, yb + q))),
                      Vector((wt * s, yt + q * .8, zr(yt + q * .8) - drop(yt) + crown * .5 * (1 - s * s))),
                      'g' if glass else 'p'))
        return L[::-1] if rev else L
    F = end(front, False, front_glass)
    F[-1] = (F[-1][0], F[-1][1], 'p')
    S = [(Vector((xb(yb), yb, zb(xb(yb), yb))), Vector((xt(yt), yt, zr(yt) - drop(yt))), k) for yb, yt, k in sides]
    S[-1] = (S[-1][0], S[-1][1], 'p')
    B = end(rear, True, rear_glass)
    cols = F + S + B
    n = len(cols)
    for i, (b0, t0, k) in enumerate(cols):
        base.append(b0)
        top.append(t0)
        kind.append(k)
    # horizontal normals for the bow
    N = []
    for i in range(n):
        d = base[min(i + 1, n - 1)] - base[max(i - 1, 0)]
        v = Vector((-d.y, d.x, 0)) * -1
        v = v.normalized()
        if i in (0, n - 1):
            v = Vector((0, -1 if i == 0 else 1, 0))
        N.append(v)
    P = []
    for i in range(n):
        side = abs(N[i].x)
        k = lerp(bow, bow_side, side)
        P.append([base[i].lerp(top[i], t) + N[i] * k * math.sin(math.pi * t) for t in rows])
        t = top[i]
        inn = Vector((-N[i].x, -N[i].y, 0))
        d = drop(t.y)
        P[i] += [t, t + inn * d * .5 + Vector((0, 0, d * .55)), t + inn * d * 1.5 + Vector((0, 0, d * .93))]
        for q in P[i]:
            q.x = max(q.x, 0) if i not in (0, n - 1) else 0
    m = len(P[0])
    gr = glass_rows or (1, len(rows) - 1)
    f0 = len(a.F)
    idx = [p for r in P for p in r]
    bf, gf, bm_, bc_ = [], [], [], []
    for i in range(n - 1):
        for j in range(m - 1):
            f = [i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1]
            if kind[i] == 'g' and gr[0] <= j < gr[1]:
                gf.append(f)
            elif kind[i] != 'o' or not gr[0] - 1 <= j < gr[1]:
                bf.append(f)
                mc = face_mat(i, j, sum((idx[q] for q in f), Vector()) / 4) if face_mat else (mat, col)
                bm_.append(mc[0])
                bc_.append(mc[1])
    ctr = (0, (front[0] + rear[0]) / 2, zb(0, 0))
    a.add(idx, bf, bm_, bc_, out=ctr)
    if liner:
        inn = []
        for i in range(n):
            for j in range(m):
                p = P[i][j]
                inn.append(p - N[i] * .03 - Vector((0, 0, .025 if j >= m - 3 else 0)))
                if i in (0, n - 1):
                    inn[-1].x = 0
        a.add(inn, [list(f) for f in bf], PLASTIC, liner, out=ctr, inward=True)
    # roof skin: transverse rows between left and right edge loops
    loopF = [P[i][-1] for i in range(nn)]
    loopB = [P[n - 1 - i][-1] for i in range(nn)]
    X = [p.x / loopF[-1].x for p in loopF]
    ks = list(range(nn, nn + len(S)))
    rowsR = [loopF]
    for k in ks:
        e = P[k][-1]
        rowsR.append([Vector((e.x * s, e.y, e.z + crown * (1 - s ** 2))) for s in X[:-1]] + [e])
    rowsR.append(loopB)
    # keep the y order monotone: rows on the roof follow the top line
    a.grid(rowsR, *(roof_mat or (mat, col)), out=(0, ctr[1], -5))
    if liner:
        a.grid([[p - Vector((0, 0, .03)) for p in r] for r in rowsR], PLASTIC, liner,
               out=(0, ctr[1], -5), inward=True)
    _glass(a, g, idx, gf, seal, ctr)
    return P, f0


def _glass(a, g, idx, gf, seal, ctr):
    """Split glass bays into a rubber seal (body) and a slightly recessed pane."""
    if not gf:
        return
    if not seal:
        used = sorted({i for f in gf for i in f})
        mp = {i: k for k, i in enumerate(used)}
        g.add([idx[i] for i in used], [[mp[i] for i in f] for f in gf], GLASS, WHITE, out=ctr)
        return
    bm = bmesh.new()
    vs = {}
    c = Vector(ctr)
    s = 0
    for f in gf:
        p = [idx[i] for i in f]
        s += (p[2] - p[0]).cross(p[3] - p[1]).dot(sum(p, Vector()) / 4 - c)
    for f in gf:
        q = []
        for i in f:
            if i not in vs:
                vs[i] = bm.verts.new(idx[i])
            q.append(vs[i])
        bm.faces.new(q if s > 0 else q[::-1])
    # weld the panes that touch at x = 0 is left to the mirror step
    border = [e for e in bm.edges if e.is_boundary]
    mid = [e for e in border if all(abs(v.co.x) < 1e-6 for v in e.verts)]
    r = bmesh.ops.inset_region(bm, faces=list(bm.faces), thickness=seal, depth=-.004,
                               use_boundary=True, use_even_offset=True)
    rim = set(r['faces'])
    if mid:     # the centre line is not an edge of the pane
        for v in bm.verts:
            if v.co.x < seal * 1.3:
                v.co.x = 0
    bm.verts.index_update()
    for acc, faces, mat, col in ((a, [f for f in bm.faces if f in rim], RUBBER, BLACK),
                                 (g, [f for f in bm.faces if f not in rim], GLASS, WHITE)):
        used = sorted({v.index for f in faces for v in f.verts})
        mp = {i: k for k, i in enumerate(used)}
        bm.verts.ensure_lookup_table()
        acc.add([bm.verts[i].co.copy() for i in used], [[mp[v.index] for v in f.verts] for f in faces],
                mat, col, out=ctr)
    bm.free()


def seat(a, x, y, z, w=.48, col=(.10, .10, .11), back=.55, recline=12, d=.48):
    """Open-vehicle seat; (x, y, z) is the centre of the cushion top, occupant faces -Y."""
    r = math.radians(recline)
    a.box((x, y, z - .05), (w, d, .10), PLASTIC, col, bevel=.03)
    a.box((x, y + d / 2 + math.sin(r) * back / 2, z + math.cos(r) * back / 2), (w, .09, back), PLASTIC, col,
          bevel=.03, rot=(-recline, 0, 0))


def steering_wheel(a, c, r=.185, tilt=25, col=BLACK, n=12):
    """Rim, hub and spokes. tilt = angle of the wheel plane from vertical."""
    t = math.radians(tilt)
    nrm = Vector((0, math.cos(t), math.sin(t)))
    u, v = Vector((1, 0, 0)), Vector((0, -math.sin(t), math.cos(t)))
    c = Vector(c)
    a.tube([c + (u * math.cos(q) + v * math.sin(q)) * r for q in (2 * math.pi * i / n for i in range(n))],
           .013, PLASTIC, col, n=4, ring=True)
    for q in (0, 180, 270):
        q = math.radians(q)
        a.cyl(c - nrm * .02, c + (u * math.cos(q) + v * math.sin(q)) * r, .011, PLASTIC, col, n=3, caps=False)
    a.cyl(c - nrm * .35, c, .025, PLASTIC, col, n=6)


def mirror_pod(a, base, h=.12, w=.19, mat=PAINT, col=WHITE, arm=.05, d=.09):
    """Door mirror on the +X side with its glass facing the rear."""
    x, y, z = base
    a.box((x + arm / 2, y, z), (arm + .04, .05, .035), PLASTIC, BLACK)
    cx = x + arm + w / 2 - .01
    a.box((cx, y - .01, z + .035), (w, d, h), mat, col, bevel=.03)
    q, s, t = y - .01 + d / 2 + .002, w * .40, h * .36
    a.add([(cx - s, q, z + .035 - t), (cx + s, q, z + .035 - t), (cx + s, q, z + .035 + t), (cx - s, q, z + .035 + t)],
          [[0, 1, 2, 3]], GLASS, out=(cx, y - 1, z))


def plate(a, c, cell, w=.44, face=-1, lean=0.0, h=None):
    """Number plate from the art sheet. face -1 looks to -Y, +1 to +Y; lean tips the top back."""
    x, y, z = c
    h = h or w / 4
    q, s = face, -face * w / 2 * -1
    y0, y1 = y + q * .006, y + q * .006 - q * lean
    s = w / 2 * (1 if face < 0 else -1)
    a.art((x - s, y0, z - h / 2), (x + s, y0, z - h / 2), (x + s, y1, z + h / 2), (x - s, y1, z + h / 2), cell,
          out=(x, y - q, z))
