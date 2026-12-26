import { PEOPLE, type GameState, type PersonId, type Reason } from '../../engine';
import { ambience, setMusic, sfx } from '../audio';
import { L } from '../lang';
import { joined, SINS, type Beat, type Sin } from '../story';
import { cap, near, open, ring, say, shut, voice } from './kura';

/**
 * 代わりに、入れ（試作）。設計は docs/TURN.md。
 *
 * 書くときの約束：
 * - 必ず出られる。怖さは「誰が来るか」と「何を言うか」に置く
 * - あなたの声は、選択肢だけで表す
 * - ひなが来る道でも、ひなの正体は言わない。錠が下りたこと、手が冷たいこと、震えていないことだけを見せる
 */
type All<T> = Record<PersonId, T>;
type Human = Exclude<PersonId, 'hina'>;
type Hum<T> = Record<Human, T>;
const nm = (p: PersonId) => PEOPLE[p].short;
const inside: Pick<Beat, 'place' | 'cam'> = { place: 'inside', cam: { z: 1.04 } };
const line = (who: PersonId, text: string, more: Partial<Beat> = {}): Beat => voice(who, text, { slow: L(58, 30), ...more } as Partial<Beat>);

// ================================================================ 帳を預ける

export const beforeHand = (g: GameState): Beat[] => [
  { place: 'black', ...cap(L('香典帳を、閉じた。', 'You closed the Ledger.'), { on: () => { setMusic('off'); ambience('rain', 0.2); sfx.page(); } }) },
  cap(L('誰も、何も言わなかった。言わなくても、次が誰かは、決まっていた。', 'No one said anything. No one had to. Everyone knew whose turn it was.'), { lead: 500, on: sfx.heart }),
  ring('haitani', 'shaken', L('……お履物を、そろえて、ございます', '...I have set out your shoes.')),
  ring('chiyo', 'normal', L('待ちな。帳は、置いておいき。……自分の証しは、自分じゃ貼れないんだ。誰かに、貼ってもらうもんさ', 'Wait. Leave the Ledger here. ...You can’t paste in your own proof. Someone has to do it for you.')),
  ring('makabe', 'normal', L(`あなたは、今夜、来たばかりです。人間だと示せるものが、何も、ありません。……${g.kura?.who === 'makabe' ? '私のときより、分が悪い' : '法律家としては、お勧めできない'}`, `You only arrived tonight. There is nothing to show that you are human. ...${g.kura?.who === 'makabe' ? 'Your case is worse than mine was.' : 'As a lawyer, I would advise against this.'}`)),
  cap(L('来なければ、朝まで開かない。', 'If they don’t come, it stays shut until morning.'), { place: 'black', lead: 400, on: sfx.heart }),
];

/** 札に出す、その者とのあいだにあったこと。来るかどうかは言わない */
export function between(g: GameState, p: PersonId): string[] {
  const out: string[] = [];
  if (g.kura?.who === p) out.push(L('蔵から、出した', 'You let them out'));
  if (g.deals.includes(p)) out.push(L('罪を、黙っている', 'You kept their sin quiet'));
  else if (p !== g.case.ai && g.kura?.who !== p) out.push(L('罪を、暴いた', 'You exposed their sin'));
  if (p === 'hina') out.push(L('「あんただけは、絶対シロ」', '“You’re the only one I know is clean”'));
  else if (g.bonds[p]) out.push(L('そばに、座った', 'You sat with them'));
  return out.slice(0, 2);
}

