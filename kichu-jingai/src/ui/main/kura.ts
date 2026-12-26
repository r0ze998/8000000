import { PEOPLE, type GameState, type PersonId } from '../../engine';
import type { Said } from '../acts';
import { ambience, setMusic, sfx } from '../audio';
import type { Line } from '../bits';
import { L } from '../lang';
import type { Expr } from '../portraits';
import type { Beat } from '../story';

/**
 * 蔵の一票。自分の判断が、誰かの命に関わる。
 *
 * 書くときの約束（docs/KURA.md）：
 * - 死の姿は見せない。閉まる戸、鳴らなくなった電話、空いた座布団だけ
 * - 誰かが欠けたら、残った者が必ず反応する
 * - ひなの台詞は、初見では強がり、二度目には機械の言葉として読めること
 * - 玄蔵が寒さで死んだことは、三幕の論戦まで言わない
 * - 黙っていた相手への最後の礼は、口止め料を受け取ったときの礼と、同じ言葉にする
 */
export type Occupant = 'makabe' | 'chiyo' | 'renji' | 'hisako' | 'haitani';
type By<T> = Record<Occupant, T>;
const nm = (p: PersonId) => PEOPLE[p].short;

export const shut: Pick<Beat, 'place' | 'room' | 'art' | 'mood' | 'motes'> = { place: 'room', room: 'kura', art: 'kura-shut', mood: 'night', motes: 'rain' };
export const open = { ...shut, art: 'kura-open' as const };
const morning = { ...shut, art: 'kura-dawn' as const, mood: 'dawn' as const, motes: 'dust' as const };
const phone: Pick<Beat, 'place' | 'keep'> = { place: 'keep', keep: 'phone' };
export const cap = (text: string, more: Partial<Beat> = {}): Beat => ({ k: 'cap', text, ...more }) as Beat;
export const say = (who: PersonId | 'genzo', expr: Expr, text: string, more: Partial<Beat> = {}): Beat => ({ k: 'say', who, expr, text, ...more }) as Beat;
/** 円座で、喋る者に灯りを当てる */
export const ring = (who: PersonId, expr: Expr, text: string, more: Partial<Beat> = {}): Beat => say(who, expr, text, { place: 'ring', ring: { who, lit: true }, ...more });
export const near = (who: PersonId, expr: Expr, text: string, z = 1.12, more: Partial<Beat> = {}): Beat => say(who, expr, text, { place: 'close', face: { who, expr }, cam: { z, x: 50, y: 40 }, bare: true, ...more } as Partial<Beat>);
/** 戸や電話の向こうの声。顔は見えない */
export const voice = (who: PersonId, text: string, more: Partial<Beat> = {}): Beat => say(who, 'normal', text, { bare: true, slow: L(74, 38), ...more } as Partial<Beat>);
const hush = () => { setMusic('off'); ambience('rain', 0.3); };

// ================================================================ 規則

/** 遺言の続きの、いちばん終わり。swap は、出した者が代わりに入る試作の規則（docs/TURN.md） */
export const rule = (swap = false): Beat[] => [
  say('genzo', 'normal', L('だから、決めごとを、ひとつ足す', 'So I’m adding one more rule.'), { place: 'tv' }),
  say('genzo', 'normal', L('蔵へ、一人入れろ', 'Put one person in the storehouse.'), { shock: 'crack', lead: 500, on: sfx.crack }),
  say('genzo', 'normal', L('人間だと示せた者だけ、出してやれ。証しを香典帳に貼れば、錠は落ちる', 'If you can prove that person is human, let them out. Paste the proof in the Ledger, and the lock will drop.')),
  ...(swap ? [
    say('genzo', 'normal', L('出した者が、代わりに入れ', 'Whoever lets them out goes in instead.'), { shock: 'crack', lead: 700, on: sfx.crack }),
    ring('renji', 'shaken', L('……は？　助けたやつが、入んのかよ', '...What? You save somebody, and then you go in?')),
    say('genzo', 'normal', L('帳を持つ者は、最後でよい。帳を閉じてから、入れ', 'The one with the Ledger may go last. Close the Ledger first. Then go in.'), { place: 'tv' }),
  ] : []),
  say('genzo', 'normal', L('示せねば、朝まで開かん', 'If you can’t, it stays shut until morning.'), { shock: 'drain', lead: 500, on: sfx.heart }),
  ring('haitani', 'shaken', L('……蔵に、火の気は、ございません。今夜の冷えでは、朝までは、とても……', '...There is no fire in the storehouse. On a night this cold, no one could last until...')),
  cap(L('灰谷は、その先を言わなかった。', 'Haitani did not finish the sentence.')),
  say('genzo', 'normal', L('誰も入れんのなら、いますぐ焼く', 'Put no one in, and the house burns right now.'), { place: 'tv' }),
  say('genzo', 'shaken', L('……なぜ、と思うたか。わしには、いなんだ。わしが人間だと、示してくれる者がな', '...You want to know why? I had no one. Not one soul who would stand up and prove that I was human.'), { lead: 700 }),
];

// ================================================================ 座敷が割れる

const DOUBT: Record<Exclude<Occupant, 'makabe'>, Beat[]> = {
  renji: [
    ring('chiyo', 'normal', L('蓮司はねえ。電話に出なかった。……それだけなら、機械にもできるよ', 'Now, Renji. He didn’t pick up the phone. ...A machine could manage that much.')),
    ring('renji', 'shaken', L('言っただろ、全部。自分の口で。……それじゃ、足りねえのかよ', 'I told you everything. I said it myself. ...That’s not enough?')),
  ],
  hisako: [
    ring('chiyo', 'normal', L('緋沙子さんは、庭で会ってた相手の名を、言わないねえ', 'Hisako won’t tell us the name of the man she met in the garden.')),
    ring('hisako', 'shaken', L('……申せませんわ。あちらには、奥様も、お子さまも、いらっしゃいますの', '...I can’t. He has a wife. He has a child.')),
  ],
  haitani: [
    ring('renji', 'normal', L('灰谷さん。銀を売った金、何に使ったんだよ。……それだけ、言わねえよな', 'Haitani. That silver money, what did you spend it on? ...That’s the one thing you won’t say.')),
    ring('haitani', 'shaken', L('……盗みました。それだけで、ございます', '...I stole it. That is all there is to say.')),
  ],
  chiyo: [
    ring('hisako', 'normal', L('千代さまも、まだ、何ひとつお話しになっていませんわ', 'Chiyo has not told us a single thing about herself, either.')),
    ring('chiyo', 'smirk', L('そうだねえ。言ってないことなら、六十年分あるよ', 'So I haven’t. I’ve sixty years’ worth of things I haven’t said.')),
  ],
};
/** 票を入れる前の話し合い。a は、真壁と名を並べる者 */
export const split = (a: Exclude<Occupant, 'makabe'>, swap = false): Beat[] => [
  { place: 'black', k: 'hold', ms: 900, on: hush },
  ...DOUBT[a],
  ...(a === 'chiyo' ? [] : [
    ring('soichi', 'normal', L(`三人目。証しを受け取ったのは、お前だけだ。……${nm(a)}のは、あったのか`, `Third child. You’re the only one who was handed any proof. ...Was there any for ${nm(a)}?`)),
    cap(L('懐で、紙が鳴った。', 'Something rustled inside your jacket.'), { place: 'black', on: sfx.page }),
    cap(L('あなたは、まだ答えなかった。三割は、もう受け取っている。', 'You did not answer yet. You had already taken the thirty percent.'), { on: sfx.heart }),
  ]),
  ring(a === 'renji' ? 'hisako' : 'renji', 'normal', a === 'renji' ? L('真壁さんも、まだ、何もお話しになっていませんわね', 'Mr. Makabe has not told us anything yet, either.') : L('真壁だって、まだ何も話してねえぞ', 'Makabe hasn’t told us a thing yet, either.')),
  ring('makabe', 'normal', L('……異議は、ありません。早く、誰かに決まってほしい。そう言ったのは、私です', '...No objection. I was the one who said I wanted it to be somebody, quickly.')),
  say('makabe', 'shaken', L('誰か、には。……私も、入る', '“Somebody.” ...That includes me.'), { lead: 500 }),
  ring('hina', 'normal', L('……うち、入ろっか', '...Want me to go in?')),
  say('hina', 'smirk', L('寒いの、わりと平気だし', 'I don’t mind the cold that much.')),
  ring('soichi', 'angry', L('馬鹿を言うな！　……入れるなら、私を入れろ', 'Don’t be a fool! ...If it has to be someone, put me in.'), { on: sfx.drum }),
  ring('chiyo', 'normal', L('家の主の名なんて、誰が書けるんだい', 'And who’s going to write down the head of the house?')),
  ring('soichi', 'normal', L('……なら、この子の名も書くな。書いた紙は、私が破る', '...Then don’t write her name, either. If anyone does, I’ll tear it up.')),
  swap ? ring('chiyo', 'normal', L('三人目は、あとだよ。帳を持つ者が先に入ったら、誰も出してやれない', 'Not the third child. Not yet. If the one with the Ledger goes in first, there’s no one left to let them out.'))
    : ring('chiyo', 'normal', L('三人目も、駄目だよ。帳を持つ者が入ったら、誰も出してやれない', 'And not the third child. If the one with the Ledger goes in, there’s no one left to let them out.')),
  cap(L('紙が、配られた。', 'Slips of paper were handed round.'), { place: 'black', on: sfx.page }),
  cap(L(`真壁が、三枚。${nm(a)}が、三枚。`, `Three for Makabe. Three for ${nm(a)}.`), { lead: 500 }),
  cap(L('もう一枚には、そろいすぎた字で、「うち」。', 'On the seventh, in letters that were too even, was one word. “Me.”'), { lead: 400 }),
  cap(L('最後の一枚が、あなたの手の中にあった。', 'The last slip was in your hand.'), { lead: 500, on: sfx.heart }),
];
/** 二度目からは、ここだけ */
export const splitAgain = (a: PersonId): Beat[] => [cap(L(`真壁が、三枚。${nm(a)}が、三枚。最後の一枚が、あなたの手の中にあった。`, `Three slips for Makabe. Three for ${nm(a)}. The last one was in your hand.`), { place: 'black', on: () => { hush(); sfx.page(); } })];

