/** 品物・客・値段の一覧。数値の調整はここで行う */
import type { ClientId, FinishId, FormId, Frail, Grade, Kind, L, StepId, Tier, UpgradeId, Vow } from './types';

const l = (ja: string, en: string): L => ({ ja, en });

/** 昭和三十九年の値で書く。千円は、いまの一万円ほどの重み */
export const START_YEN = 6000;
export const RENT = 1100;
export const SHELF_BASE = 3;
export const SHELF_MORE = 6;
/** 漆風呂に一度に入る数 */
export const FURO_BASE = 3;
export const FURO_MORE = 6;

export const KIND_NAME: Record<Kind, L> = {
  ceramic: l('茶碗・陶器', 'Ceramics'), scroll: l('掛け軸・古文書', 'Scrolls'), lacquer: l('漆器・茶入', 'Lacquerware'), metal: l('鉄瓶・古銅', 'Iron & Bronze'), screen: l('屏風', 'Folding Screens'),
};
export const STEPS: Record<Kind, readonly StepId[]> = {
  ceramic: ['dust', 'fit', 'sabi', 'togi', 'urushi', 'maki', 'migaki'],
  scroll: ['stain', 'lining', 'press', 'jiku'],
  lacquer: ['polish', 'coat', 'makie'],
  metal: ['rust', 'tea'],
  screen: ['stain', 'lining', 'press', 'haku'],
};
export const STEP_NAME: Record<StepId, L> = {
  dust: l('埃払い・洗浄', 'Dust & Wash'), fit: l('麦漆で組む', 'Join with Mugi-urushi'), sabi: l('錆漆で埋める', 'Fill with Sabi-urushi'), togi: l('研ぎ', 'Smooth the Seam'), urushi: l('漆の線を引く', 'Draw the Urushi Line'), maki: l('粉蒔き', 'Dust the Powder'), migaki: l('磨き', 'Burnish'),
  stain: l('染み・黴落とし', 'Lift Stains'), lining: l('裏打ち', 'Back the Tears'), press: l('皺伸ばし', 'Smooth Creases'), jiku: l('軸先の取り付け', 'Fit Roller Knobs'),
  polish: l('傷の研磨', 'Polish Scratches'), coat: l('艶出し漆', 'Gloss Coat'), makie: l('蒔絵', 'Maki-e'),
  rust: l('赤錆落とし', 'Lift Red Rust'), tea: l('仕上げの拭き', 'Final Rub'), haku: l('焦げの手当て', 'Tend the Scorches'),
  toku: l('前の手を解く', 'Undo the Last Repair'), hagi: l('古い漆を外す', 'Take Off the Old Urushi'), katame: l('脆い所を固める', 'Firm the Weak Part'), tome: l('入を止める', 'Stop the Hairline'), koku: l('欠けを埋める', 'Fill the Chip'), care: l('手入れ', 'Tend It'),
};
/** 仕上げを選ぶ工程と、その選択肢 */
export const FINISHES: Record<Kind, readonly FinishId[]> = {
  ceramic: ['gold', 'silver', 'red', 'tomo', 'yobi'], lacquer: ['gold', 'silver', 'red'], scroll: ['bone', 'ebony', 'vermilion'], metal: ['tannin', 'oil'], screen: ['leaf', 'toned', 'scar'],
};
export const FINISH_STEP: Record<Kind, StepId> = { ceramic: 'urushi', lacquer: 'makie', scroll: 'jiku', metal: 'tea', screen: 'haku' };
export const FINISH_NAME: Record<FinishId, L> = {
  gold: l('本金', 'Gold'), silver: l('銀', 'Silver'), red: l('朱漆', 'Vermilion Urushi'),
  bone: l('牙白', 'Ivory White'), ebony: l('黒檀', 'Ebony'), vermilion: l('朱塗', 'Red Lacquer'),
  tannin: l('茶汁', 'Tea Tannin'), oil: l('椿油', 'Camellia Oil'),
  tomo: l('共直し', 'Tomo-naoshi'), yobi: l('呼継ぎ', 'Yobitsugi'),
  leaf: l('金箔で覆う', 'Cover with Gold Leaf'), toned: l('古色の箔を置く', 'Toned Leaf'), scar: l('焦げを留める', 'Keep the Scorches'),
};
/** 粉を蒔かない仕上げ。漆の線を引いたら、そのまま乾かして磨く */
export const bareLine = (f: FinishId | null | undefined) => f === 'red';
/** 仕上げの材料代。払うのは、置いたその時 */
export const FINISH_COST: Record<FinishId, number> = { gold: 700, silver: 250, red: 0, tomo: 0, yobi: 350, bone: 200, ebony: 250, vermilion: 0, tannin: 0, oil: 0, leaf: 900, toned: 500, scar: 0 };
/** 売るときの値打ち。金は上がり、跡を隠した品は打ち明けて売るぶん下がる */
export const FINISH_VALUE: Record<FinishId, number> = { gold: 1.05, silver: 1, red: 0.94, tomo: 0.88, yobi: 0.85, bone: 1, ebony: 1, vermilion: 1, tannin: 1, oil: 1, leaf: 1, toned: 1, scar: 1 };
/** 仕上げは賭け金でもある。金は良い継ぎも悪い継ぎも目立たせ、朱や共直しは、しくじりを静かに収める */
const SWING: Partial<Record<FinishId, Record<Grade, number>>> = { gold: { S: 1.24, A: 0.98, B: 0.7, C: 0.5 }, red: { S: 0.96, A: 1.02, B: 1.2, C: 1.4 }, tomo: { S: 0.96, A: 1.08, B: 1.24, C: 1.4 } };
export const finishValue = (f: FinishId, g: Grade) => FINISH_VALUE[f] * (SWING[f]?.[g] ?? 1);
/** その直し方が手放すもの。選ぶ前に見せる */
export const FINISH_GIVES: Record<FinishId, L> = {
  gold: l('ええ継ぎも、あかん継ぎも、よう見せる', 'Shows off a fine seam, and a poor one just as plainly'), silver: l('いずれ燻む。磨くか、そのままかを問われる', 'It will tarnish. Someone must choose whether to polish it'), red: l('大きくは化けない。しくじっても、値が落ちにくい', 'Never dazzles. But a flawed seam costs you less'),
  tomo: l('誰にでも勧めやすく、しくじりも隠れる。話は残らない', 'Easy to sell, and it hides a slip. The story is lost'), yobi: l('元の姿には戻らない。写しや偽物も、別の器になる', 'Never the same again. Even a copy becomes its own vessel'),
  bone: l('軽く見える。汚れは目に付く', 'Looks light. Shows the dirt'), ebony: l('静かになる。祭の華やぎは出ない', 'Quiet. No festival cheer'), vermilion: l('華やぐ。絵より先に、目に入る', 'Festive. Catches the eye before the picture'),
  tannin: l('古びて見える。若さは消える', 'Looks older. Its youth is gone'), oil: l('若く見える。沈んだ色は出ない', 'Looks younger. No depth of age'),
  leaf: l('華やかになる。焦げの話は、下に隠れる', 'Splendid. The story of the burns goes under'), toned: l('両方を立てる。どちらも、半分ずつ', 'Serves both sides, each by half'), scar: l('そのまま伝わる。見栄えは、しない', 'Tells everything. Not much to look at'),
};
export const FINISH_NOTE: Record<FinishId, L> = {
  gold: l('金の丸粉。磨いて光らせる。海外の客に強い', 'Gold powder, burnished until it shines. Loved abroad'),
  silver: l('時とともに燻む銀。侘びた品に合う', 'Mellows with age. Suits quiet pieces'),
  red: l('粉を蒔かず、朱の漆で留める', 'No metal, only red lacquer'),
  bone: l('柔らかな白。書に合う', 'Soft white. Suits calligraphy'), ebony: l('引き締まる黒。山水に合う', 'Deep black. Suits landscapes'), vermilion: l('座敷が明るくなる朱', 'Red that brightens a room'),
  tomo: l('釉の色に合わせて、直した跡を消す', 'Match the glaze, and the mend disappears'), yobi: l('よその器の欠片を迎え、金で継ぐ', 'Welcome a shard from another vessel, joined with gold'),
  leaf: l('新しい金箔を置き、焦げを隠す', 'New gold leaf. The burns vanish'), toned: l('沈めた金。離れれば消え、寄れば分かる', 'Subdued gold. Gone from afar, there up close'), scar: l('膠で剥落だけを止め、焦げは残す', 'Stop the flaking with hide glue. The burns stay'),
  tannin: l('鉄と結んで深い黒に沈む', 'Binds with iron into deep black'), oil: l('濡れたような艶が出る', 'Leaves a moist sheen'),
};

