"""The 17 characters. Every person is invented; colours follow docs/REFERENCE_NOTES.md."""


def under_cap(phi, z):
    return z < .172 + (.016 if phi < 45 else -.004)


def under_turban(phi, z):
    return z < .168


def under_scarf(phi, z):
    return z < .205 and (phi < 80 or z < -.0)


def under_flat(phi, z):
    return z < .166


FLAT = dict(scalp_hidden=under_flat, hair_cut=lambda z: z < .175)
CAP = dict(scalp_hidden=under_cap, hair_cut=lambda z: z < .175)
TURBAN = dict(scalp_hidden=under_turban, hair_cut=lambda z: z < .16)
BASE = dict(height=1.74, cut='man', skin='#9a6a4a', hair='#2c221c', hair_style='short', cloth_col='#ffffff', tint='#cfc6b4', strap='#4a2c18', face={})
CAST = {
    'player': dict(height=1.76, seed=11, skin='#a5734f', hair_style='crop', hair_vol=.017, stubble=.22, tint='#d9cba9', vest='#343d55',
                   strap='#3a2114', brow_t=1.1, face=dict(jaw=.99, chin=1.15)),
    'man_a': dict(height=1.72, seed=12, skin='#8f5f41', moustache='short', stubble=.2, tint='#7f94a3', pocket=True, face=dict(width=1.02, nose=1.08, nose_w=1.1)),
    'man_b': dict(height=1.77, seed=13, skin='#a06f4d', beard='short', moustache='short', tint='#e4e0d6', vest='#5a4433', vest_open=.05, belly=.022, face=dict(width=1.03, gaunt=.4)),
    'man_cap': dict(height=1.70, seed=14, skin='#8a5b3e', moustache='long', stubble=.22, tint='#efe9dc', topi=('#9c1f24', '#e8b33a', '#f0e7d2', '#1c1a22'), pocket=True, belly=.03,
                    face=dict(width=1.03, nose=1.05), **CAP),
    'man_ajrak': dict(height=1.75, seed=15, skin='#94643f', beard='short', moustache='short', tint='#d8d2c4', ajrak='both', topi=('#1f3f7a', '#c8342e', '#f2ead8', '#15151f'),
                      face=dict(nose=1.1, gaunt=1.3), **CAP),
    'elder': dict(height=1.66, seed=16, skin='#8b5e43', hair='#bdb7ad', brow_col='#a39c92', beard='long', beard_col='#d8d3c9', moustache='long', tint='#f0ede4', ajrak='left', turban='#e6e0d2',
                  brow_t=1.35, face=dict(gaunt=2.0, cheek=1.25, nose=1.12, nose_w=1.12, lips=.7, width=.98), **TURBAN),
    'woman_a': dict(height=1.62, seed=17, cut='woman', skin='#a87755', tint='#2f7f86', dupatta='#1d6a73', dup_band='#d2a53c', hem_col='#d2a53c', leg_col='#e8dfcb', leg_mat='M_ClothTrim'),
    'woman_b': dict(height=1.59, seed=18, cut='woman', skin='#8e6044', hair='#2e2219', tint='#8c2f4a', dupatta='#ffffff', dup_mat='M_Ajrak', hem_col='#23264a', leg_col='#23264a', leg_mat='M_ClothTrim'),
    'vendor': dict(height=1.69, seed=19, skin='#865739', moustache='short', stubble=.28, tint='#8d8a6e', skullcap='#ece6d8', sleeve='rolled', apron='#6d4a34', belly=.028,
                   face=dict(width=1.04, nose=1.02, cheek=1.2), **FLAT),
    'farmer': dict(height=1.71, seed=20, skin='#7c4f33', beard='short', beard_col='#3a332d', moustache='long', tint='#a3957c', vest='#4b3b2e', vest_open=.03, turban='#7a6552', sleeve='rolled', temple_grey=.6,
                   strap='#2f2118', face=dict(gaunt=2.0, cheek=1.2, nose=1.1), **TURBAN),
    'student_m': dict(height=1.66, seed=21, cut='shirt', legs='trousers', skin='#a37150', hair_style='crop', cloth_mat='M_ClothTrim', cloth_col='#dfe6ee', leg_mat='M_ClothTrim', leg_col='#5b6068', shoes='#141212', tie='#1f2f5c', bag='#26365e',
                      face=dict(width=.97, jaw=.95, brow=.6, gaunt=.4, nose=.92)),
    'student_f': dict(height=1.57, seed=22, cut='woman', skin='#ab7b58', hair='#29201b', cloth_mat='M_ClothTrim', cloth_col='#6f93b8', leg_mat='M_ClothTrim', leg_col='#eeeae0', dupatta='#f1eee6', shoes='#161414', bag='#7a2738', face=dict(width=.97)),
    'police': dict(height=1.78, seed=23, cut='shirt', legs='trousers', skin='#94643f', moustache='short', cloth_mat='M_ClothTrim', cloth_col='#2b3a5e', leg_mat='M_ClothTrim', leg_col='#a08a5f', shoes='#120f0e', cap=True, epaulette=True,
                   face=dict(width=1.01, chin=1.2), **FLAT),
    'man_young': dict(height=1.75, seed=24, cut='shirt', legs='trousers', skin='#9c6a48', hair_style='crop', hair_vol=.021, stubble=.3, cloth_col='#ffffff', sleeve='rolled', leg_mat='M_ClothTrim', leg_col='#33415c', shoes='#d8d4ca',
                      tint='#8fa0a8', face=dict(width=.98, jaw=.98, gaunt=.6, nose=1.02)),
    'labourer': dict(height=1.70, seed=25, skin='#74492f', moustache='long', stubble=.32, tint='#9a8f7c', turban='#a8322a', sleeve='rolled', temple_grey=.25, strap='#2f2118',
                     face=dict(gaunt=1.8, cheek=1.2, nose=1.06, nose_w=1.1), **TURBAN),
    'woman_abaya': dict(height=1.61, seed=26, cut='woman', skin='#a5734f', cloth_mat='M_ClothTrim', cloth_col='#1b1a1f', dupatta='#19181c', dup_band='#3c3a44', hem_col='#3c3a44', leg_col='#1b1a1f', leg_mat='M_ClothTrim', shoes='#161414'),
    'woman_elder': dict(height=1.54, seed=27, cut='woman', skin='#86593f', hair='#b9b3a9', tint='#b9a78c', dupatta='#eae4d6', dup_band='#a89878', leg_col='#d8cfbc', leg_mat='M_ClothTrim',
                        face=dict(gaunt=1.6, cheek=1.2, lips=.8, nose=.98)),
}
FEMALE_FACE = dict(width=.96, jaw=.80, nose=.80, nose_w=.82, brow=.1, chin=.6, lips=1.3, gaunt=.1, neck=.88)


def spec(cid):
    s = {**BASE, **CAST[cid], 'id': cid}
    if s['cut'] == 'woman':
        s['face'] = {**FEMALE_FACE, **s['face']}
        s.update(kohl=True, lip='#9c4a48', brow_t=.62, ears=False, scalp_hidden=under_scarf, hair_style='woman', hair_cut=lambda z: z > .06, fold=.014, sleeve_r=.88, collar_w=.93, hand=.9, buttons=False, hair_vol=.007)
    return s
