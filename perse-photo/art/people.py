"""Microsoft Rocketbox（MIT）の人と動物を、遊びで使う glb に直す。

  python people.py <Microsoft-Rocketbox の置き場所> <書き出し先>

Python の bpy 5.x で動かす。骨格は全員おなじ Biped なので、動きは1つの glb にまとめて使い回す。
"""
import os
import re
import sys

import bpy
import bmesh  # bpy を読んだあとでないと見つからない
from mathutils import Matrix

SRC, OUT = sys.argv[-2:]
PEOPLE = {'ki': 'Male_Adult_05', 'aka': 'Male_Adult_06', 'midori': 'Female_Adult_17', 'ao': 'Male_Adult_17'}
ANIMALS = {'cow': 'Cow_Brown_01', 'dog': 'Dog_Beagle_01', 'duck': 'Bird_Duck_Male_01'}
CLIPS = {
    'idle': ('static', 'm_idle_neutral_01'), 'look': ('static', 'm_idle_look_around_01'), 'wave': ('static', 'm_wave_01'),
    'cheer': ('static', 'm_cheer_01'), 'talk': ('static', 'm_gestic_talk_excited_01'), 'crouch': ('static', 'm_crouch_idle'),
    'stretch': ('static', 'm_idle_stretch_arms_01'), 'walk': ('xy', 'm_walk_neutral'), 'run': ('xy', 'm_run_neutral'),
}
# 顔の骨は動かさない。数が多く、遠目には見えない
FACE = re.compile(r'Eye|Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Cheek|Eyebrow|Nose|Nub')
LONGEST = 150


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30


def material(mesh, folder, size):
    files = os.listdir(folder)
    for m in mesh.data.materials:
        part = m.name.split('.')[0]
        find = lambda kind: next((f for f in files if f.lower() == f'{part}_{kind}.tga'.lower()), None)
        m.use_nodes = True
        m.node_tree.nodes.clear()
        nodes, links = m.node_tree.nodes, m.node_tree.links
        out = nodes.new('ShaderNodeOutputMaterial')
        bsdf = nodes.new('ShaderNodeBsdfPrincipled')
        links.new(bsdf.outputs[0], out.inputs[0])
        bsdf.inputs['Roughness'].default_value = 0.72
        bsdf.inputs['Metallic'].default_value = 0
        for kind in ('color', 'normal'):
            f = find(kind)
            if not f:
                continue
            image = bpy.data.images.load(os.path.join(folder, f))
            image.scale(size, size)
            tex = nodes.new('ShaderNodeTexImage')
            tex.image = image
            if kind == 'color':
                links.new(tex.outputs[0], bsdf.inputs['Base Color'])
                if 'opacity' in part:
                    links.new(tex.outputs[1], bsdf.inputs['Alpha'])
            else:
                image.colorspace_settings.name = 'Non-Color'
                bump = nodes.new('ShaderNodeNormalMap')
                links.new(tex.outputs[0], bump.inputs['Color'])
                links.new(bump.outputs[0], bsdf.inputs['Normal'])


def export(name, **extra):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', export_image_format='WEBP',
                              export_image_quality=82, export_yup=True, **extra)
    print('書き出し', name, os.path.getsize(os.path.join(OUT, name + '.glb')) // 1024, 'KB')


def drop(test):
    for o in list(bpy.data.objects):
        if test(o):
            bpy.data.objects.remove(o)


def person(key, name):
    base = f'{SRC}/Assets/Avatars/Adults/{name}'
    reset()
    load(f'{base}/Export/{name}.fbx')
    drop(lambda o: o.type == 'EMPTY')
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
    material(mesh, f'{base}/Textures', 1024)
    export(key, export_animations=False)
    if key != 'ki':
        return
    # 一人称で差し出す左手。ひじから先だけを残す
    keep = {g.index for g in mesh.vertex_groups if re.search(r'L (Forearm|Hand|Finger)', g.name)}
    shape = bmesh.new()
    shape.from_mesh(mesh.data)
    weight = shape.verts.layers.deform.active
    far = [v for v in shape.verts if sum(w for g, w in v[weight].items() if g in keep) < 0.5]
    bmesh.ops.delete(shape, geom=far, context='VERTS')
    shape.to_mesh(mesh.data)
    shape.free()
    print('手の頂点', len(mesh.data.vertices))
    export('hand', export_animations=False)


def moves():
    reset()
    load(f'{SRC}/Assets/Avatars/Adults/Male_Adult_06/Export/Male_Adult_06.fbx')
    drop(lambda o: o.type in ('EMPTY', 'MESH'))
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    rig.animation_data_clear()
    bones = [b.name for b in rig.data.bones if not FACE.search(b.name)]
    for clip, (kind, file) in CLIPS.items():
        made = load(f'{SRC}/Assets/Animations/all_animations_max_motextr_{kind}/{file}.max.fbx')
        src = next(o for o in made if o.type == 'ARMATURE')
        first, last = (int(x) for x in src.animation_data.action.frame_range)
        action = bpy.data.actions.new(clip)
        rig.animation_data_create().action = action
        flat = None
        for frame in range(first, min(last, first + LONGEST) + 1):
            bpy.context.scene.frame_set(frame)
            # 物の向きも含めて、同じ世界の向きに写す。前へ進む分は捨て、その場で足踏みさせる
            space = rig.matrix_world.inverted() @ src.matrix_world
            for name in bones:
                pose = rig.pose.bones[name]
                want = space @ src.pose.bones[name].matrix
                turn = want.to_quaternion().to_matrix().to_4x4()
                if name.endswith('Pelvis'):
                    at = want.to_translation()
                    flat = flat or at.copy()
                    world = rig.matrix_world.to_3x3() @ (at - flat)
                    if kind == 'xy':
                        world.x = world.y = 0
                    at = flat + rig.matrix_world.to_3x3().inverted() @ world
                else:
                    at = pose.matrix.to_translation()
                pose.matrix = Matrix.Translation(at) @ turn
                bpy.context.view_layer.update()
                pose.keyframe_insert('rotation_quaternion', frame=frame - first)
                if name.endswith('Pelvis'):
                    pose.keyframe_insert('location', frame=frame - first)
        rig.animation_data.nla_tracks.new().strips.new(clip, 0, action)
        rig.animation_data.nla_tracks[-1].name = clip
        rig.animation_data.action = None
        for o in made:
            bpy.data.objects.remove(o)
        print('動き', clip, last - first)
    export('moves', export_animation_mode='NLA_TRACKS', export_optimize_animation_size=True, export_force_sampling=False)


def animal(key, name):
    base = f'{SRC}/Assets/Animals/{name}'
    reset()
    load(f'{base}/Export/{name}.fbx')
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
    material(mesh, f'{base}/Textures', 1024)
    # 動物は物として扱うので、骨を外す
    world = mesh.matrix_world.copy()
    mesh.parent = None
    mesh.matrix_world = world
    mesh.modifiers.clear()
    drop(lambda o: o.type != 'MESH')
    export(key, export_animations=False, export_apply=True)


os.makedirs(OUT, exist_ok=True)
what = os.environ.get('ONLY', 'people moves animals')
if 'people' in what:
    for k, n in PEOPLE.items():
        person(k, n)
if 'moves' in what:
    moves()
if 'animals' in what:
    for k, n in ANIMALS.items():
        animal(k, n)