/** ひなの名を書いたとき */
export const torn: Beat[] = [
  cap(L('総一が、あなたの紙を開いた。', 'Soichi unfolded your slip.'), { place: 'ring', ring: { who: 'soichi', lit: true }, on: sfx.page }),
  say('soichi', 'shaken', L('……「ひな」', '...“Hina.”'), { lead: 600 }),
  cap(L('紙は、二つに裂けた。', 'The paper came apart in his hands.'), { shock: 'tear', on: sfx.tear }),
  say('soichi', 'angry', L('書き直せ。この子は、入れん', 'Write another one. She is not going in there.')),
  ring('hina', 'normal', L('……二枚、あったね。うちの名前', '...That makes two. With my name on them.'), { lead: 500 }),
  say('hina', 'smirk', L('うちなら、大丈夫だったのに', 'I would’ve been fine, you know.'), { lead: 400 }),
];

// ================================================================ 約束を破る

/** 蔵に入る前に、伏せていた証しを見せる */
const BREAK: Partial<By<(T: string) => Beat[]>> = {
  renji: (T) => [
    cap(L('懐から、借用書を出した。', 'You took the IOU out of your jacket.'), { place: 'black', on: () => { hush(); sfx.card(); } }),
    near('renji', 'shaken', L('……おい。待て。それ、しまっとくって、言ったよな', '...Hey. Wait. You said you’d keep that to yourself.')),
    cap(L(`血の下の日付印は、${T}。……折り目を開くと、保証人の欄に、名前があった。`, `The stamp beneath the blood read ${T}. ...You unfolded the crease. There was a name in the space for the guarantor.`), { place: 'black' }),
    ring('soichi', 'shaken', L('……黒椿総一。……私の字では、ないな', '...Soichi Kurotsubaki. ...That isn’t my handwriting.')),
    ring('renji', 'shaken', L('……俺の字だよ。勝手に、書いた', '...It’s mine. I signed it without asking you.')),
    ring('soichi', 'normal', L('…………私に、言えた義理か', '......I’m hardly one to talk.'), { lead: 700 }),
    near('renji', 'angry', L('よかったな。これで俺は、人間だってよ。……あんたのことは、忘れねえ', 'There you go. Now I’m human. ...I won’t forget this.'), 1.24),
  ],
  hisako: (T) => [
    cap(L(`札を、読み上げた。${T}、雨の東屋。柱に、白檀の香り。……相合傘の片側に、名が彫ってあった。`, `You read the card aloud. ${T}, the pavilion in the rain. Sandalwood on the pillar. ...And two names, carved beneath an umbrella.`), { place: 'black', on: () => { hush(); sfx.card(); } }),
    near('hisako', 'shaken', L('……お読みにならないで。その名だけは、どうか', '...Don’t read it out. Please. Not his name.')),
    cap(L('読んだ。名がなければ、証しにならなかった。', 'You read it. Without the name, it proved nothing.'), { place: 'black', on: sfx.heart }),
    ring('chiyo', 'shaken', L('……あの若いの。赤ん坊が、生まれたばかりじゃないか', '...That young man? But his wife’s only just had a baby.')),
    near('hisako', 'normal', L('わたくしは、どうなっても、よかったのよ', 'I didn’t care what became of me.'), 1.1, { lead: 600 }),
    near('hisako', 'angry', L('あなた。……ご自分が、何をなさったか、お分かり？', 'You. ...Do you understand what you have just done?'), 1.26),
  ],
  haitani: () => [
    cap(L('懐から、搬出の控えを出した。銀の売り先の下に、買ったものが並んでいた。', 'You took out the delivery record. Below the buyers of the silver was a list of what he had bought.'), { place: 'black', on: () => { hush(); sfx.card(); } }),
    cap(L('薬。炭。湯たんぽ。玄蔵の好きだった、羊羹。', 'Medicine. Charcoal. A hot-water bottle. The sweet bean jelly Genzo liked.'), { lead: 400 }),
    ring('renji', 'shaken', L('……自分のために、一円も使ってねえじゃねえか', '...You didn’t spend one yen of it on yourself.')),
    ring('haitani', 'shaken', L('おやめください。……旦那様が、お困りだったと、知れてしまいます', 'Please, stop. ...Everyone will know that the master had fallen on hard times.')),
    ring('soichi', 'shaken', L('……親父が。金に、困っていたのか', '...My father. Was short of money?')),
    near('haitani', 'normal', L('泥棒で、よろしかったのです。わたくしは', 'I was content to be a thief.'), 1.12, { lead: 600 }),
    near('haitani', 'angry', L('……四十年、守ってまいりましたのに', '...Forty years, I protected that name.'), 1.24),
  ],
};
export const breakPromise = (g: GameState, p: PersonId): Beat[] => [
  ...BREAK[p as Occupant]!(g.case.slots[g.case.deathSlot]!),
  cap(L('書き直すまでもなかった。残った名は、ひとつだけだった。', 'There was no need to write anything. Only one name was left.'), { place: 'black', on: sfx.page }),
  ring('makabe', 'normal', L('……私、ですね', '...Me, then.'), { lead: 600 }),
];

// ================================================================ 戸が閉まる

