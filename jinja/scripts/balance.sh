#!/bin/sh
# 四人の機械を四つに分けて同時に走らせ、平均と偏りを出す。sh scripts/balance.sh ashi 500
set -e; D=$(mktemp -d); npx rolldown scripts/balance.ts --format esm --platform node --file "$D/b.mjs" > /dev/null
for p in 0 1 2 3; do node "$D/b.mjs" "$1" "${2:-60}" $p 4 > "$D/$p.txt" & done; wait; cat "$D"/?.txt | node -e '
const a = require("fs").readFileSync(0, "utf8").trim().split("\n").map((l) => JSON.parse(l)), by = (h) => a.filter((x) => x.how === h), top = (l, f) => { const c = {}; l.forEach((x) => (c[f(x)] = (c[f(x)] ?? 0) + 1)); return Object.entries(c).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([k, n]) => `${k}:${Math.round((n / l.length) * 100)}%`).join(" "); };
for (const h of ["random", "single", "near", "ahead"]) { const l = by(h), m = l.reduce((p, x) => p + x.v, 0) / l.length; console.log(h.padEnd(7), "平均", m.toFixed(2), "最小", Math.min(...l.map((x) => x.v)), "最大", Math.max(...l.map((x) => x.v)), "分布", top(l, (x) => x.v), "| 初手の品", top(l, (x) => x.k), "| 初手", top(l, (x) => x.k + x.at)); }'
rm -r "$D"
