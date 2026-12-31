"""Original procedural foliage atlas and ajrak cloth. No photo input, deterministic.

T_Foliage_albedo.png  1024 px, 4 x 4 cells of 256 px (see CELLS). The bottom row holds the far-tree cards; scripts/blender/props/build.py
                      renders those from the finished tree models, so run this script first and the props build second.
T_Char_Ajrak.png      seamless, 1 tile = 1 m.
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter

OUT = Path(__file__).resolve().parents[2] / 'game/assets/textures'
N, C, SS = 1024, 256, 4
CELLS = {  # name: (column, row from the top, columns, rows)
    'neem': (0, 0, 1, 1), 'acacia': (1, 0, 1, 1), 'shrub': (2, 0, 1, 1), 'drygrass': (3, 0, 1, 1),
    'palm': (0, 1, 1, 2), 'banana': (1, 1, 1, 2), 'sugarcane': (2, 1, 1, 2), 'wheat': (3, 1, 1, 1), 'cotton': (3, 2, 1, 1)}


class Cell:
    """Drawing surface in unit coordinates: x 0..w, y 0 (bottom)..h, one unit = one 256 px cell."""

    def __init__(self, name, seed):
        self.c, self.r, self.w, self.h = CELLS[name]
        self.im = Image.new('RGBA', (self.w * C * SS, self.h * C * SS), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)
        self.rng = np.random.default_rng(seed)

    def px(self, pts):
        return [(x * C * SS, (self.h - y) * C * SS) for x, y in pts]

    def poly(self, pts, col):
        self.d.polygon(self.px(pts), fill=tuple(int(max(0, min(255, k))) for k in col) + (255,))

    def line(self, pts, w, col):
        self.d.line(self.px(pts), fill=tuple(int(max(0, min(255, k))) for k in col) + (255,), width=max(1, int(w * C * SS)), joint='curve')

    def leaf(self, p, ang, L, W, col, bend=0.0, rib=True, tip=.6):
        """Pointed leaf with a lit half, a shaded half and a midrib."""
        n = 9
        mid, up, dn = [], [], []
        x, y, a = p[0], p[1], ang
        for i in range(n):
            t = i / (n - 1)
            mid.append((x, y))
            w = W * math.sin(math.pi * min(1, t ** tip)) if t < 1 else 0
            nx, ny = -math.sin(a), math.cos(a)
            up.append((x + nx * w, y + ny * w))
            dn.append((x - nx * w, y - ny * w))
            x += math.cos(a) * L / (n - 1)
            y += math.sin(a) * L / (n - 1)
            a += bend / (n - 1)
        c = np.array(col, float)
        self.poly(mid + up[::-1], c * 1.12)
        self.poly(mid + dn[::-1], c * .84)
        if rib:
            self.line(mid, .004, c * 1.35)
        return mid[-1]


def jit(rng, base, amt=.16):
    k = 1 + rng.uniform(-amt, amt)
    h = rng.uniform(-10, 10)
    return base[0] * k + h, base[1] * k + h * .3, base[2] * k - h * .3


def neem(c):
    """Pinnate sprays: curved serrated leaflets on arching stalks."""
    rng = c.rng
    for lay in range(3):
        for k in range(11):
            ang = math.radians(8 + 164 * ((k * 4 % 11) + .5) / 11 + rng.uniform(-9, 9))
            x, y = .5 + rng.uniform(-.08, .08), .12 + rng.uniform(0, .20)
            L = rng.uniform(.46, .66) * (1 - .48 * abs(math.cos(ang)))
            bend = rng.uniform(-.7, .7) - math.cos(ang) * .8
            base = [(36, 58, 24), (60, 90, 34), (88, 118, 46)][lay]
            pts = []
            a = ang
            for i in range(14):
                pts.append((x, y))
                x += math.cos(a) * L / 13
                y += math.sin(a) * L / 13
                a += bend / 13
            c.line(pts, .005, (96, 92, 52))
            for i in range(1, 14):
                a = math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0])
                for s in (1, -1):
                    c.leaf(pts[i], a + s * rng.uniform(.65, 1.15), .112 * (1.12 - .04 * i) * rng.uniform(.85, 1.12), .0115, jit(rng, base, .2), -s * rng.uniform(.3, .9), rib=False)
            c.leaf(pts[-1], a, .10, .011, jit(rng, base), rib=False)


def acacia(c):
    """Bipinnate feathers: fine leaflets, airy."""
    rng = c.rng
    for lay in range(2):
        for k in range(21):
            ang = math.radians(rng.uniform(5, 175))
            x, y = .5 + rng.uniform(-.15, .15), .10 + rng.uniform(0, .35)
            L = rng.uniform(.34, .52)
            base = (106, 122, 58) if lay else (70, 86, 40)
            tip = (x + math.cos(ang) * L, y + math.sin(ang) * L)
            c.line([(x, y), tip], .008, (108, 92, 66))
            for i in range(1, 21):
                q = (x + math.cos(ang) * L * i / 20, y + math.sin(ang) * L * i / 20)
                for s in (1, -1):
                    a2 = ang + s * 1.05
                    m = .074 * (1.15 - .033 * i)
                    c.line([q, (q[0] + math.cos(a2) * m, q[1] + math.sin(a2) * m)], .0085, jit(rng, base, .24))


def shrub(c):
    rng = c.rng
    for lay in range(3):
        for k in range(44):
            a = rng.uniform(0, 2 * math.pi)
            r = .37 * math.sqrt(rng.uniform(0, 1))
            p = (.5 + r * math.cos(a), .46 + r * math.sin(a) * 1.05)
            if k % 5 == 0:
                c.line([(.5, .02), (.5 + (p[0] - .5) * .35, p[1] * .55), p], .005, (92, 78, 54))
            for _ in range(9):
                q = p + rng.normal(0, .035, 2)
                c.leaf(q, rng.uniform(0, 6.28), rng.uniform(.05, .09), .0145, jit(rng, [(48, 62, 32), (80, 96, 48), (112, 122, 66)][lay], .2), rng.uniform(-.8, .8), rib=False)


def drygrass(c):
    rng = c.rng
    for k in range(95):
        x = .5 + rng.uniform(-.24, .24)
        a = math.pi / 2 + (x - .5) * 2.2 + rng.uniform(-.35, .35)
        L = rng.uniform(.45, .92)
        c.leaf((x, .0), a, L, rng.uniform(.006, .012), jit(rng, (178, 152, 92) if k > 30 else (128, 104, 60), .2), rng.uniform(-.8, .8), rib=False, tip=.3)


def palm(c):
    """One date-palm frond, stem at the bottom, tip at the top."""
    rng = c.rng
    for i in range(62):
        t = i / 61
        y = .10 + 1.80 * t
        L = .47 * (math.sin(math.pi * min(1, .20 + t * .78)) ** .6)
        for s in (1, -1):
            a = math.pi / 2 - s * (1.02 - .55 * t + rng.uniform(-.07, .07))
            c.leaf((.5, y), a, min(L, .47 / max(.2, abs(math.cos(a)))), .0125, jit(rng, (96, 116, 62) if (i + (s > 0)) % 2 else (70, 92, 48), .14), -s * .12, rib=False, tip=.35)
    c.line([(.5, 0), (.5, 1.0), (.5, 1.93)], .020, (158, 146, 92))


def banana(c):
    """Paddle leaf with side veins and wind tears."""
    rng = c.rng
    ys = np.linspace(.12, 1.95, 60)
    prof = lambda y: .43 * math.sin(math.pi * min(1, max(0, (y - .08) / 1.90)) ** .8) ** .55
    for s in (1, -1):
        y0 = ys[0]
        while y0 < 1.93:
            y1 = min(y0 + rng.uniform(.10, .30), 1.95)
            seg = np.linspace(y0, y1 - .012, 8)
            drop = .10
            k = jit(rng, (92, 134, 48) if s > 0 else (74, 114, 40), .10)
            c.poly([(.5, y0), *[(.5 + s * prof(y), y + drop * prof(y) * 2) for y in seg], (.5, y1 - .004)], k)
            for y in np.arange(y0, y1, .022):
                c.line([(.5, y), (.5 + s * prof(y) * .97, y + drop * prof(y) * 2)], .0025, tuple(q * (.86 if rng.random() < .5 else 1.12) for q in k))
            if rng.random() < .35:
                c.poly([(.5 + s * prof(y0) * .86, y0 + .08), (.5 + s * prof(y0) * 1.0, y0 + .08), (.5 + s * prof(y1) * 1.0, y1 + .05), (.5 + s * prof(y1) * .92, y1 + .05)], (150, 118, 62))
            y0 = y1
    c.line([(.5, 0), (.5, 1.9)], .026, (176, 186, 104))


def sugarcane(c):
    rng = c.rng
    for k in range(9):
        x = .10 + .80 * k / 8 + rng.uniform(-.03, .03)
        top = rng.uniform(1.05, 1.35)
        q = jit(rng, (142, 132, 70), .15)
        c.line([(x, 0), (x + rng.uniform(-.04, .04), top)], .030, q)
        for y in np.arange(.08, top, .13):
            c.line([(x - .016, y), (x + .016, y)], .010, tuple(v * .66 for v in q))
    for lay in range(2):
        for k in range(46):
            x = rng.uniform(.10, .90)
            y = rng.uniform(.35, 1.30)
            s = 1 if rng.random() < .5 else -1
            c.leaf((x, y), math.pi / 2 - s * rng.uniform(.10, .55), rng.uniform(.50, .85), .021, jit(rng, (112, 142, 58) if lay else (72, 96, 40), .18), -s * rng.uniform(.7, 1.9), tip=.4)
    for k in range(14):
        x = rng.uniform(.12, .88)
        c.leaf((x, rng.uniform(.1, .5)), -math.pi / 2 + rng.uniform(-.7, .7), .34, .013, jit(rng, (176, 150, 92)), rib=False)


def wheat(c):
    rng = c.rng
    for k in range(58):
        x = rng.uniform(.04, .96)
        L = rng.uniform(.60, .84)
        dx = rng.uniform(-.06, .06)
        col = jit(rng, (196, 160, 82) if k > 22 else (146, 118, 60), .14)
        c.line([(x, 0), (x + dx * .4, L * .6), (x + dx, L)], .008, col)
        if k % 2:
            c.leaf((x, L * .45), math.pi / 2 + rng.uniform(-.8, .8), .30, .010, jit(rng, (166, 146, 78)), rng.uniform(-1, 1), rib=False)
        for j in range(6):
            for s in (1, -1):
                q = (x + dx, L + j * .022)
                c.leaf(q, math.pi / 2 - s * .5, .042, .010, jit(rng, (214, 176, 96), .12), rib=False)
                c.line([q, (q[0] + s * .035, q[1] + .075)], .0025, (222, 192, 122))


def cotton(c):
    rng = c.rng
    for k in range(7):
        x = .12 + .76 * k / 6
        c.line([(.5 + (x - .5) * .5, 0), (x, .8)], .010, (106, 78, 54))
    for lay in range(2):
        for k in range(44):
            p = (rng.uniform(.10, .90), rng.uniform(.12, .86))
            r = rng.uniform(.055, .080)
            a0 = rng.uniform(0, 6.28)
            q = jit(rng, (82, 116, 50) if lay else (48, 76, 34), .18)
            pts = [(p[0] + r * (1.15 if i % 2 == 0 else .50) * math.cos(a0 + i * math.pi / 5), p[1] + r * (1.15 if i % 2 == 0 else .50) * math.sin(a0 + i * math.pi / 5)) for i in range(10)]
            c.poly(pts, q)
            c.line([p, pts[0]], .004, tuple(v * 1.3 for v in q))
    for k in range(17):
        p = (rng.uniform(.10, .90), rng.uniform(.26, .90))
        for i in range(5):
            a = i * 1.257 + rng.uniform(0, .5)
            r = .024
            x, y = (p[0] + .020 * math.cos(a)), (p[1] + .020 * math.sin(a))
            v = rng.uniform(226, 250)
            c.d.ellipse(c.px([(x - r, y + r), (x + r, y - r)]), fill=(int(v), int(v * .985), int(v * .94), 255))


def pad(a, thr=110):
    """Hard alpha with coverage kept, colours bled outwards so mip levels have no dark fringe."""
    rgb, al = a[..., :3].astype(float), a[..., 3].astype(float)
    solid = al > thr
    idx = distance_transform_edt(~solid, return_distances=False, return_indices=True)
    out = rgb[idx[0], idx[1]]
    soft = np.clip(al * 1.15, 0, 255)
    return np.dstack([out, soft]).astype('uint8')


def foliage():
    atlas = np.zeros((N, N, 4), np.uint8)
    for i, name in enumerate(CELLS):
        c = Cell(name, 100 + i)
        globals()[name](c)
        a = np.array(c.im.resize((c.w * C, c.h * C), Image.LANCZOS))
        m = 3                                                         # transparent gutter, except at the rooted bottom edge
        a[:m, :, 3] = 0
        a[:, :m, 3] = 0
        a[:, -m:, 3] = 0
        atlas[c.r * C:(c.r + c.h) * C, c.c * C:(c.c + c.w) * C] = pad(a)
    Image.fromarray(atlas).save(OUT / 'T_Foliage_albedo.png', optimize=True)


def ajrak():
    """Block-print geometry: eight-fold rosettes in indigo discs on madder, white resist dots, lattice of small stars."""
    n, k = 1024, 6
    y, x = np.mgrid[0:n, 0:n] / n * k
    wob = gaussian_filter(np.random.default_rng(5).standard_normal((n, n)), 9, mode='wrap')
    wob /= wob.std()
    x, y = x + wob * .004, y + np.roll(wob, 300, 0) * .004
    red, blue, white, black = (np.array(q, float) for q in ((132, 26, 30), (28, 40, 92), (226, 212, 184), (24, 18, 28)))
    aa = lambda d: np.clip(d * n / k + .5, 0, 1)[..., None]
    img = np.ones((n, n, 3)) * red

    def put(d, c):
        nonlocal img
        img = img * (1 - aa(d)) + c * aa(d)

    def motif(cx, cy, s):
        u, v = (x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5
        r, t = np.hypot(u, v) / s, np.arctan2(v, u)
        put((.470 - r) * s, black)
        put((.450 - r) * s, white)
        put((.420 - r) * s, blue)
        put((.315 + .055 * np.cos(8 * t) - r) * s, white)
        put((.285 + .055 * np.cos(8 * t) - r) * s, red)
        put((.150 + .030 * np.cos(8 * t + math.pi) - r) * s, white)
        put((.105 - r) * s, black)
        put((.045 - r) * s, white)
        put((.030 - np.abs(((t / (2 * math.pi) * 16) % 1) - .5) * .14 - np.abs(r - .388) * .8) * s, white)
    motif(.5, .5, 1.0)
    motif(0, 0, .46)
    for sx, sy in ((.5, 0), (0, .5)):                                 # small lozenges between the discs
        u, v = np.abs((x - sx + .5) % 1 - .5), np.abs((y - sy + .5) % 1 - .5)
        put(.150 - (u + v), white)
        put(.118 - (u + v), blue)
        put(.050 - np.hypot(u, v), white)
        put(.024 - np.hypot(u, v), red)
    u, v = (x * 8) % 1 - .5, (y * 8) % 1 - .5                          # resist speckle on the ground colour
    ground = (np.abs(img - red).sum(2) < 6)[..., None]
    img = np.where(ground, img * (1 - aa((.13 - np.hypot(u, v)) / 8) * .55) + white * aa((.13 - np.hypot(u, v)) / 8) * .55, img)
    weave = 1 + .05 * np.sin(np.arange(n) * math.pi / 2)[:, None] * np.sin(np.arange(n) * math.pi / 2)[None] + wob * .035
    img = np.clip(img * weave[..., None], 0, 255).astype('uint8')
    Image.fromarray(img).quantize(96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(OUT / 'T_Char_Ajrak.png', optimize=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    foliage()
    ajrak()
    for f in ('T_Foliage_albedo.png', 'T_Char_Ajrak.png'):
        print(f, Image.open(OUT / f).size, (OUT / f).stat().st_size // 1024, 'KB')