const HOLD: All<string> = {
  soichi: L('……分かった。ここから、動かん', '...Very well. I won’t move from this spot.'),
  hisako: L('お預かりしますわ。……重いのね。こんなに、薄いのに', 'I’ll look after it. ...It’s heavy, isn’t it. For something so thin.'),
  renji: L('……俺？　マジかよ。……俺に、預けんの', '...Me? Seriously? ...You’re trusting me with this?'),
  chiyo: L('重いねえ。……人の罪ってのは、紙にしても、重いんだ', 'Heavy, this. ...People’s sins. They weigh the same on paper.'),
  makabe: L('受領しました。……受取証は、要りますか。……失礼。冗談の、つもりでした', 'Received. ...Will you need a receipt? ...Forgive me. That was meant to be a joke.'),
  haitani: L('お預かり、いたします。……門の灯りは、つけておきますので', 'I shall keep it safe. ...I will leave the light on at the gate.'),
  hina: L('……うち？　いいの？　……うん。持ってる。ちゃんと、持ってるね', '...Me? Really? ...Okay. I’ll hold on to it. I’ll hold it tight.'),
};
const ENTRY: Beat[] = [
  { ...open, cam: { z: 1.1, x: 56, y: 60 }, ...cap(L('蔵の口は、外よりも寒かった。', 'It was colder at the storehouse door than it was in the rain.'), { on: () => { sfx.steps(); ambience('rain', 0.45); } }) },
  cap(L('自分の足で、入った。', 'You walked in on your own.'), { cam: { z: 1.5, x: 58, y: 62, ms: 5000 }, on: sfx.steps } as Partial<Beat>),
  { ...inside, shock: 'crack', ...cap(L('戸が、閉まった。', 'The doors closed.'), { on: () => { sfx.shut(1); setMusic('off'); ambience('rain', 0.12); } }) },
  cap(L('錠の落ちる音は、中で聞くと、ずっと大きい。', 'From the inside, the lock sounds much louder.'), { lead: 600, on: sfx.clang }),
  { k: 'hold', ms: 1700, on: () => sfx.breath(1) },
  cap(L('真っ暗だった。戸の隙間に、糸のような灯りが、一本だけ。', 'It was pitch dark. All you could see was a thread of light in the gap between the doors.'), { cam: { z: 1.12, ms: 14000 } } as Partial<Beat>),
  cap(L('床が、冷たい。冷たいのを通りこして、痛い。', 'The floor was cold. It went past cold, and hurt.'), { on: () => sfx.breath(2) }),
];
/** 座敷が、あなたの証しを探す。電話の声だけが聞こえる */
const SEARCH: Beat[] = [
  cap(L('足もとで、電話が鳴った。', 'By your feet, a telephone rang.'), { shock: 'pulse', on: sfx.ring }),
  line('soichi', L('聞こえるか。……いま、探している。お前が人間だという、証しを', 'Can you hear me? ...We’re looking. For anything that proves you’re human.')),
  line('renji', L('昨日の晩、こいつが何してたか。……誰か、知ってるやつ、いねえのかよ', 'What was this one doing last night? ...Doesn’t anybody know?')),
  line('hisako', L('お会いしたのは、今夜が、はじめてですもの', 'None of us had met until tonight.')),
  line('makabe', L('戸籍にも、手紙にも、記載がありません。……何も、ありません', 'Nothing in the family register. Nothing in his letters. ...Nothing at all.')),
  { k: 'hold', ms: 1500, on: () => sfx.breath(3) },
  line('chiyo', L('……紙が、あるだろう。受付で、書いただろ。罪を、ひとつ', '...There’s a paper, isn’t there? At the door. You wrote down one sin.')),
  line('haitani', L('ございます。ですが、お名前は、頂戴しておりません。……どれが、どなたのものかは、わたくしにも', 'There is. But no one was asked to sign. ...Even I cannot say whose is whose.')),
  line('chiyo', L('じゃあ、訊くしかないね。……三人目。どれが、あんたのだい', 'Then we’ll have to ask. ...Third child. Which one is yours?'), { lead: 600 }),
];
export const goIn = (h: PersonId): Beat[] => [
  { place: 'ring', ring: { who: h, lit: true }, ...say(h, h === 'hina' ? 'normal' : 'shaken', HOLD[h], { on: sfx.page }) },
  ...(h === 'hina' ? [ring('soichi', 'normal', L('……ひなに、持たせるのか', '...You’re giving it to Hina?'))] : []),
  ...ENTRY, ...SEARCH,
];
/** 受付で書いていないとき（場面を飛ばしたとき）だけ、ここで書く */
export const writeNow: Beat[] = [{ ...inside, ...cap(L('受付で、自分が何を書いたか。思い出した。', 'You remembered what you had written at the door.')) }, { k: 'sin' }];

