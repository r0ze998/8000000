# 8000000 の構成

サーバーを持たない、1つの React アプリ。静的なファイルとして配備し、記録は端末の `localStorage` に置く。遊びの規則と設計の理由は [DESIGN.md](DESIGN.md) に分けた。

## 使っている技術

- React 18、TypeScript、Create React App（`react-scripts` 5）
- three.js … 境内と祈りの画面の立体
- Leaflet と supercluster … 地図と、まとめた印
- CSS … 部品ごとに1ファイル。クラス名は部品の名前で始め、ほかとぶつからないようにする

## フォルダ

```
public/data/shrines.json   全国の神社（作り方は scripts/build-shrines.mjs）
public/*.html              利用規約、プライバシーポリシー、お問い合わせ。アプリとは別の静的なページ
scripts/                   データを作るスクリプト
src/
├── App.tsx                画面の切り替えと、全体の状態を配る所
├── components/
│   ├── common/            どの画面でも使う部品
│   └── features/          shrine（境内）、worship（祈る）、explore（参拝）、profile（参拝帳）
├── constants/             部品、報酬、祈りの種類などの数値と文
├── contracts/             Cairo の試作。アプリからは使っていない
├── data/                  大きな神社の様式と特徴
├── hooks/                 状態、立体、地図、時計などの React フック
├── scene/                 立体の形、光、カメラ。React に依存しない
├── types/                 型
└── utils/                 規則、保存、位置、空の計算。React に依存しない
```

`Library/`、`attached_assets/`、`zeppan-island/` は、このアプリの配備には使っていない。

## 状態の流れ

1. `useShrineGame` が、端末の記録を `gameStorage.ts` で読み、検証する
2. 画面は `useShrineGame` の操作（置く、祈る、参拝するなど）を呼ぶ
3. 操作は `shrineGame.ts` の関数で新しい状態を作り、すぐに保存する

`useShrineGame` は `App.tsx` で1度だけ使い、下の部品へは props で渡す。画面の切り替えは `useState` のタブで、URL は変わらない。

## 読み込みを軽くする工夫

- 地図の画面（Leaflet を含む）は、開いたときに `React.lazy` で読み込む
- 文字の CSS は、最初の画面を出してから読み込む
- 部品の一覧の絵は、境内と同じ形から、画面に近づいたときに1枚ずつ描き、使い回す
- 画面が裏にあるあいだは、立体の描画を止める

Service Worker は使わない。過去に登録されたものは `index.tsx` で解除する。オフラインでは動かない。

## 開発

- 起動 `npm start`、テスト `npm test`、書き出し `npm run build`
- 型の確認だけなら `npx tsc --noEmit -p .`
- テストは、規則、保存、位置の判定、控え（`src/utils/*.test.ts`）と、大きな神社のデータと形（`src/constants/greatShrines.test.ts`）にある
- `main` に入れると Vercel が配備する
