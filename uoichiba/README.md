# 魚市場の仲卸 —「切るまで、分からない」

京の魚市場で、マグロを見立て、競り相手の胸の内を読み、競り落とし、切って、得意先へ売る。一人用のシミュレーションゲーム。
いまは**夏の十四日**（七月十日から二十三日）まで。秋から先は、まだ無い。

- 企画：[docs/企画書.md](docs/企画書.md)
- 調べた数字と、作った数字：[docs/数字の出どころ.md](docs/数字の出どころ.md)
- 釣り合いの記録：[docs/試算.md](docs/試算.md)

## 動かす
```
npm install --legacy-peer-deps
npm run dev            # http://127.0.0.1:4360
npm test               # 規則と、読み合いの見張り（約1分）。正式な合格線は sim の2000週で見る
npm run sim -- 300     # 遊び方ごとのもうけ。種と遊び方も選べる： -- 2000 100001 both,eyes。DAYS=14 で十四日
npm run build && npx vite preview --host 127.0.0.1 --port 4361   # 別の窓で
sh scripts/both.sh     # 実ブラウザで、横と縦の十四日を同時に通す（10分ほど）。SEED で種、TO で何日目まで
npx vite-node scripts/tag.ts 11 3 rich > tag.txt   # 十一日目から始める「続きの札」。TAG=tag.txt で通しの始まりに使える
npx vite-node scripts/why.ts   # 振り返りが嘘をつかないかの確かめ
npm run build:page     # 遊べるページ用の一式を dist-page に作る
```
`?seed=5` で同じ週を、`?low` で軽い描画を試せる。

## 作り
- `src/core/` 規則。画面にも three.js にも触れない
  - `days` 十四日の顔ぶれ／`fish` 生い立ち・中身・手がかり・騙される条件／`rivals` 競り相手の見立て・都合・口ぶり／`auction` 競り／`shops` 得意先・注文・付き合い／`hamo` ハモの値と骨切りの出来
  - `week` 十四日の進み（下見・競り・四つ割り・売る・締め・夕方の店）。画面はここの関数だけを通す／`why` 外れた朝に言うこと（一つだけ）／`belief` 当て推量（画面の「自分の見立て」と試算が同じ物を使う）／`bot` 試算の遊び手／`sample` 表紙の「外れた朝を三つ見る」／`save` 保存
- `src/view/words.ts` 画面の言葉はすべてここ。後から英語を足せる
- `src/view/uo/` 市場と作業場、`src/view/machi/` 夕方の町、`src/view/kit/` 舞台・人・音・町（`../kokoromi` から写して手を入れた。元は変えていない）

## 保存
一手ごと（競りは一声ごと）にブラウザの中へ書く。競りの途中で閉じても、同じ値から続く。中身を知った後で競りの前へは戻れない。相手の胸の内は保存に書かず、種から作り直す。前の版（七日・二十一日）の保存は、その日の朝から、または夏の結びとして引き継ぐ（`save.ts`）。

## 使った物
three.js、React、Vite、Vitest（いずれも MIT）。GitHub で似た仕組みを探したが、競りの読み合いに合うゲームは見つからなかった。「勝者の呪い」の[実験](https://github.com/cesslab/Experiment-WinnersCurseCommonValueAuctions)（MIT）は説明が空で、考え方の題名だけを参考にした。コードは写していない。
