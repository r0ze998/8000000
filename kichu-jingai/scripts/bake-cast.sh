#!/bin/bash
# 立ち絵の原画（art/cast）を画像へ焼く。npm run dev の起動中に使う。必要：Google Chrome と cwebp
cd "$(dirname "$0")/.." || exit 1
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"; T=$(mktemp -d); mkdir -p src/assets/cast
bake() { local n="$1_$2"
  "$CHROME" --headless=new --user-data-dir="$T/$n" --hide-scrollbars --default-background-color=00000000 --virtual-time-budget=20000 --window-size=1380,1680 --screenshot="$T/$n.png" "http://localhost:5188/art/cast/sheet.html?p=$1&x=$2&bg=transparent" >/dev/null 2>&1
  cwebp -quiet -q 88 -alpha_q 95 -m 6 -resize 1104 1344 "$T/$n.png" -o "src/assets/cast/$n.webp" && echo "$n"; }
i=0; for p in ${1:-soichi hisako renji chiyo hina makabe haitani genzo}; do for x in ${2:-normal smirk shaken glitch blank}; do
  [ "$p" = genzo ] && [ "$x" != normal ] && [ "$x" != smirk ] && [ "$x" != shaken ] && continue
  bake "$p" "$x" & i=$((i+1)); [ $((i%8)) = 0 ] && wait; done; done; wait; rm -rf "$T"
