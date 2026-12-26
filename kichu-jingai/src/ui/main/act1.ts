import type { Card, CaseFile, GameState, PersonId, Round, Statement } from '../../engine';
import type { Line } from '../bits';
import type { Expr } from '../portraits';
import { sfx } from '../audio';
import { L } from '../lang';
import { recast2 } from './act2';

/**
 * 試作の一幕。「間違った推理を自分で組み、自分で壊す」。
 *
 * 前半：三つの嘘を剥がす。言葉どうしの食い違いで崩す嘘が、二つある。
 * あいだ：真壁が、本当のことだけを並べて、間違った筋を組む。プレイヤーは見立てを書く。
 * 後半：真壁が「呼び戻した証拠」と読んだ電話の控えで、その筋を覆す。目の前にいる者に、電話はかけない。
 *
 * 書くときの約束：
 * - 真壁は嘘をつかない。間違えるだけ。急ぐのは、早く誰かに決まってほしいから（理由は三幕で分かる）
 * - 嘘を崩す札に、その嘘と同じ部屋の名を書かない。{T} の話にも、昨夜の体験にも、本当の発言を混ぜる
 * - 問い詰めても、真偽は教えない。続きを話すだけ
 * - 玄蔵が声を潰していたことには、触れない（二幕の札）。蓮司が断られたのは「一文字」
 */
const say = (who: PersonId, expr: Expr, text: string, more: Partial<Line> = {}): Line => ({ who, expr, text, ...more });
const nar = (text: string, sound?: () => void): Line => ({ text, ...(sound ? { sound } : {}) });

const word = (id: string, person: PersonId, name: string, text: string): Card => ({ id, kind: 'word', name, text, room: 'butsuma', art: 'gonchi', fact: { t: 'word', person } });
const NOT_YET = L('それも本当だ。だが、まだ足りない。', 'That is true as well. But it is not enough.');
const near = (ja: string, en: string) => `${NOT_YET}${L('', ' ')}${L(ja, en)}`;

