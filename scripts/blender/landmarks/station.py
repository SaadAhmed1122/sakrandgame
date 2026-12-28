"""LANDMARK_SakrandJunction: ochre brick station of 1939, platform, waiting shed and a dead track stub."""
import math

from core import WHITE, Builder
from forms import Op, band, balustrade, lo_arch, panel, text, wall
from sitework import bench, jitter, lamp, mast, run_wall, tuft, window

NAME, LOT, MAX = "LANDMARK_SakrandJunction", (46, 30), (14_000, 1_500)
BO, BR, PIL, ARCH = "M_BrickOchre", "M_Brick", "#b3a294", "#b9aca0"       # field, darker painted pilasters, arch brick
BOARD, INK = "#cfccc2", "#17171a"
Y0, Y1, HW, HM = 1.4, 13.6, 13.4, 5.2                      # building depth range, half width, wing height
CW, HC = 4.4, 7.3                                          # centre bay half width and height
YP, YT = 20.4, 24.2                                        # platform edge, track centre


def pilaster(b, x, z1, w=.5, y=0., d=.12, z0=0.):
    b.box(x - w / 2, y - d, z0, x + w / 2, y, z1, BR, PIL, skip="kb")


def coping(b, x0, x1, z, y0=-.14, y1=.3):
    b.box(x0, y0, z, x1, y1, z + .16, BR, "#cdc3b4", skip="")
    b.box(x0, y0 + .05, z - .2, x1, y1, z, BR, PIL, skip="k")


def centre_bay(b, y):
    """The bay of the photograph: board, date plaque, recessed panels and a segmental brick arch."""
    with b.at(0, y):
        o = Op(0, 3.0, 0, 2.55, .75, "seg", walk=True)
        wall(b, -CW, CW, 0, HC, BO, t=.5, ops=[o], back=("M_PlasterWhite", "#d8cfa8"))
        for k in (0, 1):                                   # two rings of voussoirs
            band(b, o, 0, .02 + .27 * k, .27 + .27 * k, .07 + .03 * k, BR, ARCH if k else "#cfc4b8", arch_only=True)
        for x in (-CW + .3, -2.75, 2.75, CW - .3):
            pilaster(b, x, 5.05)
        b.box(-CW, -.14, 5.05, CW, 0, 5.3, BR, PIL, skip="k")
        for x in (-2.25, 2.25):                            # inner frame of the panel over the arch
            pilaster(b, x, 4.8, .22, d=.07, z0=2.6)
        b.box(-2.36, -.07, 4.6, 2.36, 0, 4.82, BR, PIL, skip="k")
        cut = .22
        P = [(-3.9, 5.62), (-3.9 + cut, 5.5), (3.9 - cut, 5.5), (3.9, 5.62), (3.9, 6.33), (3.9 - cut, 6.45), (-3.9 + cut, 6.45), (-3.9, 6.33)]
        V = [(x, -.09, z) for x, z in P] + [(x, 0, z) for x, z in P]
        b.add(V, [tuple(range(8))] + [((k + 1) % 8, k, k + 8, (k + 1) % 8 + 8) for k in range(8)], "M_PlasterWhite", BOARD)
        e = text(b, "SAKRAND J", -2.3, -.09, 5.7, .60, INK, .03, align="LEFT", bold=.03, sides=True, space=1.1, wide=1.12) + .06
        text(b, "N", e, -.09, 5.94, .34, INK, .03, align="LEFT", bold=.03)
        for i in range(3):
            b.box(e + .03 + .11 * i, -.115, 5.76, e + .09 + .11 * i, -.09, 5.82, "M_Lettering", INK, skip="k")
        b.box(-.62, -.05, 3.92, .62, 0, 4.56, "M_PlasterWhite", BOARD, skip="k")
        text(b, "1939", 0, -.05, 4.07, .34, INK, .02, bold=.025)
        coping(b, -CW - .1, CW + .1, HC)


