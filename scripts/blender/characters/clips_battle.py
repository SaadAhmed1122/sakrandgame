"""The clips of the battle: a weapon in both hands, throwing, a bat, treating a wound, falling, the parachute, being out.

`gun` places the weapon (see anim.gun_frame), `lh` the left hand on it; both arms follow by IK, so palms and weapon never drift apart."""
import math
from anim import P, UNDER, crouch_walk, keyed, sn, solve
from meshkit import ss
from recorded import SECONDS, run, sprint, walk

STOCK = .25                                   # grip to butt of the longest weapon
ELBOWS = dict(arm_l=(70, 14, 40, 0, 0, 0), arm_r=(48, 34, 40, 0, 0, 0))
LOW = (-.125, -.235, 1.165, 42, -30, 0)       # across the body, muzzle to the ground on the left
PORT = (-.150, -.225, 1.090, 52, 34, 0)       # across the chest, muzzle up


def hold(p, g, home=.92, sway=0.0):
    """Puts the weapon into the hands; it follows the hips up, down and sideways."""
    h = p['hips']
    p.update(ELBOWS)
    p['gun'] = (g[0] + h[0], g[1] + h[1], g[2] + h[2] - home, g[3] + sway, g[4], g[5])
    p['lh'] = UNDER
    return p


def shoulder(p, elbow=(22, 58), pitch=0.0):
    """Butt in the hollow of the right shoulder, barrel level and straight ahead, cheek on the stock."""
    at = solve(p)[2]['X']['UpperArm_R']
    p.update(arm_l=(70, 10, 40, 0, 0, 0), arm_r=(*elbow, 40, 0, 0, 0))
    p['gun'] = (at[0] + .055, at[1] - .075 - STOCK, at[2] + .042, 0, pitch, 0)
    p['lh'] = UNDER
    return p


def gun_idle(t):
    s, b = sn(t, 3), sn(t, 3, 1, .2)
    p = P(hips=(.012 + .007 * s, .004, .915 + .002 * b), hrot=(2, -1.5, -10), spine=(2 + .4 * b, 1, -3), chest=(2 - .8 * b, .5, -4), head=(3 + b, 0, 5 * sn(t, 3, 1, .55)),
          foot_l=(.125, -.075, .085, 0, 10), foot_r=(-.135, .055, .085, 0, -20), knee_l=9, knee_r=13)
    return hold(p, (LOW[0], LOW[1], LOW[2] + .004 * b, *LOW[3:]))


def calm(p, turn, lean=0):
    """Trunk of a gait with a steadier chest, turned to the right."""
    h, s, c = p['hrot'], p['spine'], p['chest']
    p.update(hrot=(h[0], h[1], h[2] * .7 - turn * .3), spine=(s[0] + lean, s[1], s[2] * .7 - turn * .35), chest=(c[0], c[1], c[2] * .7 - turn * .35))
    return p


def gun_walk(t):
    return hold(calm(walk(t), 14), LOW, .906, 2.5 * sn(t, 1.0))


def gun_run(t):
    return hold(calm(run(t), 10), (-.145, -.250, 1.120, 48, 6, 0), .888, 5 * sn(t, SECONDS['run']))


def gun_sprint(t):
    return hold(calm(sprint(t), 6), (-.150, -.270, 1.085, 50, 22, 0), .876, 6 * sn(t, SECONDS['sprint']))


AIM = dict(hrot=(3, 0, -16), spine=(4, 0, -9), chest=(3, 0, -9), head=(15, -12, -4), neck=(6, -4, 0))


def gun_aim(t):
    b = sn(t, 2, 1, .2)
    return shoulder(P(hips=(0, -.015, .895 + .0015 * b), foot_l=(.125, -.165, .085, 0, 6), foot_r=(-.135, .130, .085, 0, -34), knee_l=8, knee_r=16, sho_r=(3, 5), sho_l=(2, 6), **AIM))


