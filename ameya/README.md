# 路地の飴屋

昭和三十九年（1964年）の春、京都の路地。自分の柄が断面に出る飴を組み、伸ばし、切って売る。いまは**四月十五日から五月十二日までの二十八日間**が遊べる。

企画は [docs/企画.md](docs/企画.md)、数字と資料は [docs/数字と資料.md](docs/数字と資料.md)。

## 動かす
```
npm install --legacy-peer-deps
npm run dev          # http://127.0.0.1:4360
npm test             # 規則・保存・釣り合いの試験
npm run sim -- 100   # 自動の店主で釣り合いを見る（who＝型ごと、fix＝一つだけ固定、only=手本のまま＝一つだけ）
npm run build:page   # 遊べるページ用の一式を dist-page に作る
```
画面の通し（先に `npm run build && npm run preview`）：
```
sh scripts/both.sh week1    # 一週目を、画面の操作だけで通す
sh scripts/both.sh week2    # 二〜四週目（week2・week3・week4）は、先に hikae.ts で 8・15・22 日目の控えを作る
sh scripts/both.sh month    # 二十八日を一続きで（20〜40分）
sh scripts/both.sh old      # 七日間だけだった頃の保存を開き、八日目へ続ける
sh scripts/both.sh shut     # 店じまいから、柄帳を持ってやり直す
sh scripts/both.sh resume   # どの場面で閉じても続く。控えの書き出しと読み込み
```
横1280×720と縦390×844を同時に通し、撮った画を `shots/` に並べる。控えは `npx vite-node scripts/hikae.ts 8 > shots/day8.json` のように作る。ふつうの画質で見るときは `scripts/fine.mjs`・`fine4.mjs`（手の仕事）・`fine5.mjs`（店先）・`fine6.mjs`（客を一人ずつ立たせる）・`folk.html`（客だけを近くで見る）・`late.mjs`（写真が遅れて届く時）（通しは軽い画質なので、質感はこちらで見る）。重さは `scripts/weigh.mjs`、札に隠れて触れない棒が無いかは `scripts/reach.mjs`。
`?seed=5` で同じひと月、`?low` で軽い描画。

## 作り
- `src/core/` 規則。画面に触れない
  - `calendar` 二十八日の暦（空・財布・鍋・客・山場）　`kumi` 棒と断面、中に入れた芯、冷め方　`pull` つかんで引いた分を伸びへ　`tehon` 手本・部品・写し・おまかせ
  - `taste` 柄の顔つきと客の好み　`words` 客の言葉、七人の話、注文　`shop` 店の規則と週ごとの払い　`save` 保存の形と、前の版からの読み替え　`bot` 自動の店主
- `src/view/` `world` 舞台の切り替え　`craft` 手の仕事　`candy` 飴の材質と形　`bench` 台とぼかした背　`section` 断面の絵　`jars` 棚の瓶　`room`・`stall` 店と市　`mats` 木・麻などの共用の材　`cast` 客の姿の一覧　`kit/folk` 客の顔と体（`kit/people` の人形は市の人混みと、形の部品が届かない時の代わり）　`store` 進行と自動の保存　`*Hud.tsx` 画面
- `src/view/kit/` と `core/{vec,rng}.ts`、`kumi`・`tehon`・`section`・`room` のもとは `../kokoromi/` から写した。元は変えていない

## オープンソースとの比べ
| 見たもの | 分かったこと | どうしたか |
|---|---|---|
| [edemaine/virtualglass](https://github.com/edemaine/virtualglass)（MIT） | ガラス棒を引く道具。ねじれは、棒の長さに沿って一様に回す式で表す。棒を別の棒の部品にできる | 一様なねじれでは急いだ所だけが崩れる手応えが出ないので、場所ごとに持つ今の形を続けた。二週目の「合わせ組み」は、この部品にする考え方に倣い、柄の中に小さな柄を丸ごと持たせた。芯の中に芯は入れない。コードは写していない |
| [simonevirgini/hexagraph](https://github.com/simonevirgini/hexagraph)（MIT） | 六角の升に描く道具。左右・上下・十字・回転の写しがある。升を三つの座標で持ち、入れ替えて60度回す | 同じ考え方で「六方」を書いた。写しは、迷わないよう三つに絞った。コードは写していない |
| 店の客と値付け、保存の読み替え、暦と続きの話の出し分け | 短い検索では、使えそうな物が見つからなかった（総ざらいはしていない） | 『蔵の修理屋』の、保存を読む時に形を確かめる考え方と、自動の店主で比べる方法に倣った |
| three.js 付属の SubsurfaceScatteringShader（MIT） | 光ごとに、裏から透ける光を足す | 光の数だけ計算が増えるので、縁が明るく濃くなる一項だけを `candy` に書いた。コードは写していない |
| [MakeHuman](https://github.com/makehumancommunity/makehuman)（形はCC0、プログラムはAGPL） | 年齢・男女・顔立ちを混ぜられる人体の形 | 輪郭・耳・手の形だけを切り出して使った。プログラムは使っていない |
| [Quaternius の基本の人体](https://quaternius.com/packs/universalbasecharacters.html)（CC0） | 戦う体つきが中心で、子供と年寄りが足りない | 使っていない（控え） |
| [pixiv/three-vrm](https://github.com/pixiv/three-vrm)（MIT） | アニメ調の人物を動かす部品。人物そのものは別に要る | 使っていない |
| 飴を引く物、柔らかい生地の物 | GitHub の短い検索では、使えそうな物が見つからなかった（言葉を変えて二度） | 棒の場所ごとに太さ・つぶれ・ねじれを持つ、前からの形を続けた |