def wing_front(b, x0, x1, y, deg=0.):
    """Three bays of doors and windows between pilasters."""
    with b.at((x0 + x1) / 2, y, 0, deg):
        hl = (x1 - x0) / 2
        p = 2 * hl / 3
        ops = [Op(-hl + p * (i + .5), 1.25, .95 if i != 1 else 0, 2.35, .32, "seg", n=6) for i in range(3)]
        wall(b, -hl, hl, 0, HM, BO, t=.35, ops=ops, ends=False)
        for i, o in enumerate(ops):
            band(b, o, 0, 0, .28, .06, BR, ARCH, arch_only=True)
            if i == 1:
                panel(b, o, .22, "M_Wood", "#8f8a5e")
                b.box(o.cx - .03, .17, 0, o.cx + .03, .22, 2.4, "M_Wood", "#5d5a3a", skip="kb")
                for s in (-1, 1):
                    for z in (.3, 1.3):
                        b.box(o.cx + s * .31 - .22, .18, z, o.cx + s * .31 + .22, .22, z + .8, "M_Wood", "#a8a271", skip="kb")
            else:
                panel(b, o, .24, "M_Dark")
                for k in range(6):
                    b.box(o.cx - .56 + .22 * k, .16, .95, o.cx - .53 + .22 * k, .19, 2.62, "M_Metal", "#3a3d3f", skip="ktb")
                b.box(o.cx - .75, -.12, .83, o.cx + .75, 0, .95, "M_Concrete", skip="k")
        for i in range(4):
            pilaster(b, min(max(-hl + p * i, -hl + .25), hl - .25), HM - .5)
        b.box(-hl, -.14, HM - .55, hl, 0, HM - .32, BR, PIL, skip="k")
        coping(b, -hl, hl, HM)
        b.box(-hl, -.06, 0, hl, 0, .5, "M_Concrete", "#b9ad97", skip="kb")


def building(b):
    b.part("Building")
    centre_bay(b, Y0 - .5)
    wing_front(b, -HW, -CW, Y0)
    wing_front(b, CW, HW, Y0)
    for s in (-1, 1):
        with b.at(s * HW, (Y0 + Y1) / 2, 0, 90 * s):
            hl = (Y1 - Y0) / 2
            wall(b, -hl, hl, 0, HM, BO, t=.35, hit=False)
            for q in (-3.4, 0, 3.4):
                window(b, q, 1.2, 1.1, 1.6, frame="#b3a294", mat=BR, glass="M_Dark")
            for q in (-hl + .25, -1.7, 1.7, hl - .25):
                pilaster(b, q, HM - .5)
            coping(b, -hl, hl, HM)
        b.quad(*[(s * CW, y, z) for y, z in ((Y0, HM - .2), (Y1, HM - .2), (Y1, HC), (Y0, HC))][::(1 if s > 0 else -1)], BR, PIL)
        x0, x1 = sorted((s * CW, s * HW))
        b.quad((x0, Y0, HM - .15), (x1, Y0, HM - .15), (x1, Y1, HM - .15), (x0, Y1, HM - .15), "M_Roof")
        x0, x1 = sorted((s * 1.9, s * HW))
        b.hit(x0, Y0, 0, x1, Y1, HM)
        # booking hall walls, with a ticket window
        q = [(s * 1.9, Y0, 0), (s * 1.9, Y1, 0), (s * 1.9, Y1, 3.6), (s * 1.9, Y0, 3.6)]
        b.quad(*(q if s < 0 else q[::-1]), "M_PlasterWhite", "#d8cfa8")
    b.box(1.82, 5.4, 1.1, 1.9, 6.6, 2.1, "M_Dark", skip="kb")
    b.box(1.5, 5.2, 1., 1.9, 6.8, 1.1, "M_Wood", "#b0805a", skip="")
    b.add([(-1.9, Y1, 3.6), (1.9, Y1, 3.6), (1.9, Y0, 3.6), (-1.9, Y0, 3.6)], [(0, 1, 2, 3)], "M_PlasterWhite", "#cfc7a8")
    b.quad((-CW, Y0 - .2, HC - .2), (CW, Y0 - .2, HC - .2), (CW, Y1, HC - .2), (-CW, Y1, HC - .2), "M_Roof")
    b.plane(-1.9, Y0 - .5, 1.9, Y1, .05, "M_Concrete")
    with b.at(0, Y1, 0, 180):                              # platform side
        o = Op(0, 3.0, 0, 2.55, .75, "seg", walk=True)
        wall(b, -CW, CW, 0, HC, BO, t=.35, ops=[o])
        band(b, o, 0, .02, .4, .07, BR, ARCH, arch_only=True)
        coping(b, -CW - .1, CW + .1, HC)
    wing_front(b, -HW, -CW, Y1, 180)
    wing_front(b, CW, HW, Y1, 180)
    for i in range(3):                                     # entrance steps
        b.box(-2.6 - .3 * i, .9 - .32 * (i + 1), 0, 2.6 + .3 * i, .9, .15 - .05 * i, "M_Concrete", "#c9c0ae")


