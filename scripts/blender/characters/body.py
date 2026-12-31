"""Assembles one character mesh from its spec."""
import numpy as np
import clothes as cl
import headwear as hw
import limbs
from head import build_head
from meshkit import A, Mesh, lin
from rig import w_trunk

BASE_PARTS = {'M_Skin', 'M_Hair', 'M_ClothTrim'}        # folded into M_CharBase: all colour in `Col`
MATERIALS = {'M_CharBase': ('#ffffff', .74, 0), 'M_Cloth': ('#ffffff', .88, 0), 'M_Ajrak': ('#ffffff', .85, 0), 'M_Topi': ('#ffffff', .85, 0)}


def apron_field(p):
    x, y, z = p
    return min(.135 - abs(x), 1.10 - z, 1 if z > .60 else -1) if y < 0 else -1


def build_tie(m, sp, zs, P):
    rows = [[(x * w, cl.front_y(P, zs, 0, z) - o, z) for x, o in ((-1, .006), (0, .012), (1, .006))] for z, w in ((1.446, .013), (1.420, .010), (1.335, .017), (1.255, .021), (1.12, .026), (1.065, .002))]
    m.grid(A(rows), 'M_ClothTrim', False, None, lin(sp['tie']), w=[[w_trunk(p) for p in r] for r in rows], out=(0, .05, 1.25))


def build_bag(m, sp, zs, P):
    """School backpack with straps."""
    col = lin(sp['bag'])
    b = len(m.V)
    rows = []
    for z, w, d in ((1.365, .085, .045), (1.30, .125, .085), (1.12, .135, .105), (1.01, .110, .06)):
        y0 = .112
        rows.append([(-w, y0, z), (-w * .8, y0 + d, z), (w * .8, y0 + d, z), (w, y0, z)])
    m.grid(A(rows), 'M_ClothTrim', True, None, A([[col * q] * 4 for q in (1.15, 1, .95, .6)]))
    m.ngon(rows[0], 'M_ClothTrim', col * 1.1, (0, 0, 1))
    m.box((0, .112 + .108, 1.10), (.16, .030, .11), 'M_ClothTrim', col * 1.35, skip='yz')
    m.W[b:] = [{'Chest': .75, 'Spine': .25}] * (len(m.V) - b)
    for s in (() if sp.get('dupatta') else (1, -1)):             # straps run under the scarf
        pts = [(.112, cl.front_y(P, zs, s * .112, z) - .012, z) for z in (1.10, 1.255, 1.335, 1.395)] + [(.105, -.030, 1.458), (.10, .070, 1.452), (.10, .13, 1.36)]
        rows = [[(s * (x + dx), y, z + .004) for dx in (-.018, .018)] for x, y, z in pts]
        m.grid(A(rows), 'M_ClothTrim', False, None, col * .7, w=[[w_trunk(p) for p in r] for r in rows], out=(s * .10, .02, 1.25))


def build_uniform_front(m, sp, zs, P):
    for s in (1, -1):
        cl.build_pocket(m, sp, zs, P, s * .045, s * .115, 1.315, 1.235, '#22305a', 'M_ClothTrim')
    y = cl.front_y(P, zs, -.08, 1.335) - .007
    m.ngon([(x, y, z) for x, z in ((-.106, 1.331), (-.054, 1.331), (-.054, 1.345), (-.106, 1.345))], 'M_ClothTrim', '#d8d2bd', (0, -1, 0), w={'Chest': 1})


def cover(sp):
    """Combined field of the layers that hide the trunk, or None."""
    fs = []
    if sp.get('vest'):
        fs.append(cl.waistcoat_field(sp))
    if sp.get('ajrak'):
        fs.append(cl.ajrak_field(sp))
    if sp.get('apron'):
        fs.append(apron_field)
    return (lambda p: max(f(p) for f in fs)) if fs else None


def build_body(sp):
    m = Mesh()
    build_head(m, sp)
    cl.build_shalwar(m, sp)
    zs, P, sh = cl.build_trunk(m, sp, cover(sp))
    if sp['cut'] == 'shirt':
        cl.build_trouser_top(m, sp)
    if not sp.get('dupatta'):
        cl.build_collar(m, sp)
        if not (sp.get('tie') or sp.get('vest') or sp.get('ajrak')):
            cl.build_placket(m, sp, zs, P)
    if sp.get('pocket'):
        cl.build_pocket(m, sp, zs, P)
    if sp.get('vest'):
        cl.build_waistcoat(m, sp, zs, P, sh)
    if sp.get('ajrak'):
        cl.build_ajrak(m, sp, zs, P, sh)
    if sp.get('apron'):
        cl.cloth_shell(m, P, zs, sh, apron_field, lambda p: .010, 'M_ClothTrim', sp['apron'], (.55, 1.16), soft=.01, hem=lambda p: .62)
    if sp.get('tie'):
        build_tie(m, sp, zs, P)
    if sp.get('epaulette'):
        build_uniform_front(m, sp, zs, P)
    if sp.get('bag'):
        build_bag(m, sp, zs, P)
    if sp.get('dupatta'):
        cl.build_dupatta(m, sp, zs, P)
    for key, fn in (('topi', hw.topi), ('skullcap', hw.skullcap), ('turban', hw.turban), ('cap', hw.police_cap)):
        if sp.get(key):
            fn(m, sp)
    for side in 'LR':
        limbs.build_hand(m, sp, side)
        limbs.build_foot(m, sp, side)
    for i, mat in enumerate(m.M):
        if mat in BASE_PARTS:
            m.M[i] = 'M_CharBase'
            m.U[i] = [(0.0, 0.0)] * len(m.U[i])
    return m
