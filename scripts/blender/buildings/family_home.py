"""The family home as it is seen from the lane: gate and doors are locked and nothing of the inside is modelled. Lot 8 x 17, sizes estimated.

Left out on purpose: the rooms, people, name plate, lettering on the balcony and personal things.
"""
from meshlib import Builder, shade
from parts import tank

P, C, WD, M, PL, D = "M_Plaster", "M_Concrete", "M_Wood", "M_Metal", "M_Plastic", "M_Dark"
PAINT = "M_Plastic"   # smooth clean paint; M_Plaster shows fallen plaster
DOOR, GATE, GREY, CLAD = "#ffc98c", "#8e2a1c", "#8f979c", "#e9e6dc"
# Door sill, top of the ground floor, floor above, roof; street wall and back.
F1, TOP, SLAB, ROOF = .2, 3.5, 3.9, 7.9
Y0, YE = .9, 17.0


def lattice(b, x0, x1, z0, z1, y, n=2):
    """Window with wooden leaves and the angular steel pattern of the house."""
    b.box(x0, y + .02, z0, x1, y + .03, z1, "M_Glass", 1.0, skip="lrtd")
    w = (x1 - x0) / n
    for i in range(n):
        a, e = x0 + w * i, x0 + w * (i + 1)
        for p, q, u, v in ((a, a + .06, z0, z1), (e - .06, e, z0, z1), (a, e, z0, z0 + .06), (a, e, z1 - .06, z1)):
            b.box(p, y - .02, u, q, y + .07, v, WD, "#a8542f", skip="")
        for k in range(1, 4):
            for yy in (y - .005, y + .05):
                b.box(a + w * k / 4 - .01, yy, z0, a + w * k / 4 + .01, yy + .012, z1, M, "#3a4640", skip="td")
        for k in range(1, 5):
            zz = z0 + (z1 - z0) * k / 5
            b.box(a, y - .005, zz - .01, e, y + .062, zz + .01, M, "#3a4640", skip="lr")


def gate(b):
    """Red steel gate with nested panels, both leaves shut."""
    def panel(w):
        b.box(0, -.04, 0, w, .04, 2.42, PL, GATE, skip="d")
        for s in (-1, 1):
            for i in range(4):
                k = .14 + .06 * i
                for x0, z0, x1, z1 in ((k, k, k + .025, 2.42 - k), (w - k - .025, k, w - k, 2.42 - k), (k, k, w - k, k + .025), (k, 2.42 - k - .025, w - k, 2.42 - k)):
                    b.box(x0, s * .05 - .012, z0, x1, s * .05 + .012, z1, PL, shade(GATE, 1.35), skip="")
            for i in range(9):
                z = .5 + .165 * i
                b.box(.42, s * .045 - .008, z, w - .42, s * .045 + .008, z + .03, PL, shade(GATE, .35), skip="lr")
    with b.at(2.32, Y0 + .02, F1 + .01):
        panel(1.46)
    with b.at(.92, Y0 + .02, F1 + .01):
        panel(1.38)
    b.box(2.29, Y0 - .06, F1, 2.33, Y0, 2.6, PL, shade(GATE, .8), skip="bd")
    for x in (2.2, 2.42):   # pull handles, and the padlock between them
        b.box(x - .02, Y0 - .09, 1.05, x + .02, Y0 - .05, 1.45, M, .8, skip="b")
    b.box(2.2, Y0 - .1, 1.2, 2.42, Y0 - .08, 1.225, M, .5, skip="b")
    b.box(2.27, Y0 - .13, 1.1, 2.35, Y0 - .08, 1.2, M, "#c9a24a", skip="")


def closed(b):
    """What stands behind bars and gate, and one body for the whole house: nobody gets in and nothing shows through."""
    b.box(-4, Y0 + .12, 0, 4, Y0 + .16, SLAB, D, 1.0, skip="lrbtd")
    b.box(-3.2, Y0 + .1, 1.25, -1.8, Y0 + .115, 2.5, "M_Fabric", "#8a9488", skip="lrbtd")
    b.box(3.8, Y0 - .01, F1, 4, Y0, TOP, C, "#6b7178", skip="lrbtd")
    lattice(b, -3.2, -1.8, 1.25, 2.5, Y0 + .02)
    b.solid(-4, Y0, 4, YE, ROOF)


