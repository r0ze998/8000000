#!/bin/bash
# 描いた PNG を、アプリで使う大きさの webp にする。  export.sh 入力フォルダ
S=$1; D=$(cd "$(dirname "$0")/.." && pwd)/src/assets; mkdir -p $D/{plates,cards,people,items,ui}
w(){ [ -f "$S/$1.png" ] || return 0; [ "$2" -nt "$S/$1.png" ] && return 0; o=$2; s=$1; shift 2; cwebp -quiet -m 6 -sharp_yuv "$@" "$S/$s.png" -o "$o"; }
export -f w; export S D
{ for n in title title_p night escape rival timeout dead; do echo "w $n $D/plates/$n.webp -q 86"; done
for d in 0 3 6 9 12; do for t in day dusk; do echo "w map${d}_$t $D/plates/map${d}_$t.webp -q 82"; done; done
for l in market ruins arena casino spellshop inn; do echo "w spot_$l $D/plates/spot_$l.webp -q 84"; done
for i in 0 1 2 3 4 5 6 7 8 9; do echo "w card$i $D/cards/l$i.webp -q 88"; echo "w card$i $D/cards/s$i.webp -q 86 -resize 360 0"; done
for r in C B A S; do echo "w frame_$r $D/cards/fl_$r.webp -q 90 -alpha_q 95"; echo "w frame_$r $D/cards/fs_$r.webp -q 88 -resize 360 0"; done
echo "w back $D/cards/back.webp -q 88 -resize 600 0"; echo "w logo $D/ui/logo.webp -q 90 -resize 1600 0"; echo "w binder $D/ui/binder.webp -q 86"
for p in you bomber reseller collector allier tycoon gambler hunter; do echo "w $p $D/people/$p.webp -q 88"; echo "w $p $D/people/${p}_s.webp -q 88 -resize 320 0"; echo "w ${p}_n $D/people/${p}_n.webp -q 86"; done
for p in yohei ocho nushi; do echo "w $p $D/people/$p.webp -q 88"; done; echo "w ring $D/plates/ring.webp -q 84"
for i in hammer hook LIST PEEK MAGNET STEAL FAKE DUMP WARD COUNTER shield bell binder bomb dagger scissors candle; do echo "w i_$i $D/items/$i.webp -q 88 -resize 420 0"; done; } | xargs -P 6 -I{} bash -c '{}'
[ -f "$S/map.json" ] && cp "$S/map.json" "$D/map.json"; du -sh $D
