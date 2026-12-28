"""Produce markets: fruit market (banana sheds) and the vegetable mandi."""
import math

from meshlib import Builder, shade
from furnish import banana_bunch, bulb, chair, charpoy, crate, drum, heap, lamp_post, sack_pile, table, umbrella
from houses import block, door
from parts import cloth_awning, interior, pipe, shutter, streaks, tank, window
from sites import mass, pad, post, shed, slab, text_board, tree, walls

P, C, B, WD, ST = "M_Plaster", "M_Concrete", "M_Brick", "M_Wood", "M_Metal"
RED, GRN = "#b3262d", "#1f6f4a"


def banana_heap(b, x, y, z, w, d, rows=3):
    """Leaf-lined heap of banana stems, green to yellow."""
    b.box(x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + .1, "M_Fabric", "#6f9440", skip="d")
    g = b.rng
    with b.lod1():
        b.box(x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + .3 * rows, "M_Plastic", "#c9c04a", skip="d")
    for k in range(rows):
        n = max(1, int((w - .5 * k) / .62))
        m = max(1, int((d - .5 * k) / .7))
        for i in range(n):
            for j in range(m):
                if 0 < i < n - 1 and 0 < j < m - 1 and k < rows - 1:
                    continue   # hidden inside
                banana_bunch(b, x + (i - (n - 1) / 2) * .6, y + (j - (m - 1) / 2) * .66, z + .1 + .27 * k, "M_Plastic",
                             ("#e2cc46", "#b9c24a", "#8fb040", "#e6d25a")[int(g.random() * 4)], g.random() * 360, 1.5, 1)


def gateway(b, x, w, h, name, col):
    """Two piers and a named board over a vehicle gate."""
    for s in (-1, 1):
        px = x + s * (w / 2 + .35)
        mass(b, px - .35, -.05, 0, px + .35, .7, h, B, 1.0, skip="d")
        b.box(px - .42, -.12, h, px + .42, .77, h + .14, C)
        b.solid(px - .35, -.05, px + .35, .7, h)
    text_board(b, name, x, .15, h + .14, w + 1.4, 1.15, .66, col, t=.2)