// ================================================================ 自分の罪を、言う

/** n は、黙った回数 */
export const askSin = (sin: Sin, n: number): Beat[] => [
  { ...inside, cam: { z: 1.16 + n * 0.08 }, ...(n === 0
    ? cap(L('受話器を、握った。七人が、聞いている。', 'You gripped the receiver. All seven of them were listening.'), { on: sfx.heart })
    : cap(L('言えなかった。指の先が、もう、自分のものではなかった。', 'You couldn’t say it. Your fingertips no longer felt like your own.'), { on: () => sfx.breath(4) })) },
  ...(n ? [line('haitani', L('……線は、つないで、ございます。……いつまででも', '...I am keeping the line open. ...For as long as it takes.'))] : []),
  { k: 'choose', id: 'own', q: L('電話の向こうへ', 'Into the telephone'), options: [
    { label: L(`「${sin.label}」`, `“${sin.label}”`), value: 'said', then: [] },
    { label: n ? L('どうしても、言えない', 'You can’t. You just can’t') : L('黙っている', 'Say nothing'), value: 'silent', then: [] },
  ] },
];

/** 同じものを持っていた者が、一人ずつ名乗る。罪の順は SINS と同じ */
const SAME: Beat[][] = [
  [
    line('soichi', L('……私も、言わなかった。親父の具合が悪いのを。……蓮司に、知らせるべきだった', '...I kept quiet, too. That Father was in poor health. ...I should have told Renji.')),
    line('chiyo', L('あたしは、六十年、言わなかったよ。……言えないもんだねえ。身内にほど', 'Sixty years, I said nothing. ...The closer they are, the harder it is.')),
    line('renji', L('……一人で、葬式、出したのか。……呼べよ。俺たちを。……いや。知らなかったんだよな', '...You did the funeral all alone? ...You should’ve called us. ...No. You didn’t know we existed.')),
  ],
  [
    line('renji', L('……俺も見た。電車ん中で。……桁、数えなおした', '...I looked, too. On the train. ...I counted the zeros twice.')),
    line('hisako', L('わたくしは、電卓を使いましたのよ。……夫の、枕もとで', 'I used a calculator. ...At my husband’s bedside.')),
    line('makabe', L('私は、七で割りました。……あなたがいらっしゃると聞いて、八で、割り直しました', 'I divided it by seven. ...When I heard you were coming, I divided it by eight.')),
  ],
  [
    line('soichi', L('……私もだ。電話を切って、息を、吐いた。……それから、手が、震えた', '...So did I. I hung up the phone, and I let out a breath. ...Then my hands began to shake.')),
    line('makabe', L('私は、眠れました。……三年ぶりに。……ひどい話です', 'I slept. ...For the first time in three years. ...It’s a terrible thing to say.')),
    line('hisako', L('お線香を上げながら、わたくし、夕飯のことを考えておりましたわ', 'While I was lighting the incense, I was thinking about what to have for dinner.')),
  ],
];
const which = (s: Sin) => Math.max(0, SINS.findIndex((x) => x.label === s.label));
const CREAK = L('……長い、あいだだった。', '...It was a long time.');

