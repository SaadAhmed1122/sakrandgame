"""Pastes the rendered far trees into the leaf atlas: paste_far.py ATLAS cell=file.png ... (called by build.py)."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

COLUMN = {'far_neem': 0, 'far_acacia': 1, 'far_palm': 2, 'far_banana': 3}
atlas = np.array(Image.open(sys.argv[1]).convert('RGBA'))
for arg in sys.argv[2:]:
    cell, file = arg.split('=', 1)
    im = np.array(Image.open(file).convert('RGBA'), float)
    a = im[..., 3:] / 255
    im = np.dstack([im[..., :3] * a, a]).reshape(256, 2, 256, 2, 4).mean((1, 3))       # half size with weighted colour
    a = im[..., 3]
    rgb = im[..., :3] / np.maximum(a, 1e-3)[..., None]
    assert .08 < (a > .4).mean() < .8, f'{cell}: coverage {(a > .4).mean():.2f}'
    near = distance_transform_edt(a < .35, return_distances=False, return_indices=True)
    rgb = rgb[near[0], near[1]]                                                         # bleed colour outwards against dark mip edges
    a = np.clip(a * 1.35, 0, 1)
    a[:2], a[-1:], a[:, :2], a[:, -2:] = 0, a[-1:], 0, 0
    x = COLUMN[cell] * 256
    atlas[768:, x:x + 256] = np.dstack([rgb, a * 255]).clip(0, 255).astype('uint8')
Image.fromarray(atlas).save(sys.argv[1], optimize=True)
print('atlas', sys.argv[1].rsplit('/', 1)[-1], 'far cells', len(sys.argv) - 2)