/** 試作の事件。一幕と、二幕の終わりを組み替える。三幕は元のまま */
export const recast = (c: CaseFile): CaseFile => recast2(recast1(c));
function recast1(c: CaseFile): CaseFile {
  const T = c.slots[c.deathSlot]!, before = c.slots[1]!;
  const debt = c.cards['sight-renji']!;
  const cards: Record<string, Card> = {
    ...c.cards,
    'sight-renji': { ...debt, full: debt.text, text: L('車庫に八千万の借用書。床に折れた【競馬場のマッチ】。日付印は、血に隠れて読めない。', 'An IOU for 80 million yen, in the garage, beside snapped 【racetrack matches】. Blood hides the date stamp.') },
    'renji-calls': { id: 'renji-calls', kind: 'slip', name: L('電話の控え', 'Call log'), room: 'kyakuma', art: 'renji-calls', fact: { t: 'word', person: 'renji' }, text: L(`${T}、書斎から蓮司の携帯へ三度。一度も、出ていない。`, `${T}: three calls from the study to Renji’s mobile. None was answered.`) },
    'word-haitani': word('word-haitani', 'haitani', L('灰谷の言質', 'Haitani’s words'), L(`「${before}、書斎から蓮司様のお声がいたしました。『頼むよ、親父』と」`, `“At ${before}, I heard Master Renji’s voice from the study. ‘Please, Dad,’ he said.”`)),
    'word-chiyo': word('word-chiyo', 'chiyo', L('千代の言質', 'Chiyo’s words'), L(`「${T}、雨の庭のほうから【白檀の香り】がした」`, `“At ${T}, I smelled 【sandalwood】 from the garden, out in the rain.”`)),
    'word-renji': word('word-renji', 'renji', L('蓮司の言質', 'Renji’s words'), L('「額の傷は、床で打った。自分で、何度も」', '“I cut my forehead on the floor. Did it myself. Over and over.”')),
    'word-body': word('word-body', 'haitani', L('灰谷の言質・傷', 'Haitani: no wounds'), L('「旦那様のお体に、傷はひとつもございません」', '“There was not a single wound on the master’s body.”')),
  };
  const st = (id: string, speaker: PersonId, text: string, more: string | { text: string; gives: string }, rest: Partial<Statement> = {}): Statement =>
    ({ id, speaker, text, claim: { t: 'say' }, lie: null, more: typeof more === 'string' ? { text: more } : more, ...rest });

  const second: Round = {
    title: L('通りすぎた筋', 'Too Neat a Story'),
    lead: L('真壁は、本気でそう信じている。それでも、綻びが二つある。', 'Makabe believes every word. Even so, there are two flaws.'),
    hand: ['sight-renji', 'empty-attic', 'renji-calls', 'word-haitani'],
    statements: [
      st('n2t0', 'makabe', L('まず、蓮司さんには[[八千万の借りがあった]]。動機です', 'First. Renji [[owed eighty million yen]]. That is motive.'), L('事実です。ご本人も、否定なさいません', 'It is a fact. Renji does not deny it.'),
        { near: { 'sight-renji': L('借用書のとおりだ。ここに、綻びはない。', 'It matches the IOU. There is no flaw here.') } }),
      st('n2t1', 'renji', L(`だから違うって！　${T}なら、[[親父は、まだ生きてた]]！`, `I’m telling you, no! At ${T}, [[Dad was still alive]]!`),
        { gives: 'word-renji', text: L('なんで分かるかは……言えねえ。……おい、人の額、じろじろ見んな。床で打ったんだよ。自分で、何度も', 'How do I know? ...I can’t say. ...Hey, quit staring at my forehead. I hit it on the floor. Did it myself. Over and over.') },
        { near: { 'renji-calls': L('電話をかけたのは、生きている玄蔵だ。蓮司の言葉は、合っている。……では、蓮司はどこにいた。', 'It was a living man who made those calls. Renji’s words hold up. ...Then where was Renji?') } }),
      st('n2a', 'makabe', L('借用書に、血がついています。[[先生の血でしょう]]', 'There is blood on the IOU. [[It must be his father’s]].'), L('ほかに、どなたの血だとおっしゃるのですか', 'Whose else would it be?'), {
        lie: 'error', breakers: ['word-renji', 'word-body'],
        near: { 'sight-renji': near('血はついている。誰の血かは、書いていない。', 'There is blood. It doesn’t say whose.'), 'renji-calls': near('電話の話だ。血の話ではない。', 'That is about the calls, not the blood.') },
        next: st('n2b', 'makabe', L(`……血の件は、結構。ですが${T}、[[蓮司さんは先生の前にいた]]`, `...Never mind the blood. At ${T}, [[Renji was face to face with him]].`), L('電話の、その刻です。……遅れてではない。二十二時半ちょうどに、目の前に', 'At the very hour of the calls. ...Not later. At ten thirty exactly, right in front of him.'), {
          lie: 'error', breakers: ['renji-calls'], frees: 'renji',
          near: {
            'sight-renji': near('借りはあった。その刻にどこにいたかは、血の下だ。', 'The debt was real. Where he was at that hour is still under the blood.'),
            'word-haitani': near(`それは${before}の話だ。真壁が言っているのは、${T}。`, `That was ${before}. Makabe is talking about ${T}.`),
            'word-renji': near('床で打った。では、どこの床で。', 'He hit it on the floor. But which floor?'),
            'word-body': near('傷はなかった。だが、蓮司がそこにいなかったことにはならない。', 'There was no wound. That doesn’t mean Renji wasn’t there.'),
          },
        }),
      }),
      st('n2t2', 'haitani', L('旦那様のお顔は、[[眠っておいでのよう]]でございました', 'The master’s face looked [[as if he were asleep]].'),
        { gives: 'word-body', text: L('お体は、わたくしが清めました。傷は、ひとつもございません。……血も、一滴も', 'I washed the body myself. There was not a single wound. ...Not one drop of blood.') }),
      st('n2t3', 'makabe', L(`そして${before}。蓮司さんは金を無心し、[[断られています]]`, `Then, at ${before}, Renji asked for money and [[was turned down]].`), L('会って、断られた。ご本人が、そう認めました', 'They met, and the answer was no. Renji has admitted as much.'),
        { near: { 'word-haitani': L('灰谷が、その声を聞いている。ここに、綻びはない。', 'Haitani heard that very voice. There is no flaw here.') } }),
    ],
  };
  const first: Round = {
    title: c.rounds[0]!.title,
    lead: L(`嘘は三つ。${T}の話をする者が、みな嘘つきとは限らない。`, `Three lies. Not everyone who talks about ${T} is lying.`),
    hand: ['sight-renji', 'empty-attic', 'renji-calls', 'slip-bath'],
    second,
    statements: [
      st('n1t0', 'makabe', L(`${T}ちょうどに、[[書斎の灯が落ちました]]。この目で見ています`, `At exactly ${T}, [[the light in the study went out]]. I saw it with my own eyes.`), L('どこから、ですか。……窓のある部屋から、とだけ。次の方を、どうぞ', 'From where? ...From a room with a window. That is all. Next, please.')),
      st('n1a', 'renji', L('昨夜？　[[親父の顔も見てねえよ]]。なんだよ、その目', 'Last night? [[I never even saw Dad]]. What’s that look for?'), L('見てねえもんは、見てねえって。……しつけえな', 'I didn’t see him, okay? ...Give it a rest.'), {
        lie: 'dodge', breakers: ['word-haitani'],
        near: {
          'sight-renji': near('金に困っていた。会ったかどうかは、書いていない。', 'He needed money. It doesn’t say whether he went to see him.'),
          'renji-calls': near('電話はあった。だが、会った証しにはならない。', 'There were calls. But that doesn’t prove they met.'),
        },
      }),
      st('n1t1', 'chiyo', L(`${T}ねえ。[[雨の音を聞いてた]]よ。ほかに、することもないしねえ`, `${T}, was it? I was [[listening to the rain]]. Not much else to do, is there?`),
        { gives: 'word-chiyo', text: L('……ああ、そうそう。匂いがしたよ。庭のほうから、白檀が。雨の晩に、粋なことさ', '...Ah, that’s right. There was a scent. Sandalwood, from the garden. On a rainy night, too. How stylish.') }),
      st('r1b', 'hisako', L(`${T}でしたら、客間でお酒を。[[一歩も出ておりません]]の`, `At ${T}? I was in the guest room with my sake. [[I never took one step outside]].`), L('雨でしたもの。出たりしたら、着物に焚きしめた白檀が、湿ってしまいますわ', 'In that rain, dear? It would have ruined the sandalwood scent in my kimono.'), {
        claim: { t: 'at', person: 'hisako', slot: c.deathSlot, room: 'kyakuma' }, lie: 'secret', breakers: ['word-chiyo'],
      }),
      st('n1t2', 'haitani', L(`${before}でしたら、[[庭で灯籠の火を落として]]おりました`, `At ${before}, I was [[putting out the garden lanterns]].`),
        { gives: 'word-haitani', text: L('……お庭は、書斎の前でございます。お声が、いたしました。蓮司様の。「頼むよ、親父」と', '...The garden lies just outside the study. I heard a voice. Master Renji’s. “Please, Dad,” he said.') },
        { claim: { t: 'at', person: 'haitani', slot: 1, room: 'garden' } }),
      st('n1t3', 'soichi', L('昨夜の風呂か！　[[氷水だったぞ]]！　この私がだ！', 'Last night’s bath!? [[It was ice water]]! And they let me get in!'), L('悲鳴？　……あんな水に入れば、誰でも声くらい出るだろうが！', 'That scream? ...Anyone would make a noise, getting into water like that!'),
        { near: { 'slip-bath': L('そのとおりだ。湯沸かしは、壊れていた。……総一は、本当のことを言っている。', 'That’s right. The boiler was broken. ...Soichi is telling the truth.') } }),
      st('r1ai', 'hina', L(`${T}？　[[雨の音が、いちばん近いとこ]]。……え、なに、疑ってんの？`, `${T}? [[Where the rain sounds closest]]. ...What, you don’t believe me?`), L('屋根の、すぐ下ってこと。ひとりで古い写真、探してた', 'Like, right under the roof. I was looking for old photos. Alone.'), {
        claim: { t: 'at', person: 'hina', slot: c.deathSlot, room: 'attic' }, lie: 'aiAlibi', breakers: ['empty-attic'],
      }),
    ],
  };
  const a = c.acts[0]!;
  return {
    ...c, recast: true, cards,
    people: { ...c.people, renji: { ...c.people.renji, log: c.people.renji.log.map((r, i) => (i === 1 ? 'study' : r)) } },
    acts: [{ ...a, spots: a.spots.map((s) => (s.kind === 'key' && s.cardId === 'empty-kyakuma' ? { ...s, cardId: 'renji-calls' } : s)) }, ...c.acts.slice(1)],
    rounds: [first, ...c.rounds.slice(1)],
  };
}

