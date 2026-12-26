/**
 * 納めた品の、その後。使われた品は、いつか店へ顔を見せに来る。
 * 継ぎが甘ければ口を開け、銀は燻み、よう使われた品は角が取れる。
 */
import { LIFTS } from './route';
import type { ClientId, Flaw, L, Sent } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
export type Worn = 'open' | 'tarnish' | 'use';
/** 帰ってくるまでの、店の日数 */
export const BACK_AFTER = 3;
export const wornOf = (c: Pick<Sent, 'flaws' | 'finish' | 'grade'>): Worn => (c.flaws.some((f: Flaw) => LIFTS.has(f)) || c.grade === 'C' ? 'open' : c.finish === 'silver' ? 'tarnish' : 'use');
/** 燻んだ銀を、磨いてほしい人と、そのままにしたい人 */
const BRIGHT: ReadonlySet<ClientId> = new Set(['okami', 'whitlock', 'laurent']);
export const wantsBright = (c: ClientId) => BRIGHT.has(c);

interface Talk { /** 継ぎが浮いた */ open: L; /** 銀が燻んだ */ tarnish: L; /** よう使われた */ use: L; /** 望みに合ったとき */ glad: L; /** 合わなかったとき */ sorry: L }
export const HOME: Record<ClientId, Talk> = {
  osumi: {
    open: l('預かってきました。毎日使てはったら、継ぎ目が、ちょっと浮いてきたんですって。怒ってはらへんよ。', 'I brought it back for them. With daily use the seam has lifted a little. They are not angry.'),
    tarnish: l('見てください。銀が、おばあちゃんの簪みたいな色になって。お客さん、これが好きや、て言うてはりました。', "Look. The silver has gone the colour of Grandmother's hairpin. They said they like it."),
    use: l('毎朝、お味噌汁の横に並んでるんですって。見せに行っといで、て言われて。', 'It sits beside the miso soup every morning, they say. They told me to go and show you.'),
    glad: l('よかった。ちゃんと、分かってくれてはった。', 'Good. You understood.'), sorry: l('……うん、きれいやけど。前の色も、好きやったな。', '...Yes, it is lovely. I did like the colour before, though.'),
  },
  soan: {
    open: l('継ぎ目が、わずかに口を開けましてな。湯を注ぐと、泣くのです。', 'The seam has opened a little. When I pour hot water, it weeps.'),
    tarnish: l('銀が、ようやく黙りました。良い頃合いと思うて、お目にかけに。', 'The silver has fallen silent at last. I thought the moment right to show you.'),
    use: l('夜咄に使いました。客が帰ったあとも、しばらく掌に残っておりましたな。', 'I used it at a winter-night gathering. It stayed in my palm after the guests had gone.'),
    glad: l('結構。急がぬ手をしておられる。', 'Splendid. Yours is a hand that does not hurry.'), sorry: l('ほう。……また、一から黙ってもらいましょう。', 'My. ...Then it must learn silence all over again.'),
  },
  okami: {
    open: l('お客様の前で、継ぎ目がぽろっと……。いえ、笑うてくれはりましたけど。', 'In front of a guest, the seam came away a little... Oh, they laughed about it.'),
    tarnish: l('銀が、えらい落ち着かはって。お座敷が暗おすさかい、見えしませんのん。', 'The silver has grown so very composed. Our rooms are dim, you see, and one cannot find it.'),
    use: l('毎晩、お座敷に出てもろてます。働きもんどすえ。', 'It comes out for our guests every night. Such a hard worker.'),
    glad: l('まあ、これでまた、お客様の前に出られます。', 'My, now it can face our guests again.'), sorry: l('……へえ。ええ色どすなあ。お座敷には、別のんを出しときます。', '...I see. Such a fine colour. I shall put out another one for the guests.'),
  },
  whitlock: {
    open: l('船の揺れで、線が開いてしまった。友人に見せる前でよかった。', 'The line opened with the rolling of the ship. Thank heaven it was before my friends saw it.'),
    tarnish: l('光が消えた。友人は、最初から黒かったのだろうと言う。', 'The light has gone. My friends say it must always have been black.'),
    use: l('毎日コーヒーを飲んでいる。友人たちは、まだ信じない。', 'I drink my coffee from it daily. My friends still do not believe me.'),
    glad: l('これだ。この光を、見せたかったんだ。', 'That is it. That is the light I wanted to show them.'), sorry: l('なるほど、これが日本の時間か。……説明が、長くなるな。', 'I see, so this is Japanese time. ...It will take a long explanation.'),
  },
  jakuen: {
    open: l('仏さんの前で、継ぎが緩みましてな。お供えに、線香の灰が落ちましたわ。', 'The mend came loose before the altar. Ash from the incense fell in the offering.'),
    tarnish: l('線香の煙で、よう燻りましたわ。仏さんも、このほうが落ち着く、と。', 'The incense smoke has darkened it well. The Buddha says it is more restful this way.'),
    use: l('朝のお勤めに、毎日出しております。撫でる人があって、角が取れてきました。', 'It is out for the morning service every day. People stroke it, and the edges are softening.'),
    glad: l('これも縁、ですな。', 'This, too, is fate.'), sorry: l('ぴかぴかや。……拝むほうが、眩しい。', 'How it shines. ...It is the worshippers who have to squint.'),
  },
  kuramochi: {
    open: l('継ぎが開いたぞ。急いだな。漆は、待てん奴には付いてこん。', 'The mend has opened. You hurried. Urushi does not follow people who cannot wait.'),
    tarnish: l('ええ具合に燻ってきたやろ。これで値が上がる。見せに来ただけや。', 'Coming along nicely, this dark. The price goes up for it. I only came to show you.'),
    use: l('売らんと、うちで使うてる。……商売人としては、失格やな。', 'I kept it. We use it at home. ...A poor way to run a business.'),
    glad: l('分かってるな。', 'You understand.'), sorry: l('……磨いたな。十年が、布に付いて行ってしもた。', '...You polished it. Ten years went off on the cloth.'),
  },
  mio: {
    open: l('継ぎ目、浮いてきちゃったんです。友達は「それも味や」て言うけど、味で済む話ですか？', 'The seam is lifting. My friend says that is part of its charm. Is it, though?'),
    tarnish: l('銀って、育つんですね！　写生しときたくて、持ってきました。', 'So silver grows! I brought it because I wanted to sketch it.'),
    use: l('毎日ご飯よそってます。縁が、口に馴染んできたんですって。', 'They eat rice from it daily. The rim has started to fit the lip, they say.'),
    glad: l('やっぱり、ここに持ってきてよかった。', 'I knew I should bring it here.'), sorry: l('あ、ぴかぴか。……さっきの色、描いとけばよかった。', 'Oh, shiny. ...I should have sketched it first.'),
  },
  laurent: {
    open: l('照明の熱で、継ぎ目が浮いた。客は演出だと思っているが。', 'The heat of the lamps has lifted the seam. The visitors think it is deliberate.'),
    tarnish: l('線が、壁の影と見分けられなくなった。輪郭を返してほしい。', 'I can no longer tell the line from the shadow on the wall. Give me back the outline.'),
    use: l('展示が終わっても、机に置いている。手が、勝手に触りに行く。', 'The show is over, and it is still on my desk. My hand goes to it by itself.'),
    glad: l('完璧だ。', 'Perfect.'), sorry: l('沈黙が、少し深すぎる。', 'The silence is a little too deep.'),
  },
  matsui: { open: l('少し、浮いてきたようで。', 'It seems to have lifted a little.'), tarnish: l('色が、変わってまいりました。', 'The colour has changed.'), use: l('変わりなく、使うております。', 'We use it as ever.'), glad: l('お世話さまでした。', 'Thank you for your work.'), sorry: l('……そうですか。', '...I see.') },
};
/** 直しが浮いたまま、手当てを断られたとき */
export const UNMENDED: L = l('……そうですか。ほな、しもときます。', '...I see. Then I shall put it away.');

/* ---- 蔵 ---- */
/** 蔵に残した数で開く、店の格 */
export const VAULT_STEPS: readonly { at: number; name: L; note: L }[] = [
  { at: 1, name: l('店の一点目', 'The First Piece'), note: l('ここから、店の歴史が始まる', 'The history of the shop starts here') },
  { at: 3, name: l('見せてもらえる店', 'A Shop Worth a Visit'), note: l('蔵の品を見に来る人がいて、夕方の客が1人増える', 'People come to see the storehouse: one more evening visitor') },
  { at: 6, name: l('任せられる店', 'A Shop to Trust'), note: l('仕事が並んでいるので、修理代が1割上がる', 'Your work speaks for itself: repair fees rise by a tenth') },
  { at: 9, name: l('名品の集まる店', 'Where Fine Things Gather'), note: l('名のある品の話が、よう舞い込む', 'Word of celebrated pieces reaches you more often') },
  { at: 14, name: l('蔵の修理屋', 'Kura Repair Shop'), note: l('形がすべて揃う。直した仕事だけで、蔵がいっぱいになった', 'Every form is here. The storehouse is full of nothing but your own mending') },
];
export const vaultRank = (n: number) => VAULT_STEPS.filter((v) => n >= v.at).length;

