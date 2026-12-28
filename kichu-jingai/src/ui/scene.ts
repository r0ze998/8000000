import type { PersonId, RoomId } from '../engine';
import { L } from './lang';

type UV = [number, number];
/** 屋敷の部屋。at は絵の中の位置（0〜1） */
export interface RoomScene {
  /** 足を踏み入れたときの一行 */
  enter: string;
  /** 声を潰した玄蔵が、最後の夜に残した筆談の紙 */
  note: { place: string; at: UV; text: string };
  /** 寄り道の隠し場所。幕ごとに変わる */
  nooks: [string, UV][];
}

/**
 * 紙の文の約束：どの順で読んでも、七人の誰がAIでも成り立つこと。
 * 「あれ」はAI、「お前」は三人目（プレイヤー）を指す。
 */
export const SCENES: Record<Exclude<RoomId, 'own'>, RoomScene> = {
  study: {
    enter: L('床に、人の形の白い線。ここだけ、線香の匂いがしない。', 'A white outline of a body on the floor. The one room without a trace of incense.'),
    note: { place: L('硯の下', 'Under the inkstone'), at: [0.45, 0.6], text: L('声は要らん。字のほうが、嘘をつきにくい', 'I don’t need a voice. It’s harder to lie in ink.') },
    nooks: [[L('書棚の奥', 'Behind the books'), [0.25, 0.42]], [L('百科事典の箱', 'Encyclopedia case'), [0.7, 0.54]], [L('机の引き出し', 'Desk drawer'), [0.41, 0.7]]],
  },
  butsuma: {
    enter: L('遺影と目が合う。笑っていないのに、笑われた気がする。', 'The portrait meets your eye. It isn’t smiling, yet you feel laughed at.'),
    note: { place: L('遺影の裏', 'Behind the portrait'), at: [0.538, 0.475], text: L('写真は、いちばん嘘をついておる顔を選んだ', 'For the photograph, I chose the face that lies the most.') },
    nooks: [[L('燭台の皿', 'Candle dish'), [0.247, 0.53]], [L('供花の根元', 'Under the flowers'), [0.61, 0.62]], [L('鯨幕の陰', 'Behind the curtain'), [0.3, 0.4]]],
  },
  kitchen: {
    enter: L('鍋が、まだ片づいていない。八人分には、少し多い。', 'The pots have not been put away. A little too much for eight.'),
    note: { place: L('戸棚の中', 'Inside the cupboard'), at: [0.45, 0.64], text: L('煮しめが甘い。お前の母親も、よく間違えた', 'The stew is sweet. Your mother used to make the same mistake.') },
    nooks: [[L('吊り棚の壺', 'Jar on the shelf'), [0.3, 0.36]], [L('重い鍋の底', 'Under the heavy pot'), [0.38, 0.51]], [L('柿の籠', 'Basket of persimmons'), [0.73, 0.54]]],
  },
  kura: {
    enter: L('高い物ほど、奥で埃をかぶっている。', 'The costlier the thing, the deeper it sits in dust.'),
    note: { place: L('棚の桐箱', 'Wooden box on the shelf'), at: [0.31, 0.485], text: L('産着を一枚、買ってあった。渡せなんだ', 'I bought a set of baby clothes once. I never managed to give them.') },
    nooks: [[L('金の皿の裏', 'Behind the gold plate'), [0.69, 0.475]], [L('行灯の下', 'Under the lantern'), [0.395, 0.69]], [L('黒い壺の中', 'Inside the black urn'), [0.72, 0.38]]],
  },
  garden: {
    enter: L('雨。彼岸花だけが、灯りを浴びたように赤い。', 'Rain. Only the spider lilies burn red, as if lit from within.'),
    note: { place: L('灯籠の火袋', 'Inside the stone lantern'), at: [0.492, 0.545], text: L('この花を植えたのは、お前の母親だ。名は、今も呼べる', 'Your mother planted these flowers. I still remember how to say her name.') },
    nooks: [[L('松の根元', 'Foot of the pine'), [0.235, 0.67]], [L('彼岸花の茂み', 'Among the spider lilies'), [0.12, 0.7]], [L('池の縁の石', 'Stone by the pond'), [0.3, 0.755]]],
  },
  hanare: {
    enter: L('文机がひとつ。手習いの跡が、畳にまで染みている。', 'A single writing desk. Ink from someone’s lessons has soaked into the matting.'),
    note: { place: L('硯箱', 'Writing box'), at: [0.57, 0.66], text: L('ここで、あれに字を教えた。わしより、うまくなった', 'I taught it to write here. It got better at it than I am.') },
    nooks: [[L('積んだ古書', 'Stack of old books'), [0.262, 0.65]], [L('白い花瓶', 'White vase'), [0.762, 0.68]], [L('座布団の下', 'Under the cushion'), [0.5, 0.755]]],
  },
  kyakuma: {
    enter: L('杯が三つ。誰も、同じ酒を飲んでいない。', 'Three cups. No two people drank the same sake.'),
    note: { place: L('座卓の裏', 'Under the low table'), at: [0.4, 0.69], text: L('客は来ん。来るのは、金の話だけだ', 'No guests ever come. Only talk of money.') },
    nooks: [[L('行灯の台', 'Lantern stand'), [0.747, 0.68]], [L('座布団の下', 'Under the cushion'), [0.41, 0.755]], [L('盃の下', 'Under the cup'), [0.58, 0.67]]],
  },
  garage: {
    enter: L('赤い車が、こちらを見ている。鍵は、挿したままだ。', 'A red car is staring at you. The key is still in it.'),
    note: { place: L('運転席の足もと', 'Driver’s footwell'), at: [0.5, 0.585], text: L('この車で、産院の前まで行った。……降りられなんだ', 'I drove this car to the front of the maternity ward. ...I couldn’t get out.') },
    nooks: [[L('古タイヤの中', 'Inside an old tyre'), [0.195, 0.62]], [L('工具箱の下段', 'Bottom of the toolbox'), [0.785, 0.65]], [L('床の水たまり', 'Puddle on the floor'), [0.5, 0.755]]],
  },
  bath: {
    enter: L('湯気がない。水の匂いだけが、冷たく溜まっている。', 'No steam. Only the smell of water, pooled and cold.'),
    note: { place: L('鏡の裏', 'Behind the mirror'), at: [0.71, 0.45], text: L('湯が出ん。死ぬ前の晩くらい、熱い湯に入れてくれ', 'No hot water. A man should get a hot bath the night before he dies.') },
    nooks: [[L('行灯の台', 'Lantern stand'), [0.248, 0.67]], [L('湯船の縁', 'Edge of the bathtub'), [0.38, 0.6]], [L('洗面の鉢', 'Washbasin'), [0.722, 0.6]]],
  },
  attic: {
    enter: L('捨てられなかった物が、捨てられたように積んである。', 'Things no one could throw away, piled up as if thrown away.'),
    note: { place: L('散らばった写真', 'Scattered photographs'), at: [0.45, 0.8], text: L('本物は、去年の冬に出ていった。誰も気づかん。わしも、言わなんだ', 'The real one left last winter. No one has noticed. I never told them.') },
    nooks: [[L('白い壺', 'White urn'), [0.608, 0.61]], [L('燭台の足', 'Foot of the candlestick'), [0.536, 0.74]], [L('古い洋灯', 'Old oil lamp'), [0.412, 0.48]]],
  },
  chashitsu: {
    enter: L('釜が、小さく鳴っている。ほかに、音はない。', 'The kettle murmurs. There is no other sound.'),
    note: { place: L('掛け軸の裏', 'Behind the scroll'), at: [0.64, 0.46], text: L('あれが訊いた。悲しいとは、どこが痛むのかと。わしは、答えられなんだ', 'It asked me where it hurts, to be sad. I had no answer.') },
    nooks: [[L('行灯の台', 'Lantern stand'), [0.253, 0.68]], [L('客の座布団', 'Guest’s cushion'), [0.652, 0.755]], [L('花入れ', 'Flower vase'), [0.722, 0.64]]],
  },
  cellar: {
    enter: L('樽の腹に、椿の一字。ひとつだけ、朱で書いてある。', 'Every cask bears the character for “camellia.” One is written in red.'),
    note: { place: L('朱い椿の樽', 'Cask with the red mark'), at: [0.627, 0.635], text: L('一緒に開ける相手が、とうとう来なんだ', 'The one I meant to open it with never came.') },
    nooks: [[L('行灯の台', 'Lantern stand'), [0.15, 0.71]], [L('左の樽の栓', 'Bung of the left cask'), [0.372, 0.68]], [L('低い卓の裏', 'Under the low table'), [0.5, 0.72]]],
  },
};

