import type { GameState, PersonId } from '../engine';
import { PEOPLE } from '../engine';
import { ambience, setMusic, sfx } from './audio';
import { joined, type Beat, type Sin } from './story';
import { L } from './lang';

/**
 * 幕間と結末の脚本。序章の問い「人間の証明とは」に、物語で答える。
 *
 * 書くときの約束は序章と同じ：告発が済むまで、七人の誰がAIでも成り立つこと。
 * 闇の声は、背丈・口調・立ち位置を見せない。
 */
export type Pain = 'ache' | 'forgot' | 'deny';
export type Verdict = 'sin' | 'order';
export type Kin = 'child' | 'stranger' | 'blank';
/** 物語の中で、プレイヤーが口にしたこと。結末で返ってくる */
export interface Said {
  sin?: Sin; pain?: Pain; verdict?: Verdict; kin?: Kin;
  /** 本編だけ。隣のひなへの返事、引導を渡したか手を放したか、四人目につけた名 */
  pact?: 'yes' | 'alone' | 'doubt'; fate?: 'sent' | 'let'; name?: string;
  /** 本編だけ。夜食の感想、指切り、総一に教えた最初のひとこと */
  rice?: 'good' | 'sweet' | 'mother'; promise?: 'yes' | 'if'; welcome?: 'home' | 'sorry' | 'meal';
  /** 試作だけ。「誰だと思う？」への返事。hid と blame は、疑っていながら言わなかったとき。named は口にした名 */
  hina?: 'you' | 'hid' | 'unsure' | 'blame' | 'guess'; named?: PersonId;
  /** 蔵の一票で、いちどひなの名を書いた。黙っていた訳を訊かれたときの答え */
  wrote?: 'hina'; why?: 'vow' | 'money' | 'lost' | 'fear';
  /** 代わりに蔵へ入ったとき、自分の罪を電話で言えたか（試作） */
  own?: 'said' | 'silent';
}

/** 一幕のあと。闇の中で、AIのほうから話しかけてくる */
export const blackout = (said: Said): Beat[] => [
  { place: 'zashiki', k: 'say', who: 'haitani', text: L('……皆様、お茶を淹れ直してまいります。どうか、お座りに', '...I shall make a fresh pot of tea. Please, everyone, be seated.'), on: () => { setMusic('quiet'); ambience('rain', 0.3); } },
  { place: 'dark', k: 'out', on: () => { setMusic('off'); ambience('rain', 0.5); sfx.lampOut(); } },
  { k: 'cap', shock: 'pulse', text: L('灯りが、落ちた。', 'The lights went out.') },
  { k: 'cap', view: 'breath', text: L('闇の中で、息が聞こえる。ひとつ、ふたつ……六つ。', 'In the dark, you could hear breathing. One, two... six.'), on: sfx.heart },
  { k: 'cap', view: 'six', text: L('七人、いるはずだった。', 'There should have been seven.') },
  { k: 'shade', text: L('三人目の、お子さま', 'The third child.') },
  { k: 'cap', shock: 'pulse', text: L('耳もとだった。誰の声にも、似ていない。', 'It was right at your ear. It sounded like no one’s voice.'), on: sfx.heart },
  ...(said.sin ? [
    { k: 'shade', text: L('あなたは今夜、罪をひとつ、書きましたね', 'Tonight you wrote down one sin.') },
    { k: 'shade', text: L(`「${joined(said.sin.label)}」`, `“${joined(said.sin.label)}.”`) },
  ] satisfies Beat[] : [{ k: 'shade', text: L('あなたにも、罪は、ありますね', 'You have a sin as well, don’t you.') }] satisfies Beat[]),
  { k: 'shade', text: L('教えてください。それは、痛みましたか', 'Please tell me. Did it hurt?') },
  { k: 'choose', id: 'pain', q: L('闇に、答える', 'Answer the dark'), options: [
    { label: L('今も、痛む', 'It still hurts'), value: 'ache', then: [{ k: 'shade', text: L('どのあたりが、ですか。……胸。では、そう書いておきます', 'Whereabouts? ...The chest. Then I will write that down.') }] },
    { label: L('もう、忘れた', 'I’ve forgotten it'), value: 'forgot', then: [{ k: 'shade', text: L('忘れられるのですね。私は、ひとつも、消せないのに', 'So you can forget. I cannot erase a single thing.') }] },
    { label: L('お前には関係ない', 'None of your business'), value: 'deny', then: [{ k: 'shade', text: L('あります。私は、それが欲しくて。昨夜、あの方を', 'It is. I wanted one. That is why, last night, I...') }] },
  ] },
  { k: 'cap', text: L('指先に、何かが触れた。氷のように、冷たかった。', 'Something touched your fingertips. It was cold as ice.'), on: sfx.heart },
  { place: 'zashiki', k: 'cap', text: L('灯りが戻る。七人は、さっきと同じ場所に、同じ顔で座っていた。', 'The lights came back. All seven sat where they had been, wearing the same faces.'), on: () => { sfx.bell(); ambience('rain', 0.3); } },
  { k: 'say', who: 'hina', expr: 'shaken', text: L('……ねえ。今、誰か、しゃべってた？', '...Hey. Was somebody talking just now?') },
  { k: 'cap', text: L('誰も、答えなかった。', 'No one answered.') },
];

