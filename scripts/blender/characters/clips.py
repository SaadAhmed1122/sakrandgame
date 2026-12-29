"""The 39 clips; those of the battle are in clips_battle.py. Each entry: name -> (length in seconds, function(t) -> pose)."""
import math
from anim import P, crouch_walk, keyed, run, sn, sprint, walk
from meshkit import ss
from clips_battle import BATTLE, BATTLE_ONCE, BATTLE_SPEED, BATTLE_FEET


def idle(t):
    s, b = sn(t, 3), sn(t, 3, 1, .2)
    return P(hips=(.022 + .008 * s, .004, .922 + .002 * b), hrot=(0, -2.4 - .6 * s, 3), spine=(1 + .5 * b, 1.6 + .4 * s, -1), chest=(-1.5 - 1.1 * b, .9, -2), head=(1.5 + b, 1, 4 * sn(t, 3, 1, .55)), look=1.0,
             sho_l=(.8 * b, 0), sho_r=(.8 * b, 0), arm_l=(2 + s, 2, 12, 5, 0, 2), arm_r=(4 - s, 1, 17 + b, 6, 0, 3),
             foot_l=(.10, .01, .085, 0, 8), foot_r=(-.135, -.045, .085, 0, -14), knee_l=8, knee_r=14)


STAND = P(hips=(0, 0, .925))


def jump(t):
    dip = P(hips=(0, .06, .70), hrot=(24, 0, 0), spine=(10, 0, 0), chest=(6, 0, 0), arm_l=(-42, 16, 20, 4, 0, 0), arm_r=(-42, 16, 20, 4, 0, 0))
    up = P(hips=(0, -.03, .965), hrot=(4, 0, 0), spine=(-2, 0, 0), chest=(-4, 0, 0), arm_l=(70, 24, 40, 10, 0, 0), arm_r=(62, 24, 44, 10, 0, 0), foot_l=(.105, .05, .16, 48, 4), foot_r=(-.105, .06, .16, 48, -4))
    air = P(hips=(0, -.02, 1.02), hrot=(10, 0, 0), spine=(4, 0, 0), chest=(2, 0, 0), arm_l=(50, 34, 46, 10, 0, 0), arm_r=(36, 34, 50, 10, 0, 0), foot_l=(.10, -.10, .42, 22, 4), foot_r=(-.10, .16, .36, 40, -4))
    down = P(hips=(0, 0, .97), hrot=(8, 0, 0), arm_l=(22, 36, 34, 8, 0, 0), arm_r=(18, 36, 36, 8, 0, 0), foot_l=(.115, -.05, .17, 14, 4), foot_r=(-.115, .06, .17, 20, -4))
    return keyed([(0, STAND), (.17, dip), (.33, up), (.54, air), (.80, down)], t)


def fall(t):
    a, b = sn(t, 1), sn(t, 1, 1, .25)
    return P(hips=(0, 0, .97), hrot=(8 + 2 * a, 0, 2 * b), spine=(3, 0, 0), chest=(-3, 0, 0), arm_l=(20 + 14 * a, 56 + 7 * b, 34, 0, 0, -8), arm_r=(20 - 14 * a, 56 + 7 * b, 34, 0, 0, -8),
             foot_l=(.13, -.09 + .05 * b, .24 + .03 * a, 22, 6), foot_r=(-.13, .13 - .05 * b, .22 - .03 * a, 32, -6))


def crouch_idle(t):
    s, b = sn(t, 3), sn(t, 3, 1, .2)
    return P(hips=(.01 * s, .07, .58 + .004 * b), hrot=(24, 0, 4), spine=(10 + b, 0, 0), chest=(8 - b, 0, 0), head=(6, 0, 8 * sn(t, 3, 1, .6)), arm_l=(38, 14, 62 + b, 26, 0, 0), arm_r=(30, 14, 70 - b, 26, 0, 0),
             foot_l=(.13, -.16, .085, 0, 10), foot_r=(-.13, .13, .118, 24, -10), knee_l=14, knee_r=14)


