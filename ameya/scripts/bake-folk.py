"""客の顔と手の形を作る。MakeHuman の人体の形（CC0。2020年9月に公開）から、頭と右手だけを切り出し、年齢や顔立ちの差分と一緒に一つの小さなファイルへまとめる。
プログラム（AGPL）は使わない。形のファイルだけを読む。
  python3 scripts/bake-folk.py <形のファイルを置いた場所>   → src/assets/folk.bin と src/assets/folk.json"""
import json, os, struct, sys
import numpy as np
D = sys.argv[1]
V, VT, F, g = [], [], {}, None
for l in open(f'{D}/base.obj'):
    p = l.split()
    if l.startswith('v '): V.append([float(x) for x in p[1:4]])
    elif l.startswith('g '): g = p[1]
    elif l.startswith('f '): F.setdefault(g, []).append([int(q.split('/')[0]) - 1 for q in p[1:]])
V = np.array(V)
def part(test):
    """test に合う頂点だけでできた面を取り出す"""
    ok = np.array([test(v) for v in V]); fs = [f for f in F['body'] if all(ok[i] for i in f)]; ids = sorted({i for f in fs for i in f}); ix = {v: k for k, v in enumerate(ids)}; tri = []
    for f in fs:
        q = [ix[i] for i in f]; tri += [q[0], q[1], q[2]]
        if len(q) == 4: tri += [q[0], q[2], q[3]]
    return ids, tri
def target(name):
    d = np.zeros_like(V)
    for l in open(f'{D}/{name}'):
        if l[0] == '#' or not l.strip(): continue
        p = l.split(); d[int(p[0])] = [float(x) for x in p[1:4]]
    return d
head, htri = part(lambda v: v[1] > 5.86 and abs(v[0]) < 1.25)
hand, gtri = part(lambda v: v[0] < -3.72)
eyeL = sorted({i for f in F['helper-l-eye'] for i in f}); eyeR = sorted({i for f in F['helper-r-eye'] for i in f})
names = {'fChild': 'asian-female-child', 'mChild': 'asian-male-child', 'fYoung': 'asian-female-young', 'mYoung': 'asian-male-young', 'fOld': 'asian-female-old', 'mOld': 'asian-male-old', 'baby': 'asian-female-baby'}
files = {k: f'targets_macrodetails_{v}.target' for k, v in names.items()}
for f in sorted(os.listdir(D)):
    if f.startswith('targets_') and 'macrodetails' not in f: files[f[8:-7].split('_')[-1]] = f
out, blob = {'head': len(head), 'hand': len(hand), 'parts': {}}, b''
def put(key, a, kind):
    global blob
    a = np.asarray(a); raw = a.astype({'i2': '<i2', 'u2': '<u2'}[kind]).tobytes(); raw += b'\0' * (-len(raw) % 4); out['parts'][key] = [len(blob), int(a.size), kind]; blob += raw
def shape(key, d):
    """細かさ 1/32767 の整数に直す。動かない点が多い時は、動く点の番号だけを持つ"""
    m = float(np.abs(d).max()) or 1.0; q = np.round(d / m * 32767).astype(int); on = np.nonzero(np.abs(q).sum(1) > 12)[0]; out.setdefault('scale', {})[key] = m
    if len(on) < len(d) * 0.72: put(key + '#', on, 'u2'); q = q[on]
    put(key, q.reshape(-1), 'i2')
shape('head', V[head]); put('headTri', htri, 'u2'); shape('hand', V[hand]); put('handTri', gtri, 'u2')
eyes = lambda d: [[float(x) for x in np.concatenate([(V + d)[e].mean(0), [np.ptp((V + d)[e][:, 1]) / 2]]).round(4)] for e in (eyeL, eyeR)]
out['eyes'] = {'': eyes(0)}
for k, f in files.items():
    d = target(f); shape(k, d[head]); out['eyes'][k] = (np.array(eyes(d)) - np.array(eyes(0))).round(4).tolist()
    if 'macrodetails' in f: shape(k + '/hand', d[hand])
open('src/assets/folk.bin', 'wb').write(blob); json.dump(out, open('src/assets/folk.json', 'w'), separators=(',', ':')); print('頭', len(head), '面', len(htri) // 3, '手', len(hand), '面', len(gtri) // 3, '大きさ', len(blob) // 1024, 'KB', list(files))
