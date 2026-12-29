"""Animation: poses are plain numbers, legs (and optionally arms) are solved with two-bone IK, so planted feet move back at exactly the ground speed.

A pose is a dict. Angles are degrees. Rotations are (lean forward, roll to the left, turn left). Arms: swing (forward +), abd (out +), flex, twist (forearm inward +), roll (palm turn), wrist.
"""
import math
import numpy as np
from meshkit import A, catmull, rot, ss, unit
from rig import ANK, BONES, ELB, FORE_DIR, HIP, KNE, ORDER, SHO, WRI, mirror

FPS = 60
KEY_STEP = 2                          # linear keys every 2 frames at 60 fps = 30 keys per second
HIP0 = A(BONES['Hips'][0])
L1, L2 = np.linalg.norm(KNE - HIP), np.linalg.norm(ANK - KNE)
A1, A2 = np.linalg.norm(ELB - SHO), np.linalg.norm(WRI - ELB)
FWD = A([0., -1, 0])
BALL = A([.010, -.192, -.085])        # toe pivot and heel relative to the ankle, at the sole
HEELO = A([0, .062, -.085])
HEAD = {b: A(BONES[b][0], float) for b in ORDER}
PAR = {b: BONES[b][2] for b in ORDER}
REST = dict(hips=(0, 0, .93), hrot=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), look=1.0,
            sho_l=(0, 0), sho_r=(0, 0), arm_l=(3, 1, 13, 4, 0, 2), arm_r=(3, 1, 13, 4, 0, 2),
            foot_l=(.105, .0, .085, 0, 6), foot_r=(-.105, .0, .085, 0, -6), knee_l=8.0, knee_r=8.0)


def P(**k):
    d = dict(REST)
    d.update(k)
    return d


def euler(v):
    """(lean forward, roll left, turn left)"""
    return rot('z', v[2]) @ rot('x', v[0]) @ rot('y', v[1])


def frame(d, flex):
    d = unit(d)
    h = unit(np.cross(d, flex))
    return np.column_stack([d, h, np.cross(d, h)])


def two_bone(a, c, l1, l2, flex):
    """Middle joint of a limb from a to c, bending towards flex. Returns joint, reachable end, overreach."""
    v = c - a
    dist = np.linalg.norm(v)
    reach = min(dist, (l1 + l2) * .9985)
    u = v / dist
    k = unit(flex - (flex @ u) * u)
    x = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach)
    y = math.sqrt(max(l1 * l1 - x * x, 0))
    return a + u * x + k * y, a + u * reach, dist - reach


REST_F = {}
for _s, _m in (('L', lambda v: v), ('R', mirror)):
    REST_F['UpperArm_' + _s] = frame(_m(ELB) - _m(SHO), FWD)
    REST_F['LowerArm_' + _s] = frame(_m(WRI) - _m(ELB), FWD)
    REST_F['UpperLeg_' + _s] = frame(_m(KNE) - _m(HIP), FWD)
    REST_F['LowerLeg_' + _s] = frame(_m(ANK) - _m(KNE), FWD)


# ---- a weapon in both hands ----
# Weapon frame at rest: barrel along -Y, up +Z, origin in the middle of the pistol grip. The palms lie on a line parallel to the barrel.
PALM = {'L': A([.476, -.022, .866]), 'R': A([-.476, -.022, .866])}      # hand points of src/render/held.ts, resting body
PALM_R = A([-.022, 0, 0])
FORE_END = (-.022, -.30, 0)                                            # left palm on the fore-end
UNDER = (*FORE_END, -.72, -.66, .10, .66, -.72, 0)                     # palm place, direction of the fingers, direction of the thumb


def hand_frame(d, t):
    d = unit(d)
    t = unit(A(t, float) - (A(t, float) @ d) * d)
    return np.column_stack([d, t, np.cross(t, d)])


HAND0 = {'L': hand_frame(FORE_DIR, FWD), 'R': hand_frame(mirror(FORE_DIR), FWD)}
HOLD_R = hand_frame((.10, -.98, .10), (0, .10, .98)) @ HAND0['R'].T   # right hand around the grip, the same in every clip