/** 物証の隠し場所と、灯りを当てて見つける決め手 */
export const ITEMS: Record<string, { place: string; at: UV; mark: string }> = {
  'soichi-ledger': { place: L('積まれた帳簿', 'Pile of ledgers'), at: [0.685, 0.72], mark: L('葉巻の灰', 'Cigar ash') },
  'soichi-forge': { place: L('文机', 'Writing desk'), at: [0.5, 0.655], mark: L('葉巻の灰', 'Cigar ash') },
  'hisako-affair': { place: L('東屋の軒下', 'Under the arbour'), at: [0.72, 0.6], mark: L('白檀の香り', 'Scent of sandalwood') },
  'hisako-insurance': { place: L('古い行李', 'Old wicker trunk'), at: [0.315, 0.68], mark: L('白檀の香り', 'Scent of sandalwood') },
  'renji-debt': { place: L('工具箱', 'Toolbox'), at: [0.785, 0.56], mark: L('競馬場のマッチ', 'Racetrack matches') },
  'renji-calls': { place: L('電話台', 'Telephone stand'), at: [0.3, 0.69], mark: L('三度目の刻', 'The third call') },
  'renji-fake': { place: L('床の間', 'Alcove'), at: [0.335, 0.55], mark: L('競馬場のマッチ', 'Racetrack matches') },
  'chiyo-child': { place: L('仏壇の裏', 'Behind the altar'), at: [0.33, 0.69], mark: L('杖の丸い跡', 'Round cane marks') },
  'chiyo-sake': { place: L('酒棚', 'Bottle rack'), at: [0.5, 0.5], mark: L('杖の丸い跡', 'Round cane marks') },
  'hina-leak': { place: L('重ねた桶', 'Stacked buckets'), at: [0.277, 0.745], mark: L('黒いネイルチップ', 'Black nail tip') },
  'hina-expelled': { place: L('流し台', 'Kitchen sink'), at: [0.655, 0.545], mark: L('黒いネイルチップ', 'Black nail tip') },
  'makabe-license': { place: L('茶釜の炉', 'Tea hearth'), at: [0.5, 0.735], mark: L('青いインク', 'Blue ink') },
  'makabe-double': { place: L('車の座席', 'Car seat'), at: [0.5, 0.485], mark: L('青いインク', 'Blue ink') },
  'haitani-silver': { place: L('樽の陰', 'Behind the cask'), at: [0.245, 0.7], mark: L('白手袋の糸', 'White glove thread') },
  'haitani-name': { place: L('長持', 'Clothes chest'), at: [0.292, 0.65], mark: L('白手袋の糸', 'White glove thread') },
  'empty-butsuma': { place: L('記録用カメラ', 'Fixed camera'), at: [0.655, 0.45], mark: L('無人の座', 'Empty seats') },
  'empty-kitchen': { place: L('光る床', 'Shining floor'), at: [0.5, 0.755], mark: L('足跡のない蝋', 'Wax without a footprint') },
  'empty-kura': { place: L('電子錠', 'Electronic lock'), at: [0.5, 0.52], mark: L('開扉ナシ', '“Not opened”') },
  'empty-garden': { place: L('ぬかるみ', 'Muddy ground'), at: [0.45, 0.755], mark: L('乱れのない泥', 'Undisturbed mud') },
  'empty-hanare': { place: L('渡り廊下', 'Passageway'), at: [0.365, 0.55], mark: L('踏まれていない埃', 'Untrodden dust') },
  'empty-kyakuma': { place: L('襖の閂', 'Bar on the door'), at: [0.545, 0.5], mark: L('掛かった閂', 'Barred shut') },
  'empty-garage': { place: L('鎧戸', 'Shutter'), at: [0.35, 0.42], mark: L('落ちた錠', 'Fallen lock') },
  'empty-bath': { place: L('脱衣場の戸', 'Changing room door'), at: [0.885, 0.52], mark: L('破れていない封', 'Unbroken seal') },
  'empty-attic': { place: L('上がり口', 'Attic hatch'), at: [0.6, 0.755], mark: L('片づけの札', '“Put away” tag') },
  'empty-chashitsu': { place: L('にじり口', 'Low entrance'), at: [0.86, 0.6], mark: L('無傷の巣', 'Unbroken web') },
  'empty-cellar': { place: L('入口の札', 'Sign at the door'), at: [0.82, 0.52], mark: L('封鎖の文字', '“Sealed off”') },
  'slip-taste': { place: L('塩と砂糖の壺', 'Salt and sugar jars'), at: [0.527, 0.525], mark: L('逆さまの蓋', 'Swapped lids') },
  'slip-incense': { place: L('香炉', 'Incense burner'), at: [0.5, 0.66], mark: L('濡れた線香', 'Wet incense') },
  'slip-clock': { place: L('柱時計', 'Wall clock'), at: [0.636, 0.45], mark: L('動かない針', 'Motionless hands') },
  'slip-bath': { place: L('湯沸かし', 'Boiler'), at: [0.6, 0.66], mark: L('氷を指す針', 'Needle at freezing') },
  'slip-cold': { place: L('供花の花瓶', 'Flower vase'), at: [0.425, 0.575], mark: L('張った氷', 'A skin of ice') },
  'slip-voice': { place: L('机の上', 'On the desk'), at: [0.52, 0.585], mark: L('書き損じ', 'Spoiled notes') },
  'slip-koto': { place: L('立てかけた琴', 'Leaning koto'), at: [0.3, 0.52], mark: L('切れた弦', 'Snapped string') },
  'slip-tea': { place: L('茶筒', 'Tea caddy'), at: [0.572, 0.785], mark: L('空の底', 'Bare bottom') },
  'body-seconds': { place: L('止まった振り子', 'Still pendulum'), at: [0.62, 0.36], mark: L('秒針がない', 'No second hand') },
  'body-heat': { place: L('障子の感知器', 'Sensor by the door'), at: [0.5, 0.43], mark: L('冷たい人影', 'One cold figure') },
  'body-tears': { place: L('畳まれた手巾', 'Folded handkerchiefs'), at: [0.5, 0.755], mark: L('乾いた一枚', 'The dry one') },
  'body-fever': { place: L('受付の文箱', 'Reception box'), at: [0.29, 0.755], mark: '18.2' },
};