/** 試作の一幕の中にいるか */
export const inTrial = (g: GameState) => !!g.case.recast && g.act === 0;

// ================================================================ 論戦

export const opening2: Line[] = [
  say('makabe', 'normal', L('異議があれば、札でどうぞ。推測は、お控えください', 'If you object, show a card. Kindly refrain from guesswork.')),
  say('hina', 'normal', L('……ねえ。ほんとのことだけ並べてもさ、間違った話って、できるよね', '...Hey. You can line up nothing but true things and still get the wrong story, you know.')),
  say('renji', 'shaken', L('……頼むよ。誰か、なんか言ってくれ', '...Please. Somebody say something.')),
];

/** 二度目に問い詰めたときの、ひなの耳打ち。行き詰まった人のためのもの */
export const WHISPER: Record<string, string> = {
  n1a: L('灰谷さん、あの時間、庭にいたんだよね。……なんか、聞いてない？', 'Haitani was in the garden back then, right? ...Bet he heard something.'),
  r1b: L('千代ばあ、鼻いいんだよ。……訊いてみたら？', 'Auntie Chiyo’s got a really good nose. ...Try asking her.'),
  n2a: L('血ってさ、怪我しなきゃ出ないじゃん。……怪我してるの、誰？', 'You don’t bleed unless you’re hurt. ...So who’s hurt?'),
  n2b: L('三回もさ、なんで電話したんだろ。……そこにいる人に？', 'Three calls, though. Why? ...To someone who’s right there?'),
};

