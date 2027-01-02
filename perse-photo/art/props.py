"""Poly Haven（CC0）の小道具を取ってきて、面を減らし、遊びで使う glb に直す。

  python props.py <作業用の置き場所> <書き出し先>
"""
import json
import os
import subprocess
import sys

import bpy

WORK, OUT = sys.argv[-2:]
# 名前: (Poly Haven の番号, 残す面の数, 画像の大きさ)
PROPS = {
    'boulder': ('namaqualand_boulder_04', 6000, 1024), 'rubberduck': ('rubber_duck_toy', 4000, 512), 'gnome': ('garden_gnome', 9000, 1024),
    'barrel': ('wine_barrel_01', 7000, 1024), 'chair': ('plastic_monobloc_chair_01', 3400, 512), 'croissant': ('croissant', 2000, 1024),
    'ball': ('dirty_football', 4000, 512), 'cake': ('strawberry_chocolate_cake', 12000, 1024), 'cat': ('concrete_cat_statue', 6000, 1024),
    'crate': ('wooden_crate_01', 4000, 1024), 'camera': ('Camera_01', 6000, 512),
}


def fetch(url, path):
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        subprocess.run(['curl', '-sSfL', '-o', path, url], check=True)
    return path


only = os.environ.get('ONLY', '').split()
for key, (name, faces, size) in PROPS.items():
    if only and key not in only:
        continue
    root = f'{WORK}/{name}'
    info = json.load(open(fetch(f'https://api.polyhaven.com/files/{name}', f'{root}/files.json')))['gltf']['1k']['gltf']
    fetch(info['url'], f'{root}/{name}.gltf')
    for rel, f in info['include'].items():
        fetch(f['url'], f'{root}/{rel}')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{root}/{name}.gltf')
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    total = sum(len(o.data.polygons) for o in meshes)
    for o in meshes:
        if total > faces:
            o.modifiers.new('d', 'DECIMATE').ratio = faces / total
    for image in bpy.data.images:
        if image.size[0] > size:
            image.scale(size, size)
    path = f'{OUT}/{key}.glb'
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_apply=True, export_animations=False)
    print('書き出し', key, total, '面 ->', min(total, faces), os.path.getsize(path) // 1024, 'KB')
