"""Sixteen trades. Each has a back wall (3.3 x 2.2 m, x from -1.65 to 1.65, z from 0) and a display at the street:
1.1 m of a slope that leans back by 30 degrees, so its goods are seen from above. The order is the cell number in src/data/shopGoods.ts."""
import math

from meshlib import shade
from things import (BORDER, CHECK, DEEP, FLOWER, FRUIT, GOLDEN, PAISLEY, PLAIN, STRIPE, ball, bangles, bolt, bottle, cloth_cell, fan, fill, folded, hanging,
                    jar, necklace, pack, phone, pile, plate, pot, pouch, rack, ring, sack_open, shoe, suit, tin, topi, tyre)

W, H = 1.65, 2.2
SPICE = ["#b3341a", "#d99a1c", "#7a4a22", "#c8b27a", "#4a2a18", "#a8a05a", "#e0cfa0", "#8c1f14", "#d8c9a8", "#5f6a2c"]
CARTON, MED = [0, 2, 3, 4, 5], [1, 1, 1, 0, 3]


def wall(b, col="#d9cdb4"):
    b.face([(-W, .4, 0), (W, .4, 0), (W, .4, H), (-W, .4, H)], "PAINT", col)


def slope(z):
    """How far back the display is at height z."""
    return z * math.tan(math.radians(30))


def steps(b, n=4, col="#8a6440", mat="WOOD", depth=.16, x0=-W, x1=W):
    """Display boards rising to the back. Returns (y of the front edge, z of the top) for each."""
    out = []
    for i in range(n):
        z = .06 + (.953 - .1) * i / n + .04; y = slope(z)
        b.box(x0, y, 0, x1, y + .7, z, mat, col, skip="bd"); out.append((y, z))
    return out


def glass_counter(b, wood="#7a4a28", light=True, rows=2, inside=None):
    """A counter whose sloped glass shows two boards of goods; returns the boards."""
    b.box(-W, .02, 0, W, .8, .16, "WOOD", wood, skip="b")
    out = []
    for i in range(rows):
        z = .18 + .36 * i; y = slope(z) + .03
        b.box(-W, y, z - .02, W, y + .5, z, "PAINT", inside or "#e8e2d4", skip="b"); out.append((y, z))
    for x in (-W + .01, -.55, .55, W - .01): b.box(x - .012, slope(.14) - .01, .12, x + .012, slope(.95), .95, "STEEL", .8, skip="b")
    b.box(-W, slope(.9), .9, W, 1.0, .94, "WOOD", wood)
    if light: b.box(-W, slope(.86) + .02, .87, W, slope(.86) + .05, .89, "GLOW", "#fff4dc")
    return out


# ---- back walls ------------------------------------------------------
def cloth(b, r):
    for z, h in rack(b, -W, W, .05, H, 5, posts=3):
        for k in range(3):
            x0, w, zz = -W + 1.1 * k + .03, 1.04, z
            while zz < z + h - .05:
                t = r.uniform(.045, .075); bolt(b, x0 + r.uniform(0, .03), r.uniform(0, .05), zz, w - .03, t, .3, cloth_cell(r, PLAIN, PLAIN, DEEP, FLOWER, PAISLEY, GOLDEN, STRIPE, BORDER)); zz += t + .002


def garments(b, r):
    wall(b, "#cfc4ae")
    for z, h in rack(b, -W, W, 0, .72, 2, posts=4):
        for k in range(8): folded(b, -W + .04 + .41 * k, .02, z, .34, .3, 7, r, PLAIN, DEEP, CHECK, STRIPE)
    b.cyl((-W, .16, 2.06), (W, .16, 2.06), .014, "STEEL", 1.0, 8)
    for k in range(9): suit(b, -1.46 + .365 * k, .1 + .05 * (k % 2), 1.98, 1.12, cloth_cell(r, FLOWER, PAISLEY, GOLDEN, BORDER, DEEP), ("#b3862e", "#d8cdb0", "#7a1a28")[k % 3], .98)


