"""物語の途中で大写しにする思い出の品。 blender -b -P art/blender/keepsakes.py -- 名前 出力.png [samples] [幅]"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rooms
from kit import *
from items import ground, sheet, flat, sumi, shu, paper, silver, cloth
from mathutils import noise as mn

PI = math.pi


def grains(pts, seed=1):
    """米粒。一粒の形を使い回し、向きだけを変えて表面に敷く"""
    r = random.Random(seed)
    ms = [mat(f'krice{i}', c, .38, bump=.1, scale=30, coat=.25) for i, c in enumerate(((.88, .86, .80), (.80, .78, .72), (.93, .92, .88)))]
    src = []
    for m in ms:
        v, f = [], []
        for j in range(7):
            t = PI * j / 6
            for i in range(8): a = 2 * PI * i / 8; v.append((math.sin(t) * math.cos(a) * .0135, math.sin(t) * math.sin(a) * .0125, -math.cos(t) * .029))
        for j in range(6):
            for i in range(8): k = (i + 1) % 8; f.append((j * 8 + i, j * 8 + k, (j + 1) * 8 + k, (j + 1) * 8 + i))
        me = bpy.data.meshes.new('grain'); me.from_pydata(v, [], f); me.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        src.append(me)
    for p in pts:
        o = bpy.data.objects.new('g', r.choice(src)); bpy.context.scene.collection.objects.link(o)
        o.location = p; o.rotation_euler = (r.uniform(0, PI), r.uniform(0, PI), r.uniform(0, PI)); s = r.uniform(.85, 1.15); o.scale = (s, s, s)


def musubi(x, y, z, s=1.0, rz=0.0, seed=1, lump=.10, nori_=True, bite=None):
    """手で握った、少しいびつな三角。寝かせて皿に置く"""
    r = random.Random(seed)
    def R(a):  # 角の丸い三角
        k = math.cos(PI / 3) / math.cos((a + PI / 6) % (2 * PI / 3) - PI / 3)
        return .40 * (k * .55 + .45 * .78) * (1 + lump * mn.noise(Vector((math.cos(a) * 1.3 + seed, math.sin(a) * 1.3, seed))))
    c, d = math.cos(rz), math.sin(rz)
    H = .15
    def put(a, q, h):
        u, w = R(a) * q * math.cos(a), R(a) * q * math.sin(a)
        return (x + s * (u * c - w * d), y + s * (u * d + w * c), z + s * (H + h))
    pts = []
    def out(p): return bite is None or math.dist(p[:2], bite[:2]) > bite[2] + .02 * math.sin(p[0] * 60)
    for i in range(3600):
        a = r.uniform(0, 2 * PI); q = math.sqrt(r.random()); dome = (1 - q ** 4) ** .5
        top = r.choice((1, 1, 1, -.6)); p = put(a, q, H * dome * top + r.uniform(-.008, .008))
        if nori_ and abs(R(a) * q * math.cos(a)) < .125 and R(a) * q * math.sin(a) < .02: continue
        if out(p): pts.append(p)
    if bite:
        for i in range(700):
            a = r.uniform(0, 2 * PI); h = r.uniform(-H, H * .9); p = (bite[0] + (bite[2] + .01) * math.cos(a), bite[1] + (bite[2] + .01) * math.sin(a), z + s * (H + h))
            u, w = ((p[0] - x) * c + (p[1] - y) * d) / s, (-(p[0] - x) * d + (p[1] - y) * c) / s
            if math.hypot(u, w) < R(math.atan2(w, u)) * (1 - (abs(h) / H) ** 4 * .25): pts.append(p)
    grains(pts, seed)
    if nori_:  # 腹から手前の縁へ巻いた海苔。角までの道のりに沿わせる
        m = mat('knori', (.007, .016, .010), .40, bump=.7, scale=50, vary=.5); v, f = [], []; N, K = 26, 10
        for j in range(N + 1):
            t = j / N
            for i in range(K + 1):
                w = (i / K - .5) * .30; E = 0
                while math.hypot(w, E) < R(math.atan2(-E, w)): E += .004
                yy, h = (.04 - (E + .05) * t / .8, None) if t < .8 else (-E - .012, H * .1 - (t - .8) / .2 * H * 1.0)
                if h is None: q = min(1, math.hypot(w, yy) / R(math.atan2(yy, w))); h = H * max(.12, 1 - q ** 4) ** .5 + .026
                v.append((x + s * (w * c - yy * d), y + s * (w * d + yy * c), z + s * (H + h + .006 * mn.noise(Vector((w * 9, yy * 9, seed))))))
        for j in range(N):
            for i in range(K): k = j * (K + 1) + i; f.append((k, k + 1, k + K + 2, k + K + 1))
        me = bpy.data.meshes.new('nori'); me.from_pydata(v, [], f); me.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new('nori', me); bpy.context.scene.collection.objects.link(o); e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .008


def plate(x, y, r, m=None): lathe([(0, .02), (r * .62, .02), (r * .9, .055), (r, .085), (r * 1.01, .075), (r * .9, .03), (r * .6, 0), (0, 0)], m or mat('kplate', (.03, .05, .11), .16, coat=1, bump=.12, scale=12, vary=.35), (x, y, 0), 72)


def onigiri(bitten=False):
    ground('wood'); plate(0, .06, 1.0)
    musubi(-.36, .16, .035, 1.0, .25, 3, .32); musubi(.42, -.04, .035, .92, -.5, 8, .42, bite=(.70, -.30, .20) if bitten else None)
    r = random.Random(2)
    grains([(r.uniform(-.9, .9), r.uniform(-.75, .5), .05) for _ in range(5)] + [(1.12, -.42, .02), (1.2, -.30, .02), (-1.18, -.40, .02)], 9)
    lathe([(0, 0), (.13, 0), (.17, .05), (.18, .26), (.165, .26), (.15, .06), (0, .05)], ceramic(), (1.32, .52, 0), 40)


def bundle():
    """手巾の包み。折り目が、きれいなまま残っている"""
    ground('wood')
    m = mat('khank', (.86, .84, .82), .8, bump=.35, scale=90, kind='weave', sheen=.4); m2 = mat('khem', (.60, .02, .05), .7, bump=.3, scale=60)
    N, A, v, f, mi = 34, 144, [], [], []
    for j in range(N + 1):
        q = j / N
        for i in range(A):
            a = 2 * PI * i / A; sq = 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** .55
            r = (.62 * (1 - q) ** .62 + .075) * (sq if q < .8 else 1 + (sq - 1) * (1 - q) * 5) * (1 - .10 * max(0, .16 - q) / .16)
            fold = (.030 * math.sin(a * 11 + 1) + .018 * math.sin(a * 17 + 2)) * math.sin(PI * min(1, q * 1.05)) ** .8
            v.append(((r + fold) * math.cos(a) * 1.15, (r + fold) * math.sin(a) * .92 + .10, .02 + .50 * (1 - (1 - q) ** 1.9)))
    for j in range(N):
        for i in range(A): k = (i + 1) % A; f.append((j * A + i, j * A + k, (j + 1) * A + k, (j + 1) * A + i))
    me = bpy.data.meshes.new('hank'); me.from_pydata(v, [], f); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('hank', me))
    ball((0, .09, .56), .105, m, (1.2, .85, .8))
    for sx, tw in ((-1, .3), (1, -.2)):  # 結び目の耳
        v, f = [], []
        for j in range(21):
            t = j / 20; w = .035 + .17 * math.sin(PI * min(1, t * .62)) ; X = sx * (.06 + .50 * t); Z = .56 + .16 * math.sin(t * 2.5) - .10 * t * t
            for i in range(9): u = (i / 8 - .5) * 2; v.append((X, .09 + u * w * (1 if t < .8 else 1 - (t - .8) * 3.8) + tw * .25 * t, Z + .035 * math.cos(u * 4 + t * 2) * t))
        for j in range(20):
            for i in range(8): k = j * 9 + i; f.append((k, k + 1, k + 10, k + 9))
        me = bpy.data.meshes.new('ear'); me.from_pydata(v, [], f); me.materials.append(m); me.materials.append(m2)
        for n, p in enumerate(me.polygons): p.use_smooth = True; p.material_index = 1 if n % 8 in (0, 7) else 0
        o = bpy.data.objects.new('ear', me); bpy.context.scene.collection.objects.link(o); e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .010
    sheet(1.02, -.42, .50, .70, -.20, .05, (), curl=.05, seed=4)
    for i, w in enumerate((.40, .24)):
        tube([(1.10 - i * .15, -.18, .080), (1.085 - i * .15, -.18 - w * .5, .074), (1.06 - i * .15, -.18 - w, .080)], .0085, sumi())


def spoon():
    ground('indigo')
    k = mat('kkiri', (.62, .45, .27), .6, bump=.35, scale=4, vary=.4, stretch=(9, 1, 1), kind='wood')
    box((0, .05, .03), (1.72, .74, .05), k, (0, 0, .06), .01)
    for s in (-1, 1): box((-.02 * s, .05 + s * .37, .13), (1.76, .045, .20), k, (0, 0, .06), .01)
    for s in (-1, 1): box((s * .87, .05 + s * .055, .13), (.045, .74, .20), k, (0, 0, .06), .01)
    box((.02, .05, .075), (1.60, .62, .05), mat('kvelvet', (.20, .006, .02), .95, bump=.4, scale=60, sheen=1), (0, 0, .06), .03)
    m = silver()
    # 匙。先の皿と、細い柄、端の輪
    v, f = [], []
    for j in range(13):
        q = j / 12
        for i in range(36): a = 2 * PI * i / 36; v.append((-.42 + .20 * q * math.cos(a) * (1 + .16 * math.cos(a)), .02 + .135 * q * math.sin(a), .115 + .055 * q * q))
    for j in range(12):
        for i in range(36): n = (i + 1) % 36; f.append((j * 36 + i, j * 36 + n, (j + 1) * 36 + n, (j + 1) * 36 + i))
    me = bpy.data.meshes.new('bowl'); me.from_pydata(v, [], f); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new('bowl', me); bpy.context.scene.collection.objects.link(o); e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .012
    tube([(-.19, .025, .170), (-.05, .04, .20), (.18, .055, .17), (.40, .07, .145)], .021, m)
    pts = [(.53 + .13 * math.cos(a), .08 + .13 * math.sin(a), .145) for a in [2 * PI * i / 12 for i in range(13)]]; tube(pts, .019, m)
    tube([(.62, .20, .15), (.80, .30, .17), (.72, .44, .15), (.95, .50, .24), (1.10, .40, .06), (1.32, .52, .03)], .014, mat('kribbon', (.62, .01, .03), .5, sheen=.6))
    tube([(.62, .20, .15), (.70, .06, .19), (.90, .10, .16), (1.02, -.04, .24), (1.22, -.02, .03)], .014, mat('kribbon', (.62, .01, .03), .5, sheen=.6))


def pillar_marks():
    """背比べの柱。二列は子の名、三列目には名がない"""
    w = mat('kpost', (.17, .080, .036), .36, bump=.35, scale=3, vary=.55, coat=.35, stretch=(9, 9, 1), kind='wood')
    box((0, .2, 0), (1.75, .4, 5), w, bevel=.05); box((0, 1.0, 0), (9, .2, 6), plaster(), bevel=0)
    cut = mat('kcut', (.62, .40, .20), .8, bump=.3, vary=.3); red = mat('kred', (.62, .012, .012), .5)
    r = random.Random(6)
    for col, (x, m, ys) in enumerate(((-.55, cut, (-.92, -.60, -.35, -.02, .30)), (-.05, cut, (-.98, -.72, -.38, -.12, .12)), (.50, red, (-1.02, -.86, -.68, -.50, -.31, -.13, .06, .26, .47, .69, .86)))):
        for i, y in enumerate(ys):
            box((x, -.004, y), (.30, .012, .016), m, (0, r.uniform(-.05, .05), 0), .003)
            if col < 2: text(('総一', '蓮司')[col], (x + .02, -.012, y + .06), .095, sumi()); text('四五六七八九十'[i] + '才', (x + .03, -.012, y - .085), .08, sumi())
            else: text(['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一'][i] + '才', (x + .27, -.012, y - .03), .085, sumi())


def table():
    """四十九日の膳。飯碗は九つ"""
    for i in range(-3, 4): box((i * .98, 0, -.55), (.97, 7, .06), tatami(), bevel=.01)
    box((0, .5, -.05), (5.4, 1.75, .09), mat('kdesk', (.10, .035, .018), .16, coat=1, bump=.12, scale=3, vary=.5, stretch=(1, 9, 9), kind='wood'), bevel=.03)
    bowl = [(0, .03), (.09, .03), (.10, 0), (.115, 0), (.115, .03), (.19, .10), (.225, .20), (.215, .20), (.18, .11), (.08, .06), (0, .055)]
    cs = [(.60, .02, .03), (.05, .07, .22), (.75, .72, .68), (.05, .16, .12), (.42, .20, .05), (.20, .04, .22), (.70, .30, .34), (.10, .10, .11), (.78, .60, .20)]
    r = random.Random(4)
    for i in range(9):
        x, y = (-2.05 + i * 1.02, -.12) if i < 5 else (-1.55 + (i - 5) * 1.02, 1.12)
        x += r.uniform(-.05, .05); lathe(bowl, mat(f'kbowl{i}', cs[i], .16, coat=1, bump=.05, vary=.2), (x, y, 0), 48)
        grains([(x + q * .175 * math.cos(a), y + q * .175 * math.sin(a), .165 + .085 * (1 - q * q) + r.uniform(-.008, .008)) for q, a in ((math.sqrt(r.random()), r.uniform(0, 6.283)) for _ in range(330))], i)
        for k in (-.012, .012): box((x, y + (-.27 if i < 5 else .27) + k, .018), (.46, .012, .012), redlac() if i % 2 else mat('khashi', (.05, .02, .012), .3, coat=.5), (0, 0, r.uniform(-.04, .04)), .003)
        lathe([(0, 0), (.08, 0), (.13, .05), (.15, .14), (.14, .14), (.12, .06), (0, .04)], redlac() if i % 3 else lacquer(), (x + .34, y + .05, 0), 40); cyl((x + .34, y + .05, .115), .135, .008, mat('kmiso', (.30, .13, .035), .2, coat=.6, vary=.4, scale=9))
    lathe([(0, .02), (.36, .02), (.50, .055), (.51, .045), (.36, 0), (0, 0)], mat('kplate2', (.70, .72, .76), .12, coat=1), (-.55, .52, 0), 64)
    for i, (x, y, a) in enumerate(((-.78, .56, .2), (-.42, .60, -.4), (-.58, .36, .7))): musubi(x, y, .03, .52, a, 11 + i, .16)
    lathe([(0, .02), (.30, .02), (.42, .05), (.43, .04), (.30, 0), (0, 0)], mat('kplate3', (.05, .07, .16), .14, coat=1), (.62, .52, 0), 64)
    egg = mat('kegg', (.92, .58, .10), .45, bump=.3, scale=12, vary=.25); burnt = mat('kburnt', (.10, .035, .012), .7, bump=.5, scale=14, vary=.5)
    for i in range(5): box((.38 + i * .12, .52, .10), (.10, .26, .12), burnt if i in (1, 3) else egg, (0, .1, r.uniform(-.1, .1)), .03)


def phone(cut=False, bare=False):
    """座布団の上の黒電話。座った者のいない席と、蔵をつなぐ。cut は円座に置く切り抜き、bare は座布団だけ"""
    if not cut: tatamifloor(4, 4, -1.8, 1.8, .9)
    zab = mat('kzab', (.13, .012, .030), .85, bump=.35, scale=70, kind='weave', sheen=.6)
    v, f = [], []; N = 40
    for j in range(N + 1):
        for i in range(N + 1):
            u, w = i / N * 2 - 1, j / N * 2 - 1; e = (1 - abs(u) ** 7) * (1 - abs(w) ** 7); dent = .10 * math.exp(-(u * u + w * w) * 3.2)
            pin = 1 - .05 * (1 - (abs(u) * abs(w)) ** 2); v.append((u * .98 * pin, w * .98 * pin, .02 + .20 * max(0, e) ** .45 - dent))
    for j in range(N):
        for i in range(N): k = j * (N + 1) + i; f.append((k, k + 1, k + N + 2, k + N + 1))
    me = bpy.data.meshes.new('zab'); me.from_pydata(v, [], f); me.materials.append(zab)
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new('zab', me); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (0, 0, .12)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for k in range(5): a = .12; X, Y = sx * .94, sy * .94; bx, by = X * math.cos(a) - Y * math.sin(a), X * math.sin(a) + Y * math.cos(a); tube([(bx, by, .06), (bx + sx * (.06 + k * .012), by + sy * (.10 - k * .014), .03), (bx + sx * (.10 + k * .02), by + sy * (.18 - k * .02), .015)], .010, zab)
    if bare: return
    b = mat('kbake', (.006, .006, .008), .10, coat=1.0); z0 = .15
    # 胴。裾の広がった台
    secs = [(.50, .40, 0), (.50, .40, .05), (.44, .35, .12), (.34, .27, .24), (.27, .20, .33), (.24, .17, .36)]; v, f = [], []; M = 64
    for w, d, z in secs:
        for i in range(M):
            a = 2 * PI * i / M; k = 1 / (abs(math.cos(a)) ** 4 + abs(math.sin(a)) ** 4) ** .25; v.append((w * k * math.cos(a), d * k * math.sin(a), z))
    for j in range(len(secs) - 1):
        for i in range(M): n = (i + 1) % M; f.append((j * M + i, j * M + n, (j + 1) * M + n, (j + 1) * M + i))
    f.append(tuple((len(secs) - 1) * M + i for i in range(M)))
    me = bpy.data.meshes.new('body'); me.from_pydata(v, [], f); me.materials.append(b)
    for p in me.polygons: p.use_smooth = True
    RZ = -.22
    o = bpy.data.objects.new('body', me); bpy.context.scene.collection.objects.link(o); o.location = (0, 0, z0); o.rotation_euler = (0, 0, RZ)
    def pl(x, y, z): return (x * math.cos(RZ) - y * math.sin(RZ), x * math.sin(RZ) + y * math.cos(RZ), z + z0)
    # 回転盤。正面の斜面に寝かせる
    tilt = .92; cx, cy, cz = 0, -.285, .20
    def on(u, w, h):  # 盤の面の上の点
        return pl(cx + u, cy + w * math.cos(tilt) - h * math.sin(tilt), cz + w * math.sin(tilt) + h * math.cos(tilt))
    lathe([(0, 0), (.200, 0), (.205, .015), (.19, .030), (0, .030)], mat('kdialw', (.82, .80, .74), .35, coat=.6), on(0, 0, .0), 56, (tilt, 0, RZ))
    me_r = [on(.185 * math.cos(a), .185 * math.sin(a), .040) for a in [2 * PI * i / 40 for i in range(41)]]; tube(me_r, .014, silver()); tube([on(.092 * math.cos(a), .092 * math.sin(a), .040) for a in [2 * PI * i / 30 for i in range(31)]], .010, silver())
    for i in range(10):
        a = 1.05 + i * .50; x, y = .138 * math.cos(a), .138 * math.sin(a); tube([on(x + .032 * math.cos(q), y + .032 * math.sin(q), .042) for q in [2 * PI * k / 14 for k in range(15)]], .0065, silver())
        text('1234567890'[i], on(x, y, .034), .040, sumi(), (tilt, 0, RZ))
    lathe([(0, 0), (.080, 0), (.078, .012), (0, .016)], mat('kdialp', (.86, .82, .72), .5), on(0, 0, .032), 40, (tilt, 0, RZ)); text('蔵', on(0, 0, .052), .085, shu(), (tilt, 0, RZ))
    # 受話器
    for s in (-1, 1):
        box(pl(s * .15, .02, .40), (.05, .16, .10), b, (0, 0, RZ), .02)
        lathe([(0, 0), (.085, 0), (.105, .03), (.10, .085), (.05, .12), (0, .13)], b, pl(s * .40, .02, .345), 40, (0, 0, 0))
    tube([pl(-.40, .02, .455), pl(-.28, .02, .515), pl(-.12, .02, .535), pl(.12, .02, .535), pl(.28, .02, .515), pl(.40, .02, .455)], .046, b)
    if cut: return
    # 巻いた線が、畳の外へ延びる
    pts = []
    for i in range(300):
        t = i / 299; bx, by = .46 + 1.75 * t, .10 + .85 * t * t - .5 * t; a = t * 2 * PI * 34; amp = .030 * min(1, t * 8); zz = max(.035, .30 * (1 - t * 2.6)); pts.append((bx + amp * math.cos(a) * .3, by + amp * math.cos(a), zz + amp * math.sin(a)))
    tube(pts, .010, b)


SCENES = {'phone': phone, 'seat-phone': lambda: phone(True), 'seat-empty': lambda: phone(True, True), 'onigiri': lambda: onigiri(), 'onigiri2': lambda: onigiri(True), 'bundle': bundle, 'spoon': spoon, 'pillar': pillar_marks, 'table': table}

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    nm, out = a[0], a[1]; sm = int(a[2]) if len(a) > 2 else 128; W = int(a[3]) if len(a) > 3 else 1600
    reset(); setup(W, W * 9 // 16, sm, exposure=.35 if nm != 'table' else .5); SCENES[nm]()
    if nm == 'pillar':
        camera((.55, -3.4, .10), (.02, 0, -.12), 46); area((-2.4, -2.0, 1.6), (0, 0, 0), 80, (1, .62, .32), (.6, .6)); area((2.6, -1.6, .6), (0, 0, 0), 26, (.28, .38, 1), (1, 1)); rooms._world((.40, .30, .34), .10)
    elif nm == 'table':
        camera((.25, -3.1, 3.3), (0, .46, 0), 33, 4.3, 6.5); area((-3.6, 3.4, 3.2), (0, .4, 0), 260, (1, .80, .55), (2.6, 1.2)); area((3, -2, 2.4), (0, .4, 0), 60, (.55, .66, 1), (2, 2)); rooms._world((.75, .62, .52), .34)
    elif nm.startswith('seat-'):
        bpy.context.scene.render.film_transparent = True; bpy.context.scene.render.image_settings.color_mode = 'RGBA'
        camera((0, -4.2, 1.15), (0, 0, .22), 58, 4.2, 11); area((-2.6, -.6, 2.6), (0, 0, .2), 120, (1, .60, .30), (.8, .8)); area((2.4, 1.6, 2.2), (0, 0, .3), 130, (.34, .42, 1), (1.4, 1.4)); area((0, -3.4, 1.4), (0, 0, .3), 26, (1, .72, .5), (1.4, 1)); rooms._world((.16, .12, .20), .3)
    elif nm == 'phone':
        camera((-.55, -3.0, 1.75), (.06, -.02, .26), 44, 3.4, 5); area((-2.6, .6, 2.4), (0, 0, .2), 60, (1, .60, .30), (.6, .6)); area((2.4, 2.4, 2.0), (0, 0, .3), 120, (.30, .42, 1), (1.4, 1.4)); area((1.2, -2.6, 1.2), (0, 0, .3), 14, (.5, .6, 1), (1, 1)); rooms._world((.10, .12, .24), .25)
    else:
        camera((0, -2.75, 2.05), (.04, .0, .10) if nm != 'bundle' else (.16, .05, .24), {'spoon': 54, 'bundle': 38}.get(nm, 50), 3.3, 7); area((-2.2, 1.0, 2.6), (0, 0, .1), 70, (1, .68, .38), (.7, .7)); area((2.4, 2.2, 1.5), (0, 0, .2), 52, (.28, .38, 1), (1.6, .6)); area((2.4, -1.8, 1.4), (0, 0, .2), 16, (1, .30, .24), (1, 1)); rooms._world((.45, .34, .34), .18)
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.visible_glossy = nm == 'spoon'
    render(out); print('DONE', nm, flush=True)
