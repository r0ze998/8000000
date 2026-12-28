"""手に取って調べる物証。 blender -b -P art/blender/items.py -- 名前[,名前]|all 出力先 [samples] [幅]
一点につき _c 色 / _a 下地 / _g 面の向きと奥行き の3枚と、痕跡の位置（画面比）を書き出す"""
import json, os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rooms
from kit import *
from bpy_extras.object_utils import world_to_camera_view
from mathutils import noise as mn

MARK = [0, 0, 0]
PI = math.pi


def mark(*p): MARK[:] = p


# ---- 素材
def paper(): return mat('ipaper', (.78, .70, .56), .8, bump=.25, scale=14, vary=.10)
def old(): return mat('iold', (.52, .39, .24), .85, bump=.5, scale=9, vary=.3)
def char(): return mat('ichar', (.018, .012, .010), .95, bump=.8, scale=26, vary=.4)
def scorch(): return mat('iscorch', (.16, .07, .03), .9, bump=.6, scale=20, vary=.5)
def sumi(): return mat('sumi', (.006, .005, .008), .6)
def shu(): return mat('ishu', (.55, .012, .012), .5)
def ashm(): return mat('iash', (.38, .37, .38), .95, bump=.6, scale=60, vary=.35)
def silver(): return mat('isilver', (.78, .79, .84), .22, 1.0, bump=.08, scale=20)
def copper(): return mat('icopper', (.70, .28, .13), .28, 1.0, bump=.2, scale=12)
def cloth(c=(.10, .012, .045)): return mat(f'icloth{c}', c, .85, bump=.5, scale=70, vary=.2, kind='weave', sheen=.7)
def ice(): return mat('iice', (.55, .75, .95), .06, bump=.5, scale=5, vary=.2, coat=1)


GROUND = {
    'cloth': lambda: cloth(), 'indigo': lambda: cloth((.018, .026, .085)), 'tatami': None,
    'wood': lambda: mat('iwood', (.13, .055, .026), .3, bump=.35, scale=3, vary=.55, coat=.5, stretch=(1, 9, 1), kind='wood'),
    'dirt': lambda: mat('idirt', (.085, .055, .035), .7, bump=1.2, scale=5, vary=.5, coat=.25),
    'stone': stone, 'wet': wet, 'lacquer': lacquer,
}


def ground(k):
    if k == 'tatami':
        for i in range(-2, 3): box((0, i * 1.0, -.03), (6, .99, .06), tatami(), bevel=.01)
        box((0, .56, .002), (6, .13, .012), mat('heri', (.012, .010, .02), .6, bump=.4, scale=90), bevel=0)
    elif k == 'boards':
        for i in range(-9, 10): box((i * .36, 0, -.03), (.35, 6, .06), GROUND['wood'](), bevel=.008)
    elif k == 'tile':
        t = mat('itile', (.09, .14, .20), .12, coat=.9, bump=.12, scale=9, vary=.35)
        for i in range(-7, 8):
            for j in range(-7, 8): box((i * .4, j * .4, -.03), (.385, .385, .06), t, bevel=.012)
    else: box((0, 0, -.03), (8, 8, .06), GROUND[k](), bevel=0)


def sheet(x, y, w, h, rz=0, z=.012, cols=(), size=.075, m=None, curl=.03, burn=0, seed=0, red=()):
    """反りのある紙。cols は右の列から。burn は焼け落ちる深さ"""
    N = 130 if burn else 40
    def Z(u, v): return z + curl * ((abs(u) * 2) ** 3 * .6 + (abs(v) * 2) ** 3 * .6 + .35 * math.sin(u * 5 + v * 3 + seed))
    def B(u, v): return (min(.5 - u, .5 + v) * 1.0 + .16 * mn.noise(Vector((u * 5 + seed, v * 5, 0))) + .05 * mn.noise(Vector((u * 19, v * 19, seed)))) - burn if burn else 1
    v, f, mi = [], [], []
    for j in range(N + 1):
        for i in range(N + 1): a, b = i / N - .5, j / N - .5; v.append((a * w, b * h, Z(a, b)))
    for j in range(N):
        for i in range(N):
            b = B((i + .5) / N - .5, (j + .5) / N - .5)
            if b < 0: continue
            k = j * (N + 1) + i; f.append((k, k + 1, k + N + 2, k + N + 1)); mi.append(2 if b < .025 else 1 if b < .07 else 0)
    me = bpy.data.meshes.new('sheet'); me.from_pydata(v, [], f)
    for q in (m or paper(), scorch(), char()): me.materials.append(q)
    for p, q in zip(me.polygons, mi): p.material_index = q; p.use_smooth = True
    _obj_link(me, (x, y, 0), rz)
    c, s = math.cos(rz), math.sin(rz)
    for ci, col in enumerate(cols):
        for ri, ch in enumerate(col):
            if ch in ' 　': continue
            a = w * .5 - size * .95 - ci * size * 1.45; b = h * .5 - size * 1.1 - ri * size * 1.12
            if a < -w / 2 + size * .4 or b < -h / 2 + size * .4 or B(a / w, b / h) < .03: continue
            text(ch, (x + a * c - b * s, y + a * s + b * c, Z(a / w, b / h) + .006), size, shu() if ci in red else sumi(), (0, 0, rz), .0005)


def _obj_link(me, loc, rz):
    o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = (0, 0, rz); return o


def flat(s, x, y, z, size, m=None, rz=0): return text(s, (x, y, z), size, m or sumi(), (0, 0, rz), .001)


# ---- 痕跡。本人しか残さないもの
def t_ash(x, y, z=.02):
    r = random.Random(3)
    for i in range(620):
        a, d = r.uniform(0, 6.28), abs(r.gauss(0, .085)); ball((x + d * math.cos(a) * 1.3, y + d * math.sin(a), z + max(0, .055 - d * .42)), r.uniform(.003, .010), ashm(), (r.uniform(1, 2.2), 1, .5))
    for i in range(16): a, d = r.uniform(0, 6.28), r.uniform(0, .06); ball((x + d * math.cos(a), y + d * math.sin(a), z + .045), .009, mat('iemb', (.2, .03, .01), .8, emit=(1, .16, .03), strength=7))
    lathe([(0, 0), (.036, 0), (.04, .02), (.04, .2), (.034, .215), (0, .21)], mat('icigar', (.10, .045, .018), .7, bump=.6, scale=14, vary=.4), (x + .13, y + .05, z + .03), 24, (PI / 2 - .05, 0, .9)); mark(x, y, z + .04)


def t_scent(x, y, z=.05):
    m = mat('iwisp', (.75, .5, 1), .9, emit=(.55, .28, 1), strength=.55)
    for k in range(5): tube([(x + .03 * k, y, z), (x + .12 * math.sin(k * 2), y + .03 * k, z + .13), (x - .14 * math.cos(k), y + .06, z + .27), (x + .16 * math.sin(k + 1), y + .1, z + .42), (x + .05 * k - .1, y + .14, z + .6)], .0065, m, True)
    r = random.Random(4)
    for i in range(9): box((x + r.uniform(-.09, .09), y + r.uniform(-.06, .06), z - .02 + i * .004), (.09, .022, .012), mat('ibyaku', (.62, .36, .16), .7, bump=.3, vary=.3), (r.uniform(-.2, .2), r.uniform(-.2, .2), r.uniform(0, 3)), .003)
    mark(x, y + .03, z + .12)


