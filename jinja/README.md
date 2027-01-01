# 神社を作る

「何も無い森に、人の集まる灯りをつくる」。今の京都の町はずれに、架空の小さな祠を建て、一つの境内へ育てるシミュレーション（計画中）。

**いまの段階**：遊びの芯を三つ、同じ条件で触り比べる所。7日分の本編は、芯が決まるまで作らない。

- 設計と、芯の比べ：[docs/GDD.md](docs/GDD.md)
- 調べた数字と、作った数字：[docs/SOURCES.md](docs/SOURCES.md)

## 動かす
```
npm install --legacy-peer-deps
npm run dev                       # http://127.0.0.1:4360
npm test                          # 規則の試験（約50秒）
sh scripts/balance.sh ashi 60     # 四人の機械に遊ばせる（ashi / kei / tsuchi、土地の数）
npm run build && npx vite preview --port 4361 --host 127.0.0.1
sh scripts/both.sh ashi           # 実ブラウザで、横と縦を終わりまで通して撮る
npm run build:page                # 公開するページの一式を dist-page に作る
```
`?seed=5` で同じ土地、`?low` で軽い描画。`#ashi` `#kei` `#tsuchi` で直接開く。

## 作り
- `src/core/`　規則。画面にも three.js にも触れない。同じ種と同じ手なら、いつも同じ結果。`land`（土地と道探し）、`ashi` `kei` `tsuchi`（三つの芯）、`bot`（機械の遊び手）
- `src/view/`　画面。`board`（三つで共に使う境内の板）、`play`（昼に置き、夕を見て、わけを読む流れ）、`things`（置く物）、`diary`（回数と点。この端末の中だけに残る）
- `src/view/kit/` と `core/{vec,rng}.ts` は `../kokoromi/` から写した。元は変えていない。`stage.ts` には、板が覆う分だけ絵を寄せる働きを足した
