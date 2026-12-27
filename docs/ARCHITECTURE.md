# 8000000 の構成

サーバーを持たない、1つの React アプリ。静的なファイルとして配備し、記録は端末の `localStorage` に置く。同じものを Capacitor で包み、Android と iPhone のアプリにもする。遊びの規則と設計の理由は [DESIGN.md](DESIGN.md) に分けた。

## 使っている技術

- React 18、TypeScript、Create React App（`react-scripts` 5）
- three.js … 境内と祈りの画面の立体
- Leaflet と supercluster … 地図と、まとめた印
- Capacitor 9 … スマホアプリの外側と、端末の機能
- CSS … 部品ごとに1ファイル。クラス名は部品の名前で始め、ほかとぶつからないようにする

## フォルダ

```
public/data/shrines.json   全国の神社（作り方は scripts/build-shrines.mjs と build-osm-shrines.py）
public/*.html              利用規約、プライバシーポリシー、お問い合わせ。アプリとは別の静的なページ
scripts/                   データを作るスクリプトと、Android の動作確認
android/、ios/             スマホアプリの外側。画面は `npm run app:sync` で `build/` から入れる
.maestro/                  iPhone の動作確認
supabase/migrations/       ログインした人の記録を預かる表。つなぎ方は DESIGN.md
supabase/functions/        退会のときに Apple とのつながりを切る関数
scripts/db-test/           その表の決まりの確認
src/
├── App.tsx                画面の切り替えと、全体の状態を配る所
├── components/
│   ├── common/            どの画面でも使う部品
│   └── features/          founding（神社が生まれる場面）、shrine（境内）、worship（祈る）、explore（参拝）、profile（参拝帳）、ujigami（氏神さま）、birth（生まれの札）、avatar（分身）、provenance（木の来歴とご縁）、omikuji（おみくじ）、share（1枚の絵）
├── constants/             部品、報酬、祈りの種類などの数値と文
├── data/                  大きな神社の様式と特徴
├── hooks/                 状態、立体、地図、時計などの React フック
├── scene/                 立体の形、光、カメラ。React に依存しない
├── types/                 型。ledger.ts（台帳と来歴）と billing.ts（課金）は、supabase/ の表と列をそろえる
└── utils/                 規則、保存、位置、空の計算。React に依存しない
```

`useShrineGame` は、祈り、参拝、氏神さまが変わるたびに、別の場所（`shrineLedger`）の台帳にも書き足す。遊びの保存が先で、台帳に書けなくても遊びは止まらない。

## 台帳と課金の土台

いまは端末の中だけで動き、何も送らない。設計の理由は [DESIGN.md](DESIGN.md) の「台帳と来歴」と「課金」にある。

| ファイル | 役目 |
| --- | --- |
| `utils/canonical.ts` | 正規化 JSON（RFC 8785）、SHA-256、UUIDv7 |
| `utils/ledger.ts` | 記録から、できごと、参拝の証拠、来歴を作る純粋な関数。`toUploadRows` が表の行に直す |
| `utils/ledgerStore.ts` | 台帳の保存と、書き足す順番 |
| `utils/snapshot.ts` | 言葉などを除いた、預かる控え。端末の記録とのつなぎ直し |
| `utils/cloud.ts`、`utils/mailLogin.ts`、`hooks/useCloud.ts` | ログインと、記録の預けはずし |
| `utils/charms.ts` | おみくじに付いてくる縁起物。何が出るか、選べる回、買った組の受け取り |
| `utils/billing.ts` | `hasEntitlement` と、店につなぐ `BillingProvider`。鍵が無ければ `NoopBillingProvider` |
| `supabase/migrations/` | 上に対応する表、RLS、書き足すだけにする引き金 |

表の列や決まりを変えたら `bash scripts/db-test/run.sh` を走らせる（PostgreSQL 16 以上）。アプリが作った行（`ledger.json`）を実際に入れて確かめる。型と列のずれは `ledger.test.ts` が見つける。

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
- 行事の所作の舞台は、その日の祈りを始めたときにだけ作り、終わると捨てる
- 画面が裏にあるあいだは、立体の描画を止める
- 手水鉢の波は、短い辺を96マスに区切って手もとで計算する。GPU の追加機能に頼らないので、端末を選ばない

Service Worker は使わない。過去に登録されたものは `index.tsx` と、紹介ページの `site.js` で解除する。

ブラウザで開けるのは、作るときと確かめるときのため。利用者には配らない。`KeepGuide` など、iPhone のブラウザ向けの案内はまだ残っている。

## スマホアプリ

- 端末の機能を呼ぶのは `native.ts`（保存、振動、戻る操作など）、`reminders.ts`（お知らせ）、`widget.ts`（ホーム画面のウィジェット）、`geoUtils.ts`（位置）、`backup.ts` と `sharePicture.ts`（共有）、`useWakeLock.ts`（画面の点灯）だけ。どれも `isNative()` で分ける。振動だけは、できるブラウザでも `navigator.vibrate` で動かす
- Android の `targetSdkVersion` は 36 に留めている。37 にすると、Google の位置ボタンへの置き換えか、使わない理由の申告が要る（[Google の説明](https://support.google.com/googleplay/android-developer/answer/17033915)）
- ウィジェットに出す絵と言葉は、`widget.ts` と `scene/widgetArt.ts` が決めて端末に置く。端末側（Android は `ShrineWidget.java`、iPhone は `ios/App/ShrineWidget/`）は、時刻に合うものを選んで並べるだけ。絵は、境内か季節か空の設定が変わったときだけ描き直す。来客のいる絵は、これからの6つの時間帯（まる1日と少し）の顔ぶれの分だけ、出す時刻とともに置く。過ぎたら来客のいない絵に戻るので、いない生きものは出ない
- アプリの識別名を変えるときは、`capacitor.config.json` と `android/app/` のほか、iPhone の `PRODUCT_BUNDLE_IDENTIFIER`（アプリとウィジェット）と、共有の置き場所 `group.…`（`WidgetStore.swift` と2つの `.entitlements`）も直す
- 版の番号は、Android は `package.json` から取る。画面の `APP_VERSION` と、iOS の `MARKETING_VERSION`、`CURRENT_PROJECT_VERSION`（アプリとウィジェットの両方）は手で合わせる
- 画面のファイルはアプリの中に入っているので、直したらストアへ出し直す。iPhone 版の出し方は [IOS_RELEASE.md](IOS_RELEASE.md)

## 開発

- 起動 `npm start`、テスト `npm test`、書き出し `npm run build`
- 型の確認だけなら `npx tsc --noEmit -p .`
- テストは、規則、木の来歴とご縁、氏神さま、来客、留守の間、暦、保存、位置の判定、控え、台帳、課金、分身の装い、縁起物、端末とのやりとり（`src/utils/*.test.ts`）と、大きな神社のデータと形（`src/constants/greatShrines.test.ts`）にある
- `main` に入れると Vercel が紹介ページ（`site/`）を配備する。`vercel.json` で、アプリの代わりに `site-dist/` を出す。招かれた島のページ（`/shima/`）は `src/share/` を esbuild でまとめたもので、アプリの立体と同じコードを使う。形を変えたら、古いリンクも開けるか確かめる
- 公開のアドレスは `https://8000000.app`。`www.8000000.app` は本体へ転送する。DNS は Cloudflare にあり、`@` と `www` の CNAME を、Vercel の Settings → Domains に出る値へ向ける。Cloudflare のプロキシは使わない（DNS のみ）。証明書は Vercel が作る
- `https://8000000.vercel.app` は消さない。3.27.0 までのアプリで送った、島へ招くリンクが開けなくなるため
