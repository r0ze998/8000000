/** 宵山の夜。縁と直し方から、町で見るものと、訪ねてくる人を決める */
import { CASES } from './story';
import { turnOf } from './turns';
import { backOf } from './grace';
import { heirPages } from './heirloom';
import type { CaseId, ClientId, Grace, Heir, L, Way } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
export type Scene = 'street' | 'hoko' | 'screen' | 'letter' | 'shop';
export interface Page { scene: Scene; who?: ClientId; text: L; /** 先代の茶碗を出した夜 */ bowl?: boolean }
const NIGHT = {
  open: l('日が落ちて、駒形提灯に灯が入った。鉾の上から、コンチキチンが降ってくる。旧家は格子を外し、通りから座敷が丸ごと見える。', 'The sun is down and the lanterns are lit. Kon-chiki-chin falls from the floats. The old houses have taken off their lattices, and from the street you see straight into the parlours.'),
  hoko: l('近くで見上げる。柱も筋交いも、荒縄だけで締めてある。その上に、織物と金具と漆。ここにも、直しながら伝えてきた手がある。', 'Up close, posts and braces are bound with nothing but straw rope. Above them hang weavings, gilt and lacquer. Here too are hands that mended, and passed it on.'),
  none: l('松居の家の前は、格子が閉まったままだった。中で、誰かが灯りを消した。', "The lattice of the Matsui house was still shut. Inside, someone put out a light."),
  away: l('新町の家々に屏風が並ぶ。どれも、この店の知らない屏風だった。いつか、紹介してもらえる店になろう。', 'Screens stand in house after house along Shinmachi. None of them are known to you. One day, become a shop that people introduce.'),
  under: l('下張りの紙には、こうあった。「七月十九日、町内残らず焼け申し候。屏風のみ、濡れ布団にて守り候。右端の山、焼け落ち候。いつか戻り候折、これを手本にいたすべく候。」', 'The paper beneath read: "On the nineteenth of the seventh month our whole block burned. Only this screen we saved, under wet quilts. The float at the right was lost. Should it ever return, let this be its pattern."'),
  blind: l('破れの奥には、字の書かれた紙が透けていた。何と書いてあったのか、確かめないまま、裏を閉じてしまった。', 'There had been writing on the paper deep in the tear. You closed the back without ever finding out what it said.'),
};
const SCREEN: Partial<Record<Way, readonly [L, L]>> = {
  leaf: [l('松居の座敷で、屏風が金に光っている。人が足を止め、ため息をつく。徳次郎は、一人ずつに頭を下げていた。', 'In the Matsui parlour the screen blazes with gold. People stop and sigh. Tokujiro bows to every one of them.'), l('（ふさ）きれいやなあ、て、みんな言うてくれはる。……うちだけが、知ってたらええことどすな。あの下に、百年前の晩があるて。', '(Fusa) Everyone says how lovely it is. ...It is enough that I know. That under the gold there is a night, a hundred years old.')],
  scar: [l('松居の座敷の屏風には、焦げがそのまま残っている。子どもが指をさした。「なんで焼けてるん？」', 'On the Matsui screen the scorches are still there. A child points. "Why is it burnt?"'), l('（徳次郎）……これはな、百年前の火事や。それでも、焼け残ったんや。……その子に話してるうちに、わし、ビルの判子、よう押さんようになってしもた。', '(Tokujiro) ...This is from the fire, a hundred years ago. But it came through. ...While I was telling that child, I found I could no longer put my seal to the office block.')],
  toned: [l('松居の屏風は、通りからはただ美しい。縁側まで寄った人だけが、箔の下の焦げに気づいて、黙る。', 'From the street the Matsui screen is simply beautiful. Only those who come up to the veranda notice the scorch beneath the leaf, and fall silent.'), l('（徳次郎）表には見せて、寄った人には話す。……家も、そういう残し方があるかもしれまへんな。表だけ残して、中を貸すとか。（ふさ）あんた、ええこと言うやないの。', '(Tokujiro) Show it to the street, and tell those who come close. ...Perhaps a house can be kept that way too. Keep the front, let out the rooms. (Fusa) Now that is a sensible thing to say.')],
};
const CALL: Partial<Record<ClientId, L>> = {
  osumi: l('お揚げさん、炊けました！　お店の前で、みんなに出してるんです。先生も、早よ来てください。', 'The tofu is ready! We are serving everyone in front of the shop. Come quickly.'),
  soan: l('ふらりと寄りました。……鉾の松の音が、よう聞こえますな、この店は。', 'I happened to be passing. ...One hears the pines on the floats so well from this shop.'),
  okami: l('お客様を、おひとりお連れしましてん。「直した人に会いたい」言わはって。', 'I have brought a guest. She said she wished to meet the one who mended it.'),
  mio: l('師匠！　夏休み、ここで働かせてください。お給料は、割れたお茶碗でええです。', 'Master! Let me work here over the summer. You can pay me in broken bowls.'),
  kuramochi: l('……ええ晩やな。売り物の話は、なしや。一杯だけ、付き合え。', '...Fine night. No business. Just have one drink with me.'),
};
const CLOSE = [
  l('灯りを落とすと、囃子だけが残った。蔵の戸は、まだ少し重い。それでも、明日もまた、誰かが割れたものを抱えて来る。', 'With the lamp out, only the hayashi is left. The storehouse door is still heavy. Even so, tomorrow someone will come again, carrying something broken.'),
  l('灯りを落とすと、囃子だけが残った。この町で、店の名を呼んでくれる人が増えた。七月が、ゆっくり終わっていく。', 'With the lamp out, only the hayashi is left. More people in this town now know the shop by name. July draws slowly to its end.'),
  l('灯りを落とす手を、少し待った。表で、知っている声がいくつも笑っている。割れたものが、人を連れてきた。蔵の戸は、開けたままにしておこう。', 'You wait a little before putting out the lamp. Outside, voices you know are laughing. Broken things brought these people here. Tonight, leave the storehouse door open.'),
];
/** 二度目の依頼まで納めた人は、一度目からの成り行きを話す */
const saidBy = (keeps: Parameters<typeof turnOf>[0], who: ClientId): L => { const k = keeps.find((q) => CASES[q.story].client === who && CASES[q.story].needs?.done); return (k && turnOf(keeps, k.story)?.night) ?? CALL[who]!; };
/** 宵山の夜を、ここまでの縁と直し方から組み立てる */
export function yoiyama(s: { bond: Partial<Record<ClientId, number>>; keeps: { story: CaseId; way: Way; grace?: Grace }[]; under: boolean; heir?: Heir }): Page[] {
  const p: Page[] = [{ scene: 'street', text: NIGHT.open }, { scene: 'hoko', text: NIGHT.hoko }], b = s.keeps.find((k) => k.story === 'byobu'), pair = b && SCREEN[b.way];
  if (pair) p.push({ scene: 'screen', text: pair[0] }, { scene: 'letter', text: s.under ? NIGHT.under : NIGHT.blind }, { scene: 'screen', who: 'matsui', text: pair[1] });
  else p.push({ scene: 'street', text: b ? NIGHT.none : NIGHT.away });
  const thanks = backOf('byobu', b?.grace)?.night; if (thanks) p.push({ scene: 'street', text: thanks });
  const near = (Object.keys(CALL) as ClientId[]).filter((c) => (s.bond[c] ?? 0) >= 2); near.forEach((who) => { p.push({ scene: 'shop', who, text: saidBy(s.keeps, who) }); const k = [...s.keeps].reverse().find((q) => CASES[q.story].client === who && backOf(q.story, q.grace)?.night); if (k) p.push({ scene: 'shop', who, text: backOf(k.story, k.grace)!.night! }); });
  if (s.heir) p.push(...heirPages(s.heir));
  p.push({ scene: 'shop', text: CLOSE[near.length >= 3 ? 2 : near.length ? 1 : 0]! });
  return p;
}
