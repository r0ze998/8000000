# 8000000 設計メモ（v3）

祈りと参拝で、自分の神社を育てるアプリ。中心の流れは1つだけにした。

1. 祈る → 選んだ木が育つ
2. 実際の神社に行く → 建物を授かり、境内が広がる
3. 境内に置いて、自分の神社をつくる

## 規則

規則はすべて `src/utils/shrineGame.ts`（画面にも保存にも触れない関数）、数値と部品は `src/constants/shrineParts.ts` にある。

| 行動 | 文化資本 | 授かるもの |
| --- | --- | --- |
| 祈り | 30秒ごとに1。その日の最初だけ、季節の行事で+20、朝で+15 | 祈りの種類に応じた木と、3分ごとに敷石1（最大5） |
| はじめての神社に参拝 | 100 | 1・2・3・5・7・10・15社目は節目の建物、ほかは鳥居。加えて小物1つ |
| 同じ神社に再び参拝（1日1度） | 50 | 小物1つと敷石2 |
| おみくじ（祈るか参拝した日に1度） | なし | 小物1つ（大吉は2つ、凶はおみくじ結び所） |

- 境内は文化資本 0 / 100 / 300 / 700 / 1500 で広がる。
- 部品は、本殿か置いた部品の隣にだけ置ける。
- 参拝は、登録位置から300m（位置の誤差を最大200mまで加える）以内で認める。誤差が500mを超えるときは判断しない。位置は保存しない。

## 使ったもの、使わなかったもの

作る前に GitHub の公開プロジェクトを比べた。どれもコードは写していない。

| 機能 | 比べたもの | 選んだ方法 |
| --- | --- | --- |
| 立体の境内 | harukaze-station（three.js）、react-three-fiber、2D の等角投影 | three.js をフックで包む。地図の `useShrineMap` と同じ形にそろえた |
| 木の葉 | ez-tree、fluffytree-threejs、sakura-sky-island | 3つに共通する「葉を重ね、法線を樹冠の中心から外へ向ける」方法。透過テクスチャは重なりの描画が重いので使わず、小さな形で葉を作る |
| 浮島 | sakura-sky-island | 輪郭を縮めながら輪を重ね、乱数で崩す方法。マスの内側は平らに保つ |
| 祈りの時計 | Focus-Forest、openforest | 残り秒数を減らさず、終わりの時刻で持つ。画面が裏に回ってもずれない |
| 神社の位置 | Overpass API、Wikidata | Wikidata から作った静的ファイル。公開の Overpass をアプリの裏側として使わずに済む |
| 多数の印 | Leaflet.markercluster、PruneCluster、supercluster | supercluster |

## 絵のつくり

- `src/scene/modelBuilder.ts` … 色つきの形を1つにまとめる道具。葉、枝、反り屋根
- `src/scene/models.ts` … 部品と本殿の形
- `src/scene/terrain.ts` … 浮島、草花、祈りの小島
- `src/scene/stage.ts` … 光、雲、舞う花びら、カメラ
- `src/scene/thumbnails.ts` … 一覧の絵。境内と同じ形から描く
- `src/components/common/Backdrop.tsx` … 山並みと、絵巻の「すやり霞」
- `src/components/features/profile/VisitSeal.tsx` … 参拝の印。季節と神社で絵柄が変わる

画像ファイルは使わず、すべてコードで描いている。時刻で空と光が、月で地面と舞うものが変わる。

## 神社のデータ

`public/data/shrines.json` は Wikidata（CC0）から作る。作り直すとき:

```bash
node scripts/build-shrines.mjs
```

## 記録の保存

- `localStorage` の `shrineGame` に保存する。読むときに検証し、読めないデータは `shrineGame.broken` に移す。
- Safari はしばらく使わないサイトの保存データを消すことがある。参拝帳の「書き出す」で控えを残せる。
- ブロックチェーンにはまだつながっていない。画面にもそう書いている。