const ENTER: By<Beat[]> = {
  makabe: [
    cap(L('真壁は、眼鏡を外して、畳んで、あなたに渡した。', 'Makabe took off the glasses, folded them, and handed them to you.'), { place: 'ring', ring: { who: 'makabe', lit: true }, on: hush }),
    say('makabe', 'normal', L('曇りますので', 'They would only fog up.')),
    { ...open, cam: { z: 1.06, y: 60 }, ...say('makabe', 'normal', L('弁護は、得意なはずなのですが。……自分のことは、どうも', 'Defending people is supposed to be what I do. ...I am not very good at it when it’s me.')) },
  ],
  chiyo: [
    ring('chiyo', 'normal', L('やれやれ。年寄りから、順番だよ', 'Well, well. Oldest first. That’s the proper order.'), { on: hush }),
    ring('renji', 'shaken', L('待てよ。ばあちゃんだぞ。朝まで、もつわけねえだろ', 'Wait. It’s Auntie. There’s no way she’ll last until morning.')),
    ring('chiyo', 'smirk', L('三枚、あったじゃないか。……あんたのも、まじってたろ', 'There were three, weren’t there. ...One of them was yours.')),
    cap(L('蓮司は、下を向いた。', 'Renji looked at the floor.')),
    { ...open, cam: { z: 1.06, y: 60 }, ...say('chiyo', 'normal', L('杖は、置いていくよ。……戸を、叩いちまうからね', 'I’ll leave my stick here. ...I’d only end up beating on the door with it.')) },
  ],
  renji: [
    ring('renji', 'laugh', L('……はは。やっと、当たり引いたよ', '...Ha. Finally drew the winner.'), { on: hush }),
    near('renji', 'normal', L('言うなよ。……あの紙、出したら、許さねえからな', 'Don’t tell them. ...You show anyone that paper, and I’ll never forgive you.'), 1.2),
    { ...open, cam: { z: 1.06, y: 60 }, ...say('renji', 'smirk', L('うわ、さっむ。……兄貴、マッチ持ってねえ？', 'Damn, it’s freezing. ...Hey, bro, got a match?')) },
    say('soichi', 'shaken', L('……持っておらん', '...No.')),
    say('renji', 'normal', L('知ってる。……俺も、あと一本だ', 'I know. ...I’ve got one left myself.')),
  ],
  hisako: [
    ring('hisako', 'normal', L('喪服で、ようございましたわ。……いちばん厚いのを、着てまいりましたの', 'What luck that I’m in mourning. ...I wore the thickest one I own.'), { on: hush }),
    cap(L('緋沙子は、乾いたままの男物の傘を手に取った。差さずに、抱えていった。', 'Hisako picked up the man’s umbrella, still dry. She did not open it. She held it in her arms.')),
    { ...open, cam: { z: 1.06, y: 60 }, ...say('haitani', 'shaken', L('奥様。せめて、お羽織を', 'Madam. A coat, at least.')) },
    say('hisako', 'smirk', L('結構よ。……冷えるぞ、と言ってくれる人も、もうおりませんもの', 'No, thank you. ...There’s no one left to tell me it’s cold out.')),
  ],
  haitani: [
    cap(L('灰谷は、玄関へ下りて、皆の靴をひと組ずつ、出やすいほうへ向けた。', 'Haitani went down to the entrance and turned everyone’s shoes, pair by pair, to face the door.'), { place: 'genkan', on: hush }),
    say('haitani', 'normal', L('お待たせいたしました。……では、行ってまいります', 'My apologies for the wait. ...I shall be going, then.')),
    { ...open, cam: { z: 1.06, y: 60 }, ...say('haitani', 'normal', L('蔵の床は、今朝、磨いておきました。……わたくしが入るとは、存じませんで', 'I polished the storehouse floor this morning. ...I did not know it would be for me.')) },
  ],
};
/** 電話の、最初のひとこと */
const HELLO: By<string> = {
  makabe: L('……聞こえますか。こちらは、暗いです', '...Can you hear me? It is dark in here.'),
  chiyo: L('……まだ起きてるよ。当たり前だろ', '...I’m still awake. What did you expect?'),
  renji: L('……もしもーし。……なんか言えよ。暗いんだよ', '...Hellooo. ...Say something. It’s dark.'),
  hisako: L('……ここは、お線香の匂いが、しませんのね', '...You can’t smell the incense in here.'),
  haitani: L('……皆様。どうぞ、お先に、お休みください', '...Everyone. Please, do not wait up for me.'),
};
export const enter = (p: PersonId): Beat[] => [
  ...ENTER[p as Occupant],
  cap(L('自分の足で、入っていった。', `${nm(p)} walked in unassisted.`), { cam: { z: 1.3, x: 58, y: 62, ms: 6000 }, on: sfx.steps } as Partial<Beat>),
  { ...shut, cam: { z: 1.02, y: 60 }, shock: 'crack', ...cap(L('戸が、閉まった。', 'The doors closed.'), { on: () => { sfx.shut(1); sfx.bigBell(); } }) },
  cap(L('錠の落ちる音が、屋敷の奥まで届いた。', 'The sound of the lock carried all the way through the house.'), { cam: { z: 1.4, x: 50, y: 58, ms: 9000 }, lead: 500 } as Partial<Beat>),
  { ...phone, cam: { z: 1.03 }, ...cap(L('空いた座布団に、黒電話が置かれた。蔵へつながる、ただ一本の線だった。', 'A black telephone was set on the empty cushion. It was the only line to the storehouse.')) },
  voice(p, HELLO[p as Occupant], { on: sfx.dial }),
  ring('hina', 'shaken', L('……ねえ。なんで、うちじゃ、だめだったの', '...Hey. Why couldn’t it be me?')),
  cap(L('誰も、答えなかった。', 'No one answered.'), { lead: 500 }),
];

// ================================================================ 戸の前に座る

