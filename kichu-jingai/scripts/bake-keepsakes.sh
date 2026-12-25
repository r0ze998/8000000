#!/bin/bash
# 物語の途中で大写しにする思い出の品を焼く。出力は src/assets/stage/keep-*.webp。引数なしで全部
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d); O=src/assets/stage
L=("$@"); [ $# = 0 ] && L=(onigiri onigiri2 bundle spoon pillar table)
one() { blender -b -P art/blender/keepsakes.py -- "$1" "$T/$1.png" "${SAMPLES:-128}" "${WIDTH:-1600}" >"$T/$1.log" 2>&1
  [ -f "$T/$1.png" ] || { echo "失敗 $1"; grep -E "Error|line " "$T/$1.log" | tail -4; return; }
  blender -b -P art/blender/grade.py -- "$T/$1.png:$T/$1.g.png" 2 1.18 >/dev/null 2>&1; cwebp -quiet -q 86 -m 6 "$T/$1.g.png" -o "$O/keep-$1.webp" && echo "完了 $1"; }
i=0; for n in "${L[@]}"; do one "$n" & i=$((i+1)); [ $((i%2)) = 0 ] && wait; done; wait; rm -rf "$T"
