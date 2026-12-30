"""Where every piece of skin, eye and hair lies in the picture `SkinPlayer`. Runs in Blender and in plain Python."""
import numpy as np

SIZE = 1024
#: piece: (source box u0 v0 u1 v1 in its own picture, place u0 v0 u1 v1 in the atlas); v runs upwards
PLACE = {
    'neck': ((.205, .792, .556, .980), (.565, .895, .765, .998)),
    'hand_r': ((.358, .008, .557, .200), (.565, .665, .780, .885)),
    'hand_l': ((.567, .008, .766, .200), (.785, .665, 1.0, .885)),
    'wrist_r': ((.006, .792, .036, .862), (.775, .895, .800, .998)),
    'wrist_l': ((.726, .792, .756, .862), (.805, .895, .830, .998)),
    'foot_r': ((.020, .006, .194, .172), (.565, .500, .725, .655)),
    'foot_l': ((.195, .006, .369, .172), (.735, .500, .895, .655)),
    'ankle_r': ((.122, .134, .220, .192), (.900, .500, .998, .570)),
    'ankle_l': ((.541, .134, .639, .192), (.900, .580, .998, .650)),
    'eyes': ((0, 0, 1, 1), (.565, .355, .705, .495)),
    'lash': ((0, 0, 1, 1), (.720, .355, .860, .495)),
}
#: The face gets most of the picture; the scalp below the hair is squeezed.
HEAD_U = ((.636, .760, .998), (.004, .120, .555))
HEAD_V = ((.143, .340, .630, .824), (.360, .470, .890, .997))
HEAD_BOX = (HEAD_U[0][0], HEAD_V[0][0], HEAD_U[0][-1], HEAD_V[0][-1])
HAIR = (.004, .004, .996, .345)


def place(piece, uv):
    """Source coordinates (n, 2) -> atlas coordinates."""
    uv = np.asarray(uv, float)
    if piece == 'head':
        return np.stack([np.interp(uv[:, 0], *HEAD_U), np.interp(uv[:, 1], *HEAD_V)], 1)
    (a, b, c, d), (A, B, C, D) = PLACE[piece]
    return np.stack([A + (uv[:, 0] - a) / (c - a) * (C - A), B + (uv[:, 1] - b) / (d - b) * (D - B)], 1)


def unplace(piece, uv):
    uv = np.asarray(uv, float)
    if piece == 'head':
        return np.stack([np.interp(uv[:, 0], HEAD_U[1], HEAD_U[0]), np.interp(uv[:, 1], HEAD_V[1], HEAD_V[0])], 1)
    (a, b, c, d), (A, B, C, D) = PLACE[piece]
    return np.stack([a + (uv[:, 0] - A) / (C - A) * (c - a), b + (uv[:, 1] - B) / (D - B) * (d - b)], 1)


def box(piece):
    return (HEAD_U[1][0], HEAD_V[1][0], HEAD_U[1][-1], HEAD_V[1][-1]) if piece == 'head' else PLACE[piece][1]


def piece_of(uv):
    """Which piece of the free model's skin picture a face belongs to, from the middle of its coordinates. None: never seen (mouth, eye sockets)."""
    u, v = uv
    for name in ('hand_l', 'hand_r', 'ankle_l', 'ankle_r', 'foot_l', 'foot_r', 'wrist_l', 'wrist_r', 'neck'):
        a, b, c, d = PLACE[name][0]
        if a <= u <= c and b <= v <= d:
            return name
    a, b, c, d = HEAD_BOX
    return 'head' if a <= u <= c and b <= v <= d else None