def talk(t):
    s, b = sn(t, 4), sn(t, 4, 2, .1)
    q = lambda a, ph, k: sn(t, 4, k, ph) * a
    up = float(ss(t, .25, .75) * (1 - ss(t, 2.0, 2.6)))
    up2 = float(ss(t, 1.7, 2.3) * (1 - ss(t, 3.3, 3.85)))
    m = lambda x, y, k: x + (y - x) * k
    return P(hips=(-.018 + .010 * s, 0, .920 + .002 * b), hrot=(0, 2 + s, -3 + 2 * s), spine=(2, -1.5, 1), chest=(1 + b, -1, 3 * s), head=(2 + 3 * sn(t, 4, 3), 2 * s, 4 * sn(t, 4, 1, .3)), look=1.0,
             arm_r=(m(6, 20, up) + q(4, .1, 3) * up, m(2, 13, up), m(18, 84, up) + q(9, 0, 3) * up, m(5, 4, up) + q(8, .2, 2) * up, m(0, 62, up), m(4, -14, up) + q(8, 0, 3) * up),
             arm_l=(m(4, 16, up2) + q(3, .3, 3) * up2, m(1, 12, up2), m(16, 78, up2) + q(8, .4, 3) * up2, m(5, 8, up2), m(0, 58, up2), m(4, -12, up2)),
             foot_l=(.13, -.03, .085, 0, 13), foot_r=(-.10, .01, .085, 0, -8), knee_l=12, knee_r=8)


def sit(t):
    s, b = sn(t, 3), sn(t, 3, 1, .2)
    return P(hips=(0, 0, -.02), hrot=(-7, 0, 0), spine=(5 + .6 * b, 0, 0), chest=(4 - b, 0, .8 * s), head=(4 + b, 0, 6 * sn(t, 3, 1, .5)), sho_l=(.6 * b, 0), sho_r=(.6 * b, 0),
             arm_l=(24, 13, 52, 16, 40, 8), arm_r=(24, 13, 52, 18, 40, 8), foot_l=(.135, -.440, -.385, 0, 8), foot_r=(-.135, -.415, -.385, 0, -8), knee_l=8, knee_r=8)


def listen(t):
    """Weight on one leg, hands together in front, eyes on the speaker: nods twice, tilts the head, nods once."""
    T = 6
    s, b = sn(t, T), sn(t, T, 2, .1)
    bump = lambda c, w: float(ss(t, c - w, c) * (1 - ss(t, c, c + w)))
    nod = 9 * bump(1.0, .22) + 7 * bump(1.5, .22) + 8 * bump(4.3, .28)
    tilt = 6 * float(ss(t, 2.2, 2.8) * (1 - ss(t, 3.5, 4.1)))
    return P(hips=(-.026 + .010 * s, .004, .920 + .002 * b), hrot=(0, 2.4 + .8 * s, -2), spine=(2 + .5 * b, -1.6, 1), chest=(.5 - b, -.8, 1), head=(2 + nod, tilt, 3 * s), look=1.0, sho_l=(.8 * b, 0), sho_r=(.8 * b, 0),
             arm_r=(8 + s, 5, 66, 66, 30, 4), arm_l=(5 - s, 5, 58, 66, 30, 4), foot_l=(.135, -.05, .085, 0, 14), foot_r=(-.10, .01, .085, 0, -7), knee_l=14, knee_r=8)


def explain(t):
    """Counts on, points aside and shrugs: both hands work, unlike in talk."""
    T = 5
    s, b = sn(t, T), sn(t, T, 2, .1)
    env = lambda a0, a1, b0, b1: float(ss(t, a0, a1) * (1 - ss(t, b0, b1)))
    beat, aside, shrug = env(.2, .6, 1.6, 2.0), env(1.8, 2.3, 2.9, 3.4), env(3.2, 3.6, 4.2, 4.8)
    chop = math.sin(2 * math.pi * 2 * (t - .4)) * beat
    return P(hips=(.016 + .010 * s, 0, .921 + .002 * b), hrot=(0, -2 - s, 2), spine=(2 + 2 * beat, 1.2, -1), chest=(1 + b, 1, -9 * aside), head=(2 + 2 * chop, -4 * shrug, -14 * aside + 3 * s), look=1.0,
             sho_l=(9 * shrug, 0), sho_r=(9 * shrug, 0),
             arm_r=(5 + 22 * beat + 7 * chop + 30 * aside + 12 * shrug, 2 + 6 * beat + 34 * aside + 14 * shrug, 16 + 66 * beat + 14 * aside + 58 * shrug, 5 + 12 * beat, 24 * beat + 40 * aside + 78 * shrug, 4 - 6 * beat),
             arm_l=(4 + 16 * beat + 12 * shrug, 1 + 4 * beat + 14 * shrug, 15 + 62 * beat + 58 * shrug, 5 + 18 * beat, 60 * beat + 78 * shrug, 3), foot_l=(.10, .02, .085, 0, 8), foot_r=(-.135, -.03, .085, 0, -13), knee_l=8, knee_r=12)