def platform(b):
    b.part("Platform")
    b.box(-22.6, Y1, 0, 22.6, YP, .16, "M_Paving", "#d5cab5", skip="b")
    b.box(-22.6, YP - .45, .16, 22.6, YP, .2, "M_Concrete", "#e6e2d6", skip="bk")
    # veranda roof on iron posts
    for i in range(7):
        x = -12 + 4 * i
        b.box(x - .16, 16.9, .16, x + .16, 17.22, .9, BR, PIL, hit=True)
        b.cyl(x, 17.06, .9, 3.5, .07, "M_Metal", "#6d5140", n=6, cap=False)
        for s in (-1, 1):
            b.beam((x, 17.06, 2.9), (x + s * .7, 17.06, 3.5), .06, "M_Metal", "#6d5140")
        b.beam((x, Y1, 4.05), (x, 17.5, 3.5), .1, "M_Wood", "#8a6242")
    b.beam((-12.8, 17.06, 3.5), (12.8, 17.06, 3.5), .14, "M_Wood", "#8a6242", caps=True)
    q = [(-13.2, 17.9, 3.5), (13.2, 17.9, 3.5), (13.2, Y1, 4.15), (-13.2, Y1, 4.15)]
    b.quad(*[q[i] for i in (0, 3, 2, 1)][::-1], "M_MetalCorrugated", "#c98f6c")
    b.quad(*[(x, y, z - .05) for x, y, z in (q[0], q[3], q[2], q[1])], "M_MetalCorrugated", "#6b4c3a")
    n = 44                                                 # valance of pointed boards
    for i in range(n):
        x, p = -13.2 + 26.4 * i / n, 26.4 / n
        V = [(x, 17.92, 3.5), (x + p, 17.92, 3.5), (x + p, 17.92, 3.28), (x + p / 2, 17.92, 3.14), (x, 17.92, 3.28)]
        b.add(V, [(0, 1, 2, 3, 4)], "M_Wood", "#c9b083")
    for x in (-10, -6, 6, 10):
        bench(b, x, 14.5)
    for x in (-8, 8):
        b.light(x, 15.6, 3.4)
    for x in (-19.5, 21.):
        lamp(b, x, 18.4)
    shed(b, 14.9, 14.6, 20.6, 18.0)
    name_board(b, -18., 17.6)
    balustrade(b, -22.4, -14, Y1 + .2, .16, 1., BR, PIL, fill="M_Jali")
    run_wall(b, HW + .6, Y1, 22.5, Y1, 2., BO, WHITE, cap="#a9977c", pillar=BO)


