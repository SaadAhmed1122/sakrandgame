"""Where beard and moustache grow. Points are those of the main character: every free body has the same points in the same order, so one map serves all."""
import numpy as np


def ss(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def areas(P):
    """P (..., 3) -> how much each point belongs to the beard, the upper lip and (not hairy) the mouth. The lips meet at 1.566."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
    top = np.interp(x, [0, .020, .030, .042, .058, .070, .080], [1.5525, 1.5535, 1.574, 1.583, 1.597, 1.625, 1.660])     # upper edge from the chin round the mouth to the ear
    full = ss(z, top + .005, top - .005) * ss(z, 1.495, 1.515) * ss(y, .030, .012)
    lip = ss(z, 1.589, 1.585) * ss(z, 1.5705, 1.5745) * ss(x, .036, .026) * ss(y, -.030, -.040)
    mouth = ss(z, 1.576, 1.573) * ss(z, 1.553, 1.556) * ss(x, .029, .025) * ss(y, -.030, -.040)
    return full, lip, mouth


def beard(P):
    full, _, mouth = areas(P)
    return np.clip(full - mouth, 0, 1)


def moustache(P):
    return areas(P)[1]


def colour(P):
    """Beard and moustache for the painter: wide thin edges, and a moustache that is parted under the nose and tapers to its ends."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
    top = np.interp(x, [0, .020, .030, .042, .058, .070, .080], [1.5525, 1.5535, 1.574, 1.583, 1.597, 1.625, 1.660])
    full = ss(z, top + .010, top - .009) * ss(z, 1.490, 1.522) * ss(y, .034, .006)
    high = np.interp(x, [0, .005, .012, .024, .036], [1.5815, 1.5860, 1.5865, 1.5800, 1.5700])
    low = np.interp(x, [0, .012, .024, .036], [1.5735, 1.5725, 1.5690, 1.5640])
    lip = ss(z, high + .0025, high - .0035) * ss(z, low - .0015, low + .002) * ss(x, .037, .025) * ss(y, -.028, -.040)
    return np.clip(full - areas(P)[2], 0, 1), lip


def grow(V, N, C, sp):
    """Real volume. V: points, N: their normals, C: the same points on the main character."""
    V = V.copy()
    if sp.get('beard'):
        long = sp['beard'] == 'long'
        k = beard(C)
        V += N * (k * (.013 if long else .0065))[:, None]
        if long:
            hang = k * ss(C[:, 2], 1.570, 1.520) * ss(C[:, 1], .01, -.05)
            V += hang[:, None] * np.array([0, -.012, -.062])
            V[:, 0] *= 1 - .25 * hang
    if sp.get('moustache'):
        V += N * (moustache(C) * .0042 * min(sp['moustache'], 1.4))[:, None]
    return V
