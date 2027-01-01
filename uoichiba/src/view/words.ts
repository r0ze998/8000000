/** 画面に出る言葉。後から別の言葉を足せるよう、ここに集める */
import type { Gear, Key, Look, Part, Trick, Truth } from '../core/fish';
import type { Need, Nod, Rival } from '../core/rivals';
import type { Order, Shop } from '../core/shops';
import type { News, Up } from '../core/week';
import type { Account, Line, Proof } from '../core/why';

export const NO = ['一番', '二番', '三番', '四番'] as const, SEA = ['日本海', '紀州沖', '三陸沖', '九州西'] as const;
export const GEAR: Record<Gear, string> = { pole: '一本釣り', line: '延縄', purse: '旋網', trap: '定置網' }, DAYS_OLD = { 1: '一日目', 2: '二日目', 3: '三日目' } as const;
export const LOOK: Record<Look, [string, string]> = { tail: ['尾の切り口', '脂と色'], belly: ['腹の切れ目', '脂'], dig: ['背骨の脇を削ぐ', '身焼け'] };
export const WHO: Record<Rival, string> = { old: '老舗の旦那', sushi: '鮨屋の買い方', rookie: '新米の仲卸' }, SHORT: Record<Rival, string> = { old: '老舗', sushi: '鮨屋', rookie: '新米' }, WHOM = { ...SHORT, me: 'あなた', none: '誰も' } as const;
export const MANNER: Record<Rival, [string, string]> = { old: ['身焼けを見る', '口は控えめ'], sushi: ['脂を見る', '口は大きい'], rookie: ['老舗のあとを追う', '口は正直'] };
export const SHOP: Record<Shop, [string, string]> = { sushi: ['鮨処', '脂の腹'], kappo: ['割烹', '赤い背'], shokudo: ['食堂', '何でも'], shidashi: ['仕出し屋', '色と脂'] };
export const PART: Record<Part | 'hamo', string> = { back: '背', belly: '腹', hamo: 'ハモ' }, KEY: Record<Key, string> = { fat: '脂', hue: '色', burn: '身焼け' };
export const level: Record<Key, (x: number) => string> = { fat: (x) => (x < 0.35 ? '薄い' : x < 0.55 ? 'ほどほど' : x < 0.72 ? 'よくのる' : 'たっぷり'), hue: (x) => (x < 0.45 ? 'くすむ' : x < 0.66 ? '並' : '鮮やか'), burn: (x) => (x < 0.2 ? 'なし' : x < 0.6 ? '少し' : 'ひどい') };
/** 「脂がよくのる」のように、中身を言い切る */
export const state = (k: Key, x: number) => (k === 'burn' ? `身焼け${level.burn(x) === 'なし' ? 'なし' : `が${level.burn(x)}`}` : k === 'fat' ? (x >= 0.35 && x < 0.55 ? '脂はほどほど' : `脂が${level.fat(x)}`) : x >= 0.45 && x < 0.66 ? '色は並' : `色が${level.hue(x)}`);
export const say = (t: Partial<Truth>) => (['fat', 'hue', 'burn'] as const).filter((k) => t[k] !== undefined).map((k) => state(k, t[k]!)).join('、');
export const plumpW = (x: number) => (x > 0.66 ? 'よく太る' : x > 0.42 ? '並の体' : 'やや細い'), NOD: Record<Nod, string> = { 0: '顔をしかめた', 1: '首をかしげた', 2: 'うなずいた' }, NODS: Record<Nod, string> = { 0: '×', 1: '△', 2: '○' };
export const man = (n: number) => `${(Math.round(Math.abs(n) / 1000) / 10).toLocaleString('ja-JP')}万円`, plus = (n: number) => `${n < 0 ? '−' : '＋'}${man(n)}`, yen = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`, r50 = (x: number) => (Math.round(Math.max(0, x) / 50) * 50).toLocaleString('ja-JP');
const KAN = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'], kan = (n: number) => (n < 10 ? KAN[n]! : `${n >= 20 ? KAN[Math.floor(n / 10)] : ''}十${n % 10 ? KAN[n % 10] : ''}`);
/** 一日目は七月十日 */
export const date = (day: number) => `七月${kan(9 + day)}日`;
export const TALK: Record<Rival, Record<Need, string>> = {
  old: { 0: '今日は、冷やかしどす。', 1: 'まあ、一本あってもよろしいな。', 2: '今日は、手ぶらでは帰れへん。' },
  sushi: { 0: '今日はええわ。まだ残っとる。', 1: '一本は欲しいな。', 2: '何が何でも買うで。' },
  rookie: { 0: '今日は見て覚えます。', 1: '手ごろなのがあれば。', 2: '注文もろたんです。絶対に買わんと。' },
};
export const SULK: Record<Rival, string> = { old: '……（こないだの魚のことで、口をきいてくれない）', sushi: '……（そっぽを向いている）', rookie: '……（うつむいたまま）' };
export const NEED: Record<Need, string> = { 0: '要らない', 1: '並', 2: 'どうしても' };
export const order = (o: Order) => (o.key === 'fat' ? '脂ののった腹' : o.key === 'hue' ? '色のええ背' : `焼けのない${PART[o.part]}`);
export const ASK: Record<Shop, string> = { sushi: 'とろける腹を頼みます。', kappo: 'お造りに、赤い背を。', shokudo: '安いとこでええよ。', shidashi: 'お膳に使います。焼けは堪忍え。' };
export function news(n: News): [who: string, text: string, bad: boolean] {
  if ('shop' in n) return [SHOP[n.shop][0], { kept: '約束の品を、喜んでくれた。', missed: '頼んだ品が来ず、残念がっている。', found: '焼けを黙っていたのが知れた。お代を半分返した。' }[n.kind], n.kind !== 'kept'];
  return n.kind === 'owed' ? ['老舗の旦那', `「困ったときは、お互いさまや」と${man(n.n)}を立て替えた。返すまで、一番ええ魚は先に取られる。`, true] : n.kind === 'free' ? ['老舗の旦那', '借りをすべて返した。', false] : n.kind === 'faded' ? ['生簀', `ハモが${n.n}籠、弱ってしまった。`, true] : ['冷蔵庫', `古い身が${n.n}丁、売り物にならなくなった。`, true];
}
/** 朝の一言。その日に新しく分かること */
export const DAWN: readonly [title: string, text: string][] = [
  ['代替わりの朝', '先代から店を継いだ最初の朝。魚は二本。二か所だけ見て、手を上げてみる。中身は、切るまで誰にも分からない。'],
  ['人を見る朝', '競り相手も魚を見ている。そばへ行けば、どの魚にどんな顔をしたか、今日どれだけ欲しいかが分かる。'],
  ['注文の入る朝', '得意先から注文が来た。果たせば高く売れ、果たせなければ付き合いが傷む。'],
  ['暑い朝', '一度に大勢揚がる旋網の魚が多い。暑い日の魚は、芯に熱がこもる。'],
  ['見られている朝', 'こちらが長く見た魚を、相手も気にしはじめた。'],
  ['時化の朝', '沖が荒れて、魚は二本きり。誰もが欲しがる。買わずに帰るのも、仕事のうち。'],
  ['宵山の朝', '魚は四本。仕出し屋は、どうしても腹がいると言う。夕方には、最初の払いがある。'],
  ['巡行の朝', '今日からハモを扱う。活けのまま籠で買い、生簀に置いて、骨を切って売る。'],
  ['祭りの間の朝', '人は覚えている。どうしても要る人から魚を取ると、しばらく口をきいてくれない。'],
  ['蒸す朝', '風がない。旋網の魚が多い。'],
  ['大漁の朝', 'どこの店も魚が余り、皆の手が鈍い。安く買える朝。'],
  ['涼しい朝', '昨夜の雨で、ひと息ついた。ハモはまだ安い。後の祭りが近い。'],
  ['仕込みの朝', 'ハモの値が上がりはじめた。生簀の分を売るか、明日まで待つか。'],
  ['後の宵山の朝', '魚は四本、注文は三つ、ハモは一年で一番の値。夕方に、二度目の払いがある。'],
  ['後の巡行の朝', '鉾が町を行く。ハモは、今日いっぱいがよく売れる。'],
  ['祭りのあとの朝', '町が静かになった。買う人も売る人も、一息ついている。'],
  ['うだる朝', 'この夏一番の暑さ。ほとんどが旋網の魚。切るまで、本当に分からない。'],
  ['二度目の時化', '魚は二本きり。皆が殺気立っている。'],
  ['割烹の大事な朝', '割烹に、大切な客が来る。赤い背を、どうしてもと言う。'],
  ['名残の暑さ', '月の終わりの払いまで、あと一日。'],
  ['夏の締めの朝', '魚は四本、注文は三つ。この夏に覚えた事を、全部使う。'],
];
export const TRICK: Record<Trick, [name: string, sign: string, text: string]> = { ice: ['氷の効いた尾', '尾まで氷がよく効いた魚', '冷えた尾は色がよく見える。芯が焼けていても、尾は赤いまま'], soft: ['日のたった腹', '揚がって三日目の魚', '身がゆるみ、腹が厚く見える。脂の厚みではない'], patch: ['旋網のまだら焼け', '旋網の魚', '焼けがまだら。一か所削いで赤くても、ほかが白いことがある'] };
export const UP: Record<Up, [name: string, text: string]> = { helper: ['手伝い', '下見の刻が一つ増える'], cold: ['冷蔵庫', '売れ残りを二日まで置ける'], tank: ['大きな生簀', 'ハモを六籠まで置ける'], second: ['二本目の台', '一朝に二本まで買える'] };
export const heart = (t: number) => ['切れかけ', '冷えている', '並', '温かい', '深い', '身内同然'][Math.min(5, Math.floor(t))]!;

/* ---- 外れの訳を、話の順に ---- */
const proof = (p: Proof, k: Key): string => (p.kind === 'clue' ? `${LOOK[p.at][0]}を見て、「${state(k, p.seen)}」と読んだ。` : p.kind === 'none' ? `${KEY[k]}は確かめず、並の魚のつもりで値を付けた。` : p.kind === 'nod' ? `${WHO[p.who]}は、この魚に${NOD[p.nod]}。` : `${WHO[p.who]}は今朝「${NEED[p.need]}」欲しかったのに、1キロ${p.price.toLocaleString('ja-JP')}円で降りていた。`);
export const headline = (l: Line): string => { const k = l.key ? KEY[l.key] : ''; return l.yen >= 0 ? (l.cause === 'hand' ? (l.hid ? '焼けを黙って売った分' : '注文と売り先で増えた分') : `${k}が、読みより良かった`) : l.cause === 'hand' ? '包丁の狂いと、売り先で減った分' : l.cause === 'tricked' ? `${k}を、見誤らされた` : l.cause === 'people' ? `${k}の悪さを、人の様子が教えていた` : l.cause === 'blind' ? `${k}を、見ていなかった` : `${k}が、読みより少し悪かった`; };
/** 一番大きい訳を、読み・本当・気づけた所・分かっていたら、の順に話す */
export function story(l: Line, a: Account, t: Truth, two: boolean): [label: string, text: string][] {
  if (!l.key) return [['なぜ', '線を外れた包丁と、値の下がる店へ重ねて売った分。同じ店には、二丁目から値が下がる。'], ...(two ? [['気づけた所', '二本買った朝は、どちらの身も同じ四軒へ売る。得意先の取り合いになる分、付け値を引いておく。'] as [string, string]] : [])]; const k = l.key, out: [string, string][] = [['読み', proof(l.from!, k)], ['本当', `${state(k, t[k])}。`]];
  const trick = l.from?.kind === 'clue' ? l.from.trick : null, look: Look = k === 'burn' ? 'dig' : k === 'fat' ? 'belly' : 'tail'; out.push(['気づけた所', trick ? `${TRICK[trick][1]}だった。${TRICK[trick][2]}。` : l.sign ? proof(l.sign, k) : l.cause === 'blind' ? `${LOOK[look][0]}を見れば、分かった。` : '手がかりには、いつも少しの狂いがある。この外れは、避けにくい。']);
  if (l.could !== undefined && l.could < a.each) out.push(['分かっていたら', `出せたのは1キロ${r50(l.could)}円まで。${r50(a.each)}円は出さなかった。`]); return out;
}
/** 勝ち負けの一言 */
export const verdict = (a: Account) => (a.main === 'over' ? `自分の読みより高く追った。読みどおりでも、${man(a.hoped)}の損になる値だった。` : a.real < 0 ? (a.sound ? '分かっていた事からは、買ってよい値だった。' : '分かっていた事から見ても、高い買い物だった。') : a.real < a.hoped - 50000 ? '読みは外れたが、安く買えていたから助かった。' : a.sound ? '読みの内の、よい買い物だった。' : '高く買ったが、中身に助けられた。');
