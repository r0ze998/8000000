#!/bin/sh
# 機械の作った暦を、読みやすい形で data にする。sh scripts/put.sh 暦.json natsu
python3 - "$1" "$(dirname "$0")/../src/core/nen/$2.json" <<'P'
import json, sys
d = json.load(open(sys.argv[1])); open(sys.argv[2], 'w').write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in d) + '\n]\n')
P