def gun_aim_walk(t):
    p = calm(walk(t), 30, 2)
    h = p['hips']
    p.update(hips=(h[0], h[1], h[2] - .012), head=AIM['head'], look=1.0, sho_r=(3, 5), sho_l=(2, 6))
    return shoulder(p)


def gun_crouch(t):
    s, b = sn(t, 3), sn(t, 3, 1, .2)
    return shoulder(P(hips=(.006 * s, .07, .58 + .003 * b), hrot=(16, 0, -12), spine=(7 + .5 * b, 0, -8), chest=(5 - .5 * b, 0, -8), head=AIM['head'], sho_r=(3, 5), sho_l=(2, 6),
                      foot_l=(.13, -.17, .085, 0, 10), foot_r=(-.13, .14, .118, 24, -22), knee_l=14, knee_r=18), (70, 40))


def gun_crouch_walk(t):
    p = calm(crouch_walk(t), 26)
    p.update(spine=(p['spine'][0] - 5, *p['spine'][1:]), chest=(p['chest'][0] - 5, *p['chest'][1:]), head=AIM['head'], look=1.0, sho_r=(3, 5), sho_l=(2, 6))
    return shoulder(p, (75, 40))


def gun_reload(t):
    """The left hand leaves the fore-end, takes the magazine to the belt, brings a new one, presses it home and returns."""
    base = gun_idle(0)
    up = (-.105, -.235, 1.205, 24, 14, -14)
    side = (-.55, -.45, .70, .45, -.80, .20)                          # hand beside the magazine, fingers up
    pose = lambda gun, lh, look, el=(66, 20, 40, 0, 0, 0): {**base, 'gun': tuple(gun), 'lh': lh, 'head': look, 'arm_l': el}
    mag, low = (.012, -.105, -.115), (.040, -.085, -.215)
    belt = (.245, .010, -.235)
    return keyed([(0, base), (.22, pose(up, UNDER, (12, 0, 6))), (.45, pose(up, (*mag, *side), (17, 0, 8))), (.62, pose(up, (*low, *side), (17, 0, 9))),
                  (.88, pose(up, (*belt, -.30, -.45, -.84, -.45, -.80, .55), (14, 0, 10))), (1.18, pose(up, (*low, *side), (17, 0, 9))), (1.34, pose(up, (*mag, *side), (17, 0, 8))),
                  (1.46, pose((up[0], up[1], up[2] + .012, *up[3:]), (*mag, *side), (15, 0, 8))), (1.72, pose(up, UNDER, (8, 0, 5))), (2.0, base)], t)


def gun_jump(t):
    from clips import jump
    p = calm(jump(t), 15)
    k = float(ss(t, 0, .14) * (1 - ss(t, .58, .80)))
    g = tuple(a + (b - a) * k for a, b in zip(LOW, (-.150, -.235, 1.130, 52, 16, 0)))
    return hold(p, g, .925)


def throw(t):
    """Over the shoulder; the hand opens at 0.45 s."""
    ready = P(hips=(0, 0, .92), arm_l=(26, 6, 60, 10, 0, 0), hand_r=(-.150, -.270, 1.150), arm_r=(40, 26, 40, 0, 20, 0))
    back = P(hips=(-.03, .06, .89), hrot=(-6, 0, -38), spine=(-6, 0, -8), chest=(-6, 0, -12), head=(-4, 0, 0), arm_l=(84, 12, 22, 0, 0, 0), hand_r=(-.330, .250, 1.600), arm_r=(20, 60, 40, 0, 20, -10), foot_l=(.12, -.24, .11, -10, 4), foot_r=(-.13, .13, .085, 0, -36))
    over = P(hips=(-.01, -.01, .89), hrot=(0, 0, -18), spine=(0, 0, -2), chest=(0, 0, -2), head=(-2, 0, 0), arm_l=(66, 18, 34, 0, 0, 0), hand_r=(-.300, .030, 1.830), arm_r=(0, 60, 40, 0, 20, -14), foot_l=(.12, -.29, .09, 0, 4), foot_r=(-.13, .14, .10, 12, -28))
    whip = P(hips=(0, -.06, .89), hrot=(6, 0, -2), spine=(4, 0, 4), chest=(4, 0, 6), head=(0, 0, 0), arm_l=(30, 24, 50, 0, 0, 0), hand_r=(-.200, -.400, 1.680), arm_r=(10, 50, 40, 0, 20, 14), foot_l=(.12, -.30, .085, 0, 4), foot_r=(-.12, .15, .125, 28, -20))
    after = P(hips=(.01, -.10, .875), hrot=(15, 0, 18), spine=(10, 0, 6), chest=(7, 0, 8), head=(3, 0, 0), arm_l=(-8, 22, 40, 0, 0, 0), hand_r=(.060, -.500, 1.000), arm_r=(30, 30, 40, 0, 10, 0), foot_l=(.12, -.30, .085, 0, 4), foot_r=(-.11, .13, .14, 36, -10))
    return keyed([(0, ready), (.23, back), (.36, over), (.45, whip), (.60, after), (.80, ready)], t)