def shoes(b, r):
    for j, (z, h) in enumerate(rack(b, -W, W, .05, 1.62, 6, .3, "#d8d2c4", "PAINT", 3, "#b9b2a4")):
        x = -W + .09
        while x < W - .1:
            c, s = r.choice(["#1a1512", "#5a3018", "#7a4a22", "#23304f", "#b8342c", "#e6e1d6", "#2f2f33"]), r.random() < .3
            for u in (-.048, .048): shoe(b, x + u, .03, z, c, "#e8e4da" if r.random() < .5 else "#1d1712", .92, u * 60, sandal=s)
            x += .225
    for k in range(13):                                     # cartons on top
        for j in range(3): pack(b, -W + .02 + .253 * k, .02 + .03 * r.random(), 1.64 + .125 * j, .24, .12, .3, r.choice([0, 3, 6, 7]) + 8 * (k % 8))


def jewels(b, r):
    wall(b, "#5a1420")
    for i in range(2):
        for k in range(5):
            x, z = -1.32 + .66 * k, .62 + .78 * i
            b.box(x - .29, .3, z, x + .29, .36, z + .7, "VELVET", ("#7a0f22", "#1a2350", "#0f3d30")[(k + i) % 3]); b.box(x - .31, .33, z - .02, x + .31, .38, z + .72, "GOLD", .8)
            necklace(b, x, .285, z + .56, .36, .26, ("#9c1626", "#0f7a4e", "#e8e4da")[k % 3])
            for u in (-.14, .14): ring(b, x + u, .285, z + .14, .035, .005); ball(b, x + u, .28, z + .08, .012, "GOLD")
            for j in range(3): ring(b, x - .05 + .05 * j, .28, z + .09, .03, .005)
    for z, h in rack(b, -W, W, 0, .56, 1, .3, "#c9b27a", "GOLD", 5, "#2a0c12"):
        for k in range(15): b.box(-1.56 + .22 * k, .06, z, -1.42 + .22 * k, .2, z + .1, "VELVET", ("#8c1226", "#1a2350", "#5b2f73")[k % 3]); ring(b, -1.49 + .22 * k, .1, z + .13, .04, .008)
    b.box(-W, .1, 2.13, W, .14, 2.17, "GLOW", "#fff0cc")


def medicine(b, r):
    for z, h in rack(b, -W, W, .03, H, 8, .28, "#e4e6e4", "PAINT", 4, "#c9cfcc"):
        x = -W
        for k in range(4):
            if r.random() < .22:
                for j in range(9): bottle(b, x + .07 + .085 * j, .08, z, .03, h * .8, r.choice(["#6a2f12", "#8a4a1c", "#e8ece8", "#2f7f4a"]), "#f2f2ee", "#f2f2ee")
            else: fill(b, x + .01, x + .82, z, h, 0, r, MED, (.05, .11), (.4, .9), .16, .002, .7)
            x += .825


