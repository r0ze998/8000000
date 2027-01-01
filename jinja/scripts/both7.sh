#!/bin/sh
# 機械の手を書き出し、七日を横と縦で同時に通す。sh scripts/both7.sh（先に npx vite preview --port 4361 --host 127.0.0.1）
set -e; mkdir -p shots; D=$(mktemp -d); npx rolldown scripts/plan7.ts --format esm --platform node --file "$D/p.mjs" > /dev/null; PLAN="$(node "$D/p.mjs" near "${1:-4}")"; export PLAN NODE_PATH="$(npm root -g)"; rm -r "$D"; rm -f shots/n_*
(timeout 175 node scripts/play7.mjs 1280 720 > shots/n_w.log 2>&1 || true) & (timeout 175 node scripts/play7.mjs 390 844 > shots/n_h.log 2>&1 || true) & wait; cat shots/n_w.log shots/n_h.log
