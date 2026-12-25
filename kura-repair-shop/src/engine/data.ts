/** 品物・客・値段の一覧。数値の調整はここで行う */
import type { ClientId, FinishId, FormId, Grade, Kind, L, StepId, Tier, UpgradeId } from './types';

const l = (ja: string, en: string): L => ({ ja, en });

export const GOAL_DAY = 7;
export const GOAL_REP = 45;
export const START_YEN = 60000;
export const RENT = 3000;
export const SHELF_BASE = 3;
export const SHELF_MORE = 6;

export const KIND_NAME: Record<Kind, L> = {
  ceramic: l('茶碗・陶器', 'Ceramics'), scroll: l('掛け軸・古文書', 'Scrolls'), lacquer: l('漆器・茶入', 'Lacquerware'), metal: l('鉄瓶・古銅', 'Iron & Bronze'),
};
export const STEPS: Record<Kind, readonly StepId[]> = {
  ceramic: ['dust', 'fit', 'urushi', 'togi', 'maki'],
  scroll: ['stain', 'lining', 'press', 'jiku'],
  lacquer: ['polish', 'coat', 'makie'],
  metal: ['rust', 'tea'],
};
export const STEP_NAME: Record<StepId, L> = {
  dust: l('埃払い・洗浄', 'Dust & Wash'), fit: l('仮合わせ', 'Fit the Shards'), urushi: l('漆継ぎ', 'Urushi Seam'), togi: l('研ぎ', 'Polish the Seam'), maki: l('粉蒔き', 'Gild'),
  stain: l('染み・黴落とし', 'Lift Stains'), lining: l('裏打ち', 'Back the Tears'), press: l('皺伸ばし', 'Smooth Creases'), jiku: l('軸先の取り付け', 'Fit Roller Knobs'),
  polish: l('傷の研磨', 'Polish Scratches'), coat: l('艶出し漆', 'Gloss Coat'), makie: l('蒔絵', 'Maki-e'),
  rust: l('赤錆落とし', 'Lift Red Rust'), tea: l('仕上げの拭き', 'Final Rub'),
};
/** 仕上げを選ぶ工程と、その選択肢 */
export const FINISHES: Record<Kind, readonly FinishId[]> = {
  ceramic: ['gold', 'silver', 'red'], lacquer: ['gold', 'silver', 'red'], scroll: ['bone', 'ebony', 'vermilion'], metal: ['tannin', 'oil'],
};
export const FINISH_STEP: Record<Kind, StepId> = { ceramic: 'maki', lacquer: 'makie', scroll: 'jiku', metal: 'tea' };
export const FINISH_NAME: Record<FinishId, L> = {
  gold: l('本金', 'Gold'), silver: l('銀', 'Silver'), red: l('朱漆', 'Vermilion Urushi'),
  bone: l('牙白', 'Ivory White'), ebony: l('黒檀', 'Ebony'), vermilion: l('朱塗', 'Red Lacquer'),
  tannin: l('茶汁', 'Tea Tannin'), oil: l('椿油', 'Camellia Oil'),
};
export const FINISH_NOTE: Record<FinishId, L> = {
  gold: l('24金の粉。華やかで、海外の客に強い', '24K powder. Radiant, loved abroad'),
  silver: l('時とともに燻む銀。侘びた品に合う', 'Mellows with age. Suits quiet pieces'),
  red: l('粉を蒔かず、朱の漆で留める', 'No metal, only red lacquer'),
  bone: l('柔らかな白。書に合う', 'Soft white. Suits calligraphy'), ebony: l('引き締まる黒。山水に合う', 'Deep black. Suits landscapes'), vermilion: l('座敷が明るくなる朱', 'Red that brightens a room'),
  tannin: l('鉄と結んで深い黒に沈む', 'Binds with iron into deep black'), oil: l('濡れたような艶が出る', 'Leaves a moist sheen'),
};

