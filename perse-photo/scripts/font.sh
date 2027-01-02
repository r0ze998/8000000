#!/bin/sh
# 書体を、画面で使う文字だけに絞る。fonttools と brotli が要る
#   sh scripts/font.sh <M PLUS Rounded 1c の ttf があるフォルダ> [pyftsubset の場所]
# 打った名前にだけ出てくる漢字は、機械に入っている書体で出る
set -e
cd "$(dirname "$0")/.."; from=$1; cut=${2:-pyftsubset}; mkdir -p src/ui/font
for p in "800 ExtraBold" "900 Black"; do set -- $p
  cat src/ui/*.ts src/engine/*.ts src/places/*.ts > "${TMPDIR:-/tmp}/perse-chars.txt"
  "$cut" "$from/MPLUSRounded1c-$2.ttf" --text-file="${TMPDIR:-/tmp}/perse-chars.txt" --unicodes="U+0020-007E,U+3000-30FF,U+FF01-FF5E" --flavor=woff2 --layout-features='kern,palt' --output-file="src/ui/font/mplus-rounded-$1.woff2"
done
