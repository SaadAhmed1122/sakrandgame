"""A real human body from MakeHuman's free model (CC0), moved into the resting pose of our own skeleton.

Needs the MPFB add-on in Blender and the unpacked CC0 pack `makehuman_system_assets`; see docs/ASSET_PIPELINE.md.
Every face is mixed from general shape settings. No real person is copied.
"""
import importlib
import sys
from pathlib import Path
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'characters'))
from meshkit import A, ss, unit                                                           # noqa: E402
from rig import ANK, ELB, FORE_DIR, HAND_L, HIP, KNE, ORDER, REF_H, SHO, TOE, WRI, mirror  # noqa: E402

ADDON = 'bl_ext.user_default.mpfb'
FINGERS = ('index', 'middle', 'ring', 'pinky')
#: bones of the add-on's skeleton -> ours
BONE = {'pelvis': 'Hips', 'spine_01': 'Spine', 'spine_02': 'Spine', 'spine_03': 'Chest', 'neck_01': 'Neck', 'head': 'Head', 'clavicle': 'Shoulder', 'upperarm': 'UpperArm',
        'lowerarm': 'LowerArm', 'hand': 'Hand', 'thigh': 'UpperLeg', 'calf': 'LowerLeg', 'foot': 'Foot', 'ball': 'Foot', 'thumb': 'Hand', **{f: 'Hand' for f in FINGERS}}


def our_bone(name):
    if name in BONE:
        return BONE[name]
    part, side = name.split('_')[0], name[-1].upper()
    return f'{BONE[part]}_{side}' if part in BONE else 'Hips'


def service(name, cls):
    return getattr(importlib.import_module(f'{ADDON}.services.{name}'), cls)


