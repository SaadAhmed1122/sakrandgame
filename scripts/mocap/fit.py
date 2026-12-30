"""Turns joints of a recorded person into the pose numbers of scripts/blender/characters/anim.py."""
import numpy as np

LEG = .8305                                  # hip to ankle of our skeleton, metres
HEEL, BALL = np.array([0, .062, -.085]), np.array([.010, -.192, -.085])
KEYS = {'hips': 3, 'hrot': 3, 'spine': 3, 'chest': 3, 'head': 3, 'sho_l': 2, 'sho_r': 2, 'arm_l': 6, 'arm_r': 6, 'foot_l': 5, 'foot_r': 5, 'knee_l': 1, 'knee_r': 1}
AT, _n = {}, 0
for _k, _w in KEYS.items():
    AT[_k] = slice(_n, _n + _w)
    _n += _w
WIDTH = _n
STYLE = dict(hips='Hips', spine='Chest2', chest='Chest4', neck='Neck', head='Head', arm='{}Shoulder', elbow='{}Elbow', wrist='{}Wrist', hip='{}Hip', knee='{}Knee', ankle='{}Ankle', toe='{}Toe')
ACCAD = dict(hips='Hips', spine='Spine', chest='Spine1', neck='Neck', head='Head', arm='{}Arm', elbow='{}ForeArm', wrist='{}Hand', hip='{}UpLeg', knee='{}Leg', ankle='{}Foot', toe='{}ToeBase')


def rz(a):
    c, s, o = np.cos(a), np.sin(a), np.zeros_like(a)
    return np.stack([np.stack([c, -s, o], -1), np.stack([s, c, o], -1), np.stack([o, o, o + 1], -1)], -2)


def rx(a):
    c, s, o = np.cos(a), np.sin(a), np.zeros_like(a)
    return np.stack([np.stack([o + 1, o, o], -1), np.stack([o, c, -s], -1), np.stack([o, s, c], -1)], -2)


def lean(R):
    """(lean forward, roll left, turn left) in degrees: the inverse of anim.euler."""
    return np.degrees(np.stack([np.arcsin(np.clip(R[..., 2, 1], -1, 1)), np.arctan2(-R[..., 2, 0], R[..., 2, 2]), np.arctan2(-R[..., 0, 1], R[..., 1, 1])], -1))


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def dot(a, b):
    return (a * b).sum(-1, keepdims=True)


def facing(X, j):
    """Direction of the hips, as the angle to turn left from -Y."""
    s = X[j['hip'].format('Left')] - X[j['hip'].format('Right')]
    return np.unwrap(np.arctan2(s[:, 1], s[:, 0]))