export const DOOR: By<{ title: string; beats: Beat[] }> = {
  renji: { title: L('あと一本', 'The Last Match'), beats: [
    { ...shut, cam: { z: 1.3, x: 50, y: 66 }, ...cap(L('戸に背中をつけて、座った。石段が、氷のようだった。', 'You sat down with your back to the door. The step was like ice.'), { on: () => { setMusic('memory'); ambience('rain', 0.3); } }) },
    voice('renji', L('……誰。……なんだ、あんたか', '...Who’s that? ...Oh. It’s you.')),
    voice('renji', L('右か、左か。……あー。見えねえか。じゃあ、賭けになんねえな', 'Right or left? ...Ah. You can’t see. No bet, then.')),
    { k: 'choose', id: 'door', q: L('戸の向こうへ', 'To the other side of the door'), options: [
      { label: L('右', 'Right'), value: 'a', then: [voice('renji', L('……当たり。……ほんとだって。見せてやりてえよ', '...You win. ...No, really. Wish I could show you.'))] },
      { label: L('左', 'Left'), value: 'b', then: [voice('renji', L('……当たり。……ほんとだって。見せてやりてえよ', '...You win. ...No, really. Wish I could show you.'))] },
      { label: L('戸を、二度叩く', 'Knock twice'), value: 'c', then: [voice('renji', L('……はは。どっちだよ、それ', '...Ha. Which one’s that supposed to be?'))] },
    ] },
    voice('renji', L('最後の一本、擦ろうかと思ってさ。……やめた。親父の紙が、ついてんだよ。「当たり」って', 'I was going to strike the last one. ...Then I didn’t. It’s still got Dad’s bit of paper on it. “Winner.”')),
    voice('renji', L('……朝になったらさ、俺、働くわ。整備の学校、途中でやめたから。……おい、聞いてる？', '...Come morning, I’m getting a job. I dropped out of mechanic school, you know. ...Hey, are you listening?'), { lead: 500 }),
    cap(L('聞いていた。背中のほうで、歯の鳴る音も。', 'You were listening. To that, and to the chattering of his teeth.'), { on: sfx.heart }),
  ] },
  hisako: { title: L('乾いた傘', 'The Dry Umbrella'), beats: [
    { ...shut, cam: { z: 1.3, x: 50, y: 66 }, ...cap(L('戸に背中をつけて、座った。石段が、氷のようだった。', 'You sat down with your back to the door. The step was like ice.'), { on: () => { setMusic('memory'); ambience('rain', 0.3); } }) },
    voice('hisako', L('……どなた。……いいの。名乗らないで。あの人だと、思うことにしますから', '...Who is it? ...No, don’t tell me. I’ll pretend that it’s him.')),
    voice('hisako', L('泣くお稽古を、しておりましたの。……だめね。寒いと、涙が出ませんのよ', 'I was practising my crying. ...It’s no use. The tears won’t come when you’re cold.')),
    { k: 'choose', id: 'door', q: L('戸の向こうへ', 'To the other side of the door'), options: [
      { label: L('羽織を、戸の隙間へ押し込む', 'Push a coat under the door'), value: 'a', then: [voice('hisako', L('……あら。……お線香と、すこし、お砂糖の匂い。……あなたね', '...Oh. ...Incense. And just a little sugar. ...It’s you.'))] },
      { label: L('「冷えるぞ」と言う', 'Say, “It’s cold out”'), value: 'b', then: [voice('hisako', L('…………ずるいわ。それを、おっしゃるのは', '......That’s not fair. Saying that.'))] },
      { label: L('何も、言わない', 'Say nothing'), value: 'c', then: [voice('hisako', L('……ふふ。そっくり。何も言わないで、そこにいるところ', '...Heh. Just like him. Sitting there, not saying a word.'))] },
    ] },
    voice('hisako', L('わたくし、待たれたことが、ありませんでしたの。……まだ、そこに、いらっしゃる？', 'No one has ever waited for me before. ...Are you still there?'), { lead: 500 }),
    cap(L('戸を、一度だけ叩いた。', 'You knocked on the door, just once.'), { on: sfx.heart }),
    voice('hisako', L('……そう', '...Good.')),
  ] },
  haitani: { title: L('三つのお願い', 'Three Requests'), beats: [
    { ...shut, cam: { z: 1.3, x: 50, y: 66 }, ...cap(L('戸に背中をつけて、座った。石段が、氷のようだった。', 'You sat down with your back to the door. The step was like ice.'), { on: () => { setMusic('memory'); ambience('rain', 0.3); } }) },
    voice('haitani', L('……お客様。お風邪を召します。どうか、お戻りを', '...You will catch cold out there. Please, go back inside.')),
    cap(L('戻らなかった。', 'You did not go back.')),
    voice('haitani', L('……困りましたな。では、お願いを、三つばかり。廊下の端に、鳴る床板がございます。どうか、直さずに', '...Oh dear. Then I have three requests. There is a board that creaks at the end of the corridor. Please, do not have it mended.')),
    voice('haitani', L('旦那様が、夜中に台所へいらっしゃると、それで分かりましたもので。……二つめ。門の灯りは、つけておいてくださいませ', 'That was how I knew the master was up and heading for the kitchen. ...Second. Please leave the light on at the gate.')),
    voice('haitani', L('三つめは。……いえ。お忘れください', 'And the third... No. Please forget it.'), { lead: 500 }),
    { k: 'choose', id: 'door', q: L('戸の向こうへ', 'To the other side of the door'), options: [
      { label: L('聞かせてほしい', 'Tell me'), value: 'a', then: [voice('haitani', L('……「ご苦労」と。どなたかに、一度だけ。……旦那様は、おっしゃらない方でしたので', '...“Well done.” Just once, from someone. ...The master was never one to say it.'))] },
      { label: L('出てきたら、聞く', 'Tell me when you’re out'), value: 'b', then: [voice('haitani', L('……はい。では。……出ましてから', '...Yes. Very well. ...When I am out.'))] },
      { label: L('忘れない', 'I won’t forget'), value: 'c', then: [voice('haitani', L('……いけません。そう、お優しいのは。……寒さより、こたえます', '...You mustn’t be so kind. ...It is harder to bear than the cold.'))] },
    ] },
    cap(L('戸の向こうで、床を拭く音がしていた。いつまでも、していた。', 'Behind the door, someone was wiping the floor. It went on and on.'), { on: sfx.heart }),
  ] },
  makabe: { title: L('十一人', 'Eleven People'), beats: [
    { ...shut, cam: { z: 1.3, x: 50, y: 66 }, ...cap(L('戸に背中をつけて、座った。石段が、氷のようだった。', 'You sat down with your back to the door. The step was like ice.'), { on: () => { setMusic('memory'); ambience('rain', 0.3); } }) },
    voice('makabe', L('……そちらから、開けることは、できませんよ。証しが、ありませんので', '...You cannot open it from your side. You have no proof.')),
    voice('makabe', L('合理的な判断でした。私でも、私に入れます', 'It was a rational decision. I would have voted for me, too.')),
    { k: 'choose', id: 'door', q: L('戸の向こうへ', 'To the other side of the door'), options: [
      { label: L('すまない、と言う', 'Say you’re sorry'), value: 'a', then: [voice('makabe', L('却下します。……謝られると、怒れなくなりますので', 'Overruled. ...If you apologize, I can no longer be angry.'))] },
      { label: L('なぜ話さない、と訊く', 'Ask why he won’t talk'), value: 'b', then: [voice('makabe', L('……話せば、私は出られます。ですが、代わりに、出られなくなる人が、十一人いるのです', '...If I talked, I could walk out. But then there are eleven people who could not.'))] },
      { label: L('黙って、座っている', 'Just sit there'), value: 'c', then: [voice('makabe', L('……ええ。それが、いちばん、助かります', '...Yes. That helps more than anything.'))] },
    ] },
    voice('makabe', L('弔辞ですが。……一行目が、書けました。「先生は、寒がりでした」', 'About the eulogy. ...I have the first line. “He always felt the cold.”'), { lead: 500 }),
    cap(L('紙に、何かを書く音がした。少しずつ、間が、長くなっていった。', 'You heard a pen on paper. Little by little, the pauses grew longer.'), { on: sfx.heart }),
  ] },
  chiyo: { title: L('寒い、寒い', 'Cold, Cold'), beats: [
    { ...shut, cam: { z: 1.3, x: 50, y: 66 }, ...cap(L('戸に背中をつけて、座った。石段が、氷のようだった。', 'You sat down with your back to the door. The step was like ice.'), { on: () => { setMusic('memory'); ambience('rain', 0.3); } }) },
    voice('chiyo', L('……足音で分かるよ。この家で、そんなに遠慮して歩くのは、あんただけだ', '...I know those footsteps. You’re the only one in this house who walks as if you’re sorry to be here.')),
    voice('chiyo', L('寒いねえ。……言ってみると、楽になるもんだ。寒い、寒い。ほら、あんたも', 'It’s cold. ...Feels better if you say it. Cold, cold. Go on, you too.')),
    { k: 'choose', id: 'door', q: L('戸の向こうへ', 'To the other side of the door'), options: [
      { label: L('寒い', 'It’s cold'), value: 'a', then: [voice('chiyo', L('そうだろう。……二人で言うと、ちょっと、ぬくいだろ', 'Isn’t it just. ...Two of us saying it, though. That’s a bit warmer.'))] },
      { label: L('寒くない', 'I’m not cold'), value: 'b', then: [voice('chiyo', L('嘘おっしゃい。歯が鳴ってるよ', 'Don’t you fib. I can hear your teeth.'))] },
      { label: L('何か、うたって', 'Sing me something'), value: 'c', then: [voice('chiyo', L('……子守唄しか、知らないよ。……一度も、うたってやれなかったんだ', '...I only know a lullaby. ...I never got to sing it to anyone.'))] },
    ] },
    cap(L('戸の向こうで、細い歌がはじまった。誰に聞かせる歌なのかは、言わなかった。', 'Behind the door, a thin voice began to sing. She did not say who it was for.'), { lead: 500 }),
    voice('chiyo', L('……さ。あんたは、寝な。年寄りの朝は、早いんだから', '...There. Now off to bed with you. Old folk are up early.'), { on: sfx.heart }),
  ] },
};

// ================================================================ 三幕。戸の前へ行く

const VISIT: By<[string, string]> = {
  renji: [L('……おう。……歯が、うるせえんだよ。自分のが', '...Hey. ...My teeth are so damn loud.'), L('……親父の、留守電さ。……あの息。……いまの、俺のと、同じ音なんだよ', '...Dad’s voicemail. ...That breathing. ...It sounds just like mine does now.')],
  hisako: [L('……まだ、平気ですわ。……白檀って。寒いと、香りませんのね', '...I’m quite all right. ...Did you know? Sandalwood has no scent in the cold.'), L('……わたくし、いま。……なんのお話を、しておりましたかしら', '...Forgive me. ...What was I just talking about?')],
  haitani: [L('……はい。……灰谷で、ございます。……なんなりと', '...Yes. ...Haitani speaking. ...How may I help?'), L('……旦那様。……お湯を。……ただいま、お持ちいたします', '...Master. ...Your hot water. ...I’ll bring it at once.')],
  makabe: [L('……時刻を。……いえ、結構です。聞かないほうが、長く、もちます', '...The time, please. ...No, don’t. I’ll last longer if I don’t know.'), L('……寒い、という証言は。……本人にしか、できないものですね', '...“It is cold.” ...That is a statement only the person who feels it can make.')],
  chiyo: [L('……喋ってないとね。……寝ちまいそうでね', '...I’ve got to keep talking. ...Or I’ll nod off.'), L('……兄さん？　……なんだ、あんたか。……いま、そこに、いた気がしてね', '...Brother? ...Oh, it’s you. ...I could have sworn he was there just now.')],
};
/** 戸の前に立つ。証しを握っていれば、ここで開けられる */
export const visit = (p: PersonId, n: number, can: boolean, swap = false): Beat[] => [
  { ...shut, cam: { z: 1.12, x: 50, y: 62 }, ...cap(L('庭を抜けて、蔵の戸の前に立った。', 'You crossed the garden and stood before the storehouse.'), { on: () => { sfx.steps(); setMusic('off'); ambience('rain', 0.45); } }) },
  voice(p, VISIT[p as Occupant][Math.min(1, n)]!, { cam: { z: 1.34, x: 50, y: 60, ms: 9000 } } as Partial<Beat>),
  ...(can ? [
    cap(L('証しは、懐にある。見せれば、戸は開く。……約束は、破ることになる。', 'The proof is inside your jacket. Show it, and the doors will open. ...And you will have broken your promise.'), { on: sfx.heart }),
    ...(swap ? [cap(L('そして、帳を閉じたら、次にここへ入るのは、あなたになる。', 'And once the Ledger is closed, the next one in here will be you.'), { on: sfx.heart })] : []),
    { k: 'choose', id: 'reveal', q: L(`${nm(p)}の証しを`, `The proof for ${nm(p)}`), options: [{ label: L('見せて、戸を開ける', 'Show it. Open the doors'), value: 'open', then: [] }, { label: L('まだ、しまっておく', 'Keep it hidden for now'), value: 'keep', then: [] }] } satisfies Beat,
  ] : [cap(L('出してやるには、証しが要る。それは、まだ、あなたの手にない。', 'Getting them out takes proof. You do not have it yet.'), { on: sfx.heart })]),
];

