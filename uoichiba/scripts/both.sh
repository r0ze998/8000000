#!/bin/sh
# 横と縦を同時に通す。画は shots に残る。片方でも失敗したら、失敗で終わる。先に npm run build と npx vite preview --host 127.0.0.1 --port 4361
mkdir -p shots
NODE_PATH="$(npm root -g)"
export NODE_PATH
node scripts/play.mjs 1280 720 > shots/w.log 2>&1 &
a=$!
node scripts/play.mjs 390 844 > shots/h.log 2>&1 &
b=$!
wait $a
x=$?
wait $b
y=$?
cat shots/w.log shots/h.log
[ $x = 0 ] && [ $y = 0 ]