export interface FormDef { kind: Kind; label: L; value: number; suits: FinishId; note: L; mark: L; names: readonly L[] }
export const FORMS: Record<FormId, FormDef> = {
  raku: { kind: 'ceramic', label: l('黒楽茶碗', 'Black Raku Tea Bowl'), value: 92000, suits: 'gold', note: l('手びねりの揺らぎと、溶岩のような黒釉。', 'Hand-pinched, under a glaze like cooled lava.'), mark: l('高台脇に「楽」の印', 'A "Raku" seal beside the foot'), names: [l('宵闇', 'Yoiyami, Early Dark'), l('埋火', 'Uzumibi, Banked Embers'), l('夜半の雨', 'Yowa no Ame, Midnight Rain')] },
  shino: { kind: 'ceramic', label: l('志野茶碗', 'Shino Tea Bowl'), value: 104000, suits: 'red', note: l('雪のような長石釉に、火色がにじむ。', 'Snowy feldspar glaze with fire-blush beneath.'), mark: l('高台内に窯印「大」', 'A kiln mark "Dai" inside the foot'), names: [l('初雪', 'Hatsuyuki, First Snow'), l('山路', 'Yamaji, Mountain Path'), l('薄氷', 'Usurai, Thin Ice')] },
  seiji: { kind: 'ceramic', label: l('青磁徳利', 'Celadon Sake Flask'), value: 78000, suits: 'silver', note: l('雨上がりの空の色。貫入が静かに走る。', 'The colour of sky after rain, crossed by quiet crackle.'), mark: l('底に「大明」の刻', 'An incised reign mark on the base'), names: [l('雨過', 'Uka, After Rain'), l('水鏡', 'Mizukagami, Water Mirror')] },
  imari: { kind: 'ceramic', label: l('伊万里染付皿', 'Imari Blue-and-White Dish'), value: 66000, suits: 'gold', note: l('呉須の藍で描いた、波と千鳥。', 'Waves and plovers in cobalt blue.'), mark: l('裏に渦福の銘', 'A spiral "fuku" mark on the back'), names: [l('波千鳥', 'Nami Chidori, Waves and Plovers'), l('青海', 'Seigai, Blue Sea')] },
  bizen: { kind: 'ceramic', label: l('備前花入', 'Bizen Flower Vase'), value: 58000, suits: 'silver', note: l('釉をかけず、炎と灰だけで焼き締めた肌。', 'Unglazed. Only flame and ash marked its skin.'), mark: l('肩に窯印「○」', 'A circular kiln mark on the shoulder'), names: [l('土の息', 'Tsuchi no Iki, Breath of Earth'), l('古里', 'Furusato, Home Village')] },
  sansui: { kind: 'scroll', label: l('水墨山水図', 'Ink Landscape Scroll'), value: 118000, suits: 'ebony', note: l('霧の向こうに、もう一つ山がある。', 'Beyond the mist, one more mountain.'), mark: l('岩陰に隠し落款', 'A hidden signature under the rocks'), names: [l('煙雨', 'En-u, Misty Rain'), l('遠帆', 'Enpan, Distant Sails')] },
  sho: { kind: 'scroll', label: l('一行書「日日是好日」', 'Calligraphy: "Every Day Is a Good Day"'), value: 84000, suits: 'bone', note: l('筆の勢いが、紙の皺に負けていない。', 'The brush still outruns the creases.'), mark: l('紙端に花押', 'A cipher at the paper edge'), names: [l('好日', 'Kojitsu, Good Day')] },
  natsume: { kind: 'lacquer', label: l('黒漆棗', 'Black Natsume Tea Caddy'), value: 88000, suits: 'gold', note: l('闇を映すほど磨かれた、抹茶の器。', 'A matcha caddy meant to mirror the dark.'), mark: l('蓋裏に針書きの銘', 'A needle-scratched name'), names: [l('月代', 'Tsukishiro, Moonrise'), l('烏羽', 'Karasuba, Raven Wing')] },
  kinrinji: { kind: 'lacquer', label: l('金輪寺茶入', 'Kinrinji Tea Container'), value: 126000, suits: 'silver', note: l('木地に漆をかけた、古い形の茶入。', 'An old form: lacquer over turned wood.'), mark: l('底に朱書きの花押', 'A red cipher on the base'), names: [l('蔦の細道', 'Tsuta no Hosomichi, Ivy Lane')] },
  wan: { kind: 'lacquer', label: l('根来朱椀', 'Negoro Red Bowl'), value: 64000, suits: 'gold', note: l('朱の下から、黒が静かに覗く。', 'Black shows quietly through the red.'), mark: l('高台裏に寺の焼印', 'A temple brand under the foot'), names: [l('茜', 'Akane, Madder Sky'), l('残照', 'Zansho, Afterglow')] },
  tetsubin: { kind: 'metal', label: l('霰文鉄瓶', 'Hailstone Iron Kettle'), value: 96000, suits: 'tannin', note: l('霰の粒を一つずつ打った、南部の鉄。', 'Nambu iron, each hailstone struck by hand.'), mark: l('底際に釜師の鋳銘', "The kettle-maker's cast name"), names: [l('松風', 'Matsukaze, Wind in the Pines'), l('時雨', 'Shigure, Passing Shower')] },
  kodo: { kind: 'metal', label: l('古銅花入', 'Old Bronze Vase'), value: 110000, suits: 'oil', note: l('緑青は汚れではない。二百年の景色だ。', 'The verdigris is not dirt. It is two hundred years of scenery.'), mark: l('底に鋳造家の角印', "The founder's square seal"), names: [l('苔清水', 'Kokeshimizu, Mossy Spring'), l('深山', 'Miyama, Deep Mountains')] },
};
export const FORM_IDS = Object.keys(FORMS) as FormId[];
export const kindOf = (f: FormId): Kind => FORMS[f].kind;
export const MARK_BONUS = 1.55;

