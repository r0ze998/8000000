"""4体のぬいぐるみと、一人称の手を彫る。絵も形も、数式だけで作る（AI の生成物や、だれかの作品は使わない）。

  python plush.py <Microsoft-Rocketbox の置き場所> <書き出し先>

動きを使い回すため、骨の名前と向きだけは Rocketbox（MIT）の Biped に合わせ、長さをぬいぐるみの体つきに縮める。
"""
import os
import re
import sys

import bpy
import numpy as np
import fast_simplification
from mathutils import Vector
from skimage import measure

SRC, OUT = sys.argv[-2:]
ONLY = os.environ.get('ONLY', '')
FACE = re.compile(r'Eye|Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Cheek|brow|Nose|Nub')
CREAM, PINK, BLUSH = (1.0, 0.87, 0.68), (0.95, 0.42, 0.42), (0.98, 0.42, 0.34)
# 色は線形。遠くでも見分けられるよう、全身を1色でまとめる
KINDS = {
    'ki': ((1.0, 0.56, 0.03), 'tuft'), 'aka': ((0.86, 0.07, 0.045), 'bear'),
    'midori': ((0.12, 0.5, 0.13), 'rabbit'), 'ao': ((0.04, 0.2, 0.72), 'cat'),
}
# 関節の位置（m、Z が上、−Y が正面）。ここに無い骨は、親からのずれをそのまま保つ
JOINTS = {
    'Pelvis': (0, 0, .44), 'Spine': (0, 0, .5), 'Spine1': (0, 0, .6), 'Spine2': (0, 0, .7), 'Neck': (0, 0, .82), 'Head': (0, 0, .9),
    'L Clavicle': (.07, 0, .8), 'L UpperArm': (.17, 0, .775), 'L Forearm': (.3, -.004, .65), 'L Hand': (.4, -.055, .545),
    'L Thigh': (.12, 0, .42), 'L Calf': (.13, -.006, .25), 'L Foot': (.135, .004, .085), 'L Toe0': (.15, -.09, .02),
}
for k, (x, y, z) in list(JOINTS.items()):
    if k.startswith('L '):
        JOINTS['R' + k[1:]] = (-x, y, z)


def rig(joints, keep):
    """Rocketbox の骨組みを読み、関節だけを動かす"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=f'{SRC}/Assets/Avatars/Adults/Male_Adult_05/Export/Male_Adult_05.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    for o in list(bpy.data.objects):
        if o != arm:
            bpy.data.objects.remove(o)
    arm.animation_data_clear()
    bpy.context.view_layer.objects.active = arm
    to_local = arm.matrix_world.inverted()
    bpy.ops.object.mode_set(mode='EDIT')
    bones = arm.data.edit_bones
    for b in list(bones):
        if FACE.search(b.name):
            bones.remove(b)
    for b in bones:
        b.use_connect = False
    old = {b.name: b.head.copy() for b in bones}
    for b in [x for x in bones if not x.parent] + [c for r in bones if not r.parent for c in r.children_recursive]:
        name = b.name.replace('Bip01 ', '')
        want = to_local @ Vector(joints[name]) if name in joints else (b.parent.head + old[b.name] - old[b.parent.name] if b.parent else b.head.copy())
        move = want - b.head
        b.head += move
        b.tail += move
    bpy.ops.object.mode_set(mode='OBJECT')
    at = {b.name.replace('Bip01 ', ''): np.array(arm.matrix_world @ b.head_local) for b in arm.data.bones}
    palm = {s: np.array((arm.matrix_world.to_3x3() @ (b.tail_local - b.head_local)).normalized()) for s in 'LR' for b in [arm.data.bones[f'Bip01 {s} Hand']]}
    return arm, at, palm


# ─── 形 ───

def ball(p, c, r):
    """だ円の玉"""
    r = np.broadcast_to(np.asarray(r, float), 3)
    q = (p - np.asarray(c)) / r
    k0, k1 = np.linalg.norm(q, axis=-1), np.linalg.norm(q / r, axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def limb(p, a, b, ra, rb):
    """端ごとに太さの違う棒"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    t = np.clip(((p - a) @ d) / max(d @ d, 1e-9), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)


