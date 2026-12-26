#!/bin/bash
# 立ち絵の原画（art/cast）を画像へ焼く。npm run dev の起動中に使う。必要：Google Chrome と cwebp、ffmpeg
# 引数：人物の列、表情の列（省略で全部）。口パクとまばたきは、変わった所だけを切り出して cels.json に位置を残す
cd "$(dirname "$0")/.." || exit 1
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"; T=$(mktemp -d); OUT=src/assets/cast; mkdir -p $OUT
shoot() { local n="$1_$2_$3"; for _ in 1 2 3; do
  "$CHROME" --headless=new --user-data-dir="$T/$n" --hide-scrollbars --default-background-color=00000000 --virtual-time-budget=20000 --window-size=1380,1680 --screenshot="$T/$n.png" "http://localhost:5188/art/cast/sheet.html?p=$1&x=$2&cel=$3&bg=transparent" >/dev/null 2>&1; rm -rf "${T:?}/$n"; [ -s "$T/$n.png" ] && return; done; echo "失敗 $n"; }
i=0; for p in ${1:-soichi hisako renji chiyo hina makabe haitani genzo}; do for x in ${2:-normal smirk shaken glitch blank angry sad laugh panic}; do for c in "" talk blink; do
  shoot "$p" "$x" "$c" & i=$((i+1)); [ $((i%8)) = 0 ] && wait; done; done; done; wait
node scripts/cels.mjs "$T" "$OUT"
rm -rf "$T"
