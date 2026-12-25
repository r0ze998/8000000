"""勝負の相手の絵の裾を、あらかじめ透かしておく（Spawn の箱に切り抜きが無いため）。使い方: python fade.py 出力フォルダ"""
import glob, os, sys
from PIL import Image, ImageChops
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1]; os.makedirs(out, exist_ok=True)
for f in glob.glob(here + '/../src/assets/people/*_n.webp') + [here + f'/../src/assets/people/{k}.webp' for k in ('yohei', 'ocho', 'nushi')]:
    if '/you_n' in f: continue
    im = Image.open(f).convert('RGBA'); w, h = im.size; g = Image.new('L', (1, h)); g.putdata([255 if y < h * .8 else max(0, round(255 * (1 - (y / h - .8) / .19))) for y in range(h)])
    im.putalpha(ImageChops.multiply(im.getchannel('A'), g.resize((w, h)))); im.save(f'{out}/{os.path.basename(f)}', quality=88, method=6)
print(len(os.listdir(out)))