export interface ClientDef { name: L; role: L; likes: Kind[]; want: FinishId; weigh: 'clean' | 'precise' | 'patina'; from: number; ask: L; thanks: L; meh: L; purse: number }
export const CLIENTS: Record<ClientId, ClientDef> = {
  osumi: { name: l('お澄さん', 'Osumi'), role: l('近所の娘さん', 'Neighbour'), likes: ['ceramic'], want: 'gold', weigh: 'precise', from: 1, purse: 0.9, ask: l('祖母の形見の茶碗なんです。割れたところ、金で継いでもらえますか。', "It was my grandmother's bowl. Could you mend the breaks with gold?"), thanks: l('傷まで、きれい。祖母にも見せたかった。', 'Even the scars are beautiful. I wish she could see.'), meh: l('……うん。でも、また使えますね。', '...Well. At least I can use it again.') },
  soan: { name: l('宗庵', 'Soan'), role: l('茶人', 'Tea master'), likes: ['ceramic', 'metal', 'lacquer'], want: 'silver', weigh: 'patina', from: 1, purse: 1.1, ask: l('派手は要りません。時の色を消さずに、静かに直していただきたい。', 'Nothing showy. Mend it quietly, and leave the colour of time.'), thanks: l('結構。釜の湯が沸く音まで、変わって聞こえる。', 'Splendid. Even the kettle will sound different beside it.'), meh: l('少々、手が饒舌ですな。', 'Your hand talks a little too much.') },
  okami: { name: l('女将・千鶴', 'Chizuru'), role: l('老舗旅館の女将', 'Ryokan proprietor'), likes: ['ceramic', 'scroll', 'lacquer'], want: 'gold', weigh: 'clean', from: 2, purse: 1.15, ask: l('お客様のお目に触れるものですから、曇りひとつなくお願いいたします。', 'Our guests will see it. Not one smudge, please.'), thanks: l('まあ、座敷がぱっと明るうなりますわ。', 'My, the whole room will brighten.'), meh: l('もう少し、すっきりするかと思うてました。', 'I had hoped for something a little cleaner.') },
  whitlock: { name: l('ウィットロック', 'Whitlock'), role: l('海外の蒐集家', 'Overseas collector'), likes: ['ceramic', 'lacquer', 'metal'], want: 'gold', weigh: 'precise', from: 2, purse: 1.4, ask: l('金の線を見に、海を渡ってきました。最高の一筋をお願いします。', 'I crossed an ocean to see that golden line. Give me your best one.'), thanks: l('ブラボー。この線だけで、旅の価値があった。', 'Bravo. That line alone was worth the voyage.'), meh: l('悪くない。だが、線が少し迷っている。', 'Not bad. But the line hesitates.') },
  jakuen: { name: l('寂円', 'Jakuen'), role: l('山寺の住職', 'Temple priest'), likes: ['scroll', 'metal'], want: 'bone', weigh: 'patina', from: 1, purse: 0.95, ask: l('床の間の軸が破れましてな。墨の声を消さんように頼みます。', 'The scroll in our alcove tore. Please, do not silence the ink.'), thanks: l('ほう、紙がまた息をしておる。', 'Ah. The paper is breathing again.'), meh: l('まあ、これも縁でしょう。', 'Well. This, too, is fate.') },
  kuramochi: { name: l('蔵持', 'Kuramochi'), role: l('古美術商', 'Antique dealer'), likes: ['metal', 'lacquer', 'scroll'], want: 'tannin', weigh: 'patina', from: 2, purse: 1.2, ask: l('赤錆だけ落としてくれ。古色まで剥いだら、ただの鉄だ。', 'Take the red rust only. Strip the patina and it is just iron.'), thanks: l('分かってるね。落とした所より、残した所がいい。', 'You understand. What you left is better than what you took.'), meh: l('……削ったな。値が、少し飛んだぞ。', '...You scraped it. Some of the price went with it.') },
  mio: { name: l('澪', 'Mio'), role: l('美大の学生', 'Art student'), likes: ['ceramic', 'lacquer'], want: 'red', weigh: 'precise', from: 1, purse: 0.75, ask: l('朱の線が一本入ったら、絶対かっこいいと思うんです！', 'One red line across it would look amazing, I just know it!'), thanks: l('やばい、ずっと見ていられます。', 'Wow. I could stare at this forever.'), meh: l('うーん、想像とちょっと違うかも。', 'Hmm, not quite what I pictured.') },
  laurent: { name: l('ローラン', 'Laurent'), role: l('パリの画廊主', 'Paris gallerist'), likes: ['scroll', 'metal', 'ceramic'], want: 'ebony', weigh: 'clean', from: 3, purse: 1.45, ask: l('パリの白い壁に掛けたい。余白を、澄んだまま届けてください。', 'It will hang on a white wall in Paris. Keep the emptiness clear.'), thanks: l('完璧だ。沈黙が、きれいに聞こえる。', 'Perfect. The silence rings clear.'), meh: l('余白に、まだ声が残っているね。', 'The emptiness still murmurs.') },
};
export const CLIENT_IDS = Object.keys(CLIENTS) as ClientId[];
/** 客がその種類の品に望む仕上げ。普段の好みが使えない種類では、品に合うものを望む */
export const wantOf = (c: ClientId, f: FormId): FinishId => (FINISHES[kindOf(f)].includes(CLIENTS[c].want) ? CLIENTS[c].want : FORMS[f].suits);