/** 来られない者の、断りの言葉 */
const REFUSE: Hum<string> = {
  soichi: L('……私の罪を、皆の前で読んだのは、お前だ。……すまん。足が、立たん', '...You read my sin out in front of everyone. ...I’m sorry. My legs won’t move.'),
  hisako: L('……ごめんなさいね。わたくしの恥を読んだ方の代わりに、凍えてさしあげられるほど。……よく、できておりませんの', '...I’m sorry, dear. To freeze in place of someone who read out my shame. ...I’m not that good a woman.'),
  renji: L('……行かなきゃって、思ってんだよ。……でも、俺、あそこ、怖えよ', '...I know I should go. I know. ...But I’m scared of that place.'),
  chiyo: L('……あたしが代わったら、朝までは、もたないよ。……堪忍しておくれ', '...If I took your place, I’d never last till morning. ...Forgive me.'),
  makabe: L('……行くべきです。……計算でも、そうなります。……なのに、立てません', '...I should go. ...By any calculation. ...And I can’t stand up.'),
  haitani: L('……申し訳、ございません。……膝が。……動いて、くれませんで', '...I am so very sorry. ...My knees. ...They will not obey me.'),
};
const COME: Record<Reason, Partial<Hum<[string, string]>>> = {
  freed: {
    renji: [L('よう。……迎えに来た', 'Hey. ...Came to get you.'), L('あんたが、ここ開けたときのさ。……あの灯り、忘れてねえから', 'When you opened this door. ...I haven’t forgotten that light.')],
    hisako: [L('憎んでおりますわよ。……いまも', 'I still hate you, you know. ...Even now.'), L('憎む方に、先に死なれては。……わたくし、困りますの', 'But if the person I hate goes and dies on me first. ...What am I to do?')],
    haitani: [L('お迎えに、上がりました', 'I have come to bring you home.'), L('お湯が、沸いております。……あのとき、いただいたのと、同じ熱さで', 'The water is hot. ...Just as hot as the cup you gave me.')],
    makabe: [L('……異議を、申し立てに来ました', '...I am here to raise an objection.'), L('あなたが、ここにいることに、です。……寒いのは、もう、知っていますので', 'To your being in here. ...I already know how cold it is.')],
    chiyo: [L('ほら。出ておいで', 'There, now. Out you come.'), L('寒いところに、子供を置いとくのは。……もう、たくさんなんだよ', 'Leaving a child out in the cold. ...I’ve had enough of that for one life.')],
  },
  owed: {
    soichi: [L('借りを、返しに来た', 'I’ve come to pay what I owe.'), L('私の証しも、いっしょに貼ってきた。……もう、黙っていなくていい', 'I pasted in my own proof, too. ...You don’t have to keep quiet anymore.')],
    hisako: [L('お約束は、もう、結構よ', 'You needn’t keep that promise any longer.'), L('わたくしの証しも、自分で、貼ってまいりましたの。……あの方には、あとで、叱られますわ', 'I pasted mine in, myself. ...He is going to be very cross with me.')],
    renji: [L('黙っててくれた分。……返しに来た', 'You kept quiet for me. ...I’m here to pay you back.'), L('借用書、自分で貼ってきた。兄貴に、殴られた。……痛えけど。なんか、軽いわ', 'I pasted the IOU in myself. My brother hit me. ...It hurts. But I feel lighter.')],
    chiyo: [L('あの子のこと。……自分で、言ってきたよ', 'About that child. ...I told them myself.'), L('あんたに背負わせて、あたしだけ、暖まってちゃ。……あの子に、笑われるからね', 'Letting you carry it while I sit by the fire. ...That child would laugh at me.')],
    makabe: [L('……十一人のことは、自分で、話しました', '...I told them about the eleven, myself.'), L('あなたを、ここへ入れておく理由に。……あの人たちを、使うわけには、いきませんので', 'I could not use those people. ...Not as a reason to leave you in here.')],
    haitani: [L('……盗んだ訳を。自分で、申し上げて、まいりました', '...I have told them why I stole. In my own words.'), L('旦那様より、先に。……お子さまを、お守りするべきで、ございました', 'I was protecting the master’s name. ...I should have been protecting his child.')],
  },
  bond: {
    soichi: [L('……出ろ。交代だ', '...Come out. We’re changing places.'), L('私の話を、最後まで聞いた者は。……お前の、ほかに、おらん', 'You heard me out, to the very end. ...No one else ever has.')],
    hisako: [L('罪を、お読みになったのは、あなた', 'You were the one who read out my sin.'), L('……そのあと、隣に座ってくださったのも。……あなたでしたわね', '...And the one who came and sat beside me. ...That was you, too.')],
    renji: [L('ばらされたのは、まだ、ムカついてるよ', 'I’m still mad that you told everyone.'), L('……でも、あんた、座ったじゃん。俺の隣に。……座るやつ、いねえんだよ。普通', '...But you sat down. Next to me. ...People don’t, usually.')],
    chiyo: [L('ほら。立てるかい', 'There. Can you stand?'), L('年寄りの話を、しまいまで聞いた子だ。……置いとけるもんかね', 'You listened to an old woman right to the end. ...You think I’d leave you here?')],
    makabe: [L('……交代の時間です', '...It is time to change places.'), L('私の話に、付き合ってくださいました。……その分の、請求書は、出さないことにします', 'You took the time to listen to me. ...I have decided not to send you a bill.')],
    haitani: [L('……お待たせ、いたしました', '...I have kept you waiting.'), L('使用人の話を、座って、聞いてくださいました。……そのお礼が、まだで、ございます', 'You sat down and listened to a servant. ...I had not yet thanked you.')],
  },
};