def between(a, b):
    """Smallest turn that takes direction a to direction b."""
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), float(a @ b)
    K = A([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def turn(axis, angle):
    x, y, z = unit(axis)
    K = A([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(angle) * K + (1 - np.cos(angle)) * K @ K


def limb(h, t, H, T):
    """Move the bone h-t onto H-T: turn, and stretch only along the bone."""
    d, R = unit(t - h), between(t - h, T - H)
    k = np.linalg.norm(T - H) / np.linalg.norm(t - h)
    M = R @ (np.eye(3) + (k - 1) * np.outer(d, d))
    return M, H - M @ h


class Human:
    """V: points in our resting pose. W: one column of weights per bone in rig.ORDER. group: helper groups of the free model."""

    def __init__(self, macro, targets, parts, pose):
        bpy.ops.preferences.addon_enable(module=ADDON)
        hs, ts = service('humanservice', 'HumanService'), service('targetservice', 'TargetService')
        self.ob = hs.create_human(mask_helpers=False, macro_detail_dict=macro, scale=.1)
        ts.bulk_load_targets(self.ob, [{'target': k, 'value': v} for k, v in targets.items()])
        self.parts = {k: self.add(hs, f) for k, f in parts.items()}
        rig = hs.add_builtin_rig(self.ob, 'game_engine')
        self.names = [g.name for g in self.ob.vertex_groups]
        P = self.points(self.ob)
        body = self.mask('body', P)
        self.scale = REF_H / (P[body][:, 2].max() - P[body][:, 2].min())
        self.low = P[body][:, 2].min()
        joints = {b.name: (self.fit(A(rig.matrix_world @ b.head_local, float)), self.fit(A(rig.matrix_world @ b.tail_local, float))) for b in rig.data.bones}
        self.joints, self.move = joints, self.transforms(joints, pose)
        w = self.raw_weights(P)
        self.rest = self.fit(P)
        self.V, self.W, self.body = self.posed(self.rest, w), self.ours(w), body
        self.raw = w

    def fit(self, P):
        return (P - A([0, 0, self.low])) * self.scale

    @staticmethod
    def points(ob):
        me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        P = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get('co', P)
        M = np.array(ob.matrix_world)
        return P.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]

    def add(self, hs, file):
        return hs.add_mhclo_asset(str(file), self.ob, asset_type='Hair', subdiv_levels=0, material_type='MAKESKIN')

    def mask(self, group, P=None):
        i = self.ob.vertex_groups[group].index
        return A([any(g.group == i and g.weight > .5 for g in v.groups) for v in self.ob.data.vertices])

    def raw_weights(self, P):
        self.src = [n for n in self.names if our_known(n)]
        at = {self.ob.vertex_groups[n].index: k for k, n in enumerate(self.src)}
        w = np.zeros((len(P), len(self.src)))
        for v in self.ob.data.vertices:
            for g in v.groups:
                if g.group in at:
                    w[v.index, at[g.group]] = g.weight
        bare = w.sum(1) < 1e-4                                       # helper points without weights follow the head
        w[bare, self.src.index('head')] = 1
        return w / w.sum(1, keepdims=True)

    def posed(self, P, w):
        out = np.zeros_like(P)
        for k, n in enumerate(self.src):
            M, t = self.move[n]
            out += w[:, k:k + 1] * (P @ M.T + t)
        return out

    def ours(self, w):
        out = np.zeros((len(w), len(ORDER)))
        for k, n in enumerate(self.src):
            out[:, ORDER.index(our_bone(n))] += w[:, k]
        return out

    def part(self, key):
        """Points of an added piece (hair, eyes, brows). It moves with the head."""
        P = self.fit(self.points(self.parts[key]))
        M, t = self.move['head']
        return P @ M.T + t

    def transforms(self, J, pose):
        I, mid = np.eye(3), lambda p: A([0, p[1], p[2]])
        hip, sho = mid(HIP) - mid(J['thigh_l'][0]), mid(SHO) - mid(J['upperarm_l'][0])
        head = A([0, .012 + pose.get('head_y', .036), REF_H]) - A([0, J['head'][0][1], REF_H])
        out = {'pelvis': (I, hip), 'spine_01': (I, hip * .7 + sho * .3), 'spine_02': (I, hip * .35 + sho * .65), 'spine_03': (I, sho), 'neck_01': (I, (sho + head) / 2), 'head': (I, head)}
        for s in 'lr':
            m = (lambda p: p) if s == 'l' else mirror
            j = {k: J[f'{k}_{s}'] for k in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot')}
            root = j['clavicle'][0] + sho
            out[f'clavicle_{s}'] = limb(j['clavicle'][0], j['clavicle'][1], root, m(SHO))
            out[f'upperarm_{s}'] = limb(*j['upperarm'], m(SHO), m(ELB))
            out[f'lowerarm_{s}'] = limb(*j['lowerarm'], m(ELB), m(WRI))
            out[f'thigh_{s}'] = limb(*j['thigh'], m(HIP), m(KNE))
            out[f'calf_{s}'] = limb(*j['calf'], m(KNE), m(ANK))
            d = m(TOE) - m(ANK)
            f = between(A([*(j['foot'][1] - j['foot'][0])[:2], 0]), A([d[0], d[1], 0]))
            out[f'foot_{s}'] = out[f'ball_{s}'] = (f, m(ANK) - f @ j['foot'][0])
            self.hand(out, J, s, m, pose)
        return out

    def hand(self, out, J, s, m, pose):
        """Wrist turned so that the palm faces the thigh, fingers loosely curled."""
        w, side = J[f'hand_{s}'][0], 1 if s == 'l' else -1
        k, i, p = J[f'middle_01_{s}'][0], J[f'index_01_{s}'][0], J[f'pinky_01_{s}'][0]
        along, fwd = unit(m(FORE_DIR)), m(unit(A([pose.get('thumb_in', -.25), -1, 0], float)))
        a0 = unit(k - w)
        b0 = unit((i - p) - ((i - p) @ a0) * a0)
        b1 = unit(fwd - (fwd @ along) * along)
        R = np.stack([along, b1, np.cross(along, b1)], 1) @ np.stack([a0, b0, np.cross(a0, b0)], 1).T
        base = (R, m(WRI) - R @ w)
        out[f'hand_{s}'] = base
        curl = pose['curl']
        for f in (*FINGERS, 'thumb'):
            M, t = base
            axis = b0 if f != 'thumb' else unit(np.cross(J[f'thumb_01_{s}'][1] - J[f'thumb_01_{s}'][0], b0 + a0 * .6))
            for n in (1, 2, 3):
                h, ang = J[f'{f}_0{n}_{s}'][0], np.radians(curl[f][n - 1]) * side * (-1 if f != 'thumb' else 1)
                T = turn(axis, ang)
                t = M @ (h - T @ h) + t
                M = M @ T
                out[f'{f}_0{n}_{s}'] = (M, t)


def our_known(n):
    return n in BONE or (n[-2:] in ('_l', '_r') and n.split('_')[0] in BONE)


def top_weights(W, n=4):
    """The strongest n bones of every point as {name: weight}."""
    out = []
    for row in W:
        best = [i for i in np.argsort(-row)[:n] if row[i] > .02]
        tot = row[best].sum()
        out.append({ORDER[i]: float(row[i] / tot) for i in best})
    return out


__all__ = ['Human', 'top_weights', 'HAND_L', 'ss']