export const TIERS: Record<Tier, { label: L; rate: number; draw: number; note: L }> = {
  fair: { label: l('適正', 'Fair'), rate: 1, draw: 0.78, note: l('相場どおり。よく売れる', 'Market price. Sells readily') },
  bold: { label: l('強気', 'Bold'), rate: 1.35, draw: 0.45, note: l('腕と評判があれば通る', 'Needs skill and reputation') },
  collector: { label: l('コレクター', 'Collector'), rate: 1.95, draw: 0.13, note: l('銘品か、最上の仕上げだけ', 'Only for signed or superb work') },
};
export const GRADE_AT: readonly [Grade, number][] = [['S', 90], ['A', 77], ['B', 60], ['C', 0]];
export const GRADE_VALUE: Record<Grade, number> = { S: 1.25, A: 1, B: 0.72, C: 0.45 };
/** 修理代に掛ける率 */
export const GRADE_FEE: Record<Grade, number> = { S: 1.4, A: 1.1, B: 0.85, C: 0.5 };
export const GRADE_REP: Record<Grade, number> = { S: 8, A: 5, B: 2, C: -5 };

export const UPGRADES: Record<UpgradeId, { name: L; note: L; price: number }> = {
  fude: { name: l('極細の面相筆', 'Hairline Menso Brush'), note: l('線が細く、割れ目に吸い付く', 'Finer lines that cling to the crack'), price: 58000 },
  brush: { name: l('上毛の馬毛刷毛', 'Fine Horsehair Brush'), note: l('ひと掃きで落ちる幅が広がる', 'Each stroke clears a wider path'), price: 36000 },
  loupe: { name: l('高倍率ルーペ', 'High-power Loupe'), note: l('隠れた銘が、近づくだけで光る', 'Hidden marks glint as you come near'), price: 48000 },
  gold: { name: l('24K 本金粉', '24K Gold Powder'), note: l('金の色が深まり、金仕上げの価値が15%上がる', 'Richer gold; gilded work is worth 15% more'), price: 140000 },
  shelf: { name: l('陳列棚の拡張', 'Extended Shelves'), note: l('並べられる品が3点から6点に', 'Display six pieces instead of three'), price: 85000 },
  andon: { name: l('行灯の照明', 'Andon Lanterns'), note: l('夜なべができる。一日の修理が1回増える', 'Work by lamplight: one more repair a day'), price: 110000 },
  furin: { name: l('江戸風鈴', 'Glass Wind Chime'), note: l('音に誘われ、夕方の客が1人増える', 'Its sound draws one more evening visitor'), price: 28000 },
};
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];
