#!/bin/bash
# 背景美術を焼く（Blender 5 と cwebp が必要）。出力は src/assets/stage。引数なしで全部、名前を渡すとそれだけ
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d); O=src/assets/stage; mkdir -p "$O"
room() { blender -b -P art/blender/rooms.py -- "$1" "$T" 160 1920 >"$T/$1.log" 2>&1; }
court() { blender -b -P art/blender/court.py -- "$1" "$T/$1.png" "$2" "$3" >"$T/$1.log" 2>&1; }
fin() { # 名前 筆 彩度 品質 [wrap]
  [ -f "$T/$1.png" ] || { echo "失敗 $1"; tail -3 "$T/$1.log"; return 1; }
  blender -b -P art/blender/grade.py -- "$T/$1.png:$T/$1.g.png" "$2" "$3" ${5:-} >/dev/null 2>&1; cwebp -quiet -q "$4" -m 6 "$T/$1.g.png" -o "$O/$1.webp" && echo "完了 $1"; }
one() { case "$1" in
  pano) court pano 56 6144; fin pano 2 1.3 84 wrap;; title) court title 160 1920; fin title 3 1.3 88;;
  top) court top 96 1200; fin top 2 1.25 88;; side) court side 96 1200; fin side 0 1.1 88;; end) court end 96 800; fin end 0 1.1 88;; candle) court candle 96 1100; fin candle 0 1.15 90;;
  *) room "$1"; fin "$1" 4 1.22 86;; esac; }
L=("$@"); [ $# = 0 ] && L=(pano title top side end candle study butsuma kitchen kura garden hanare kyakuma garage bath attic chashitsu cellar desk gate genkan dawn feet garden-spring gate-summer butsudan hoyo genkan-day kura-shut kura-open kura-dawn)
i=0; for n in "${L[@]}"; do one "$n" & i=$((i+1)); [ $((i%3)) = 0 ] && wait; done; wait; rm -rf "$T"
