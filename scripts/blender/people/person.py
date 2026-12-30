"""Who the realistic people are. `targets` are shape settings of the free model, 0 to 1: every face is invented."""
PEOPLE = {
    'player': dict(
        height=1.76, seed=11, cut='man', sleeve='long', suit='SuitMan', skin='SkinPlayer',
        macro=dict(gender=1.0, age=.5, muscle=.58, weight=.47, proportions=.62, height=.5, cupsize=.5, firmness=.5, race=dict(asian=.22, caucasian=.60, african=.18)),
        targets={'nose-scale-depth-incr': .25, 'nose-hump-incr': .30, 'nose-width2-incr': .25, 'chin-prominent-incr': .25, 'chin-jaw-drop-incr': .1, 'mouth-lowerlip-volume-incr': .3, 'mouth-scale-horiz-incr': .15,
                 'mouth-angles-up': .25, 'l-cheek-bones-incr': .3, 'r-cheek-bones-incr': .3, 'head-oval': .3, 'l-eye-scale-incr': .15, 'r-eye-scale-incr': .15, 'neck-scale-horiz-incr': .15},
        parts=dict(hair='hair/short02/short02.mhclo', brow='eyebrows/eyebrow004/eyebrow004.mhclo', lash='eyelashes/eyelashes01/eyelashes01.mhclo', eyes='eyes/low-poly/low-poly.mhclo'),
        pose=dict(curl=dict(index=(18, 24, 14), middle=(24, 28, 16), ring=(28, 30, 18), pinky=(30, 30, 18), thumb=(14, 22, 20))),
        vest=True,
        paint=dict(light='skins/young_caucasian_male2/young_lightskinned_male_diffuse2.png', dark='skins/young_african_male/young_darkskinned_male_diffuse.png', tone=.44, stubble=.42, vest='#343d55', leather='#3a2114', sole='#2b1c12'),
    ),
}

CURL = PEOPLE['player']['pose']
BROW = 'eyebrows/eyebrow{0:03d}/eyebrow{0:03d}.mhclo'
MAN = dict(gender=1.0, age=.5, muscle=.52, weight=.47, proportions=.55, height=.5, cupsize=.5, firmness=.5)
WOMAN = dict(gender=0.0, age=.5, muscle=.42, weight=.47, proportions=.55, height=.5, cupsize=.42, firmness=.6)
RACE = dict(asian=.22, caucasian=.60, african=.18)

#: Clothes are cut and draped once per family; each person of it only colours them. `paint` as for a person.
FAMILIES = {
    'player': dict(members=('player', 'man_b', 'farmer')),
    'man': dict(members=('man_a', 'man_cap', 'man_ajrak', 'elder', 'vendor', 'labourer'), suit='SuitKameez', base=dict(MAN, race=RACE), cut='man', seed=31),
    'woman': dict(members=('woman_a', 'woman_b', 'student_f', 'woman_abaya', 'woman_elder'), suit='SuitWoman', base=dict(WOMAN, race=RACE), cut='woman', seed=32, hem=.47, buttons=False),
    'shirt': dict(members=('student_m', 'police', 'man_young'), suit='SuitShirt', base=dict(MAN, race=RACE), cut='shirt', legs='trousers', seed=33, hem=.948),
}


def face(age=.5, weight=.47, african=.18, asian=.22, eyebrows_angle_up=.12, mouth_angles_up=.3, **targets):
    """Age and origin mix of a head, and shape settings: `nose_hump_incr` stands for nose-hump-incr."""
    return dict(macro=dict(age=age, weight=weight, race=dict(asian=asian, african=african, caucasian=round(1 - asian - african, 3))), targets={k.replace('_', '-'): v for k, v in dict(targets, eyebrows_angle_up=eyebrows_angle_up, mouth_angles_up=mouth_angles_up).items()})


#: The people of the town. slot: which quarter of which skin picture. tone: 0 light to 1 dark. Heights, colours and what they carry stay in characters/cast.py.
CROWD = {
    'man_a': dict(slot=('A', 0), brow=4, hair='short02', tone=.50, stubble=.45, moustache=.8, **face(.55, .55, nose_scale_depth_incr=.3, nose_width2_incr=.4, head_square=.3)),
    'man_b': dict(slot=('A', 1), brow=6, hair='short04', tone=.46, beard='short', moustache=1, **face(.58, .62, nose_hump_incr=.35, head_rectangular=.4, chin_width_incr=.3)),
    'man_cap': dict(slot=('A', 2), brow=4, hair='short02', tone=.54, stubble=.45, moustache=1.3, wear='cap', **face(.60, .68, head_round=.5, nose_width2_incr=.4)),
    'man_ajrak': dict(slot=('A', 3), brow=7, hair='short04', tone=.54, beard='short', moustache=1, wear='cap', **face(.56, .40, nose_hump_incr=.6, head_oval=.5, nose_scale_depth_incr=.4)),
    'elder': dict(slot=('B', 0), brow=6, tone=.56, beard='long', moustache=1.2, wear='turban', old=True, grey=.85, **face(.92, .38, nose_hump_incr=.5, nose_scale_vert_incr=.3, head_oval=.4)),
    'vendor': dict(slot=('B', 1), brow=4, hair='short02', tone=.54, stubble=.6, moustache=1, wear='cap', **face(.62, .72, head_round=.6, nose_width2_incr=.5, african=.25)),
    'farmer': dict(slot=('B', 2), brow=7, tone=.62, beard='short', moustache=1.3, wear='turban', middle=True, grey=.35, **face(.74, .40, nose_hump_incr=.4, l_cheek_bones_incr=.6, r_cheek_bones_incr=.6)),
    'labourer': dict(slot=('B', 3), brow=6, tone=.68, stubble=.7, moustache=1.3, wear='turban', middle=True, grey=.2, **face(.68, .36, nose_width2_incr=.4, african=.28, head_diamond=.4)),
    'woman_a': dict(slot=('C', 0), brow=2, tone=.40, wear='scarf', **face(.5, .47, head_oval=.6, mouth_upperlip_volume_incr=.3)),
    'woman_b': dict(slot=('C', 1), brow=3, tone=.56, wear='scarf', **face(.58, .60, head_round=.5, nose_width2_incr=.25)),
    'student_f': dict(slot=('C', 2), brow=2, tone=.36, wear='scarf', **face(.42, .44, head_oval=.4)),
    'woman_abaya': dict(slot=('C', 3), brow=3, tone=.42, wear='scarf', **face(.55, .50, head_oval=.5, nose_hump_incr=.2)),
    'woman_elder': dict(slot=('D', 0), brow=2, tone=.44, wear='scarf', old=True, grey=.8, **face(.92, .52, nose_scale_vert_incr=.2, head_round=.3)),
    'student_m': dict(slot=('D', 1), brow=4, hair='short02', tone=.46, stubble=.12, moustache=.25, **face(.42, .42, head_oval=.4)),
    'police': dict(slot=('D', 2), brow=6, hair='short04', tone=.54, stubble=.3, moustache=1.1, wear='flat', **face(.58, .55, head_square=.5, chin_prominent_incr=.4)),
    'man_young': dict(slot=('D', 3), brow=4, hair='short02', tone=.50, stubble=.6, moustache=.5, **face(.48, .45, head_diamond=.3, nose_hump_incr=.25)),
}
