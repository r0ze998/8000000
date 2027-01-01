#!/bin/sh
# 横と縦を同時に通し、撮った画面を一枚ずつに並べる。sh scripts/both.sh ame
set -e
npx tsc --noEmit; npx vite build --logLevel error; export NODE_PATH="$(npm root -g)" BASE="${BASE:-http://127.0.0.1:4351/}"; rm -f shots/$1_*.png shots/$1_*.log
(timeout 100 node scripts/play.mjs $1 1280 720 > shots/$1_w.log 2>&1 || true) & (timeout 100 node scripts/play.mjs $1 390 844 > shots/$1_h.log 2>&1 || true) & wait
cat shots/$1_w.log shots/$1_h.log; python3 scripts/sheet.py shots/_a.jpg 2 shots/$1_1280_*.png; python3 scripts/sheet.py shots/_b.jpg 5 shots/$1_390_*.png