export interface FormDef { kind: Kind; label: L; value: number; suits: FinishId; note: L; mark: L; names: readonly L[] }
export const FORMS: Record<FormId, FormDef> = {
  raku: { kind: 'ceramic', label: l('黒楽茶碗', 'Black Raku Tea Bowl'), value: 9200, suits: 'gold', note: l('聚楽の土を手でひねり、黒釉をかけた、京の茶碗。', 'Kyoto clay, pinched by hand, under a glaze like cooled lava.'), mark: l('高台脇に「楽」の印', 'A "Raku" seal beside the foot'), names: [l('宵闇', 'Yoiyami, Early Dark'), l('埋火', 'Uzumibi, Banked Embers'), l('夜半の雨', 'Yowa no Ame, Midnight Rain')] },
  shino: { kind: 'ceramic', label: l('志野茶碗', 'Shino Tea Bowl'), value: 10400, suits: 'red', note: l('雪のような長石釉に、火色がにじむ。', 'Snowy feldspar glaze with fire-blush beneath.'), mark: l('高台内に窯印「大」', 'A kiln mark "Dai" inside the foot'), names: [l('初雪', 'Hatsuyuki, First Snow'), l('山路', 'Yamaji, Mountain Path'), l('薄氷', 'Usurai, Thin Ice')] },
  seiji: { kind: 'ceramic', label: l('青磁徳利', 'Celadon Sake Flask'), value: 7800, suits: 'silver', note: l('雨上がりの空の色。貫入が静かに走る。', 'The colour of sky after rain, crossed by quiet crackle.'), mark: l('底に「大明」の刻', 'An incised reign mark on the base'), names: [l('雨過', 'Uka, After Rain'), l('水鏡', 'Mizukagami, Water Mirror')] },
  imari: { kind: 'ceramic', label: l('伊万里染付皿', 'Imari Blue-and-White Dish'), value: 6600, suits: 'gold', note: l('呉須の藍で描いた、波と千鳥。', 'Waves and plovers in cobalt blue.'), mark: l('裏に渦福の銘', 'A spiral "fuku" mark on the back'), names: [l('波千鳥', 'Nami Chidori, Waves and Plovers'), l('青海', 'Seigai, Blue Sea')] },
  bizen: { kind: 'ceramic', label: l('備前花入', 'Bizen Flower Vase'), value: 5800, suits: 'silver', note: l('釉をかけず、炎と灰だけで焼き締めた肌。', 'Unglazed. Only flame and ash marked its skin.'), mark: l('肩に窯印「○」', 'A circular kiln mark on the shoulder'), names: [l('土の息', 'Tsuchi no Iki, Breath of Earth'), l('古里', 'Furusato, Home Village')] },
  sansui: { kind: 'scroll', label: l('水墨山水図', 'Ink Landscape Scroll'), value: 11800, suits: 'ebony', note: l('霧の向こうに、もう一つ山がある。', 'Beyond the mist, one more mountain.'), mark: l('岩陰に隠し落款', 'A hidden signature under the rocks'), names: [l('煙雨', 'En-u, Misty Rain'), l('遠帆', 'Enpan, Distant Sails')] },
  sho: { kind: 'scroll', label: l('一行書「日日是好日」', 'Calligraphy: "Every Day Is a Good Day"'), value: 8400, suits: 'bone', note: l('筆の勢いが、紙の皺に負けていない。', 'The brush still outruns the creases.'), mark: l('紙端に花押', 'A cipher at the paper edge'), names: [l('好日', 'Kojitsu, Good Day')] },
  natsume: { kind: 'lacquer', label: l('黒漆棗', 'Black Natsume Tea Caddy'), value: 8800, suits: 'gold', note: l('闇を映すほど磨かれた、抹茶の器。', 'A matcha caddy meant to mirror the dark.'), mark: l('蓋裏に針書きの銘', 'A needle-scratched name'), names: [l('月代', 'Tsukishiro, Moonrise'), l('烏羽', 'Karasuba, Raven Wing')] },
  kinrinji: { kind: 'lacquer', label: l('金輪寺茶入', 'Kinrinji Tea Container'), value: 12600, suits: 'silver', note: l('木地に漆をかけた、古い形の茶入。', 'An old form: lacquer over turned wood.'), mark: l('底に朱書きの花押', 'A red cipher on the base'), names: [l('蔦の細道', 'Tsuta no Hosomichi, Ivy Lane')] },
  wan: { kind: 'lacquer', label: l('根来朱椀', 'Negoro Red Bowl'), value: 6400, suits: 'gold', note: l('朱の下から、黒が静かに覗く。', 'Black shows quietly through the red.'), mark: l('高台裏に寺の焼印', 'A temple brand under the foot'), names: [l('茜', 'Akane, Madder Sky'), l('残照', 'Zansho, Afterglow')] },
  tetsubin: { kind: 'metal', label: l('霰文鉄瓶', 'Hailstone Iron Kettle'), value: 9600, suits: 'tannin', note: l('釜座の鋳物師が、霰を一粒ずつ打った鉄。', 'Iron from the casters of Kamanza, each hailstone struck by hand.'), mark: l('底際に釜師の鋳銘', "The kettle-maker's cast name"), names: [l('松風', 'Matsukaze, Wind in the Pines'), l('時雨', 'Shigure, Passing Shower')] },
  kodo: { kind: 'metal', label: l('古銅花入', 'Old Bronze Vase'), value: 11000, suits: 'oil', note: l('緑青は汚れではない。二百年の景色だ。', 'The verdigris is not dirt. It is two hundred years of scenery.'), mark: l('底に鋳造家の角印', "The founder's square seal"), names: [l('苔清水', 'Kokeshimizu, Mossy Spring'), l('深山', 'Miyama, Deep Mountains')] },
  ninsei: { kind: 'ceramic', label: l('色絵藤文茶碗', 'Tea Bowl with Wisteria in Enamels'), value: 14800, suits: 'silver', note: l('白い肌に、藤の房。御室の窯に始まる、京の色絵。', 'Wisteria over a pale body. Kyoto enamels, as first fired at Omuro.'), mark: l('底に「仁清」の小印', 'A small "Ninsei" seal on the base'), names: [l('藤波', 'Fujinami, Waves of Wisteria'), l('春の名残', 'Haru no Nagori, What Spring Left')] },
  kenzan: { kind: 'ceramic', label: l('銹絵梅文皿', 'Dish with Plum in Iron Brown'), value: 9800, suits: 'tomo', note: l('白化粧に、鉄の一筆で梅を描いた京焼。', 'Kyoto ware: one plum branch in iron on white slip.'), mark: l('裏に「乾山」の銘', 'A "Kenzan" signature on the back'), names: [l('一枝', 'Isshi, One Branch'), l('夜の梅', 'Yoru no Ume, Plum by Night')] },
  byobu: { kind: 'screen', label: l('祇園祭礼図屏風', 'Screen of the Gion Festival'), value: 82000, suits: 'toned', note: l('金雲の切れ間を、山鉾が行く。六曲一隻。', 'Floats pass between golden clouds. A single six-panel screen.'), mark: l('左下に絵師の壺印', "The painter's jar-shaped seal, lower left"), names: [l('松居家伝来', 'Handed down in the Matsui house')] },
};
export const FORM_IDS = Object.keys(FORMS) as FormId[];
/** 市に出る品。屏風は、預かりものだけ */
export const GOODS = FORM_IDS.filter((f) => f !== 'byobu');
export const kindOf = (f: FormId): Kind => FORMS[f].kind;
export const MARK_BONUS = 1.55;

