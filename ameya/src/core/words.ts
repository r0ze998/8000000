/** 客の言葉と便り。京ことばは地元の人の目を通していない。人も店も架空 */
import { blobs, even, share, type Design } from './kumi';
import { traitsOf, type Kind, type Trait } from './taste';

export type Name = 'mitsu' | 'gen' | 'sono' | 'kashiwagi';
export const NAMES: readonly Name[] = ['mitsu', 'gen', 'sono', 'kashiwagi'];
export const WHO: Record<Name, { name: string; who: string; kind: Kind; days: readonly number[]; hi: readonly string[]; buy: readonly string[]; pass: string }> = {
  mitsu: { name: 'みっちゃん', who: '豆腐屋の子', kind: 'child', days: [1, 2, 4, 7], hi: ['おっちゃん、あたらしい飴屋さん？ 十円玉、三つもってきた。', 'きのうの包み紙な、筆箱に入れてん。きょうは何があるの？', '雨やし、学校の子はだれも来えへん。うちだけや。', '弘法さんにも来てたん！ おこづかい、ためてきたで。'], buy: ['わあ、切り口までおんなじや。', 'あした学校で見せるねん。', 'これ舐めながら帰る。', 'いちばん大きいの、ちょうだい！'], pass: 'うーん……もっと、にぎやかなんがええなあ。' },
  gen: { name: '源さん', who: '大工', kind: 'worker', days: [2, 3, 6], hi: ['前の借り手は三月で出ていきよった。あんたはどうや。', '棚が足りんようになったら言いや。板ならある。', 'あした弘法さんやろ。荷は多めに持っていき。'], buy: ['口さみしい時に、ええわ。', '若い衆の分も、もろとこ。', 'うん、ええ色や。'], pass: 'ごちゃごちゃしたんは、性に合わんな。' },
  sono: { name: 'お園さん', who: '踊りの師匠', kind: 'girl', days: [3, 5, 6], hi: ['お弟子さんに配る飴、さがしてますの。', '', '今日は、春らしいのが並んでますやろか。'], buy: ['まあ、かいらしいこと。', '', '袂に入れとくのに、ちょうどよろしい。'], pass: 'もう少し、やさしい色がよろしおすな。' },
  kashiwagi: { name: '柏木さん', who: '写真館の主人', kind: 'elder', days: [4, 7], hi: ['雨の日は客が来ん。飴でも眺めさせてもらうよ。', 'ほう、店が二つになったようなものだね。'], buy: ['白がきれいに残っている。写真にしたいね。', '同じ顔が、いくつも並ぶ。たいしたものだ。'], pass: '見事だが、私には少しにぎやかすぎる。' },
};
/** 顔なじみの、その日のひとこと */
export const hiOf = (w: Name, day: number) => WHO[w].hi[WHO[w].days.indexOf(day)] ?? '';
/** 買った時と、戻した時の一言。戻した時は、何が足りなかったかが分かる */
export const GLAD: Record<Kind, readonly string[]> = { child: ['これにする！', '口の中で、どんな味かな。'], girl: ['かわいい。お土産にしよ。', '食べるのが惜しいわ。'], worker: ['おう、これもろとくわ。', '休みの時に配るわ。'], elder: ['これは、ええ色合いですな。', '孫にやりましょ。'], student: ['下宿で、ちびちび食べます。', '勉強の供に一袋。'], traveler: ['京都へ来た甲斐があった。', '家の者に見せてやろう。'] };
export const WANT: Record<Trait, string> = { warm: '赤いのか黄色いの、ないかなあ。', cool: 'もっと涼しい色やったらなあ。', sweet: '桃色のがあったら、ほしいわ。', pale: '白いところが、もう少しあれば。', vivid: 'もっと色がいっぱいのが、ええなあ。', calm: '少し、ごちゃっとしてるな。', round: 'まあるくそろった柄はないですか。', face: 'お顔の飴、ないのん？' };
export const LIKE: Record<Trait, string> = { warm: 'ええ色やなあ。明るうて。', cool: '涼しそうで、ええな。', sweet: '桃色が、かいらしい。', pale: '白が残ってるのが、上品や。', vivid: '色がいっぱいや！', calm: 'すっきりしてるのが、ええ。', round: 'まあるくそろって、きれいやなあ。', face: 'わあ、笑ってる。' };
export const DEAR = ['ええ柄やけど、ちょっと高いなあ。', 'お財布と相談して、また来ます。', 'もう少し安かったらなあ。'];
export const TIRED = ['この柄、このごろよう見るなあ。', 'ほかの柄は、ないんやろか。'];
export const ROUGH = ['柄が、ちょっと流れてるなあ。', '粒が、ふぞろいやね。'];
export const EMPTY = ['あれ、もう売り切れか。', '棚が空っぽや。また来ます。'];
export const HUM = ['今日は、見るだけ。', 'また今度にします。'];

