# 路地の飴屋

昭和三十九年（1964年）の春、京都の路地。自分の柄が断面に出る飴を組み、伸ばし、切って売る。いまは**最初の区切り：四月十五日から二十一日までの七日間**だけが遊べる。

企画は [docs/企画.md](docs/企画.md)、数字と資料は [docs/数字と資料.md](docs/数字と資料.md)。

## 動かす
```
npm install --legacy-peer-deps
npm run dev          # http://127.0.0.1:4360
npm test             # 規則・保存・釣り合いの試験
npm run sim -- 300   # 自動の店主で釣り合いを見る（who＝型ごと、fix＝一つだけ固定）
npm run build:page   # 遊べるページ用の一式を dist-page に作る
```
画面の通し（先に `npm run build && npm run preview`）：
```
sh scripts/both.sh week     # 七日間を、画面の操作だけで通す
sh scripts/both.sh shut     # 店じまいから、柄帳を持ってやり直す
sh scripts/both.sh resume   # どの場面で閉じても続く。控えの書き出しと読み込み
```
横1280×720と縦390×844を同時に通し、撮った画を `shots/` に並べる。途中の日の画だけを見るときは、`scripts/hikae.ts` で控えを作ってから `late5`・`late7`。ふつうの画質で見るときは `scripts/fine.mjs`・`fine2.mjs`（通しは軽い画質なので、光のにじみなどはこちらで見る）。
`?seed=5` で同じ一週間、`?low` で軽い描画。

## 作り
- `src/core/` 規則。画面に触れない
  - `kumi` 棒と断面、冷め方　`pull` 指の動きから引く速さへ　`tehon` 手本・部品・写し・おまかせ
  - `taste` 柄の顔つきと客の好み　`words` 客の言葉と便り　`shop` 一週間の店　`save` 保存の形　`bot` 自動の店主
- `src/view/` `world` 舞台の切り替え　`craft` 手の仕事　`jars` 棚の瓶　`room`・`stall` 店と市　`store` 進行と自動の保存　`*Hud.tsx` 画面
- `src/view/kit/` と `core/{vec,rng}.ts`、`kumi`・`tehon`・`section`・`room` のもとは `../kokoromi/` から写した。元は変えていない

## オープンソースとの比べ
| 見たもの | 分かったこと | どうしたか |
|---|---|---|
| [edemaine/virtualglass](https://github.com/edemaine/virtualglass)（MIT） | ガラス棒を引く道具。ねじれは、棒の長さに沿って一様に回す式で表す。棒を別の棒の部品にできる | 一様なねじれでは急いだ所だけが崩れる手応えが出ないので、場所ごとに持つ今の形を続けた。部品にする考え方は、区切りの後の「合わせ組み」で使う。コードは写していない |
| [simonevirgini/hexagraph](https://github.com/simonevirgini/hexagraph)（MIT） | 六角の升に描く道具。左右・上下・十字・回転の写しがある。升を三つの座標で持ち、入れ替えて60度回す | 同じ考え方で「六方」を書いた。写しは、迷わないよう三つに絞った。コードは写していない |
| 店の客と値付け、保存の読み替え | 短い検索では、使えそうな物が見つからなかった（総ざらいはしていない） | 『蔵の修理屋』の、保存を読む時に形を確かめる考え方と、自動の店主で比べる方法に倣った |
