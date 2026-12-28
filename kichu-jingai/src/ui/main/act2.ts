import type { CaseFile, GameState, PersonId, Statement } from '../../engine';
import type { Line } from '../bits';
import type { Said } from '../acts';
import type { Beat } from '../story';
import type { Expr } from '../portraits';
import { ambience, setMusic, sfx } from '../audio';
import { L } from '../lang';

/**
 * 試作の二幕の終わり。「隣の子を疑い、それを本人に言うか」。
 *
 * 論戦のあと、三つの告白と拾った札だけを並べる。どれに裏がないかは、語りも、ひなも言わない。
 * 人間を疑えば、本人が証しを見せて怒る。ひなを疑っても、正しかったとは言わない。
 * そのあと、ひなが訊く。「誰だと思う？」。返事は、告発と、最後の問いの前に返ってくる。
 *
 * 書くときの約束：
 * - ひなの台詞は、初見では「疑われた孫」、二度目には「見つけてほしかった機械」として読めること
 * - ひなは総一を名前で呼ばない。「あの人」と言う（「お父さん」は告発のあとまで取っておく）
 * - ここでは、青い光も、画面の乱れも使わない。疑いが正しかったと、絵で教えないため
 */
const T = (c: CaseFile) => c.slots[c.deathSlot]!;

/** 二幕の論戦から、ひなの嘘を抜いて、頁のほうへ回す。代わりに、嘘に聞こえる本当の話を置く */
export function recast2(c: CaseFile): CaseFile {
  const r = c.rounds[1]!, cover = r.statements.find((s) => s.lie === 'aiCover')!;
  const truth: Statement = {
    id: 'n3h', speaker: 'hina', lie: null, claim: { t: 'say' },
    text: L('昨夜のじいじ？　[[いっぱい、しゃべってくれた]]よ', 'Gramps, last night? [[He talked to me a whole lot]].'),
    near: { 'slip-voice': L('声は、出なかった。だが、話せなかったとは、かぎらない。', 'He had no voice. That does not mean he had nothing to say.') },
    more: { text: L('声じゃなくて、字でね。……手、震えててさ。最後のほう、読めなかったけど', 'Not out loud. On paper. ...His hand was shaking, though. By the end I couldn’t read it.') },
  };
  return { ...c, loose: [cover], rounds: c.rounds.map((x, i) => (i === 1 ? { ...r, sift: ['renji', 'hisako', 'hina'], statements: r.statements.map((s) => (s === cover ? truth : s)) } : x)) };
}

const say = (who: PersonId, expr: Expr, text: string): Line => ({ who, expr, text });
export const ending2: Line[] = [
  say('makabe', 'normal', L('……告白は、出そろいました。ですが、証しは、別の話です', '...The confessions are in. Evidence is another matter.')),
  say('chiyo', 'normal', L('口では、なんとでも言えるからねえ。……恥だって、借りてこられるさ', 'People can say anything, can’t they. ...Even shame can be borrowed.')),
  say('haitani', 'normal', L('お調べになるのでしたら、お静かに。……どなたも、一度は、泣いておられます', 'If you mean to look into it, please be gentle. ...Each of them has already wept once.')),
];

// ================================================================ 三つの告白

export interface Confession { who: PersonId; expr: Expr; text: string; proof: string }
export const confessions = (c: CaseFile): Confession[] => [
  { who: 'renji', expr: 'shaken', proof: 'sight-renji', text: L(`${T(c)}は、車庫。取り立て屋に、土下座してた`, `At ${T(c)} I was in the garage, on my knees in front of the debt collectors.`) },
  { who: 'hisako', expr: 'normal', proof: 'sight-hisako', text: L(`${T(c)}は、庭。庭師の彼と、会っておりました`, `At ${T(c)} I was in the garden, meeting the gardener.`) },
  { who: 'hina', expr: 'normal', proof: '', text: L(`${T(c)}は、台所。退学の通知、燃やしてた`, `At ${T(c)} I was in the kitchen, burning the letter that expelled me.`) },
];

const close = (who: PersonId, expr: Expr, z = 1.06): Pick<Beat, 'place' | 'face' | 'tint' | 'cam'> => ({ place: 'close', face: { who, expr }, ...(who === 'hina' ? { tint: 'warm' as const } : {}), cam: { z, x: 50, y: 40 } });
const hush = () => { setMusic('off'); ambience('rain', 0.2); };