def sit_talk(t):
    s, b = sn(t, 4), sn(t, 4, 2, .1)
    up = float(ss(t, .3, .8) * (1 - ss(t, 2.4, 3.0)))
    q = sn(t, 4, 3)
    m = lambda x, y: x + (y - x) * up
    return P(hips=(0, 0, -.02), hrot=(-5, 0, 0), spine=(7 + .6 * b, 0, 0), chest=(4 - b, 0, 3 * s), head=(3 + 3 * q, 2 * s, 5 * sn(t, 4, 1, .3)), sho_l=(.6 * b, 0), sho_r=(.6 * b, 0),
             arm_l=(24, 13, 52, 16, 40, 8), arm_r=(m(24, 34) + 5 * q * up, m(13, 16), m(52, 78) + 9 * q * up, m(18, 4), m(40, 64), m(8, -10)), foot_l=(.135, -.440, -.385, 0, 8), foot_r=(-.135, -.415, -.385, 0, -8), knee_l=8, knee_r=8)


def drive(t):
    s, b = sn(t, 2), sn(t, 2, 1, .2)
    a = math.radians(5 * s)
    hx, hz = .165 * math.cos(a), .165 * math.sin(a)
    return P(hips=(0, 0, -.02), hrot=(-14, 0, 0), spine=(5 + .4 * b, 0, 0), chest=(5, 0, 0), head=(2, 0, 2 * s), arm_l=(0, 34, 60, 0, 34, -6), arm_r=(0, 34, 60, 0, 34, -6),
             hand_l=(hx, -.400, .290 + hz), hand_r=(-hx, -.400, .290 - hz), foot_l=(.12, -.600, -.270, -24, 5), foot_r=(-.10, -.590 - .008 * b, -.265, -20, -4), knee_l=12, knee_r=10)


def ride(t):
    b = sn(t, 2, 1, .2)
    s = sn(t, 2)
    return P(hips=(0, 0, -.02), hrot=(6, 0, 0), spine=(8 + .5 * b, 0, .5 * s), chest=(5, 0, 0), head=(4, 0, 2 * s), arm_l=(0, 42, 60, 0, 30, -8), arm_r=(0, 42, 60, 0, 30, -8),
             hand_l=(.345, -.385, .165), hand_r=(-.345, -.385, .165), foot_l=(.165, -.170, -.440, 4, 8), foot_r=(-.165, -.170, -.440, 4, -8), knee_l=16, knee_r=16)


def wave(t):
    k = float(ss(t, 0, .40) * (1 - ss(t, 1.6, 2.0)))
    q = math.sin(2 * math.pi * 2.5 * (t - .4)) * k * float(ss(t, .3, .5))
    m = lambda x, y: x + (y - x) * k
    return P(hips=(.016, 0, .922), hrot=(0, -2 * k, 0), spine=(0, 1.5 * k, 0), chest=(-1 * k, 2 * k, 0), head=(0, -2 * k, -4 * k), sho_r=(9 * k, 0),
             arm_r=(m(4, 22), m(1, 100), m(14, 82) + 17 * q, m(6, -82), m(0, 8), m(0, 0) + 6 * q), arm_l=(3, 1, 14, 4, 0, 0))


LIE = P(hips=(0, .10, .125), hrot=(-88, 0, 0), spine=(-2, 0, 0), chest=(4, 0, 0), neck=(6, 0, 0), head=(4, 0, 0), look=0.0, arm_l=(4, 42, 26, 0, 0, 0), arm_r=(10, 50, 34, 0, 0, 0),
        foot_l=(.16, -.50, .085, -8, 10), foot_r=(-.15, -.66, .095, -40, -14), knee_l=8, knee_r=12)