/** 朝の便り */
export const LETTER: readonly { title: string; body: string }[] = [
  { title: '四月十五日', body: '路地の小さな店を借りた。銅の鍋が一つ、瓶が三つ。まずは手本の柄を一鍋。色を替えるだけでも、うちの飴になる。' },
  { title: '四月十六日', body: '店の前を、学校へ行く子が通る。昨日の残りも並べられる。値は三段。高くすれば儲かるが、戻す人も増える。' },
  { title: '四月十七日', body: '隣が鍋を一つ貸してくれた。今日からは一日に二鍋。夜には、材料屋が先の月の分を集めに来る。' },
  { title: '四月十八日', body: '朝から雨。路地の人通りは細い。二度よく出来た柄は「定番」になる。定番なら、手を止めずに作っておける。' },
  { title: '四月十九日', body: 'お園さんから文が届いた。弘法さんの日に、踊りの会があるという。' },
  { title: '四月二十日', body: '明日は弘法さん。東寺の境内に屋台を出す。一日で、いつもの三日分の人が来る。今日は三鍋まで作れる。瓶が余れば、明日へ持っていける。' },
  { title: '四月二十一日', body: '弘法さん。夜明け前に荷を運んだ。今日は鍋は使えない。持ってきた飴を、売り切りたい。夜には家賃の払いがある。' },
];
export const SKY = ['晴れ', '晴れ', '曇り', '雨', '晴れ', '曇り', '晴れ'] as const;

/* ---- お園さんの注文。三つの言葉は、どれもいろいろな柄で満たせる ---- */
export interface Ask { id: number; text: readonly [string, string, string]; plain: readonly [string, string, string]; test: (d: Design) => [boolean, boolean, boolean]; good: string; soso: string }
export const ASKS: readonly Ask[] = [
  { id: 0, text: ['春の川みたいに、水の色が流れて', 'どこかに花びらが浮いていて', '舞うた時みたいに、左右がそろうてるもの'], plain: ['青をたっぷり', '桃を少し', '左右がそろう'], test: (d) => [share(d, 'blue') >= 0.18, share(d, 'pink') >= 0.03 && share(d, 'pink') < 0.3, even(d) > 0.9], good: '川に花が流れてますな。会の人らが、袖で隠して眺めますやろ。', soso: 'おおきに。これはこれで、春らしい飴どすな。' },
  { id: 1, text: ['扇を開いたように、まん中から広がって', '紅が、ほんの少し効いていて', '白い間が、たっぷりあるもの'], plain: ['ぐるりとそろう', '赤を少しだけ', '白を広く残す'], test: (d) => [traitsOf(d).round > 0.5, share(d, 'red') >= 0.02 && share(d, 'red') < 0.25, share(d, 'white') >= 0.4], good: '開いた扇そのものどす。見た人が、みな欲しがらはるわ。', soso: 'おおきに。手ぇの込んだお仕事どすな。' },
  { id: 2, text: ['若い子ぉらの会やさかい、色とりどりで', '笑うたお顔が、こっちを見ていて', '縁は、きりっと赤いもの'], plain: ['色を四つより多く', '黒い目が二つ', '外側が赤'], test: (d) => [new Set(d.cells).size >= 5, blobs(d, 'black') === 2, d.rim === 'red'], good: 'まあ、笑うてる。みんな、食べられへん言うて困りますわ。', soso: 'おおきに。若い子ぉらが、よろこびますやろ。' },
];
