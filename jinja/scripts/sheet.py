"""撮った画面を一枚に並べる。python3 scripts/sheet.py 出力 列 画像..."""
import sys
from PIL import Image
out, n, fs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f).convert('RGB') for f in fs]; w = 1900 // n; ims = [i.resize((w, int(i.height * w / i.width))) for i in ims]; h = max(i.height for i in ims); s = Image.new('RGB', (w * n, h * -(-len(ims) // n)))
for k, i in enumerate(ims): s.paste(i, (k % n * w, k // n * h))
s.save(out, quality=88)
