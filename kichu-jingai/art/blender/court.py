"""論戦の座敷。 blender -b -P art/blender/court.py -- pano|title|top|side|end|candle 出力.png [samples] [幅]
七角形の座敷の中心に円筒カメラを置き、360 度を一枚に焼く。人物 i は方位 i*360/7 度（右回り）。"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from rooms import altar

R = 6.2
SIDE = 2 * R * math.tan(math.pi / 7)


def bay(i, fn):
    """fn が原点の壁（手前が -Y）に組んだ物を、方位 i の辺へ運ぶ"""
    before = set(bpy.data.objects)
    fn()
    a = -i * 2 * math.pi / 7
    e = bpy.data.objects.new('bay', None); C.scene.collection.objects.link(e)
    e.location = (-math.sin(a) * R, math.cos(a) * R, 0); e.rotation_euler = (0, 0, a)
    for o in set(bpy.data.objects) - before - {e}:
        if o.parent is None:
            o.parent = e


def frame_():
    box((0, .12, 1.8), (SIDE, .1, 3.6), plaster())
    for z in (2.12, 3.45): box((0, -.02, z), (SIDE, .14, .11), woodx())
    ranma((0, .02, 2.78), SIDE - .1, 1.1)
    for s in (-1, 1): pillar(s * (SIDE / 2 - .02), -.05, 3.6, .2)
    box((SIDE / 2, -.05, 3.5), (.5, .4, .16), wood())
    candlestand((SIDE / 2 - .45, -.75, 0), 1.35, 26); candlestand((-SIDE / 2 + .45, -.75, 0), 1.35, 26)


def fusumawall(n=6, w=.94):
    for k in range(n): fusuma(((k - (n - 1) / 2) * w, 0, 0), w - .01, 2.06)


def b_gold():
    fusumawall(); area((0, -2.2, 3.2), (0, 0, .9), 150, (1, .72, .38), (4, .6))
    for s in (-1, 1): andon((s * 1.9, -.6, 0), .36, .7, 22)
    vase((-1.1, -.45, 0), 1.9, gold()); vase((1.1, -.45, 0), 1.9, gold())
    for s in (-1, 1):
        for k in range(6): higan((s * 1.1 + .02 * k, -.45, .7), .45 + .09 * k, .15, seed=k + s * 9, lean=.3)


def b_moon():
    box((0, .05, 1.05), (SIDE, .06, 2.1), mat('clay', (.13, .05, .06), .95, bump=.6, scale=18, vary=.25))
    lathe([(.92, -.04), (1.02, -.04), (1.02, .08), (.92, .08), (.92, -.04)], lacquer(), (0, -.02, 1.32), 80, (math.pi / 2, 0, 0)); cyl((0, .0, 1.32), .93, .01, moonpaper(), (math.pi / 2, 0, 0), 80)
    cyl((.12, -.012, 1.55), .42, .01, mat('moon2', (1, 1, 1), .6, emit=(.8, .88, 1), strength=1.7, vary=.25, scale=4), (math.pi / 2, 0, 0), 64)
    for k in range(-3, 4):
        w = math.sqrt(.92 ** 2 - (k * .26) ** 2) * 2; box((k * .26, -.03, 1.32), (.014, .02, w), wood(), bevel=0); box((0, -.03, 1.32 + k * .26), (w, .02, .014), wood(), bevel=0)
    r = random.Random(4)
    for i in range(64): higan((r.uniform(-2.7, 2.7), r.uniform(-.95, -.25), 0), r.uniform(.35, .95), r.uniform(.11, .17), seed=i + 200, lean=.15)
    area((0, -1.6, .15), (0, 0, 1.0), 70, (1, .08, .14), (5, .4)); area((0, -1.2, 3.1), (0, 0, .8), 70, (.35, .45, 1), (4, .6))


def b_red():
    for k in range(6): shoji(((k - 2.5) * .94, 0, 0), .93, 2.06)
    r = random.Random(7)
    for i in range(13): chochin((-2.6 + i * .43, -.55 - .35 * (i % 2), 2.25 + .42 * math.sin(i * 1.9)), .16, .4, 9 if i % 2 else 0, red=True, cord=.9)
    box((0, -.7, .25), (3.2, .7, .5), redlac(), bevel=.03)
    for i in range(5): vase((-1.2 + i * .6, -.7, .5), .9 + .2 * (i % 2), [gold(), lacquer(), ceramic()][i % 3])
    area((0, -2, 3.2), (0, 0, .7), 60, (1, .16, .14), (4, .6))


def b_altar():
    maku((0, -.05, 2.95), SIDE - .3, 2.95, stripe=.46)
    before = set(bpy.data.objects); altar()
    e = bpy.data.objects.new('al', None); C.scene.collection.objects.link(e); e.location = (0, -2.25, 0)
    for o in set(bpy.data.objects) - before - {e}:
        if o.parent is None: o.parent = e
    spot((0, -2.9, 3.4), (0, -.2, 1.4), 170, (1, .84, .64), 50)


def b_white():
    for k in range(6): box(((k - 2.5) * .94, 0, 1.03), (.92, .04, 2.06), redlac(), bevel=.012); lathe([(.24, 0), (.27, .012), (.3, 0)], gold(), ((k - 2.5) * .94, -.03, 1.25), 40, (math.pi / 2, 0, 0)); cyl(((k - 2.5) * .94, -.03, 1.25), .07, .03, gold(), (math.pi / 2, 0, 0))
    for i in range(11): chochin((-2.5 + i * .5, -.5 - .4 * (i % 3) / 2, 2.35 + .35 * math.cos(i * 2.3)), .15 + .04 * (i % 2), .38 + .1 * (i % 2), 9 if i % 2 else 0, cord=.9)
    kikubed(-2.2, 2.2, -.5, .12, 3, seed=8); area((0, -2, 3.2), (0, 0, .9), 90, (1, .5, .7), (4, .6))


def b_books():
    for k in range(6):
        x = (k - 2.5) * .96; box((x + .47, -.12, 1.03), (.035, .34, 2.06), wood())
        for j in range(6):
            box((x, -.12, .03 + j * .36), (.94, .34, .03), woodx())
            if j < 5.5: books(x - .45, x + .45, -.14, .05 + j * .36, .28, seed=k * 11 + j)
    for s in (-1, 1): andon((s * 1.5, -.7, 0), .34, .66, 26)
    box((0, -.75, .38), (1.7, .55, .06), lacquer()); [box((s * .75, -.75, .18), (.05, .5, .36), lacquer()) for s in (-1, 1)]; candle((.5, -.75, .41), .2, 14); books(-.6, .1, -.75, .41, .22, seed=3)
    area((0, -2, 3.2), (0, 0, .9), 110, (.55, .62, 1), (4, .6))


def b_clock():
    for k in (0, 1, 4, 5): shoji(((k - 2.5) * .94, 0, 0), .93, 2.06)
    box((0, -.1, 1.03), (1.5, .3, 2.06), lacquer(), bevel=.03)
    for x, h in ((-.42, 1.72), (.42, 1.72), (0, 1.9)):
        box((x, -.36, h / 2), (.40, .26, h), wood(), bevel=.03); cyl((x, -.50, h - .24), .15, .03, ceramic(), (math.pi / 2, 0, 0)); lathe([(.15, 0), (.17, .01), (.17, .03), (.15, .03)], brass(), (x, -.49, h - .24), rot=(math.pi / 2, 0, 0))
        box((x, -.525, h - .19), (.012, .008, .1), lacquer()); box((x + .04, -.525, h - .24), (.08, .008, .012), lacquer()); cyl((x + .03, -.5, h - .78), .006, .5, brass()); cyl((x + .05, -.51, h - 1.02), .07, .02, brass(), (math.pi / 2, 0, 0))
    for s in (-1, 1): vase((s * 1.15, -.5, 0), 2.0, ceramic()); [higan((s * 1.15 + .02 * k, -.5, .8), .35 + .09 * k, .13, seed=k + 40 * s, lean=.25) for k in range(5)]
    area((0, -2, 3.2), (0, 0, .9), 100, (.5, .66, 1), (4, .6))


BAYS = [b_gold, b_moon, b_red, b_altar, b_white, b_books, b_clock]


def hall():
    plankfloor(9, -9, 9, .24)
    lathe([(2.2, .004), (2.24, .012), (4.3, .012), (4.34, .004)], mat('mosen', (.10, .002, .007), .95, bump=.3, scale=60, vary=.2), seg=96)
    for q in (2.32, 4.22): lathe([(q, .0125), (q + .035, .014), (q + .07, .0125)], gold(), seg=96)
    for i, b in enumerate(BAYS):
        bay(i, lambda: (frame_(), b()))
    box((0, 0, 3.75), (16, 16, .1), mat('ceil', (.045, .022, .016), .5, bump=.2, scale=4, vary=.5, stretch=(1, 8, 1), kind='wood'))
    for i in range(28):
        a = i * math.pi / 14; box((math.sin(a) * 3.9, math.cos(a) * 3.9, 3.62), (.09, 6.2, .16), wood(), (0, 0, -a))
    for q in (1.4, 2.9, 4.6): lathe([(q, 3.55), (q + .12, 3.55), (q + .12, 3.7), (q, 3.7), (q, 3.55)], redlac() if q == 2.9 else wood(), seg=84)
    for i in range(14):
        a = (i + .5) * math.pi / 7; chochin((math.sin(a) * 4.7, math.cos(a) * 4.7, 2.95), .17, .42, 9, red=i % 2 == 1, cord=.5)
    point((0, 0, 3.2), 60, (.85, .55, .75), .6); area((0, 0, 3.3), (0, 0, 0), 60, (.6, .45, .95), (2, 2))
    haze((0, 0, 1.8), (13.4, 13.4, 3.5), .010)


def transparent():
    C.scene.render.film_transparent = True; C.scene.render.image_settings.color_mode = 'RGBA'


def coffin():
    box((0, 0, .28), (1.06, 2.5, .56), lacquer(), bevel=.02)
    for z in (.03, .53): box((0, 0, z), (1.09, 2.53, .035), gold(), bevel=.008)
    for s in (-1, 1):
        for y in (-.85, 0, .85): lathe([(.08, 0), (.10, .012), (.12, 0)], gold(), (s * .535, y, .3), 30, (0, s * math.pi / 2, 0)); cyl((s * .54, y, .3), .03, .02, gold(), (0, math.pi / 2, 0))
        lathe([(.12, 0), (.14, .014), (.165, 0)], gold(), (0, s * 1.255, .3), 36, (-s * math.pi / 2, 0, 0)); cyl((0, s * 1.26, .3), .045, .02, gold(), (math.pi / 2, 0, 0))
    box((0, 0, .585), (.98, 2.4, .05), mat('brocade2', (.55, .48, .42), .5, bump=.5, scale=50, vary=.25), bevel=.02); box((0, 0, .615), (.26, 2.42, .012), mat('sash', (.55, .008, .03), .45, sheen=1)); box((0, 0, .613), (.32, 2.41, .008), gold())
    r = random.Random(12)
    for i in range(150):
        t = r.uniform(0, 6.28); q = .72 + r.random() * .28; kiku((math.cos(t) * .42 * q, math.sin(t) * 1.1 * q, .64), r.uniform(.05, .075), r)
    for i in range(12): higan((r.uniform(-.2, .2), r.uniform(-.7, .7), .62), .05, .12, seed=i)


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    kind, out, sm, W = a[0], a[1], int(a[2]) if len(a) > 2 else 96, int(a[3]) if len(a) > 3 else 4096
    reset()
    if kind == 'pano':
        setup(W, round(W * 2.2 / (2 * math.pi)), sm, exposure=-.95); hall()
        o = camera((0, 0, 1.35), (0, 5, 1.35)); d = o.data; d.type = 'PANO'
        d.panorama_type = 'CENTRAL_CYLINDRICAL'; d.central_cylindrical_range_u_min, d.central_cylindrical_range_u_max = -math.pi, math.pi; d.central_cylindrical_range_v_min, d.central_cylindrical_range_v_max = -1.1, 1.1; d.central_cylindrical_radius = 1
    elif kind == 'title':
        setup(W, W * 9 // 16, sm, exposure=-.9); hall(); a = 3 * 2 * math.pi / 7; u = (math.sin(a), math.cos(a)); v = (u[1], -u[0])
        r = random.Random(3)
        for i in range(40):
            k = r.choice((-1, 1)); q, w = r.uniform(-.2, 1.6), k * r.uniform(.8, 2.6); higan((u[0] * q + v[0] * w, u[1] * q + v[1] * w, 0), r.uniform(.25, .6), r.uniform(.1, .16), seed=i + 70, lean=.1)
        camera((-u[0] * 2.4, -u[1] * 2.4, .95), (u[0] * 5, u[1] * 5, 1.75), 27, 7.5, 1.8)
    else:
        setup(*{'top': (W * 26 // 62, W), 'end': (W, W * 11 // 26), 'side': (W, W * 11 // 62), 'candle': (W * 22 // 80, W)}[kind], sm, exposure=-.7 if kind == 'top' else .4); transparent()
        area((-2, -3, 3), (0, 0, .4), 260, (1, .72, .45), (2, 2)); area((3, 1, 2.4), (0, 0, .4), 160, (1, .18, .3), (2, 2)); area((0, 0, 5), (0, 0, 0), 160, (.7, .7, 1), (3, 3))
        if kind == 'candle':
            candlestand((0, 0, 0), 1.5, 14); camera((0, -6, .92), (0, 0, .92))
            C.scene.camera.data.type = 'ORTHO'; C.scene.camera.data.ortho_scale = 1.92
        else:
            coffin(); p = {'top': ((0, 0, 6), (0, 0.0001, 0), 2.53), 'end': ((0, -6, .3), (0, 0, .3), 1.12), 'side': ((-6, 0, .3), (0, 0, .3), 2.56)}[kind]
            camera(p[0], p[1]); C.scene.camera.data.type = 'ORTHO'; C.scene.camera.data.ortho_scale = p[2]
            if kind == 'top': C.scene.camera.rotation_euler = (0, 0, 0)
    render(out); print('DONE', kind, flush=True)
