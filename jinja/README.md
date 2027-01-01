# 神社を作る

「何も無い森に、人の集まる灯りをつくる」。今の京都の町はずれに、架空の小さな祠を建て、一つの境内へ育てるシミュレーション（計画中）。

**いまの段階**：最初の七日分を、通しで遊べて保存できる。遊びの芯を比べた三つの試しも、入口の下から開ける。

- 設計と、芯の比べ：[docs/GDD.md](docs/GDD.md)
- 調べた数字と、作った数字：[docs/SOURCES.md](docs/SOURCES.md)

## 動かす
```
npm install --legacy-peer-deps
npm run dev                       # http://127.0.0.1:4360
npm test                          # 規則の試験（約1分）
sh scripts/balance.sh ashi 60     # 四人の機械に遊ばせる（ashi / kei / tsuchi、土地の数）
sh scripts/both7.sh             # 七日を、横と縦で初日から終わりまで通す（先に下の preview）
npm run build && npx vite preview --port 4361 --host 127.0.0.1
sh scripts/both.sh ashi           # 実ブラウザで、横と縦を終わりまで通して撮る
npm run build:page                # 公開するページの一式を dist-page に作る
```
`?seed=5` で同じ土地、`?low` で軽い描画。`#nanoka` で七日、`#kokoro` で三つの試しを直接開く。

## 作り
- `src/core/`　規則。画面にも three.js にも触れない。同じ種と同じ手なら、いつも同じ結果。`land`（土地と道探し）、`ashi` `kei` `tsuchi`（三つの芯）、`bot`（機械の遊び手）
- 七日の規則：`hito`（人の癖と物）、`koyomi`（七日の暦）、`nanoka`（手・夕・稼ぎ）、`hanashi`（話の文）、`hozon`（保存）、`bot7`（七日を遊ぶ機械）
- `src/view/`　画面。七日は `nanoka` と `NanokaHud`、増えた物と柱立ては `mono`。`board`（三つで共に使う境内の板）、`play`（昼に置き、夕を見て、わけを読む流れ）、`things`（置く物）、`diary`（回数と点。この端末の中だけに残る）
- `src/view/kit/` と `core/{vec,rng}.ts` は `../kokoromi/` から写した。元は変えていない。`stage.ts` には、板が覆う分だけ絵を寄せる働きを足した