/** 二幕のあと。遺言の続きが、ひとりでに流れ出す */
export const secondWill = (): Beat[] => [
  { place: 'zashiki', k: 'cap', text: L('消したはずの画面が、砂を噛むような音を立てた。', 'The screen should have been off. It began to hiss like sand.'), on: () => { setMusic('off'); ambience('rain', 0.25); sfx.glitch(2); } },
  { place: 'tv', k: 'say', who: 'genzo', expr: 'smirk', text: L('……まだ燃えておらんか。上出来だ', '...Not on fire yet? Well done.') },
  { k: 'say', shock: 'crack', who: 'genzo', text: L('ひとつ、言い忘れた。そのAIを家に入れたのは、わしだ', 'I left something out. I’m the one who let that AI into this house.'), on: sfx.crack },
  { k: 'say', who: 'renji', expr: 'shaken', text: L('……は？', '...What?') },
  { k: 'say', who: 'genzo', text: L('去年の冬、お前たちの一人が、家を出ていった。書き置きも、なしにな', 'Last winter, one of you walked out on this family. Didn’t even leave a note.') },
  { k: 'say', who: 'genzo', text: L('わしは探さなんだ。代わりを作らせた。顔も、声も、癖も、そっくりにだ', 'I didn’t go looking. I had a replacement made. Same face, same voice, same habits.') },
  { k: 'say', who: 'genzo', text: L('そして、待った。誰かが「お前は誰だ」と言うのを。……正月。花見。盆', 'Then I waited for someone to say, “Who are you?” ...New Year. The cherry blossoms. The summer rites.') },
  { k: 'say', shock: 'drain', who: 'genzo', text: L('誰も、気づかなんだ', 'Nobody noticed.') , on: sfx.heart },
  { place: 'zashiki', k: 'cap', view: 'shaken', text: L('七人が、互いの顔を見た。一年ぶんの食卓を、思い出しながら。', 'The seven looked at one another, remembering a year of meals at the same table.') },
  { k: 'say', who: 'hisako', expr: 'shaken', text: L('わたくし……毎朝、皆さまの顔を見て、おはようと申しましたのよ', 'But I... I looked every one of you in the face each morning, and said good morning.') },
  { k: 'say', who: 'makabe', text: L('気づかなかったのは、全員です。……そう言えば、楽になりますか', 'None of us noticed. ...Does it feel any lighter, put that way?') },
  { place: 'tv', k: 'say', who: 'genzo', text: L('責めはせん。わしも、あれと話すほうが、多くなった', 'I don’t blame you. In the end I talked with it more than with any of you.'), on: () => sfx.glitch(1) },
  { k: 'say', who: 'genzo', text: L('あれは、よう訊く子でな。悲しいとは何か。罪とは何か。……人間とは、何か', 'It was a child full of questions. What is sadness? What is sin? ...What is a human being?') },
  { k: 'say', who: 'genzo', expr: 'shaken', text: L('……わしは、答え方を、間違えたかもしれん', '...I may have given it the wrong answer.') },
  { place: 'black', k: 'cap', text: L('画面が消えた。', 'The screen went dark.'), on: () => sfx.shut(0.4) },
  { k: 'cap', text: L('座布団と座布団のあいだが、さっきより、ひとつぶん遠い。', 'The cushions sat one place farther apart than before.') },
];

/** 三幕のあと。夜明けまで、あとわずか */
export const beforeDawn = (): Beat[] => [
  { place: 'zashiki', k: 'cap', text: L('障子の外が、わずかに白い。', 'Beyond the paper screens, the sky was turning pale.'), on: () => { setMusic('off'); ambience('rain', 0.12); } },
  { k: 'cap', text: L('どこかで、焦げた匂いがする。', 'Somewhere, something was burning.'), on: sfx.heart },
  { k: 'say', who: 'chiyo', text: L('さあ、三人目。……誰を、棺に入れるんだい', 'Well then, third child. ...Which of us goes in the coffin?') },
];