def swing(t):
    """Cricket bat from over the right shoulder down across the front. Left hand on top, as in bat_hit."""
    from clips import grip
    feet = dict(foot_l=(.14, -.14, .085, 0, 10), foot_r=(-.15, .11, .085, 0, -26), knee_l=10, knee_r=14)
    ready = P(hips=(0, 0, .89), hrot=(6, 0, -18), spine=(4, 0, -4), chest=(2, 0, -6), **feet, **grip(-.10, -.30, 1.14, -.20, .05, .97))
    lift = P(hips=(-.03, .03, .89), hrot=(0, 0, -32), spine=(-2, 0, -8), chest=(-4, 0, -12), **feet, **grip(-.16, -.20, 1.46, -.45, .62, .64))
    hit = P(hips=(.01, -.05, .87), hrot=(12, 0, -2), spine=(8, 0, 2), chest=(6, 0, 4), **feet, **grip(.02, -.44, 1.20, -.22, -.95, -.10))
    end = P(hips=(.03, -.05, .87), hrot=(14, 0, 16), spine=(8, 0, 6), chest=(6, 0, 10), **feet, **grip(.17, -.32, 1.00, .62, -.30, -.72))
    return keyed([(0, ready), (.15, lift), (.30, hit), (.41, end), (.60, ready)], t)


def heal(t):
    """On the right knee; the right hand winds a bandage around the left forearm."""
    T = 2
    a = 2 * math.pi * 2 * t / T
    b = sn(t, T, 1, .2)
    wr = (.085, -.420, .725)
    return P(hips=(0, .06, .485), hrot=(8, 0, 2), spine=(13 + .5 * b, 0, 2), chest=(9 - .5 * b, 0, 2), look=.8, head=(26 + b, 0, 8), hand_l=wr, arm_l=(60, 26, 70, 0, 80, 0),
             hand_r=(-.045 + .015 * math.sin(a), -.300 + .040 * math.cos(a), .800 + .045 * math.sin(a)), arm_r=(50, 30, 70, 0, 20, 0),
             foot_l=(.14, -.36, .085, 0, 8), foot_r=(-.125, .455, .19, 74, 0), knee_l=10, knee_r=6)


def skydive(t):
    """Belly to the earth, arms and shins caught by the wind."""
    s, b = sn(t, 2), sn(t, 2, 2, .2)
    return P(hips=(0, 0, .90 + .008 * s), hrot=(86 + 1.5 * s, 2 * b, 0), spine=(-7, 0, 0), chest=(-9, 0, 0), neck=(-10, 0, 0), look=.75, head=(34 + s, 0, 5 * sn(t, 2, 1, .4)), leg_mode='lying',
             arm_l=(-12 + 3 * b, 84 + 2 * s, 72 + 3 * b, -84, 0, -6), arm_r=(-12 - 3 * b, 84 - 2 * s, 72 - 3 * b, -84, 0, -6),
             foot_l=(.20, .79, 1.02 + .02 * b, 138, 6), foot_r=(-.20, .79, 1.02 - .02 * b, 138, -6), knee_l=8, knee_r=8)