def t_match(x, y, z=.02, rz=.35):
    c, s = math.cos(rz), math.sin(rz)
    box((x, y, z + .045), (.36, .24, .085), mat('imbox', (.50, .02, .02), .6, bump=.2, vary=.2), (0, 0, rz), .006); box((x, y, z + .0885), (.30, .18, .002), mat('imlab', (.85, .66, .28), .5), (0, 0, rz), 0)
    flat('競馬場', x, y, z + .091, .085, shu(), rz)
    for i, (dx, dy, a) in enumerate(((.27, -.02, .3), (.30, .10, -.5), (.12, -.2, 1.3))):
        p = (x + dx * c - dy * s, y + dx * s + dy * c, z + .008); box(p, (.19, .012, .012), mat('istick', (.72, .52, .30), .8), (0, 0, a), 0); ball((p[0] + .1 * math.cos(a), p[1] + .1 * math.sin(a), z + .01), .014, char() if i else shu(), (1.4, 1, 1))
    mark(x, y, z + .09)


def t_staff(x, y, z=.0):
    d = mat('ident', (.010, .007, .005), .9)
    for dx, dy, a in ((0, 0, 1), (-.36, .30, .8)): lathe([(.062, 0), (.066, .010), (.094, .012), (.10, 0)], d, (x + dx, y + dy, z + .004), 40, scale=a * 1.15); cyl((x + dx, y + dy, z + .004), .066 * a, .004, mat('ident2', (.03, .02, .013), .95, bump=.8, scale=30))
    mark(x, y, z)


def t_nail(x, y, z=.02):
    n = mat('inail', (.005, .004, .007), .06, coat=1)
    ball((x, y, z + .02), .085, n, (.75, 1.25, .30)); box((x, y + .07, z + .043), (.075, .018, .006), gold(), (0, 0, 0), .002); ball((x + .1, y - .07, z + .008), .02, n, (1, 1.5, .3)); mark(x, y, z + .03)


def t_ink(x, y, z=.018):
    m = mat('iink', (.004, .02, .42), .08, coat=1); r = random.Random(7)
    ball((x, y, z), .075, m, (1.2, .9, .10)); ball((x + .06, y + .05, z), .05, m, (1, 1, .1))
    for i in range(22): a, d = r.uniform(0, 6.28), r.uniform(.08, .27); ball((x + d * math.cos(a), y + d * math.sin(a), z), r.uniform(.006, .02), m, (1, 1, .25))
    mark(x, y, z)


def t_thread(x, y, z=.02):
    m = mat('ithread', (.93, .93, .95), .7, emit=(1, 1, 1), strength=.10); r = random.Random(5)
    for k in range(4): tube([(x + r.uniform(-.15, .15) + .04 * i * (1 if k % 2 else -1), y + r.uniform(-.10, .10), z + r.uniform(0, .04)) for i in range(9)], .0055, m)
    mark(x, y, z + .02)


# ---- 七人の罪
def soichi_ledger():
    ground('boards')
    for s in (-1, 1):
        box((s * .43, 0, .05), (.84, 1.16, .08), old(), (0, s * -.03, 0), .01); sheet(s * .425, 0, .82, 1.12, 0, .115, (['黒椿商事帳簿', '入金三千二百万', '出金一千八百万', '差引残高不明', '繰越壱千四百万', '貸付金四百万', '以上相違ナシ'] if s > 0 else ['月末〆', '横線訂正印', '二重線ニテ抹消', '改メ金四千万', '社長決裁', '用途不問', '帳尻合ワセ']), .085, curl=.022, seed=s, red=() if s > 0 else (2, 3))
    box((0, 0, .02), (1.78, 1.24, .03), mat('icover', (.02, .03, .07), .6, bump=.4, scale=40), bevel=.01); box((-.33, .16, .150), (.012, .8, .004), shu(), (0, 0, .03), 0); t_ash(.05, -.16, .125)


def soichi_forge():
    ground('lacquer')
    for i, (x, y, a) in enumerate(((-.72, .28, .3), (.58, .42, -.25), (-.28, -.1, .08), (.22, .1, -.1))): sheet(x, y, .72, .98, a, .012 + i * .02, ['黒椿玄蔵', '黒椿玄蔵', '黒椿玄藏', '黒椿玄蔵', '黒椿去蔵'], .10, seed=i, red=(2,) if i % 2 else ())
    lathe([(0, 0), (.15, 0), (.16, .02), (.16, .07), (.145, .07), (.14, .05), (0, .05)], ceramic(), (.88, -.42, .02)); cyl((.88, -.42, .062), .138, .03, shu()); cyl((.62, -.62, .07), .045, .34, mat('iivory', (.80, .70, .50), .3, coat=.5), (PI / 2, 0, 1.1)); t_ash(-.35, -.62)


def hisako_affair():
    ground('wet')
    for x, y, c, a in ((-.52, .22, (.50, .010, .02), .45), (.40, .34, (.035, .05, .20), -.5)):
        m = mat(f'ikasa{x}', c, .35, coat=.6, bump=.15, vary=.15); o = lathe([(0, .30), (.05, .295), (.62, .02), (.63, .0), (.60, .015), (.04, .27)], m, (x, y, .2), 24, (a * .55, a, 0))
        for i in range(24):
            q = 2 * PI * i / 24; t = tube([(0, 0, .305), (.63 * math.cos(q), .63 * math.sin(q), .012)], .0055, lacquer()); t.parent = o
        t = cyl((0, 0, .32), .03, .08, brass()); t.parent = o
    r = random.Random(1)
    for i in range(120): ball((r.uniform(-1.4, 1.4), r.uniform(-1, 1), .003), r.uniform(.006, .022), mat('idrop', (.3, .4, .6), .03, coat=1), (1, 1, .35))
    t_scent(.02, -.42)


def hisako_insurance():
    ground('cloth'); box((-.15, .25, .03), (1.3, .95, .02), mat('ienv', (.42, .25, .11), .8, bump=.3, vary=.15), (0, 0, .12), .003)
    sheet(.05, .05, .98, 1.12, -.07, .05, ['保険証券　第参號', '被保険者　黒椿玄蔵', '受取人　緋沙子', '金　伍億圓也', '此ノ件夫ニハ内密', '椿生命保険相互'], .10, red=(3,)); cyl((-.32, -.32, .085), .10, .02, shu()); flat('印', -.32, -.32, .097, .11, gold())
    tube([(-1.0, -.4, .03), (-.6, -.55, .08), (-.2, -.62, .05), (.25, -.66, .03)], .012, shu()); tube([(.5, -.62, .03), (.8, -.5, .07), (1.1, -.6, .03)], .012, shu()); t_scent(.72, -.32)