/** 言ったあと、誰かが来るまで。told は、自分で言えたか */
export const heard = (g: GameState, sin: Sin, told: boolean, why: Reason | null): Beat[] => {
  const h = g.turn!.holder!;
  return [
    { ...inside, cam: { z: 1.22 }, ...(told ? cap(L('自分の声が、暗い所で、よく響いた。', 'Your voice carried a long way in the dark.'), { on: sfx.heart }) : line('hina', L('……うち、知ってる。この人の。……受付の紙、見ちゃったんだよね', '...I know which one. ...I kind of saw the paper, at the door.'))) },
    ...(told ? [] : [
      line('hina', L(`「${joined(sin.label)}」。……これ`, `“${joined(sin.label)}.” ...This one.`)),
      cap(L('あなたの罪が、あなたのいない座敷で、読み上げられた。', 'Your sin was read aloud, in a room you were not in.'), { on: sfx.heart }),
    ]),
    { k: 'hold', ms: 1600 },
    ...SAME[which(sin)]!,
    cap(L('誰も、責めなかった。', 'No one blamed you for it.'), { lead: 500 }),
    line('hina', L('……ふうん。みんな、持ってるんだ。そういうの', '...Huh. So everybody’s got one of those.')),
    cap(L(`紙は、見つかった。あとは、${h === 'hina' ? 'ひな' : nm(h)}が、戸を開けるだけだった。……開けた者が、次に、ここへ入る。`, `They had your paper. Now it was up to ${nm(h)} to open the doors. ...And whoever opened them would be the next one in.`), { on: sfx.heart }),
    cap(L('電話が、切れた。', 'The line went dead.'), { lead: 400, on: () => { sfx.dial(); ambience('off'); } }),
    { k: 'hold', ms: 2300, on: () => sfx.breath(4) },
    cap(CREAK, { on: () => sfx.breath(5) }),
    ...(why || h === 'hina' ? [] : [
      cap(L('もう一度、電話が鳴った。', 'The telephone rang again.'), { on: sfx.ring }),
      line(h, REFUSE[h as Human], { lead: 600 }),
      { k: 'hold', ms: 2600, on: () => { sfx.heart(); sfx.breath(5); } } satisfies Beat,
      cap(L('膝を抱えた。もう、数えるものもなかった。', 'You held your knees. There was nothing left to count.')),
      cap(L('足音がした。ひどく、軽かった。', 'You heard footsteps. They were very light.'), { lead: 700, on: sfx.steps }),
    ]),
  ];
};