def shed(b, x0, y0, x1, y1):
    """Small waiting shed with a rusty roof, open to the platform."""
    b.box(x0, y0, .16, x1, y0 + .2, 2.7, BO, "#e2d2b0", skip="b", hit=True)
    for x in (x0, x1 - .2):
        b.box(x, y0, .16, x + .2, y1 - .8, 2.7, BO, "#e2d2b0", skip="b", hit=True)
    for x in (x0 + .1, (x0 + x1) / 2, x1 - .1):
        b.cyl(x, y1 - .1, .16, 2.6, .06, "M_Metal", "#6d5140", n=6, cap=False)
    r = [(x0 - .3, y1 + .4, 2.55), (x1 + .3, y1 + .4, 2.55), (x1 + .3, y0 - .3, 3.05), (x0 - .3, y0 - .3, 3.05)]
    b.quad(*r[::1], "M_MetalRust")
    b.quad(*[(x, y, z - .06) for x, y, z in r[::-1]], "M_MetalRust", "#b09a8a")
    bench(b, (x0 + x1) / 2, y0 + .7, 3.6)


def name_board(b, x, y):
    """Yellow two-sided platform board."""
    for s in (-1, 1):
        b.box(x + s * 2.3 - .1, y - .08, .1, x + s * 2.3 + .1, y + .08, 3.4, "M_Concrete", hit=True)
    b.box(x - 2.2, y - .05, 1.3, x + 2.2, y + .05, 3.3, "M_PlasterWhite", "#e5b52c", skip="")
    for deg in (0, 180):
        with b.at(x, y, 0, deg):
            text(b, "SAKRAND JN", 0, -.05, 2.62, .38, INK, .02, bold=.02)
            text(b, "EST. 1939", 0, -.05, 1.62, .3, INK, .02, bold=.02)
            b.quad((-1.9, -.054, 2.3), (1.9, -.054, 2.3), (1.9, -.054, 2.34), (-1.9, -.054, 2.34), "M_Lettering", INK)


def track(b):
    """Short length of abandoned track with weeds, buffer stop and a semaphore."""
    b.part("Track")
    x0, x1 = -22.6, 15.5
    V = [(x, y, z) for x in (x0, x1) for y, z in ((YT - 1.9, .02), (YT - 1.2, .14), (YT + 1.2, .14), (YT + 1.9, .02))]
    b.add(V, [(k, k + 4, k + 5, k + 1) for k in range(3)], "M_Dirt", "#8d8172")
    n = 40
    for i in range(n):
        x = x0 + .5 + (x1 - x0 - 1) * i / (n - 1)
        if i % 11 != 7:
            with b.at(x, YT, 0, 2.5 * jitter(i)):
                b.box(-.13, -1.25, .12, .13, 1.25, .22, "M_Wood", "#8d8378" if i % 3 else "#6e6357")
    for s in (-1, 1):
        y = YT + s * .84
        b.box(x0, y - .035, .22, x1 - (.9 if s > 0 else 0), y + .035, .36, "M_MetalRust")
        b.box(x0, y - .07, .22, x1 - .9, y + .07, .24, "M_MetalRust")
        b.beam((x1, y, .1), (x1, y, 1.3), .16, "M_MetalRust", caps=True)
        b.beam((x1 - 1.3, y, .15), (x1, y, 1.1), .12, "M_MetalRust")
    b.box(x1 - .15, YT - 1.4, .95, x1 + .15, YT + 1.4, 1.3, "M_Wood", "#c8553c", skip="", hit=True)
    for i in range(46):
        tuft(b, x0 + .8 + (x1 - x0 - 2) * (jitter(i) * .5 + .5), YT + 1.75 * jitter(i, 2.), .34, .5, i, ("#fff2b0", "#d8e08c", "#ffe9b8")[i % 3], 4)
    for i in range(16):
        tuft(b, -21 + 42 * (jitter(i, 5.) * .5 + .5), 27.6 + 1.6 * jitter(i, 4.), .45, .7, i, "#ffedb0", 5)
    # semaphore signal
    x, y = 19., 22.4
    mast(b, x, y, 0, 6.4, .55, .3, "M_Metal", "#b9b6ae", 7, .06)
    b.hit(x - .3, y - .3, 0, x + .3, y + .3, 6)
    b.box(x - .1, y - .1, 6.4, x + .1, y + .1, 7.1, "M_Metal", "#b9b6ae", skip="")
    for deg in (0, 180):
        with b.at(x, y, 0, deg):
            k = -1 if deg else 1
            q = [(k * .0, 6.45), (k * -1.5, 6.15), (k * -1.55, 6.45), (k * -.05, 6.75)]
            q = q if k < 0 else q[::-1]
            b.add([(a, -.13, c) for a, c in q], [(0, 1, 2, 3)], "M_PlasterWhite", "#b3352c")
            q = [(k * -1.15, 6.22), (k * -1.33, 6.185), (k * -1.38, 6.485), (k * -1.2, 6.52)]
            q = q if k < 0 else q[::-1]
            b.add([(a, -.14, c) for a, c in q], [(0, 1, 2, 3)], "M_PlasterWhite", WHITE)
    b.box(18.1, 21.4, 0, 18.6, 21.9, .9, "M_MetalRust", hit=True)
    b.beam((18.35, 21.65, .9), (18.1, 21.65, 1.8), .05, "M_MetalRust")