def street_front(b):
    """Ground floor as seen from the lane: brown ribbed wall, barred door, slate piers, canopy and marble steps."""
    for x0, x1, z0, z1 in ((-4, -3.2, F1, TOP), (-1.8, -1.05, F1, TOP), (-3.2, -1.8, F1, 1.25), (-3.2, -1.8, 2.5, TOP), (-1.05, -.15, 2.55, TOP), (-.15, 0, F1, TOP)):
        b.box(x0, Y0 - .01, z0, x1, Y0, z1, PAINT, "#a5805f", skip="lrbtd")
    for i in range(30):
        z = F1 + .1 + .105 * i
        for x0, x1 in ((-4, -3.28), (-1.72, -1.13)) if 1.17 < z < 2.58 else ((-4, -1.13), ) if z < 2.63 else ((-4, 0), ):
            b.box(x0, Y0 - .022, z, x1, Y0 - .01, z + .025, PAINT, "#5e4431", skip="lrbd")
    for i in range(8):   # barred door in front of wooden leaves
        x = -1.03 + .125 * i
        b.box(x, Y0 - .03, F1, x + .02, Y0 - .01, 2.55, M, "#7a2a1c", skip="bd")
    for z in (.7, 1.45, 1.52, 2.1):
        b.box(-1.05, Y0 - .035, z, -.15, Y0 - .012, z + .03, M, "#7a2a1c", skip="lrb")
    b.box(-1.05, Y0 + .06, F1, -.15, Y0 + .1, 2.55, WD, "#b05a30", skip="lrtd")
    for i in range(15):   # slate courses, some with a light seam
        z = F1 + .17 * i
        for x0, x1, y in ((.0, .42, Y0 - .1), (.45, .9, Y0 - .06)):
            b.box(x0, y, z, x1, Y0, z + .165, C, ("#6b7178", "#59606a", "#7b8086", "#b99a80")[(i * 3 + (x0 > .2)) % 11 % 4 if i % 5 else 3], skip="bd")
    b.box(.42, Y0 - .04, F1, .45, Y0, 2.85, C, "#3a3f45", skip="lrbtd")
    with b.both():
        b.box(-1.2, .1, 2.85, 4, Y0, 3.0, C, "#d6d3cb", skip="b")
    b.box(-.0, Y0 - .01, 3.0, 4, Y0, TOP, D, 1.0, skip="lrbtd")
    for i in range(26):
        b.box(.1 + .15 * i, Y0 - .03, 3.05, .115 + .15 * i, Y0 - .012, TOP, M, "#4a3a34", skip="btd")
    b.box(-4, Y0 - .06, TOP, 4, Y0, SLAB, "M_BrickRed", "#5a4a44", skip="btlr")
    for i, (y, z) in enumerate(((-.3, .07), (.1, .14), (.5, F1))):
        b.box(-1.2, y, 0, 4, Y0, z, "M_Marble", "#f2efe8", skip="bd")
        b.solid(-1.2, y, 4, Y0, z)
    b.box(-4, .5, 0, -1.2, Y0, .42, "M_Marble", "#e2ddd2", skip="bd")
    b.solid(-4, .5, -1.2, Y0, .42)


