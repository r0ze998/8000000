/** 画面に出る言葉。後から別の言葉を足せるよう、ここに集める */
import type { Gear, Key, Look, Part, Trick, Truth } from '../core/fish';
import type { Need, Nod, Rival } from '../core/rivals';
import type { Order, Shop } from '../core/shops';
import type { News, Up } from '../core/week';
import type { Account, Line } from '../core/why';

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
];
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
    case 'people': return [`${SHORT[a.drop!.who]}が、先に気づいていた`, `「${TALK[a.drop!.who][a.drop!.says]}」と言っていたのに、${per(a.drop!.price)}で手を下ろした。${k}の悪さに気づいていたから。${up}`];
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