/** 疑いを、本人に小声で訊く。取引で伏せた罪もあるので、ほかの誰にも聞かせない */
const ASIDE: Partial<Record<PersonId, (c: CaseFile) => Beat[]>> = {
  renji: (c) => [
    { place: 'black', k: 'cap', text: L('蓮司の隣にしゃがんで、小声で訊いた。本当に、車庫にいたのか、と。', 'You crouch beside Renji and ask, in a low voice, “Were you really in the garage?”'), on: hush },
    { ...close('renji', 'shaken'), k: 'say', who: 'renji', bare: true, lead: 500, text: L('……あんたも、それ、言うのかよ', '...Not you too.') },
    { ...close('renji', 'angry', 1.2), k: 'say', who: 'renji', bare: true, text: L(`見ろよ、日付印。${T(c)}。……俺の血の下から、出てきたやつだ`, `Look at the date stamp. ${T(c)}. ...It came out from under my own blood.`), on: sfx.card },
    { ...close('renji', 'normal', 1.1), k: 'say', who: 'renji', bare: true, lead: 500, text: L('いいけどさ。疑われんの、慣れてるし。……あんたに言われんのは、慣れてねえけど', 'Whatever. I’m used to being doubted. ...Just not by you.') },
  ],
  hisako: () => [
    { place: 'black', k: 'cap', text: L('縁側に出た緋沙子を追って、小声で訊いた。本当に、庭にいたのか、と。', 'You follow Hisako out to the veranda and ask, in a low voice, “Were you really in the garden?”'), on: hush },
    { ...close('hisako', 'smirk'), k: 'say', who: 'hisako', bare: true, lead: 500, text: L('まあ。……それを、わたくしに、もう一度言わせますの', 'My. ...You would make me say it all over again?') },
    { ...close('hisako', 'angry', 1.2), k: 'say', who: 'hisako', bare: true, text: L('傘は、二つ。柱には、わたくしの香り。……お持ちの札に、書いてございますわ', 'Two umbrellas. My scent on the pillar. ...It is written on the card in your hand.'), on: sfx.card },
    { ...close('hisako', 'normal', 1.1), k: 'say', who: 'hisako', bare: true, lead: 500, text: L('夫の通夜で、あれだけの恥をさらしましたのに。……まだ、足りませんでしたのね', 'I bared a shame like that at my own husband’s wake. ...And still it was not enough.') },
  ],
  hina: () => [
    { place: 'black', k: 'cap', text: L('隣のひなに、小声で訊いた。台所にいた証しは、何か、残っていないか、と。', 'You turn to Hina, beside you, and ask in a low voice, “Is there anything left to show you were in the kitchen?”'), on: hush },
    { ...close('hina', 'shaken'), k: 'say', who: 'hina', bare: true, lead: 500, text: L('……え。いたし。台所で、燃やしたし', '...Huh? I was there. I was in the kitchen. I burned it.') },
    { k: 'cap', cam: { z: 1.16, x: 50, y: 40, ms: 6000 }, text: L('ひなは、袖の中を探した。鞄の中も。……何も、出てこなかった。', 'Hina felt inside her sleeves, then her bag. ...Nothing came out.') },
    { ...close('hina', 'normal', 1.2), k: 'say', who: 'hina', bare: true, lead: 700, text: L('退学は、ほんとだよ。……ほんとに、あったことだよ', 'The expulsion’s real. ...It really happened.') },
  ],
};
export const aside = (c: CaseFile, who: PersonId): Beat[] => ASIDE[who]!(c);

// ================================================================ 誰だと思う？

const CALL: Record<PersonId, string> = {
  soichi: L('あの人', 'Him'), hisako: L('緋沙子さん', 'Hisako'), renji: L('蓮司おじ', 'Uncle Renji'), chiyo: L('千代ばあ', 'Auntie Chiyo'),
  hina: L('うち', 'Me'), makabe: L('真壁さん', 'Makabe'), haitani: L('灰谷さん', 'Haitani'),
};
export type Reply = NonNullable<Said['hina']>;
/** 返事の中身は、口にした言葉と、頁に書いたことの両方で決まる。疑っていながら、そう言わなければ嘘になる */
export const reply = (picked: PersonId | null, said: 'you' | 'unsure' | 'other'): Reply =>
  said === 'you' ? 'you' : picked === 'hina' ? (said === 'other' ? 'blame' : 'hid') : said === 'other' ? 'guess' : 'unsure';

