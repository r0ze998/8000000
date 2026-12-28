"""背景美術の共通部品。素材・光・小道具をすべて手続きで作る（外部素材なし）。"""
import bpy, math, random, sys
from mathutils import Vector

C = bpy.context
INDIGO = (0.10, 0.16, 0.42)
WARM = (1.0, 0.52, 0.20)
RED = (0.72, 0.010, 0.028)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear(); _FL.clear()


MATS = {}


def mat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0, bump=0.0, scale=8.0, vary=0.0, coat=0.0, trans=0.0, stretch=(1, 1, 1), kind='noise', sheen=0.0):
    """手続き素材。kind: noise 汎用 / wood 木目 / weave 畳目"""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.08
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['Sheen Weight'].default_value = sheen
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    if bump or vary:
        tc = n.new('ShaderNodeTexCoord')
        mp = n.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = stretch
        l.new(tc.outputs['Object'], mp.inputs['Vector'])
        if kind == 'wood':
            t = n.new('ShaderNodeTexNoise')
            t.inputs['Scale'].default_value = scale
            t.inputs['Detail'].default_value = 8
            t.inputs['Distortion'].default_value = 1.6
        elif kind == 'weave':
            t = n.new('ShaderNodeTexWave')
            t.inputs['Scale'].default_value = scale
            t.inputs['Distortion'].default_value = 0.6
        else:
            t = n.new('ShaderNodeTexNoise')
            t.inputs['Scale'].default_value = scale
            t.inputs['Detail'].default_value = 6
        l.new(mp.outputs['Vector'], t.inputs['Vector'])
        fac = t.outputs[1] if kind == 'weave' else t.outputs[0]
        if vary:
            r = n.new('ShaderNodeValToRGB')
            r.color_ramp.elements[0].position = 0.32
            r.color_ramp.elements[1].position = 0.68
            r.color_ramp.elements[0].color = (*[c * (1 - vary) for c in color], 1)
            r.color_ramp.elements[1].color = (*[min(1, c * (1 + vary)) for c in color], 1)
            l.new(fac, r.inputs['Fac'])
            l.new(r.outputs[0], b.inputs['Base Color'])
        if bump:
            bp = n.new('ShaderNodeBump')
            bp.inputs['Strength'].default_value = bump
            bp.inputs['Distance'].default_value = 0.02
            l.new(fac, bp.inputs['Height'])
            l.new(bp.outputs[0], b.inputs['Normal'])
    MATS[name] = m
    return m


# ---- よく使う素材
def wood(): return mat('wood', (0.075, 0.032, 0.018), 0.34, bump=0.25, scale=5, vary=0.55, coat=0.3, stretch=(1, 1, 9), kind='wood')
def woodx(): return mat('woodx', (0.075, 0.032, 0.018), 0.30, bump=0.25, scale=5, vary=0.55, coat=0.35, stretch=(1, 9, 9), kind='wood')
def floorwood(): return mat('floorwood', (0.10, 0.042, 0.022), 0.18, bump=0.12, scale=3, vary=0.5, coat=0.6, stretch=(12, 1, 1), kind='wood')
def lacquer(): return mat('lacquer', (0.006, 0.005, 0.008), 0.12, coat=1.0)
def redlac(): return mat('redlac', (0.42, 0.006, 0.014), 0.16, coat=1.0)
def gold(): return mat('gold', (0.95, 0.58, 0.20), 0.24, 1.0, bump=0.12, scale=30)
def brass(): return mat('brass', (0.72, 0.42, 0.16), 0.30, 1.0, bump=0.1, scale=20)
def iron(): return mat('iron', (0.05, 0.05, 0.06), 0.45, 0.9, bump=0.4, scale=40)
def plaster(): return mat('plaster', (0.20, 0.17, 0.20), 0.9, bump=0.35, scale=14, vary=0.18)
def white(): return mat('white', (0.82, 0.80, 0.78), 0.55, bump=0.08, scale=30)
def ceramic(): return mat('ceramic', (0.80, 0.79, 0.80), 0.12, coat=0.8)
def stone(): return mat('stone', (0.10, 0.10, 0.12), 0.55, bump=0.9, scale=6, vary=0.4)
def wet(): return mat('wet', (0.035, 0.036, 0.05), 0.10, bump=0.5, scale=5, vary=0.5, coat=0.8)
def leaf(): return mat('leaf', (0.015, 0.05, 0.035), 0.4, bump=0.3, scale=12, vary=0.5)
def petal(): return mat('petal', (0.95, 0.93, 0.90), 0.5, sheen=0.4)
def lily(): return mat('lily', (0.62, 0.002, 0.010), 0.42, emit=(1, 0.0, 0.012), strength=0.16)
def stem(): return mat('stem', (0.03, 0.09, 0.03), 0.5)
def flame(): return mat('flame', (1, 0.6, 0.2), 0.5, emit=(1.0, 0.46, 0.13), strength=16)
def wax(): return mat('wax', (0.93, 0.86, 0.74), 0.45, emit=(1, 0.45, 0.15), strength=0.25)
def paperwarm(): return mat('paperwarm', (0.95, 0.85, 0.65), 0.8, emit=(1.0, 0.42, 0.11), strength=1.5)
def paperred(): return mat('paperred', (0.8, 0.05, 0.04), 0.8, emit=(1.0, 0.035, 0.02), strength=1.7)
def glass(): return mat('glass', (0.9, 0.95, 1), 0.02, trans=1.0)
def moonpaper():
    return mat('moonpaper', (0.7, 0.78, 0.95), 0.9, emit=(0.16, 0.30, 0.95), strength=0.55, vary=0.10, scale=3)