const unlocked = (p: PersonId): Beat[] => [
  { ...inside, cam: { z: 1.34 }, shock: 'pulse', ...cap(L('錠が、外れた。', 'The lock came undone.'), { on: () => { sfx.clang(); sfx.heart(); } }) },
  { ...open, cam: { z: 1.2, x: 54, y: 58 }, ...cap(L(`灯りが、いちどに入ってきた。${nm(p)}が、立っていた。`, `The light came in all at once. ${nm(p)} was standing there.`), { on: () => { sfx.shut(0.5); setMusic('memory'); ambience('rain', 0.2); } }) },
];
/** 人間が来たとき。証しのある者が入っても、錠は下りない */
const byHuman = (h: Human, why: Reason): Beat[] => {
  const [a, b] = COME[why][h]!, push: PersonId = h === 'renji' ? 'makabe' : 'renji', old: PersonId = h === 'chiyo' ? 'hisako' : 'chiyo';
  return [
    ...unlocked(h),
    near(h, 'normal', a, 1.12, { tint: 'warm' }), near(h, h === 'renji' || h === 'hisako' || h === 'chiyo' ? 'smirk' : 'normal', b, 1.22, { tint: 'warm', lead: 400 } as Partial<Beat>),
    { ...open, cam: { z: 1.08, x: 56, y: 60 }, ...cap(L(`あなたの肩を押して、${nm(h)}は、入れ替わりに蔵へ入った。`, `${nm(h)} pushed you gently out, and stepped inside in your place.`), { on: sfx.steps }) },
    { ...shut, cam: { z: 1.16, x: 50, y: 60 }, ...cap(L('戸が、閉まった。', 'The doors closed.'), { on: () => { sfx.shut(1); setMusic('off'); } }) },
    { k: 'hold', ms: 2000 },
    cap(L('錠の音が、しなかった。', 'The lock made no sound.'), { lead: 400, on: sfx.heart }),
    say(push, 'shaken', push === 'renji' ? L('……おい。……開くぞ、これ', '...Hey. ...It opens.') : L('……開きます。……鍵が、かかっていません', '...It opens. ...It isn’t locked.')),
    say(old, 'normal', old === 'chiyo' ? L('……証しが、もう貼ってあるからさ。人間だと知れてる者が入っても、錠は、かからないんだ', '...That’s because the proof’s already in the Ledger. When everyone knows you’re human, it doesn’t lock.')
      : L('……証しが、もう、貼ってあるからですわ。人間だと知れた者が入っても、錠は、かかりませんのよ', '...Because the proof is already in the Ledger. Once we know someone is human, it doesn’t lock.')),
    say('soichi', 'shaken', L('……では。はじめから、互いに示し合っていれば。……誰も、凍えずに、すんだのか', '...Then if we had stood up for each other, right from the start. ...No one had to freeze.'), { lead: 500 }),
    say('hina', 'normal', L('……ふうん。貼ってあると、鳴らないんだ', '...Huh. So if it’s pasted in, it doesn’t click.')),
    cap(L(`${h === 'soichi' ? '総一' : nm(h)}の手が、まだ、あなたの袖をつかんでいた。震えていた。あなたの手も、震えていた。`, `${nm(h)} was still holding on to your sleeve. That hand was shaking. So was yours.`), { on: () => { sfx.heart(); setMusic('memory'); } }),
  ];
};
/** ひなが来たとき。錠は下りる。誰も、その訳を言わない */
const byHina: Beat[] = [
  ...unlocked('hina'),
  near('hina', 'smirk', L('……いた。よかった', '...There you are. Good.'), 1.1, { tint: 'warm' }),
  near('hina', 'normal', L('うち、知ってるよ。あんたが、人間だって。……最初に、言ったじゃん', 'I know you’re human. ...I told you that right at the start.'), 1.18, { tint: 'warm', lead: 400 } as Partial<Beat>),
  { ...open, cam: { z: 1.14, x: 56, y: 60 }, ...cap(L('手を、引かれた。戸の鉄と、同じ冷たさだった。……震えては、いなかった。', 'She took your hand. Hers was as cold as the iron on the door. ...It was not shaking.'), { on: sfx.heart }) },
  say('hina', 'smirk', L('じゃ、交代ね', 'Okay. My turn.')),
  { ...shut, cam: { z: 1.16, x: 50, y: 60 }, shock: 'crack', ...cap(L('止めるより早く、戸が閉まった。', 'Before you could stop her, the doors closed.'), { on: () => { sfx.shut(1); setMusic('off'); } }) },
  cap(L('錠が、落ちた。', 'The lock fell shut.'), { lead: 700, on: sfx.clang }),
  say('soichi', 'angry', L('ひな！　……開けろ！　なぜ、行かせた！', 'Hina! ...Open it! Why did you let her go!?'), { on: sfx.drum }),
  cap(L('戸の向こうから、声がした。いつもと、同じ声だった。', 'A voice came from behind the doors. It sounded the same as always.')),
  voice('hina', L('平気だってば。……もうすぐ、朝だよ', 'I’m fine, really. ...It’s almost morning.')),
  { place: 'black', k: 'hold', ms: 1800 },
  { ...shut, art: 'kura-dawn', mood: 'dawn', motes: 'dust', cam: { z: 1.1, x: 50, y: 60 }, ...cap(L('空の端が、白くなった。錠は、ひとりでに外れた。', 'The edge of the sky turned white. The lock came undone on its own.'), { lead: 500, on: sfx.clang }) },
  say('hina', 'smirk', L('ね。平気だったでしょ', 'See? I was fine.')),
  cap(L('総一が、上着を脱いで、ひなの肩にかけた。その手のほうが、震えていた。', 'Soichi took off his jacket and put it around Hina’s shoulders. His were the hands that were shaking.'), { on: sfx.heart }),
];
export const freedYou = (g: GameState, why: Reason | null): Beat[] => (why ? byHuman(g.turn!.holder as Human, why) : byHina);

