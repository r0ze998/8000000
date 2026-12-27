# iPhone版をストアに出す

最初の版は、無料、ログインは Google と Apple、課金なし。流れは「準備 → TestFlight → 実物の iPhone で確認 → 審査」。

## 1. Apple の側の準備（はじめの1回だけ）

[developer.apple.com](https://developer.apple.com/account) の Certificates, Identifiers & Profiles で:

1. **Identifiers → ＋ → App Groups**: `group.app.yaoyorozu.shrine`
2. **Identifiers → ＋ → App IDs → App**: `app.yaoyorozu.shrine`（Explicit）。**App Groups**（上のもの）と **Sign In with Apple** に印をつける
3. 同じく `app.yaoyorozu.shrine.widget`。**App Groups** だけに印をつける
4. **Keys → ＋**: Sign in with Apple に印をつけ、Configure で `app.yaoyorozu.shrine` を選ぶ。`.p8` は1度しか落とせない。退会のときに Apple とのつながりを切るのに使う

[App Store Connect](https://appstoreconnect.apple.com) で:

5. **マイApp → ＋ → 新規App**: iOS、日本語、バンドルID `app.yaoyorozu.shrine`。名前は [DESIGN.md](DESIGN.md) の「名前とストアの文」
6. **ユーザとアクセス → 統合 → App Store Connect API → チームキー → ＋**: アクセスは **Admin**。証明書を Apple の側で作るのに要る。4の鍵とは別のもの

## 2. GitHub に置く鍵

リポジトリの Settings → Secrets and variables → Actions。鍵は、チャットにもリポジトリにも書かない。

| 名前 | 中身 |
| --- | --- |
| `APPLE_TEAM_ID` | チームID（10文字）。developer.apple.com の Membership details |
| `ASC_KEY_ID` | 6の鍵のキーID |
| `ASC_ISSUER_ID` | 6の画面の Issuer ID |
| `ASC_PRIVATE_KEY` | 6の `.p8` を文字で開いた全部（`BEGIN` と `END` の行も） |

## 3. Supabase の側

表と Google の設定は [DESIGN.md](DESIGN.md) の「つなぐときの設定」。Apple の分は次のとおり。

1. Authentication → Providers → Apple を有効にし、Client IDs に `app.yaoyorozu.shrine` を入れる。秘密の鍵の欄は空のまま。iPhone の標準の画面だけを使うので、要らない
2. Edge Functions に `revoke-apple` を作り、`supabase/functions/revoke-apple/index.ts` を貼る。JWT の確認（Verify JWT）は切る。だれが呼んだかは、関数の中で確かめている
3. Edge Functions → Secrets に `APPLE_TEAM_ID`、`APPLE_KEY_ID`（1の4の鍵）、`APPLE_PRIVATE_KEY`（その `.p8` の中身）を入れる

## 4. TestFlight に送る

GitHub の Actions → **TestFlight** → Run workflow。`.github/workflows/testflight.yml` が、テスト、組み立て、署名、送信まで行う。審査には出さない。版の番号（`MARKETING_VERSION`）は手で上げ、組み立ての番号には実行の番号が付く。

Mac から送るときは、この枝を最新にしてから次を行い、Xcode（26以上）で Archive → Distribute App → App Store Connect と進む。

```bash
npm ci && npm run build && npx cap sync ios
```

一度送った番号は使えない。送り直すときは、`MARKETING_VERSION` と `CURRENT_PROJECT_VERSION` を、アプリとウィジェットの両方で上げる。

`Info.plist` に `NSLocationAlwaysAndWhenInUseUsageDescription` を置くのは、位置の部品の中に、裏で位置を取る機能が含まれているため。無いと送ったあとに警告（ITMS-90683）が届く（[Capacitor の説明](https://capacitorjs.com/docs/apis/geolocation)）。アプリが求めるのは「使用中のみ」の許可だけで、裏では位置を使わない。`UIBackgroundModes` は足さない。

| 方法 | 見送った理由、選んだ理由 |
| --- | --- |
| [fastlane](https://github.com/fastlane/fastlane) | 広く使われるが、Ruby の部品が増え、証明書をしまう別の置き場所も要る |
| 証明書とプロファイルを Secrets に置く | 毎年作り直す。ウィジェットの分も要る |
| `xcodebuild` と Apple の側での署名（採用） | 証明書を持たずに済む。署名なしで組み立てると使う機能の印が落ちるので、仮の署名で書き入れてから渡す |

## 5. 実物の iPhone で確かめる

- 神社で着いたことを確かめ、参拝を記録する
- お知らせと便りが、決めた時刻に届く
- ウィジェットが境内を映し、来客が出る
- Google と Apple で入る。アプリを消して入れ直し、同じ島に戻る
- Apple で入った人が退会し、iPhone の「Appleでサインイン」の一覧から消える
- 機内モードで祈り、つながったあとに預かる

## 6. App のプライバシーの答え

`ios/App/App/PrivacyInfo.xcprivacy` と同じにする。どれも、本人に結びつき、追跡には使わない。

| 種類 | 目的 | わけ |
| --- | --- | --- |
| メールアドレス | アプリの機能 | ログイン |
| 名前 | アプリの機能 | こちらからは求めないが、Google が知らせてくる |
| ユーザID | アプリの機能 | ログイン |
| ゲームプレイのコンテンツ | アプリの機能、分析 | 預かる境内と、参拝や祈りの記録。分析は、まとめて数えて良くするため |
| おおよその場所 | アプリの機能 | 参拝した神社の名前と日時から、いた場所が分かる。地図を読み込む範囲も、国土地理院に伝わる |

端末の緯度と経度は送らないので、「正確な場所」は選ばない。会社としての最後の判断は、出す前にする。

**年齢制限の質問**: 暴力、性的な表現、賭け事、利用者どうしのやりとりは「なし」。おみくじは無料で、お金や景品とは関係がない。お金を払って引くくじ（ルートボックス）も「なし」。

**カテゴリ**: ライフスタイル、2つ目は旅行。**価格**: 無料。**プライバシーポリシー**: `https://8000000.app/privacy.html`。**サポート**: `https://8000000.app/contact.html`。

## 7. 審査の人への説明

サインインは「不要」にする。ログインしなくても全部を使えるため。

```
8000000 is a small shrine diorama that grows with your daily moment of quiet and your visits to real shrines in Japan.

NO ACCOUNT IS NEEDED. Every feature works without signing in. Signing in (Google or Sign in with Apple) only backs up the diorama so it can be restored on a new device. On the first launch, tap "あとで" (Later) to skip it.

ACCOUNT DELETION: fourth tab (参拝帳) > 設定 (Settings) > 島を預ける > 退会. It deletes the account and all backed-up data immediately, and revokes the Sign in with Apple token.

HOW TO TEST A SHRINE VISIT WITHOUT BEING IN JAPAN:
1. Simulate the location 35.6764, 139.6993 (Meiji Jingu, Tokyo).
2. Open the 参拝 (Visit) tab, search for 明治神宮 and select it.
3. Tap 着きました (I have arrived) > お参りに行く > お参りを終えました.

The app is not a repackaged website. All 3D scenes and the shrine directory are bundled and work offline; only map tiles and the optional backup use the network. It uses location for on-site check-in only while the app is in use (never in the background), local notifications, haptics, the share sheet and a Home Screen widget.

There are no ads, no tracking and no purchases in this version. The free fortune slip (おみくじ) sometimes includes a decorative item; its rates are shown in the app, and it cannot be bought.

The app is unofficial and not affiliated with any shrine, which is stated in the app and in the description.
```
