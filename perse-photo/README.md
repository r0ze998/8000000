# パース・フォト（仮）

**遠くの友達を手のひらに重ねてシャッターを切ると、本当に手のひらサイズになって乗る。**

遠近法トリック写真が現実になる協力ゲームの、核となる体験の試作。ブラウザで動く。1回は3分。お題をこなして点を稼ぎ、最後に「今日の1枚」が残る。**友達と4人まで、離れたまま声をつないで撮り合える。** 1人で友達役と撮り合うこともできる。時間もお題もなしでも遊べる。

## 遊ぶ

```bash
cd perse-photo
npm install
npm run dev      # http://127.0.0.1:4330/
```

GPU のある機械の Chrome か Edge で開く。`?place=whitebox` を付けると、軽い白箱の場所になる。

| 操作 | |
|---|---|
| `W` `A` `S` `D`、`Shift`、`Space`、`C` | 歩く、走る、跳ぶ、しゃがむ |
| 右クリックを押しているあいだ（`F` なら構えたまま） | カメラを構える |
| 左クリック | 構えていれば撮る。手に何か持っていれば投げる |
| `Q` | 手のひら → つまむ → 手なし |
| ホイール | ズーム |
| `E` / `X` / `T` | そっと離す / 写真を破って元に戻す / 友達に撮ってもらう |

### 離れた友達と遊ぶ

1. 1人が「友達と撮り合う」→「部屋を作る」。4文字の番号が出る。
2. ほかの人は同じページを開き、番号を入れて入る。2〜4人。空いた席には友達役が入る。
3. 「声で話す」を選んで入ると、マイクが入る。入り切りは `M`。**小人の声は甲高く、巨人の声は低くなる。**

- ゲームの中身と声は、遊ぶ人どうしが直接やりとりする（WebRTC）。相手を見つける最初の1往復だけ、仲介サーバーを通る。何も指定しなければ PeerJS の公開サーバー（`0.peerjs.com`）を使う。自分で立てるなら `npx peerjs --port 9000` を動かし、`?broker=ws://住所:9000/peerjs` を付ける。
- マイクは、`https` か `localhost` のページでしか使えない。
- 中継サーバー（TURN）を置いていないので、会社や学校の回線ではつながらないことがある。
- 部屋を作った人の機械が世界を動かす。その人が抜けると、部屋は閉じる。
- 通しの確認: `npm run build && npm run preview` のあと、`node scripts/party.mjs 画像の出力先 play`（3人ぶんのブラウザで遊ぶ）、`leave`（途中で抜ける）。Playwright が要る。

### 撮り合いの規則

ふつうの大きさの友達を小人にした数を競う。小人は7秒で元に戻る。小人のままでも撮り返せる。画面のふちが赤くなったら、矢印の向きにいる友達に狙われている。走るか、足もとを物の陰に隠すと外れる。この遊び方では、写真を破って取り消すことはできない。

### 試してほしい撮り方

1. アーチの奥の友達を、手のひらに乗せる。**小さくなる。**
2. アヒルの**すぐそばで**つまみ、空に重ねてもう一度撮る。**大きくなる。** 近くでつまむほど大きい。
3. 遠くの岩をつまむ。**引き寄せる。**
4. `T` で友達に撮ってもらう。自分が小人になる。
5. 小さいまま、友達を手に乗せる。

## 速さを測る

`http://127.0.0.1:4330/?bench&play=tour&w=1920&h=1080` を開くと、決まった道順を走り、fps と VRAM の見積もりを出す。`&quality=high` で影と縁が細かくなる。ブラウザは画面の書き換え回数（ふつう60）より速くは数えない。

## 文書

- [設計書](docs/GDD.md): 規則、方式とエンジンの比較、描画、場所
- [検証の記録](docs/LOOPS.md): 各周で変えたこと、計測値、正直な判定
- [食い違いの一覧](docs/DOC_DIFFS.md): このリポジトリの文書とコードのずれ
- [検証手順](verify.md)

## 素材の出典とライセンス

どれも商用で使える。非商用の素材は含まない。

**背景（CC BY 4.0、切り出しと軽量化の改変あり）**

- Philipp Haslbauer, Kit Yung Lam, Simone Croci, Athanasios Charisoudis, Sarah Halpin, Anderson Augusto Simiscuka, Stefano Beccaletto, Mario Montagud, Vlad Popescu, Erica Rocchi, Marco Carli, Aljosa Smolic, “HEAT Gaussian Splatting Dataset”, Zenodo, doi: [10.5281/zenodo.23235204](https://doi.org/10.5281/zenodo.23235204)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）
- The captures at Mellifont Abbey were done with permission by, in co-operation with, and with assistance from the Office of Public Works, Ireland and the Dept. of Housing Local Government and Heritage, Ireland.

発売するなら、撮影地の管理者（アイルランド公共事業局）に、ゲームで使うことを念のため確かめたい。ライセンスは著作権の許しで、史跡の商用利用の決まりは別にありうる。

**動き、骨組み、動物（MIT）**: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)、Copyright (c) 2020 Microsoft

**小道具（CC0）**: [Poly Haven](https://polyhaven.com/) の namaqualand_boulder_04、rubber_duck_toy、garden_gnome、wine_barrel_01、plastic_monobloc_chair_01、croissant、dirty_football、strawberry_chocolate_cake、concrete_cat_statue、wooden_crate_01、Camera_01

**4体のぬいぐるみと、一人称の手**: この試作のために数式で彫った（`art/plush.py`）。AI の生成物や、だれかの作品は使っていない。骨の名前と動きだけ Rocketbox のもの。

**音と声**: すべてその場で合成。録音素材は使っていない。

**書体**: [M PLUS Rounded 1c](https://github.com/coz-m/MPLUS_FONTS)（SIL OFL 1.1、使う文字だけに絞った。全文は `src/ui/font/OFL.txt`）

**部品**: [three.js](https://github.com/mrdoob/three.js)（MIT）、[Spark](https://github.com/sparkjsdev/spark)（MIT）、[Rapier](https://github.com/dimforge/rapier)（Apache-2.0）

Rocketbox の使用許諾の全文は [public/models/LICENSE-Rocketbox.txt](public/models/LICENSE-Rocketbox.txt)。