// ================================================================ 戸が開く

const OPEN: By<Beat[]> = {
  renji: [
    say('renji', 'shaken', L('……出すなって、言ったろ。……保証人、兄貴なんだよ。俺が、勝手に、書いた', '...I told you not to. ...The guarantor. It’s my brother. I signed his name.')),
    say('soichi', 'angry', L('馬鹿者！　そんなことで、死ぬ気だったのか！', 'You idiot! You were going to die over that!?'), { on: sfx.drum }),
    cap(L('総一は、自分の上着を、蓮司の肩にかけた。', 'Soichi took off his jacket and put it around Renji’s shoulders.')),
    say('soichi', 'normal', L('……私の名だ。使うなら、先に、訊け', '...It’s my name. If you’re going to use it, ask me first.')),
    say('renji', 'sad', L('……兄貴。……さみいよ', '...Bro. ...I’m so cold.'), { lead: 600 }),
    cap(L('蓮司は、あなたを見なかった。通りすぎるとき、一度だけ、袖をつかんだ。', 'Renji did not look at you. But as he passed, just once, he caught hold of your sleeve.'), { on: sfx.heart }),
  ],
  hisako: [
    say('hisako', 'shaken', L('……お読みになったのね。あの方の、名を', '...You read it out, then. His name.')),
    say('hisako', 'angry', L('憎みますわ。……一生。……生きて、憎んでさしあげます', 'I shall hate you for it. ...All my life. ...I’ll live, and I’ll hate you.')),
    say('chiyo', 'angry', L('なんでもいいから、湯を沸かしな！　早く！', 'Hate whoever you like! Somebody boil some water! Quick!'), { on: sfx.drum }),
    cap(L('湯呑みを両手で包んで、緋沙子は、しばらく動かなかった。', 'Hisako wrapped both hands around the cup, and for a while she did not move.')),
    say('hisako', 'sad', L('……いやだわ。あたたかいと、涙が、出ますのね', '...Oh, dear. So it’s when you get warm that the tears come.'), { lead: 600, on: sfx.heart }),
  ],
  haitani: [
    say('haitani', 'shaken', L('……お見せに、なりましたか。……泥棒で、よろしかったのに', '...So you have shown them. ...I would gladly have stayed a thief.')),
    say('soichi', 'shaken', L('灰谷。……親父の炭代を。お前が、出していたのか', 'Haitani. ...My father’s charcoal. You were paying for it?')),
    say('haitani', 'normal', L('……いえ。旦那様の、ツケで、ございます', '...No, sir. It is on the master’s tab.')),
    say('soichi', 'normal', L('払う。私が払う。……六年分だ。何が要る', 'I’ll pay it. I will. ...All six years. What do you need?')),
    say('haitani', 'sad', L('……では。お茶の葉を。……昨夜から、切れておりまして', '...Then, some tea leaves, sir. ...We have been out since last night.'), { lead: 600, on: sfx.heart }),
  ],
  makabe: [
    say('makabe', 'shaken', L('……出てしまいました。……十一人の判決が。これで、やり直しに、なります', '...I am out. ...Eleven verdicts. They will all have to be tried again.')),
    say('renji', 'angry', L('やり直しゃいいだろ！　……生きてんだから。お前も、そいつらも', 'So try them again! ...They’re alive. So are you.')),
    say('makabe', 'normal', L('……そう、ですね。……寒かった', '...Yes. I suppose so. ...It was cold.'), { lead: 500 }),
    say('makabe', 'sad', L('……寒かったです', '...It was so cold.'), { lead: 500 }),
    cap(L('子供のように、二度言った。蓮司が、黙って、湯を渡した。', 'Makabe said it twice, like a child. Without a word, Renji held out a cup of hot water.'), { on: sfx.heart }),
  ],
  chiyo: [
    say('chiyo', 'shaken', L('……聞かれちまったねえ。あの子のことを', '...So now you all know. About that child.')),
    say('renji', 'angry', L('いいから、喋んな！　乗れ。背中、貸すから', 'Never mind that, don’t talk! Get on. I’ll carry you.')),
    say('chiyo', 'normal', L('いいんだよ。……六十年、寒いところに置いてたのは、あの子のほうさ', 'It’s all right. ...That child’s the one who was left out in the cold. For sixty years.')),
    say('chiyo', 'sad', L('……やっと、出してやれたよ', '...I finally let them out.'), { lead: 600, on: sfx.heart }),
  ],
};
/** 証しが示されて、戸が開いてから、座敷へ戻るまで */
export const opened = (p: PersonId, swap: false | 'later' | 'now' = false): Beat[] => [
  { place: 'black', ...cap(L(`香典帳に、${nm(p)}の証しを貼った。`, `You pasted the proof for ${nm(p)} into the Ledger.`), { on: () => { setMusic('off'); ambience('rain', 0.3); sfx.page(); } }) },
  { ...shut, cam: { z: 1.36, x: 50, y: 58 }, shock: 'pulse', ...cap(L('錠が、落ちた。', 'The lock dropped.'), { on: () => { sfx.clang(); sfx.heart(); } }) },
  { ...open, cam: { z: 1.08, x: 56, y: 60 }, ...cap(L(`${nm(p)}は、壁を伝って出てきた。唇に、色がなかった。`, `${nm(p)} came out, leaning on the wall. There was no colour in those lips.`), { on: () => { sfx.shut(0.5); setMusic('memory'); } }) },
  ...OPEN[p as Occupant],
  ...(swap ? yours(p, swap) : [cap(L('次に誰を入れるのかと、誰かが訊いた。', 'Someone asked who would go in next.'), { place: 'black', on: () => setMusic('off') }),
  say('chiyo', 'normal', L('入れろとは、言われたよ。……入れ続けろとは、言われちゃいないね', 'He told us to put someone in. ...He never told us to keep someone in.'))]),
];
/** 試作の規則。次は誰かと、誰も訊かない */
const yours = (p: PersonId, when: 'later' | 'now'): Beat[] => [
  cap(L('次は誰かと、誰も訊かなかった。全員が、あなたを見た。', 'No one asked who would go in next. They all looked at you.'), { place: 'black', on: () => { setMusic('off'); sfx.heart(); } }),
  p === 'renji' ? say('renji', 'shaken', L('……ばか。……次、あんたじゃねえか', '...You idiot. ...That means you’re next.')) : say('renji', 'shaken', L('……いいのかよ。次、あんたなんだぞ', '...You sure about this? You’re next, you know.')),
  when === 'later' ? say('hina', 'normal', L('帳、閉じるまでは、いいんだよね。……ゆっくり、やろ？', 'Not until the Ledger’s closed, though, right? ...So let’s take our time.'))
    : say('hina', 'normal', L('……帳、もう、閉じちゃうね', '...The Ledger’s about to close, huh.')),
];

// ================================================================ 三幕の座

