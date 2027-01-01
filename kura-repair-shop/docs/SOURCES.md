# 素材の出どころと、確かめたこと

## 素材
| 種類 | 出どころ |
|---|---|
| 形・質感・屏風の絵・客の顔・家並 | このリポジトリのコードが実行時に描く。画像や3Dモデルのファイルは無い |
| 音・曲・囃子 | WebAudio の計算。録音素材は無い。硬い物の響きだけ `@audio/synth-modal` を使う |
| 書体 | Shippori Mincho・Zen Kaku Gothic New・Cormorant Garamond（`@fontsource`） |
| 文章・コード | 生成AIで書いた。Steam などで配るときは、その店の規約に沿った申告が要る |

書体と部品の許諾は、配布の前に `node_modules` の各 LICENSE で確かめること。

## 資料で確かめたこと
| 内容 | 資料 |
|---|---|
| 鉾の前懸・胴懸・水引・見送、囃子方が二階に乗ること | https://ja.kyoto.travel/event/major/gion/understand.php |
| 蹲踞の役石（前石・手燭石・湯桶石）の置き方 | https://projects.mcah.columbia.edu/jaanus/record/tsukubai |
| 京町家の坪庭の役割（採光と通風） | https://www.keihan.co.jp/navi/kyoto_tsu/tsu202311.html |
| 吉符入・鉾建て・神輿洗・宵山の日取り | https://ja.kyoto.travel/event/major/gion/understand.php |
| 1964年は、後祭が前祭に合わさる（1966年）より前 | https://serai.jp/tour/8396 |
| 元治元年（1864年）の大火で、山鉾町が焼けたこと | https://serai.jp/tour/1274852 |
| 囃子は鉦・笛・太鼓 | https://ja.kyoto.travel/event/single.php?event_id=12383 |
| 御所人形の白い肌・大きな頭 | https://www.pref.kyoto.jp/senshoku/ningyo.html |
| 御所人形は木彫りに胡粉を塗り重ねて磨く、三頭身の幼児の姿（検索結果の要約で確認） | https://www.kyohaku.go.jp/old/jp/project/upload_images/leafret_hina2018.pdf |
| 半衿・帯揚げ・帯締め・帯留・足袋・草履が着物姿の基本の揃いであること（同上） | https://allabout.co.jp/gm/gl/2062 |
| 呼継ぎの前例 | https://intojapanwaraku.com/craft/80546/ |
| 屏風の下張りに古文書が使われること | https://www.city.hamamatsu.shizuoka.jp/hamahaku/02tenji/syoutenji/shitabarimonnjo.html |
| 夏に建具を替えること | https://serai.jp/kajin/1134661 |
| 京都タワーの開業は1964年12月。七月の町には無い | https://www.city.kyoto.lg.jp/shimogyo/cmsfiles/contents/0000335/335757/Ded1.pdf |
| 円筒形の郵便差出箱の生産が角型へ切り替わるのは1970年。1964年の町は丸ポスト | https://news.allabout.co.jp/articles/o/41229/ |
| 屏風飾りの座敷は表の格子を外して見せ、檜扇を飾る | https://www.city.kyoto.lg.jp/tokei/cmsfiles/contents/0000355/355894/houdou.pdf |
| 夏のしつらえで、葭戸や簾に替えて庭を透かす | https://ja.kyoto.travel/event/single.php?event_id=4437 ／ https://bunshun.jp/articles/-/12525 |
| 屏風祭では表の格子を外して座敷を見せる | https://ja.kyoto.travel/event/major/gion/ |
| 旧家の座敷の公開で、毛氈・緞通・屏風・檜扇を飾った例（論文の抜粋で確かめた。どの家の例かまでは追えていない） | https://ir.library.osaka-u.ac.jp/repo/ouka/all/52839/jjsd33_094.pdf ／ https://ir.library.osaka-u.ac.jp/repo/ouka/all/53282/jjsd34_071.pdf |
| 町家では、通りに面した表の間（店の間・見世）で商いをし、奥へ行くほど内向きになる | https://www.westjr.co.jp/company/info/issue/bsignal/07_vol_111/feature02.html ／ https://www.keihan.co.jp/navi/kyoto_tsu/tsu201201.html |
| 町家には箱階段や坪庭があり、「ばったり床几」は商品の棚や腰掛けに使った | https://www.nippon.com/ja/guide-to-japan/gu900011/ |
| 京都市内の旧家には、布袋や寝牛などの伏見人形が伝わる | https://sitereports.nabunken.go.jp/files/attach/48/48534/129611_1_%E3%83%AA%E3%83%BC%E3%83%95%E3%83%AC%E3%83%83%E3%83%88%E4%BA%AC%E9%83%BD.pdf |
| 帳場格子の実物が江戸東京たてもの園の所蔵にある（近代。京都の品ではない） | https://www.edohakuarchives.jp/detail-324654.html |
| 漆は水が蒸発して乾くのではなく、湿り気の中で成分が変わって固まる。雨の日ほど早い。漆風呂は檜や杉の板で囲った箱 | https://www.pref.kagawa.lg.jp/shitsugei/sitsugei/history/urushi.html |
| 金継ぎは継ぎ目を金などで飾り、傷を「景色」として楽しむ。金の線を川の流れに見立てた例、別の器の破片を合わせる「呼継ぎ」 | https://intojapanwaraku.com/rock/craft-rock/80546/ |
| 弘法市は東寺の境内に骨董・古着・古道具・植木などの露店が並ぶ。雨でも開く | https://ja.kyoto.travel/event/single.php?event_id=9231 ／ https://ja.kyoto.travel/event/single.php?event_id=5128 |
| 天神市は北野天満宮の縁日で、骨董や古道具の露店が並ぶ。撫で牛がある | https://ja.kyoto.travel/event/single.php?event_id=9232 ／ https://kyototravel.info/?p=109310 |
| 寺町通に古書店や骨董屋が集まる | https://co-trip.jp/article/524649 |
| 北野天満宮の6月25日は御誕辰祭で、楼門に直径約5メートルの大茅の輪を掛ける（現在の行事として。1964年の様子は未確認） | https://tabi-mag.jp/kitanotenman-gotanshin/ |
| 寺町通の丸太町から三条の間に、古書店や骨董屋が集まる（現在の様子） | https://co-trip.jp/article/524649 |
| 弘法市は21日、天神市は25日 | https://www.keihan.co.jp/navi/kyoto_tsu/tsu202301.html |
| 粉筒は筒の先を斜めに切って紗を張る。毛棒・爪盤などの蒔絵道具（検索結果の要約で確認） | https://kotobank.jp/word/%E8%92%94%E7%B5%B5-135695 |
| 金継ぎの順。麦漆で付け、錆漆で溝を埋めて研ぎ、漆を引き、乾く前に粉を蒔き、固めて磨く | https://discoverjapan-web.com/article/5440 |
| 割れ口に麦漆を塗ってから組む | https://serai.jp/hobby/356594 |
| 麦漆が固まるまで二、三週間。湿度は60〜80% | https://scienceportal.jst.go.jp/stories/20231115_w01/ |
| 漆が厚いと金が沈み、赤く見える | https://chimahaga.com/ja/blogs/journal/typical-mistakes-of-a-kintsugi-beginner |
| 粉を蒔く漆はごく薄く引く | https://hatoya-f.com/technique/makie-timing01/ |
| 丸粉は磨いて光らせる。仕上がりまで約三か月 | https://kintsugi.shikataurushi.com/service/ |
| 消し粉は磨かない（だから筒の札は丸粉にした） | https://hatoya-f.com/real-kintsugi/how-to-keshifun-makie01/ |
| 早くても三か月 | https://serai.jp/news/33559 |
| 鯛の牙で金の粉を磨く（同上） | https://hatoya-f.com/make-tools-material/make-taiki-stick/ |
| 黒楽の箆削り・茶溜り、艶のある釉と艶のない釉があること、高台の目跡（検索結果の要約で確認） | https://online.bunka.go.jp/heritages/detail/166215 ・ https://online.bunka.go.jp/heritages/detail/245158 |
| 備前の胡麻・緋襷・桟切り（同上） | https://www.okayama-kanko.jp/feature/bizenyaki/2 |
| 鐶付は、鋳型に埋め込んで作る部品であること（同上） | https://www.kansai-u.ac.jp/Museum/naniwa/publication/book13.pdf |
| 膠は水と熱で溶かして使う。湯で緩むことの下敷き（器から外す手順そのものは、資料で確かめられなかった） | https://scienceportal.jst.go.jp/stories/20231115_w01/ |
| 鉄瓶は天然漆を焼き付けて仕上げ、鉄錆と茶の液（おはぐろ）を上に塗る（販売店の説明。検索結果の要約で確認） | https://wowma.jp/item/294636831 |
| 錆漆は漆に二種の土を混ぜたもので、金継ぎの下地に使う（検索結果の要約で確認） | https://en.wikipedia.org/wiki/Kintsugi |
| 銀粉の継ぎは時とともに暗くなり、その色も好まれる（販売元の説明。検索結果の要約で確認） | https://kintsugi-kit.com/products/silver-powder-refill-0-5-g-food-safe |
| 土蔵は木の骨組みを厚さ20〜30cmほどの土壁で覆い、漆喰で仕上げる。内側では骨組みが露れる（検索結果の要約で確認） | https://aisf.or.jp/~jaanus/deta/d/dozou.htm |
| 漆風呂は檜や杉の板を貼った密閉の箱で、塵を防ぎ、温度と湿りを保つ（個人のブログ。検索結果の要約で確認） | https://japanurushi.blogspot.com/2014/11/how-lacquer-to-dry-lacquer-dries-as.html |