# Weapon in the resting right hand: weapon matrix = matrix of Hand_R x (GUN_R | GUN_AT). Holds in every gun clip, also while reloading.
GUN_R = HOLD_R.T
GUN_AT = PALM['R'] - GUN_R @ PALM_R


def gun_frame(g):
    """(x, y, z, turn left, muzzle up, roll left) -> rotation of the weapon."""
    return rot('z', g[3]) @ rot('x', -g[4]) @ rot('y', g[5])


def palm_goal(p, s):
    """Global rotation of a hand that holds the weapon, and where its wrist must be."""
    g, R = A(p['gun'][:3], float), gun_frame(p['gun'])
    if s == 'R':
        at, D = PALM_R, R @ HOLD_R
    else:
        lh = A(p['lh'], float)
        at, D = lh[:3], R @ hand_frame(lh[3:6], lh[6:9]) @ HAND0['L'].T
    return D, g + R @ at - D @ (PALM[s] - HEAD['Hand_' + s])


def twist_about(R, ax):
    """Degrees that R turns about ax."""
    c = np.trace(R) + 1
    v = A([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) @ ax
    a = math.degrees(2 * math.atan2(v, c)) if c > 1e-9 else 180.0
    return (a + 180) % 360 - 180


def grounded(p):
    return p['foot_l'][2] > .04 and p['foot_r'][2] > .04


def solve(p):
    """Pose dict -> ({bone: global rotation delta}, hips position, diagnostics)."""
    D, X = {}, {}
    hp = A(p['hips'], float) + A([0, .005, .02])
    D['Hips'] = euler(p['hrot'])
    X['Hips'] = hp

    def place(b):
        X[b] = X[PAR[b]] + D[PAR[b]] @ (HEAD[b] - HEAD[PAR[b]])
    for b, k in (('Spine', 'spine'), ('Chest', 'chest'), ('Neck', 'neck'), ('Head', 'head')):
        place(b)
        D[b] = D[PAR[b]] @ euler(p[k])
    if p['look']:                                    # keep the gaze level: counter most of the trunk motion
        want = euler(p['head'])
        for b, f in (('Neck', .5), ('Head', 1.0)):
            D[b] = blend(D[b], want, f * p['look'])
    over = {}
    for s, sg in (('L', 1), ('R', -1)):
        q = s.lower()
        b = 'Shoulder_' + s
        place(b)
        up, fw = p['sho_' + q]
        D[b] = D['Chest'] @ rot('y', -sg * up) @ rot('z', -sg * fw)
        place('UpperArm_' + s)
        sho = X['UpperArm_' + s]
        a = p['arm_' + q]
        tgt = p.get('hand_' + q)
        held = palm_goal(p, s) if 'gun' in p else None
        if held:
            tgt = held[1]
        if tgt is not None:
            pole = D['Chest'] @ unit(A([-sg * a[1] / 60, -1, a[0] / 60 + .25]))
            elb, wri, over['arm' + s] = two_bone(sho, A(tgt, float), A1, A2, -pole)
            d1, d2 = unit(elb - sho), unit(wri - elb)
            flex = unit(d2 - (d2 @ d1) * d1)
        else:
            for extra in range(70):                      # near the ground the arm opens until the hand rests on it
                R = D['Chest'] @ rot('x', -a[0]) @ rot('y', -sg * (a[1] + extra))
                d1 = R @ A([0, 0, -1.])
                flex = rot(d1, sg * a[3]) @ (R @ FWD)
                flex = unit(flex - (flex @ d1) * d1)
                d2 = d1 * math.cos(math.radians(a[2])) + flex * math.sin(math.radians(a[2]))
                if not grounded(p) or (sho + d1 * A1 + d2 * (A2 + .16))[2] > .035:
                    break
        D['UpperArm_' + s] = frame(d1, flex) @ REST_F['UpperArm_' + s].T
        f2 = flex * math.cos(math.radians(a[2] if tgt is None else 60)) - d1 * math.sin(math.radians(a[2] if tgt is None else 60))
        f2 = unit(f2 - (f2 @ d2) * d2)
        base = frame(d2, f2) @ REST_F['LowerArm_' + s].T
        D['LowerArm_' + s] = rot(d2, sg * a[4] * .45) @ base
        hand = rot(d2, sg * a[4]) @ base
        ax = unit(np.cross(d2, hand @ A([sg * 1., 0, 0])))
        D['Hand_' + s] = rot(ax, a[5]) @ hand
        if held:
            D['Hand_' + s] = held[0]
            D['LowerArm_' + s] = rot(d2, .5 * twist_about(held[0] @ base.T, d2)) @ base
        place('LowerArm_' + s)
        place('Hand_' + s)
        place('UpperLeg_' + s)
        ft = p['foot_' + q]
        kd = rot('z', sg * p['knee_' + q]) @ (euler((0, 0, p['hrot'][2] * .5)) @ FWD)
        if p.get('leg_mode') == 'lying':
            kd = unit(D['Hips'] @ kd)
        an = A(ft[:3], float)
        if grounded(p):                                  # sole never below the floor
            Rf = rot('x', ft[3])
            an[2] = max(an[2], -min((Rf @ v)[2] for v in (HEELO, BALL)))
        knee, end, over['leg' + s] = two_bone(X['UpperLeg_' + s], an, L1, L2, kd)
        d1, d2 = unit(knee - X['UpperLeg_' + s]), unit(end - knee)
        D['UpperLeg_' + s] = frame(d1, kd) @ REST_F['UpperLeg_' + s].T
        D['LowerLeg_' + s] = frame(d2, kd) @ REST_F['LowerLeg_' + s].T
        D['Foot_' + s] = rot('z', ft[4]) @ rot('x', ft[3])
        place('LowerLeg_' + s)
        place('Foot_' + s)
    return D, hp, dict(X=X, over=over)


def blend(R0, R1, t):
    """Rotation part of the way from R0 to R1."""
    M = R1 @ R0.T
    c = min(1, max(-1, (np.trace(M) - 1) / 2))
    a = math.acos(c)
    if a < 1e-6:
        return R1
    ax = A([M[2, 1] - M[1, 2], M[0, 2] - M[2, 0], M[1, 0] - M[0, 1]]) / (2 * math.sin(a))
    return rot(ax, math.degrees(a * t)) @ R0


# ---- locomotion ----
def step(ph, T, speed, duty, x, lead, strike, push, lift, yaw, flat=.12, off=.55):
    """Ankle position and pitch at phase ph (0 = touch down). The contact point moves back at `speed`."""
    ph %= 1.0
    half = speed * T * duty / 2

    def stance(u):
        y = -half + lead + speed * T * duty * u           # ankle position of the flat foot
        if u < flat:
            a = -strike * (1 - u / flat) ** 1.5
            piv = HEELO
        elif u > off:
            a = push * ((u - off) / (1 - off)) ** 1.7
            piv = BALL
        else:
            return A([0, y, .085]), 0.0
        R = rot('x', a)
        return A([0, y, .085]) + piv - R @ piv, a
    if ph <= duty:
        q, a = stance(ph / duty)
    else:
        u = (ph - duty) / (1 - duty)
        e = 1e-3
        q0, a0 = stance(1.0)
        q1, a1 = stance(0.0)
        v0 = (q0 - stance(1 - e)[0]) / e * (1 - duty) / duty
        v1 = (stance(e)[0] - q1) / e * (1 - duty) / duty
        v0[2], v1[2] = max(v0[2], 0) * .6, min(v1[2], 0) * .3
        h = [2 * u**3 - 3 * u**2 + 1, u**3 - 2 * u**2 + u, -2 * u**3 + 3 * u**2, u**3 - u**2]
        q = h[0] * q0 + h[1] * v0 + h[2] * q1 + h[3] * v1
        q[2] += lift * math.sin(math.pi * u ** .8) ** 1.5
        k = float(ss(u, 0, .85))
        a = a0 * (1 - k) + a1 * k + 10 * math.sin(math.pi * u) * (1 - u)
        R = rot('x', a)                                    # keep heel and toe clear of the ground in the swing
        low = min((R @ v)[2] for v in (HEELO, BALL)) + q[2]
        q[2] += max(0.0, .004 - low)
    return (x, q[1], q[2], a, yaw)


def gait(t, T, speed, duty, z, bob, bob_ph, sway, lean, lead, strike, push, lift, hip_yaw, list_, arm, flex, flex_amp, width=.085, chest_yaw=1.4, abd=3, off=.55, crouch=0.0):
    w = 2 * math.pi * t / T
    ph = t / T
    c = math.cos(w)                                       # +1 at left touch down
    st = math.sin(w)                                      # left leg stands during the first half
    hips = (sway * st, 0, z + bob * -math.cos(2 * w + bob_ph))
    fl = step(ph, T, speed, duty, width, lead, strike, push, lift, 5, off=off)
    fr = step(ph + .5, T, speed, duty, -width, lead, strike, push, lift, -5, off=off)
    yaw = -hip_yaw * c                                    # left hip forward turns the pelvis right
    la = -arm * math.cos(w - .12)
    fx = lambda q: flex + flex_amp * max(-.4, q / max(arm, 1))
    return P(hips=hips, hrot=(lean * .35, list_ * st, yaw), spine=(lean * .35, -list_ * .6 * st, -yaw * chest_yaw * .6), chest=(lean * .3 + crouch, -list_ * .4 * st, -yaw * (chest_yaw * .4 + 1)),
             head=(lean * .15, 0, 0), look=.92, sho_l=(0, -la * .10), sho_r=(0, la * .10),
             arm_l=(la + 2, abd, fx(la), 8, 0, 4), arm_r=(-la + 2, abd, fx(-la), 8, 0, 4), foot_l=fl, foot_r=fr, knee_l=4.0, knee_r=4.0)


def walk(t):
    return gait(t, 1.0, 1.4, .61, .906, .016, 0, .018, 3, .02, 20, 46, .035, 6, 3.0, 24, 16, 15)


def run(t):
    return gait(t, .7, 3.6, .36, .888, .030, -.9, .010, 11, .10, 8, 50, .17, 9, 3.5, 38, 78, 18, width=.065, chest_yaw=1.6, abd=9, off=.40)


def sprint(t):
    return gait(t, .55, 6.0, .23, .876, .032, -.8, .006, 17, .11, -4, 44, .25, 11, 4, 58, 88, 14, width=.055, chest_yaw=1.7, abd=9, off=.35)


def crouch_walk(t):
    p = gait(t, 1.2, 1.0, .64, .66, .010, 0, .018, 34, .03, 8, 34, .05, 7, 2.5, 16, 46, 10, width=.11, chest_yaw=1.2, abd=16, crouch=6)
    p['head'] = (6, 0, 0)
    p['knee_l'] = p['knee_r'] = 12.0
    return p


# ---- key pose clips ----
def flat(p):
    keys = sorted(k for k in p)
    out = []
    for k in keys:
        v = p[k]
        if isinstance(v, str) or v is None:
            continue
        out.extend(np.atleast_1d(A(v, float)))
    return keys, A(out)


def keyed(poses, t, loop=None):
    """poses: [(time, pose)...]; smooth interpolation, zero slope at the ends (or wrapped when loop is the clip length)."""
    ts = [q[0] for q in poses]
    rows = [flat(q[1])[1] for q in poses]
    if loop:
        ts = [ts[-2] - loop] + ts + [ts[1] + loop]
        rows = [rows[-2]] + rows + [rows[1]]
    v = catmull(ts, rows, t)
    out, i = {}, 0
    ref = poses[0][1]
    for k in sorted(ref):
        if isinstance(ref[k], str):
            out[k] = ref[k]
            continue
        n = np.atleast_1d(A(ref[k], float)).size
        q = v[i:i + n]
        out[k] = float(q[0]) if np.ndim(ref[k]) == 0 else tuple(q)
        i += n
    return out


def sn(t, T, k=1, ph=0.0):
    return math.sin(2 * math.pi * (k * t / T + ph))