def upper_front(b):
    """The floor above, closed: striped cladding with framed windows, balcony with bars and slanted fins, parapet."""
    with b.both():
        b.box(-4, 0, SLAB, .5, .3, 8.7, PAINT, CLAD, skip="d")
        b.box(-4, 0, SLAB, 4, Y0 + .1, SLAB + .01, PAINT, "#c9c5bc", skip="lrfbt")
        b.box(.5, 0, SLAB, 4, .15, 4.95, PAINT, "#e2e4e6", skip="d")
        b.box(.5, 0, 6.8, 4, .15, 7.7, PAINT, "#efe8d8", skip="")
        b.box(.5, 1.5, 4.0, 4, 1.6, 6.8, P, "#8c8480", skip="lrbtd")
    b.box(.5, .15, 4.0, 4, 1.5, 4.05, C, 1.0, skip="lrfbd")
    b.box(.5, .15, 6.75, 4, 1.5, 6.8, PAINT, .8, skip="lrfbt")
    for i in range(31):
        b.box(-3.75, -.008, 4.35 + .14 * i, .5, 0, 4.375 + .14 * i, D, 1.0, skip="lrbtd")
    b.box(-4, -.06, SLAB, -3.72, 0, 8.7, PAINT, GREY, skip="b")
    b.box(-4, -.06, 8.55, .5, 0, 8.75, PAINT, GREY, skip="b")
    b.box(-3.72, -.06, SLAB, -1.6, 0, 4.25, PAINT, GREY, skip="b")
    for i in range(8):
        b.box(-3.92, -.066, 4.5 + .52 * i, -3.8, -.06, 4.62 + .52 * i, PAINT, 1.0, skip="lrbtd")
    for i in range(4):
        b.box(-3.5 + .52 * i, -.066, 4.02, -3.38 + .52 * i, -.06, 4.14, PAINT, 1.0, skip="lrbtd")
    for x in (-3.2, -1.05):
        for k, z in enumerate((4.6, 5.95, 7.3)):
            for p, q, u, v in ((x, x + 1.1, z, z + .12), (x, x + 1.1, z + .68, z + .8), (x, x + .12, z + .12, z + .68), (x + .98, x + 1.1, z + .12, z + .68)):
                b.box(p, -.07, u, q, 0, v, PAINT, GREY, skip="b")
            if k == 1:
                b.box(x + .12, -.02, z + .12, x + .98, -.01, z + .68, WD, "#d8a468", skip="lrbtd")
    b.prism([(.5, 0), (2.2, 0), (2.2, .15), (.5, .15)], 4.95, 5.12, PAINT, "#e2e4e6")
    for x0, z, n in ((2.5, 4.3, 3), (1.7, 7.0, 3)):   # black slits
        for i in range(n):
            b.box(x0 + .12 * i, -.012, z + .2 * i, x0 + 1.05, 0, z + .08 + .2 * i, D, 1.0, skip="lrb")
    for i in range(17):
        b.box(.55 + .125 * i, .06, 4.95, .57 + .125 * i, .08, 6.8, M, "#5a4a46", skip="btd")
    for z in (5.35, 6.0, 6.6):
        b.box(.5, .05, z, 2.65, .08, z + .03, M, "#5a4a46", skip="lrb")
    for i in range(4):
        b.cyl((2.85 + .3 * i, .07, 4.95), (2.72 + .3 * i, .07, 6.8), .075, PAINT, GREY, 6, caps="")
    b.box(2.95, -.05, 7.7, 4, .15, 8.9, PAINT, "#efe0c4", skip="d")
    b.box(3.15, -.06, 7.85, 3.8, -.05, 8.75, D, "#8a7a60", skip="lrbtd")
    b.box(.5, .02, 7.7, 2.95, .12, 8.5, PAINT, GREY, skip="d")
    for i in range(4):
        b.box(.75 + .5 * i, .008, 8.12, .95 + .5 * i, .02, 8.32, "M_Glass", 1.0, skip="lrbtd")


def shell(b):
    """Outer sides, back and roof in both levels; the simple model also gets a flat street front."""
    with b.both():
        for y0, z0, z1 in ((Y0, 0, SLAB), (.15, SLAB, 8.4)):
            b.box(-4, y0, z0, 4, YE, z1, P, "#d9d2c3", skip="fbtd")
        b.box(-4, Y0, 0, 4, YE, 8.4, P, "#d9d2c3", skip="lrftd")
        b.face([(-4, .15, ROOF), (4, .15, ROOF), (4, YE, ROOF), (-4, YE, ROOF)], "M_Roof")
        for box, skip in (((-4, .3, ROOF, -3.85, YE, 8.4), "dlf"), ((3.85, .15, ROOF, 4, YE, 8.4), "drf"), ((-3.85, 16.85, ROOF, 3.85, YE, 8.4), "dblr")):
            b.box(*box, P, "#c9c2b3", skip=skip)
    tank(b, -2.2, 12, ROOF)
    with b.lod1():
        b.box(-4, Y0, 0, 0, Y0 + .1, SLAB, P, "#a5805f", skip="lrbtd")
        b.box(0, Y0, 0, .9, Y0 + .1, SLAB, C, "#6b7178", skip="lrbtd")
        b.box(.9, Y0, 0, 4, Y0 + .1, SLAB, P, "#6a4a3c", skip="lrbtd")
        b.box(.9, Y0 - .03, F1, 3.8, Y0, 2.75, M, GATE, skip="lrbtd")
        b.box(-3.2, Y0 - .03, 1.25, -1.8, Y0, 2.5, "M_Glass", 1.0, skip="lrbtd")
        b.box(-1.05, Y0 - .03, F1, -.15, Y0, 2.55, WD, "#b05a30", skip="lrbtd")
        b.box(-1.2, -.3, 0, 4, Y0, F1, "M_Marble", "#f2efe8", skip="bd")
        b.box(.5, .06, 5.0, 2.65, .08, 6.8, M, "#5a4a46", skip="lrbtd")


def family_house():
    b = Builder(304)
    for part in (closed, gate, street_front, upper_front, shell):
        part(b)
    b.marker("Light", 2.3, .4, 2.8)
    return b
