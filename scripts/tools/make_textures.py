"""Procedural, tileable PBR textures (albedo, normal, orm). 1024 px = 2 m. Layers named in make_scans.py come from photo scans instead."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from make_scans import LAYERS as SCANNED
OUT = Path(__file__).resolve().parents[2] / "game/assets/textures"; N = 1024
Y, X = np.mgrid[0:N, 0:N] / N
def noise(seed, beta=1.8, lo=1, hi=N / 2):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1
    a = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * k ** (-beta / 1.0) * ((k >= lo) & (k <= hi))).real
    a = (a - a.mean()) / a.std(); return np.clip(a / 5 + .5, 0, 1)
def blur(a, s): return gaussian_filter(a, s, mode="wrap")
def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def mix(a, b, t): t = t[..., None]; return a * (1 - t) + b * t
def solid(h): return np.ones((N, N, 3)) * rgb(h)
def ss(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def save(name, alb, h, rough, metal=0., strength=4., ao=None):
    if name in SCANNED: return
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength * 8; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength * 8
    n = np.dstack([-gx, gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    ao = np.clip(1 - (blur(h, 8) - h) * 2.2, .35, 1) if ao is None else ao
    orm = np.dstack([ao, np.clip(rough * np.ones_like(h), 0, 1), metal * np.ones_like(h)])
    for s, a in (("albedo", alb), ("normal", n * .5 + .5), ("orm", orm)):
        Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")).save(OUT / f"T_{name}_{s}.png", optimize=True)
    print(name, end=" ", flush=True)
def bricks(nx, ny, mortar, seed, bond=True):
    """returns mask (1 inside brick), per-brick random"""
    wob = (noise(seed + 50, 1.5) - .5) * .006
    v = (Y + wob) * ny; row = np.floor(v).astype(int) % ny; u = (X + wob) * nx + (.5 * (row % 2) if bond else 0); col = np.floor(u).astype(int) % nx
    fu, fv = u - np.floor(u), v - np.floor(v); du = np.minimum(fu, 1 - fu) / nx; dv = np.minimum(fv, 1 - fv) / ny
    m = ss(np.minimum(du, dv), mortar * .5, mortar * 1.3); r = np.random.default_rng(seed).random((ny, nx, 3)); return m, r[row, col]
def brick(name, base, dark, mort, seed, nx=8, ny=26, wear=.4):
    m, r = bricks(nx, ny, .0022, seed); a, b = noise(seed + 1), noise(seed + 2, 1.2)
    c = mix(solid(base), solid(dark), np.clip(r[..., 0] * .75 + (a - .5) * .8, 0, 1)); c *= (.82 + .36 * b)[..., None]
    c = mix(solid(mort) * (.8 + .4 * b)[..., None], c, m); dust = ss(a, .5, .85) * wear; c = mix(c, solid("#c9b38c"), dust)
    save(name, c, m * (.7 + .3 * r[..., 1]) + b * .22, .92 - .05 * m, 0, 3.2)
def main():
    OUT.mkdir(parents=True, exist_ok=True)
    brick("Brick", "#b8926a", "#8d6a4a", "#a99a80", 1); brick("BrickOchre", "#c99a3c", "#a87a2c", "#8f7440", 2, wear=.3); brick("BrickRed", "#9c2f2a", "#7e2320", "#6e2a24", 3, wear=.22)
    a, b, c = noise(10, 2), noise(11, 1.3), noise(12, 1.6)
    crack = 1 - ss(np.abs(noise(13, 1.7) - .5), .0, .006)
    alb = mix(solid("#e6dfd0"), solid("#b9ab90"), ss(a, .5, .9) * .8); alb *= (.88 + .24 * b)[..., None]; patch = ss(c, .68, .72); alb = mix(alb, solid("#a39a8a"), patch * .08); alb = mix(alb, solid("#6d6252"), crack * .5)
    save("Plaster", alb, .6 + b * .12 - crack * .3, .9, 0, 2.6)
    save("PlasterWhite", mix(solid("#f1eee6"), solid("#d8d0bf"), ss(a, .55, .95) * .45) * (.93 + .1 * b)[..., None], .6 + b * .1, .86, 0, 1.6)
    a, b = noise(20, 1.9), noise(21, 1.0); pits = ss(noise(22, .6), .72, .8); seam = ss(np.minimum(np.abs(Y - .5), np.minimum(Y, 1 - Y)), 0, .004)
    save("Concrete", solid("#a8a295") * (.7 + .45 * a + .15 * b)[..., None] * (.75 + .25 * seam)[..., None], .6 + b * .2 - pits * .25 - (1 - seam) * .3, .88, 0, 2.6)
    a, b = noise(30, 2.0), noise(31, .7, 8); cr = 1 - ss(np.abs(noise(32, 1.6) - .5), 0, .005); g = np.clip(b * 1.1, 0, 1)
    alb = solid("#4b4a48") * (.6 + .8 * g)[..., None]; alb = mix(alb, solid("#b39d78"), ss(a, .3, .95) * .1); alb = mix(alb, solid("#242322"), cr * .7)
    save("Asphalt", alb, g * .5 - cr * .4 + .5, .93 - .08 * a, 0, 3.)
    a, b, c = noise(40, 2.0), noise(41, 1.2), noise(42, .6, 10); st = ss(c, .74, .84)
    alb = mix(solid("#bda479"), solid("#ab9068"), ss(a, .2, .9) * .35); alb *= (.86 + .28 * b)[..., None]; alb = mix(alb, solid("#8f8674"), st * .6)
    save("Dirt", alb, a * .5 + b * .3 + st * .35, .97, 0, 3.4)
    m, r = bricks(10, 20, .0026, 50); a, b = noise(51, 2), noise(52, 1.1); alb = mix(solid("#a5795a"), solid("#8e8070"), r[..., 0]); alb = mix(solid("#b09a74"), alb * (.8 + .4 * b)[..., None], m); alb = mix(alb, solid("#c2ab83"), ss(a, .3, .9) * .28)
    save("BrickPaver", alb, m * (.6 + .4 * r[..., 1]) + b * .2, .95, 0, 3.)
    rows = .5 + .5 * np.cos(Y * 2 * np.pi * 4); a, b = noise(60, 1.9), noise(61, 1.0); alb = mix(solid("#8c6a45"), solid("#6b4e32"), 1 - rows); alb *= (.75 + .5 * b)[..., None]
    save("FieldSoil", mix(alb, solid("#bfa37a"), ss(a, .3, .95) * .12), rows * .5 + b * .5, .98, 0, 3.4)
    # glazed tile: 8 x 8 tiles, eight-fold star and vine rings in blue, turquoise and white
    u, v = X * 8 % 1 - .5, Y * 8 % 1 - .5; rr, th = np.hypot(u, v), np.arctan2(v, u); d = lambda t, w=.02: 1 - ss(np.abs(t), 0, w)
    petal = .27 + .1 * np.cos(8 * th); star = ss(petal - rr, 0, .02); core = ss(.13 + .03 * np.cos(8 * th) - rr, 0, .02); cu, cv = np.abs(u) - .5, np.abs(v) - .5; corner = ss(.2 + .04 * np.cos(4 * np.arctan2(cv, cu)) - np.hypot(cu, cv), 0, .02)
    alb = mix(solid("#eef2f2"), solid("#1f5fae"), star); alb = mix(alb, solid("#f4f6f4"), core); alb = mix(alb, solid("#36a9bd"), corner); alb = mix(alb, solid("#123f86"), np.clip(d(rr - .42, .018), 0, 1))
    gr = ss(np.minimum(.5 - np.abs(u), .5 - np.abs(v)), .008, .02); alb = mix(solid("#9b958a"), alb * (.93 + .14 * noise(70, 1.5))[..., None], gr); dirt = ss(noise(71, 2), .6, .95); save("TileBlueWhite", mix(alb, solid("#b7a17a"), dirt * .35), gr * .7, .14 + .4 * dirt + .6 * (1 - gr), 0, 2.)
    n = noise(80, 1.7) - .5; vein = 1 - ss(np.abs(np.sin((X + Y + n * 1.4) * 2 * np.pi * 1)), 0, .07); strip = np.floor(X * 4).astype(int) % 2; alb = mix(solid("#e9e8e4"), solid("#a9adb0"), strip * .6); alb = mix(alb, solid("#7f8488"), vein * .45); j = ss(np.minimum(X * 4 % 1, 1 - X * 4 % 1), 0, .012); save("Marble", alb * (.8 + .2 * j)[..., None], j * .5, .22 + .15 * noise(81), 0, 1.5)
    sl = np.abs(np.sin(Y * np.pi * 26)); a, b = noise(90, 2), noise(91, 1.2); streak = blur(noise(92, 1.0), 0); streak = ss(gaussian_filter(streak, (40, 1), mode="wrap"), .5, .56); rust = ss(a, .62, .85)
    alb = solid("#efefee") * (.72 + .28 * sl)[..., None] * (.88 + .2 * b)[..., None]; alb = mix(alb, solid("#b9a88c"), streak * .35); alb = mix(alb, solid("#8a4a2a"), rust * .5); save("Shutter", alb, sl * .8 + b * .05, .5 + .4 * rust, .25, 3.)
    a, b = noise(100, 1.8), noise(101, 1.); save("Metal", solid("#b9bcbe") * (.85 + .2 * a)[..., None], b * .1 + .4, .38 + .2 * a, .85, 1.); r_ = ss(a, .42, .7); alb = mix(solid("#8d9092"), solid("#8a4726"), r_); save("MetalRust", alb * (.75 + .5 * b)[..., None], r_ * .3 + b * .25, .55 + .4 * r_, .5, 2.6)
    cor = .5 + .5 * np.cos(X * 2 * np.pi * 26); save("Corrugated", mix(solid("#c9c3b2"), solid("#8d6a48"), ss(a, .55, .9) * .7) * (.7 + .3 * cor)[..., None], cor * .9, .55 + .3 * a, .35, 3.)
    g = noise(110, 1.4); g = gaussian_filter(g, (1, 60), mode="wrap"); g = (g - g.min()) / np.ptp(g); pl = ss(np.minimum(Y * 8 % 1, 1 - Y * 8 % 1), 0, .03); alb = mix(solid("#8a5f3a"), solid("#5c3b22"), g) * (.55 + .45 * pl)[..., None]; save("Wood", alb, g * .4 + pl * .5, .72, 0, 2.6)
    wv = .5 + .25 * (np.sin(X * 2 * np.pi * 128) + np.sin(Y * 2 * np.pi * 128)); save("Fabric", solid("#f0eee9") * (.86 + .14 * wv)[..., None] * (.9 + .2 * noise(120))[..., None], wv * .4, .95, 0, 1.2)
    a, b = noise(130, 2), noise(131, 1.1); save("RoofDust", mix(solid("#bfae90"), solid("#8c7f6b"), ss(a, .4, .8)) * (.8 + .4 * b)[..., None], a * .4 + b * .3, .97, 0, 2.6)
    # ajrak: printed cloth, 8 medallions per side
    u, v = X * 8 % 1 - .5, Y * 8 % 1 - .5; rr, th = np.hypot(u, v), np.arctan2(v, u); alb = solid("#6d1220"); alb = mix(alb, solid("#101a44"), ss(.36 - rr, 0, .02)); alb = mix(alb, solid("#efe6d6"), d(rr - .37, .022)); alb = mix(alb, solid("#9b1b2a"), ss(.2 + .05 * np.cos(8 * th) - rr, 0, .02)); alb = mix(alb, solid("#efe6d6"), ss(.06 - rr, 0, .02)); cr = ss(.09 - np.hypot(np.abs(u) - .5, np.abs(v) - .5), 0, .02); alb = mix(alb, solid("#efe6d6"), cr); save("Ajrak", alb * (.9 + .1 * wv)[..., None], wv * .3, .95, 0, 1.)
    print(); 
main()