def knockdown(t):
    hit = P(hips=(0, .07, .89), hrot=(-10, 0, 6), spine=(16, 0, 0), chest=(14, 0, 0), look=.3, head=(10, 0, 0), arm_l=(40, 34, 40, 0, 0, 0), arm_r=(36, 34, 46, 0, 0, 0), foot_l=(.12, -.10, .10, -12, 6), foot_r=(-.12, .14, .085, 0, -6))
    sink = P(hips=(0, .20, .52), hrot=(-34, 0, 4), spine=(16, 0, 0), chest=(12, 0, 0), look=.2, head=(6, 0, 0), arm_l=(-30, 40, 34, 0, 0, 0), arm_r=(-34, 42, 30, 0, 0, 0), foot_l=(.14, -.26, .10, -16, 8), foot_r=(-.14, -.20, .09, -8, -10))
    seat = P(hips=(0, .16, .16), hrot=(-58, 0, 2), spine=(10, 0, 0), chest=(8, 0, 0), look=.05, head=(6, 0, 0), arm_l=(-20, 48, 24, 0, 0, 0), arm_r=(-20, 52, 24, 0, 0, 0), foot_l=(.16, -.42, .12, -20, 10), foot_r=(-.15, -.46, .14, -30, -12))
    return keyed([(0, STAND), (.18, hit), (.48, sink), (.72, seat), (.94, LIE), (1.2, LIE)], t)


def get_up(t):
    curl = P(hips=(0, .08, .135), hrot=(-56, 0, 0), spine=(20, 0, 0), chest=(18, 0, 0), look=.1, head=(8, 0, 0), arm_l=(-38, 36, 30, 0, 0, 0), arm_r=(-38, 36, 30, 0, 0, 0), foot_l=(.15, -.42, .085, 0, 10), foot_r=(-.15, -.44, .085, 0, -10))
    tuck = P(hips=(0, .06, .20), hrot=(-6, 0, 0), spine=(24, 0, 0), chest=(20, 0, 0), look=.4, head=(8, 0, 0), arm_l=(-22, 30, 26, 0, 0, -20), arm_r=(-26, 30, 20, 0, 0, -20), foot_l=(.15, -.28, .085, 0, 10), foot_r=(-.15, -.24, .085, 0, -10))
    squat = P(hips=(0, .00, .40), hrot=(40, 0, 0), spine=(18, 0, 0), chest=(10, 0, 0), look=.7, head=(8, 0, 0), arm_l=(30, 16, 40, 20, 0, 0), arm_r=(26, 16, 46, 20, 0, 0), foot_l=(.13, -.10, .085, 0, 8), foot_r=(-.13, -.06, .092, 6, -8))
    rise = P(hips=(0, .01, .74), hrot=(26, 0, 0), spine=(10, 0, 0), chest=(4, 0, 0), look=.9, arm_l=(12, 14, 30, 12, 0, 0), arm_r=(10, 14, 32, 12, 0, 0), foot_l=(.115, -.04, .085, 0, 7), foot_r=(-.115, -.02, .085, 0, -7))
    return keyed([(0, LIE), (.40, curl), (.72, tuck), (1.05, squat), (1.40, rise), (1.8, STAND)], t)


TRAY = dict(hand_l=(.165, -.335, 1.075), hand_r=(-.165, -.335, 1.075), arm_l=(24, 8, 80, 0, 60, 0), arm_r=(24, 8, 80, 0, 60, 0))


def carry(t):
    """Holds a tea tray level in front."""
    s, b = sn(t, 3), sn(t, 3, 1, .2)
    return P(hips=(.014 + .006 * s, 0, .921 + .002 * b), hrot=(0, -1.6 - .5 * s, 0), spine=(-1, 1, 0), chest=(-1.5 - b, .6, 0), head=(4 + b, 1, 6 * sn(t, 3, 1, .5)), foot_l=(.10, .01, .085, 0, 8), foot_r=(-.13, -.03, .085, 0, -12), knee_l=8, knee_r=12, **TRAY)


def carry_walk(t):
    p = walk(t)
    p.update(TRAY)
    p['chest'] = (-3, 0, 0)
    return p


def bowl(t):
    """Over-arm: gathers, the arm comes over the top, follows through. The ball leaves the hand at 0.62 s."""
    ready = P(hips=(0, 0, .925), arm_r=(30, 6, 70, 0, 0, 0), arm_l=(30, 6, 70, 0, 0, 0))
    gather = P(hips=(0, .03, .90), hrot=(-6, 0, -34), spine=(-6, 0, 0), chest=(-6, 0, -14), arm_l=(150, 10, 12, 0, 0, 0), arm_r=(-60, 10, 10, 0, 0, 0), foot_l=(.09, -.30, .20, 10, 0), foot_r=(-.10, .14, .085, 0, -40))
    over = P(hips=(0, -.12, .90), hrot=(8, 0, 6), spine=(6, 0, 0), chest=(4, 0, 6), arm_l=(20, 14, 40, 0, 0, 0), arm_r=(-186, 8, 4, 0, 0, 0), foot_l=(.10, -.42, .085, 0, 4), foot_r=(-.10, .24, .15, 44, -10))
    through = P(hips=(0, -.22, .86), hrot=(26, 0, 22), spine=(16, 0, 0), chest=(10, 0, 12), arm_l=(-30, 16, 30, 0, 0, 0), arm_r=(-318, 4, 14, 0, 0, 0), foot_l=(.10, -.42, .085, 0, 4), foot_r=(-.09, -.12, .20, 30, -4))
    back = P(hips=(0, -.02, .925), arm_r=(-354, 2, 14, 0, 0, 0))
    return keyed([(0, ready), (.36, gather), (.62, over), (.86, through), (1.4, back)], t)


