#!/bin/sh
# 横と縦を同時に通し、撮った画面を一枚ずつに並べる。sh scripts/both.sh ashi（先に npx vite preview --port 4361）
set -e; mkdir -p shots; export NODE_PATH="$(npm root -g)"; rm -f shots/$1_*.png shots/$1_*.log
(timeout 150 node scripts/play.mjs $1 1280 720 > shots/$1_w.log 2>&1 || true) & (timeout 150 node scripts/play.mjs $1 390 844 > shots/$1_h.log 2>&1 || true) & wait
cat shots/$1_w.log shots/$1_h.log; python3 scripts/sheet.py shots/$1_a.jpg 2 shots/$1_1280_*.png; python3 scripts/sheet.py shots/$1_b.jpg 5 shots/$1_390_*.png