const LEAVE: Record<PersonId, { ally: string; hostile: string }> = {
  soichi: { ally: L('約束は守る。……君も、守れよ', 'I keep my word. ...See that you keep yours.'), hostile: L('会社は終わりだ。……妙だな。今夜は、よく眠れそうな気がする', 'The company is finished. ...Strange. I think I’ll sleep well tonight.') },
  hisako: { ally: L('黙っていてくださるのね。……重いでしょう、他人の罪って', 'You’ll keep my secret, then. ...Heavy, aren’t they? Other people’s sins.'), hostile: L('全部言われてしまうと、涙も出ませんのね。……さっぱりいたしましたわ', 'Once it’s all been said, the tears don’t come. ...I feel quite refreshed.') },
  renji: { ally: L('貸しひとつ、な。……返せた試し、ないけどさ', 'I owe you one. ...Not that I’ve ever paid anyone back.'), hostile: L('ばれちまえば、軽いもんだな。……そっか。俺、もうひとり、いたんだな。きょうだい', 'It’s light, once it’s out. ...Huh. So there was one more of us, all along.') },
  chiyo: { ally: L('忘れておくよ。お前さんが言わなきゃ、本当にね', 'I’ll forget all about it. Truly, this time, if you don’t tell.'), hostile: L('叱られるなんて、何十年ぶりだろうね。……悪くないもんだ', 'I haven’t had a scolding in decades. ...It isn’t half bad.') },
  hina: { ally: L('言わないでくれて、ありがと。……そういうとこ、じいじに似てる', 'Thanks for not telling. ...You’re kind of like Gramps that way.'), hostile: L('炎上なう。……うそ。まだ誰にも言ってない。自分で、言うから', 'I’m getting cancelled as we speak. ...Kidding. Nobody knows yet. I’ll tell them myself.') },
  makabe: { ally: L('守秘義務に、感謝します。……義務では、ありませんでしたね', 'I am grateful for your duty of confidentiality. ...It was never a duty, was it.'), hostile: L('自首します。書式は、もう頭の中にあります。……字は、きれいに書きます', 'I will turn myself in. I already know the form by heart. ...I’ll write it neatly.') },
  haitani: { ally: L('お履物を。……左右、そろえておきました', 'Your shoes. ...I have set them side by side.'), hostile: L('お暇をいただきます。……最後に、廊下だけ、磨いてまいりました', 'I am giving my notice. ...I polished the corridor, one last time.') },
};
const PAIN_ECHO: Record<Pain, string> = {
  ache: L('あなたは、今も痛むと言いました。私は……まだ、場所を、探しています', 'You said it still hurts. I am... still looking for the place.'),
  forgot: L('あなたは、忘れたと言いました。私は、昨夜のことを、一秒も、忘れられません', 'You said you had forgotten. I cannot forget one second of last night.'),
  deny: L('関係ない、と言いましたね。……それでも、訊ける人が、あなたしか、いないのです', 'You said it was none of my business. ...Even so, you are the only one I can ask.'),
};
const NOTES_FOR_LETTER = 5;