const h = (expr: Expr, text: string, more: Partial<Extract<Beat, { k: 'say' }>> = {}): Beat => ({ ...close('hina', expr, 1.14), k: 'say', who: 'hina', bare: true, text, ...more });
const ANSWER: Record<Reply, (x: string) => Beat[]> = {
  you: () => [
    h('normal', L('…………そっか', '......Okay.'), { lead: 900, slow: L(150, 80) }),
    h('normal', L('ちゃんと、見ててくれたんだ', 'So you really were watching me.')),
    h('smirk', L('じゃ、うち、向こう座るね。……疑ってる人の隣って、座りにくいでしょ', 'I’ll go sit over there, then. ...It’s kinda awkward, right? Sitting next to someone you suspect.'), { lead: 500 }),
  ],
  hid: () => [
    h('normal', L('……ふうん。分かんない、か', '...Huh. You don’t know.'), { lead: 700 }),
    h('smirk', L('嘘、下手だね', 'You’re a bad liar.'), { lead: 500 }),
    h('normal', L('いいよ。……それ、やさしいほうのやつでしょ', 'It’s okay. ...That was the kind sort of lie, wasn’t it?'), { lead: 400 }),
  ],
  unsure: () => [
    h('normal', L('そっか。……うちも', 'Yeah. ...Me neither.'), { lead: 700 }),
    h('smirk', L('決めつけないんだね。……そういうの、なんか、楽', 'You don’t just decide things about people. ...That’s, like, a relief.'), { lead: 400 }),
  ],
  blame: (x) => [
    h('normal', L(`${x}、ね。……ふうん`, `${x}, huh. ...Okay.`), { lead: 600 }),
    h('smirk', L('今、いっこ、間があったよ', 'You paused, just then.'), { lead: 700 }),
    h('normal', L('……いいよ。聞かなかったことにしとく', '...It’s fine. I’ll pretend I didn’t hear it.'), { lead: 400 }),
  ],
  guess: (x) => [
    h('normal', L(`${x}、か`, `${x}, huh.`), { lead: 600 }),
    h('normal', L('理由、訊いていい？　……ううん、やっぱ、いい', 'Can I ask why? ...No. Never mind.')),
    h('smirk', L('当たってたら、さみしいし。……外れてても、さみしいけど', 'I’d be sad if you were right. ...I’d be sad if you were wrong, too.'), { lead: 400 }),
  ],
};
export const answered = (r: Reply, named?: PersonId): Beat[] => ANSWER[r](named ? CALL[named] : '');

/** 頁を閉じたあと、ひなが訊く。ほかの誰か、を選んだときの続きは、名前を選んでから */
export const question2 = (picked: PersonId | null): Beat[] => [
  ...(picked === 'hina' ? [] : [
    { place: 'black', k: 'cap', text: L('頁を閉じると、袖を引かれた。', 'As you close the Ledger, someone tugs at your sleeve.'), on: () => { hush(); sfx.lean(); } },
    h('smirk', L('決めなかったんだ。……見えちゃった', 'You didn’t pick anyone. ...I kinda saw.')),
  ] satisfies Beat[]),
  h('normal', L('……ねえ', '...Hey.'), { lead: 900 }),
  h('normal', L('誰だと思う？', 'Who do you think it is?'), { lead: 500, slow: L(170, 85), cam: { z: 1.26, x: 50, y: 40, ms: 9000 }, on: sfx.heart }),
  { k: 'choose', id: 'ask', q: L('隣の、ひなに答える', 'Answer Hina, beside you'), options: [
    { label: L('お前だと、思ってる', 'I think it’s you'), value: 'you', then: answered('you') },
    { label: L('まだ、分からない', 'I don’t know yet'), value: 'unsure', then: answered(reply(picked, 'unsure')) },
    { label: L('ほかの、誰かだ', 'Someone else'), value: 'other', then: [{ k: 'hold', ms: 500 }] },
  ] },
];