/** 蔵に声だけの者がいる、三幕の口火 */
const ON_LINE: By<string> = {
  renji: L('……聞こえてるよ。続けろって。……静かなのが、いちばん、こたえる', '...I can hear you. Keep going. ...The quiet’s the worst part.'),
  hisako: L('……どうぞ、続けて。……皆さまのお声が、すると。すこし、暖かい気が、いたしますの', '...Please, go on. ...When I can hear your voices. It feels a little warmer.'),
  haitani: L('……電話口より、失礼いたします。……どうぞ、お構いなく', '...Do forgive me for joining by telephone. ...Please, carry on.'),
  makabe: L('……記録を、続けてください。……私の分も', '...Please continue the record. ...For my part, too.'),
  chiyo: L('……はいはい。……耳だけは、まだ、達者だよ', '...Yes, yes. ...My ears still work, at least.'),
};
const line = (who: PersonId, expr: Expr, text: string, more: Partial<Line> = {}): Line => ({ who, expr, text, ...more });
export const onLine = (p: PersonId): Line[] => [
  { text: L('空いた座布団の上に、黒電話が載っている。受話器は、外したままだ。', 'A black telephone sits on the empty cushion. The receiver has been left off the hook.') },
  line(p, 'shaken', ON_LINE[p as Occupant]),
];
/** 死因が寒さだと分かった、すぐあと。座敷の全員が、同じことに気づく */
export const sameThing = (g: GameState): Line[] => {
  const k = g.kura;
  if (!k) return [];
  const inside = k.state === 'shut' ? k.who : null;
  const a: PersonId = inside === 'renji' ? 'hisako' : 'renji', b: PersonId = inside === 'haitani' ? 'soichi' : 'haitani';
  return inside ? [
    { text: L('座敷の全員が、黒電話を見た。', 'Everyone in the room looked at the black telephone.'), sound: sfx.heart },
    line(a, 'shaken', a === 'renji' ? L('……おい。……蔵、いま、何度だ', '...Hey. ...How cold is it in the storehouse right now?') : L('……ねえ。……お蔵は、いま、何度ですの', '...Tell me. ...How cold is it in the storehouse now?')),
    line(b, 'shaken', b === 'haitani' ? L('……昨夜の書斎より、冷えております', '...Colder than the study was last night.') : L('……昨夜の書斎より、寒いはずだ', '...It must be colder than the study was last night.')),
    inside === 'chiyo' ? line('soichi', 'normal', L('……では我々は、同じことをしているのか。……親父を、殺した者と', '...Then we are doing the very same thing. ...As whoever killed my father.'))
      : line('chiyo', 'normal', L('……じゃあ、あたしらは、同じことをしてるんだね。……兄さんを殺したやつと', '...Then we’re doing the very same thing. ...As whoever killed my brother.')),
  ] : [
    line('renji', 'shaken', L('……待てよ。じゃあ、さっき、俺たちがやったのって', '...Wait. Then what we did, just now...')),
    line('chiyo', 'normal', L('……同じことだよ。火のないところへ、ひとり、入れたのさ', '...The very same thing. We put someone where there was no fire.')),
  ];
};
/** 蔵から、電話ごしに白状したあと。手元が見えないので、言うことが変わる */
export const byPhone: Partial<Record<PersonId, Line[]>> = {
  makabe: [
    line('renji', 'shaken', L('おい真壁。……お前、歯、鳴ってんぞ', 'Hey, Makabe. ...I can hear your teeth.')),
    line('makabe', 'shaken', L('……笑うと、ばれる気がしたのです。……三年間、ずっと。……寒くても、震えないように、しておりました', '...I thought that if I ever smiled, everyone would know. ...For three years. ...Even in the cold, I tried not to shiver.')),
    line('renji', 'angry', L('震えろよ、そこは！　……早く、出してやれよ、三人目！', 'That’s when you’re supposed to shiver! ...Get him out of there, third child! Hurry!'), { loud: true }),
  ],
  chiyo: [
    line('hisako', 'normal', L('……お名前は、ございましたの？', '...Did the child have a name?')),
    line('chiyo', 'normal', L('……あるよ。……さっきから、呼んでる。……ここは、誰にも、聞こえないと思ってね', '...Yes. ...I’ve been calling it, all this time. ...I thought no one could hear me in here.')),
    line('renji', 'shaken', L('聞こえてるよ、ばあちゃん。……三人目、頼む。開けてくれ', 'We can hear you, Auntie. ...Third child, please. Open the door.')),
  ],
};
/** 札を手渡せないとき */
export const cardByPhone = (name: string): string => L(`電話の声が、しまい場所を教えた。札「${name}」を得た。`, `The voice on the phone told you where to look. Card obtained: “${name}.”`);

/** 三幕で、様子をうかがったとき。閉じ込めたあとの、それぞれの顔 */
const GUILT: Record<PersonId, string> = {
  soichi: L('紙に、名を書いた。……誰の名かは、言わん。だが、手が、まだ冷たい', 'I wrote a name on that paper. ...I won’t say whose. But my hand is still cold.'),
  hisako: L('扇の陰で、書きましたのよ。ひとの名を。……自分でも驚くほど、きれいな字でしたわ', 'I wrote it behind my fan. Somebody’s name. ...My handwriting was so lovely, it frightened me.'),
  renji: L('……三枚のうちの、一枚。俺なんだよ。……俺が、入れたんだ', '...One of those three slips was mine. ...I helped put them in there.'),
  chiyo: L('耳が、電話のほうを向いちまってね。……誰も、寝られやしないよ', 'My ears keep turning to that telephone. ...Nobody’s going to sleep tonight.'),
  makabe: L('多数決は、合理的な制度です。……今夜まで、そう思っていました', 'A majority vote is a rational system. ...Until tonight, I believed that.'),
  haitani: L('お湯は、沸かし続けております。……戸が開きましたら、すぐに、お出しできますように', 'I am keeping the water hot. ...So that it will be ready the moment those doors open.'),
  hina: L('……ねえ。電話の息、聞こえる？　……さっきより、ゆっくりになってるよ', '...Hey. Can you hear the breathing on the phone? ...It’s slower than before.'),
};
const THAW: Partial<Record<PersonId, string>> = {
  renji: L('……許したわけじゃ、ねえからな。……でもさ。戸が開いたとき、親父かと、思ったんだ', '...I haven’t forgiven you. ...But you know. When that door opened, I thought it was Dad.'),
  hisako: L('憎んでおりますわよ。……ですから、あなたのお湯は、うんと熱くしておきました', 'I do hate you. ...That’s why I made your cup especially hot.'),
  haitani: L('お湯が、熱うございました。……それだけのことが、あれほど、ありがたいとは', 'The water was hot. ...I had no idea that so small a thing could mean so much.'),
};
const RESENT: Partial<Record<PersonId, string>> = {
  renji: L('……話しかけんなって。……俺の代わりに、真壁が入ってんだぞ。……礼なんか、言えるかよ', '...I said don’t talk to me. ...Makabe’s in there instead of me. ...You think I can thank you for that?'),
  hisako: L('お庭の灯りを、ご覧になって。……あの方のおうちの、窓ですのよ。……まだ、何も知らないで、眠っていらっしゃる', 'Do you see that light, past the garden? ...That’s his house. ...They’re asleep. They don’t know yet.'),
  haitani: L('……旦那様に、申し開きが、できません。……いえ。真壁様が入られたことのほうが、よほど', '...I cannot face the master. ...No. That Mr. Makabe is in there weighs on me far more.'),
};
export const kuraTalk = (g: GameState, p: PersonId): string | undefined => {
  const k = g.kura;
  if (!k || g.act !== 2) return undefined;
  if (k.state === 'open') return k.who === p ? THAW[p] : undefined;
  return (resents(g, p) && RESENT[p]) || GUILT[p];
};
/** 蔵の前で約束を破られた者か。暴いただけの者とは、順番で見分ける（証言が、二幕の終わりより後に入る） */
const broke = (g: GameState, p: PersonId): boolean => g.testimonies.at(-1)?.witness === p;
export const resents = (g: GameState, p: PersonId): boolean => g.kura?.who === 'makabe' && broke(g, p) && p in RESENT;

export const YOU_NEXT = L('次に蔵へ入るのは、あなた', 'You go into the storehouse next');
/** 頼まれる側の、最後のひとこと。暴くか黙るかを選ぶときに見せる */
export const PLEA: Partial<Record<PersonId, string>> = {
  makabe: L('開けないでください。私が人間だと知れれば、十一人の判決が、無効になります', 'Do not open it. If they learn what I am, eleven verdicts become void.'),
  chiyo: L('いいから、黙っておいで。あの子を、恥にしたくないんだよ', 'Just keep quiet. I won’t have that child turned into something shameful.'),
};

// ================================================================ 夜明け前の電話

