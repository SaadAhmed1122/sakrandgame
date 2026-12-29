"""Real skies for the game: turns two CC0 panoramas from Poly Haven into one picture, game/assets/textures/T_Sky.png.

Run: Blender -b --python scripts/tools/make_sky.py      Downloads to build/skies (not in git).

The hour and the weather change the colours, so the picture keeps shapes and light, not colours. The first row is the horizon, the last the zenith.
Red: how much cloud (fair sky). Green: how bright that cloud is. Blue: brightness of the closed sky, for rain.
"""
import urllib.request
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
CACHE, OUT = ROOT / 'build/skies', ROOT / 'game/assets/textures/T_Sky.png'
FAIR, CLOSED = 'kloofendal_48d_partly_cloudy_puresky', 'kloofendal_overcast_puresky'
LUMA = np.array([.2126, .7152, .0722], 'f')


def upper(name):
    """Upper half of a panorama, linear light, horizon first."""
    path = CACHE / f'{name}.hdr'
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/{name}_2k.hdr', headers={'User-Agent': 'texture-fetcher/1.0'})
        path.write_bytes(urllib.request.urlopen(request, timeout=60).read())
    image = bpy.data.images.load(str(path))
    w, h = image.size
    px = np.empty(w * h * 4, 'f')
    image.pixels.foreach_get(px)
    return px.reshape(h, w, 4)[h // 2:, :, :3]


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fair(sky):
    """Clouds are grey, the sky between them is blue. The sun itself is drawn by the game, so its glare is cut."""
    light = sky @ LUMA
    grey = sky[..., 0] / np.maximum(sky[..., 2], 1e-4)
    cover = ramp(grey, .42, .8)
    shown = np.minimum(light, np.percentile(light, 97))
    lo, hi = np.percentile(shown[cover > .5], (3, 97))
    return cover, np.clip((shown - lo) / (hi - lo), 0, 1) ** .7


def smooth(a, n=5):
    """Rain cloud has no hard edges; this also takes the grain of the photograph away."""
    for _ in range(3):
        a = sum(np.roll(a, k, 1) for k in range(-n, n + 1)) / (2 * n + 1)
        p = np.pad(a, ((n, n), (0, 0)), 'edge')
        a = sum(p[k:k + a.shape[0]] for k in range(2 * n + 1)) / (2 * n + 1)
    return a


def closed(sky):
    light = np.minimum(sky @ LUMA, np.percentile(sky @ LUMA, 97))
    lo, hi = np.percentile(light, (1, 99))
    return smooth(np.clip((light - lo) / (hi - lo), 0, 1) ** .8)


def main():
    cover, light = fair(upper(FAIR))
    px = np.ones((*cover.shape, 4), 'f')
    px[..., 0], px[..., 1], px[..., 2] = cover, light, closed(upper(CLOSED))
    image = bpy.data.images.new('sky', cover.shape[1], cover.shape[0])
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(px[::-1].ravel())     # Blender counts rows from the bottom, the file starts at the top
    image.filepath_raw, image.file_format = str(OUT), 'PNG'
    image.save()
    print('SKY OK', image.size[:], cover.mean(), light.mean())


main()