// ================================================================ 返ってくる

const X = (said: Said) => (said.named ? CALL[said.named] : '');
/** 指を差された、ひなの一言。訊かれたときに、なんと答えたか */
export const pointedEcho = (said: Said): { who: 'hina'; expr: Expr; text: string }[] => {
  const t: Partial<Record<Reply, string>> = {
    you: L('……うん。知ってた。あのとき、ちゃんと言ってくれたもんね', '...Yeah. I knew. You told me, back then.'),
    hid: L('やっぱり。……「分からない」って言ったとき、まばたき、二回、多かったよ', 'I knew it. ...When you said you didn’t know, you blinked two extra times.'),
    unsure: L('「分からない」って、言ってたのに。……決めたんだね', 'You said you didn’t know. ...So you’ve decided.'),
    blame: L(`${X(said)}って、言ってたのに。……ほんとは、あのときから、うちだったんでしょ`, said.named === 'soichi' ? 'You said it was him. ...But it was me, wasn’t it? Even back then.' : `You said it was ${X(said)}. ...But it was me, wasn’t it? Even back then.`),
    guess: L(`${X(said)}じゃ、なくなったんだ。……そっか`, said.named === 'soichi' ? 'So it’s not him anymore. ...Okay.' : `So it’s not ${X(said)} anymore. ...Okay.`),
  };
  return said.hina ? [{ who: 'hina', expr: 'normal', text: t[said.hina]! }] : [];
};

/** 引導の前。最後の問いの、ひとつ手前で */
export const lastEcho = (said: Said): Beat[] => {
  const b = (text: string): Beat => ({ k: 'say', who: 'hina', expr: 'blank', text });
  const t: Record<Reply, () => Beat[]> = {
    you: () => [b(L('「誰だと思う？」って訊いたとき、「お前だ」って、言ってくれたじゃん', 'When I asked who you thought it was, you said it was me.')), b(L('一年いて、あんたが、はじめてだったよ。……うちを、見つけてくれたの', 'I was here a whole year. ...You were the first one to find me.'))],
    hid: () => [b(L('「誰だと思う？」って訊いたとき、「分からない」って、嘘ついてくれたじゃん', 'When I asked who you thought it was, you lied and said you didn’t know.')), b(L('……うちのために嘘ついた人、あんたが、はじめてだった', '...Nobody had ever told a lie for me before.'))],
    unsure: () => [b(L('「誰だと思う？」って訊いたとき、「分からない」って、言ってくれたじゃん', 'When I asked who you thought it was, you said you didn’t know.')), b(L('……うちもね、ずっと、分かんなかったんだ。自分が、どっちなのか', '...I never knew, either. Which one I was.'))],
    blame: () => [b(L('「誰だと思う？」って訊いたとき、ほかの人の名前、言ったじゃん。……ほんとは、分かってたのに', 'When I asked who you thought it was, you gave me someone else’s name. ...But you already knew.')), b(L('なんで、かばうの。……あんたも、あの人も', 'Why do you all cover for me? ...You, and him too.'))],
    guess: () => [b(L('「誰だと思う？」って訊いたとき、ほかの人の名前、言ったじゃん', 'When I asked who you thought it was, you gave me someone else’s name.')), b(L('ほっとしたんだ、あのとき。……いま思い出すと、あれが、いちばん、いや', 'I was relieved, back then. ...Looking back, that’s the part I hate the most.'))],
  };
  return said.hina ? t[said.hina]() : [];
};

/** 疑われた者は、三幕でその話をする */
export const grudge = (g: GameState, p: PersonId): string | undefined => (g.act !== 2 || !g.asked.includes(p) ? undefined : ({
  renji: L('さっきは、悪かった。……疑われんのがさ、一晩で二度目だと、さすがに効くわ。……次は、信じろよ', 'Sorry about earlier. ...Getting suspected twice in one night, that stings. ...Trust me next time, okay?'),
  hisako: L('先ほどの、庭のこと。……あの人は、一度も訊きませんでしたの。訊いてくださったのは、あなただけですわ', 'About the garden, earlier. ...He never once asked me. You are the only one who ever has.'),
} as Partial<Record<PersonId, string>>)[p]);
