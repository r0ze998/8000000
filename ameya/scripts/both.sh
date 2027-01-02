#!/bin/sh
# 横と縦を通し、撮った画面を一枚ずつに並べる。sh scripts/both.sh week1  （先に npm run preview）
export NODE_PATH="$(npm root -g)"; mkdir -p shots; rm -f shots/$1_*
(node scripts/play.mjs $1 1280 720 > shots/$1_w.log 2>&1) & (node scripts/play.mjs $1 390 844 > shots/$1_h.log 2>&1) & wait
echo "== 横"; cat shots/$1_w.log; echo "== 縦"; cat shots/$1_h.log
python3 scripts/sheet.py shots/$1_a.jpg 3 shots/$1_1280_*.png; python3 scripts/sheet.py shots/$1_b.jpg 7 shots/$1_390_*.png
