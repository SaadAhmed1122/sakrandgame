"""Skeleton definition (reference height 1.75 m, front is -Y, character's left is +X) and weight functions."""
import numpy as np
from meshkit import A, ss, unit

REF_H = 1.75
ARM_DIR = unit((.50, 0.0, -.866))       # A-pose: 60 degrees below horizontal
FORE_DIR = unit((.47, -.13, -.87))
UP_L, LO_L, HAND_L = .285, .25, .18
SHO = A([.176, .022, 1.405])
ELB = SHO + ARM_DIR * UP_L
WRI = ELB + FORE_DIR * LO_L
HIP = A([.090, .005, .915])
KNE = A([.095, -.010, .495])
ANK = A([.098, .020, .085])
TOE = A([.108, -.135, .022])            # ball of the foot
HEEL = A([.096, .070, .0])

BONES = {  # name: (head, tail, parent)
    'Hips': ((0, .005, .95), (0, .005, 1.06), None),
    'Spine': ((0, .005, 1.06), (0, .01, 1.22), 'Hips'),
    'Chest': ((0, .01, 1.22), (0, .03, 1.455), 'Spine'),
    'Neck': ((0, .03, 1.455), (0, .012, 1.545), 'Chest'),
    'Head': ((0, .012, 1.545), (0, .012, 1.75), 'Neck'),
    'Shoulder_L': ((.03, .02, 1.42), SHO, 'Chest'),
    'UpperArm_L': (SHO, ELB, 'Shoulder_L'),
    'LowerArm_L': (ELB, WRI, 'UpperArm_L'),
    'Hand_L': (WRI, WRI + FORE_DIR * HAND_L, 'LowerArm_L'),
    'UpperLeg_L': (HIP, KNE, 'Hips'),
    'LowerLeg_L': (KNE, ANK, 'UpperLeg_L'),
    'Foot_L': (ANK, TOE, 'LowerLeg_L'),
}


def mirror(v):
    return A([-v[0], v[1], v[2]], float)


for _n in [n for n in BONES if n.endswith('_L')]:
    _h, _t, _p = BONES[_n]
    BONES[_n[:-1] + 'R'] = (mirror(_h), mirror(_t), _p[:-1] + 'R' if _p.endswith('_L') else _p)
ORDER = list(BONES)


def add(w, k, v):
    if v > 1e-4:
        w[k] = w.get(k, 0) + float(v)


def leg_amount(z):
    """0 at the waist, 1 below the buttocks. Shared by skirt and trousers so they move together."""
    return float(ss(z, .985, .80))


def w_spine(z):
    """Vertical chain weights for the trunk."""
    w = {}
    a, b, c, d = ss(z, .98, 1.12), ss(z, 1.12, 1.27), ss(z, 1.425, 1.50), ss(z, 1.50, 1.56)
    add(w, 'Hips', 1 - a)
    add(w, 'Spine', a - b)
    add(w, 'Chest', b - c)
    add(w, 'Neck', c - d)
    add(w, 'Head', d)
    return w


def w_trunk(p, shoulder=True):
    """Torso cloth: trunk chain, shoulder girdle, and the legs below the hips."""
    x, y, z = p
    w = w_spine(min(z, 1.47))
    if shoulder and z > 1.22 and abs(x) > .07:
        s = .75 * float(ss(abs(x), .07, .175) * ss(z, 1.22, 1.36))
        w = {k: v * (1 - s) for k, v in w.items()}
        add(w, 'Shoulder_L' if x > 0 else 'Shoulder_R', s)
    g = leg_amount(z)
    if g > 0:
        w = {k: v * (1 - g) for k, v in w.items()}
        s = float(ss(x, -.075, .075))
        k = float(ss(z, .60, .47)) * (.42 if y > .02 else .12)
        for side, q in (('L', s), ('R', 1 - s)):
            add(w, 'UpperLeg_' + side, g * q * (1 - k))
            add(w, 'LowerLeg_' + side, g * q * k)
    return w


def w_leg(p, side):
    x, y, z = p
    g = leg_amount(z)
    k = float(ss(z, .56, .43))
    f = float(ss(z, .12, .07))
    w = {}
    add(w, 'Hips', 1 - g)
    add(w, 'UpperLeg_' + side, g * (1 - k))
    add(w, 'LowerLeg_' + side, g * k * (1 - f))
    add(w, 'Foot_' + side, g * k * f)
    return w


def w_arm(t, side, start=None):
    """t is metres along the arm from the shoulder joint."""
    u = float(ss(t, -.03, .09))
    e = float(ss(t, UP_L - .055, UP_L + .055))
    h = float(ss(t, UP_L + LO_L - .02, UP_L + LO_L + .02))
    w = {}
    for k, v in (start or {'Shoulder_' + side: 1}).items():
        add(w, k, v * (1 - u))
    add(w, 'UpperArm_' + side, u * (1 - e))
    add(w, 'LowerArm_' + side, u * e * (1 - h))
    add(w, 'Hand_' + side, u * e * h)
    return w


def make_armature(scale, joints=None):
    import bpy
    arm = bpy.data.armatures.new('Armature')
    ob = bpy.data.objects.new('Armature', arm)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p) in BONES.items():
        b = arm.edit_bones.new(n)
        b.head, b.tail = A(h, float) * scale, A(t, float) * scale
        b.roll = 0
        if p:
            b.parent = arm.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob
