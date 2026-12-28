#!/bin/bash
# 手に取って調べる物証を焼く。出力は src/assets/items と、痕跡の位置 src/ui/marks.json。引数なしで全部
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d); O=src/assets/items; mkdir -p "$O"
ALL=(soichi-ledger soichi-forge hisako-affair hisako-insurance renji-debt renji-calls renji-fake chiyo-child chiyo-sake hina-leak hina-expelled makabe-license makabe-double haitani-silver haitani-name empty-butsuma empty-kitchen empty-kura empty-garden empty-hanare empty-kyakuma empty-garage empty-bath empty-attic empty-chashitsu empty-cellar slip-taste slip-incense slip-clock slip-bath slip-cold slip-voice slip-koto slip-tea body-seconds body-heat body-tears body-fever money bead gonchi)
L=("$@"); [ $# = 0 ] && L=("${ALL[@]}")
work() { for n in "$@"; do
  blender -b -P art/blender/items.py -- "$n" "$T" 72 1280 >"$T/$n.log" 2>&1
  [ -f "$T/${n}_g.png" ] || { echo "失敗 $n"; grep -E "Error|line " "$T/$n.log" | tail -4; continue; }
  blender -b -P art/blender/grade.py -- "$T/${n}_c.png:$T/${n}_cg.png,$T/${n}_a.png:$T/${n}_ag.png" 2 1.18 >/dev/null 2>&1
  cwebp -quiet -q 84 -m 6 "$T/${n}_cg.png" -o "$O/${n}_c.webp"; cwebp -quiet -q 76 -m 6 "$T/${n}_ag.png" -o "$O/${n}_a.webp"; cwebp -quiet -near_lossless 60 -z 9 "$T/${n}_g.png" -o "$O/${n}_g.webp"; echo "完了 $n"; done; }
for w in 0 1 2; do P=(); for ((i=w;i<${#L[@]};i+=3)); do P+=("${L[i]}"); done; [ ${#P[@]} -gt 0 ] && work "${P[@]}" & done; wait
python3 - "$T" <<'P'
import json,glob,os,sys
p='src/ui/marks.json'; d=json.load(open(p)) if os.path.exists(p) else {}
for f in glob.glob(sys.argv[1]+'/*.json'): d[os.path.basename(f)[:-5]]=json.load(open(f))
json.dump(dict(sorted(d.items())),open(p,'w'),indent=1)
P
rm -rf "$T"
