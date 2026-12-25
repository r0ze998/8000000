"""画面で使う文字だけを集め、@fontsource の分割フォントを1本の ttf にまとめる。使い方: python fonts.py 出力フォルダ"""
import glob, os, re, sys
from fontTools import merge, subset
from fontTools.ttLib import TTFont
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); out = sys.argv[1]; os.makedirs(out, exist_ok=True)
text = ''.join(open(f, encoding='utf8').read() for f in glob.glob(root + '/src/**/*.ts*', recursive=True) + glob.glob(root + '/spawn/*.ts*'))
chars = {ord(c) for c in text if ord(c) > 32} | set(range(32, 127)) | set(range(0x3041, 0x30ff)) | {0x3000, 0x2212, 0x2026, 0x00d7}
for name, pat in {'kaisei700': 'kaisei-tokumin/files/kaisei-tokumin-*-700-normal.woff2', 'kaisei500': 'kaisei-tokumin/files/kaisei-tokumin-*-500-normal.woff2', 'zen500': 'zen-kaku-gothic-new/files/zen-kaku-gothic-new-*-500-normal.woff2', 'zen700': 'zen-kaku-gothic-new/files/zen-kaku-gothic-new-*-700-normal.woff2', 'gloock': 'gloock/files/gloock-latin-400-normal.woff2'}.items():
    parts, seen = [], set()
    # 総称の japanese ファイルが揃っていればそれだけで足りる。無ければ番号つきの分割を拾う
    for i, f in enumerate(sorted(glob.glob(f'{root}/node_modules/@fontsource/{pat}'))):
        font = TTFont(f); want = (set(font.getBestCmap()) & chars) - seen
        if not want: continue
        seen |= want
        o = subset.Options(); o.layout_features = ['kern', 'liga']; o.hinting = False; o.notdef_outline = True; o.drop_tables += ['vhea', 'vmtx', 'VORG', 'GSUB', 'GPOS', 'GDEF', 'BASE', 'STAT']
        s = subset.Subsetter(o); s.populate(unicodes=want); s.subset(font); font.flavor = None
        p = f'{out}/_{name}_{i}.ttf'; font.save(p); parts.append(p)
    m = merge.Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0]); m.save(f'{out}/{name}.ttf')
    for p in parts: os.remove(p)
    miss = ''.join(chr(c) for c in sorted(chars - seen) if c > 0x2000)
    print(name, len(seen), '字', os.path.getsize(f'{out}/{name}.ttf') // 1024, 'KB', '無い字:', miss[:60])