def mobiles(b, r):
    wall(b, "#e3e6ea")
    for i in range(6):                                      # blister packs on pegs
        for k in range(22):
            if r.random() < .06: continue
            pack(b, -W + .012 + .149 * k, .3 + .02 * r.random(), .74 + .24 * i, .125, .215, .03, 6 + 8 * ((k // 3 + i * 3) % 8) if (k // 3 + i) % 3 else r.choice([2, 3, 5]) + 8 * (i % 8), 0)
            b.cyl((-W + .074 + .149 * k, .3, .965 + .24 * i), (-W + .074 + .149 * k, .24, .97 + .24 * i), .004, "STEEL", 1.0, 5)
    for z, h in rack(b, -W, W, 0, .7, 2, .34, "#dfe3e6", "PAINT", 4, "#c2c8cc"): fill(b, -W, W, z, h, 0, r, [6, 3, 6, 0], (.12, .24), (.5, .95), .22)


def crockery(b, r):
    for i, (z, h) in enumerate(rack(b, -W, W, .05, H, 5, posts=3, back="#8f8a7c")):
        x = -W + .12
        while x < W - .12:
            k = (int((x + W) / 1.1) + i) % 4
            if k == 0: plate(b, x, .2, z, h * .44, "#f1ede2", r.choice(["#21427e", "#9c1c2c", "#2f7f4a"])); x += h * .72
            elif k == 1: pot(b, x, .17, z, .12, h * .56, "STEEL", 1.0, r.random() < .7); x += .28
            elif k == 2:
                for j in range(4): b.lathe([(.05, z + .055 * j), (.09, z + .04 + .055 * j), (.094, z + .07 + .055 * j)], "STEEL", 1.0, 14, x, .15)
                x += .215
            else:
                c = r.choice(["#f1ede2", "#c9dbe6", "#e6c9b8"])
                for j in range(3): b.lathe([(.024, z + .085 * j), (.045, z + .03 + .085 * j), (.047, z + .08 + .085 * j)], "GLOSS", c, 12, x, .14); ring(b, x + .055, .14, z + .045 + .085 * j, .02, .005, "GLOSS", c)
                x += .13


def spices(b, r):
    for z, h in rack(b, -W, W, .05, H, 6, posts=3):
        x = -W + .1
        while x < W - .08:
            if r.random() < .12: b.box(x - .07, .04, z, x + .09, .24, z + h * .7, "WOOD", "#c9a070"); x += .2; continue
            jar(b, x, .15, z, .068, h * .86, r.choice(SPICE), r.choice(["#b3221f", "#1f5fa8", "#2f7f4a", "#d9a521"])); x += .148


def general(b, r):
    for i, (z, h) in enumerate(rack(b, -W, W, .05, H, 6, posts=3)):
        if i in (1, 4):
            for k in range(22): bottle(b, -W + .08 + .15 * k, .12, z, .048, h * .92, ["#2a120c", "#d9801c", "#1f7a3a", "#e6e2d4", "#b3221f"][(k // 4) % 5], ["#b3221f", "#e6e2d4", "#d9b21c"][(k // 4) % 3], ["#b3221f", "#e8e2d4", "#ffd21e"][(k // 4) % 3])
        else: fill(b, -W, W, z, h, 0, r, CARTON, (.08, .19), (.5, .95), .22)
    for k in range(17):                                     # strips of small packets from the ceiling
        lab = r.choice(CARTON) + 8 * r.randrange(8)
        if k % 5 != 2:
            for j in range(r.randint(4, 7)): pouch(b, -1.55 + .195 * k + .008 * math.sin(j), -.08, 2.04 - .128 * j, .1, .12, lab)


def sweets(b, r):
    wall(b, "#efe6d0")
    for z, h in rack(b, -W, W, .3, H, 5, .3, "#c9a96a", "GLOSS", 3, "#f0e4c4"):
        x = -W + .06
        while x < W - .3:
            k = r.randrange(4)
            if k == 0: fill(b, x, x + .5, z, h, 0, r, [0, 2, 4], (.2, .24), (.25, .3), .2, stack=1); x += .52
            elif k == 1:
                for j in range(3): b.box(x + .16 * j, .06, z, x + .13 + .16 * j, .24, z + .12, "BREAD", "#d89a4a"); ball(b, x + .065 + .16 * j, .15, z + .12, .075, "BREAD", "#b8702c", 1.2, .55)
                x += .5
            elif k == 2:
                pile(b, x + .16, .15, z, .12, "#c98a4a", 3, .035, r, "BREAD"); x += .34
            else:
                for j in range(3): jar(b, x + .08 + .17 * j, .15, z, .07, h * .8, r.choice(["#d8a050", "#c97a3a", "#e6d2a0"]), "#b3221f")
                x += .53


def books(b, r):
    for i, (z, h) in enumerate(rack(b, -W, W, .05, H, 6, posts=3)):
        x = -W + .03
        while x < W - .06:
            if r.random() < .18:
                w, zz = .2, z
                while zz < z + h * .85: t = r.uniform(.012, .03); pack(b, x, .03, zz, w, t, .26, r.randrange(64)); zz += t
                x += w + .02
            else:
                t, hh, lab = r.uniform(.014, .045), h * r.uniform(.6, .92), r.choice(CARTON) + 8 * r.randrange(8)
                for _ in range(r.randint(1, 7)):
                    if x < W - .05: pack(b, x, .03 + .02 * r.random(), z, t, hh, .2, lab, 0, shade("#ffffff", r.uniform(.7, 1))); x += t + .001


def cosmetics(b, r):
    for i, (z, h) in enumerate(rack(b, -W, W, .05, H, 6, .3, "#f0e6ea", "PAINT", 3, "#d9b8c6")):
        if i in (1, 3):
            for j in range(2):
                for k in range(3): bangles(b, -W + .07 + 1.1 * k, -W + 1.02 + 1.1 * k, .16 + .02 * j, z + .075 + .15 * j, .058, r)
        elif i == 4:
            for k in range(26): bottle(b, -W + .06 + .126 * k, .12, z, .034, h * r.uniform(.55, .85), r.choice(["#d44f8d", "#e8c4d0", "#7b1f6e", "#f2ead8", "#c89a4a", "#b3123a"]), r.choice(["#d9b04a", "#1d1d24", "#f2f2f2"]))
        else: fill(b, -W, W, z, h, 0, r, [2, 0, 3, 5, 1], (.05, .12), (.5, .9), .14, .004, .6)


def ajrak(b, r):
    wall(b, "#d8c8a4")
    for k in range(6):
        b.box(-1.62 + .55 * k, .1, 2.1, -1.14 + .55 * k, .12, 2.14, "WOOD", 1.0)
        x = -1.38 + .55 * k
        if k % 3 == 1: hanging(b, x, .1, 2.12, .5, 1.3, cloth_cell(r, BORDER, GOLDEN), 3, 1.0, .03)
        else: hanging(b, x, .1, 2.12, .5, 1.3, 0, 3, 1.0, .03, 1.0, "AJRAK")
    for z, h in rack(b, -W, W, .02, .78, 3, .32, posts=3):
        for k in range(16):
            if k % 5 == 4: folded(b, -W + .02 + .206 * k, .02, z, .18, .26, 4, r, BORDER, DEEP)
            else: topi(b, -W + .115 + .206 * k, .13, z, cloth_cell(r, GOLDEN, BORDER, PAISLEY, FLOWER))


def hardware(b, r):
    wall(b, "#b9b3a2")
    for i, (z, h) in enumerate(rack(b, -W, .5, .05, H, 6, .34, "#7d8184", "PAINT", 2, "#8f8a7c")):
        x = -W + .1
        while x < .42:
            if i in (0, 1, 3): s = r.uniform(.07, .1); tin(b, x, .14, z, s, h * .8, r.choice([0, 3, 4, 7]) + 8 * r.randrange(8)); x += s * 2.15
            elif i == 2: ring(b, x + .05, .12, z + .13, .1, .03, "PAINT", r.choice(["#b3221f", "#1b1b1d", "#d9a521", "#2c5fa8"])); ring(b, x + .05, .1, z + .13, .065, .02, "PAINT", "#1b1b1d"); x += .27
            else: fill(b, x - .08, min(.5, x + .5), z, h, 0, r, [7, 3, 6, 0], (.1, .2), (.4, .9), .22); x += .58
    for k, (x, z) in enumerate(((.78, 1.9), (1.2, 1.9), (.78, 1.46), (1.3, 1.46))): fan(b, x, .3, z, .19, ("#dfe3e6", "#c9b27a", "#b8c9d6", "#e6e1d6")[k])
    for k in range(6):
        x = .66 + .17 * k; b.cyl((x, .33, .3), (x, .33, 1.12), .013, "WOOD", 1.0, 6)
        b.box(x - (.07 if k % 2 else .05), .3, 1.08, x + (.07 if k % 2 else .05), .33, 1.14 if k % 2 else 1.26, "PAINT", "#4c5054")
    tyre(b, .95, .1, 0, .29); tyre(b, 1.34, .02, 0, .29)


def food(b, r):
    b.face([(-W, .4, 0), (W, .4, 0), (W, .4, H), (-W, .4, H)], "TILE", "#dfe8ea")
    for z, h in rack(b, -W, W, 1.3, H, 3, .26, "#b9bcbc", "STEEL", 2, "#cdd8da"):
        x = -W + .07
        while x < W - .05:
            if int((x + W) / .55) % 2: b.lathe([(.03, z), (.036, z + .13)], "GLASS", "#dfeef0", 10, x, .12); x += .085
            else: pot(b, x + .05, .13, z, .085, h * .55, "STEEL"); x += .21
    b.box(-W, 0, 0, W, .4, .72, "TILE", "#b8a58c"); b.box(-W, -.02, .7, W, .4, .74, "PAINT", "#6d6a64")
    for x, q, h in ((-1.3, .2, .3), (-.75, .23, .36), (-.1, .24, .2), (.5, .2, .3), (1.05, .16, .24), (1.42, .14, .3)): pot(b, x, .15, .74, q, h, "STEEL" if x != -.1 else "PAINT", 1.0 if x != -.1 else "#2a2826", x != -.1)
    for k in range(9): hanging(b, -1.5 + .2 * k if k < 4 else .1 + .17 * k, .2, 1.28, .1, .22, 0, 1, .7, .01, ("#d9a521", "#b3221f")[k % 2], "PAINT")


def office(b, r):
    wall(b, "#d8dfd2"); b.face([(-W, .395, 0), (W, .395, 0), (W, .395, .85), (-W, .395, .85)], "PAINT", "#7fa3a0")
    for x, z, w, h, c in ((-1.2, 1.45, .4, .5, "#e8e2d0"), (-.65, 1.5, .34, .42, "#cfd9e6"), (.95, 1.42, .52, .38, "#e6d8b8")):
        b.box(x - w / 2 - .02, .36, z - .02, x + w / 2 + .02, .39, z + h + .02, "WOOD", .7); b.face([(x - w / 2, .355, z), (x + w / 2, .355, z), (x + w / 2, .355, z + h), (x - w / 2, .355, z + h)], "PAINT", c)
        for j in range(4): b.box(x - w * .3, .35, z + h * (.25 + .14 * j), x + w * .3, .354, z + h * (.28 + .14 * j), "PAINT", "#4a4a52")
    b.cyl((.1, .39, 1.85), (.1, .35, 1.85), .15, "PAINT", "#1d1d24", 24); b.cyl((.1, .35, 1.85), (.1, .345, 1.85), .13, "PAINT", "#f4f3ee", 24)
    b.bar((.1, .34, 1.85), (.1, .34, 1.95), .012, "PAINT", "#111111"); b.bar((.1, .34, 1.85), (.17, .34, 1.85), .012, "PAINT", "#111111")
    b.box(-.5, 0, 0, .75, .38, .74, "WOOD", "#9a6a40"); b.box(-.56, -.04, .74, .81, .4, .79, "WOOD", "#c08a58")
    for k in range(3): pack(b, -.4, .08, .79 + .035 * k, .26, .033, .2, 1 + 8 * k)
    b.box(.2, .12, .82, .62, .16, 1.1, "GLOSS", "#17181b"); b.face([(.22, .115, .84), (.6, .115, .84), (.6, .115, 1.08), (.22, .115, 1.08)], "GLOW", "#4f86b8")
    for z, h in rack(b, 1.0, W, 0, 1.25, 4, .32, "#8f9a9c", "PAINT", 1, "#6f7a7c"): fill(b, 1.0, W, z, h, 0, r, [0, 3, 6], (.05, .08), (.75, .95), .25, .001)
    for x in (-1.35, -.9): b.box(x - .2, .05, .38, x + .2, .36, .43, "GLOSS", "#b3221f"); b.box(x - .2, .33, .43, x + .2, .37, .85, "GLOSS", "#b3221f"); [b.cyl((x + u, .08, 0), (x + u, .08, .38), .014, "STEEL", .8, 6) for u in (-.17, .17)]


# ---- displays at the street ------------------------------------------
def front_cloth(b, r, *columns):
    for y, z in steps(b, 3):
        x = -W + .03
        while x < W - .3: w = r.uniform(.34, .46); folded(b, x, y + .02, z, min(w, W - x - .02), .24, r.randint(3, 5), r, *(columns or (PLAIN, DEEP, FLOWER, PAISLEY, GOLDEN, STRIPE))); x += w + .02


def front_garments(b, r): front_cloth(b, r, CHECK, STRIPE, PLAIN, DEEP)


def front_shoes(b, r):
    for i, (y, z) in enumerate(steps(b, 4, "#c9c2b2", "PAINT")):
        x = -W + .1
        while x < W - .06:
            c, s = r.choice(["#1a1512", "#5a3018", "#8a5a2c", "#b8342c", "#e6e1d6", "#c98a3a", "#23304f", "#d4537d"]), r.random() < .55
            for u in (-.05, .05): shoe(b, x + u, y + .02, z, c, "#3a2a1c" if s else "#e8e4da", .85, u * 80, -12, s)
            x += .222


def front_jewels(b, r):
    for y, z in glass_counter(b, "#5a1f14", inside="#7a0f22"):
        for k in range(16):
            x = -1.55 + .206 * k
            if k % 4 == 3: necklace(b, x, y + .1, z + .22, .15, .13)
            else:
                b.cyl((x, y + .13, z), (x, y + .13, z + .13), .035, "VELVET", "#1a2350", 10)
                for j in range(4): ring(b, x, y + .13, z + .025 + .03 * j, .042, .007, face=False)


def front_boxes(b, r, labels, wood="#d8dde0"):
    for y, z in glass_counter(b, wood): fill(b, -W, W, z, .3, y, r, labels, (.07, .16), (.4, .8), .2)


def front_medicine(b, r): front_boxes(b, r, MED)


def front_mobiles(b, r):
    for i, (y, z) in enumerate(glass_counter(b, "#23262c", inside="#e8ecf0")):
        for k in range(21):
            if (k + i) % 7 == 6: pack(b, -1.62 + .157 * k, y + .06, z, .11, .19, .06, 6 + 8 * (k % 8))
            else:
                with b.at(-1.56 + .157 * k, y + .1, z + .01, rx=-28): phone(b, 0, 0, 0, .082, .165, r.choice(["#3f78b8", "#b84f78", "#3a9a78", "#c98a3a", "#6a5ab8"]))


def front_crockery(b, r):
    for i, (y, z) in enumerate(steps(b, 3, "#a89a80")):
        x = -W + .15
        while x < W - .12:
            k = (int((x + W) / .8) + i) % 3
            if k == 0: pot(b, x, y + .14, z, .115, .17, "STEEL"); x += .27
            elif k == 1:
                for j in range(5): b.lathe([(.05, z + .03 * j), (.1, z + .03 + .03 * j), (.104, z + .045 + .03 * j)], "GLOSS", ("#f1ede2", "#8fb4c9", "#e6b8a0")[int(x * 3) % 3], 16, x, y + .13)
                x += .235
            else: b.lathe([(.07, z), (.095, z + .1), (.1, z + .24)], "GLOSS", r.choice(["#b3221f", "#1f5fa8", "#2f7f4a", "#d9a521"]), 14, x, y + .13); x += .23


def front_spices(b, r):
    b.box(-W, 0, 0, W, 1.0, .02, "PAINT", "#7d7468")
    for i, (y, z, n, q) in enumerate(((.17, 0, 8, .185), (.42, .26, 8, .18))):
        if z: b.box(-W, y - .16, 0, W, y + .5, z, "WOOD", "#7c5a3a")
        for k in range(n): sack_open(b, -1.45 + .414 * k + .05 * i, y, z, q, .3 - .06 * i, r.choice(SPICE), r, k % 3 == 1)
    for k in range(9): jar(b, -1.5 + .37 * k, .66, .62, .09, .22, r.choice(SPICE))


def front_general(b, r):
    for i, (y, z) in enumerate(glass_counter(b)):
        fill(b, -W, W, z, .3, y, r, CARTON, (.09, .17), (.35, .75), .2)


def front_sweets(b, r):
    for i, (y, z) in enumerate(glass_counter(b, "#b98a3a", inside="#f4ead0")):
        for k in range(8):
            x, c = -1.45 + .414 * k, (k * 3 + i) % 6
            b.box(x - .19, y + .02, z, x + .19, y + .34, z + .025, "STEEL", 1.0)
            if c in (0, 3): pile(b, x, y + .17, z + .02, .13, "#e88a1c" if c else "#5a2410", 4, .031, r)
            elif c == 1:
                for u in range(5):
                    for v in range(4):
                        for w in range(2): b.box(x - .17 + .07 * u, y + .04 + .07 * v, z + .025 + .04 * w, x - .11 + .07 * u, y + .1 + .07 * v, z + .062 + .04 * w, "GLOSS", "#efe6cf" if (u + v) % 5 else "#8fae5a")
            elif c == 2:
                for u in range(12): ring(b, x - .13 + .087 * (u % 4), y + .08 + .08 * (u // 4), z + .05 + .012 * (u % 3), .036, .009, "GLOSS", "#e8781c", False)
            elif c == 4:
                for u in range(5):
                    for v in range(4): b.box(x - .17 + .07 * u, y + .04 + .07 * v, z + .025, x - .11 + .07 * u, y + .1 + .07 * v, z + .07, "GLOSS", "#d9a0a8" if u % 2 else "#8a5230")
            else: pile(b, x, y + .17, z + .02, .13, "#f1ead8", 3, .036, r)


def front_books(b, r):
    for i, (y, z) in enumerate(steps(b, 4)):
        for k in range(15):
            with b.at(-1.62 + .219 * k, y + .1, z, rx=-24): pack(b, 0, 0, 0, .19, .25, .02, r.choice(CARTON) + 8 * r.randrange(8))


def front_cosmetics(b, r):
    st = steps(b, 4, "#e6cdd6", "PAINT")
    for i, (y, z) in enumerate(st):
        if i % 2:
            for k in range(2): bangles(b, -W + .06 + 1.62 * k, -W + 1.56 + 1.62 * k, y + .08, z + .07, .062, r)
        else: fill(b, -W, W, z, .2, y, r, [2, 0, 3, 5], (.06, .12), (.5, .9), .12)


def front_ajrak(b, r):
    for i, (y, z) in enumerate(steps(b, 3)):
        for k in range(15):
            if (k + i) % 5 > 1: topi(b, -W + .11 + .22 * k, y + .12, z, cloth_cell(r, GOLDEN, BORDER, PAISLEY))
            elif (k + i) % 5 == 0:
                for j in range(5): b.box(-W + .02 + .22 * k, y + .02, z + .03 * j, -W + .42 + .22 * k, y + .26, z + .03 * j + .027, "AJRAK", 1.0)


def front_hardware(b, r):
    b.box(-W, 0, 0, W, 1.0, .02, "PAINT", "#6d675c")
    for i, (y, z) in enumerate(steps(b, 3, "#7d8184", "PAINT")):
        x = -W + .1
        while x < W - .08:
            if (int((x + W) / .7) + i) % 2: tin(b, x, y + .12, z, .085, .19, r.choice([0, 3, 4, 7]) + 8 * r.randrange(8)); x += .186
            else: pack(b, x - .08, y + .03, z, .2, .13, .2, 7 + 8 * r.randrange(8), r.uniform(-5, 5)); x += .22


def front_food(b, r):
    for i, (y, z) in enumerate(steps(b, 3, "#3f7d55", "PAINT")):
        for k in range(8):
            c = list(FRUIT)[(k // 2 + i * 2) % 6]
            b.box(-1.63 + .414 * k, y + .02, z, -1.26 + .414 * k, y + .04, z + .07, "WOOD", "#d8b080"); pile(b, -1.445 + .414 * k, y + .17, z, .14, FRUIT[c], 3, .04, r)


def front_office(b, r):
    b.box(-W, .02, 0, W, .9, .9, "WOOD", "#a87848")
    for k in range(4): b.box(-1.6 + .82 * k, 0, .1, -.86 + .82 * k, .02, .8, "WOOD", "#8a5a34")
    b.box(-W, .4, .9, W, 1, .95, "GLOSS", "#d8d2c4")
    for k in range(4): pack(b, -1.4 + .75 * k, .56, .95, .24, .03 + .03 * (k % 3), .2, 1 + 8 * k)


TRADES = [("cloth", cloth, front_cloth), ("garments", garments, front_garments), ("shoes", shoes, front_shoes), ("jewels", jewels, front_jewels),
          ("medicine", medicine, front_medicine), ("mobiles", mobiles, front_mobiles), ("crockery", crockery, front_crockery), ("spices", spices, front_spices),
          ("general", general, front_general), ("sweets", sweets, front_sweets), ("books", books, front_books), ("cosmetics", cosmetics, front_cosmetics),
          ("ajrak", ajrak, front_ajrak), ("hardware", hardware, front_hardware), ("food", food, front_food), ("office", office, front_office)]