def renji_debt():
    ground('stone'); sheet(-.15, .1, 1.0, 1.3, .1, .014, ['借用書', '一金八千万圓也', '期日迄ニ返済ナキ', '場合ハ右ノ腕ニテ', '支払フ事', '黒椿蓮司'], .125, red=(1,), curl=.05)
    b = mat('iblood', (.20, .002, .004), .12, coat=1); r = random.Random(2); ball((-.42, -.28, .03), .10, b, (.8, 1.2, .06))
    for i in range(30): a, d = r.uniform(0, 6.28), r.uniform(.08, .4); ball((-.42 + d * math.cos(a), -.28 + d * math.sin(a), .032), r.uniform(.005, .022), b, (1, 1, .2))
    t_match(.72, -.36)


def renji_calls():
    """親機。三度の発信記録が、細長い紙に刷られて垂れている"""
    ground('wood'); d = lacquer(); br = brass()
    box((-.42, .22, .09), (.98, .80, .18), d, bevel=.05); box((-.42, .34, .23), (.80, .46, .14), d, (.18, 0, 0), .05)
    for s in (-1, 1): box((-.42 + s * .20, .46, .36), (.07, .12, .12), d, bevel=.02)
    tube([(-.93, .46, .43), (-.80, .46, .50), (-.42, .46, .52), (-.04, .46, .50), (.09, .46, .43)], .052, d)
    for s in (-1, 1): lathe([(0, 0), (.10, 0), (.125, .03), (.115, .09), (.06, .12), (0, .12)], d, (-.42 + s * .50, .46, .35), 40)
    cyl((-.42, .10, .245), .235, .022, br, (.30, 0, 0), 64); cyl((-.42, .095, .262), .085, .014, paper(), (.30, 0, 0), 48)
    for i in range(10):
        a = .9 + i * .50; cyl((-.42 + .162 * math.cos(a), .098 + .155 * math.sin(a), .258 + .048 * math.sin(a)), .031, .012, sumi(), (.30, 0, 0), 24)
    tube([(-.92, .10, .08), (-1.10, -.02, .03), (-1.02, -.26, .03), (-1.22, -.40, .03), (-1.12, -.62, .03), (-1.36, -.74, .03)], .016, d)
    box((.46, .42, .10), (.50, .34, .20), d, bevel=.03); box((.46, .245, .145), (.38, .02, .03), br, bevel=.004); ball((.63, .30, .205), .014, mat('iled', (.9, .05, .03), .3, emit=(1, .06, .03), strength=9))
    N, W, H = 44, .56, 1.02; v, f = [], []
    def Z(t): return .020 + .13 * max(0, 1 - t * 4.2) ** 2 + .045 * max(0, t - .80) * 5 * max(0, t - .80) * 5
    for j in range(N + 1):
        t = j / N
        for i in (0, 1): v.append(((i - .5) * W, -t * H, Z(t)))
    for j in range(N): f.append((j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2))
    me = bpy.data.meshes.new('strip'); me.from_pydata(v, [], f); me.materials.append(paper())
    for p in me.polygons: p.use_smooth = True
    _obj_link(me, (.46, .23, 0), .05)
    for i, (t, sz, m) in enumerate((('発信　書斎', .078, sumi()), ('宛先　蓮司', .078, sumi()), ('一　二十二時半', .064, sumi()), ('二　二十二時半', .064, sumi()), ('三　二十二時半', .064, shu()))):
        y = -.02 - i * .138; flat(t, .47 + (.23 - y) * .05, y, .040, sz, m, .05)
    o = lathe([(.150, 0), (.164, .004), (.150, .008)], shu(), (.500, -.565, .046), 48); o.scale = (1.72, .50, 1); mark(.500, -.565, .05)


def gonchi():
    """言質。口にした言葉を書き取った短冊"""
    ground('indigo'); sheet(-.10, .06, .56, 1.38, .12, .014, ['言質'], .34, curl=.02, seed=4)
    lathe([(0, 0), (.026, 0), (.030, .05), (.030, .95), (.018, 1.02), (0, 1.03)], mat('ifude', (.30, .13, .05), .35, coat=.6), (.86, -.42, .05), 24, (PI / 2, 0, PI + .32)); lathe([(0, 0), (.034, .02), (.030, .12), (0, .24)], sumi(), (.86, -.42, .05), 20, (PI / 2, 0, .32))
    ball((.98, -.62, .012), .05, sumi(), (1.4, 1, .08)); lathe([(.10, 0), (.112, .004), (.10, .008)], shu(), (.02, -.42, .04), 40); flat('聴', .02, -.42, .044, .12, shu(), .12); mark(.02, -.42, .05)


def renji_fake():
    ground('tatami'); box((-.1, .12, .02), (1.55, 1.0, .02), mat('brocade', (.10, .012, .03), .6, bump=.4, scale=60, vary=.4), (0, 0, .06), 0); sheet(-.1, .12, 1.32, .76, .06, .034, (), curl=.006)
    for i in range(3): tube([(-.7, .0 + .05 * i, .05), (-.4, .28 - .06 * i, .05), (-.15, .06 + .05 * i, .05), (.2, .34 - .08 * i, .05), (.48, .08, .05)], .022 - .006 * i, sumi(), True)
    cyl((.28, .34, .046), .085, .004, shu()); flat('真筆', .42, -.12, .05, .09, shu())
    for x in (-.9, .7): cyl((x, .12 + x * .06, .07), .06, 1.22, lacquer(), (PI / 2, 0, .06)); [cyl((x - .035 * s, .12 + x * .06 + s * .64, .07), .072, .08, gold(), (PI / 2, 0, .06)) for s in (-1, 1)]
    t_match(.28, -.66, .02, -.2)


def chiyo_child():
    ground('tatami'); box((-.25, .25, .05), (.52, .30, .1), lacquer(), bevel=.02); box((-.25, .25, .13), (.40, .22, .06), gold(), bevel=.02); box((-.25, .25, .52), (.32, .06, .74), lacquer(), bevel=.03); box((-.25, .215, .52), (.24, .01, .62), mat('iblank', (.02, .012, .016), .18, coat=1), bevel=.01)
    lathe([(0, .0), (.16, 0), (.14, .06), (.02, .12), (0, .12)], gold(), (-.25, .25, .87), 4, scale=.9)
    lathe([(0, 0), (.09, 0), (.11, .02), (.13, .19), (.12, .19), (.10, .03), (0, .03)], ceramic(), (.32, .02, .0)); cyl((.32, .02, .15), .118, .01, mat('iwater', (.05, .12, .20), .02, coat=1)); kiku((.62, .16, .05), .13); t_staff(.30, -.52)