const AFTER: Record<string, Line[]> = {
  n1a: [
    say('renji', 'shaken', L('……会ったよ。会いました。二十二時に、書斎で', '...Fine. I saw him. At ten, in the study.')),
    say('renji', 'normal', L('金、貸してくれって。……返事は、一文字だった。「否」ってさ', 'I asked him to lend me money. ...The answer was one word. “No.”')),
    say('makabe', 'normal', L('では、そのあと。二十二時半は、どちらに', 'And after that? Where were you at ten thirty?')),
    say('renji', 'shaken', L('…………言えねえ', '......I can’t say.')),
    nar(L('蓮司は、前髪を下ろして額を隠した。それきり、誰の顔も見なかった。', 'Renji pulled his hair down over his forehead. After that, he would not look anyone in the face.'), sfx.heart),
  ],
  n2a: [
    say('makabe', 'shaken', L('……先生の血では、ない', '...It is not his father’s blood.')),
    say('chiyo', 'smirk', L('ひとつ、外れたねえ。先生', 'That’s one wrong, counsellor.')),
    say('makabe', 'angry', L('……枝葉です。幹は、まだ立っています', '...A twig. The trunk still stands.')),
  ],
};
/** 剥がしたあとの会話。null なら、いつもの文に任せる */
export function aftermath(g: GameState, st: Statement): Line[] | null {
  if (!inTrial(g)) return null;
  if (st.id !== 'n2b') return AFTER[st.id] ?? null;
  const T = g.case.slots[g.case.deathSlot]!;
  return [
    say('renji', 'shaken', L('……親父から、かかってきてた。……出なかったんだよ。三回とも', '...Dad kept calling. ...I didn’t pick up. Not once.')),
    say('renji', 'normal', L('車庫にいた。取り立て屋の前で、土下座してた。八千万、待ってくれって。……額が、割れるまで', 'I was in the garage. On my knees in front of the debt collectors, begging for more time on eighty million. ...Until my forehead split open.')),
    nar(L(`蓮司が、あなたの手の借用書を、袖でそっとぬぐった。血の下に、${T}の日付印。……見えたのは、あなただけだった。`, `With a sleeve, Renji gently wiped the IOU in your hand. Beneath the blood was the date stamp: ${T}. ...No one saw it but you.`), sfx.card),
    say('soichi', 'shaken', L('……なぜ、言わなかった。殺したと、思われてまで', '...Why didn’t you say so? You let us think you’d killed him.')),
    say('renji', 'normal', L('言えるかよ。……「親父が死んだら返せます」って、言っちまったんだ。その、最中に', 'How could I? ...I told them, “When my dad dies, I’ll pay you back.” Right then. While it was happening.')),
  ];
}
export const DENY: Partial<Record<string, string>> = { n2b: L('却下！　却下です！　三度かけた、だから来た！　それで、筋は通る！', 'Overruled! Overruled! Three calls, so he came! It all fits!') };
/** 木魚問答の、言い逃れと折れ方 */
export const EXCUSE: Partial<Record<string, { words: string[]; fold: string }>> = {
  n2b: {
    words: [L('却下！', 'Overruled!'), L('推測です！', 'Speculation!'), L('状況証拠です！', 'Circumstantial!'), L('来たはずです！', 'He must have!'), L('念のためです！', 'Just to be sure!'), L('癖でしょう！', 'Force of habit!'), L('では誰が！', 'Then who!?'), L('却下……！', 'Over...ruled!')],
    fold: L('……三度。三度、かけている。……目の前にいる者に、電話は、かけない', '...Three times. He called three times. ...No one telephones a man who is standing in front of him.'),
  },
};