const LAST: By<string[]> = {
  renji: [
    L('……あー。……俺。……なんか、あったかく、なってきた。……これ、やべえやつだよな', '...Uh. ...It’s me. ...I’m starting to feel warm. ...That’s a bad sign, isn’t it.'),
    L('……言うなよ。……あんたが、黙ってりゃ。……俺、最後まで、兄貴の弟で、いられんだ', '...Don’t tell them. ...If you keep quiet. ...I get to be his brother, right to the end.'),
  ],
  hisako: [
    L('……もしもし。……ふふ。お電話って、いいものね。……誰かが、出てくださるの', '...Hello? ...Heh. Telephones are lovely, aren’t they. ...Someone picks up.'),
    L('……あの方の、赤ちゃん。……女の子ですって。……だから。ね。お願い', '...His baby. ...It’s a little girl, they say. ...So, please. For me.'),
  ],
  haitani: [
    L('……お客様。……門の灯りは。……ついて、おりますか', '...Our guest. ...The light at the gate. ...Is it on?'),
    L('……でしたら、もう。……結構で、ございます。……旦那様に。恥を、おかかせに、なりませんよう', '...Then that is enough. ...That will do. ...Please. Do not let the master be shamed.'),
  ],
  makabe: [
    L('……十一人の、名前を。……順に、言っていました。……七人目で、つかえます', '...I was saying their names. ...All eleven, in order. ...I keep getting stuck at the seventh.'),
    L('……開けないで、ください。……私ひとりで、十一人が、家に帰れる。……計算は、合っています', '...Don’t open it. ...One of me, and eleven of them get to stay home. ...The sum is correct.'),
  ],
  chiyo: [
    L('……あの子の名をね。……呼んでたんだよ。……声が、出るうちに', '...I’ve been calling that child’s name. ...While I still have a voice.'),
    L('……いいから。……あんたも、黙っておいで。……もうじき、会えるんだ', '...It’s all right. ...You just keep quiet, now. ...I’ll be seeing them soon.'),
  ],
};
export const lastCall = (p: PersonId, swap = false): Beat[] => [
  { place: 'black', k: 'hold', ms: 1300, on: () => { setMusic('off'); ambience('rain', 0.1); } },
  { ...phone, cam: { z: 1.02 }, ...cap(L('電話が、鳴った。', 'The telephone rang.'), { shock: 'pulse', on: sfx.ring }) },
  ...LAST[p as Occupant].map((t, i) => voice(p, t, { lead: 700, slow: L(104, 54), cam: { z: 1.14 + i * 0.14, x: 58, y: 48, ms: 14000 } } as Partial<Beat>)),
  cap(L('香典帳は、膝の上にある。証しは、懐にある。', 'The Ledger is on your lap. The proof is inside your jacket.'), { on: sfx.heart }),
  ...(swap ? [cap(L('出してやれば、次に入るのは、あなただ。', 'Let them out, and the next one in is you.'), { lead: 400, on: sfx.heart })] : []),
];
/** どちらも、取り返しがつかない。黙るほうだけは、もう一度訊く */
export const lastAsk = (p: PersonId, sure: boolean): Beat[] => [
  ...(sure ? [
    { ...phone, cam: { z: 1.34, x: 58, y: 48 }, ...cap(L('受話器を耳に当てたまま、何も言わなかった。', 'You held the receiver to your ear, and said nothing.')) },
    voice(p, THANKS[p as Occupant], { lead: 900, slow: L(150, 78) }),
  ] : []),
  { ...phone, cam: { z: sure ? 1.42 : 1.28, x: 58, y: 48 }, k: 'choose', id: 'last', q: sure ? L('……このまま、受話器を置くのか', '...Will you hang up like this?') : L('電話に、答える', 'Answer the call'), options: [
    { label: sure ? L('待て。証しを、見せる', 'Wait. Show the proof') : L('証しを、見せる', 'Show the proof'), value: 'open', then: [] },
    { label: sure ? L('受話器を、置く', 'Hang up') : L('黙っている', 'Say nothing'), value: 'silent', then: [] },
  ] },
];
/** 口止め料を受け取ったときと、同じ礼 */
const THANKS: By<string> = {
  renji: L('……恩に、着る', '...I owe you one'), hisako: L('……ふふ。いい子', '...Heh. Good child'), haitani: L('……御恩は、忘れません', '...I will not forget your kindness'),
  makabe: L('……合意、成立です。……ありがとう', '...Then we have an agreement. ...Thank you'), chiyo: L('……いい子だ', '...Good child'),
};

// ================================================================ 朝まで、開かなかった

const RELIC: By<{ sign: string; letter: string[]; left: string; who: PersonId; ask: string }> = {
  renji: {
    letter: [L('黙っててくれて、', 'You kept quiet.'), L('ありがとな。', 'Thanks for that.')], sign: L('蓮司', 'Renji'),
    left: L('紙には、マッチが一本、はさんであった。「当たり」。最後まで、擦っていなかった。', 'Tucked inside was a single match. “Winner.” He had never struck it.'),
    who: 'soichi', ask: L('……弟が、人間だと。……お前は、知っていたのか', '...My brother was human. ...And you knew?'),
  },
  hisako: {
    letter: [L('約束を、守ってくださって。', 'You kept your promise.'), L('ごきげんよう。', 'Goodbye, dear.')], sign: L('緋沙子', 'Hisako'),
    left: L('男物の傘は、乾いたままだった。抱えた形に、布が、くぼんでいた。', 'The man’s umbrella was still dry. The cloth had kept the shape of her arms.'),
    who: 'renji', ask: L('……知ってたのかよ。緋沙子さんが、人間だって。……朝まで、ずっと？', '...You knew? That Hisako was human? ...All night long?'),
  },
  haitani: {
    letter: [L('お約束、', 'I am grateful'), L('ありがとう存じました。', 'that you kept your word.')], sign: L('灰谷', 'Haitani'),
    left: L('蔵の床は、隅まで、磨き上げてあった。体を、温めようとしたのだ。', 'The storehouse floor had been polished into every corner. He had been trying to keep warm.'),
    who: 'soichi', ask: L('……四十年、うちにいた男だぞ。……知っていて、黙っていたのか', '...He was with this family for forty years. ...You knew, and you said nothing?'),
  },
  makabe: {
    letter: [L('守秘義務に、', 'I am grateful for'), L('感謝します。', 'your confidentiality.')], sign: L('真壁', 'Makabe'),
    left: L('弔辞が、書き上がっていた。最後の一行は、「父へ」だった。', 'The eulogy was finished. The last line read, “To my father.”'),
    who: 'renji', ask: L('……知ってたのかよ。あいつが、人間だって。……あんなに、寒がってたのに', '...You knew? That Makabe was human? ...You heard how cold it was in there.'),
  },
  chiyo: {
    letter: [L('あの子の名を、', 'That child’s name.'), L('頼んだよ。', 'Look after it for me.')], sign: L('千代', 'Chiyo'),
    left: L('紙の裏に、名がひとつ。誰にでも読めるように、大きな字で書いてあった。', 'On the back was a name. She had written it large, so that anyone could read it.'),
    who: 'renji', ask: L('……ばあちゃんのこと。……知ってて、黙ってたのかよ', '...You knew about Auntie. ...And you didn’t say anything?'),
  },
};
export const stayed = (p: PersonId): Beat[] => {
  const r = RELIC[p as Occupant];
  return [
    { ...phone, cam: { z: 1.3, x: 58, y: 48 }, ...cap(L('線の向こうで、息が聞こえていた。ひとつずつ、数えた。', 'You could hear breathing on the other end. You counted, one breath at a time.'), { on: () => { sfx.breath(0); } }) },
    { k: 'hold', ms: 2600, on: () => sfx.breath(3) },
    cap(L('いつからか、数えるものが、なくなっていた。', 'At some point, there was nothing left to count.'), { lead: 900, on: () => ambience('off') }),
    { place: 'black', k: 'hold', ms: 2200 },
    { ...morning, cam: { z: 1.04, y: 60 }, ...cap(L('空が白むころ、錠は、ひとりでに落ちた。', 'As the sky turned pale, the lock dropped on its own.'), { lead: 600, on: () => sfx.clang() }) },
    cap(L('総一が、戸を引いた。長いあいだ、誰も、中へ入らなかった。', 'Soichi pulled the doors open. For a long time, no one went in.'), { cam: { z: 1.3, x: 50, y: 58, ms: 12000 } } as Partial<Beat>),
    cap(L(`${nm(p)}は、あなたに宛てて、紙を一枚、残していた。`, `${nm(p)} had left a single sheet of paper. It was addressed to you.`), { lead: 500 }),
    { k: 'letter', text: r.letter, sign: r.sign, on: sfx.page },
    { place: 'black', ...cap(r.left, { lead: 600, on: sfx.heart }) },
    { ...ring(r.who, 'shaken', r.ask), lead: 700 },
    cap(L('誰も、怒鳴らなかった。怒鳴られたほうが、よかった。', 'No one shouted. It would have been easier if they had.')),
    ring('hina', 'shaken', L('……知ってて、言わなかったの？', '...You knew, and you didn’t tell?'), { lead: 600 }),
    cap(L('ひなは、責めているのではなかった。ほんとうに、訊いていた。', 'Hina was not accusing you. She really was asking.'), { on: sfx.heart }),
  ];
};

// ================================================================ 返ってくる

