"""焼いた絵を背景画の筆致に仕上げる。面をまとめる桑原フィルタ、滲む光、色の分離。
 blender -b -P art/blender/grade.py -- 入力.png 出力.png [筆の太さ] [彩度]"""
import sys
import bpy
import numpy as np


def load(p):
    im = bpy.data.images.load(p); im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a)
    return a.reshape(h, w, 4)


def save(a, p):
    h, w, _ = a.shape
    im = bpy.data.images.new('o', w, h, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'STRAIGHT'
    im.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel()); im.filepath_raw = p; im.file_format = 'PNG'; im.save()


def box(a, r, wrap=False):
    """(2r+1) 四方の平均"""
    for ax in (0, 1):
        pad = [(0, 0)] * a.ndim; pad[ax] = (r + 1, r)
        c = np.cumsum(np.pad(a, pad, 'wrap' if wrap and ax else 'edge').astype(np.float64), axis=ax)
        n = a.shape[ax]
        hi = np.take(c, range(2 * r + 1, n + 2 * r + 1), axis=ax); lo = np.take(c, range(0, n), axis=ax)
        a = (hi - lo) / (2 * r + 1)
    return a


def kuwahara(c, r, wrap=False):
    lum = c.mean(-1, keepdims=True); h = max(1, r // 2)
    m = box(c, h, wrap); v = box(lum * lum, h, wrap) - box(lum, h, wrap) ** 2
    out = np.zeros_like(c); tot = np.zeros_like(lum)
    for a in np.linspace(0, 2 * np.pi, 8, endpoint=False):
        s = (int(round(np.sin(a) * h * 1.3)), int(round(np.cos(a) * h * 1.3)))
        k = 1 / (1e-5 + np.maximum(np.roll(v, s, (0, 1)), 0)) ** 2
        out += np.roll(m, s, (0, 1)) * k; tot += k
    return out / tot


def grade(im, brush=3, sat=1.18, wrap=False, bloom=1.0, lift=1.0):
    c = im[..., :3].astype(np.float64)
    if brush:
        c = kuwahara(c, brush, wrap) * .82 + c * .18
    c = c ** (1 / lift)
    hot = np.maximum(c - .55, 0) * 2.0
    H = c.shape[0]
    for r, k in ((H // 160, .16), (H // 45, .16), (H // 14, .20)):
        g = hot
        for _ in range(3): g = box(g, max(1, r), wrap)
        c = 1 - (1 - np.clip(c, 0, 1)) * (1 - np.clip(g * k * 2 * bloom * np.array([1.15, .95, .85]), 0, .9))
    l = c @ np.array([.3, .59, .11]); l = l[..., None]
    c = l + (c - l) * sat
    # 影は藍紫、光は琥珀へ寄せる
    c = c + (1 - l) ** 3 * np.array([.014, .008, .040]) + l ** 2 * (1 - l) * np.array([.05, .02, -.03])
    c = np.clip(c, 0, 1); c = c * c * (3 - 2 * c) * .35 + c * .65
    return np.concatenate([c, im[..., 3:]], -1)


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    for pair in a[0].split(','):
        i, o = pair.split(':')
        save(grade(load(i), int(a[1]) if len(a) > 1 else 3, float(a[2]) if len(a) > 2 else 1.18, len(a) > 3 and a[3] == 'wrap'), o); print('GRADED', o, flush=True)