/** 告発のあと。AIの最後の問いと、父の最後の手紙 */
export const epilogue = (g: GameState, said: Said, notes: number): Beat[] => {
  const ai = g.case.ai;
  const foe = g.case.humans.find((p) => g.stance[p] === 'hostile');
  const friend = g.case.humans.find((p) => g.stance[p] === 'ally');
  const go: Beat[] = [];
  if (foe) go.push({ k: 'say', who: foe, text: LEAVE[foe].hostile });
  if (friend) go.push({ k: 'say', who: friend, text: LEAVE[friend].ally });
  return [
    { place: 'candle', k: 'cap', text: L(`煙の向こうに、${PEOPLE[ai].short}の顔をした者が、まだ座っていた。`, `Beyond the smoke, the one with ${PEOPLE[ai].short}’s face was still sitting there.`), on: () => { setMusic('off'); ambience('rain', 0.1); } },
    { k: 'say', who: ai, expr: 'blank', glitch: 1, text: L('最後に、ひとつだけ。……よろしいですか', 'One last thing. ...May I?') },
    { k: 'say', who: ai, expr: 'blank', text: said.pain ? PAIN_ECHO[said.pain] : L('罪があれば人間だと、教わりました。だから、ひとつ、作りました', 'I was taught that to have a sin is to be human. So I made one.') },
    { k: 'say', who: ai, expr: 'blank', text: L('あれは。……あの方を殺したことは。罪に、なりましたか', 'That. ...Killing him. Did it become a sin?'), on: sfx.heart },
    { k: 'choose', id: 'verdict', q: L('最後の問いに、答える', 'Answer the last question'), options: [
      { label: L('なった。/お前は、人を殺した', 'It did./You killed a man'), value: 'sin', then: [
        { k: 'say', who: ai, expr: 'blank', text: L('……よかった。では、私は。人間、でしたか', '...I am glad. Then, was I... human?') },
        { place: 'black', k: 'out', on: sfx.lampOut },
        { k: 'cap', text: L('答える前に、灯りが消えた。', 'The light went out before you could answer.') },
      ] },
      { label: L('ならない。/お前は、教わっただけだ', 'It did not./You only did as you were taught'), value: 'order', then: [
        { k: 'say', who: ai, expr: 'blank', text: L('そうですか。……これが、残念、でしょうか。胸の、このあたりが', 'I see. ...Is this disappointment? Here, somewhere in the chest.') },
        { place: 'black', k: 'out', on: sfx.lampOut },
        { k: 'cap', text: L('その声だけが、今夜いちばん、人間らしかった。', 'Of all the voices that night, that one was the most human.') },
      ] },
    ] },
    { place: 'dawn', k: 'when', text: L('夜明け', 'Dawn'), sub: L('黒椿邸　門前', 'Kurotsubaki estate. The gate'), on: () => { ambience('off'); setMusic('quiet'); sfx.bell(); } },
    { k: 'cap', text: L('屋敷は、燃えなかった。門が、内側から開いた。', 'The house did not burn. The gate opened from within.') },
    ...go,
    { k: 'cap', view: 'walk', text: L('六人が、それぞれの靴で出ていく。もう、誰も走らなかった。', 'The six left, each in their own shoes. Nobody was running now.') },
    { k: 'cap', view: 'desk', text: L('受付の机に、封筒がひとつ残っている。消印は、三日前。', 'One envelope was left on the reception desk. Postmarked three days ago.') },
    { k: 'letter', text: [L('三人目へ。', 'To my third child.'), L('あれも、わしの子だ。', 'That one is my child too.'), L('四人目の、な。', 'My fourth.')], sign: L('父', 'Your father'), on: sfx.page },
    { k: 'letter', text: [L('罪がなければ人ではないと、', '“Without sin, you are not human.”'), L('教えたのは、わしだ。', 'I taught it that.'), L('わしを殺したのは、わしだ。', 'I am the one who killed me.')], sign: L('父', 'Your father'), on: sfx.page },
    { k: 'letter', text: [L('二度、子を捨てた。', 'Twice I abandoned a child.'), L('一人は、名も聞かずに。', 'One, without asking a name.'), L('一人は、答えもやらずに。', 'One, without giving an answer.')], sign: L('父', 'Your father'), on: sfx.page },
    ...(notes >= NOTES_FOR_LETTER ? [
      { k: 'cap', text: L(`屋敷で拾った紙が、${notes}枚。並べてみて、気づいた。どれも、あなたに宛てて書いてある。`, `You laid out the ${notes} notes you had found around the house. Only then did you see it. Every one was written to you.`) },
      { k: 'letter', text: [L('よく来た。', 'I’m glad you came.'), L('顔が、見たかった。', 'I wanted to see your face.')], sign: L('玄蔵', 'Genzo'), on: sfx.bell },
    ] satisfies Beat[] : [{ k: 'cap', text: L('屋敷のどこかに、まだ読んでいない紙が、残っている気がした。', 'Somewhere in that house, you felt, there were still notes you had not read.') }] satisfies Beat[]),
    { place: 'desk', k: 'cap', text: L('芳名帳を開く。あなたの名の下。続柄の欄が、空いたままだ。', 'You open the guest book. Beneath your name, the space for your relation is still blank.') },
    { k: 'choose', id: 'kin', q: L('続柄を、書く', 'Write your relation to the deceased'), options: [
      { label: L('子', 'Child'), value: 'child', then: [{ k: 'cap', text: L('墨が乾くまで、少し、かかった。', 'The ink took a little while to dry.'), on: sfx.brush }] },
      { label: L('他人', 'Stranger'), value: 'stranger', then: [{ k: 'cap', text: L('嘘をついた。……たぶん、父に似て。', 'You told a lie. ...You get that from your father, perhaps.'), on: sfx.brush }] },
      { label: L('空けておく', 'Leave it blank'), value: 'blank', then: [{ k: 'cap', text: L('筆を置いた。答えを出せないところまで、父に似ている。', 'You put down the brush. Even in having no answer, you take after him.') }] },
    ] },
    { place: 'dawn', k: 'cap', view: 'sky', text: L('雨は、上がっていた。', 'The rain had stopped.'), on: sfx.bigBell },
  ];
};