def tatami():
    return mat('tatami', (0.30, 0.27, 0.13), 0.62, bump=0.5, scale=42, vary=0.16, kind='weave', stretch=(1, 0, 0))


def goldleaf():
    """金箔の襖。箔の継ぎ目と、墨の雲"""
    if 'goldleaf' in MATS:
        return MATS['goldleaf']
    m = mat('goldleaf', (0.86, 0.52, 0.17), 0.33, 0.85)
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord')
    br = n.new('ShaderNodeTexBrick')
    br.offset = 0
    br.inputs['Scale'].default_value = 1
    br.inputs['Brick Width'].default_value = 0.22
    br.inputs['Row Height'].default_value = 0.22
    br.inputs['Mortar Size'].default_value = 0.004
    br.inputs['Color1'].default_value = (0.90, 0.55, 0.18, 1)
    br.inputs['Color2'].default_value = (0.66, 0.37, 0.10, 1)
    br.inputs['Mortar'].default_value = (0.40, 0.20, 0.05, 1)
    sep = n.new('ShaderNodeSeparateXYZ'); com = n.new('ShaderNodeCombineXYZ')
    l.new(tc.outputs['Object'], sep.inputs[0]); l.new(sep.outputs[0], com.inputs[0]); l.new(sep.outputs[2], com.inputs[1])
    l.new(com.outputs[0], br.inputs['Vector'])
    ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 1.5; ns.inputs['Detail'].default_value = 5; ns.inputs['Distortion'].default_value = 0.7
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.55, 1, 1.9)
    l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], ns.inputs['Vector'])
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.50; r.color_ramp.elements[1].position = 0.56
    l.new(ns.outputs[0], r.inputs[0])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    l.new(r.outputs[0], mx.inputs['Factor'])
    l.new(br.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (0.012, 0.010, 0.022, 1)
    l.new(mx.outputs[2], b.inputs['Base Color'])
    return m


def stripes():
    """鯨幕。黒白の縦縞の布"""
    if 'stripes' in MATS:
        return MATS['stripes']
    m = mat('stripes', (0.8, 0.8, 0.8), 0.75, sheen=0.5)
    n, l = m.node_tree.nodes, m.node_tree.links
    u = n.new('ShaderNodeUVMap'); s = n.new('ShaderNodeSeparateXYZ'); f = n.new('ShaderNodeMath'); f.operation = 'FRACT'; g = n.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = 0.5
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (0.008, 0.007, 0.012, 1); r.color_ramp.elements[1].color = (0.78, 0.75, 0.72, 1)
    l.new(u.outputs[0], s.inputs[0]); l.new(s.outputs[0], f.inputs[0]); l.new(f.outputs[0], g.inputs[0]); l.new(g.outputs[0], r.inputs[0]); l.new(r.outputs[0], n['Principled BSDF'].inputs['Base Color'])
    return m


# ---- 形
def _obj(name, mesh, m, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, mesh)
    C.scene.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    if m and not mesh.materials:
        mesh.materials.append(m)
    return o


def box(loc, size, m, rot=(0, 0, 0), bevel=0.008):
    x, y, z = [s / 2 for s in size]
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    me = bpy.data.meshes.new('box'); me.from_pydata(v, [], f)
    o = _obj('box', me, m, loc, rot)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = min(bevel, min(size) * 0.4); b.segments = 2
    return o


def lathe(profile, m, loc=(0, 0, 0), seg=40, rot=(0, 0, 0), scale=1.0):
    """(半径, 高さ) の列を回転体にする"""
    v, f = [], []
    for r, z in profile:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            v.append((r * scale * math.cos(a), r * scale * math.sin(a), z * scale))
    for j in range(len(profile) - 1):
        for i in range(seg):
            k = (i + 1) % seg
            f.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    me = bpy.data.meshes.new('lathe'); me.from_pydata(v, [], f)
    for p in me.polygons:
        p.use_smooth = True
    return _obj('lathe', me, m, loc, rot)


def cyl(loc, r, h, m, rot=(0, 0, 0), seg=32):
    return lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], m, loc, seg, rot)


