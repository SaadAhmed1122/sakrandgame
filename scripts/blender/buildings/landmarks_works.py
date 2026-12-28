"""Working landmarks: flour mill, brick kiln, garage."""
import math

from meshlib import Builder, shade
from furnish import bench, bulb, chair, charpoy, drum, heap, lamp_post, sack_pile, table, tube_light, tyre
from houses import block, door
from parts import corrugated, interior, pipe, rebar, shelves, shutter, streaks, tank, window
from sites import gable, ladder, lattice, mass, pad, post, slab, stack, text_board, tree, walls

P, C, B, WD, ST, RU, CO = "M_Plaster", "M_Concrete", "M_Brick", "M_Wood", "M_Metal", "M_MetalRust", "M_MetalCorrugated"
CREAM = "#ead9b4"


def gate(b, w, h, name, col, size=.7, mat=B):
    for s in (-1, 1):
        x = s * (w / 2 + .4)
        mass(b, x - .4, -.05, 0, x + .4, .75, h, mat, 1.0, skip="d")
        b.box(x - .48, -.13, h, x + .48, .83, h + .15, C)
        b.solid(x - .4, -.05, x + .4, .75, h)
    text_board(b, name, 0, .2, h + .15, w + 1.6, 1.25, size, col, t=.2)


def flour_mill():
    """Tall mill block, grain silos with gantry, godowns, loading dock, weighbridge and boiler stack. Lot 66 x 60."""
    b = Builder(331)
    pad(b, -33, 0, 33, 60, "M_Dirt")
    b.face([(-5, 0, .06), (5, 0, .06), (5, 30, .06), (-5, 30, .06)], C, .9)
    walls(b, -33, 0, 33, 60, 2.6, B, 1.0, (-5, 5), .3)
    gate(b, 10, 5, "SAKRAND FLOUR MILLS", "#a8322c", .85)
    b.sign_quad(-12, -.18, 1.6, 5)
    # mill block
    H = [(-7 + 3.8 * i, -5.2 + 3.8 * i, 3.6 * k + 1.2, 3.6 * k + 2.8) for k in range(4) for i in range(4)]
    H = [h for h in H if h[2] > 2]
    H += [(-6.5, -3.5, .9, 3.4), (3.0, 6.0, .9, 3.4)]
    b.wall(-8.5, 8.5, 0, 15, 32, P, CREAM, H, .25)
    for h in H[:-2]:
        b.box(h[0] - .1, 31.7, h[3] + .05, h[1] + .1, 32, h[3] + .13, C, skip="b")
        b.face([(h[0], 32.18, h[2]), (h[1], 32.18, h[2]), (h[1], 32.18, h[3]), (h[0], 32.18, h[3])], "M_Glass")
        b.bar(((h[0] + h[1]) / 2, 32.12, h[2]), ((h[0] + h[1]) / 2, 32.12, h[3]), .06, ST, .5)
        b.bar((h[0], 32.12, h[2] + .8), (h[1], 32.12, h[2] + .8), .05, ST, .5)
    with b.both():
        for x, o in ((-8.5, 1), (8.5, -1)):
            b.face([(x, 46, 0), (x, 32, 0), (x, 32, 15), (x, 46, 15)][::o], P, CREAM)
        b.face([(8.5, 46, 0), (-8.5, 46, 0), (-8.5, 46, 15), (8.5, 46, 15)], P, CREAM)
        b.face([(-8.5, 32, 14.4), (8.5, 32, 14.4), (8.5, 46, 14.4), (-8.5, 46, 14.4)], "M_Roof")
        b.box(-3.5, 35, 14.4, 3.5, 41, 18, P, CREAM, skip="d")
    for k in range(1, 4):
        b.box(-8.56, 31.94, 3.6 * k + .5, 8.56, 32, 3.6 * k + .75, C, 1.0, skip="b")
    for x in (-8.5, -.35, 7.8):
        b.box(x, 31.85, 0, x + .7, 32, 15, C, 1.0, skip="bd")
    interior(b, -7.5, -2.5, .9, 4.2, 32.25, 38, P, .7, .25)
    interior(b, 2.0, 7.0, .9, 4.2, 32.25, 38, P, .7, .25)
    sack_pile(b, -6.4, 35, .9, nx=4, nz_=6, col="#efe8d8")
    sack_pile(b, 3.2, 35, .9, nx=4, nz_=5, col="#efe8d8")
    text_board(b, "FLOUR MILLS", 0, 31.7, 15.0, 13, 1.7, 1.35, "#a8322c", t=.25)
    mass(b, -8, 29, 0, 8, 32, .9, C, 1.0, skip="db")   # dock
    slab(b, -8.4, 8.4, 28.6, 32, 4.4, .16, CO, "#e0d8c8")
    for x in (-8, -2.7, 2.7, 8):
        b.tube([(x, 28.8, 4.4), (x, 32, 6.0)], .05, ST, .6)
        post(b, x, 29.2, 0, 4.4, .22, ST, "#7fa8d0")
        b.solid(x - .15, 29.05, x + .15, 29.35, 4.4)
    for i in range(3):
        sack_pile(b, -1.6 + .3 * i, 30.2 + .5 * i, .9, nx=3, nz_=4 - i, col="#efe8d8")
    b.solid(-8, 29, 8, 32, .9)
    b.solid(-8.5, 32, 8.5, 46, 15)
    for i in range(4):
        tube_light(b, -6 + 4 * i, 30.2, 4.25, 1.4, fx=(i % 2 == 0))
    ladder(b, 7.4, 31.6, 5, 14.8)
    # silos
    for i in range(4):
        x, y = 15.4 + 7.0 * (i % 2), 34 + 7.2 * (i // 2)
        b.lathe([(3.1, 1.2), (3.1, 11.0), (.5, 13.0), (.5, 13.4), (.02, 13.4)], CO, "#e8ecee", 14, x, y)
        with b.lod1():
            b.lathe([(3.1, 0), (3.1, 11.0), (.05, 13.3)], CO, "#e8ecee", 9, x, y)
        b.lathe([(3.3, 0), (3.3, 1.2), (3.1, 1.21)], C, 1.0, 14, x, y)
        for z in (3.6, 6.1, 8.6, 11.0):
            b.lathe([(3.11, z - .06), (3.17, z), (3.11, z + .06)], ST, .75, 14, x, y)
        b.solid(x - 2.8, y - 2.8, x + 2.8, y + 2.8, 13)
        ladder(b, x + 1.2, y - 3.05, .3, 11)
    for y in (34, 41.2):   # gantries
        mass(b, 8.4, y - .5, 13.5, 24.5, y + .5, 14.3, CO, "#c8b8a0")
        for x in (12, 18.9):
            b.bar((x, y, 13.5), (x, y, 11 if x > 13 else 0), .2, ST, .7)
    lattice(b, 11.4, 30.8, 15.5, 1.6, 1.6, 8, ST, "#c8a070", .07)
    b.box(10.9, 30.3, 0, 11.9, 31.3, 16.5, CO, "#d8d0c0", skip="d")
    b.solid(10.5, 30, 12.3, 31.8, 16)
    b.tube([(11.4, 31, 16), (15.4, 34, 13.6)], .22, ST, .8, 6)
    # boiler house and stack
    block(b, 13, 48, 27, 57, 5.2, B, 1.0, holes=[(15, 18, 0, 3.6), (20, 22, 1.6, 3.2), (23.6, 25.6, 1.6, 3.2)])
    b.solid(13, 48, 27, 57, 5.2)
    interior(b, 14.6, 18.4, 0, 4.4, 48.3, 54, B, .5, .15)
    chimney(b, 24.6, 53.6, 26, 1.5, .85, 1)
    # godowns
    for k, y in enumerate((14, 36)):
        x0, x1, y1 = -30, -15, y + 15
        with b.both():
            for a in ([(x0, y, 0), (x1, y, 0), (x1, y, 5.4), (x0, y, 5.4)], [(x1, y1, 0), (x0, y1, 0), (x0, y1, 5.4), (x1, y1, 5.4)],
                      [(x0, y1, 0), (x0, y, 0), (x0, y, 5.4), (x0, y1, 5.4)]):
                b.face(a, B)
        with b.at(x1, y + 7.5, 0, rz=90):
            b.wall(-7.5, 7.5, 0, 5.4, 0, B, 1.0, [(-5.6, -1.6, .1, 3.8), (1.6, 5.6, .1, 3.8)], .3)
            shutter(b, -5.6, -1.6, .1, 3.8, .12, .75 if k == 0 else 0, "#8fb0a0")
            shutter(b, 1.6, 5.6, .1, 3.8, .12, 0, "#8fb0a0")
            if k == 0:
                interior(b, -6, -1, .1, 4.5, .3, 8, B, .5, .15)
                sack_pile(b, -5, 3, .1, nx=4, nz_=8)
            for x in (-7.3, 0, 7.3):
                b.box(x - .2, -.12, 0, x + .2, 0, 5.4, B, .9, skip="bd")
            b.text(f"GODOWN {k + 1}", 0, -.05, 4.3, .8, "#ffffff")
        gable(b, x0 - .4, x1 + .4, y - .3, y1 + .3, 5.4, 7.8, ends=(B, 1.0))
        for i in range(3):
            b.lathe([(.35, 7.7), (.35, 8.2), (.55, 8.25), (.1, 8.6)], ST, .8, 7, x0 + 3 + 4.5 * i, y + 7.5)
        b.solid(x0, y, x1, y1, 5.4)
    # weighbridge, office, sacks, wheat heap
    mass(b, 7, 8, 0, 10.6, 18, .22, ST, .55, skip="d")
    b.box(6.8, 7.8, 0, 10.8, 18.2, .1, C, "#e0b321", skip="d")
    block(b, 13, 8, 20, 13, 3.8, P, CREAM, holes=[(13.8, 14.9, .1, 2.5), (15.8, 19, 1.0, 2.4)], front="M_PaintTint")
    door(b, 13.8, 14.9, 2.5, 8.16, .1)
    window(b, 15.8, 19, 1.0, 2.4, 8.16, panes=3, bars=7)
    slab(b, 12.8, 20.2, 6.9, 8, 2.8, .1, C)
    b.text("WEIGH OFFICE", 16.5, 7.97, 3.2, .42, "#7a2a20")
    b.solid(13, 8, 20, 13, 3.8)
    for i in range(3):
        stack(b, 23 + 3 * i, 10, 0, 2.2, 3.4, 1.5 + .4 * i, "M_Fabric", "#e0cc9c", 2)
        b.solid(21.9 + 3 * i, 8.3, 24.1 + 3 * i, 11.7, 2)
    with b.both():
        heap(b, 24, 22, .04, 4.4, "M_Plastic", "#d8a850", 1.8, 12)
    heap(b, 19.4, 21, .04, 2.6, "M_Plastic", "#cf9c48", 1.0, 10)
    b.solid(21, 19, 27, 25, 1.5)
    tank(b, -6, 43, 14.4, 1.1, 2)
    for x, y in ((-9, 6), (29, 28), (-10, 52), (30, 4)):
        tree(b, x, y, 0, 7.5, 2.6)
    for x, y, r in ((-7.4, 12, 90), (10.6, 26, -90), (-11, 33, 90)):
        lamp_post(b, x, y, 0, 8, 1.8, r)
        b.solid(x - .12, y - .12, x + .12, y + .12, 8)
    streaks(b, -8, 8, 14.9, 32, P, CREAM, 7, 2.6)
    return kiln_brick(b)


def kiln_brick(b):
    """Swap the dark red facing brick for the local orange-tan brick."""
    warm = (1.0, .6, .44)
    for m in (b.hi, b.low):
        m.faces = [(i, "M_Brick", uv, [tuple(v * k for v, k in zip(c, warm)) for c in cols], s) if mat == "M_BrickRed" else (i, mat, uv, cols, s)
                   for i, mat, uv, cols, s in m.faces]
    return b


def chimney(b, x, y, h, r0, r1, smoke, mat="M_BrickRed", n=14, base=2.2, z0=0):
    """Tapering brick stack with bands, square base, ladder hoops and a smoke empty."""
    mass(b, x - base, y - base, z0, x + base, y + base, z0 + 2.6, mat, 1.0, skip="d")
    b.box(x - base - .12, y - base - .12, z0 + 2.6, x + base + .12, y + base + .12, z0 + 2.85, mat, .85)
    prof = [(r0 + (r1 - r0) * t, z0 + 2.8 + (h - 2.8) * t) for t in (0, .25, .5, .75, 1)]
    b.lathe(prof, mat, 1.0, n, x, y)
    with b.lod1():
        b.lathe([prof[0], prof[-1]], mat, 1.0, 8, x, y)
    for t in (.5, .8):
        r, z = r0 + (r1 - r0) * t, z0 + 2.8 + (h - 2.8) * t
        b.lathe([(r, z), (r + .1, z + .1), (r + .1, z + .35), (r, z + .45)], mat, .8, n, x, y)
    top = z0 + h
    b.lathe([(r1, top - .8), (r1 + .2, top - .5), (r1 + .2, top), (r1 - .15, top), (r1 - .2, top - 1.2)], mat, .5, n, x, y)
    for i in range(int(h / 1.1)):
        z = z0 + 3.2 + i
        if z < top - 1:
            r = r0 + (r1 - r0) * (z - z0 - 2.8) / (h - 2.8)
            b.tube([(x - .2, y - r + .03, z), (x - .2, y - r - .2, z), (x + .2, y - r - .2, z), (x + .2, y - r + .03, z)], .02, ST, .5)
    b.marker("Smoke", x, y, top + .2)
    b.solid(x - base, y - base, x + base, y + base, h)


def brick_kiln():
    """Bull's trench kiln: oval earth ring with firing holes, tall central stack, brick rows and huts. Lot 60 x 50."""
    b = Builder(332)
    earth = "#d8a078"
    pad(b, -30, 0, 30, 50, "M_Dirt", "#f0c8a8")
    cx, cy, L, R0, R1, n = 0, 27, 9, 8.0, 13.0, 40

    def oval(r, i):
        a = math.tau * i / n
        x, y = math.cos(a) * r, math.sin(a) * r
        return cx + x + (L if x > 0 else -L if x < 0 else 0) * (1 if abs(x) > 1e-6 else 0), cy + y
    wob = [.12 * math.sin(i * 2.3) for i in range(n)]
    ring = lambda r, z: [(*oval(r + wob[i], i), z + wob[(i * 3) % n] * .5) for i in range(n)]
    rows = [ring(R1 + 1.3, 0), ring(R1 + .3, 1.9), ring(R0, 2.0), ring(R0 - .5, .06)]
    b.grid(rows, "M_BrickRed", lambda r, c: shade(("#c89070", "#e0a888", "#e8b090", "#b07858")[r], .85 + .15 * ((c * 7) % 3) / 2), closed=True, smooth=False)
    with b.lod1():
        b.grid([[p for i, p in enumerate(q) if i % 4 == 0] for q in rows], "M_BrickRed", "#d0987a", closed=True, smooth=False)
    for i in range(0, n, 2):   # feed holes with iron lids
        for r in (R0 + 1.2, R0 + 3.4):
            x, y = oval(r, i)
            b.lathe([(.26, 1.9), (.24, 2.12), (.05, 2.16)], RU, .9, 7, x, y)
    for i in (1, 6, 14, 19, 26, 31, 34):   # smouldering wicket openings
        (x0, y0), (x1, y1) = oval(R1 + .95, i), oval(R1 + .95, i + 1)
        mx, my, dx, dy = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0
        k = .7 / math.hypot(dx, dy)
        ox, oy = dy * k * .5, -dx * k * .5
        q = [(mx - dx * k + ox, my - dy * k + oy), (mx + dx * k + ox, my + dy * k + oy)]
        if ((q[0][0] - cx) * (q[1][1] - cy) - (q[0][1] - cy) * (q[1][0] - cx)) < 0:
            q = q[::-1]
        b.face([(*q[0], .1), (*q[1], .1), (*q[1], 1.3), (*q[0], 1.3)], "M_Dark")
    chimney(b, cx, cy, 30, 1.9, 1.0, 1, mat="M_BrickRed", n=16, base=2.6)
    for s in (-1, 1):   # flue to the ring
        x0, x1 = sorted((cx + s * 2.6, cx + s * 9.4))
        mass(b, x0, cy - .8, 0, x1, cy + .8, 1.7, "M_BrickRed", .9, skip="d")
        b.solid(x0, cy - .8, x1, cy + .8, 1.7)
    for x0, y0, x1, y1 in ((-L - 1, cy - R1 - .8, L + 1, cy - R0 + .2), (-L - 1, cy + R0 - .2, L + 1, cy + R1 + .8),
                           (-L - R1 - .8, cy - 7, -L - 6.6, cy + 7), (L + 6.6, cy - 7, L + R1 + .8, cy + 7)):
        b.solid(x0, y0, x1, y1, 2.0)
    for s in (-1, 1):   # corners of the ring
        for t in (-1, 1):
            xs = sorted((s * (L + 1), s * (L + 9.4)))
            ys = sorted((cy + t * 6.8, cy + t * 10.6))
            b.solid(xs[0], ys[0], xs[1], ys[1], 2.0)
    # ramp and stacks on the ring
    with b.both():
        b.face([(-4, 8.6, .05), (-1.4, 8.6, .05), (-1.4, 13.8, 1.95), (-4, 13.8, 1.95)], "M_Dirt", earth)
    for x in (-4, -1.4):
        q = [(x, 8.6, .02), (x, 13.8, 0), (x, 13.8, 1.95)]
        b.face(q if x > -2 else q[::-1], "M_BrickRed", .8)
    for i in range(5):
        stack(b, -7 + 3.4 * i + (1.2 if i > 1 else 0), 17.0, 1.95, 1.4, .8, .7 + .2 * (i % 3), "M_BrickRed", 1.0, 2)
    # green brick drying rows and fired stacks
    for i in range(6):
        y = 3.0 + 1.5 * i
        for j in range(5):
            stack(b, -27.4 + 2.5 * j, y, 0, 2.2, .5, .75 + .1 * ((i + j) % 3), "M_BrickOchre", "#e0c0a0", 1)
    b.solid(-28.6, 2.6, -16.2, 10.9, .9)
    for i in range(4):
        for j in range(2):
            w = 3.2 if (i + j) % 3 else 2.4
            stack(b, 14.5 + 3.8 * i, 4.6 + 4.6 * j, 0, w, 2.2, 1.7 + .4 * ((i * 2 + j) % 3), "M_BrickRed", (1.0, "#f0b0a0", .85)[(i + j) % 3], 3)
            b.solid(14.5 + 3.8 * i - w / 2, 3.5 + 4.6 * j, 14.5 + 3.8 * i + w / 2, 5.7 + 4.6 * j, 2.6)
    g = b.rng
    for i in range(46):   # loose bricks
        with b.at(9 + 18 * g.random(), 12.0 * g.random() + 1, .03, rz=360 * g.random()):
            b.box(-.12, -.06, 0, .12, .06, .07, "M_BrickRed", .8 + .3 * g.random(), skip="d")
    with b.both():
        heap(b, -24, 44.6, 0, 4.0, "M_Dirt", "#4a4038", 1.8, 11)       # coal and husk
        heap(b, 25, 45, 0, 3.8, "M_Dirt", "#e8b088", 2.2, 11)          # clay
    b.solid(-26.6, 42.4, -21.4, 47, 1.6)
    b.solid(22.6, 42.6, 27.6, 47.4, 1.8)
    # clerk's hut, shade, labour huts
    block(b, -10, 2.6, -5.6, 6.2, 3.0, "M_BrickRed", 1.0, holes=[(-9.4, -8.4, .05, 2.2), (-7.6, -6.4, 1.0, 2.0)])
    door(b, -9.4, -8.4, 2.2, 2.75, .05, "#90c8d8")
    window(b, -7.6, -6.4, 1.0, 2.0, 2.75, bars=4)
    b.solid(-10, 2.6, -5.6, 6.2, 3)
    corrugated(b, -10.2, -5.4, 1.0, 2.35, 2.6, 2.75)
    text_board(b, "BRICK KILN", 7.0, .6, 1.6, 5.0, 1.1, .75, "#7a3a24", legs=2)
    b.sign_quad(-7.8, .95, 3.3, 3.6)
    b.box(-9.7, .98, 2.75, -5.9, 1.1, 3.85, ST, .6, skip="f")
    b.solid(4.5, .5, 9.5, .9, 2.7)
    for i in range(3):
        x = -9 + 6.5 * i
        block(b, x, 44.6, x + 4.6, 48.6, 2.6, P, "#dcae88", holes=[(x + 1.6, x + 2.6, .05, 2.0)])
        with b.both():
            b.box(x - .3, 44.2, 2.6, x + 4.9, 48.9, 2.8, "M_Fabric", "#a08850")
        b.solid(x, 44.6, x + 4.6, 48.6, 2.7)
    for i in range(3):
        charpoy(b, -7 + 6.5 * i, 43.2, 0, 10 * i, ("ajrak", "#1e6f6a", "#a3242c")[i])
    for x in (2.2, 5.8):
        for y in (2.2, 4.8):
            post(b, x, y, 0, 2.5, .1, WD)
    corrugated(b, 1.8, 6.2, 1.8, 2.4, 5.2, 2.7)
    bench(b, 4, 3.8, 0)
    for i in range(3):
        drum(b, 2.8 + .65 * i, 4.6, 0, col=("#2d62a5", "#e08a2c", "#e6ddc9")[i])
    for i in range(3):
        barrow(b, 11.5, 14.4 - 1.6 * i, 25 * i)
    tree(b, -27, 20, 0, 6, 2.2)
    tree(b, 27, 22, 0, 6.5, 2.4)
    bulb(b, 4, 3.4, 2.4)
    return kiln_brick(b)


def barrow(b, x, y, rz):
    """Donkey-width brick barrow, loaded."""
    with b.at(x, y, 0, rz=rz):
        b.box(-.9, -.5, .55, .9, .5, .62, WD)
        b.box(-.75, -.4, .62, .7, .4, 1.0, "M_BrickRed", 1.0, skip="d")
        for s in (-1, 1):
            b.cyl((0, s * .55 - .04, .42), (0, s * .55 + .04, .42), .42, "M_Rubber", .06, 9, caps="td")
            b.bar((.9, s * .35, .58), (2.0, s * .3, .75), .06, WD)


def garage():
    """Workshop: three open bays with a pit, hoist, benches, tyres and painted panels. Lot 22 x 18."""
    b = Builder(333)
    pad(b, -11, 0, 11, 18, "M_Dirt")
    b.face([(-10.4, 5.2, .055), (10.4, 5.2, .055), (10.4, 8.2, .055), (-10.4, 8.2, .055)], C, .55)
    H = [(-9.6, -5.4, .06, 3.9), (-4.2, 0, .06, 3.9), (1.2, 5.4, .06, 3.9), (7.0, 8.2, .06, 2.4)]
    b.wall(-10.6, 10.6, 0, 5.0, 8.2, "M_PaintTint", 1.0, H, .3)
    with b.both():
        for x, o in ((-10.6, 1), (10.6, -1)):
            b.face([(x, 17.7, 0), (x, 8.2, 0), (x, 8.2, 5), (x, 17.7, 5)][::o], B)
        b.face([(10.6, 17.7, 0), (-10.6, 17.7, 0), (-10.6, 17.7, 5), (10.6, 17.7, 5)], B)
        b.face([(-10.6, 8.2, 4.6), (10.6, 8.2, 4.6), (10.6, 17.7, 4.6), (-10.6, 17.7, 4.6)], "M_Roof")
    interior(b, -10.4, 6.2, .06, 4.4, 8.5, 17.4, P, .95, .45, "#d8ccb0", "#6a625a")
    door(b, 7.0, 8.2, 2.4, 8.35, .06, "#90a8d8")
    for i, (x0, x1) in enumerate(((-9.6, -5.4), (-4.2, 0), (1.2, 5.4))):
        shutter(b, x0, x1, .06, 3.9, 8.36, .93, ("#d0a890", "#a8c0d0", "#b0c8a8")[i])
        tube_light(b, (x0 + x1) / 2, 11.5, 4.2, 1.5, fx=True)
        b.box(x0 - .02, 8.17, .06, x0 + .2, 8.2, 1.2, C, "#e0b321", skip="b")
        b.box(x1 - .2, 8.17, .06, x1 + .02, 8.2, 1.2, C, "#e0b321", skip="b")
    # inspection pit in the middle bay (shallow recess drawn dark, with steel edging)
    b.face([(-2.6, 9.6, .07), (-1.6, 9.6, .07), (-1.6, 14.2, .07), (-2.6, 14.2, .07)], "M_Dark")
    for x in (-2.75, -1.6):
        b.box(x, 9.5, .06, x + .15, 14.3, .14, ST, "#e0b321", skip="d")
    for y in (9.5, 14.15):
        b.box(-2.75, y, .06, -1.45, y + .15, .14, ST, "#e0b321", skip="d")
    b.solid(-2.7, 9.5, -1.5, 14.3, .15, True)
    # two-post lift, engine hoist, benches
    for x in (-9.2, -5.8):
        b.box(x - .15, 11.8, .06, x + .15, 12.1, 3.3, ST, "#2c5fa8", skip="d")
        b.box(min(x, x + (1 if x < -7 else -1)), 11.9, .5, max(x, x + (1 if x < -7 else -1)), 12.0, .6, ST, "#e0b321")
        b.solid(x - .2, 11.7, x + .2, 12.2, 3.3)
    b.bar((-9.2, 11.95, 3.3), (-5.8, 11.95, 3.3), .16, ST, "#2c5fa8", .16)
    b.tube([(3.2, 14, .15), (3.2, 14, 2.0), (2.6, 11.8, 2.5)], .06, ST, "#d02a22", 4)
    b.tube([(2.6, 11.8, 2.5), (2.6, 11.8, 1.5)], .015, ST)
    for dx in (-.5, .5):
        b.bar((3.2, 14, .12), (3.2 + dx, 11.8, .12), .08, ST, "#d02a22", .08)
    b.box(2.25, 11.5, .85, 2.95, 12.1, 1.4, ST, .4)
    b.cyl((2.3, 11.8, 1.45), (2.9, 11.8, 1.45), .12, ST, .6, 6)
    b.box(-10.2, 16.4, .06, -3.0, 17.2, .9, WD, "#a8784a", skip="d")
    b.box(-10.25, 16.35, .9, -2.95, 17.25, .98, ST, .5)
    b.solid(-10.2, 16.4, -3.0, 17.2, 1)
    b.box(-9.8, 17.3, 1.4, -3.4, 17.36, 2.9, WD, "#d8b080", skip="b")
    for i in range(16):   # spanners and hammers on the board
        x = -9.5 + .39 * i
        l = .35 + .3 * ((i * 5) % 4) / 3
        b.box(x - .02, 17.26, 2.7 - l, x + .02, 17.3, 2.7, ST, .85, skip="b")
        b.box(x - .06, 17.25, 2.66, x + .06, 17.3, 2.78, ST, (.85, RUST_RED)[i % 4 == 0], skip="b")
    b.box(-8.6, 16.7, .98, -8.2, 17.0, 1.25, ST, "#2c5fa8")
    b.cyl((-6.6, 16.8, 1.1), (-6.0, 16.8, 1.1), .1, ST, .6, 6)
    shelves(b, 1.0, 5.8, .06, 2.7, 17.3, rows=5, per=12, d=.4, k=.7)
    for i in range(3):
        drum(b, -.8 + .65 * i, 16.6, .06, ST, ("#2c5fa8", "#d02a22", "#1f6f4a")[i])
    # forecourt
    for i in range(6):
        tyre(b, 9.6, 6.9, .05 + .19 * i, r=.36)
        tyre(b, 8.6, 7.1, .05 + .19 * i, r=.33) if i < 4 else None
        tyre(b, 10.2, 5.9, .05 + .19 * i, r=.42, w=.2) if i < 3 else None
    b.solid(8.2, 5.4, 10.7, 7.5, 1.1)
    for i in range(4):
        tyre(b, 6.3 + .24 * i, 7.7, .05, r=.36, flat=False)
    b.lathe([(.3, .05), (.3, .75), (.12, .85)], ST, "#d02a22", 8, .6, 7.4)
    b.tube([(.6, 7.4, .8), (1.0, 7.0, .2), (1.6, 6.8, .07), (2.2, 6.2, .07)], .02, "M_Rubber", .05, 4)
    b.box(-10.2, 3.0, .05, -8.4, 5.0, .12, ST, .5, skip="d")
    car_shell(b, -8.4, 3.2)
    bench(b, 9.2, 3.4, .05)
    table(b, 7.4, 3.2, .05, .6, .6, .5, WD, "#f0c890")
    chair(b, 6.4, 3.4, .05, 60)
    corrugated(b, 5.6, 10.8, 1.6, 2.6, 5.4, 3.0)
    for x in (5.8, 10.6):
        for y in (1.8, 5.2):
            pipe(b, (x, y, 0), (x, y, 2.9 if y > 3 else 2.7), .045, ST, "#7fa8d0", 5)
            b.solid(x - .06, y - .06, x + .06, y + .06, 2.8)
    # painted panels and boards
    mass(b, -10.7, 7.85, 4.0, 6.2, 8.15, 5.4, "M_Plastic", "#e0b321")
    b.text("AUTO GARAGE", -5.4, 7.82, 4.4, .86, "#a8221c", .05)
    b.text("DENTING  PAINTING", 2.4, 7.82, 4.5, .5, "#1b1b1b")
    b.sign_quad(8.4, 8.06, 4.4, 3.8)
    for i, (t, c) in enumerate((("OIL", "#d02a22"), ("TYRE", "#2c5fa8"), ("CNG KIT", "#1f6f4a"))):
        b.box(6.0 + 1.55 * i, 8.14, 2.75, 7.4 + 1.55 * i, 8.19, 3.4, "M_Plastic", c, skip="b")
        b.text(t, 6.7 + 1.55 * i, 8.12, 2.94, .3, "#ffffff")
    for i in range(4):   # car panels leaning and drying after paint
        x = -4.6 + 1.15 * i
        c = ("#c0392b", "#e8e4da", "#2c5fa8", "#1f8a5a")[i]
        q = [(x, 7.6, .08), (x + .95, 7.6, .08), (x + .95, 7.95, 1.0), (x + .7, 7.98, 1.15), (x + .1, 7.98, 1.1)]
        b.face(q, "M_Plastic", c)
        b.face(q[::-1], ST, .4)
    b.solid(-10.6, 8.2, -9.6, 8.5, 5)
    b.solid(-5.4, 8.2, -4.2, 8.5, 5)
    b.solid(0, 8.2, 1.2, 8.5, 5)
    b.solid(5.4, 8.2, 10.6, 8.5, 5)
    b.solid(6.2, 8.5, 10.6, 17.7, 5)
    b.solid(-10.6, 17.4, 6.2, 17.7, 5)
    b.solid(-10.6, 8.5, -10.4, 17.4, 5)
    for x, y, r in ((-6, 6.4, .8), (3, 5.8, 1.0), (-1, 3.0, .7), (1.5, 11, .8)):   # oil stains
        b.face([(x + math.cos(a) * r * (.8 + .2 * math.sin(3 * a)), y + math.sin(a) * r * .7, .068) for a in [math.tau * i / 10 for i in range(10)]], C, .16)
    tank(b, 8, 14, 4.6)
    rebar(b, -10.2, 9, 5)
    rebar(b, 10.2, 9, 5)
    streaks(b, -10.4, 10.4, 5.0, 8.2, "M_PaintTint", 1.0, 6, .7)
    return b


RUST_RED = "#a8322c"


def car_shell(b, x, y):
    """Stripped saloon body on blocks, awaiting paint."""
    side = [(-2.1, .45), (2.1, .45), (2.15, .8), (1.2, .95), (.65, 1.42), (-.75, 1.42), (-1.45, .98), (-2.12, .92)]
    col = "#a86a58"
    with b.at(x, y, .1, rz=0):
        for s in (-1, 1):
            q = [(px, s * .78, z) for px, z in side]
            b.face(q if s < 0 else q[::-1], ST, col)
            for a, c in ((-.68, -.05), (.05, .6)):
                w = [(a, s * .79, 1.0), (c, s * .79, 1.0), (c - (.1 if a > 0 else 0), s * .79, 1.34), (a + (.05 if a < 0 else 0), s * .79, 1.34)]
                b.face(w if s < 0 else w[::-1], "M_Dark")
            for a in (-1.35, 1.35):
                b.cyl((a, s * .79 - .005, .5), (a, s * .79 + .005, .5), .34, "M_Dark", 1.0, 9, caps="td")
                b.box(a - .15, s * .6 - .1, -.05, a + .15, s * .6 + .1, .45, "M_BrickRed", 1.0, skip="td")
        n = len(side)
        for i in range(1, n):
            (ax, az), (cx, cz) = side[i], side[(i + 1) % n]
            dark = i in (3, 5)
            b.face([(ax, -.78, az), (ax, .78, az), (cx, .78, cz), (cx, -.78, cz)], "M_Dark" if dark else ST, 1.0 if dark else shade(col, (.8, 1, 1.1)[i % 3]))
        b.solid(-2.2, -.85, 2.2, .85, 1.5)


LANDMARKS = {
    "LANDMARK_FlourMill": (flour_mill, (66, 60)),
    "LANDMARK_BrickKiln": (brick_kiln, (60, 50)),
    "LANDMARK_Garage": (garage, (22, 18)),
}