/** 論戦の終わり。後半では、最初に書いた見立てが返ってくる */
export function ending(g: GameState): Line[] {
  if (!g.half) return [say('makabe', 'normal', L('……よろしい。材料は、出そろいました', '...Very well. We have everything we need.'))];
  const who = g.guesses[0]?.who;
  return [
    say('makabe', 'normal', L('……訂正します。私の整理は、間違っていました', '...I stand corrected. My summary was wrong.')),
    say('makabe', 'shaken', L('急いだのです。……早く、誰かに、決まってほしかった', 'I was in a hurry. ...I wanted it to be somebody. Anybody. Soon.')),
    say('renji', 'normal', who === 'renji' ? L('……あんたも、書いたんだろ。香典帳に、俺の名前。いいよ。俺でも、そう書く', '...You put my name in the Ledger too, didn’t you? It’s okay. I’d have written it myself.')
      : who ? L('あんた、俺の名前、書かなかったのか。……みんな、俺だって顔してたのに', 'You didn’t write my name? ...Everyone else had it all over their faces.')
        : L('あんた、名前んとこ、空けといたのか。……そっか。空けといて、くれたのか', 'You left the name blank? ...Huh. You left it blank for me.')),
    say('chiyo', 'normal', L('……傷もない。血もない。じゃあ兄さんは、どうやって死んだんだい', '...No wound. No blood. Then how did my brother die?')),
    say('hina', 'smirk', L('罪があったら、人間なんでしょ？　……じゃ、蓮司おじはシロ。ついでに、うちもシロってことで', 'A sin means you’re human, right? ...So Renji’s in the clear. And, y’know, me too.')),
  ];
}

// ================================================================ 真壁の整理

