#!/bin/bash
# 画面部品の素材（art/ui）を画像へ焼く。npm run dev の起動中に使う。必要：Google Chrome と cwebp
cd "$(dirname "$0")/.." || exit 1
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"; T=$(mktemp -d); mkdir -p src/assets/ui
bake() { "$CHROME" --headless=new --user-data-dir="$T/$1" --hide-scrollbars --default-background-color=00000000 --virtual-time-budget=20000 --window-size="$2,$3" --screenshot="$T/$1.png" "http://localhost:5188/art/ui/index.html?k=$1" >/dev/null 2>&1; cwebp -quiet -q "$4" -alpha_q 90 -m 6 "$T/$1.png" -o "src/assets/ui/$1.webp" && echo "$1"; }
bake washi 640 640 82 & bake lacquer 640 640 86 & bake gold 640 640 84 & bake cord 1200 200 92 & bake torn 1800 860 84 & wait
bake rays 1600 900 82 & bake raysai 1600 900 82 & bake stroke 1800 440 86 & bake maku 1800 1000 82 & bake corner 240 240 94 & wait; rm -rf "$T"
