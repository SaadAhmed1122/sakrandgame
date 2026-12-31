"""Turns the baked maps of a person into the two pictures of the game: `T_<skin>_*.png` and `T_<suit>_*.png`.

Run: .venv/bin/python scripts/blender/people/paint.py player   (or man, woman, shirt; then once: sheets)
Skin, eyes, hair and brows come from MakeHuman's CC0 pack; tone, stubble, seams, buttons and stitches are made here.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import atlas                                 # noqa: E402
import beard                                 # noqa: E402
from person import BROW, CROWD, FAMILIES, PEOPLE  # noqa: E402

ROOT = HERE.parents[2]
PACK, OUT, TEX = ROOT / 'build/makehuman', ROOT / 'build/people', ROOT / 'game/assets/textures'
N = atlas.SIZE


def ss(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lin(c):
    return c ** 2.2


def srgb(c):
    return np.clip(c, 0, 1) ** (1 / 2.2)


def hexcol(h):
    return lin(np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]))


def load(file):
    return np.asarray(Image.open(PACK / file).convert('RGBA'), np.float32) / 255


def sample(im, uv, blur=0.0):
    """im: rows run downwards; uv: v runs upwards."""
    if blur:
        im = np.stack([nd.gaussian_filter(im[..., k], blur) for k in range(im.shape[2])], 2)
    h, w = im.shape[:2]
    at = [(1 - uv[..., 1]) * h - .5, uv[..., 0] * w - .5]
    return np.stack([nd.map_coordinates(im[..., k], at, order=1, mode='nearest') for k in range(im.shape[2])], -1)


def grid(box):
    """Texels of a box of the atlas (picture rows, v upwards) and their coordinates."""
    a, b, c, d = box
    x0, x1, y0, y1 = int(a * N), int(np.ceil(c * N)), int((1 - d) * N), int(np.ceil((1 - b) * N))
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, N), min(y1, N)
    u, v = np.meshgrid((np.arange(x0, x1) + .5) / N, 1 - (np.arange(y0, y1) + .5) / N)
    return (slice(y0, y1), slice(x0, x1)), np.stack([u, v], -1)


def noise(seed, *sigmas):
    rng = np.random.default_rng(seed)
    out = np.zeros((N, N))
    for s, a in sigmas:
        n = nd.gaussian_filter(rng.normal(size=(N, N)), s, mode='wrap')
        out += a * n / n.std()
    return out


def fill(img, known, rounds=24):
    """Bleed colours outwards so that smaller versions of the picture show no edges."""
    i = nd.distance_transform_edt(~known, return_distances=False, return_indices=True)
    del rounds
    return img[tuple(i)]


def bump(height, strength):
    """Height map -> tangent normal map with y up."""
    gx, gy = nd.sobel(height, 1) / 8, nd.sobel(height, 0) / 8
    n = np.dstack([-gx * strength, gy * strength, np.ones_like(height)])
    return n / np.linalg.norm(n, axis=2, keepdims=True)


def save(name, kind, rgb, alpha=None):
    a = np.clip(rgb * 255 + .5, 0, 255).astype(np.uint8)
    if alpha is not None:
        a = np.dstack([a, np.clip(alpha * 255 + .5, 0, 255).astype(np.uint8)])
    Image.fromarray(a).save(TEX / f'T_{name}_{kind}.png', optimize=True)


def save_orm(name, rough):
    save(name, 'orm', np.dstack([np.ones_like(rough), rough, np.zeros_like(rough)]))


# ---------------------------------------------------------------- skin

def tone(p):
    """Two skins of the free pack mixed like pigment: a brown that has the pores of both."""
    a, b = lin(load(p['light'])[..., :3]) + .004, lin(load(p['dark'])[..., :3]) + .004
    t = p['tone']
    mix = np.exp(np.log(a) * (1 - t) + np.log(b) * t)
    hair = ss(b.mean(2), .030, .012)[..., None]                          # cropped hair of the darker picture
    gray = mix.mean(2, keepdims=True)
    mix = gray + (mix - gray) * .86                                      # sunlight adds warmth of its own
    if p['id'] in CROWD:                                                 # the pictures differ in hue: one scale of browns for everybody
        want = np.array([.40, .220, .140]) ** (1 - t) * np.array([.125, .058, .034]) ** t
        mix = mix * (want / np.median(mix[(hair[..., 0] < .05) & (gray[..., 0] > .02)], axis=0))
        hair = np.clip(hair * (2.2 if p.get('woman') else 1), 0, 1)
    return mix * (1 - hair) + b * .9 * hair, hair


def whiskers(col, pos, p, seed):
    """Stubble, or the colour of a beard and a moustache whose volume the model already has."""
    dots = ss(noise(seed, (.6, 1.0)), -.5, 1.6)
    strands = noise(seed + 1, (.7, 1.0)) * .5 + nd.gaussian_filter(np.random.default_rng(seed).normal(size=(N, N)), (.6, 3.0)) * 1.6
    ink = np.array([.026, .0185, .0145])
    gray = np.array([.42, .39, .35]) * p.get('grey', 0) + ink * (1 - p.get('grey', 0))
    full, lip = beard.colour(pos)
    hairs = nd.gaussian_filter(np.random.default_rng(seed + 2).normal(size=(N, N)), (2.2, .55))
    hairs /= hairs.std()
    k = (np.maximum(full, lip) * p.get('stubble', 0) * (.62 + .38 * dots))[..., None]
    col = col * (1 - k) + ink * k
    for mask, on in ((full, 1 if p.get('beard') else 0), (lip, min(1, p.get('moustache', 0)))):
        edge = 4 * mask * (1 - mask)                                     # single hairs at the edge, skin that shines through inside
        k = np.clip(ss(mask + .20 * hairs * edge, .12, .88) * on * (.90 + .05 * hairs), 0, .97)[..., None]
        col = col * (1 - k) + gray * (1 + .30 * strands + .28 * hairs)[..., None].clip(.35, 2.2) * k
    return col


def women(col, pos):
    """A little kohl round the eyes and warmer lips."""
    lips = beard.areas(pos)[2] * ss(np.abs(pos[..., 0]), .026, .018)
    k = (.42 * lips)[..., None]
    return col * (1 - k) + np.array([.26, .070, .060]) * k


def skin_layers(p, m, canon):
    """The whole picture of one person: colour, cut-out, relief, roughness. canon: the same places on the main character."""
    col, alpha, known = np.zeros((N, N, 3)), np.ones((N, N)), np.zeros((N, N), bool)
    base, scalp = tone(p)
    hidden = np.zeros((N, N))
    for piece in ['head', *atlas.PLACE]:
        if piece in ('eyes', 'lash'):
            continue
        at, uv = grid(atlas.box(piece))
        src = atlas.unplace(piece, uv.reshape(-1, 2)).reshape(uv.shape)
        col[at] = sample(base, src, .6)
        hidden[at] = sample(scalp, src, .6)[..., 0] if piece == 'head' else 0
        known[at] = True
    if p.get('woman') and not p.get('grey'):                             # a full parting under the scarf
        k = ss(hidden, .12, .55)[..., None] * .93
        col = col * (1 - k) + np.array([.020, .0138, .0102]) * (1 + .5 * noise(8, (.7, 1.0)))[..., None].clip(.4, 1.8) * k
    if p.get('grey'):
        k = (hidden * p['grey'])[..., None]
        col = col * (1 - k) + np.array([.36, .34, .31]) * (1 + .3 * noise(8, (.7, 1.0)))[..., None].clip(.4, 1.6) * k
    known &= nd.binary_dilation(m['skin_pos'][::-1, :, 3] > .5, iterations=5)     # nothing of the source picture outside the faces
    pos = canon[::-1, :, :3]
    col = whiskers(women(col, pos) if p.get('woman') else col, pos, p, p['seed'])
    brow_uv = m['brow'][::-1]
    b = sample(load(p['brow'].replace('.mhclo', '.png')), brow_uv)[..., 3] * (brow_uv[..., 0] >= 0)
    b = np.clip(nd.gaussian_filter(b, .5) * (1.25 if p.get('woman') else 1.9), 0, 1)[..., None] * .93
    g = p.get('grey', 0) * .7
    col = col * (1 - b) + (np.array([.013, .009, .007]) * (1 - g) + np.array([.34, .32, .29]) * g) * b
    shade = nd.gaussian_filter(m['skin_shade'][::-1, :, 0], 1.0)
    seen = m['skin_shade'][::-1, :, 3] > .5
    col *= np.where(seen, .50 + .50 * shade ** .8, 1)[..., None] ** np.array([.75, 1.0, 1.08])           # shade on skin stays warm
    eyes(col, known)
    if p.get('hair'):
        hair(col, alpha, known, p)
    gray = nd.gaussian_filter(srgb(col).mean(2), .6)
    relief = bump(gray - nd.gaussian_filter(gray, 5), 5.0) * .5 + .5
    rough = .62 + .10 * noise(5, (2, 1.0)).clip(-1, 1)
    z, y = pos[..., 2], pos[..., 1]
    rough -= .12 * ss(y, -.075, -.10) * ss(z, 1.56, 1.60)                                                # nose, brow and lips catch more light
    if p['id'] in CROWD:
        rough = np.maximum(rough, .94 * ss(hidden, .1, .4))                                              # hair does not shine like skin
    rough[grid(atlas.box('eyes'))[0]] = .10
    rough[grid(atlas.HAIR)[0]] = .94
    return srgb(fill(col, known)), alpha, relief, rough


def half(a):
    """A quarter picture: every point is the mean of four."""
    return a.reshape(N // 2, 2, N // 2, 2, -1).mean((1, 3)).squeeze()


def eyes(col, known):
    at, uv = grid(atlas.box('eyes'))
    e = lin(sample(load('eyes/materials/brown_eye.png'), atlas.unplace('eyes', uv.reshape(-1, 2)).reshape(uv.shape), 1.5)[..., :3])
    iris = ss(e[..., 0] / (e[..., 2] + .01), 3.0, 6.0)[..., None]
    white = e * np.array([.86, .82, .76])
    brown = e.mean(2, keepdims=True) * np.array([1.75, .92, .48]) * 1.5
    col[at] = white * (1 - iris) + brown * iris
    known[at] = True


def hair(col, alpha, known, p):
    """Real strands; only their colour is changed to a warm black."""
    lo_u, lo_v, hi_u, hi_v = np.load(OUT / f'{p["id"]}_hair.npy')
    at, uv = grid(atlas.HAIR)
    a, b, c, d = atlas.HAIR
    src = np.stack([lo_u + (uv[..., 0] - a) / (c - a) * (hi_u - lo_u), lo_v + (uv[..., 1] - b) / (d - b) * (hi_v - lo_v)], -1)
    im = load(p['hair'].replace('.mhclo', '_diffuse.png'))
    h = sample(im, src, .8)
    g = lin(h[..., :3]).mean(2)
    g = g / max(np.percentile(g[h[..., 3] > .5], 60), 1e-4)
    col[at] = (np.clip(g, .15, 3.2) ** 1.55)[..., None] * np.array([.0200, .0138, .0102])
    alpha[at], known[at] = h[..., 3], h[..., 3] > .3
    at, uv = grid(atlas.box('lash'))
    l = sample(load('eyelashes/eyelashes01/eyelashes01.mhclo'.replace('.mhclo', '.png')), atlas.unplace('lash', uv.reshape(-1, 2)).reshape(uv.shape), .5)
    col[at], alpha[at], known[at] = np.array([.012, .009, .008]), l[..., 3], l[..., 3] > .3


# ---------------------------------------------------------------- clothes

def stitch(d, along, width=.0011, step=.0062):
    """A row of stitches at distance d = 0."""
    return np.exp(-(d / width) ** 2) * (np.mod(along, step) < step * .62)


def suit(sp, m):
    p, part = sp['paint'], m['suit_part'][::-1].round().astype(int)
    pos, shade = m['suit_pos'][::-1, :, :3], m['suit_shade'][::-1, :, 0]
    n = m['suit_normal'][::-1, :, :3] * 2 - 1
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
    known = part > 0
    shirt, legs, neck, vest, shoes = ((part == k) for k in (1, 2, 3, 4, 5))
    col, h = np.ones((N, N, 3)) * .80, np.zeros((N, N))
    weave = noise(3, (.7, .6), (6, .4))
    col *= (1 + .035 * weave)[..., None]
    # kameez: placket with stitches, buttons, stitched hem
    front = y < 0
    flap = (shirt | neck) & front & (np.abs(x) < .017) & (z > 1.17)
    edge = np.abs(np.abs(x) - .016)
    h += 1.0 * flap * ss(np.abs(x), .0175, .0155)
    line = (shirt & front & (z > 1.17)) * stitch(edge - .003, z) + shirt * stitch(z - sp.get('hem', .50) - .018, x + y) + legs * stitch(z - .135, x + y) + neck * 0
    seam = shirt * np.exp(-((z - sp.get('hem', .50) - .005) / .0016) ** 2)
    for k in (1.40, 1.335, 1.27) if sp.get('buttons', True) else ():
        r = np.hypot(x, z - k)
        b = shirt & front & (r < .0058)
        col[b] = np.array([.62, .55, .42]) * (.75 + .25 * (r[b] < .0042))[:, None]
        h += b * 1.2
    # waistcoat: smooth wool, front edge, four brass buttons, welt pockets
    wool = np.full(3, .70)                                            # dyed by the model, crowd.VEST
    fine = np.sin((x + z) * 2 * np.pi / .0042) * .5 + noise(9, (.8, .7), (14, .5))
    col[vest] = (wool * (1 + .10 * fine)[..., None])[vest]
    close = vest & front & (z < 1.236)
    h += close * ss(x, .0, .0016) * ss(x, .022, .016) * .8
    line = line + .7 * (close * stitch(x - .019, z) + vest * stitch(z - .898, x + y))
    seam = seam + close * np.exp(-(x / .0012) ** 2)
    for k in (1.20, 1.13, 1.06, .99):
        r = np.hypot(x - .010, z - k)
        b = vest & front & (r < .0075)
        col[b] = np.array([.40, .27, .10]) * (.6 + .6 * ss(.0075 - r[b], 0, .003))[:, None]
        h += b * 1.4 * ss(r, .0078, .005)
        seam = seam + close * np.exp(-((r - .0085) / .0010) ** 2) * .7
    for s in (1, -1):
        q = vest & front & (np.abs(s * x - .092) < .044)
        w = z - 1.035 - .10 * (s * x - .092)
        h += q * ss(np.abs(w), .009, .0075) * .7
        seam = seam + q * np.exp(-((w + .0088) / .0011) ** 2) * .9
    # sandals
    leather = hexcol(p['leather'])
    under = shoes & (z < .0175)
    col[shoes] = (leather * (1 + .16 * noise(4, (3, .6), (1, .5)))[..., None])[shoes]
    col[under] = hexcol(p['sole'])
    dust = ss(z, .10, .0) * (.35 + .12 * noise(6, (9, 1.0))) + (legs * ss(z, .26, .09) * .16)
    dust = np.clip(dust * (shoes | legs), 0, .6)[..., None]
    col = col * (1 - dust) + np.array([.34, .25, .16]) * dust * np.where(legs, 1.6, 1.0)[..., None]
    # folds: contact shade, and a little of the light a fold catches, for screens without relief
    ao = nd.gaussian_filter(shade, .8)
    bright = 1 + .30 * nd.gaussian_filter(np.where(known, n[..., 1], 0), 1.2) * np.where(vest, .5, 1)
    col *= ((.30 + .74 * ao ** .9) * bright * (1 - .34 * np.clip(line, 0, 1)) * (1 - .50 * np.clip(seam, 0, 1)))[..., None]
    h -= np.clip(line, 0, 1) * .5 + np.clip(seam, 0, 1) * .8
    d = bump(nd.gaussian_filter(h, .6) + .035 * noise(2, (.6, 1.0)), 1.2)
    out = np.dstack([n[..., 0] + d[..., 0], n[..., 1] + d[..., 1], np.maximum(n[..., 2], .15)])
    out /= np.linalg.norm(out, axis=2, keepdims=True)
    save(sp['suit'], 'albedo', srgb(fill(np.clip(col, 0, 1), known)))
    save(sp['suit'], 'normal', fill(out, known) * .5 + .5)
    rough = np.where(vest, .86, .92) - .35 * shoes
    save_orm(sp['suit'], fill(rough, known))


def settings(pid):
    """One set of names for the main character and everybody else."""
    if pid in PEOPLE:
        q = PEOPLE[pid]
        return dict(q['paint'], id=pid, seed=q['seed'], hair=q['parts']['hair'], brow=q['parts']['brow'])
    q, woman = CROWD[pid], pid in FAMILIES['woman']['members']
    age, kind = 'old' if q.get('old') else 'middleage' if q.get('middle') and not woman else 'young', 'female' if woman else 'male'
    fair = 'young_caucasian_male2/young_lightskinned_male_diffuse2.png' if age == 'young' and not woman else f'{age}_caucasian_{kind}/{age}_lightskinned_{kind}_diffuse.png'
    return dict({k: v for k, v in q.items() if k not in ('hair', 'brow')}, id=pid, seed=60 + sum(map(ord, pid)), woman=woman, light=f'skins/{fair}', dark=f'skins/{age}_african_{kind}/{age}_darkskinned_{kind}_diffuse.png',
                brow=BROW.format(q['brow']), hair=f'hair/{q["hair"]}/{q["hair"]}.mhclo' if q.get('hair') else None)


def paint_person(pid):
    m, canon = np.load(OUT / f'{pid}_skin.npz'), np.load(OUT / 'player_skin.npz')['skin_pos']
    rgb, alpha, relief, rough = skin_layers(settings(pid), m, canon)
    if pid in PEOPLE:
        name = PEOPLE[pid]['skin']
        save(name, 'albedo', rgb, alpha)
        save(name, 'normal', relief)
        save_orm(name, rough)
    else:
        np.savez_compressed(OUT / f'{pid}_quarter.npz', rgb=half(rgb), alpha=half(alpha), relief=half(relief), rough=half(rough))
    print('PAINT OK', pid)


def sheet(letter):
    """Four people share one picture."""
    H, out = N // 2, dict(rgb=np.full((N, N, 3), .3), alpha=np.ones((N, N)), relief=np.full((N, N, 3), .5), rough=np.full((N, N), .7))
    for pid, q in CROWD.items():
        if q['slot'][0] != letter:
            continue
        x, y = q['slot'][1] % 2, 1 - q['slot'][1] // 2                     # quarters are counted from below, rows from above
        for k, a in np.load(OUT / f'{pid}_quarter.npz').items():
            out[k][y * H:y * H + H, x * H:x * H + H] = a
    save(f'SkinCrowd{letter}', 'albedo', out['rgb'], out['alpha'])
    save(f'SkinCrowd{letter}', 'normal', out['relief'])
    save_orm(f'SkinCrowd{letter}', out['rough'])
    print('SHEET OK', letter)


def main(what):
    """player, man, woman, shirt: the clothes of a family and its faces. sheets: joins the faces of the crowd."""
    if what == 'sheets':
        for letter in 'ABCD':
            sheet(letter)
        return
    f = FAMILIES[what]
    sp = PEOPLE['player'] if what == 'player' else dict(f, paint=PEOPLE['player']['paint'])
    suit(sp, np.load(OUT / f'{what}_suit.npz'))
    for pid in f['members']:
        paint_person(pid)


if __name__ == '__main__':
    main(sys.argv[1])