// ================================================================ 返ってくる

/** 指を差されたひなの、ひとこと。蔵から出してくれた者を、告発することになる */
export const turnPointed = (g: GameState) => (g.turn?.by === 'hina' ? [{ who: 'hina' as const, expr: 'normal' as const, text: L('……蔵、開けたの、うちなのに。……ううん。言ってみただけ', '...I’m the one who opened the storehouse for you. ...No. Never mind. I was just saying.') }] : []);
/** 引導の前 */
export const turnEcho = (g: GameState): Beat[] => {
  if (!g.turn || g.turn.state !== 'out') return [];
  const h = (text: string, more: Partial<Beat> = {}): Beat => say('hina', 'blank', text, more);
  return g.turn.by === 'hina' ? [
    h(L('うちが入ったとき、錠、鳴ったでしょ。……貼る紙、なかったからだよ。うちだけ', 'When I went in, the lock clicked. Remember? ...That’s because there was no paper to paste. Not for me.')),
    h(L('怖くなかった。……でも、あんたが中にいるときは、なんか、やだった。……へんなの', 'I wasn’t scared. ...But when you were in there, I didn’t like it. ...Weird, huh.'), { lead: 400, on: sfx.heart }),
  ] : [
    h(L(`${g.turn.by === 'soichi' ? 'あの人' : nm(g.turn.by!)}が入ったとき、錠、鳴らなかったじゃん。……うちだったら、鳴ってた`, `When ${g.turn.by === 'soichi' ? 'he' : nm(g.turn.by!)} went in, the lock didn’t click. ...It would have, for me.`)),
    h(L('うちが行こうかなって、思ったんだよ。……先、越されちゃった。……いいなって、思った', 'I was going to go and get you. ...I got beaten to it. ...I was kind of jealous.'), { lead: 400, on: sfx.heart }),
  ];
};
/** 結末の一覧に載せる一行 */
export const turnRow = (g: GameState): string | null => {
  const t = g.turn;
  if (t?.state !== 'out') return null;
  return t.by === t.holder ? L(`${nm(t.by!)}に帳を預けた。${nm(t.by!)}が、開けに来た`, `${nm(t.by!)} had the Ledger, and came for you`) : L(`${nm(t.holder!)}に帳を預けた。開けに来たのは、${nm(t.by!)}`, `${nm(t.holder!)} had the Ledger. ${nm(t.by!)} came`);
};

// ================================================================ 途中から遊ぶときの、これまで

