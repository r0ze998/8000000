#!/bin/bash
# 探索用の部屋を焼く（色・下地・奥行きの3枚組）。出力は src/assets/rooms。引数なしで全部
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d); O=src/assets/rooms; mkdir -p "$O"
one() { blender -b -P art/blender/rooms.py -- "$1" "$T" 128 2560 explore >"$T/$1.log" 2>&1
  [ -f "$T/$1_g.png" ] || { echo "失敗 $1"; tail -5 "$T/$1.log"; return 1; }
  blender -b -P art/blender/grade.py -- "$T/$1_c.png:$T/$1_cg.png" 5 1.22 >/dev/null 2>&1; blender -b -P art/blender/grade.py -- "$T/$1_a.png:$T/$1_ag.png" 3 1.1 >/dev/null 2>&1
  cwebp -quiet -q 86 -m 6 "$T/$1_cg.png" -o "$O/$1_c.webp"; cwebp -quiet -q 78 -m 6 "$T/$1_ag.png" -o "$O/$1_a.webp"; cwebp -quiet -lossless -z 9 "$T/$1_g.png" -o "$O/$1_g.webp"; echo "完了 $1"; }
L=("$@"); [ $# = 0 ] && L=(study butsuma kitchen kura garden hanare kyakuma garage bath attic chashitsu cellar)
i=0; for n in "${L[@]}"; do one "$n" & i=$((i+1)); [ $((i%3)) = 0 ] && wait; done; wait; rm -rf "$T"