def ball(loc, r, m, sc=(1, 1, 1)):
    o = lathe([(math.sin(math.pi * i / 16) * r, -math.cos(math.pi * i / 16) * r) for i in range(17)], m, loc, 28)
    o.scale = sc
    return o


def tube(pts, r, m, taper=False, loc=(0, 0, 0)):
    cu = bpy.data.curves.new('tube', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3
    s = cu.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = min(4, len(pts))
    for i, p in enumerate(pts):
        s.points[i].co = (*p, 1)
        if taper:
            s.points[i].radius = 1 - 0.85 * i / (len(pts) - 1)
    o = bpy.data.objects.new('tube', cu); C.scene.collection.objects.link(o); cu.materials.append(m); o.location = loc
    return o


# ---- 光
def point(loc, power, color=WARM, r=0.06):
    d = bpy.data.lights.new('p', 'POINT'); d.energy = power; d.color = color; d.shadow_soft_size = r
    o = bpy.data.objects.new('p', d); C.scene.collection.objects.link(o); o.location = loc
    return o


def area(loc, target, power, color, size=(2, 2)):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = power; d.color = color; d.shape = 'RECTANGLE'; d.size, d.size_y = size
    o = bpy.data.objects.new('a', d); C.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o


def spot(loc, target, power, color, angle=40, blend=0.6, r=0.1):
    d = bpy.data.lights.new('s', 'SPOT'); d.energy = power; d.color = color; d.spot_size = math.radians(angle); d.spot_blend = blend; d.shadow_soft_size = r
    o = bpy.data.objects.new('s', d); C.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


def haze(loc, size, density=0.03, color=(0.8, 0.8, 1)):
    m = bpy.data.materials.new('haze'); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.remove(n['Principled BSDF'])
    v = n.new('ShaderNodeVolumeScatter'); v.inputs['Density'].default_value = density; v.inputs['Color'].default_value = (*color, 1); v.inputs['Anisotropy'].default_value = 0.35
    l.new(v.outputs[0], n['Material Output'].inputs['Volume'])
    return box(loc, size, m, bevel=0)


# ---- 小道具
def candle(loc, h=0.22, power=14, r=0.028):
    x, y, z = loc
    lathe([(0, 0), (r * 1.05, 0), (r, h * .3), (r * .92, h * .96), (r * .6, h), (0, h * .97)], wax(), loc, 20)
    lathe([(0, 0), (.009, .012), (.0135, .03), (.009, .055), (.003, .08), (0, .092)], flame(), (x, y, z + h + .008), 14, scale=1.25)
    if power:
        point((x, y, z + h + .07), power, WARM, 0.03)


def candlestand(loc, h=0.9, power=16):
    x, y, z = loc
    lathe([(0, 0), (.13, 0), (.135, .02), (.05, .05), (.022, .10), (.018, h * .45), (.045, h * .5), (.018, h * .55), (.016, h * .9), (.05, h * .94), (.075, h), (0, h)], brass(), loc)
    candle((x, y, z + h), 0.2, power)


def andon(loc, w=0.3, h=0.55, power=26, red=False):
    x, y, z = loc
    p = paperred() if red else paperwarm()
    box((x, y, z + h / 2 + .06), (w * .9, w * .9, h * .92), p, bevel=0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((x + sx * w / 2, y + sy * w / 2, z + h / 2 + .05), (.022, .022, h + .1), lacquer())
    for k in (.05, .4, .72, 1.0):
        for a in (0, 1):
            for s in (-1, 1):
                box((x + (0 if a else s * w / 2), y + (s * w / 2 if a else 0), z + .04 + h * k), (w if a else .014, .014 if a else w, .014), lacquer())
    box((x, y, z + .02), (w * 1.2, w * 1.2, .04), lacquer())
    point((x, y - w * .8, z + h * .6), power, (1, .05, .03) if red else WARM, 0.16)


def chochin(loc, r=0.17, h=0.42, power=18, red=False, cord=0.8):
    x, y, z = loc
    prof = []
    for i in range(25):
        t = i / 24
        prof.append((r * (0.55 + 0.45 * math.sin(math.pi * (0.12 + t * .76))) * (1 + (0.02 if i % 2 else -0.02)), -h / 2 + h * t))
    lathe(prof, paperred() if red else paperwarm(), loc, 36)
    cyl((x, y, z + h / 2 + .01), r * .55, .045, lacquer()); cyl((x, y, z - h / 2 - .01), r * .55, .045, lacquer())
    cyl((x, y, z + h / 2 + cord / 2), .005, cord, lacquer())
    if power:
        point((x, y, z - h * .75), power, (1, .06, .03) if red else WARM, 0.15)


def shoji(loc, w=0.9, h=1.9, nx=4, ny=7, rz=0, paper=None, frame=None):
    """障子。月明かりを透かす"""
    g = bpy.data.objects.new('shoji', None); C.scene.collection.objects.link(g); g.location = loc; g.rotation_euler = (0, 0, rz)
    fr = frame or wood()
    parts = [box((0, .012, h / 2), (w - .04, .004, h - .04), paper or moonpaper(), bevel=0)]
    parts += [box((s * (w / 2 - .02), 0, h / 2), (.04, .035, h), fr) for s in (-1, 1)]
    parts += [box((0, 0, z), (w, .035, .05), fr) for z in (.025, h - .025)]
    parts += [box((0, 0, .17), (w, .03, .3), fr)]
    parts += [box((-w / 2 + w * i / nx, 0, h / 2 + .15), (.011, .016, h - .36), fr, bevel=0) for i in range(1, nx)]
    parts += [box((0, 0, .32 + (h - .36) * i / ny), (w, .016, .011), fr, bevel=0) for i in range(1, ny)]
    for o in parts:
        o.parent = g
    return g


def fusuma(loc, w=0.9, h=1.9, rz=0):
    g = bpy.data.objects.new('fusuma', None); C.scene.collection.objects.link(g); g.location = loc; g.rotation_euler = (0, 0, rz)
    ps = [box((0, 0, h / 2), (w - .03, .03, h - .03), goldleaf(), bevel=0)]
    ps += [box((s * (w / 2 - .012), 0, h / 2), (.026, .042, h), lacquer()) for s in (-1, 1)] + [box((0, 0, z), (w, .042, .028), lacquer()) for z in (.014, h - .014)]
    d = cyl((w * .38, -.02, h * .46), .035, .012, brass(), (math.pi / 2, 0, 0)); ps.append(d)
    for o in ps:
        o.parent = g
    return g


def ranma(loc, w, h=0.38, rz=0):
    """欄間。組子の透かし"""
    g = bpy.data.objects.new('ranma', None); C.scene.collection.objects.link(g); g.location = loc; g.rotation_euler = (0, 0, rz)
    ps = [box((0, 0, s * h / 2), (w, .05, .035), wood()) for s in (-1, 1)]
    n = int(w / 0.16)
    for i in range(n):
        x = -w / 2 + w * (i + .5) / n
        for a in (-1, 1):
            ps.append(box((x, 0, 0), (.011, .018, h * 1.12), wood(), (0, a * math.atan2(w / n, h), 0), bevel=0))
        ps.append(box((x, 0, 0), (.011, .018, h), wood(), bevel=0))
    ps.append(box((0, 0, 0), (w, .018, .011), wood(), bevel=0))
    for o in ps:
        o.parent = g


def maku(loc, w, h, rz=0, stripe=0.36, waves=None, drape=0.05):
    """鯨幕。襞のある布"""
    nx, nz = int(w * 60), 14
    v, f, uv = [], [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            x = -w / 2 + w * i / nx
            t = j / nz
            y = drape * math.sin(x * 17 + .6 * math.sin(x * 3)) * (0.35 + t * .9) + .02 * math.sin(x * 41)
            z = -h * t + .03 * math.sin(x * math.pi * 2 / 1.8) * (1 - t)
            v.append((x, y, z)); uv.append((x / stripe, 1 - t))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('maku'); me.from_pydata(v, [], f)
    lay = me.uv_layers.new()
    for lp in me.loops:
        lay.data[lp.index].uv = uv[lp.vertex_index]
    for p in me.polygons:
        p.use_smooth = True
    o = _obj('maku', me, stripes(), loc, (0, 0, rz))
    # 紅白でなく黒白の紐
    return o


_FL = {}


def _petals(name, m, rings):
    """花の雛形。rings = [(枚数, 長さ, 幅, 立ち上がり角, 反り)]"""
    if name in _FL and _FL[name].users >= 0:
        try:
            _FL[name].name
            return _FL[name]
        except ReferenceError:
            pass
    v, f = [], []
    for k, (n, ln, wd, up, cu) in enumerate(rings):
        for i in range(n):
            a = 2 * math.pi * (i + .5 * (k % 2)) / n
            base = len(v)
            S = 6
            for s in range(S + 1):
                t = s / S
                ang = up + cu * t
                r = ln * t * math.cos(up + cu * t * .5)
                z = ln * t * math.sin(up + cu * t * .5)
                w = wd * math.sin(math.pi * min(1, .12 + t * .86)) * .5
                for sd in (-1, 1):
                    v.append((r * math.cos(a) - sd * w * math.sin(a), r * math.sin(a) + sd * w * math.cos(a), z))
            for s in range(S):
                b = base + s * 2
                f.append((b, b + 1, b + 3, b + 2))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    _FL[name] = me
    return me


def kiku(loc, s=0.06, rnd=random):
    """白菊"""
    me = _petals('kiku', petal(), [(16, 1, .24, .05, .7), (14, .86, .22, .5, .8), (12, .7, .2, .9, .8), (9, .5, .18, 1.2, .7), (6, .32, .15, 1.4, .3)])
    o = _obj('kiku', me, None, loc, (rnd.uniform(.55, 1.25), rnd.uniform(-.35, .35), rnd.uniform(0, 6)))
    o.scale = (s, s, s)


def kikubed(x0, x1, y, z, rows=2, step=0.088, slope=0.05, seed=1):
    r = random.Random(seed)
    for j in range(rows):
        n = int((x1 - x0) / step)
        for i in range(n + 1):
            kiku((x0 + (x1 - x0) * i / n + r.uniform(-.02, .02), y + j * .06 + r.uniform(-.02, .02), z + j * slope + r.uniform(-.015, .02)), r.uniform(.062, .085), r)
            if r.random() < .35:
                ball((x0 + (x1 - x0) * i / n + .03, y + j * .06 + .01, z + j * slope - .035), .035, leaf(), (1.6, 1, .5))


def higan(loc, h=0.6, s=0.13, seed=0, lean=0.05):
    """彼岸花。六つの花が輪になり、花弁は反り返り、蕊が天へ伸びる"""
    r = random.Random(seed)
    x, y, z = loc
    lx, ly = r.uniform(-lean, lean), r.uniform(-lean, lean)
    tube([(x, y, z), (x + lx * .3, y + ly * .3, z + h * .5), (x + lx, y + ly, z + h)], .006, stem())
    cx, cy, cz = x + lx, y + ly, z + h
    off, tx, ty = r.uniform(0, 1), r.uniform(-.45, .25), r.uniform(-.35, .35)

    def pt(a, d, up):
        px, py, pz = math.cos(a) * d * s, math.sin(a) * d * s, up * s
        py, pz = py * math.cos(tx) - pz * math.sin(tx), py * math.sin(tx) + pz * math.cos(tx)
        px, pz = px * math.cos(ty) + pz * math.sin(ty), -px * math.sin(ty) + pz * math.cos(ty)
        return (cx + px, cy + py, cz + pz)
    for i in range(6):
        a = 2 * math.pi * i / 6 + off
        for k, up in ((-.42, .15), (-.2, .42), (.02, .55), (.24, .36), (.45, .1)):
            q = r.uniform(.88, 1.1)
            tube([pt(a, .05, 0), pt(a + k * .4, .42 * q, .30 + up * .6), pt(a + k * .8, .86 * q, .42 + up), pt(a + k, 1.12 * q, .20 + up), pt(a + k * 1.1, 1.05 * q, -.08 + up * .8)], s * .036, lily())
        for k in (-.22, 0, .22):
            tube([pt(a, .05, 0), pt(a + k, .8, .25), pt(a + k, 1.6, .8), pt(a + k, 1.85, 1.6)], s * .011, lily())


def vase(loc, s=1.0, m=None):
    return lathe([(0, 0), (.07, 0), (.075, .02), (.12, .12), (.13, .2), (.09, .31), (.045, .37), (.05, .42), (.065, .44), (.055, .44), (.035, .38), (0, .3)], m or lacquer(), loc, scale=s)


def books(x0, x1, y, z, h=0.24, seed=0, d=0.17):
    r = random.Random(seed)
    cols = [(0.05, 0.035, 0.05), (0.09, 0.03, 0.025), (0.03, 0.045, 0.07), (0.22, 0.19, 0.15), (0.30, 0.012, 0.02), (0.05, 0.06, 0.04), (0.12, 0.08, 0.04)]
    x = x0
    while x < x1 - .02:
        w = r.uniform(.018, .05); hh = h * r.uniform(.72, 1)
        c = r.randrange(len(cols)); m = mat(f'book{c}', cols[c], .6, bump=.1, scale=20)
        lean = r.uniform(-.12, .12) if r.random() < .12 else 0
        box((x + w / 2, y, z + hh / 2), (w * .94, d, hh), m, (0, lean, 0), .003)
        if r.random() < .5:
            for k in (.2, .8):
                box((x + w / 2, y - d / 2 - .001, z + hh * k), (w * .95, .002, .008), gold(), (0, lean, 0), 0)
        x += w + (r.uniform(.03, .1) if r.random() < .07 else 0)


def scroll(loc, w=0.55, h=1.3, char='忌', rz=0):
    """掛け軸"""
    x, y, z = loc
    box((x, y, z), (w, .008, h), mat('brocade', (.10, .012, .03), .6, bump=.4, scale=60, vary=.4))
    box((x, y - .006, z), (w * .76, .006, h * .72), white())
    cyl((x, y - .005, z - h / 2), .016, w * 1.12, lacquer(), (0, math.pi / 2, 0)); cyl((x, y - .005, z + h / 2), .010, w * 1.02, lacquer(), (0, math.pi / 2, 0))
    text(char, (x, y - .012, z), .40, mat('sumi', (.006, .005, .008), .7))


def photo(loc, w, h, rot=(math.pi / 2, 0, 0)):
    """遺影の写真"""
    import os
    if 'genzo' not in MATS:
        m = mat('genzo', (.5, .5, .5), .25, coat=1.0); n, l = m.node_tree.nodes, m.node_tree.links
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../tex/genzo.png')); u = n.new('ShaderNodeUVMap')
        l.new(u.outputs[0], t.inputs[0]); l.new(t.outputs[0], n['Principled BSDF'].inputs['Base Color']); l.new(t.outputs[0], n['Principled BSDF'].inputs['Emission Color']); n['Principled BSDF'].inputs['Emission Strength'].default_value = .22
    me = bpy.data.meshes.new('photo'); me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    lay = me.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): lay.data[i].uv = c
    return _obj('photo', me, MATS['genzo'], loc, rot)


_FONT = None


def text(s, loc, size, m, rot=(math.pi / 2, 0, 0), ext=0.001):
    global _FONT
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = ext
    import glob
    c = sorted(glob.glob('/System/Library/Fonts/ヒラギノ明朝*')) or sorted(glob.glob('/System/Library/Fonts/*Hira*'))
    if c:
        cu.font = bpy.data.fonts.load(c[0], check_existing=True)
    o = bpy.data.objects.new('t', cu); C.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; cu.materials.append(m)
    return o


def fill(power=1.0):
    """部屋全体に回る色。左奥から藍、右から臙脂、手前から淡い紫"""
    area((-3.1, -3.8, 2.3), (.6, 1.8, 1.0), 95 * power, (.20, .26, .95), (2.6, 2.2)); area((3.1, -3.8, 2.3), (-.6, 1.8, 1.0), 70 * power, (.95, .10, .28), (2.6, 2.2)); area((0, -4.2, 2.5), (0, 1.8, .9), 60 * power, (.72, .55, .95), (4, 1.5))


def tatamifloor(nx=5, ny=4, y0=-3.0, w=1.8, d=0.9):
    for j in range(ny * 2):
        for i in range(-nx, nx + 1):
            x = i * w + (w / 2 if j % 2 else 0); y = y0 + j * d
            box((x, y, -.02), (w - .004, d - .004, .04), tatami(), bevel=.004)
            for s in (-1, 1):
                box((x, y + s * (d / 2 - .018), .001), (w - .004, .034, .006), mat('heri', (.012, .010, .02), .6, bump=.4, scale=90), bevel=0)


def plankfloor(x=5, y0=-4, y1=4, w=0.18):
    n = int(2 * x / w)
    for i in range(n):
        o = box((-x + w * (i + .5), (y0 + y1) / 2, -.02), (w - .004, y1 - y0, .04), floorwood(), bevel=.004)


def ceiling(z=2.75, x=5, y0=-4, y1=3.2, coffer=True):
    box((0, (y0 + y1) / 2, z + .05), (2 * x, y1 - y0, .06), mat('ceil', (.045, .022, .016), .5, bump=.2, scale=4, vary=.5, stretch=(1, 8, 1), kind='wood'))
    if coffer:
        k = -x
        while k <= x:
            box((k, (y0 + y1) / 2, z), (.05, y1 - y0, .06), wood()); k += .62
        k = y0
        while k <= y1:
            box((0, k, z - .001), (2 * x, .05, .055), woodx()); k += .62


def pillar(x, y, h=2.75, w=0.13):
    box((x, y, h / 2), (w, w, h), wood(), bevel=.012)
    box((x, y, .05), (w + .02, w + .02, .1), brass(), bevel=.01)
    box((x, y, h - .35), (w + .012, w + .012, .06), brass(), bevel=.008)


# ---- 出力
def camera(loc=(0, -4.4, 1.45), target=(0, 1.5, 1.25), lens=26, focus=None, fstop=2.0):
    d = bpy.data.cameras.new('c'); d.lens = lens
    o = bpy.data.objects.new('c', d); C.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if focus:
        d.dof.use_dof = True; d.dof.focus_distance = focus; d.dof.aperture_fstop = fstop
    C.scene.camera = o
    return o


def setup(w=1920, h=1080, samples=192, world=(0.010, 0.014, 0.035), ws=1.0, exposure=0.0):
    s = C.scene
    s.render.engine = 'CYCLES'
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'METAL'; pr.get_devices()
    for dv in pr.devices:
        dv.use = dv.type == 'METAL'
    s.cycles.device = 'GPU'; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.02
    s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 7; s.cycles.volume_bounces = 0; s.cycles.sample_clamp_indirect = 4; s.cycles.caustics_reflective = False; s.cycles.caustics_refractive = False
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True
    wd.node_tree.nodes['Background'].inputs[0].default_value = (*world, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = ws
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'


def render(path):
    C.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
