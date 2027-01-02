"""公開されている修道院跡のスプラットから、遊ぶ範囲だけを切り出して軽くする。

  python splat.py <MellifontAbbey_1_SH の置き場所> <書き出す spz> <当たり判定づくりに渡す bin>

元: HEAT Gaussian Splatting Dataset (doi:10.5281/zenodo.23235204, CC BY 4.0)
近くは細かい段、遠くは粗い段から取り、空は別のファイルから足す。
"""
import gzip
import struct
import sys

import numpy as np

SRC, SPZ, BIN = sys.argv[-3:]
# 元は Z が上。遊びでは Y が上で、洗盤堂のそばの地面を原点にする
CENTER = np.array([-6.0, -6.0, -1.78])
# (ファイル, 中心からの近さ, 遠さ)
LEVELS = [('point_cloud_1', 0, 12), ('point_cloud_2', 12, 26), ('point_cloud_3', 26, 1e9), ('environment', 0, 1e9)]
SH0 = 0.28209479177387814


def read(path):
    head = open(path, 'rb').read(8000)
    head = head[:head.index(b'end_header\n') + 11].split(b'\n')
    count = next(int(x.split()[-1]) for x in head if x.startswith(b'element vertex'))
    names = [x.split()[-1].decode() for x in head if x.startswith(b'property')]
    return np.memmap(path, dtype=[(n, '<f4') for n in names], mode='r', offset=len(b'\n'.join(head)), shape=(count,))


def take(name, near, far):
    d = read(f'{SRC}/{name}.ply')
    col = lambda *n: np.stack([np.asarray(d[k]) for k in n], 1)
    p = col('x', 'y', 'z') - CENTER
    r = np.hypot(p[:, 0], p[:, 1])
    alpha = 1 / (1 + np.exp(-np.asarray(d['opacity'])))
    size = np.exp(col('scale_0', 'scale_1', 'scale_2')).max(1)
    keep = (r >= near) & (r < far) & (alpha > 0.04)
    if name != 'environment':
        # 高い所に浮いた、大きくて薄いもやを捨てる。遊ぶ範囲の上を横切ると目立つ
        keep &= ~((r < 24) & (size > 1.2) & (p[:, 2] > 1))
    p = p[keep]
    pos = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
    w, x, y, z = col('rot_0', 'rot_1', 'rot_2', 'rot_3')[keep].T
    c, s = np.sqrt(0.5), -np.sqrt(0.5)  # X まわりに −90度
    rot = np.stack([c * w - s * x, c * x + s * w, c * y - s * z, c * z + s * y], 1)
    rot /= np.linalg.norm(rot, axis=1, keepdims=True)
    print(name, len(d), '->', len(pos))
    return pos, col('scale_0', 'scale_1', 'scale_2')[keep], rot, alpha[keep], col('f_dc_0', 'f_dc_1', 'f_dc_2')[keep]


def write_spz(path, pos, scale, rot, alpha, color):
    n, bits = len(pos), 12
    fixed = np.round(pos * (1 << bits)).astype(np.int32)
    positions = np.stack([(fixed >> s) & 255 for s in (0, 8, 16)], 2).astype(np.uint8)
    q = np.where(rot[:, :1] < 0, -rot, rot)
    byte = lambda a: np.clip(np.round(a), 0, 255).astype(np.uint8)
    body = b''.join(a.tobytes() for a in (positions, byte(alpha * 255), byte(color * 0.15 * 255 + 127.5), byte((scale + 10) * 16), byte(q[:, 1:] * 127.5 + 127.5)))
    with gzip.open(path, 'wb', 9) as f:
        f.write(struct.pack('<IIIBBBB', 0x5053474E, 2, n, 0, bits, 0, 0) + body)


parts = [take(*level) for level in LEVELS]
pos, scale, rot, alpha, color = (np.concatenate(x) for x in zip(*parts))
write_spz(SPZ, pos, scale, rot, alpha, color)
print('合計', len(pos))
near = np.hypot(pos[:, 0], pos[:, 2]) < 45
near[-len(parts[-1][0]):] = False
np.concatenate([pos[near], np.exp(scale[near]), rot[near], alpha[near, None], np.clip(color[near] * SH0 + 0.5, 0, 1)], 1).astype('<f4').tofile(BIN)