/** 引導の前。ひなは、はじめから知っていた */
export const kuraEcho = (g: GameState, said: Said): Beat[] => {
  const k = g.kura;
  if (!k) return [];
  const h = (text: string, more: Partial<Beat> = {}): Beat => say('hina', 'blank', text, more);
  const mine: Beat[] = said.wrote === 'hina' ? [h(L('うちの名前、書いてくれたの、あんたでしょ。……あれ、正解だったよ。うちなら、寒くなかったのに', 'You were the one who wrote my name, weren’t you. ...That was the right answer. I wouldn’t have been cold.'))] : [];
  if (k.state === 'lost') return [
    h(L(`蔵のこと。……うち、知ってたよ。${CALLED[k.who]}が、人間だって`, `About the storehouse. ...I knew. That ${CALLED_EN[k.who]} was human.`)),
    h(L('だって、機械は、うちだもん。……ほかは、みんな人間に、決まってるじゃん', 'I mean, I’m the machine. ...So everyone else had to be human, right?')),
    ...mine,
    h(L('言えば、出してあげられた。でも、言ったら、うちだって、ばれるから。……黙ってた', 'If I’d said so, you could’ve let them out. But then you’d know it was me. ...So I kept quiet.')),
    h(L('……あんたは？　なんで、黙ってたの', '...What about you? Why did you keep quiet?'), { lead: 700, on: sfx.heart }),
    { k: 'choose', id: 'why', q: L('ひなの問いに、答える', 'Answer Hina’s question'), options: [
      { label: L('約束したから', 'Because I promised'), value: 'vow', then: [h(L('……そっか。約束って、人が死んでも、守るものなんだ。……じいじに、訊いとけばよかった', '...Oh. So you keep a promise even if someone dies. ...I should’ve asked Gramps about that.'))] },
      { label: L('金をもらったから', 'Because they paid me'), value: 'money', then: [h(L('……うん。うちも、計算した。合ってた。……合ってるのに、なんで、こんなに、やなんだろ', '...Yeah. I did the math, too. It was right. ...So if it’s right, why does it feel so awful?'))] },
      { label: L('分からない', 'I don’t know'), value: 'lost', then: [h(L('……うちも。……うちら、おそろいだね', '...Me neither. ...I guess we match.'))] },
      ...(g.swap ? [{ label: L('代わりに、入りたくなかったから', 'Because I didn’t want to go in instead'), value: 'fear', then: [h(L('……それ、怖い、ってやつ？　……いいな。うちは、怖くなかったのに、黙ってた', '...Is that what being scared is? ...Lucky. I wasn’t even scared, and I still kept quiet.'))] }] : []),
    ] },
    h(L('……それ、痛い？', '...Does it hurt?'), { lead: 900 }),
    cap(L('香典帳の、最後の一行が空いていた。罪の欄だった。あなたの名の、下だった。', 'The last line in the Ledger was blank. It was the space for a sin. It was beneath your name.'), { on: sfx.heart }),
  ];
  return [
    h(L(`蔵の戸、開けたじゃん。……うち、ほんとは、知ってたんだ。${CALLED[k.who]}が、人間だって`, `You opened the storehouse. ...The truth is, I knew. That ${CALLED_EN[k.who]} was human.`)),
    h(L('だって、機械は、うちだもん。……言ったら、ばれるから、黙ってた', 'I mean, I’m the machine. ...If I’d said so, you’d have known. So I kept quiet.')),
    ...mine,
    h(L('ぎゅって、なってたのが、戸が開いたとき、なくなったの。……あれ、なんていうの', 'It was all tight, in here. And when the door opened, it went away. ...What do you call that?'), { lead: 400 }),
    cap(L('ほっとする、と言うのだ。教える間は、もう、なかった。', 'It is called relief. There was no time left to teach her the word.'), { on: sfx.heart }),
  ];
};
const CALLED: Record<PersonId, string> = { soichi: 'あの人', hisako: '緋沙子さん', renji: '蓮司おじ', chiyo: '千代ばあ', hina: 'うち', makabe: '真壁さん', haitani: '灰谷さん' };
const CALLED_EN: Record<PersonId, string> = { soichi: 'he', hisako: 'Hisako', renji: 'Uncle Renji', chiyo: 'Auntie Chiyo', hina: 'I', makabe: 'Makabe', haitani: 'Haitani' };

/** 四十九日の、空いた席 */
export const emptySeat = (p: PersonId): Beat[] => [
  { place: 'room', room: 'butsuma', art: 'hoyo', mood: 'day', motes: 'petal', cam: { z: 1.2, y: 96 }, ...cap(L('座布団が、ひとつ、空いていた。', 'One of the cushions was empty.'), { lead: 500 }) },
  ...({
    renji: [
      cap(L('茶碗の下に、マッチが一本、入れてあった。「当たり」と、紙がついている。', 'Under the rice bowl was a single match. There was a slip of paper on it. “Winner.”')),
      say('soichi', 'shaken', L('……私が、書いた。字は、親父に、習ったからな', '...I wrote that. It was Father who taught me how to write.')),
    ],
    hisako: [
      cap(L('縁側に、男物の傘が、開いて干してあった。', 'On the veranda, a man’s umbrella had been opened and set out in the sun.')),
      say('chiyo', 'normal', L('差してやりゃ、よかったのにねえ。……兄さんも。あたしらも', 'Someone should have held it over her. ...My brother. Or any of us.')),
    ],
    haitani: [
      cap(L('廊下が、少しだけ曇っていた。磨く者がいないと、三日で、こうなるという。', 'The corridor was a little dull. Three days without polishing, they say, and that is what happens.')),
      say('soichi', 'shaken', L('今朝は、私が磨いた。……「ご苦労」と。一度も、言ってやらなかった', 'I polished it myself this morning. ...“Well done.” I never said it to him. Not once.')),
    ],
    makabe: [
      cap(L('座布団の上に、預かったままだった眼鏡を、畳んで置いた。返す相手は、もういなかった。', 'On it you laid the folded glasses you had been keeping. There was no one left to give them back to.')),
      say('renji', 'shaken', L('弔辞、俺が読んだよ。……「父へ」んとこで、詰まっちまってさ', 'I read the eulogy. ...I couldn’t get past “To my father.”')),
    ],
    chiyo: [
      cap(L('位牌に、名が彫ってあった。六十年、なかった名だ。', 'There was a name carved on the tablet. For sixty years it had been blank.')),
      say('renji', 'shaken', L('毎朝、呼んでるよ。でかい声で。……ばあちゃんの分も', 'I call it out every morning. Good and loud. ...For Auntie, too.')),
    ],
  } satisfies By<Beat[]>)[p as Occupant],
  cap(L('あなたの膳は、あった。誰も、あなたのほうを、見なかった。', 'There was a place set for you. No one looked your way.'), { lead: 400 }),
  say('soichi', 'normal', L('……食え。お前が食わんと、皆、箸をつけられん', '...Eat. Until you do, no one else can start.'), { lead: 600, on: sfx.heart }),
];

// ================================================================ 三幕の口火と締め

/** 誰かが凍えているあいだの、三幕の口火。軽口は、もう出ない */
export const opening3 = (p: PersonId): Line[] => [
  ...onLine(p),
  p === 'renji' ? line('soichi', 'angry', L('……人間の証明というのは、どうやる。誰か、早く言え。弟が、凍える', '...How does one prove that a person is human? Somebody tell me, quickly. My brother is freezing.'))
    : line('renji', 'angry', L('なあ。人間の証明って、どうやんだよ。……早く言えよ、誰か。凍えちまうだろ', 'Hey. How do you even prove you’re human? ...Somebody say it, quick. We’ve got a person freezing out there.')),
  p === 'hisako' ? line('makabe', 'normal', L('……涙では、証拠になりません。奥様が、そうでしたから', '...Tears are not evidence. Madam taught us that much.'))
    : line('hisako', 'shaken', L('……泣いてみせても、いけませんのね。わたくしの涙は、誰も信じませんもの', '...Weeping won’t do it, I suppose. No one believes my tears.')),
  p === 'chiyo' ? line('haitani', 'normal', L('昨夜の話を、いたしましょう。寒かった、まずかったと。……千代様なら、そうおっしゃいます', 'Let us speak of last night. That it was cold, that the food was poor. ...Lady Chiyo would tell us to.'))
    : line('chiyo', 'normal', L('昨夜の話をしな。寒いだの、まずいだの、くだらんことをね。……それで、足りるはずだよ', 'Talk about last night. That it was cold, that the food was bad. Silly little things. ...That ought to be enough.')),
  line('hina', 'normal', L('……くだらないこと、ね', '...Silly little things. Right.')),
  { text: L('ひなは、もう隣にいない。顔を読むのは、あなた一人だ。', 'Hina is no longer beside you. From here on, you read the faces alone.') },
];
export const ending3 = (): Line[] => [
  { text: L('嘘はすべて剥がれた。', 'Every lie has been stripped away.') },
  { text: L('電話の向こうの息が、また少し、遠くなっていた。', 'On the other end of the line, the breathing had grown a little fainter.'), sound: sfx.heart },
];
/** 試作。次に入るのが、自分のとき */
export const endingYou = (): Line[] => [
  { text: L('嘘はすべて剥がれた。', 'Every lie has been stripped away.') },
  { text: L('帳を、閉じるときが来た。', 'It was time to close the Ledger.'), sound: sfx.heart },
];