export interface ClientDef { name: L; role: L; likes: Kind[]; want: FinishId; weigh: 'clean' | 'precise' | 'patina'; from: number; /** 種類ごとの頼み方。望みは、そのままは言わない */ ask: Partial<Record<Kind, L>>; thanks: L; meh: L; buy: L; pass: L; purse: number }
export const CLIENTS: Record<ClientId, ClientDef> = {
  osumi: {
    name: l('お澄さん', 'Osumi'), role: l('隣の豆腐屋の娘', 'From the tofu shop next door'), likes: ['ceramic', 'lacquer'], want: 'silver', weigh: 'precise', from: 1, purse: 0.8,
    ask: { ceramic: l('お店のお客さんから預かってきました。目立たんでええけど、直したことは忘れたない、て。', 'A customer of ours asked me to bring this. It need not stand out, they said, but they do not want to forget it was mended.'), lacquer: l('お正月にしか出さへんお椀です。月明かりみたいに、静かなんがええな。', 'We only bring this out at New Year. Something quiet, like moonlight.') },
    thanks: l('わあ、触るのがもったいないくらい。', 'Oh, I hardly dare to touch it.'), meh: l('……うん。でも、また使えますね。', '...Well. At least I can use it again.'), buy: l('これ、うちの子にしてもええですか。', 'May I take this one home?'), pass: l('お給金が出たら、また見に来ます。', 'I will come back when I am paid.'),
  },
  soan: {
    name: l('宗庵', 'Soan'), role: l('茶人', 'Tea master'), likes: ['ceramic', 'metal', 'lacquer'], want: 'silver', weigh: 'patina', from: 1, purse: 1.1,
    ask: { ceramic: l('賑やかな茶会は、もう若い方にお任せしましてな。日が経って、だんだん無口になる直しがよろしい。', 'I leave lively gatherings to the young now. A mend that grows quieter with the years would suit me.'), metal: l('この鉄は、汗をかきすぎました。夏の座敷に、涼しい顔で座らせてやってください。', 'This metal has sweated too much. Let it sit in a summer room with a cool face.'), lacquer: l('夜の茶事に使います。灯りより先に光るものは、困りますな。', 'It is for a night gathering. Nothing that shines before the lamp does.') },
    thanks: l('結構。釜の湯が沸く音まで、変わって聞こえる。', 'Splendid. Even the kettle will sound different beside it.'), meh: l('少々、手が饒舌ですな。', 'Your hand talks a little too much.'), buy: l('この静けさを、いただいて帰りましょう。', 'I shall take this quiet home with me.'), pass: l('眺めて、満足いたしました。', 'I have looked, and that is enough.'),
  },
  okami: {
    name: l('千鶴', 'Chizuru'), role: l('祇園の旅館の女将', 'Keeper of an inn in Gion'), likes: ['ceramic', 'scroll', 'lacquer'], want: 'tomo', weigh: 'clean', from: 2, purse: 1.15,
    ask: { ceramic: l('お客様は、お料理を見に来はりますさかい。お皿は、おとなしゅうしててくれたら。', 'Our guests come to look at the food. The dish need only behave itself.'), scroll: l('お軸は、お花の引き立て役どすさかい。縁の下の力持ちで、よろしおす。', 'The scroll is there to set off the flowers. Let it do its work unseen.'), lacquer: l('お座敷の灯りは、暗うしてますねん。暗いとこで、ぽっと華が咲いたら嬉しおすなあ。', 'We keep our rooms dim. How nice if something bloomed there in the dark.') },
    thanks: l('まあ、座敷がぱっと明るうなりますわ。', 'My, the whole room will brighten.'), meh: l('……よう頑張ってくれはって。', '...You have tried so hard.'), buy: l('これ、お客様のお部屋に合いますわ。包んどくれやす。', 'This will suit a guest room. Do wrap it for me.'), pass: l('ええもん、見せてもらいました。', 'Thank you for letting me see something so nice.'),
  },
  whitlock: {
    name: l('ウィットロック', 'Whitlock'), role: l('海外の蒐集家', 'Overseas collector'), likes: ['ceramic', 'lacquer', 'metal'], want: 'gold', weigh: 'precise', from: 2, purse: 1.4,
    ask: { ceramic: l('本国の友人は、日本では傷を太陽の色で飾ると言って、信じてくれない。証拠を持ち帰りたい。', 'My friends at home will not believe that in Japan you dress a wound in the colour of the sun. I want to bring them proof.'), lacquer: l('暗い箱の中で、一番光るものを見せたい。友人たちを黙らせてください。', 'I want to show them the brightest thing in a dark box. Leave my friends speechless.'), metal: l('博物館の鉄は、どれも乾いて見える。これは、生きているように見せたい。', 'Iron in museums always looks dry. I want this to look alive.') },
    thanks: l('ブラボー。この線だけで、旅の価値があった。', 'Bravo. That line alone was worth the voyage.'), meh: l('悪くない。だが、線が少し迷っている。', 'Not bad. But the line hesitates.'), buy: l('船便で送れますか。いや、膝に載せて帰ります。', 'Can you ship it? No, I will carry it home on my lap.'), pass: l('明日も、開いていますか。', 'Are you open tomorrow?'),
  },
  jakuen: {
    name: l('寂円', 'Jakuen'), role: l('鷹峯の寺の住職', 'Priest of a temple in Takagamine'), likes: ['scroll', 'metal'], want: 'bone', weigh: 'patina', from: 2, purse: 0.95,
    ask: { scroll: l('先々代の軸が裂けましてな。白木の棺で送った人やさかい、白いもんが似合う。', 'A scroll of my predecessor has torn. We sent him off in plain white wood, so something white would suit him.'), metal: l('本堂の花入です。磨いたら罰が当たる、と檀家に言われましてな。乾いた肌だけ、潤してやってくだされ。', 'A vase from our main hall. The parish says polishing it would bring bad luck. Only moisten its dry skin.') },
    thanks: l('ほう、紙がまた息をしておる。', 'Ah. It is breathing again.'), meh: l('まあ、これも縁でしょう。', 'Well. This, too, is fate.'), buy: l('仏さんの前に置いたら、喜ばはるわ。', 'The Buddha will be glad of this.'), pass: l('持たぬのも、修行ですわ。', 'Not owning is also practice.'),
  },
  kuramochi: {
    name: l('蔵持', 'Kuramochi'), role: l('寺町の古道具屋', 'Dealer from Teramachi'), likes: ['metal', 'lacquer', 'scroll'], want: 'tannin', weigh: 'patina', from: 2, purse: 1.2,
    ask: { metal: l('赤錆だけ落としてくれ。ぴかぴかにしたら、ただの鉄や。黒う、沈めてな。', 'Take the red rust only. Make it shine and it is just iron. Sink it dark.'), lacquer: l('大店の旦那が買うんや。床の間で、よう目立つようにな。', 'A big merchant is buying it. Make sure it shows from the alcove.'), scroll: l('山水や。軸先が明るいと、霧が晴れてしまうやろ。', 'A landscape. If the knobs are bright, the mist clears, doesn\'t it.') },
    thanks: l('分かってるな。落とした所より、残した所がええ。', 'You understand. What you left is better than what you took.'), meh: l('……削ったな。値が、少し飛んだぞ。', '...You scraped it. Some of the price went with it.'), buy: l('くやしいけど、うちより目が利いとる。', 'I hate to say it, but your eye is better than mine.'), pass: l('わしが売るんやったら、もっと安う付けるな。', 'If I were selling it, I would ask less.'),
  },
  mio: {
    name: l('澪', 'Mio'), role: l('美大で陶芸を学ぶ学生', 'Ceramics student'), likes: ['ceramic', 'lacquer'], want: 'red', weigh: 'precise', from: 2, purse: 0.6,
    ask: { ceramic: l('友達のんなんです。金とか銀とか、お金持ちみたいで照れる、て。でも、隠すんは負けた気がするって。', "It is a friend's. Gold and silver feel too rich, they say. But hiding it would feel like losing."), lacquer: l('蚤の市で買うたんです。光らせるんやなくて、体温がある感じにできませんか。', 'I got it at a flea market. Not shiny. Could it look as if it had body heat?') },
    thanks: l('うわ、ずっと見てられます。', 'Wow. I could stare at this forever.'), meh: l('うーん、想像とちょっと違うかも。', 'Hmm, not quite what I pictured.'), buy: l('仕送り、使い切りました！　後悔してへん！', 'There goes my allowance! No regrets!'), pass: l('写生だけ、さしてもろていいですか。', 'May I just make a sketch?'),
  },
  laurent: {
    name: l('ローラン', 'Laurent'), role: l('パリの画廊主', 'Paris gallerist'), likes: ['scroll', 'metal', 'ceramic'], want: 'ebony', weigh: 'clean', from: 4, purse: 1.45,
    ask: { scroll: l('白い壁に掛ける。輪郭を、夜の色で閉じてほしい。', 'It will hang on a white wall. Close its outline with the colour of night.'), metal: l('照明は強くする。雨上がりの石畳のように、濡れて見えるといい。', 'I will light it strongly. Let it look wet, like cobbles after rain.'), ceramic: l('傷を探す客が来る。見つからなければ、もっと長く見るだろう。', 'My visitors will look for the wound. If they cannot find it, they will look longer.') },
    thanks: l('完璧だ。沈黙が、きれいに聞こえる。', 'Perfect. The silence rings clear.'), meh: l('余白に、まだ声が残っているね。', 'The emptiness still murmurs.'), buy: l('これは、壁のほうを塗り替えよう。', 'For this, I shall repaint the wall.'), pass: l('一晩、夢に見てから決める。', 'Let me dream of it first.'),
  },
  matsui: { name: l('松居家', 'The Matsui House'), role: l('新町の白生地問屋', 'White-silk merchants of Shinmachi'), likes: ['screen'], want: 'toned', weigh: 'patina', from: 99, purse: 1, ask: {}, thanks: l('お世話さまでした。', 'Thank you for your work.'), meh: l('……そうですか。', '...I see.'), buy: l('いただきます。', 'We will take it.'), pass: l('また、寄せてもらいます。', 'We will come again.') },
};
export const CLIENT_IDS = Object.keys(CLIENTS) as ClientId[];
/** 客がその種類の品に望む仕上げ。普段の好みが使えない種類では、品に合うものを望む */
export const wantOf = (c: ClientId, f: FormId): FinishId => WISH[c]?.[kindOf(f)] ?? (FINISHES[kindOf(f)].includes(CLIENTS[c].want) ? CLIENTS[c].want : FORMS[f].suits);
/** 種類によって変わる望み。頼み方の言葉と揃えておく */
const WISH: Partial<Record<ClientId, Partial<Record<Kind, FinishId>>>> = {
  soan: { metal: 'tannin' }, okami: { scroll: 'ebony', lacquer: 'gold' }, whitlock: { metal: 'oil' }, jakuen: { metal: 'oil' }, kuramochi: { lacquer: 'gold', scroll: 'ebony' }, laurent: { metal: 'oil', ceramic: 'tomo' },
};