def chiyo_sake():
    ground('dirt'); g = mat('ibottle', (.012, .05, .022), .06, coat=1); lathe([(0, 0), (.20, 0), (.215, .03), (.215, .62), (.16, .80), (.062, .95), (.058, 1.22), (.075, 1.23), (.075, 1.28), (.05, 1.28), (.045, .95), (0, .9)], g, (-.62, .24, .215), 48, (0, PI / 2, .13))
    box((-.30, .288, .435), (.38, .26, .006), paper(), (0, 0, .13), 0); flat('古酒\n椿', -.30, .29, .441, .115, sumi(), .13 - PI / 2 + PI / 2); ball((.95, .36, .06), .05, mat('icork', (.45, .27, .13), .9, bump=.6, scale=20), (1, 1, 1.3))
    sheet(-.72, -.42, .36, .62, .35, .02, ['出荷済', '一箱'], .125, red=(0,)); tube([(-.62, -.13, .03), (-.5, .05, .06), (-.42, .2, .2)], .007, shu()); t_staff(.42, -.46)


def hina_leak():
    ground('tile')
    for a in (.4, 2.5, 4.6): tube([(-.32, .30, .80), (-.32 + .34 * math.cos(a), .30 + .34 * math.sin(a), .4), (-.32 + .50 * math.cos(a), .30 + .50 * math.sin(a), .02)], .022, iron())
    cyl((-.32, .30, .82), .05, .10, lacquer()); box((-.32, .24, 1.0), (.62, .05, .34), lacquer(), (-.5, 0, 0), .02); scr = mat('iscr', (.1, .02, .04), .3, emit=(1, .07, .14), strength=1.1); box((-.32, .213, 1.015), (.56, .01, .28), scr, (-.5, 0, 0), .01)
    text('● 配信中', (-.32, .200, 1.022), .10, white(), (PI / 2 - .5, 0, 0)); cyl((.52, -.30, .008), .27, .02, silver())
    for i in range(8): box((.52, -.30 - .19 + i * .054, .02), (.40 * math.sqrt(max(.1, 1 - ((i - 3.5) / 4.4) ** 2)), .022, .006), lacquer(), bevel=0)
    t_nail(.56, -.30, .022)


def hina_expelled():
    ground('stone'); r = random.Random(4); sheet(-.12, .16, 1.0, 1.15, .16, .03, ['退学通知', '黒椿ひな殿', '右ノ者', '出席不良ニ付', '学籍ヲ除ク'], .135, burn=.24, seed=3, curl=.07)
    for i in range(130): a, d = r.uniform(0, 6.28), abs(r.gauss(0, .42)); box((.28 + d * math.cos(a), -.32 + d * .6 * math.sin(a), .015), (r.uniform(.02, .10), r.uniform(.02, .07), .004), char() if i % 3 else ashm(), (r.uniform(-.4, .4), r.uniform(-.4, .4), r.uniform(0, 3)), 0)
    t_nail(.45, -.40, .04)


def makabe_license():
    ground('stone'); r = random.Random(6)
    for i in range(900): a, d = r.uniform(0, 6.28), abs(r.gauss(0, .5)); ball((d * math.cos(a), d * .75 * math.sin(a), .03 * max(0, 1 - d)), r.uniform(.006, .028), ashm(), (r.uniform(1, 2), 1, .4))
    for i in range(9): cyl((r.uniform(-.9, .9), r.uniform(.1, .7), .06), .07, .36, char(), (PI / 2, 0, r.uniform(0, 3)), 10)
    box((-.08, .02, .10), (.98, .62, .03), mat('ilic', (.03, .05, .11), .4, coat=.4, bump=.2), (.05, .04, .1), .012); sheet(-.08, .02, .90, .54, .1, .13, (), curl=.01); flat('弁護士証', -.10, .14, .148, .15, sumi(), .1); flat('真壁理人', -.17, -.03, .148, .10, sumi(), .1); flat('失効', .22, -.12, .152, .15, shu(), .28); t_ink(-.32, -.44, .05)


def makabe_double():
    ground('cloth')
    for i, (x, a) in enumerate(((-.42, .10), (.36, -.08))): sheet(x, .14, .80, 1.12, a, .014 + .02 * i, ['土地売買契約書', '所在　黒椿邸全域', '売主　真壁理人', '買主　' + ('甲野商会' if i else '乙川興業'), '代金壱億圓也'], .105, red=(3,), seed=i)
    cyl((.05, -.54, .05), .034, 1.0, lacquer(), (PI / 2, 0, 1.35), 24); lathe([(0, 0), (.03, 0), (.006, .14), (0, .15)], gold(), (-.44, -.65, .05), 16, (PI / 2, 0, 1.35 + PI)); t_ink(-.62, -.52, .016)


def haitani_silver():
    ground('dirt'); w = mat('ikiri', (.46, .28, .14), .7, bump=.25, scale=5, vary=.3, stretch=(1, 6, 6), kind='wood')
    box((-.2, .2, .03), (1.2, .85, .05), w); [box((-.2 + s * .59, .2, .22), (.05, .85, .40), w) for s in (-1, 1)]; [box((-.2, .2 + s * .41, .22), (1.2, .05, .40), w) for s in (-1, 1)]; text('銀器', (-.2, -.242, .22), .19, sumi())
    r = random.Random(2)
    for i in range(26): ball((-.2 + r.uniform(-.45, .45), .2 + r.uniform(-.28, .28), .16 + r.uniform(0, .13)), r.uniform(.08, .15), stone(), (1.2, r.uniform(.7, 1), .7))
    box((.72, .34, .30), (.06, .86, .62), w, (0, -.45, .2), .01); sheet(.55, -.52, .44, .5, -.15, .015, ['搬出記録', '銀器一式'], .10); t_thread(-.42, -.50)


def haitani_name():
    ground('wood'); box((-.1, .1, .03), (1.0, 1.26, .05), old(), (0, 0, .1), .01); sheet(-.1, .1, .98, 1.24, .1, .07, ['戸籍', '本籍　不明', '灰谷朔', '昭和五十八年死亡', '右同人ニ成代ル者有', '除籍'], .12, m=old(), burn=.15, seed=8, red=(5,)); t_thread(.42, -.46, .05)


# ---- 誰もいなかった証
def e_butsuma():
    ground('indigo'); a = .08; sheet(0, .05, 1.5, 1.1, a, .014, (), m=white(), curl=.02); box((0, .09, .045), (1.36, .88, .004), mat('iph', (.05, .05, .055), .3, coat=.6), (0, 0, a), 0); g = [mat(f'igr{i}', (c, c, c * 1.03), .5) for i, c in enumerate((.14, .32, .62))]
    for i in range(9): box((-.60 + i * .15, .30 - .0, .049), (.07, .34, .003), g[1], (0, 0, a), 0)
    for w, y, q in ((.62, .16, 0), (.48, .23, 1), (.34, .30, 0)): box((0, y, .051), (w, .07, .004), g[q], (0, 0, a), 0)
    box((0, .39, .053), (.13, .16, .004), g[2], (0, 0, a), .0)
    for x in (-.36, -.12, .12, .36): box((x, -.16 + x * a, .051), (.17, .10, .004), g[1], (0, 0, a), .0)
    flat('無人', .54, -.28, .075, .10, shu(), a); mark(0, -.16, .05)