/** 二幕の終わり、または夜明け前から始める人のためのあらすじ */
export const digest = (at: 'dusk' | 'dawn'): Beat[] => [
  { place: 'black', ...cap(L('会ったことのない父の通夜に、呼ばれた。', 'You were called to the wake of a father you had never met.'), { on: () => { setMusic('quiet'); ambience('rain', 0.2); } }) },
  { place: 'zashiki', ...cap(L('座敷には、家族が七人。その一人が、人のふりをした機械だという。父を、殺した者だ。', 'Seven of the family sat in the parlour. One of them, you were told, was a machine posing as a person. It had killed him.')) },
  cap(L('機械には、罪がない。だから、罪の証しが出た者は、人間だ。', 'A machine has no sins. So anyone whose sin can be proven is human.')),
  cap(L('あなたは香典帳を預かり、証しを貼る役になった。受付では、あなたも、罪をひとつ書いた。', 'You were given the Ledger, and the job of pasting in the proof. At the door, you had written down a sin of your own.')),
  { k: 'sin' },
  ring('hina', 'smirk', L('あんたは昨日、ここにいなかった。だから、あんただけは絶対シロ。……でしょ？', 'You weren’t here yesterday. So you’re the only one I know is clean. ...Right?')),
  ring('renji', 'shaken', L('……借用書、見つけたんだろ。三割やる。……誰にも、言わないでくれ', '...You found the IOU, didn’t you. I’ll give you thirty percent. ...Just don’t tell anyone.')),
  at === 'dusk' ? { k: 'choose', id: 'd-renji', q: L('蓮司の罪を、どうした', 'What did you do about Renji’s sin?'), options: [
    { label: L('黙った。三割を、受け取った', 'You kept quiet, and took the thirty percent'), value: 'deal', then: [] }, { label: L('皆の前で、暴いた', 'You exposed it in front of everyone'), value: 'expose', then: [] },
  ] } : cap(L('あなたは、黙った。三割を、受け取った。', 'You kept quiet. You took the thirty percent.'), { place: 'black', on: sfx.heart }),
  ring('haitani', 'shaken', L('……銀を売ったのは、わたくしで、ございます。……どうか、ご内密に', '...I was the one who sold the silver. ...Please. Let it stay between us.')),
  { k: 'choose', id: 'd-haitani', q: L('灰谷の罪を、どうした', 'What did you do about Haitani’s sin?'), options: [
    { label: L('黙った。三割を、受け取った', 'You kept quiet, and took the thirty percent'), value: 'deal', then: [] }, { label: L('皆の前で、暴いた', 'You exposed it in front of everyone'), value: 'expose', then: [] },
  ] },
  cap(L('緋沙子と総一の罪は、皆の前で証した。ひなも打ち明けた。学校を、退学になったと。', 'You proved Hisako’s and Soichi’s sins in front of everyone. Hina confessed, too. She had been expelled from school.'), { place: 'zashiki' }),
  ...(at === 'dawn' ? [
    { ...shut, cam: { z: 1.1, x: 50, y: 60 }, ...cap(L('そのあと、遺言が、決めごとを足した。', 'Then the will added one more rule.'), { on: () => setMusic('off') }) },
    ...cruel,
    cap(L('最後の一票で、蓮司が、蔵へ入った。……あれから、もう、何時間も経っている。', 'With the last vote, Renji went into the storehouse. ...That was hours ago.'), { on: sfx.heart }),
    cap(L('真壁と千代の罪も、証された。残る嘘は、もうない。もうじき、夜が明ける。', 'Makabe’s and Chiyo’s sins have been proven, too. There are no more lies to strip away. It will be dawn soon.'), { place: 'black' }),
  ] : []),
];
const cruel: Beat[] = [
  say('genzo', 'normal', L('蔵へ、一人入れろ。人間だと示せた者だけ、出してやれ', 'Put one person in the storehouse. If you can prove that person is human, let them out.'), { place: 'tv' }),
  say('genzo', 'normal', L('出した者が、代わりに入れ。示せねば、朝まで開かん', 'Whoever lets them out goes in instead. If you can’t prove it, it stays shut until morning.'), { shock: 'crack', on: sfx.crack }),
];