def chute(t):
    """Hangs upright, hands on the lines."""
    s, b = sn(t, 3), sn(t, 3, 1, .25)
    return P(hips=(.010 * s, .01 * b, .95), hrot=(-4 + b, 1.2 * s, 1.5 * s), spine=(1, 0, 0), chest=(-3, 0, 0), look=.9, head=(12, 0, 7 * sn(t, 3, 1, .4)), sho_l=(12, 0), sho_r=(12, 0),
             hand_l=(.270 + .008 * s, -.05, 1.850 + .012 * s), hand_r=(-.270 + .008 * s, -.05, 1.850 - .012 * s), arm_l=(10, 60, 40, 0, 20, 0), arm_r=(10, 60, 40, 0, 20, 0),
             foot_l=(.115, -.10 + .025 * b, .185, 30, 6), foot_r=(-.115, -.02 - .025 * b, .165, 34, -6), knee_l=8, knee_r=8)


def out(t):
    """The knees give way, the person sits down and lies back. No hit, nothing violent."""
    soft = P(hips=(0, .05, .74), hrot=(10, 0, 0), spine=(12, 0, 0), chest=(8, 0, 0), look=.5, head=(26, 0, 0), arm_l=(6, 6, 16, 4, 0, 0), arm_r=(6, 6, 16, 4, 0, 0), foot_l=(.13, -.05, .085, 0, 8), foot_r=(-.13, -.02, .085, 0, -8), knee_l=14, knee_r=14)
    seat = P(hips=(0, .16, .17), hrot=(-36, 0, 0), spine=(24, 0, 0), chest=(18, 0, 0), look=.3, head=(26, 0, 0), arm_l=(-6, 28, 30, 0, 0, 0), arm_r=(-6, 30, 30, 0, 0, 0), foot_l=(.12, -.34, .085, 0, 8), foot_r=(-.12, -.32, .085, 0, -8), knee_l=6, knee_r=6)
    lie = P(hips=(0, .16, .125), hrot=(-86, 0, 0), spine=(-2, 0, 0), chest=(3, 0, 0), neck=(4, 0, 0), head=(4, 0, 10), look=0.0, arm_l=(4, 30, 20, 0, 0, 0), arm_r=(6, 34, 24, 0, 0, 0), foot_l=(.15, -.52, .085, 0, 14), foot_r=(-.14, -.60, .09, -20, -14), knee_l=10, knee_r=10)
    return keyed([(0, P(hips=(0, 0, .925))), (.26, soft), (.58, seat), (.92, lie), (1.0, lie)], t)


BATTLE = {'gun_idle': (3.0, gun_idle), 'gun_walk': (1.0, gun_walk), 'gun_run': (SECONDS['run'], gun_run), 'gun_sprint': (SECONDS['sprint'], gun_sprint), 'gun_aim': (2.0, gun_aim), 'gun_aim_walk': (1.0, gun_aim_walk),
          'gun_crouch': (3.0, gun_crouch), 'gun_crouch_walk': (1.2, gun_crouch_walk), 'gun_reload': (2.0, gun_reload), 'gun_jump': (.8, gun_jump), 'throw': (.8, throw), 'swing': (.6, swing),
          'heal': (2.0, heal), 'skydive': (2.0, skydive), 'chute': (3.0, chute), 'out': (1.0, out)}
BATTLE_ONCE = ('gun_reload', 'gun_jump', 'throw', 'swing', 'out')
BATTLE_SPEED = {'gun_walk': 1.4, 'gun_run': 3.6, 'gun_sprint': 6.0, 'gun_aim_walk': 1.4, 'gun_crouch_walk': 1.0}
BATTLE_FEET = {'gun_walk': .61, 'gun_run': .33, 'gun_sprint': .24, 'gun_aim_walk': .61, 'gun_crouch_walk': .64}