class Person:
    """One recorded person. `still`: a recording in which they stand upright; it tells how their joints lie at rest."""

    def __init__(self, still, joints, frames):
        self.j = joints
        a, b = frames
        X = {k: v[a:b] for k, v in still.X.items()}
        turn = rz(-facing(X, joints))
        self.rest = {k: np.linalg.svd((turn @ still.R[joints[k]][a:b]).mean(0)) for k in ('hips', 'spine', 'chest', 'head')}
        self.rest = {k: u @ v for k, (u, _, v) in self.rest.items()}
        P = lambda k, s: X[joints[k].format(s)]                                             # noqa: E731
        self.k = LEG / np.mean([np.linalg.norm(P('hip', s) - P('knee', s), axis=1).mean() + np.linalg.norm(P('knee', s) - P('ankle', s), axis=1).mean() for s in ('Left', 'Right')])
        self.pitch, self.ankle, self.collar = {}, {}, {}
        for s in ('Left', 'Right'):
            d = P('toe', s) - P('ankle', s)
            self.pitch[s] = np.arctan2(-d[:, 2], np.linalg.norm(d[:, :2], axis=1)).mean()
            self.ankle[s] = P('ankle', s)[:, 2].mean()
            C = turn @ still.R[joints['chest']][a:b] @ self.rest['chest'].T
            c = unit(np.einsum('nij,nj->ni', np.swapaxes(C, 1, 2) @ turn, P('arm', s) - X[joints['neck']]))
            self.collar[s] = c.mean(0)

    def fit(self, rec, a, b, heading):
        """Pose numbers for the frames a to b. heading: the direction that becomes 'forward', one angle or one per frame."""
        n = b - a
        turn = rz(np.broadcast_to(-np.asarray(heading, float), (n,)).copy())
        X = {k: np.einsum('nij,nj->ni', turn, v[a:b]) for k, v in rec.X.items()}
        G = {k: turn @ rec.R[self.j[k]][a:b] @ self.rest[k].T for k in self.rest}
        out = np.zeros((n, WIDTH))
        up = lambda R: np.swapaxes(R, 1, 2)                                                  # noqa: E731
        out[:, AT['hrot']] = lean(G['hips'])
        out[:, AT['spine']] = lean(up(G['hips']) @ G['spine'])
        out[:, AT['chest']] = lean(up(G['spine']) @ G['chest'])
        out[:, AT['head']] = lean(G['head'])
        mid = (X[self.j['hip'].format('Left')] + X[self.j['hip'].format('Right')]) / 2
        for s, q, sg in (('Left', 'l', 1), ('Right', 'r', -1)):
            P = lambda k, s=s: X[self.j[k].format(s)]                                        # noqa: E731
            self.arm(out, X, P, G['chest'], s, q, sg)
            self.leg(out, P, mid, s, q, sg)
        low = (self.ankle['Left'] + self.ankle['Right']) / 2                                 # our ankles are .085 high, and our hip joints .015 below the point that a pose names
        out[:, AT['hips']] = (mid - [0, 0, low]) * self.k + [0, 0, .085 + .015]
        return out

    def arm(self, out, X, P, C, s, q, sg):
        into = lambda v: np.einsum('nji,nj->ni', C, v)                                       # noqa: E731
        c, r = into(unit(P('arm') - X[self.j['neck']])), self.collar[s]
        out[:, AT['sho_' + q]] = np.degrees(np.stack([np.arcsin(np.clip(c[:, 2], -1, 1)) - np.arcsin(r[2]), np.arctan2(-c[:, 1], sg * c[:, 0]) - np.arctan2(-r[1], sg * r[0])], -1))
        d1, d2 = into(unit(P('elbow') - P('arm'))), into(unit(P('wrist') - P('elbow')))
        abd, swing = np.arcsin(np.clip(sg * d1[:, 0], -1, 1)), np.arctan2(-d1[:, 1], -d1[:, 2])
        fwd = np.stack([np.zeros(len(d1)), -np.cos(-swing), -np.sin(-swing)], -1)            # the elbow bends this way when the twist is zero
        fwd = unit(fwd - dot(fwd, d1) * d1)
        bend = unit(d2 - dot(d2, d1) * d1)
        twist = sg * np.arctan2(dot(np.cross(fwd, bend), d1)[:, 0], dot(fwd, bend)[:, 0])
        flex = np.arccos(np.clip(dot(d1, d2)[:, 0], -1, 1))
        twist = twist * np.clip((np.degrees(flex) - 10) / 45, .1, 1)                         # a nearly straight arm has no clear direction of bending
        out[:, AT['arm_' + q]] = np.degrees(np.stack([swing, abd, flex, twist, 0 * flex, 0 * flex], -1)) + [0, 0, 0, 0, 0, 2]

    def leg(self, out, P, mid, s, q, sg):
        d = P('toe') - P('ankle')
        flat = -d[:, 1] > .8 * np.linalg.norm(d, axis=1)                                     # a foot that points down or back has no direction
        yaw = np.interp(np.arange(len(d)), np.flatnonzero(flat), np.arctan2(d[flat, 0], -d[flat, 1])) if flat.any() else np.arctan2(d[:, 0], -d[:, 1])
        pitch = np.arctan2(-d[:, 2], -d[:, 1]) - self.pitch[s]                               # beyond 90 degrees when the heel swings up behind
        at = (P('ankle') - mid) * self.k
        z = .085 + (P('ankle')[:, 2] - self.ankle[s]) * self.k
        out[:, AT['foot_' + q]] = np.stack([at[:, 0], at[:, 1], z, np.degrees(pitch), np.degrees(yaw)], -1)
        line = unit(P('ankle') - P('hip'))
        k = P('knee') - P('hip')
        k = k - dot(k, line) * line
        bent = np.clip((np.linalg.norm(k, axis=1) * self.k - .02) / .05, 0, 1)               # the direction of a straight knee means nothing
        out[:, AT['knee_' + q]] = (np.clip(np.degrees(sg * np.arctan2(k[:, 0], -k[:, 1])), -20, 30) * bent + 6 * (1 - bent))[:, None]


def mirrored(p):
    """The same pose, left and right exchanged."""
    q = p.copy()
    q[:, AT['hips'].start] *= -1
    for k in ('hrot', 'spine', 'chest', 'head'):
        q[:, AT[k]] *= [1, -1, -1]
    for a, b in (('l', 'r'), ('r', 'l')):
        for k in ('sho_', 'arm_', 'knee_'):
            q[:, AT[k + a]] = p[:, AT[k + b]]
        q[:, AT['foot_' + a]] = p[:, AT['foot_' + b]] * [-1, 1, 1, 1, -1]
    return q