/** pin は、この台詞で板に留まる札。blood は借用書の血に目が向く */
export type Step = Line & { pin?: number; blood?: boolean; knot?: boolean };
export const BOARD: { card: string; tag: string }[] = [
  { card: 'sight-renji', tag: L('金が要る', 'Needed money') },
  { card: 'word-haitani', tag: L('断られた', 'Turned down') },
  { card: 'renji-calls', tag: L('呼ばれた', 'Called back') },
];
export const theory = (T: string, before: string): Step[] => [
  say('makabe', 'normal', L('整理します。……ここに並べる札は、どれも本物です', 'Allow me to summarize. ...Every card I lay down here is genuine.')),
  { ...say('makabe', 'normal', L('借金、八千万。蓮司さんには、金の要る理由がありました', 'A debt of eighty million. Renji had every reason to need money.')), pin: 1 },
  { ...say('makabe', 'normal', L(`${before}、書斎。先生に頼み、断られた`, `${before}, the study. He asked his father, and was turned down.`)), pin: 2 },
  { ...say('makabe', 'normal', L(`${T}。先生は書斎から、蓮司さんに三度、電話をかけています。……呼び戻したのです`, `${T}. From the study, his father telephoned Renji three times. ...He was calling him back.`)), pin: 3 },
  { ...say('makabe', 'smirk', L('そして、借用書には、血が', 'And on the IOU, there is blood.'), { sound: sfx.heart }), pin: 3, blood: true },
  { ...say('renji', 'shaken', L('待てよ。……待てって。俺が、機械だってのか', 'Hold on. ...Hold on. So now I’m the machine?')), pin: 3, blood: true },
  { ...say('makabe', 'normal', L('機械かどうかは、あとで確かめます。……まず、あの刻、書斎に誰がいたか、です', 'Man or machine, we will settle later. ...First, who was in that study, at that hour?')), pin: 3, blood: true },
  { ...say('makabe', 'angry', L(`${T}、書斎にいたのは、あなたです。蓮司さん`, `At ${T}, the one in that study was you, Renji.`), { loud: true }), pin: 3, blood: true, knot: true },
  { ...say('chiyo', 'normal', L('……通ってるねえ、筋が。嫌になるくらい', '...It does hang together. More’s the pity.')), pin: 3, blood: true, knot: true },
  { ...nar(L('蓮司は、何も言い返さなかった。あなたは、香典帳を開いた。', 'Renji said nothing back. You open the Ledger.'), sfx.page), pin: 3, blood: true, knot: true },
];

// ================================================================ 見立て

export const WHY: { id: string; label: string; as: string }[] = [
  { id: 'money', label: L('金のため', 'For money'), as: L('金のために', 'for money') },
  { id: 'hate', label: L('憎かったから', 'Out of hatred'), as: L('憎しみから', 'out of hatred') },
  { id: 'secret', label: L('秘密を知られたから', 'To keep a secret'), as: L('秘密を守るために', 'to keep a secret') },
  { id: 'human', label: L('人間になりたくて', 'To become human'), as: L('人間になりたくて', 'to become human') },
  { id: 'none', label: L('まだ、分からない', 'I don’t know yet'), as: L('理由は分からないが、', 'for reasons unknown') },
];
/** 筆を置いたあとの、座敷の気配 */
export function wrote(g: GameState, who: PersonId | null): Line[] {
  if (!g.half) {
    if (who === 'renji') return [nar(L('筆を置くと、蓮司と目が合った。先にそらしたのは、蓮司だった。', 'You set down the brush and met Renji’s eyes. Renji was the first to look away.'), sfx.heart)];
    if (!who) return [say('hina', 'smirk', L('空けとくんだ。……慎重じゃん', 'Leaving it blank. ...Careful, huh?'))];
    if (who === 'hina') return [say('hina', 'smirk', L('え、うち？　……いいよ。ちゃんと見てる人しか、疑わないもん', 'Wait, me? ...That’s okay. You only suspect people you’re really looking at.'))];
    if (who === 'makabe') return [say('makabe', 'smirk', L('……私ですか。結構。疑うのは、自由です', '...Me? Very well. You are free to suspect whomever you like.'))];
    return [say('makabe', 'normal', L('蓮司さんでは、ない、と。……根拠は、おありなのでしょうね', 'Not Renji, then. ...I trust you have grounds for that.'))];
  }
  const first = g.guesses[0]?.who;
  if (who === 'hina') return [say('hina', 'normal', L('……見えちゃった。うちの名前。……最後まで、ちゃんと疑っててね', '...I saw that. My name. ...Keep on suspecting me, okay? Right to the end.'))];
  if (who && who === first) return [nar(L('筆は、同じ名前を書いた。今度は、少しだけ、手が重かった。', 'The brush wrote the same name. This time, your hand felt a little heavier.'), sfx.brush)];
  if (!who) return [nar(L('名前のところは、白いままにした。白いまま、というのも、ひとつの答えだ。', 'You left the name blank. Blank is an answer too.'), sfx.brush)];
  if (!first) return [nar(L('白かったところに、名前をひとつ書いた。墨が乾くまで、誰も口をきかなかった。', 'You wrote a name where the blank had been. No one spoke until the ink was dry.'), sfx.brush)];
  return [nar(L('さっき書いた名前を、朱で消した。消した跡は、残る。', 'You crossed out the last name in red. The mark stays.'), sfx.brush)];
}