def e_kitchen():
    ground('boards'); lathe([(0, 0), (.26, 0), (.27, .02), (.27, .30), (.25, .30), (.25, .24), (0, .24)], silver(), (-.62, .36, .0)); cyl((-.62, .36, .25), .245, .02, mat('iwax', (.80, .55, .22), .25, coat=.6)); text('床蝋', (-.62, .085, .16), .17, shu())
    box((.1, .42, .06), (.52, .17, .06), wood(), (0, 0, .4), .02); r = random.Random(3)
    for i in range(150): cyl((.1 + r.uniform(-.23, .23), .42 + r.uniform(-.07, .07) + .1 * 0, .02), .004, .05, white(), (0, 0, 0), 5)
    # 蝋を引いた面。板目が透け、拭いた弧が一筋も途切れていない
    m = mat('ishine', (.20, .085, .035), .04, coat=1, bump=.05, scale=6, vary=.35); s = mat('iswipe', (.52, .27, .10), .10, coat=1)
    for i in range(-3, 9): box((.02 + i * .18, -.46, .004), (.172, .66, .010), m, bevel=.004)
    for k in range(5):
        for a in range(34): q = .35 + a * .068; box((-.42 + k * .36 + .27 * math.cos(q), -.66 + .30 * math.sin(q), .0095), (.022, .006 + .003 * (a % 3), .002), s, (0, 0, q + PI / 2), 0)
    mark(.3, -.46, .01)