export const TIERS: Record<Tier, { label: L; rate: number; draw: number; note: L }> = {
  fair: { label: l('適正', 'Fair'), rate: 1, draw: 0.78, note: l('相場どおり', 'Market price') },
  bold: { label: l('強気', 'Bold'), rate: 1.35, draw: 0.45, note: l('腕と評判があれば通る', 'Needs skill and reputation') },
  collector: { label: l('コレクター', 'Collector'), rate: 1.95, draw: 0.13, note: l('銘のある品を、最上に仕上げたときだけ', 'Only for signed work, superbly finished') },
};
export const GRADE_AT: readonly [Grade, number][] = [['S', 90], ['A', 77], ['B', 60], ['C', 0]];
export const GRADE_VALUE: Record<Grade, number> = { S: 1.15, A: 0.92, B: 0.66, C: 0.36 };
/** 修理代に掛ける率 */
export const GRADE_FEE: Record<Grade, number> = { S: 1.1, A: 1, B: 0.72, C: 0.4 };
export const GRADE_REP: Record<Grade, number> = { S: 6, A: 4, B: 1, C: -5 };
/** 見積もりの言い方。請け合うほど、最上の出来に大きく払われ、届かなければ失う */
export const VOWS: Record<Vow, { label: L; note: L; fee: Record<Grade, number>; rep: Record<Grade, number> }> = {
  safe: { label: l('堅く見積もる', 'Promise little'), note: l('出来に左右されにくい。大きくは貰えない', 'The fee barely moves with the work. It never grows large'), fee: { S: 0.95, A: 0.95, B: 0.95, C: 0.75 }, rep: { S: 4, A: 3, B: 2, C: -1 } },
  usual: { label: l('いつもどおり', 'The usual terms'), note: l('出来に応じて貰う', 'Paid according to the work'), fee: GRADE_FEE, rep: GRADE_REP },
  neat: { label: l('きれいに直すと請け合う', 'Promise clean work'), note: l('A なら多めに貰う。届かなければ半分で、評判も落ちる', 'An A pays well. Anything less pays half, and your name suffers'), fee: { S: 1.25, A: 1.25, B: 0.5, C: 0.2 }, rep: { S: 6, A: 5, B: -3, C: -6 } },
  vow: { label: l('最上に直すと請け合う', 'Swear to your finest'), note: l('S なら大きく貰う。届かなければ半分以下で、評判も落ちる', 'An S pays handsomely. Anything less pays half at most, and your name suffers'), fee: { S: 1.75, A: 0.5, B: 0.4, C: 0 }, rep: { S: 9, A: -4, B: -6, C: -8 } },
};
/** 客に言える三つ */
export const SAYS: readonly Vow[] = ['safe', 'neat', 'vow'];
/** 品の丈夫さ。しくじりの響き方と、修理代 */
export const FRAIL: Record<Frail, { bite: number; fee: number; label: L; note: L }> = {
  stout: { bite: 0.6, fee: 0.9, label: l('丈夫な品', 'Sturdy'), note: l('少々のしくじりは、響きにくい', 'Small slips hardly show') },
  plain: { bite: 1, fee: 1, label: l('並の品', 'Ordinary'), note: l('手の出来が、そのまま出る', 'It shows exactly what your hand does') },
  frail: { bite: 1.55, fee: 1.25, label: l('脆い品', 'Fragile'), note: l('わずかなしくじりも、大きく響く', 'Even a small slip shows badly') },
};
/** 急ぎで引き受けるときの上乗せ */
export const RUSH_RATE = 1.2;
/** S の中でも、上へ行くほど値が付く。一点ごとの伸び */
export const FINE = 0.022;

