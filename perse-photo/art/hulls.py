"""小道具と動物の、当たり判定に使う凸包（点の集まり）を書き出す。

  python hulls.py <glb の置き場所> <書き出し先の json>
"""
import glob
import json
import os
import sys

import bpy
import bmesh  # bpy を読んだあとでないと見つからない

WHERE, OUT = sys.argv[-2:]
PEOPLE = {'ki', 'aka', 'midori', 'ao', 'hand', 'moves'}
POINTS = 48
hulls = {}
for path in sorted(glob.glob(f'{WHERE}/*.glb')):
    name = os.path.basename(path)[:-4]
    if name in PEOPLE:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    points = [o.matrix_world @ v.co for o in bpy.data.objects if o.type == 'MESH' for v in o.data.vertices]
    shape = bmesh.new()
    for p in points:
        shape.verts.new(p)
    bmesh.ops.remove_doubles(shape, verts=shape.verts[:], dist=0.0005)
    made = bmesh.ops.convex_hull(shape, input=shape.verts[:])
    corners = {v for f in shape.faces for v in f.verts}
    # いちばん離れた点から順に選ぶ。数を絞っても形が痩せない
    left = [v.co.copy() for v in corners]
    picked = [min(left, key=lambda p: p.z)]
    while len(picked) < min(POINTS, len(left)):
        picked.append(max(left, key=lambda p: min((p - q).length_squared for q in picked)))
    # Blender は上が Z。遊びの中は上が Y
    hulls[name] = [[round(p.x, 4), round(p.z, 4), round(-p.y, 4)] for p in picked]
    low, high = [[round(f(p[i] for p in hulls[name]), 2) for i in range(3)] for f in (min, max)]
    print(name, len(picked), low, high)
json.dump(hulls, open(OUT, 'w'), separators=(',', ':'))
