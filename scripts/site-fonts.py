# 紹介ページの書体を、使っている字だけに絞る。site/ の文を変えたら動かす
# 使い方: pip install fonttools brotli のあとで python3 scripts/site-fonts.py

import glob
import os
import re
import tempfile

from fontTools.merge import Merger
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
pages = ['index.html', 'guide.html', 'faq.html']
text = ''.join(re.sub(r'<svg.*?</svg>|<[^>]+>', '', open(f'{ROOT}/site/{name}', encoding='utf-8').read(), flags=re.S) for name in pages)
script = open(f'{ROOT}/site/site.js', encoding='utf-8').read()
CHARS = {ord(c) for c in text + 'iPhone Android App Store Google Play FAQ iOS' + ''.join(re.findall(r"'([^'\n]*[ぁ-ん][^'\n]*)'", script)) if not c.isspace()} | {0x20}

for family, weight, name in [
    ('zen-antique-soft', 400, 'heading'),
    ('zen-kaku-gothic-new', 500, 'text'),
    ('zen-kaku-gothic-new', 700, 'text-bold'),
]:
    parts, left = [], set(CHARS)
    with tempfile.TemporaryDirectory() as folder:
        for path in sorted(glob.glob(f'{ROOT}/node_modules/@fontsource/{family}/files/*-{weight}-normal.woff2')):
            font = TTFont(path)
            hit = left & set(font.getBestCmap() or {})
            if not hit:
                continue
            left -= hit
            options = Options()
            options.layout_features = ['palt', 'kern', 'vert', 'vpal']
            subsetter = Subsetter(options)
            subsetter.populate(unicodes=hit)
            subsetter.subset(font)
            # 配られている書体は字ごとに分かれている。1つにまとめ直すため、いったん素の形で置く
            font.flavor = None
            parts.append(f'{folder}/{len(parts)}.ttf')
            font.save(parts[-1])
        merged = Merger().merge(parts)
        merged.flavor = 'woff2'
        out = f'{ROOT}/site/fonts/{name}.woff2'
        merged.save(out)
        print(name, os.path.getsize(out), '無い字:', ''.join(map(chr, sorted(left))))
