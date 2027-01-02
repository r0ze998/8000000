"""距離の格子から、当たり判定と影受けに使う粗いメッシュを作る。

  python collider.py <fuse が書いた tsdf> <書き出す bin> [面の数]

書き出す形: 点の数, 面の数 (uint32 ×2), 点 (float32 ×3), 面 (uint32 ×3)
"""
import sys

import fast_simplification
import numpy as np
import trimesh
from scipy import ndimage
from skimage import measure

SRC, OUT = sys.argv[1:3]
FACES = int(sys.argv[3]) if len(sys.argv) > 3 else 14000
VOX, LOW, SHAPE = 0.09, np.array([-20, -1.2, -20]), (445, 145, 445)

d = np.fromfile(SRC, '<f4').reshape(SHAPE).transpose(2, 1, 0)  # x, y, z の順に
high = np.arange(SHAPE[1]) * VOX + LOW[1]
unseen = d <= -0.999
# 見えていない所は、低ければ地面の中、高ければ空
d = np.where(unseen & (high[None, :, None] > 0.9), 0.6, d)
d = ndimage.gaussian_filter(d, 0.7)
points, faces, *_ = measure.marching_cubes(d, 0)
mesh = trimesh.Trimesh(points * VOX + LOW, faces, process=True)
# 浮いたごみを捨てる
parts = mesh.split(only_watertight=False)
parts = [p for p in parts if len(p.faces) > 1200]
print('まとまり', [(len(p.faces), p.bounds.round(1).tolist()) for p in sorted(parts, key=lambda p: -len(p.faces))[:8]])
mesh = trimesh.util.concatenate(parts)
v, f = mesh.vertices.astype('f4'), mesh.faces
# 一度では目標まで減らないので、減らなくなるまで繰り返す
for agg in (4, 7, 9, 10, 10, 10):
    if len(f) > FACES * 1.03:
        v, f = fast_simplification.simplify(v, f, target_count=FACES, agg=agg)
        print('  ', agg, len(f))
print('面', len(mesh.faces), '->', len(f), '点', len(v), v.min(0).round(2), v.max(0).round(2))
with open(OUT, 'wb') as out:
    np.array([len(v), len(f)], '<u4').tofile(out)
    v.astype('<f4').tofile(out)
    f.astype('<u4').tofile(out)