### 北野を歩く場面

- 北野線は京都駅から北野天神まで 6.3km、昭和36年（1961）に廃止。店の際を走り、子供が多い所では「前走り」が付いた：[京都市上京区「N電」](https://www.city.kyoto.lg.jp/kamigyo/cmsfiles/contents/0000110/110863/Nden.pdf)
- 市電は発車のとき鐘を二つ鳴らした：[京阪「京都通」](https://www.keihan.co.jp/navi/kyoto_tsu/tsu201802.html)
- 上七軒は天満宮の造営の残り材で建てた七軒の茶屋に始まる。ビアガーデンは昭和30年頃から：[サライ](https://serai.jp/tour/219846)
- 影向松、筋違いの本殿、星欠けの三光門、大黒天の灯籠などの七不思議：[ENJOY KYOTO](https://enjoy-osaka-kyoto-kobe.com/ja/article/a/kitano_tenmangu_seven_wonders/)
- 毎月25日の天神市、6月25日は道真の誕生日：[京都観光Navi](https://ja.kyoto.travel/event/single.php?event_id=9232)
- 辰造・きぬ・ふみ・先代の言葉、店の名、映画の題は創作。道の長さと社殿の間隔は、歩きやすいよう大きく縮めた。

## まだ確かめていないこと（地元の人・職人の監修が要る）
- 台詞の京ことば。年齢・町・商いによる違い。
- 写しや偽物を見分ける跡、共直しと呼継ぎの手順、箔と膠の扱い。遊びのために単純にしてある。
- 見立てで差し込む手の細部。膠やテープ・ペンキ・ニスの外し方、割れ口に薄い漆を吸わせること、入の先を漆で止めること、弾いた音や水の弾きで傷みを読むこと。検索では裏づけが取れず、遊びのために単純にしてある。本物の品には当てはめないこと。
- 漆と糊が一日か二日で乾くこと（実際はもっと長い）、三日で銀が燻むこと。遊びのために縮めた。
- 1964年の品の値段と修理代。
- 1864年の大火の、焼けた町の範囲と日付（下張りの「元治・七月・焼失」）。
- 囃子の打ち方。実在の鉾の曲とは別物だと、作中でも断れるようにしたい。
- 七月十二日の曳初め、宵々山の過ごし方など、当時の細かな日取り。
- 鉾の縄がらみの巻き方、会所から渡す橋の形、水引や房の配置、輻の本数（二十一本）、石持・網隠し・天王座の形。検索では裏づけが取れず、形は簡略にしてある。懸装品の図柄（円花・鶴・燕子花・亀甲）は創作。
- 作業台の道具の細部。工程ごとの刷毛の使い分け（鉄瓶の錆に棕櫚の刷毛を使うことなど）、漆刷毛・撫で刷毛の寸法、砥石や漆桶の札の文字は、作者の見立てで置いた。
- 直す品の細部。黒楽の鋏の跡、志野の梅花皮、青磁の蓮弁、金輪寺の材と木目、根来の断文、鉄瓶の鐶付の鬼面、古銅の饕餮・蕉葉・遊環、掛け軸の一文字・風帯・露・八双・鐶の形と寸法、屏風の飾金具の位置。検索では裏づけが取れず、作者の知識で描いた。特定の作品の写しではない。絵と書、落款の文字は創作。
- 客の身なりの細部。年齢と場に合う伊達衿・帯・履物の格、十徳や袈裟の仕立てと紐の付け方、帯の形、1964年の背広と写真機の形、御所人形の毛描きや目鼻の描き方。検索では裏づけが取れず、作者の見立てで置いた。
- 宵山の座敷の、欄間の図柄（波に千鳥）、緞通の文様、紋縁、香炉、反物の飾り方、葭戸と襖を並べる間取り。どれも創作。
- 金継ぎの始まりの時期。室町とする説明と、安土桃山から江戸初めとする説明があるので、話の中では時代を言わない。「馬蝗絆」の逸話も、真偽に議論があるので使わない。
- 店の間の布袋の数と置き場所（七体を揃える風習は、資料で確かめられなかった）、梁を渡る電線と碍子、盛り塩、帳面掛け、格子の割り、腰屏風の絵。
- 店の間の雛段・看板・帳場の置き方。町家の表の間で商いをしたこと以外は創作。漆風呂の絵は、棚の無い簡単な箱に省いた。
- 市の露店の品ぞろえと「百円」の値札、風車や面、裸電球、幟の文字と色、提灯の列、絵馬掛け、茅の輪の大きさ（門に合わせて縮めた）、寺町の店先・自転車・質屋の広告。
- 蔵の細部。観音扉の段の数、裏白戸と網戸の並び、高窓の金網、棟札の年（文政十年）、棚の作り、共箱と裂の柄、しまい物の取り合わせ。検索では裏づけが取れず、作者の見立てで置いた。
- 漆風呂の細部。湿し布の掛け方、受け皿、桟、上に置いた霧吹き、外付けの湿度計。見て分かるように、正面を開けたままにしてある（本来は閉めて使う）。
- 金継ぎの工程のうち、共直し（元の色に寄せる直し）の細かい手順と、1964年の京都の直し屋の様子。資料で確かめられなかった。粉固め（磨く前に漆で粉を留める）と、塗りと研ぎの繰り返しは省いた。
- 店の間の銭箱。
- 1964年の弘法市・天神市・寺町の様子。露店の天幕や並び、塔・楼門・石灯籠・牛の位置と形は、雰囲気に寄せた創作で、実際の配置ではない。道具屋の主人も架空。
- 1964年の祇園祭を見に来た人の服装。検索では裏づけが取れなかった。浴衣の柄と帯結び、カンカン帽、開襟シャツ、ワンピース、学帽の徽章、法被の柄（祭の字・「月鉾町」・市松の裾）は創作で、実在の町や学校のものではない。
- 坪庭の春日燈籠・建仁寺垣の細部の寸法、1964年の新町あたりの町家に鹿威しや睡蓮鉢があったかどうか。
- 1964年の北野商店街の店並み、廃線から三年後の線路跡の舗装、大きな茅の輪が当時もあったか、三光門の彫りの配置。辰造の制服と把手の形。
- 1964年の新町通の舗装、電柱、店の看板の実際の姿。
- 「弘法さんが晴れなら天神さんは雨」という言い回し。
- 先代の掛けと材料屋の伊勢仙、質入れの率、払いの三つの期日は創作。盆と暮れにまとめて払う掛売りは、江戸期の呉服商の例までしか確かめられず、昭和39年の京都の直し屋と材料屋の間でどうだったかは未確認。
- 先代が手放した黒楽茶碗「宵待」の銘・由来・売値、蔵持が十年前に買い取った話、お代を負けた五話の返り方（豆腐・床下の皿・伊勢仙への口利きなど）は、すべて創作。実在の茶碗や窯元とは関わりがない。
- 店も客も松居家も架空。似た名の家や店とは関わりがない。