def fruit_market():
    """Three open sheds of bananas, mangoes and melons around a loading yard, with agents' offices. Lot 46 x 32."""
    b = Builder(321)
    pad(b, -23, 0, 23, 32, "M_Dirt")
    walls(b, -23, 0, 23, 32, 2.3, B, 1.0, (-4.5, 4.5), .25)
    gateway(b, 0, 9, 4.4, "FRUIT MARKET SAKRAND", GRN)
    b.sign_quad(-10.5, -.16, 1.45, 4.4)
    b.sign_quad(10.5, -.16, 1.45, 4.4)
    for k, (x0, x1, y0, y1) in enumerate(((-20.5, -6.5, 5.0, 12.0), (6.5, 20.5, 5.0, 12.0), (-20.5, 20.5, 16.5, 23.0))):
        mass(b, x0 - .3, y0 - .3, 0, x1 + .3, y1 + .3, .25, C, .95, skip="d")
        shed(b, x0, x1, y0, y1, 4.0, 5.4, bays=8 if k == 2 else 3, post_col=("#7fa8d0", "#9ac0a0", "#7fa8d0")[k])
        for i in range(4 if k == 2 else 2):
            n = 4 if k == 2 else 2
            bulb(b, x0 + (x1 - x0) * (i + .5) / n, (y0 + y1) / 2, 3.5)
    for x in (-18.4, -13.6, -8.8):
        banana_heap(b, x, 7.0, .25, 3.0, 2.0)
        b.solid(x - 1.5, 6.0, x + 1.5, 8.0, 1.0)
    for x in (-17.6, -10.6):
        banana_heap(b, x, 10.4, .25, 2.4, 1.6, 2)
        b.solid(x - 1.2, 9.6, x + 1.2, 11.2, .8)
    fruit = ["#e8a02a", "#d86a1e", "#c23a2a", "#6fa040"]
    for i in range(4):   # crates of mango, kinnow, apple, guava
        for j in range(3):
            for k in range(2 + (i + j) % 2):
                top = k == 1 + (i + j) % 2
                crate(b, 7.8 + 3.5 * i, 6.0 + .5 * j, .25 + .28 * k, fill=fruit[i] if top else None)
                crate(b, 8.4 + 3.5 * i, 6.0 + .5 * j, .25 + .28 * k, fill=fruit[i] if top else None)
        b.solid(7.5 + 3.5 * i, 5.8, 8.7 + 3.5 * i, 7.2, .9)
    for x, c in ((9.2, "#4f7a34"), (13.4, "#d8b43a"), (17.6, "#4f7a34")):   # melons
        with b.lod1():
            b.box(x - 1.2, 9.3, .25, x + 1.2, 11.1, .8, "M_Plastic", c, skip="d")
        for j, (dx, dy, z) in enumerate([(-.9 + .6 * a, -.6 + .6 * q, 0) for a in range(4) for q in range(3)] + [(-.6 + .6 * a, -.3 + .6 * q, .34) for a in range(3) for q in range(2)]):
            b.lathe([(.02, .25 + z), (.24, .37 + z), (.27, .52 + z), (.17, .7 + z), (.01, .76 + z)], "M_Plastic", shade(c, .8 + .25 * (j % 3) / 2), 6, x + dx, 10.2 + dy)
        b.solid(x - 1.2, 9.3, x + 1.2, 11.1, .9)
    for i in range(6):   # long shed: auction heaps on cloth, scales, sacks
        x = -17.8 + 7.1 * i
        if i % 2 == 0:
            banana_heap(b, x, 19.4, .25, 3.0, 2.2)
            b.solid(x - 1.5, 18.3, x + 1.5, 20.5, 1.0)
        else:
            b.face([(x - 1.6, 18.2, .27), (x + 1.6, 18.2, .27), (x + 1.6, 20.8, .27), (x - 1.6, 20.8, .27)], "M_Fabric", ("#d8c49a", "#8fb0c0")[i % 4 == 1])
            for q in range(3):
                heap(b, x - .95 + .95 * q, 19.4, .27, .52, "M_Plastic", ("#e8a02a", "#c23a2a", "#6fa040")[q], .42, 8)
            b.solid(x - 1.5, 18.8, x + 1.5, 20.0, .6)
        sack_pile(b, x - .4, 22.2, .25, nx=2, nz_=3, col=("#d8c49a", "#e8e0cc")[i % 2])
        b.solid(x - .8, 21.8, x + 1.0, 22.6, .8)
    scale(b, -2.6, 18.6, .25)
    scale(b, 5.0, 12.8, 0)
    # agents' offices
    for i in range(10):
        x = -20 + 4 * i
        z = .3
        b.wall(x, x + 4, 0, 3.5, 27.6, P, ("#e8d8b0", "#d8e0d0", "#e6d0c0")[i % 3], [(x + .5, x + 3.5, z, 2.8)], .25, low=False)
        shutter(b, x + .5, x + 3.5, z, 2.8, 27.7, (0, .85, 0, .4, .9)[i % 5], ("#8fc8d8", "#e0b8a0", "#a8c8a0")[i % 3])
        if i % 5 in (1, 4):
            interior(b, x + .3, x + 3.7, z, 3.2, 27.9, 30.5, P, .7, .25)
            table(b, x + 1.4, 28.9, z, 1.1, .6, .75, WD, "#f0c890")
        post(b, x, 26.2, 0, 3.2, .18, P, "#8fc8d0")
    b.sign_quad(-14, 27.4, 3.15, 2.4)
    b.sign_quad(14, 27.4, 3.15, 2.4)
    with b.lod1():
        b.face([(-20, 27.6, 0), (20, 27.6, 0), (20, 27.6, 3.5), (-20, 27.6, 3.5)], P, "#c8b898")
    mass(b, -20, 27.55, 3.5, 20, 31.6, 4.1, P, "#e8d8b0", skip="df")
    b.box(-20, 27.5, 3.5, 20, 27.6, 4.1, P, "#e8d8b0", skip="bd")
    slab(b, -20.2, 20.2, 26.0, 27.6, 3.2, .14, C)
    b.solid(-20, 27.6, 20, 31.7, 4)
    streaks(b, -19, 19, 4.05, 27.5, P, "#e8d8b0", 10, .5)
    # yard
    for i in range(3):
        handcart(b, (-3.0, 3.4, 2.4)[i], (13.6, 9.0, 24.9)[i], (0, 90, 0)[i], i)
    charpoy(b, -21.4, 14.4, 0, 90)
    umbrella(b, 21.2, 14.2, 0, 1.4, 2.3, (RED, "#e6ddc9"))
    table(b, 21.2, 14.2, 0, 1.0, .8)
    for i in range(8):   # empty crates
        crate(b, 21.8, 2.0 + .4 * (i % 4), .03 + .28 * (i // 4))
    drum(b, -22.2, 2.0, 0)
    drum(b, -22.2, 2.7, 0, col="#e08a2c")
    for x, y in ((-20.6, 2.6), (19.6, 2.8)):
        tree(b, x, y, 0, 6, 2.0)
    lamp_post(b, -5.4, 14.6, 0, 7.5, 1.5, 0)
    lamp_post(b, 5.6, 24.8, 0, 7.5, 1.5, 0)
    for x, y, r in ((1.5, 5, 1.4), (-2, 15, 1.0), (12, 14.4, .9)):   # trampled leaves
        b.face([(x + math.cos(a) * r, y + math.sin(a) * r * .7, .055) for a in [math.tau * i / 9 for i in range(9)]], "M_Fabric", "#6f7a3a")
    return b


def scale(b, x, y, z):
    """Beam scale on a tripod."""
    for a in (.5, 2.6, 4.7):
        b.tube([(x + .7 * math.cos(a), y + .7 * math.sin(a), z), (x, y, z + 2.2)], .03, WD, "#f0c890")
    b.bar((x - .6, y, z + 1.75), (x + .6, y, z + 1.75), .05, "M_MetalRust")
    b.tube([(x, y, z + 2.2), (x, y, z + 1.75)], .012, ST)
    for s in (-1, 1):
        for a in (0, 2.1, 4.2):
            b.tube([(x + s * .58, y, z + 1.72), (x + s * .58 + .24 * math.cos(a), y + .24 * math.sin(a), z + .8)], .008, ST)
        b.lathe([(.02, z + .74), (.2, z + .75), (.27, z + .82)], ST, .8, 8, x + s * .58, y)


def handcart(b, x, y, rz, k):
    """Four-wheeled produce barrow."""
    with b.at(x, y, 0, rz=rz):
        b.box(-1.0, -.55, .78, 1.0, .55, .86, WD, "#f0c890")
        for s in (-1, 1):
            b.box(-1.0, s * .55 - .03, .86, 1.0, s * .55 + .03, 1.0, WD, ("#8fc8d0", "#e0a0a0", "#a8c8a0")[k])
            for t in (-.65, .65):
                b.cyl((t, s * .5 - .03, .32), (t, s * .5 + .03, .32), .32, "M_Rubber", .06, 9, caps="td")
                b.bar((t, s * .45, .32), (t, s * .45, .8), .05, WD)
        b.bar((1.0, 0, .82), (1.55, 0, .95), .05, WD)
        for q in range(3):
            heap(b, -.62 + .62 * q, 0, .86, .34, "M_Plastic", ("#e8a02a", "#c23a2a", "#5f8f3a", "#d8c040")[(q + k) % 4], .3, 7)
        b.solid(-1.0, -.55, 1.0, .55, 1.1)


def sabzi_mandi():
    """Wholesale vegetable yard: raised auction platform, cloth awnings, sacks and heaps. Lot 30 x 22."""
    b = Builder(322)
    pad(b, -15, 0, 15, 22, "M_Dirt")
    walls(b, -15, 0, 15, 22, 2.2, P, "#dcc49a", (-4, 4), .25)
    gateway(b, 0, 8, 4.2, "SABZI MANDI", RED)
    b.sign_quad(-8.2, -.16, 1.4, 4.0)
    mass(b, -11.3, 6.7, 0, 11.3, 14.3, .4, B, 1.0, skip="d")
    b.face([(-11.3, 6.7, .41), (11.3, 6.7, .41), (11.3, 14.3, .41), (-11.3, 14.3, .41)], C, .9)
    with b.at(0, 0, .4):
        shed(b, -11, 11, 7, 14, 3.9, 5.2, bays=5, post_col="#a8b8a0")
    veg = ["#c8342a", "#8a6a48", "#e07a24", "#4f8a34", "#c79a5a", "#6a3a6a", "#dfe0c8", "#7aa83c"]
    for i in range(6):
        for j in range(2):
            x, y = -9 + 3.6 * i, 8.7 + 3.6 * j
            c = veg[(i + 3 * j) % 8]
            b.face([(x - 1.35, y - .95, .43), (x + 1.35, y - .95, .43), (x + 1.35, y + .95, .43), (x - 1.35, y + .95, .43)], "M_Fabric", ("#d8c49a", "#b8c8d0", "#d8b0a0")[(i + j) % 3])
            for q in (-.6, .6):
                heap(b, x + q, y, .43, .62, "M_Plastic", c if q < 0 else veg[(i + 3 * j + 4) % 8], .5, 9)
            with b.lod1():
                b.box(x - .9, y - .5, .43, x + .9, y + .5, .8, "M_Plastic", c, skip="d")
            b.solid(x - 1.2, y - .6, x + 1.2, y + .6, .95)
    for i in range(5):
        x = -8.8 + 4.4 * i
        sack_pile(b, x - .4, 13.6, .42, nx=2, nz_=2 + i % 3, col=("#c8a868", "#d88a4a", "#e8e0cc")[i % 3])
        b.solid(x - .8, 13.2, x + 1.0, 14.0, 1.0)
        bulb(b, x, 10.5, 3.9)
    scale(b, 0, 5.4, 0)
    # stalls along the side walls under cloth
    for s in (-1, 1):
        for k in range(3):
            with b.at(s * 14.7, 3.4 + 4.2 * k, 0, rz=-90 * s):
                cloth_awning(b, -1.8, 1.8, -2.3, 2.1, 0, 2.6, cols=((RED, "#e6ddc9"), ("#2c5fa8", "#e6ddc9"), (GRN, "#e0c060"))[k], n=6)
                for x in (-1.75, 1.75):
                    pipe(b, (x, -2.25, 0), (x, -2.25, 2.15), .03, WD, 1.0, 4)
                b.box(-1.5, -1.5, 0, 1.5, -.3, .6, WD, "#d8b080", skip="d")
                for q in range(6):
                    crate(b, -1.15 + .56 * (q % 5) if q < 5 else 0, -.95, .6, fill=veg[(q + k * 2) % 8])
                b.solid(-1.5, -1.5, 1.5, -.3, .9)
    # office and stores
    H = [(-10.6, -7.8, .2, 2.8), (-6.6, -3.8, .2, 2.8), (-2.2, -1.1, .2, 2.5), (-.4, 1.0, 1.1, 2.4), (3.0, 5.8, .2, 2.8), (7.0, 9.8, .2, 2.8)]
    block(b, -11.6, 17.8, 11.6, 21.7, 3.9, P, "#dce0cc", holes=H, front="M_PaintTint")
    for i, u in ((0, 0), (1, .8), (4, .45), (5, 0)):
        shutter(b, *H[i][:4], 17.95, u, ("#a8c8d8", "#d8c0a0")[i % 2])
        if u:
            interior(b, H[i][0] - .2, H[i][1] + .2, .2, 3.2, 18.1, 21, P, .6, .2)
            sack_pile(b, H[i][0] + .6, 19.6, .2, nx=3, nz_=4)
    door(b, -2.2, -1.1, 2.5, 17.95, .2)
    window(b, *H[3], 17.95, bars=5)
    slab(b, -11.8, 11.8, 16.4, 17.8, 3.0, .12, C)
    b.sign_quad(0, 16.35, 3.7, 4.2)
    b.box(-2.15, 16.4, 3.1, 2.15, 16.5, 4.3, ST, .7, skip="f")
    b.solid(-11.6, 17.8, 11.6, 21.7, 3.9)
    tank(b, 8, 20, 3.6)
    charpoy(b, -10, 16.4, 0, 0, "#1e6f6a")
    chair(b, -7.6, 16.6, 0, 20)
    table(b, 1.2, 16.0, 0, 1.0, .6, .75, WD, "#f0c890")
    for i, (x, y, r) in enumerate(((-3.2, 4.0, 90), (7.2, 3.4, 0), (-7.4, 3.6, 0))):
        handcart(b, x, y, r, i)
    for i in range(9):
        crate(b, 10.0 + .54 * (i % 3), 15.4, .03 + .28 * (i // 3))
    tree(b, 12.6, 17.0, 0, 5.8, 1.9)
    lamp_post(b, -12.2, 16.0, 0, 7, 1.5, 0)
    for x, y, r in ((1.5, 3.6, 1.0), (-5, 15.4, .9), (6, 15.6, .8)):
        b.face([(x + math.cos(a) * r, y + math.sin(a) * r * .7, .055) for a in [math.tau * i / 9 for i in range(9)]], "M_Grass", "#6f8a3a")
    return b


LANDMARKS = {
    "LANDMARK_FruitMarket": (fruit_market, (46, 32)),
    "LANDMARK_SabziMandi": (sabzi_mandi, (30, 22)),
}