def grip(x, y, z, dx, dy, dz):
    """Both hands on a bat: left hand on top, the blade goes on beyond the right one."""
    return dict(hand_l=(x, y, z), hand_r=(x + dx * .11, y + dy * .11, z + dz * .11), arm_l=(30, 6, 30, 0, 40, 0), arm_r=(30, 6, 30, 0, 40, 0))


BAT_FEET = dict(foot_l=(.20, -.04, .085, 0, 50), foot_r=(-.20, .03, .085, 0, -14))
STANCE = P(hips=(0, .05, .84), hrot=(14, 0, -40), spine=(12, 0, 0), chest=(8, 0, 0), head=(0, 0, 34), knee_l=18, knee_r=14, **BAT_FEET, **grip(-.02, -.36, .80, -.25, .0, -.97))


def bat_wait(t):
    s = sn(t, 2)
    p = dict(STANCE)
    p['hips'] = (.008 * s, .05, .84 + .004 * sn(t, 2, 2))
    p.update(grip(-.02, -.36, .80 + .012 * s, -.25, .10 * s, -.97))
    return p


def bat_hit(t):
    """Lifts the bat back and drives through the ball at 0.45 s."""
    lift = P(hips=(-.05, .05, .85), hrot=(8, 0, -52), spine=(8, 0, 0), chest=(4, 0, -14), head=(0, 0, 50), knee_l=18, knee_r=14, **BAT_FEET, **grip(-.24, -.20, 1.12, -.55, .55, .62))
    hit = P(hips=(.06, -.04, .84), hrot=(16, 0, -20), spine=(12, 0, 0), chest=(8, 0, 8), head=(4, 0, 10), knee_l=18, knee_r=14, foot_l=(.20, -.22, .085, 0, 40), foot_r=(-.20, .03, .085, 0, -14), **grip(.02, -.44, .86, -.20, -.30, -.93))
    end = P(hips=(.08, -.04, .87), hrot=(6, 0, 16), spine=(4, 0, 0), chest=(0, 0, 16), head=(0, 0, -6), knee_l=14, knee_r=14, foot_l=(.20, -.22, .085, 0, 40), foot_r=(-.20, .03, .12, 24, 0), **grip(.24, -.30, 1.32, .30, .10, .95))
    return keyed([(0, STANCE), (.26, lift), (.45, hit), (.68, end), (.90, end), (1.3, STANCE)], t)


CLIPS = {'idle': (3.0, idle), 'walk': (1.0, walk), 'run': (.7, run), 'sprint': (.55, sprint), 'jump': (.8, jump), 'fall': (1.0, fall), 'crouch_idle': (3.0, crouch_idle), 'crouch_walk': (1.2, crouch_walk),
         'talk': (4.0, talk), 'sit': (3.0, sit), 'drive': (2.0, drive), 'ride': (2.0, ride), 'knockdown': (1.2, knockdown), 'get_up': (1.8, get_up), 'wave': (2.0, wave),
         'listen': (6.0, listen), 'explain': (5.0, explain), 'sit_talk': (4.0, sit_talk),
         'carry': (3.0, carry), 'carry_walk': (1.0, carry_walk), 'bowl': (1.4, bowl), 'bat_wait': (2.0, bat_wait), 'bat_hit': (1.3, bat_hit), **BATTLE}
LOOPS = [c for c in CLIPS if c not in ('jump', 'knockdown', 'get_up', 'bowl', 'bat_hit', *BATTLE_ONCE)]
SPEED = {'walk': 1.4, 'carry_walk': 1.4, 'run': 3.6, 'sprint': 6.0, 'crouch_walk': 1.0, **BATTLE_SPEED}
FEET = {'walk': .61, 'carry_walk': .61, 'run': .36, 'sprint': .23, 'crouch_walk': .64, **BATTLE_FEET}