/** 父のことを訊かれたときの答え。誰がAIでも成り立つこと */
export const ON_FATHER: Record<PersonId, [string, string, string]> = {
  soichi: [
    L('親父に褒められたのは、一度だけだ。嘘がうまい、とな', 'My father praised me only once. He said I was a good liar.'),
    L('継げと言われて三十年だ。まだ、継いでおらんのだよ', 'Thirty years since he told me to take over. I still haven’t, you know.'),
    L('……怒鳴られるうちが華だった。先月から、妙に優しくてな', '...I should have enjoyed the shouting while it lasted. This past month he was oddly kind.'),
  ],
  hisako: [
    L('三人目の妻は気楽ですのよ。どなたも、期待なさいませんもの', 'A third wife has it easy, dear. No one expects anything of her.'),
    L('あの人、寝言で名を呼びますの。わたくしのではない、女の名を', 'He called out a name in his sleep. A woman’s. Not mine.'),
    L('この喪服、あの人が選びましたの。似合うから、ですって。……ひどい人', 'He chose this mourning kimono himself. Because it suits me, he said. ...What a cruel man.'),
  ],
  renji: [
    L('勘当は四回。でもさ、四回とも、迎えに来たのは親父なんだよね', 'Disowned four times. But you know who came to fetch me, all four? Dad.'),
    L('競馬は親父に教わった。勝ち方じゃなくて、負け方のほう', 'Dad taught me the horses. Not how to win. How to lose.'),
    L('最後にくれたのが財布でさ。中身、空。……笑うだろ、普通', 'The last thing he gave me was a wallet. Empty. ...That’s funny, right?'),
  ],
  chiyo: [
    L('兄さんはね、泣くところを人に見せたことがないよ。見られたら、怒るんだ', 'My brother never let a soul see him cry. If you caught him, he got angry.'),
    L('あの人が門の外を見てる日があってね。誰か来るのかいと訊くと、いいや、と言うのさ', 'Some days he’d stand looking out past the gate. “Expecting someone?” I’d ask. “No,” he’d say.'),
    L('家が広いと、人がひとり減っても気づかないものだよ。……怖いねえ', 'In a house this big, one person can go missing and nobody notices. ...Frightening, that.'),
  ],
  hina: [
    L('じいじ？　声でかいし、くさいし、お小遣いは現金手渡し。……好きだったよ', 'Gramps? Loud, smelly, handed out allowance in cash. ...I loved him.'),
    L('スマホの使い方、うちが教えたの。写真フォルダ、玄関しか写ってなかった', 'I taught him to use his phone. His photos were all just the front door.'),
    L('「お前は嘘がへただな」って言われた。あれ、褒めてたのかな', 'He told me, “You’re a terrible liar.” Was that, like, a compliment?'),
  ],
  makabe: [
    L('遺言は十一回、書き直されました。毎回、同じ一行だけが残りました', 'He rewrote the will eleven times. Each time, one line stayed the same.'),
    L('養子縁組の書類に、理由の欄はありません。……訊けば、よかった', 'Adoption papers have no space for a reason. ...I should have asked.'),
    L('先生は、相続人の欄をひとつ、いつも空けておられました', 'In the list of heirs, he always left one line empty.'),
  ],
  haitani: [
    L('旦那様は、毎年おなじ日に花を買われます。どなたの日かは、存じません', 'The master bought flowers on the same day every year. Whose day it was, I never learned.'),
    L('門の灯りは、朝まで消すなと。……四十年、そう言いつかっております', '“Leave the gate light on till morning.” ...Those have been my orders for forty years.'),
    L('お仕えして四十年、一度も「ありがとう」とは。……先週、初めて伺いました', 'In forty years of service, never once a “thank you.” ...Last week, I heard it for the first time.'),
  ],
};
