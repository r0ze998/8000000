/** 画面に出る言葉。後から別の言葉を足せるよう、ここに集める */
import type { Gear, Look, Part, Trick, Truth } from '../core/fish';
import type { Need, Rival } from '../core/rivals';
import type { Order, Shop } from '../core/shops';
import type { Line } from '../core/why';

export const NO = ['一番', '二番', '三番', '四番'] as const, SEA = ['日本海', '紀州の沖', '三陸の沖', '九州の西'] as const;
export const GEAR: Record<Gear, string> = { pole: '一本釣り', line: '延縄', purse: '旋網', trap: '定置網' };
export const LOOK: Record<Look, [string, string]> = { tail: ['尾の切り口', '脂と、赤身の色'], belly: ['腹の切れ目', '脂の厚み'], dig: ['背骨の脇を削ぐ', '身焼け'] };
export const WHO: Record<Rival, string> = { old: '老舗の旦那', sushi: '鮨屋の買い方', rookie: '今年からの仲卸' }, WHOM = { ...WHO, me: 'あなた', none: '誰も' } as const;
export const MANNER: Record<Rival, string> = { old: '身焼けを見る目がある。口は控えめ', sushi: '脂には鋭い。身焼けは見ない。口は大きい', rookie: '老舗のあとを追う。口は正直' };
export const SHOP: Record<Shop, [string, string]> = { sushi: ['鮨処', '脂ののった腹。身焼けは許さない'], kappo: ['割烹', '鮮やかな赤身。脂は控えめ'], shokudo: ['食堂', '煮ても焼いても。難は気にしない'], shidashi: ['仕出し屋', '色と脂の釣り合い。数がいる'] };
export const PART: Record<Part, string> = { back: '背', belly: '腹' };
export const fatW = (x: number) => (x < 0.35 ? '脂が薄い' : x < 0.55 ? '脂はほどほど' : x < 0.72 ? '脂がよくのる' : '脂がたっぷり'), hueW = (x: number) => (x < 0.45 ? '色がくすむ' : x < 0.66 ? '色は並' : '色が鮮やか'), burnW = (x: number) => (x < 0.2 ? '身焼けなし' : x < 0.6 ? '身焼けが少し' : '身焼けがひどい');
export const say = (t: Partial<Truth>) => [t.fat !== undefined && fatW(t.fat), t.hue !== undefined && hueW(t.hue), t.burn !== undefined && burnW(t.burn)].filter(Boolean).join('、');
export const plumpW = (x: number) => (x > 0.66 ? 'よく太っている' : x > 0.42 ? '並の体つき' : 'やや細い');
export const man = (n: number) => `${(Math.round(Math.abs(n) / 1000) / 10).toLocaleString('ja-JP')}万円`, yen = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`, r50 = (x: number) => (Math.round(Math.max(0, x) / 50) * 50).toLocaleString('ja-JP');
/** 立ち話。口にした要り具合ごと */
export const TALK: Record<Rival, Record<Need, string>> = {
  old: { 0: '今日は、冷やかしどす。ええのがあったら、くらいやな。', 1: 'まあ、ぼちぼちや。一本あってもよろしいけど。', 2: '……今日は、手ぶらでは帰れへんのや。' },
  sushi: { 0: '今日はええわ。昨日の分が、まだ残っとる。', 1: '一本は欲しいな。ええ脂のやつ。', 2: '何が何でも買うで。今夜は大事なお客さんや。' },
  rookie: { 0: '今日は見て覚えるだけにしときます。', 1: '手ごろなのがあれば、買うつもりです。', 2: '注文もろたんです。絶対に買わんと。' },
};
export const NEED: Record<Need, string> = { 0: '要らない', 1: '並', 2: 'どうしても' };
export const KEY = { fat: '脂', hue: '色', burn: '身焼け' } as const;
export const order = (o: Order) => (o.key === 'fat' ? '脂ののった腹を一丁' : o.key === 'hue' ? '色のええ背を一丁' : `焼けのない${PART[o.part]}を一丁`);
export const ASK: Record<Shop, string> = { sushi: '今夜は常連さんや。とろける腹を頼みます。', kappo: 'お造りに、赤い背を。色だけは譲れへん。', shokudo: '安いとこでええよ。', shidashi: '祭りのお膳に使います。焼けたんだけは、堪忍え。' };
export const NEWS = { kept: 'お約束の品、喜んでもらえた。', missed: '頼んだ品が来なかったと、残念がっている。', found: '焼けのことを黙っていたのが知れた。お代を半分返した。' } as const;
/** 朝の一言。その日に新しく分かること */
export const DAWN: readonly [title: string, text: string][] = [
  ['代替わりの朝', '先代から店を継いだ、最初の朝。魚は二本。気になる所を二つだけ見て、手を上げてみる。中身は、切るまで誰にも分からない。'],
  ['人を見る朝', '魚を見られる刻は、ほんの少し。でも、競り相手も魚を見ている。眺めれば、何にうなずいたかが分かる。立ち話をすれば、今日どれだけ欲しいかが分かる。'],
  ['注文の入る朝', '得意先から注文が来た。受けて果たせば高く売れ、付き合いも深まる。果たせなければ傷む。いい魚と、今日の約束に合う魚は、同じとは限らない。'],
  ['暑い朝', '夜のうちから、うだるような暑さ。一度に大勢揚がる旋網の魚が多い。こんな日の魚は、芯に熱がこもりやすい。'],
  ['見られている朝', '顔を覚えられてきた。こちらが長く見た魚を、相手も気にしはじめた。'],
  ['時化の朝', '沖が荒れて、魚は二本きり。誰もが欲しがり、値が上がる。買わずに帰るのも、仲卸の仕事。'],
  ['宵山の朝', '祭りの前の日。魚は四本。仕出し屋は、どうしても腹がいると言う。七日の締めくくり。'],
];
export const TRICK: Record<Trick, [name: string, sign: string, text: string]> = { ice: ['氷の効いた尾', '尾まで氷がよく効いている', '冷えた尾は、色がよく見える。芯が焼けていても、尾は赤いまま'], soft: ['日のたった腹', '揚がって三日', '身がゆるんで、腹が厚く見える。脂の厚みではない'], patch: ['旋網のまだら焼け', '旋網の魚', '焼けがまだらに入る。一か所削いで赤くても、ほかが白いことがある'] };
/** 損や得の訳を、一行の言葉に */
export function reason(l: Line): [head: string, text: string] {
  const k = l.key ? KEY[l.key] : '', good = l.yen >= 0; if (good && l.cause === 'hand') return l.hid ? ['焼けを黙って売った', '店が知らずに払った分。あとで知れるかもしれない。'] : ['売り先がよかった', '店の選び方で増えた分。']; if (good) return [l.cause === 'luck' ? '読みより良かった' : l.cause === 'blind' ? '見ていない所が良かった' : 'うまく運んだ', l.key === 'burn' ? '身焼けは、思っていたより軽かった。' : `${k}が、思っていたより上だった。`];
  if (l.cause === 'tricked') { const t = TRICK[l.at === 'tail' ? 'ice' : l.at === 'belly' ? 'soft' : 'patch']; return ['手がかりに騙された', `${t[0]}。${t[2]}。`]; }
  if (l.cause === 'people') return l.who ? ['人の動きを読み落とした', l.key === 'burn' ? `${WHO[l.who]}が先に降りたのは、要らないからではなく、身焼けに気づいていたから。` : `${WHO[l.who]}が先に降りたのは、脂が足りないと見ていたから。`] : ['読みより高く追った', '自分の読みで引き合う値を越えて、手を上げていた。'];
  if (l.cause === 'hand') return ['切り方と売り先', '包丁の狂いと、売る店の選び方で減った分。'];
  return l.cause === 'blind' ? ['見なかった', `${k}を確かめないまま買った。`] : ['読みの幅の内', `${k}は見ていたが、手がかりのいつもの狂いの分だけ外れた。`];
}
export const heart = (t: number) => ['切れかけ', '冷えている', '並', '温かい', '深い', '身内同然'][Math.min(5, Math.floor(t))]!;