export const UPGRADES: Record<UpgradeId, { name: L; note: L; price: number }> = {
  fude: { name: l('極細の面相筆', 'Hairline Menso Brush'), note: l('線が細く、割れ目に吸い付く', 'Finer lines that cling to the crack'), price: 2600 },
  brush: { name: l('上毛の馬毛刷毛', 'Fine Horsehair Brush'), note: l('ひと掃きで落ちる幅が広がる', 'Each stroke clears a wider path'), price: 1800 },
  loupe: { name: l('高倍率ルーペ', 'High-power Loupe'), note: l('隠れた銘が近づくだけで光り、朝の見極めが2回増える', 'Hidden marks glint as you come near, and you can judge two more things each morning'), price: 1900 },
  gold: { name: l('24K 本金粉', '24K Gold Powder'), note: l('金の色が深まり、金仕上げの価値が2割上がる', 'Richer gold; gilded work is worth 20% more'), price: 3400 },
  shelf: { name: l('陳列棚の拡張', 'Extended Shelves'), note: l('並べられる品が3点から6点に', 'Display six pieces instead of three'), price: 2800 },
  andon: { name: l('行灯の照明', 'Andon Lanterns'), note: l('夜なべができる。一日の修理が1回増える', 'Work by lamplight: one more repair a day'), price: 2800 },
  furin: { name: l('ガラスの風鈴', 'Glass Wind Chime'), note: l('音に誘われ、夕方の客が1人増える', 'Its sound draws one more evening visitor'), price: 1200 },
  furo: { name: l('漆風呂の増し棚', 'Second Shelf for the Curing Cupboard'), note: l('一度に乾かせる漆の品が、3点から6点に', 'Cure six lacquered pieces at once instead of three'), price: 2400 },
};
/** 良い金粉で、値打ちがどれだけ上がるか */
export const RICH = 1.2;
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];
