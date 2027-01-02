#!/bin/sh
# 一年の通し。sh scripts/bothT.sh 0 18 6 … 0日めから18日めまでを、6日ずつに分けて横と縦で同時に走らせる（npm run build のあとで）
set -e; cd "$(dirname "$0")/.."; export NODE_PATH="${NODE_PATH:-$(npm root -g)}"; mkdir -p shots; A=${1:-0}; Z=${2:-18}; N=${3:-6}
npx rolldown scripts/planT.ts --platform node --file shots/planT.mjs >/dev/null; npx vite preview --port 4361 --host 127.0.0.1 >/dev/null 2>&1 & V=$!; trap 'pkill -f "vite preview --port 4361" || true' EXIT; sleep 1; i=$A; P=""
while [ "$i" -lt "$Z" ]; do e=$((i+N)); [ "$e" -gt "$Z" ] && e=$Z; for s in "1280 720" "390 844"; do w=${s% *}; if [ -z "$ONLY" ] || [ "$ONLY" = "$w" ]; then PLAN="$(node shots/planT.mjs $i $e)" node scripts/playT.mjs $s > shots/log_${w}_$i.txt 2>&1 & P="$P $!"; fi; done; i=$e; done
R=0; for p in $P; do wait $p || R=1; done; cat shots/log_*.txt; exit $R
