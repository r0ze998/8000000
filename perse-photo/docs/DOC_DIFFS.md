# ドキュメントと既存コードの食い違い

このリポジトリの既存の文書と、コード、設定、データを突き合わせた結果（2027-01-02、`497c74b` の時点）。
試作はコードの書き方に合わせた。既存の文書とコードは直していない。

## 本体アプリ

| # | 文書の主張 | 実際 | 確度 |
|---|---|---|---|
| 1 | `README.md:43` 通算「7、30、60、100、200、365日」で特別な品 | `src/constants/shrineParts.ts:103-114` は 7、21、30、60、80、100、130、200、280、365日の10回 | 確認済み |
| 2 | `README.md:160`「MIT License」 | LICENSE ファイルも、`package.json` の license 欄も無い | 確認済み |
| 3 | `README.md:105`「Node.js 24以上が要ります」 | `.replit:2` は 20、`netlify.toml:7` は 22、CI は 24。engines の指定は無い | 要判断（スマホアプリの節だけの要件なら一致） |
| 4 | `README.md:119` ブラウザ版は終えた。`docs/ARCHITECTURE.md:77`「利用者には配らない」 | `netlify.toml:2-4` と `.replit:9-12` は、アプリ本体を公開する設定のまま | 確認済み |
| 5 | `README.md:142`「未実装」に「自動の控えの販売」 | 自動で預ける機能は実装済みで無料。`docs/DESIGN.md:467` も「売らない」 | 確認済み |
| 6 | `docs/ARCHITECTURE.md:3`「サーバーを持たない」「静的なファイルとして配備」 | ログインした人の記録は Supabase に預かる。Vercel に出るのは紹介ページだけ | 要判断 |
| 7 | `docs/ARCHITECTURE.md:41`「何も送らない」 | 同じ節の表にある `utils/cloud.ts` などは、ログイン時に控えを送る | 確認済み |
| 8 | `docs/ARCHITECTURE.md:81` 端末の機能を呼ぶのは7ファイル「だけ」 | `src/utils/cloud.ts:3-5` も Capacitor の部品を使う | 確認済み |
| 9 | `docs/ARCHITECTURE.md:92` テストは `src/utils/` と `greatShrines.test.ts` | `src/constants/` に `avatar`、`innerShrines`、`manner` のテストもある | 確認済み（軽微） |
| 10 | `docs/DESIGN.md:253,400`「その日だけの品は配らない」 | `src/constants/charms.ts` の `DAY_CHARMS` に、行事の日だけの縁起物が10種40個ある | 確認済み |
| 11 | `docs/DESIGN.md:225` 留守の間のことは「お知らせも送らない」 | `src/utils/letters.ts:37-47` は「留守の間に、写真が1枚」と送る（選んだ人だけ） | 要判断 |
| 12 | `docs/DESIGN.md:121` 社の中の品は「片付けるのも自由」 | `src/utils/room.ts` の `arrangeRoom` では、壁の品は片付けられない | 確認済み（軽微） |
| 13 | `docs/DESIGN.md:108`「16,803社のうち約4割」がご縁 | いまの一覧は 37,492社で、割合は47% | 要判断（母数が前のまま） |

## zeppan-island

| # | 文書の主張 | 実際 | 確度 |
|---|---|---|---|
| 14 | `docs/GDD.md:137` 転売屋は「相場の2.5〜3倍」 | `src/engine/ai.ts:114` 8日目からは約1.5〜2.0倍 | 確認済み |
| 15 | `docs/GDD.md:63` 札010は島のどの札も得られる | `src/engine/actions.ts:421-424` 競売の台の札と010自身は選べない | 確認済み（軽微） |
| 16 | `docs/GDD.md:41` 残部＝部数−所持−市の在庫 | `src/engine/core.ts:17-23` 競売の台の札も引く | 確認済み（軽微） |
| 17 | `docs/GDD.md:188` 数値は `data.ts` に集約（`ai.ts` は例外） | `core.ts`、`combat.ts`、`actions.ts`、`battle.ts`、`world.ts` にも直書きがある | 確認済み |
| 18 | `docs/GDD.md:193` `art/export.sh 出力フォルダ` | `art/export.sh:2` の引数は入力（描いた PNG の場所）。書き出し先は固定 | 要判断 |

書き方の揺れや省略（`docs/ARCHITECTURE.md` のフォルダ図に `site/`、`store/`、`s3/` が無い、など）は数えていない。