def e_kura():
    ground('wood'); box((-.1, .12, .11), (.86, 1.2, .2), iron(), (0, 0, .06), .04); box((-.12, .47, .225), (.62, .28, .02), mat('ilcd', (.01, .06, .03), .2, coat=1, emit=(.05, .8, .25), strength=.22), (0, 0, .06), .01); flat('施錠中', -.12, .47, .238, .16, mat('ilcdt', (.1, 1, .4), .5, emit=(.15, 1, .4), strength=2.2), .06)
    for i in range(9): x, y = -.29 + (i % 3) * .19, .18 - (i // 3) * .19; box((x, y, .225), (.145, .145, .04), silver(), (0, 0, .06), .02); flat('一二三四五六七八九'[i], x, y, .248, .08, sumi(), .06)
    sheet(.72, -.05, .42, 1.1, -.1, .015, ['開閉記録', '夕刻　施錠', '以後　開扉ナシ'], .105, red=(2,)); mark(.66, -.02, .03)


def e_garden():
    ground('dirt'); r = random.Random(5)
    for i in range(12): ball((r.uniform(-1.4, 1.4), r.uniform(-.9, 1), -.012), r.uniform(.12, .34), mat('ipud', (.03, .04, .06), .02, coat=1), (1.6, 1, .07))
    for i in range(60): ball((r.uniform(-1.5, 1.5), r.uniform(-1, 1.1), .0), r.uniform(.012, .05), stone(), (1.2, 1, .6))
    for s in (-1, 1):
        box((-.55 + s * .20, .32, .11), (.28, .66, .06), mat('igeta', (.36, .19, .09), .5, bump=.2, vary=.3), (0, 0, .08), .03); [box((-.55 + s * .20, .32 + d, .045), (.26, .06, .09), woodx(), (0, 0, .08)) for d in (-.17, .17)]
        tube([(-.55 + s * .20 - .12, .20, .14), (-.55 + s * .20, .47, .23), (-.55 + s * .20 + .12, .20, .14)], .018, shu())
    for i in range(3): higan((.86 + i * .13, .5, 0), .45, .13, seed=i)
    mark(.2, -.42, .0)


def e_hanare():
    ground('boards'); r = random.Random(9); d = mat('idust', (.40, .37, .36), 1, bump=.5, scale=50, vary=.15)
    for i in range(-4, 5): box((i * .36, .05, .004), (.345, 2.4, .010), d, bevel=0)
    for i in range(300): ball((r.uniform(-1.5, 1.5), r.uniform(-1, 1.1), .01), r.uniform(.005, .02), ashm(), (1.4, 1, .5))
    tube([(-.35, -.30, .012), (-.05, -.22, .012), (.38, -.32, .012)], .034, mat('iclean', (.10, .04, .02), .2, coat=.6)); ball((-.75, .45, .06), .06, ashm()); box((-.62, .46, .10), (.5, .10, .08), white(), (0, 0, .3), .03); mark(.0, -.24, .02)


def e_kyakuma():
    ground('lacquer')
    for s in (-1, 1): box((s * .66, .05, .03), (1.28, 1.9, .06), goldleaf(), bevel=.005); box((s * .04, .05, .045), (.07, 1.9, .08), lacquer())
    for x in (-.62, .62): box((x, -.05, .10), (.13, .40, .09), iron(), bevel=.02); [ball((x, -.05 + d, .15), .03, brass()) for d in (-.15, .15)]
    box((0, -.05, .19), (1.75, .16, .13), wood(), bevel=.02); [box((s * .62, -.05, .19), (.15, .22, .16), iron(), bevel=.02) for s in (-1, 1)]; mark(0, -.05, .26)


def e_garage():
    ground('stone')
    for i in range(9): cyl((0, .9 - i * .15, .05), .075, 3.2, mat('ishut', (.20, .20, .24), .35, .8, bump=.3, scale=9, vary=.3), (0, PI / 2, 0), 14)
    box((0, -.52, .07), (3.2, .12, .12), iron()); box((0, -.52, .22), (.36, .16, .30), brass(), bevel=.04); tube([(-.11, -.52, .36), (-.11, -.52, .56), (.11, -.52, .56), (.11, -.52, .36)], .028, silver())
    for i in range(14): o = lathe([(.05, -.012), (.062, 0), (.05, .012), (.038, 0), (.05, -.012)], iron(), (.42 + i * .075, .0 - .3 * math.sin(i * .5), .14), 18, (PI / 2 if i % 2 else 0, 0, .3)); o.scale = (1.3, .9, 1)
    flat('故障', -.62, .12, .14, .26, shu(), .1); mark(0, -.60, .24)


def e_bath():
    ground('boards')
    for s in (-1, 1): box((s * .72, 0, .04), (1.4, 2.4, .07), mat('ihinoki', (.36, .19, .09), .45, bump=.25, scale=4, vary=.35, stretch=(9, 1, 1), kind='wood'), bevel=.01)
    sheet(0, .06, .62, 1.34, .05, .09, ['修繕中', '開ケルベカラズ', '黒椿家'], .155, curl=.006, red=(1,)); cyl((-.02, -.44, .107), .105, .005, shu()); flat('封', -.02, -.44, .112, .14, white(), .05); [box((x, y, .10), (.20, .10, .004), mat('itape', (.60, .52, .38), .5), (0, 0, a), 0) for x, y, a in ((-.31, .68, .7), (.31, .70, -.7), (-.33, -.54, -.7), (.30, -.56, .7))]; mark(0, -.44, .11)


def e_attic():
    ground('boards'); w = mat('ilad', (.33, .19, .09), .6, bump=.3, scale=5, vary=.3, stretch=(6, 1, 6), kind='wood')
    for s in (-1, 1): box((s * .30 - .12, .1, .14), (.10, 2.6, .08), w, (0, 0, .16)); tube([(s * .30 - .30, 1.05, .18), (s * .30 - .33, 1.2, .26), (s * .30 - .33, 1.25, .1)], .03, iron())
    for i in range(6): cyl((-.12 - (-.85 + i * .34) * .16, -.75 + i * .34, .15), .035, .62, w, (0, PI / 2, .16), 16)
    sheet(.72, -.30, .40, .72, -.2, .02, ['梯子', '納屋へ仕舞'], .12); tube([(.6, .06, .04), (.4, .02, .12), (.18, .0, .2)], .009, shu()); mark(.72, -.28, .03)


def e_chashitsu():
    ground('wood'); [box((s * .95, .1, .10), (.12, 2.2, .20), woodx(), bevel=.01) for s in (-1, 1)]; box((0, .92, .10), (2.0, .12, .20), wood(), bevel=.01); m = mat('iweb', (.9, .92, 1), .3, emit=(.8, .88, 1), strength=.35); c = (.02, .12); r = random.Random(3); R = []
    for i in range(18): a = 2 * PI * i / 18; d = min(.88 / max(.05, abs(math.cos(a))), .82 / max(.05, abs(math.sin(a)))); R.append((a, d)); tube([(*c, .16), (c[0] + d * math.cos(a), c[1] + d * math.sin(a), .18)], .0036, m)
    for k in range(1, 12):
        q = k / 12
        for i in range(18): (a, d), (b, e) = R[i], R[(i + 1) % 18]; d, e = min(d, .95), min(e, .95); h = (a + b if b > a else a + b + 2 * PI) / 2; g = min(d, e) * q * .93; tube([(c[0] + d * q * math.cos(a), c[1] + d * q * math.sin(a), .165), (c[0] + g * math.cos(h), c[1] + g * math.sin(h), .16), (c[0] + e * q * math.cos(b), c[1] + e * q * math.sin(b), .165)], .0026, m)
    ball((*c, .19), .055, lacquer(), (1, 1.4, .8)); ball((c[0], c[1] - .08, .19), .03, shu())
    for s in (-1, 1): [tube([(c[0], c[1] - .03 + .03 * j, .2), (c[0] + s * .10, c[1] + .10 * (j - 1), .26), (c[0] + s * .19, c[1] + .17 * (j - 1), .17)], .006, lacquer()) for j in range(4)]
    mark(c[0], c[1], .2)


def e_cellar():
    ground('stone'); y = mat('iyel', (.85, .50, .02), .5, bump=.2, vary=.2); box((0, .14, .06), (1.5, 1.0, .06), y, (0, 0, .05), .02)
    for j in (-.40, .68): [box((-.62 + i * .25, .0 + j + i * .0125, .094), (.12, .13, .004), sumi(), (0, 0, .6), 0) for i in range(6)]
    flat('酸欠', 0, .26, .095, .40, sumi(), .05); flat('封鎖中　開扉ヲ禁ズ', 0, -.10, .095, .125, shu(), .05)
    for i in range(24): o = lathe([(.05, -.012), (.062, 0), (.05, .012), (.038, 0), (.05, -.012)], iron(), (-1.2 + i * .10, -.60 + .07 * math.sin(i * .6), .06), 18, (PI / 2 if i % 2 else .2, 0, 0)); o.scale = (1.4, .9, 1)
    box((.05, -.62, .12), (.24, .24, .12), brass(), bevel=.03); mark(0, -.10, .1)


# ---- 昨夜の事実
def s_taste():
    ground('wood')
    for x, c, sp in ((-.52, '塩', '糖'), (.30, '糖', '塩')):
        lathe([(0, 0), (.25, 0), (.29, .06), (.30, .40), (.24, .50), (.25, .53), (.20, .53), (.19, .46), (0, .44)], ceramic(), (x, .30, 0)); ball((x, .30, .44), .20, mat('isalt', (.92, .92, .95), .9, bump=.8, scale=60), (1, 1, .35)); text(c, (x, .30 - .302, .24), .24, shu())
        o = lathe([(0, .10), (.03, .10), (.05, .07), (.03, .04), (.22, .02), (.25, 0), (0, 0)], ceramic(), (x + .02, -.48, .01)); flat(sp, x + .02, -.62, .055, .13, shu())
    box((.86, -.25, .03), (.09, .56, .03), woodx(), (0, 0, -.4), .015); ball((.98, .06, .05), .10, woodx(), (1, 1.2, .35)); mark(.32, -.56, .05)


def s_incense():
    ground('cloth'); box((-.25, .34, .06), (1.35, .42, .10), mat('ikobako', (.10, .02, .05), .4, coat=.6, bump=.2), (0, 0, .05), .01); box((-.25, .34, .115), (1.25, .32, .01), lacquer(), (0, 0, .05), 0); r = random.Random(2)
    for i in range(26): cyl((-.1 + r.uniform(-.03, .03), -.20 + (i % 9) * .036 - .14, .025 + (i // 9) * .024), .013, 1.35, mat('isenko', (.06, .13, .07), .8, bump=.3, vary=.3), (0, PI / 2, r.uniform(-.03, .03)), 8)
    for i in range(70): ball((r.uniform(-.8, .6), r.uniform(-.55, .02), .075 + r.uniform(-.05, 0)), r.uniform(.006, .017), mat('idrop', (.3, .4, .6), .03, coat=1), (1, 1, .7))
    box((-.1, -.2, .09), (.16, .40, .05), paper(), (0, 0, .02), .01); [box((.55 + i * .13, -.55 + .07 * i, .02), (.26, .014, .014), char() if i % 2 else mat('istick', (.72, .52, .30), .8), (0, 0, .5 + i), 0) for i in range(4)]; mark(.58, -.22, .06)


def _clock(x, y, r, h, m, z=.0, nums=True, mr=brass):
    lathe([(0, 0), (r, 0), (r * 1.10, .03), (r * 1.10, .09), (r * .98, .11), (r * .96, .07), (0, .07)], mr(), (x, y, z), 64); cyl((x, y, z + .075), r * .96, .006, mat('idial', (.80, .74, .60), .4, coat=.6, bump=.1, vary=.08), seg=64)
    for i in range(12):
        a = PI / 2 - 2 * PI * (i + 1) / 12
        if nums: flat(['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'][i], x + r * .76 * math.cos(a), y + r * .76 * math.sin(a), z + .082, r * .17)
        else: box((x + r * .8 * math.cos(a), y + r * .8 * math.sin(a), z + .082), (r * .16, r * .03, .004), sumi(), (0, 0, a), 0)
    for t, l, w in ((h, .48, .06), (m, .70, .035)): a = PI / 2 - 2 * PI * t; box((x + r * l * .45 * math.cos(a), y + r * l * .45 * math.sin(a), z + .092), (r * l, r * w, .006), lacquer(), (0, 0, a), .002)
    cyl((x, y, z + .096), r * .06, .02, brass())


def s_clock():
    ground('wood'); _clock(-.05, .10, .78, 3.7 / 12, .70, nums=True); cyl((.98, -.35, .05), .13, .03, brass()); tube([(.98, -.24, .05), (1.02, .2, .06), (1.0, .7, .05)], .014, brass()); r = random.Random(1)
    for i in range(80): ball((r.uniform(-.7, .6), r.uniform(-.55, .75), .09), r.uniform(.002, .007), ashm()); 
    mark(-.05, .10, .11)


def s_bath():
    ground('tile'); lathe([(0, 0), (.44, 0), (.47, .04), (.47, .56), (.36, .72), (.12, .78), (.10, .90), (0, .90)], copper(), (-.38, .34, 0), 56); [lathe([(.475, 0), (.49, .02), (.475, .04)], brass(), (-.38, .34, z)) for z in (.10, .48)]
    o = lathe([(0, 0), (.20, 0), (.22, .02), (.22, .07), (.19, .07), (.19, .05), (0, .05)], brass(), (-.24, -.24, .36), 40, (PI / 2 - .55, 0, .2)); o.scale = (1.3, 1.3, 1.3); q = cyl((0, 0, .055), .19, .004, white()); q.parent = o; q = box((-.07, -.05, .062), (.17, .02, .006), shu(), (0, 0, .62), 0); q.parent = o
    for t, a in (('湯', .8), ('氷', 3.75)): q = text(t, (.12 * math.cos(a), .12 * math.sin(a), .060), .085, sumi(), (0, 0, 0)); q.parent = o
    for i in range(9): lathe([(0, 0), (.004, 0), (.03, .22), (.035, .24), (0, .24)], ice(), (.30 + .085 * i, .28, .34 - .02 * (i % 3)), 12, scale=1 + .3 * (i % 2))
    tube([(.0, .34, .58), (.4, .30, .60), (1.15, .28, .58)], .045, copper()); r = random.Random(3); [box((.52 + r.uniform(-.3, .5), -.42 + r.uniform(-.2, .2), .06), (.17, .15, .12), ice(), (r.uniform(-.2, .2), .1, r.uniform(0, 3)), .03) for i in range(7)]; mark(-.24, -.30, .40)


def s_cold():
    ground('lacquer'); v = lathe([(0, 0), (.20, 0), (.22, .03), (.34, .24), (.35, .40), (.24, .62), (.20, .70), (.25, .75), (.23, .75), (.18, .69), (0, .66)], mat('icel', (.10, .22, .20), .15, coat=1, bump=.1, vary=.15), (-.15, .22, 0), 56); ball((-.15, .22, .73), .20, ice(), (1, 1, .42)); r = random.Random(6)
    for i in range(26): a = r.uniform(0, 6.28); ball((-.15 + .22 * math.cos(a), .22 + .22 * math.sin(a), .72 + r.uniform(-.03, .05)), r.uniform(.02, .06), ice(), (1, 1, 1.2))
    for i in range(8): a = -PI / 2 + (i - 3.5) * .3; lathe([(0, 0), (.003, 0), (.024, .17), (0, .19)], ice(), (-.15 + .25 * math.cos(a), .22 + .25 * math.sin(a), .55), 10)
    for i in range(3): higan((-.15 + .05 * (i - 1), .22, .72), .28 + .06 * i, .15, seed=i + 3)
    for i in range(60): ball((r.uniform(-1.1, 1), r.uniform(-.8, .5), .003), r.uniform(.012, .05), ice(), (1, 1, .12))
    mark(-.10, .06, .74)


def s_voice():
    ground('cloth'); W = [['寒イ'], ['塩ガ', '甘イ'], ['声ガ', '出ン'], ['黙レ'], ['茶ハ', '無イノカ']]
    for i, (x, y, a) in enumerate(((-.80, .50, .14), (.74, .52, -.12), (-.74, -.36, -.08), (.70, -.36, .1), (-.02, .06, .03))): sheet(x, y, .62, .80, a, .012 + .022 * i, W[i], .22, seed=i, curl=.05)
    cyl((1.14, -.24, .05), .028, .9, mat('ifude', (.50, .27, .10), .4, coat=.5), (PI / 2, 0, -.25), 20); lathe([(0, 0), (.004, 0), (.034, .10), (.028, .17), (0, .17)], sumi(), (.96, -.83, .05), 16, (-PI / 2, 0, -.25)); mark(-.02, .06, .12)


def s_koto():
    ground('tatami'); w = mat('ikoto', (.30, .13, .05), .3, bump=.2, scale=3, vary=.5, coat=.6, stretch=(1, 8, 1), kind='wood'); box((0, .08, .12), (3.4, .92, .18), w, (0, 0, .06), .05)
    st = mat('istr', (.92, .86, .66), .4, emit=(1, .9, .6), strength=.05)
    for i in range(9):
        y = -.26 + i * .085
        if i == 3: tube([(-1.6, y - .1, .27), (-.7, y - .04, .27), (-.42, y + .04, .42), (-.22, y - .10, .55), (-.34, y - .22, .42), (-.16, y - .30, .33)], .0075, st); tube([(1.6, y + .1, .27), (.6, y + .04, .26), (.34, y - .12, .36), (.18, y - .02, .50), (.32, y + .1, .40)], .0075, st); continue
        cyl((0, y, .265), .0062, 3.3, st, (0, PI / 2, .06), 8); x = -.75 + i * .19; box((x, y + x * .06, .235), (.035, .07, .06), white(), (0, 0, .06), .01)
    mark(.0, -.05, .34)


def s_tea():
    ground('indigo'); t = mat('ichazutsu', (.30, .02, .03), .35, bump=.15, coat=.6, vary=.25); lathe([(0, .02), (.26, .02), (.27, 0), (.28, .02), (.28, .66), (.26, .66), (.26, .05), (0, .05)], t, (-.30, .38, .28), 56, (PI / 2 + .12, 0, .55)); text('茶', (.0, -.02, .62), .01, sumi())
    lathe([(0, 0), (.30, 0), (.30, .20), (.285, .20), (.28, .02), (0, .02)], silver(), (.72, .40, .01), 56); lathe([(0, 0), (.13, 0), (.14, .03), (.17, .26), (.155, .26), (.12, .04), (0, .04)], ceramic(), (.36, -.38, 0), 48); cyl((.36, -.38, .19), .152, .008, mat('iwater', (.25, .34, .42), .02, coat=1)); r = random.Random(3)
    for i in range(12): ball((r.uniform(-.7, .1), r.uniform(-.65, -.3), .012), .014, mat('icha', (.05, .09, .03), .8), (2.2, .6, .6))
    flat('茶葉切れ', -.55, -.55, .012, .001); mark(.02, -.12, .16)


# ---- 人間の体
def b_seconds():
    ground('indigo'); _clock(-.62, .28, .52, 10.2 / 12, .15, nums=False); _clock(.56, .36, .40, 2.6 / 12, .6, nums=False, mr=silver); _clock(.12, -.42, .34, 7.4 / 12, .4, nums=False)
    for i in range(3): box((.92 + i * .10, -.45 + i * .07, .02), (.30, .012, .006), shu(), (0, 0, .6 + i * .8), 0)
    mark(.12, -.42, .1)


def b_heat():
    ground('lacquer'); sheet(0, .06, 2.05, 1.06, .04, .014, (), m=mat('ithermo', (.012, .010, .07), .35, coat=.5), curl=.03); hot = [mat(f'ihot{i}', c, .6, emit=c, strength=.9) for i, c in enumerate(((.75, .03, .10), (1, .28, .02), (1, .85, .2)))]; cold = mat('icoldm', (.03, .10, .32), .6, emit=(.02, .12, .5), strength=.5)
    for i in range(7):
        x = -.81 + i * .27; y = .08 + x * .04
        for k, q in enumerate((1, .72, .42)):
            m = cold if i == 4 else hot[k]
            if i == 4 and k: continue
            o = cyl((x, y + .20, .052 + k * .004), .075 * q, .003, m); o = cyl((x, y - .10, .052 + k * .004), .11 * q, .003, m); o.scale = (1, 2.0, 1)
    mark(-.81 + 4 * .27, .06, .055)


def b_tears():
    ground('lacquer'); r = random.Random(2)
    for i in range(7):
        x = -1.0 + i * .333; dry = i == 4; m = mat('idry', (.92, .90, .88), .8, bump=.25, scale=60, kind='weave') if dry else mat('idamp', (.36, .38, .48), .35, bump=.8, scale=9, vary=.35)
        for k in range(3): box((x + (0 if dry else r.uniform(-.03, .03)), .05 + (.10 if i % 2 else -.10), .02 + k * .03), (.29, .52, .026), m, (0, 0, 0 if dry else r.uniform(-.14, .14)), .010)
        if not dry: ball((x, -.02 + (.10 if i % 2 else -.10), .095), .09, mat('iwetspot', (.14, .15, .24), .1, coat=1), (1, 1.4, .06))
    mark(-1.0 + 4 * .333, -.05, .1)


def b_fever():
    ground('cloth'); sheet(-.18, .08, 1.15, 1.45, .06, .014, (), curl=.03); flat('受付　検温表', -.20, .66, .042, .125, sumi(), .06)
    for i, t in enumerate(('36.4', '36.6', '36.2', '36.8', '36.5', '35.9', '18.2')): y = .44 - i * .165; flat(t, -.16 - y * .06, y, .042, .15, shu() if i == 6 else sumi(), .06); box((-.18, y - .08, .036), (.95, .005, .002), sumi(), (0, 0, .06), 0)
    o = lathe([(.150, 0), (.165, .004), (.150, .008)], shu(), (-.13, -.55, .045), 48); o.scale = (1.5, .7, 1); lathe([(0, 0), (.02, 0), (.045, .06), (.05, .85), (0, .88)], white(), (.78, -.55, .06), 24, (PI / 2, 0, PI + .15)); box((.70, .0, .11), (.05, .26, .01), mat('ilcd2', (.2, .3, .25), .2), (0, 0, .15), 0); mark(-.13, -.55, .05)


# ---- 寄り道
def money():
    ground('boards'); r = random.Random(3)
    for i in range(7):
        x, y, z, a = (((i % 3) - 1) * .62 + r.uniform(-.04, .04), .22 - .3 * (i // 3 % 2), .07 + (i // 3) * .13, r.uniform(-.2, .2)); box((x, y, z), (.58, .28, .12), mat('isatsu', (.60, .55, .40), .8, bump=.5, scale=90, vary=.12, stretch=(1, 1, 30)), (0, 0, a), .004); box((x, y, z), (.10, .286, .126), white(), (0, 0, a), .002); flat('壱萬', x - .17 * math.cos(a), y - .17 * math.sin(a), z + .063, .10, sumi(), a)
    mark(0, 0, .3)


def bead():
    ground('tatami'); w = mat('ijuzu', (.20, .010, .02), .12, coat=1, vary=.4, scale=3)
    for i in range(16): a = .5 + i * .27; ball((-.15 + .62 * math.cos(a), .18 + .46 * math.sin(a), .07), .07, w)
    ball((.30, -.42, .09), .09, w); tube([(.42, -.05, .06), (.40, -.25, .05), (.58, -.44, .03), (.8, -.40, .02)], .007, shu()); mark(.30, -.42, .1)


ITEMS = {n.replace('_', '-'): f for n, f in list(globals().items()) if n.split('_')[0] in ('soichi', 'hisako', 'renji', 'chiyo', 'hina', 'makabe', 'haitani') and callable(f)}
ITEMS |= {'empty-' + n[2:]: f for n, f in list(globals().items()) if n.startswith('e_')}
ITEMS |= {'slip-' + n[2:]: f for n, f in list(globals().items()) if n.startswith('s_')}
ITEMS |= {'body-' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_')}
ITEMS |= {'money': money, 'bead': bead, 'gonchi': gonchi}

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    rooms.ZN, rooms.ZF = 2.0, 4.6
    for nm in (list(ITEMS) if a[0] == 'all' else a[0].split(',')):
        for k in 'cag':
            reset(); W = int(a[3]) if len(a) > 3 else 1280; W = {'c': W, 'a': W * 3 // 4, 'g': W // 2}[k]
            setup(W, W * 3 // 4, (int(a[2]) if len(a) > 2 else 96) // (2 if k == 'a' else 1), exposure=.35); ITEMS[nm](); tall = nm in ('hina-leak', 'slip-cold', 'slip-bath', 'chiyo-child'); cam = camera((0, -2.55, 2.45), (0, .02, .34 if tall else .14), 41 if tall else 49)
            if k == 'c':
                area((-2.2, .8, 2.6), (0, 0, .1), 62, (1, .66, .36), (.7, .7)); area((2.4, 2.2, 1.5), (0, 0, .2), 60, (.26, .36, 1), (1.6, .6)); area((2.4, -1.8, 1.2), (0, 0, .2), 14, (1, .10, .16), (1, 1))
                for o in bpy.data.objects:
                    if o.type == 'LIGHT': o.visible_glossy = False
                point((-1.5, 2.0, 2.3), 26, (1, .74, .46), .10); point((1.7, 1.6, 1.9), 16, (.45, .55, 1), .08)
                for o in bpy.data.objects:
                    if o.type == 'LIGHT': o.visible_glossy = False
                rooms._world((.42, .30, .34), .16)
                bpy.context.view_layer.update(); p = world_to_camera_view(bpy.context.scene, cam, Vector(MARK)); json.dump([round(p.x, 4), round(1 - p.y, 4)], open(os.path.join(a[1], nm + '.json'), 'w'))
            if k == 'a': rooms.albedo(34)
            if k == 'g': rooms.geometry()
            render(os.path.join(a[1], f'{nm}_{k}.png'))
        print('DONE', nm, flush=True)