def melt(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def paw(at, palm, s, p, grow=1.0):
    """ミトンの手。指の骨に沿わせ、曲げると一緒に曲がる"""
    hand = at[f'{s} Hand']
    d = limb(p, hand, (at[f'{s} Finger2'] + at[f'{s} Finger3']) / 2, .05 * grow, .047 * grow)
    for f in '1234':
        a, b, c = at[f'{s} Finger{f}'], at[f'{s} Finger{f}1'], at[f'{s} Finger{f}2']
        d = melt(d, melt(limb(p, a, b, .034 * grow, .033 * grow), limb(p, b, c + (c - b) * .5, .033 * grow, .029 * grow), .01), .022)
    a, b, c = (at[f'{s} Finger0{x}'] for x in ('', '1', '2'))
    return melt(d, melt(limb(p, a, b, .036 * grow, .031 * grow), limb(p, b, c + (c - b) * .5, .031 * grow, .027 * grow), .01), .02)


def pads(at, palm, s):
    """肉球: (中心, 半径)"""
    n, hand = palm[s], at[f'{s} Hand']
    mid = (at[f'{s} Finger2'] + at[f'{s} Finger3']) / 2
    out = [(hand * .35 + mid * .65 + n * .044, .031)]
    for f in '1234':
        b, c = at[f'{s} Finger{f}1'], at[f'{s} Finger{f}2']
        out.append((c + (c - b) * .1 + n * .027, .0135))
    return out


def sculpt(field, low, high, step, target):
    """数式の形を面にして、面を減らす。向きは数式から取るので、なめらかなまま"""
    axes = [np.arange(a, b + step, step) for a, b in zip(low, high)]
    grid = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
    d = np.concatenate([field(g) for g in np.array_split(grid, 24)])
    v, f, *_ = measure.marching_cubes(d, 0)
    v, f = fast_simplification.simplify((v * step + np.array(low)).astype('f4'), f[:, ::-1].astype('i4'), target_count=target, agg=3)
    v = v.astype(float)
    e = np.eye(3) * .002
    n = np.stack([field(v + e[i]) - field(v - e[i]) for i in range(3)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    for _ in range(2):  # 減らしたときのずれを、数式の面へ戻す
        v -= n * field(v)[:, None]
    t = v[f]
    flip = (np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * n[f].mean(1)).sum(-1) < 0
    f[flip] = f[flip][:, ::-1]
    return v, f, n


def weights(v, at, segs, soft):
    """近い骨ほど強く引かれる"""
    d = np.stack([limb(v, at[a] if isinstance(a, str) else a, b if not isinstance(b, str) else at[b], r, r) for _, a, b, r in segs], -1)
    d -= d.min(-1, keepdims=True)
    w = np.exp(-(d / soft) ** 2 * 2)
    w[w < .03] = 0
    return w / w.sum(-1, keepdims=True)


def build(arm, name, v, f, n, color, groups, material):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(v.tolist(), [], f.tolist())
    mesh.shade_smooth()
    if n is not None:
        mesh.normals_split_custom_set_from_vertices(n.tolist())
    c = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.concatenate([color, np.ones((len(v), 1))], 1).astype('f4').ravel())
    mesh.color_attributes.active_color = c
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    for bone, w in groups:
        g = o.vertex_groups.new(name='Bip01 ' + bone)
        w = np.broadcast_to(w, len(v))
        for i in np.nonzero(w > 0)[0]:
            g.add([int(i)], float(w[i]), 'REPLACE')
    o.parent = arm
    o.matrix_parent_inverse = arm.matrix_world.inverted()
    o.modifiers.new('rig', 'ARMATURE').object = arm
    m = bpy.data.materials.new(material)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = .12 if material == 'bead' else .9
    vc = m.node_tree.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Color'
    m.node_tree.links.new(vc.outputs[0], bsdf.inputs['Base Color'])
    mesh.materials.append(m)
    return o


def export(name):
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=False, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('書き出し', name, os.path.getsize(path) // 1024, 'KB')


def side(x):
    return x if x[1] != ' ' else x


def doll(key):
    base, kind = KINDS[key]
    arm, at, palm = rig(JOINTS, True)
    head = np.array((0, -.02, 1.2))

    def ears(p):
        q = p.copy()
        q[..., 0] = np.abs(q[..., 0])
        if kind == 'bear':
            return ball(q, (.27, .02, 1.49), (.125, .07, .125))
        if kind == 'rabbit':
            return melt(limb(q, (.13, .02, 1.45), (.19, .03, 1.72), .062, .083), limb(q, (.19, .03, 1.72), (.25, .0, 1.92), .083, .05), .03)
        if kind == 'cat':
            return limb(q, (.235, .01, 1.44), (.3, .02, 1.655), .125, .018)
        # ひよこの毛
        d = limb(p, (0, .0, 1.5), (-.03, -.03, 1.72), .055, .014)
        d = melt(d, limb(p, (.03, .03, 1.5), (.12, .03, 1.66), .05, .013), .02)
        return melt(d, limb(p, (-.03, .03, 1.5), (-.13, .04, 1.63), .05, .013), .02)

    snout = (0, -.335, 1.1)

    def field(p):
        d = ball(p, head, (.375, .335, .335))
        d = melt(d, ball(p, head + (0, -.04, -.12), (.39, .31, .2)), .08)  # ほっぺ
        d = melt(d, ears(p), .035)
        d = melt(d, ball(p, snout, (.13, .07, .09)), .03)
        body = melt(limb(p, (0, .0, .45), (0, .0, .72), .225, .165), ball(p, (0, -.05, .5), (.21, .2, .2)), .05)
        d = melt(d, body, .05)
        d = melt(d, ball(p, (0, .26, .42), .075 if kind != 'cat' else .05), .03)
        if kind == 'cat':
            d = melt(d, melt(limb(p, (0, .24, .42), (.02, .42, .52), .042, .042), limb(p, (.02, .42, .52), (.03, .46, .72), .042, .047), .02), .03)
        for s, x in (('L', 1), ('R', -1)):
            a = melt(limb(p, at[f'{s} UpperArm'], at[f'{s} Forearm'], .085, .075), limb(p, at[f'{s} Forearm'], at[f'{s} Hand'], .075, .066), .02)
            d = melt(d, melt(a, paw(at, palm, s, p, 1.25), .03), .03)
            g = melt(limb(p, at[f'{s} Thigh'], at[f'{s} Calf'], .115, .105), limb(p, at[f'{s} Calf'], at[f'{s} Foot'], .105, .095), .02)
            d = melt(d, melt(g, ball(p, (.145 * x, -.05, .075), (.105, .16, .078)), .04), .04)
        return d

    v, f, n = sculpt(field, (-.62, -.48, -.03), (.62, .56, 2.02), .012, 5200)
    c = np.tile(base, (len(v), 1)).astype(float)
    paint = lambda d, tone, soft: c.__setitem__(slice(None), c + (np.array(tone) - c) * np.clip(.5 - d / soft, 0, 1)[:, None])
    q = v * (1, 1, 1)
    q[:, 0] = np.abs(q[:, 0])
    paint(ball(v, snout, (.155, .11, .115)), CREAM, .03)
    paint(ball(v, (0, -.27, .52), (.155, .12, .175)), CREAM, .03)
    paint(ball(q, (.265, -.27, 1.115), (.055, .09, .042)), BLUSH, .05)
    if kind == 'bear':
        paint(ball(q, (.27, -.055, 1.5), (.07, .05, .07)), CREAM, .02)
    if kind == 'rabbit':
        paint(limb(q, (.16, -.06, 1.53), (.225, -.065, 1.82), .032, .036), PINK, .02)
    if kind == 'cat':
        paint(limb(q, (.24, -.1, 1.47), (.285, -.035, 1.59), .05, .012), PINK, .02)
    for s in 'LR':
        for p0, r in pads(at, palm, s):
            paint(np.linalg.norm(v - p0, axis=-1) - r * 1.25, PINK, .008)
    for x in (1, -1):  # 足の裏
        paint(ball(v, (.145 * x, -.06, -.01), (.06, .08, .03)), PINK, .02)

    segs = [('Head', (0, -.02, 1.02), (0, -.02, 1.5), .26), ('Spine2', (0, 0, .7), (0, 0, .78), .15), ('Spine1', (0, 0, .58), (0, 0, .66), .18), ('Pelvis', (0, 0, .4), (0, 0, .5), .19)]
    for s, x in (('L', 1), ('R', -1)):
        fore, hand = at[f'{s} Forearm'], at[f'{s} Hand']
        segs += [(f'{s} UpperArm', at[f'{s} UpperArm'] + (.02 * x, 0, -.02), fore, .07), (f'{s} Forearm', fore, hand, .065), (f'{s} Hand', hand, f'{s} Finger2', .05),
                 (f'{s} Finger2', f'{s} Finger2', f'{s} Finger22', .045), (f'{s} Finger0', f'{s} Finger01', f'{s} Finger02', .03),
                 (f'{s} Thigh', at[f'{s} Thigh'] + (0, 0, -.03), at[f'{s} Calf'], .09), (f'{s} Calf', at[f'{s} Calf'], at[f'{s} Foot'], .09), (f'{s} Foot', (.145 * x, 0, .07), (.145 * x, -.12, .05), .07)]
    w = weights(v, at, segs, .05)
    build(arm, key, v, f, n, c, [(s[0], w[:, i]) for i, s in enumerate(segs)], 'fur')

    # 目、鼻、口。頭の骨だけについていく
    parts = []
    tip = lambda x, z: float(np.interp(0, *(lambda y: (field(np.stack([np.full_like(y, x), y, np.full_like(y, z)], -1)), y))(np.linspace(0, -.46, 400))[::1]))
    def bead(c0, r, tone, name):
        fine = name != 'mouth'
        bpy.ops.mesh.primitive_uv_sphere_add(segments=28 if fine else 8, ring_count=16 if fine else 6)
        o = bpy.context.object
        co = np.array([tuple(x.co) for x in o.data.vertices]) * r + c0
        faces = [list(p.vertices) for p in o.data.polygons]
        bpy.data.objects.remove(o)
        parts.append((co, faces, tone))
    for x in (1, -1):
        y = tip(.155 * x, 1.215)
        bead((.155 * x, y - .002, 1.215), (.046, .026, .054), (.006, .005, .005), 'eye')
        bead((.155 * x + .014, y - .024, 1.238), (.0135, .007, .0145), (1, 1, 1), 'light')
    bead((0, tip(0, 1.135) - .004, 1.14), (.036, .02, .024), (.02, .008, .006), 'nose')
    line = [(.05 * np.sin(a) * s + .0495 * s, 1.1 - .03 * np.cos(a)) for s in (-1, 1) for a in np.linspace(-1.5, 1.5, 26)]
    for x, z in line:
        bead((x, tip(x, z) - .003, z), (.0075, .007, .0075), (.02, .008, .006), 'mouth')
    vs, fs, cs, base_i = [], [], [], 0
    for co, faces, tone in parts:
        vs.append(co); cs.append(np.tile(tone, (len(co), 1))); fs += [[i + base_i for i in q] for q in faces]; base_i += len(co)
    mesh = bpy.data.meshes.new('tmp')
    v2 = np.concatenate(vs)

    class Loose(list):
        def tolist(self):
            return list(self)
    build(arm, key + '_face', v2, Loose(fs), None, np.concatenate(cs), [('Head', 1.0)], 'bead')
    print(key, '点', len(v), '面', len(f))
    export(key)


def mitten():
    """一人称の左手。指の長さは元のまま、腕は画面の外まで伸ばす"""
    far = {k: v for k, v in JOINTS.items() if not k.startswith('L ')}
    arm, at, palm = rig(far, True)
    elbow, hand = at['L Forearm'], at['L Hand']
    lumps = [(c - palm['L'] * .011, r * .82) for c, r in pads(at, palm, 'L')]

    def field(p):
        d = melt(limb(p, elbow + (elbow - hand) * .6, hand, .062, .043), paw(at, palm, 'L', p, .78), .03)
        for c0, r in lumps:
            d = melt(d, np.linalg.norm(p - c0, axis=-1) - r, .006)
        return d

    low, high = np.minimum(elbow + (elbow - hand) * .6, hand) - .17, np.maximum(elbow + (elbow - hand) * .6, hand) + .17
    v, f, n = sculpt(field, low, high, .004, 9000)
    c = np.tile(KINDS['ki'][0], (len(v), 1)).astype(float)
    for c0, r in lumps:
        k = np.clip(.5 - (np.linalg.norm(v - c0, axis=-1) - r * 1.12) / .004, 0, 1)[:, None]
        c += (np.array(PINK) - c) * k
    segs = [('L Forearm', elbow + (elbow - hand) * .6, hand, .06), ('L Hand', hand, (at['L Finger2'] + at['L Finger3']) / 2, .045)]
    for x in '01234':
        a, b, e = (at[f'L Finger{x}{y}'] for y in ('', '1', '2'))
        segs += [(f'L Finger{x}', a, b, .03), (f'L Finger{x}1', b, e, .03), (f'L Finger{x}2', e, e + (e - b) * .6, .028)]
    w = weights(v, at, segs, .014)
    build(arm, 'hand', v, f, n, c, [(s[0], w[:, i]) for i, s in enumerate(segs)], 'fur')
    print('手', '点', len(v), '面', len(f))
    export('hand')


for k in KINDS:
    if not ONLY or k in ONLY.split(','):
        doll(k)
if not ONLY or 'hand' in ONLY.split(','):
    mitten()
