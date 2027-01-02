/** 画面に出る言葉。後から別の言葉を足せるよう、ここに集める */
import type { Gear, Key, Look, Part, Trick, Truth } from '../core/fish';
import type { Need, Nod, Rival } from '../core/rivals';
import type { Order, Shop } from '../core/shops';
import type { Deal, News, Pact, Up } from '../core/week';
import type { Feast } from '../core/ryotei';
import { AUTUMN, LAST, SUMMER, dayOf } from '../core/days';
import type { Close } from '../core/hatsu';
import type { Account, Line } from '../core/why';

export const NO = ['一番', '二番', '三番', '四番'] as const, SEA = ['日本海', '紀州沖', '三陸沖', '九州西'] as const;
export const GEAR: Record<Gear, string> = { pole: '一本釣り', line: '延縄', purse: '旋網', trap: '定置網' }, DAYS_OLD = { 1: '一日目', 2: '二日目', 3: '三日目' } as const;
export const LOOK: Record<Look, [string, string]> = { tail: ['尾の切り口', '脂と色'], belly: ['腹の切れ目', '脂'], dig: ['背骨の脇を削ぐ', '身焼け'] };
export const WHO: Record<Rival, string> = { old: '老舗の旦那', sushi: '鮨屋の買い方', rookie: '新米の仲卸', big: '大店の買い付け係' }, SHORT: Record<Rival, string> = { old: '老舗', sushi: '鮨屋', rookie: '新米', big: '大店' }, WHOM = { ...SHORT, me: 'あなた', none: '誰も' } as const;
export const MANNER: Record<Rival, [string, string]> = { old: ['身焼けを見る', '口は控えめ'], sushi: ['脂を見る', '口は大きい'], rookie: ['老舗のあとを追う', '口は正直'], big: ['札だけを見る', '金は決まっている'] };
/** 独り立ちした新米は、夏とは違う */
export const manner = (r: Rival, day: number): [string, string] => (r === 'rookie' && dayOf(day).solo ? ['脂を、自分で見る', '口を覚えた'] : MANNER[r]);
export const SHOP: Record<Shop, [string, string]> = { sushi: ['鮨処', '脂の腹'], kappo: ['割烹', '赤い背'], shokudo: ['食堂', '何でも'], shidashi: ['仕出し屋', '色と脂'] };
export const shopName = (s: Shop | 'ryotei') => (s === 'ryotei' ? '料亭' : SHOP[s][0]), PART: Record<Part | 'hamo' | 'guji', string> = { back: '背', belly: '腹', hamo: 'ハモ', guji: 'グジ' }, KEY: Record<Key, string> = { fat: '脂', hue: '色', burn: '身焼け' };
export const level: Record<Key, (x: number) => string> = { fat: (x) => (x < 0.35 ? '薄い' : x < 0.55 ? 'ほどほど' : x < 0.72 ? 'よくのる' : 'たっぷり'), hue: (x) => (x < 0.45 ? 'くすむ' : x < 0.66 ? '並' : '鮮やか'), burn: (x) => (x < 0.2 ? 'なし' : x < 0.6 ? '少し' : 'ひどい') };
/** 「脂がよくのる」のように、中身を言い切る */
export const state = (k: Key, x: number) => (k === 'burn' ? `身焼け${level.burn(x) === 'なし' ? 'なし' : `が${level.burn(x)}`}` : k === 'fat' ? (x >= 0.35 && x < 0.55 ? '脂はほどほど' : `脂が${level.fat(x)}`) : x >= 0.45 && x < 0.66 ? '色は並' : `色が${level.hue(x)}`);
export const say = (t: Partial<Truth>) => (['fat', 'hue', 'burn'] as const).filter((k) => t[k] !== undefined).map((k) => state(k, t[k]!)).join('、');
export const plumpW = (x: number) => (x > 0.66 ? 'よく太る' : x > 0.42 ? '並の体' : 'やや細い'), NOD: Record<Nod, string> = { 0: '顔をしかめた', 1: '首をかしげた', 2: 'うなずいた' }, NODS: Record<Nod, string> = { 0: '×', 1: '△', 2: '○' };
export const man = (n: number) => `${(Math.round(Math.abs(n) / 1000) / 10).toLocaleString('ja-JP')}万円`, plus = (n: number) => `${n < 0 ? '−' : '＋'}${man(n)}`, yen = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`, r50 = (x: number) => (Math.round(Math.max(0, x) / 50) * 50).toLocaleString('ja-JP');
const KAN = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'], kan = (n: number) => (n < 10 ? KAN[n]! : `${n >= 20 ? KAN[Math.floor(n / 10)] : ''}十${n % 10 ? KAN[n % 10] : ''}`);
/** 一日目は七月十日、十五日目は十月十二日、二十九日目は十二月十八日、最後が一月五日 */
export const date = (day: number) => (day === LAST ? '一月五日' : day > AUTUMN ? `十二月${kan(day - AUTUMN + 17)}日` : day > SUMMER ? `十月${kan(day - SUMMER + 11)}日` : `七月${kan(9 + day)}日`), /** 月と日に分ける */ parts = (day: number): [string, string] => { const t = date(day), i = t.indexOf('月') + 1; return [t.slice(0, i), t.slice(i)]; }, season = (day: number) => (day > AUTUMN ? '冬' : day > SUMMER ? '秋' : '夏'), nth = (day: number) => (day > AUTUMN ? day - AUTUMN : day > SUMMER ? day - SUMMER : day);
export const TALK: Record<Rival, Record<Need, string>> = {
  old: { 0: '今日は、冷やかしどす。', 1: 'まあ、一本あってもよろしいな。', 2: '今日は、手ぶらでは帰れへん。' },
  sushi: { 0: '今日はええわ。まだ残っとる。', 1: '一本は欲しいな。', 2: '何が何でも買うで。' },
  rookie: { 0: '今日は見て覚えます。', 1: '手ごろなのがあれば。', 2: '注文もろたんです。絶対に買わんと。' },
  big: { 0: '今朝は、あまり持たされてません。', 1: '本店から、ほどほどに預かってます。', 2: '封筒が厚いでしょう。金ならあります。' },
};
const SOLO_TALK: Record<Need, string> = { 0: 'べつに、見てるだけです。', 1: 'さあ、どうでしょうね。', 2: '今日は、ちょっと本気です。' };
const HATSU_TALK: Record<Rival, string> = { old: '初市ばかりは、店の格がかかってますのや。', sushi: '正月の看板や。簡単には譲らんで。', rookie: '一度でいいから、名前を呼ばれてみたいんです。', big: '本店から、必ず持って帰れと。' };
export const talk = (r: Rival, n: Need, day: number) => dayOf(day).hatsu ? HATSU_TALK[r] : (r === 'rookie' && dayOf(day).solo ? SOLO_TALK : TALK[r])[n];
export const SULK: Record<Rival, string> = { old: '……（こないだの魚のことで、口をきいてくれない）', sushi: '……（そっぽを向いている）', rookie: '……（うつむいたまま）', big: '……' };
export const NEED: Record<Need, string> = { 0: '要らない', 1: '並', 2: 'どうしても' };
export const order = (o: Order) => (o.key === 'fat' ? '脂ののった腹' : o.key === 'hue' ? '色のええ背' : `焼けのない${PART[o.part]}`);
export const ASK: Record<Shop, string> = { sushi: 'とろける腹を頼みます。', kappo: 'お造りに、赤い背を。', shokudo: '安いとこでええよ。', shidashi: 'お膳に使います。焼けは堪忍え。' };
export function news(n: News): [who: string, text: string, bad: boolean] {
  if ('shop' in n) return [SHOP[n.shop][0], { kept: '約束の品を、喜んでくれた。', missed: '頼んだ品が来ず、残念がっている。', found: '焼けを黙っていたのが知れた。お代を半分返した。' }[n.kind], n.kind !== 'kept'];
  if ('who' in n) return [WHO[n.who], { favor: '「昨日は、おおきに」。貸しができた。', eased: '「昨日のことは、もうええ」。恨みが解けた。', vain: '譲った魚を、ありがたがってはいない。貸しにはならなかった。' }[n.kind], n.kind === 'vain'];
  if (n.kind === 'feast' || n.kind === 'shamed' || n.kind === 'cold') return n.kind === 'cold' ? ['割烹', '「秋は、寝かせた身が要りますやろ」と、古い冷蔵庫を譲ってくれた。', false] : ['料亭', n.kind === 'feast' ? '「よう間に合わせてくれはった」。口をきいた割烹も、喜んでいる。' : '約束の日に、品が来なかった。口をきいた割烹が、顔をつぶした。', n.kind === 'shamed'];
  return n.kind === 'owed' ? ['老舗の旦那', `「困ったときは、お互いさまや」と${man(n.n)}を立て替えた。返すまで、一番ええ魚は先に取られる。`, true] : n.kind === 'free' ? ['老舗の旦那', '借りをすべて返した。', false] : n.kind === 'faded' ? ['生簀', `ハモが${n.n}籠、弱ってしまった。`, true] : ['冷蔵庫', `古い身が${n.n}丁、売り物にならなくなった。`, true];
}
/** 朝の一言。その日に新しく分かること */
export const DAWN: readonly [title: string, text: string][] = [
  ['代替わりの朝', '先代から店を継いだ最初の朝。魚は二本。二か所だけ見て、手を上げてみる。赤い丸は、見た通りなら損をする割合。だが、人を騙す手がかりもある。中身は、切るまで誰にも分からない。'],
  ['人を見る朝', '競り相手も魚を見ている。そばへ行けば、どの魚にどんな顔をしたか、今日どれだけ欲しいかが分かる。'],
  ['注文の入る朝', '得意先から注文が来た。果たせば高く売れ、果たせなければ付き合いが傷む。'],
  ['暑い朝', '一度に大勢揚がる旋網の魚が多い。暑い日の魚は、芯に熱がこもる。'],
  ['見られている朝', 'こちらが長く見た魚を、相手も気にしはじめた。'],
  ['時化の朝', '沖が荒れて、魚は二本きり。誰もが欲しがる。買わずに帰るのも、仕事のうち。'],
  ['宵山の朝', '魚は四本。仕出し屋は、どうしても腹がいると言う。夕方には、最初の払いがある。'],
  ['巡行の朝', '今日からハモを扱う。活けのまま籠で買い、生簀に置いて、骨を切って売る。'],
  ['休みの日', '市場は休み。競りも、売りもない。得意先を三軒まで回って、店を整える。'],
  ['うだる朝', 'この夏一番の暑さ。ほとんどが旋網の魚。それに、人は覚えている。どうしても要る人から魚を取ると、しばらく口をきいてくれない。'],
  ['大漁の朝', 'どこの店も魚が余り、皆の手が鈍い。安く買える朝。'],
  ['大物の朝', '今朝は、一本だけ。二百キロを超える大物に、皆の目が集まる。四つの刻を、全部この魚に使える。'],
  ['仕込みの朝', 'ハモの値が上がりはじめた。生簀の分を売るか、明日まで待つか。'],
  ['後の宵山の朝', '魚は四本、注文は三つ、ハモは一年で一番の値。この夏に覚えた事を、全部使う。夕方に、最後の払いがある。'],
  ['大店の来た朝', '秋になり、大店の買い付け係が来るようになった。札の産地と大きさだけで、値を付ける。中身は見ていない。だから、あの人の降り方に意味は無い。朝ごとの金は決まっていて、使いきれば静かになる。'],
  ['独り立ちの朝', '新米が、老舗のあとを追わず、自分で脂を見るようになった。口も覚えた。夏に書いた癖は、もう当てにならない。皆、前ほど顔にも出さない。'],
  ['入札の朝', 'グジが揚がりはじめた。競らずに、紙に一度だけ値を書く。いちばん高く書いた人が買う。身の値打ちより、ほかの四人がいくら書くかを読む。'],
  ['持ちつ持たれつの朝', 'そばへ行った人と、一朝に一つだけ、話ができる。要る人に魚を譲れば、貸しができる。貸しを使えば、組んで半分ずつ買うか、今朝は手を引いてもらえる。'],
  ['約束の朝', '旋網の魚が多い。料亭と約束したなら、今日が届ける日。'],
  ['秋時化の朝', '沖が荒れて、魚は二本きり。誰もが欲しがる。'],
  ['七日目の朝', '魚は四本。夕方に、秋の初めの払いがある。明日は、市場が休み。'],
  ['休みの日', '市場は休み。明日は商いの祭り。得意先を三軒まで回って、店を整える。'],
  ['商いの祭りの朝', '町じゅうが商いの神さまに参る日。大店の封筒は、いつもの倍も厚い。早い魚で使わせれば、後が静かになる。'],
  ['祭りのあと', 'どこも買いすぎて、皆の手が鈍い。安く買える朝。'],
  ['行列の朝', '昔の装いの行列が、都大路をゆく日。割烹もグジも、よく売れる。'],
  ['戻り夏の朝', '季節はずれの暑さ。旋網の魚が多く、芯に熱がこもりやすい。'],
  ['仕込みの朝', '明日は、大物が一本だけ。今日の身を寝かせるか、金を残すか。'],
  ['大物の朝', '一本だけの大物。大店の封筒は、この秋いちばん厚い。組むか、手を引いてもらうか、一人で行くか。夕方に、最後の払いがある。'],
  ['噂の朝', '年の瀬。皆の話は、もう一月五日の初競りのこと。そばへ行くたびに、その人が初競りでいくらまで出す気か、噂が一つ増える。冬は夜明けが遅く、手元が暗い。見られる所は少ない。'],
  ['冬の海の朝', '揚がる魚は、どれも脂がのっている。相手の値も、それだけ上がる。歳末で気が緩み、皆、少し顔に出す。'],
  ['約束の朝', '今夜から、挨拶に寄った得意先に、初競りの一丁を約束できる。付き合いが深いほど、高く約束してくれる。買えなければ、付き合いが傷む。'],
  ['終いの市の朝', '年の最後の市が立ち、町に人が出る。どの店も、品を欲しがる。'],
  ['休みの日', '市場は休み。歳暮の挨拶に、三軒まで回れる。噂も、三つ聞ける。'],
  ['凍てる朝', '旋網の魚が多い。寒くても、大勢で揚がれば芯に熱がこもる。'],
  ['七日目の朝', '魚は四本。夕方に、冬の初めの払いがある。'],
  ['静かな朝', '年の瀬の谷間。皆の手が鈍い。安く買える朝。'],
  ['時化の朝', '沖が荒れて、魚は二本きり。誰もが欲しがる。'],
  ['大店の動く朝', '本店から、追いの封筒が届いた。大店が、金を使いはじめる。'],
  ['仕込みの朝', '正月の注文が重なる。グジも、よい値で売れる。'],
  ['最後の下見の朝', '初競りまで、あと二日の市。誰に頼み、誰と組むか。貸しを数えておく。'],
  ['店じまいの朝', '一年の最後の市。夕方に、一年の払いがある。このあと市場は六日休むので、身は持ち越せない。'],
  ['初競り', '大物が一本だけ。皆が、身の値打ちを越えて上げてくる。この一年で積んだ物を、どう使うか。'],
];
/* ---- 初競り ---- */
/** なぜ、値打ちを越えて上げるのか */
export const ledger = (n: number) => `勘定では、${n < 0 ? `${big(-n)}の損` : `${big(n)}の得`}`;
export const MOTIVE: Record<Rival, string> = { old: '店の格のため', sushi: '看板のため', rookie: '名を上げるため', big: '本店の命令' };
export const big = (n: number) => `${Math.round(n / 10000).toLocaleString('ja-JP')}万円`;
export const rumor = (b: readonly [number, number] | null) => (b ? `${Math.round(b[0] / 10000)}〜${Math.round(b[1] / 10000)}万円` : '噂は、まだ無い');
export const ASKED: Record<'call' | 'pair' | 'back', Record<Rival, string>> = { call: { old: '一年、世話になりましたさかい。今日は、見物させてもらいます。', sushi: '借りは返す。今日は手を出さん。', rookie: 'わかりました。今日は、見て覚えます。', big: '' }, pair: { old: 'ええでしょう。うちの暖簾も、並べてもらいます。', sushi: '半分、乗らせてもらうで。', rookie: 'ご一緒できるなら、ぜひ。', big: '' }, back: { old: '……ほんまに、よろしいのか。恩に着ます。', sushi: '男気やな。この恩は忘れへん。', rookie: '僕で、いいんですか。……やってみます。', big: '' } };
export const CLOSE: Record<Close, [head: string, text: string]> = {
  solo: ['初競りを、一人で落とした', '鐘が鳴りやみ、市場じゅうがこちらを見ている。代を継いだばかりの店の名が、今朝いちばんに呼ばれた。'],
  ring: ['皆で、初競りを落とした', '暖簾が並んで、一本の魚を運んでいく。一人では届かない値だった。この一年で、並んでくれる人ができた。'],
  back: ['初競りを、譲った', '自分の手は下ろしたまま、人の名が呼ばれるのを聞いた。この市場で、あなたに恩のある人が一人増えた。'],
  pass: ['初競りを、見送った', '手を上げずに、最後まで見ていた。派手な朝の裏で、店の金は一円も減っていない。それも、仲卸の仕事のうち。'],
  lost: ['初競りに、届かなかった', '最後の一声が、遠かった。誰が、なぜそこまで上げたのか。来年は、それを知った上で立てる。'],
};
/* ---- 秋の、人との話と、紙と、料亭 ---- */
export const PACT: Record<Pact, [name: string, text: string]> = { yield: ['譲る', '貸しができる'], pair: ['組む', '貸し一つ。半分ずつ'], call: ['手を引いてもらう', '貸し一つ。今朝ずっと'] };
/** 老舗の乗り合い */
export const RIDE = '「困ってはるんやろ。うちの船に、半分だけ乗りなはれ。払いは、売ってからでええ」';
/** 話の返事 */
export const reply = (d: Deal): string => { const n = NO[d.fish], r = d.who; return d.kind === 'yield' ? { old: `${n}を？　……ほな、遠慮のう行かしてもらいます。`, sushi: `${n}、ほんまにええんか。恩に着るで。`, rookie: `${n}ですか。……助かります。`, big: '' }[r] : d.kind === 'call' ? { old: '今朝は、茶でも飲んどきますわ。', sushi: 'しゃあない。今朝は見とくわ。', rookie: 'わかりました。今朝は、手を出しません。', big: '' }[r] : d.ok ? { old: `${n}は、一緒にいきまひょ。`, sushi: `よっしゃ、${n}は半分ずつや。`, rookie: `${n}、ご一緒させてください。`, big: '' }[r] : { old: '今日は要らんのや。またにしとくれやす。', sushi: '今日はええわ、言うたやろ。', rookie: 'すみません、今日は買う気がなくて。', big: '' }[r]; };
/** 組んだ相手が、正直に教えてくれる見立て。見ていない所は、言わない */
export const told = (d: Deal) => (d.est ? say(d.who === 'old' ? d.est : { fat: d.est.fat, hue: d.est.hue }) : '');
export const favor = (n: number, sore: number) => (sore > 0 ? '恨み' : n > 0 ? `貸し ${n}` : '並');
export const SIGNS: readonly [name: string, words: readonly [string, string, string]][] = [['ぬめり', ['乾きぎみ', '薄い', 'たっぷり']], ['目', ['沈む', '並', '張る']], ['うろこ', ['はがれ', '並', 'そろう']]], BIG = ['小ぶり', '並', '大ぶり'] as const;
export const good = (x: number) => (x < 0.36 ? '身はいまひとつ' : x < 0.62 ? '身は並' : '身がよい');
export const feast = (f: Feast) => (f.part === 'guji' ? '一晩、塩をしたグジ。身のよい物' : `${f.age === 1 ? '一晩' : '二晩'}寝かせた${f.key === 'fat' ? '、脂ののった腹' : '、色の残った背'}`);
export const TRICK: Record<Trick, [name: string, sign: string, text: string]> = { ice: ['氷の効いた尾', '尾まで氷がよく効いた魚', '冷えた尾は色がよく見える。芯が焼けていても、尾は赤いまま'], soft: ['日のたった腹', '揚がって三日目の魚', '身がゆるみ、腹が厚く見える。脂の厚みではない'], patch: ['旋網のまだら焼け', '旋網の魚', '焼けがまだら。一か所削いで赤くても、ほかが白いことがある'] };
export const UP: Record<Up, [name: string, text: string]> = { helper: ['手伝い', '下見の刻が一つ増える'], cold: ['冷蔵庫', '売れ残りを二日まで置ける'], tank: ['大きな生簀', 'ハモを六籠まで置ける'], second: ['二本目の台', '一朝に二本まで買える'] };
export const heart = (t: number) => ['切れかけ', '冷えている', '並', '温かい', '深い', '身内同然'][Math.min(5, Math.floor(t))]!;

/* ---- 賭けと、その結び。一つの朝に、言うことは一つだけ ---- */
export const tenth = (p: number) => Math.min(10, Math.max(0, Math.round(p * 10)));
export const odds = (p: number) => { const n = tenth(p); return n === 0 ? 'まず損はない' : n === 10 ? 'まず損をする' : `10回に${n}回は損`; };
const won = (a: Account) => a.real >= 0, per = (x: number) => `1キロ${r50(x)}円`;
const inBand = (a: Account, t: Truth) => !!a.key && t[a.key] >= a.band[a.key][0] - 0.02 && t[a.key] <= a.band[a.key][1] + 0.02;
export function verdict(a: Account, truth: Truth): [head: string, text: string] {
  const n = tenth(a.peril), k = a.key ? KEY[a.key] : '', bet = n === 0 ? '落ちた値では、ほとんど損をしない魚だった。' : `${per(a.each)}で落ちたとき、${n === 10 ? 'まず' : `10回に${n}回は`}損をする魚だった。`, up = a.could !== null ? `分かっていれば、出せたのは${per(a.could)}まで。` : '';
  if (won(a)) return n >= 5 ? ['分の悪い賭けに、勝った', `${bet}次も勝てるとは限らない。`] : ['賭けに、勝った', `${bet}今朝は、勝つ方だった。`];
  switch (a.verdict) {
    case 'tricked': return [`${k}を、見誤らされた`, `${SEEN[a.at!]}は「${state(a.key!, a.guess[a.key!])}」と見えた。だが${TRICK[TRICK_AT[a.at!]][1]}は、${TRICK[TRICK_AT[a.at!]][2]}。${a.face === 0 ? `${SHORT[a.key === 'burn' ? 'old' : 'sushi']}は、この魚に顔をしかめていた。` : '知らなければ、誰でも騙される。'}${up}`];
    case 'people': return [`${SHORT[a.drop!.who]}が、先に気づいていた`, `「${talk(a.drop!.who, a.drop!.says, 1)}」と言っていたのに、${per(a.drop!.price)}で手を下ろした。${k}の悪さに気づいていたから。${up}`];
    case 'chase': return ['分の悪い賭けだった', `${bet}手を下ろしてよい値だった。`];
    case 'unseen': return [`${k}を、見ないまま買った`, `刻は余っていた。${up}`];
    case 'hand': return ['魚ではなく、売り方で負けた', '魚の中身は、値に見合っていた。包丁の狂いか、同じ店へ重ねて売った分、値が下がった。'];
    default: return ['賭けに、負けた', `${bet}${n ? `今朝は、その${n}回の方。` : '今朝は、めったにない方。'}${a.key ? `${k}が、読みの帯の${inBand(a, truth) ? '中の' : '外へ少し出て、'}悪い方だった。` : ''}読み違えではない。`];
  }
}
const TRICK_AT: Record<Look, Trick> = { tail: 'ice', belly: 'soft', dig: 'patch' }, SEEN: Record<Look, string> = { tail: '尾の切り口', belly: '腹の切れ目', dig: '削いだ身' }, INSTEAD: Record<Look, string> = { tail: '氷のよく効いた魚は、尾の色を割り引いて見る。', belly: '揚がって三日目の魚は、腹の厚みを割り引き、尾の脂も見る。', dig: '旋網の魚は、削いだ身が赤くても、老舗の顔も見てから決める。' };
/** 次の朝に、試すこと。一行だけ */
export function advice(a: Account): string {
  if (won(a)) return tenth(a.peril) >= 5 ? '「10回に5回」を越えたら、手を下ろしてみる。' : 'このまま続けてよい。';
  switch (a.verdict) {
    case 'tricked': return a.face === 0 ? '自分の見た所と、人の顔が食い違った魚は、値を引いて考える。' : INSTEAD[a.at!]; case 'people': return `要ると言った${SHORT[a.drop!.who]}が早く降りたら、手を下ろす。`; case 'chase': return '「10回に5回」になる前に、手を下ろす。'; case 'unseen': return `買う気の魚は、${LOOK[{ fat: 'belly', hue: 'tail', burn: 'dig' }[a.key!] as Look][0]}を見てから競る。`; case 'hand': return '店を一軒ずつ変えて売る。線は、ゆっくりなぞる。';
    default: return a.swap ? `${NO[a.swap.fish]}の${LOOK[a.swap.at][0]}に使った一刻を、買う魚の${LOOK[a.swap.to][0]}に回してみる。` : a.peril >= 0.3 ? '「10回に2回」までの値で、手を下ろしてみる。' : '変えなくてよい。同じ朝なら、また買ってよい。';
  }
}
export const headline = (l: Line, a: Account): string => (l.key === 'hand' ? (l.yen >= 0 ? (a.hid ? '焼けを黙って売った分' : '注文と売り先で増えた分') : '包丁と売り先で減った分') : `${KEY[l.key]}が、読みより${l.yen >= 0 ? '良かった' : '悪かった'}分`);