def lod1(b):
    b.part("LOD1")
    b.box(-HW, Y0, 0, HW, Y1, HM + .16, BO, "#e6e0d4")
    b.box(-CW, Y0 - .5, 0, CW, Y1 + .1, HC + .16, BO, "#e6e0d4")
    for deg, y in ((0, Y0), (180, Y1)):
        with b.at(0, y, 0, deg):
            f = .5 if not deg else .1
            lo_arch(b, 0, 3.9, 0, 2.55, 1.1, -f, BR, ARCH, "seg")
            lo_arch(b, 0, 3.0, 0, 2.55, .75, -f - .03, "M_Dark", WHITE, "seg")
            for s in (-1, 1):
                for i in range(3):
                    x = s * (CW + 1.5 + 3 * i)
                    lo_arch(b, x, 1.25, .9 if i != 1 else 0, 2.35, .32, 0, "M_Dark", WHITE, "seg")
                for x in (CW + .2, 7.4, 10.4, HW - .25):
                    b.quad(*[(s * x + dx, -.05, z) for dx, z in ((-.25, 0), (.25, 0), (.25, HM), (-.25, HM))], BR, PIL)
    with b.at(0, Y0 - .5):
        b.quad((-3.9, -.05, 5.5), (3.9, -.05, 5.5), (3.9, -.05, 6.45), (-3.9, -.05, 6.45), "M_PlasterWhite", BOARD)
        text(b, "SAKRAND JN", 0, -.06, 5.72, .52, INK, .02, bold=.03, res=1)
    b.box(-22.6, Y1, 0, 22.6, YP, .16, "M_Paving", "#d5cab5")
    b.quad((-13.2, 17.9, 3.5), (13.2, 17.9, 3.5), (13.2, Y1, 4.15), (-13.2, Y1, 4.15), "M_MetalCorrugated", "#c98f6c")
    b.quad((-13.2, Y1, 4.1), (13.2, Y1, 4.1), (13.2, 17.9, 3.45), (-13.2, 17.9, 3.45), "M_MetalCorrugated", "#6b4c3a")
    b.box(14.7, 14.4, 0, 20.8, 17.2, 2.9, "M_MetalRust")
    b.box(-20.2, 17.5, 1.3, -15.8, 17.7, 3.3, "M_PlasterWhite", "#e5b52c", skip="")
    b.box(-22.6, YT - 1.2, 0, 15.5, YT + 1.2, .2, "M_MetalRust", "#8d8172")
    b.box(18.8, 22.2, 0, 19.2, 22.6, 7.1, "M_Metal", "#b9b6ae")


def build():
    b = Builder(NAME)
    building(b)
    platform(b)
    track(b)
    lod1(b)
    return b.finish(MAX, LOT)


VIEWS = [
    ("photo", (2.2, -5.5, 1.6), (.2, 1.4, 4.7), 26, -25, "19-sakrand.jpg"),
    ("front", (-13., -16., 2.2), (0, 5., 3.2), 26, -35, None),
    ("platform", (-24., 29., 2.6), (2, 17, 2.2), 24, 150, None),
    ("lod1", (-13., -16., 2.2), (0, 5., 3.2), 26, -35, None),
]
