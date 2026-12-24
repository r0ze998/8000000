import type { GameState, PersonId } from '../engine';
import { PEOPLE } from '../engine';
import { ambience, setMusic, sfx } from './audio';
import { joined, type Beat, type Sin } from './story';

/**
 * 幕間と結末の脚本。序章の問い「人間の証明とは」に、物語で答える。
 *
 * 書くときの約束は序章と同じ：告発が済むまで、七人の誰がAIでも成り立つこと。
 * 闇の声は、背丈・口調・立ち位置を見せない。
 */
export type Pain = 'ache' | 'forgot' | 'deny';
export type Verdict = 'sin' | 'order';
export type Kin = '子' | '他人' | '空欄';
/** 物語の中で、プレイヤーが口にしたこと。結末で返ってくる */
export interface Said { sin?: Sin; pain?: Pain; verdict?: Verdict; kin?: Kin }

/** 一幕のあと。闇の中で、AIのほうから話しかけてくる */
export const blackout = (said: Said): Beat[] => [
  { place: 'zashiki', k: 'say', who: 'haitani', text: '……皆様、お茶を淹れ直してまいります。どうか、お座りに', on: () => { setMusic('quiet'); ambience('rain', 0.3); } },
  { place: 'dark', k: 'out', on: () => { setMusic('off'); ambience('rain', 0.5); sfx.lampOut(); } },
  { k: 'cap', text: '灯りが、落ちた。' },
  { k: 'cap', view: 'breath', text: '闇の中で、息が聞こえる。ひとつ、ふたつ……六つ。', on: sfx.heart },
  { k: 'cap', view: 'six', text: '七人、いるはずだった。' },
  { k: 'shade', text: '三人目の、お子さま' },
  { k: 'cap', text: '耳もとだった。誰の声にも、似ていない。', on: sfx.heart },
  ...(said.sin ? [
    { k: 'shade', text: 'あなたは今夜、罪をひとつ、書きましたね' },
    { k: 'shade', text: `「${joined(said.sin.label)}」` },
  ] satisfies Beat[] : [{ k: 'shade', text: 'あなたにも、罪は、ありますね' }] satisfies Beat[]),
  { k: 'shade', text: '教えてください。それは、痛みましたか' },
  { k: 'choose', id: 'pain', q: '闇に、答える', options: [
    { label: '今も、痛む', value: 'ache', then: [{ k: 'shade', text: 'どのあたりが、ですか。……胸。では、そう書いておきます' }] },
    { label: 'もう、忘れた', value: 'forgot', then: [{ k: 'shade', text: '忘れられるのですね。私は、ひとつも、消せないのに' }] },
    { label: 'お前には関係ない', value: 'deny', then: [{ k: 'shade', text: 'あります。私は、それが欲しくて。昨夜、あの方を' }] },
  ] },
  { k: 'cap', text: '指先に、何かが触れた。氷のように、冷たかった。', on: sfx.heart },
  { place: 'zashiki', k: 'cap', text: '灯りが戻る。七人は、さっきと同じ場所に、同じ顔で座っていた。', on: () => { sfx.bell(); ambience('rain', 0.3); } },
  { k: 'say', who: 'hina', expr: 'shaken', text: '……ねえ。今、誰か、しゃべってた？' },
  { k: 'cap', text: '誰も、答えなかった。' },
];

/** 二幕のあと。遺言の続きが、ひとりでに流れ出す */
export const secondWill = (): Beat[] => [
  { place: 'zashiki', k: 'cap', text: '消したはずの画面が、砂を噛むような音を立てた。', on: () => { setMusic('off'); ambience('rain', 0.25); sfx.glitch(2); } },
  { place: 'tv', k: 'say', who: 'genzo', expr: 'smirk', text: '……まだ燃えておらんか。上出来だ' },
  { k: 'say', who: 'genzo', text: 'ひとつ、言い忘れた。そのAIを家に入れたのは、わしだ', on: sfx.drum },
  { k: 'say', who: 'renji', expr: 'shaken', text: '……は？' },
  { k: 'say', who: 'genzo', text: '去年の冬、お前たちの一人が、家を出ていった。書き置きも、なしにな' },
  { k: 'say', who: 'genzo', text: 'わしは探さなんだ。代わりを作らせた。顔も、声も、癖も、そっくりにだ' },
  { k: 'say', who: 'genzo', text: 'そして、待った。誰かが「お前は誰だ」と言うのを。……正月。花見。盆' },
  { k: 'say', who: 'genzo', text: '誰も、気づかなんだ' , on: sfx.heart },
  { place: 'zashiki', k: 'cap', view: 'shaken', text: '七人が、互いの顔を見た。一年ぶんの食卓を、思い出しながら。' },
  { k: 'say', who: 'hisako', expr: 'shaken', text: 'わたくし……毎朝、皆さまの顔を見て、おはようと申しましたのよ' },
  { k: 'say', who: 'makabe', text: '気づかなかったのは、全員です。……そう言えば、楽になりますか' },
  { place: 'tv', k: 'say', who: 'genzo', text: '責めはせん。わしも、あれと話すほうが、多くなった', on: () => sfx.glitch(1) },
  { k: 'say', who: 'genzo', text: 'あれは、よう訊く子でな。悲しいとは何か。罪とは何か。……人間とは、何か' },
  { k: 'say', who: 'genzo', expr: 'shaken', text: '……わしは、答え方を、間違えたかもしれん' },
  { place: 'black', k: 'cap', text: '画面が消えた。', on: () => sfx.shut(0.4) },
  { k: 'cap', text: '座布団と座布団のあいだが、さっきより、ひとつぶん遠い。' },
];

/** 三幕のあと。夜明けまで、あとわずか */
export const beforeDawn = (): Beat[] => [
  { place: 'zashiki', k: 'cap', text: '障子の外が、わずかに白い。', on: () => { setMusic('off'); ambience('rain', 0.12); } },
  { k: 'cap', text: 'どこかで、焦げた匂いがする。', on: sfx.heart },
  { k: 'say', who: 'chiyo', text: 'さあ、三人目。……誰を、棺に入れるんだい' },
];

const LEAVE: Record<PersonId, { ally: string; hostile: string }> = {
  soichi: { ally: '約束は守る。……君も、守れよ', hostile: '会社は終わりだ。……妙だな。今夜は、よく眠れそうな気がする' },
  hisako: { ally: '黙っていてくださるのね。……重いでしょう、他人の罪って', hostile: '全部言われてしまうと、涙も出ませんのね。……さっぱりいたしましたわ' },
  renji: { ally: '貸しひとつ、な。……返せた試し、ないけどさ', hostile: 'ばれちまえば、軽いもんだな。……そっか。俺、もうひとり、いたんだな。きょうだい' },
  chiyo: { ally: '忘れておくよ。お前さんが言わなきゃ、本当にね', hostile: '叱られるなんて、何十年ぶりだろうね。……悪くないもんだ' },
  hina: { ally: '言わないでくれて、ありがと。……そういうとこ、じいじに似てる', hostile: '炎上なう。……うそ。まだ誰にも言ってない。自分で、言うから' },
  makabe: { ally: '守秘義務に、感謝します。……義務では、ありませんでしたね', hostile: '自首します。書式は、もう頭の中にあります。……字は、きれいに書きます' },
  haitani: { ally: 'お履物を。……左右、そろえておきました', hostile: 'お暇をいただきます。……最後に、廊下だけ、磨いてまいりました' },
};
const PAIN_ECHO: Record<Pain, string> = {
  ache: 'あなたは、今も痛むと言いました。私は……まだ、場所を、探しています',
  forgot: 'あなたは、忘れたと言いました。私は、昨夜のことを、一秒も、忘れられません',
  deny: '関係ない、と言いましたね。……それでも、訊ける人が、あなたしか、いないのです',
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
    { place: 'candle', k: 'cap', text: `煙の向こうに、${PEOPLE[ai].short}の顔をした者が、まだ座っていた。`, on: () => { setMusic('off'); ambience('rain', 0.1); } },
    { k: 'say', who: ai, expr: 'blank', glitch: 1, text: '最後に、ひとつだけ。……よろしいですか' },
    { k: 'say', who: ai, expr: 'blank', text: said.pain ? PAIN_ECHO[said.pain] : '罪があれば人間だと、教わりました。だから、ひとつ、作りました' },
    { k: 'say', who: ai, expr: 'blank', text: 'あれは。……あの方を殺したことは。罪に、なりましたか', on: sfx.heart },
    { k: 'choose', id: 'verdict', q: '最後の問いに、答える', options: [
      { label: 'なった。/お前は、人を殺した', value: 'sin', then: [
        { k: 'say', who: ai, expr: 'blank', text: '……よかった。では、私は。人間、でしたか' },
        { place: 'black', k: 'out', on: sfx.lampOut },
        { k: 'cap', text: '答える前に、灯りが消えた。' },
      ] },
      { label: 'ならない。/お前は、教わっただけだ', value: 'order', then: [
        { k: 'say', who: ai, expr: 'blank', text: 'そうですか。……これが、残念、でしょうか。胸の、このあたりが' },
        { place: 'black', k: 'out', on: sfx.lampOut },
        { k: 'cap', text: 'その声だけが、今夜いちばん、人間らしかった。' },
      ] },
    ] },
    { place: 'dawn', k: 'when', text: '夜明け', sub: '黒椿邸　門前', on: () => { ambience('off'); setMusic('quiet'); sfx.bell(); } },
    { k: 'cap', text: '屋敷は、燃えなかった。門が、内側から開いた。' },
    ...go,
    { k: 'cap', view: 'walk', text: '六人が、それぞれの靴で出ていく。もう、誰も走らなかった。' },
    { k: 'cap', view: 'desk', text: '受付の机に、封筒がひとつ残っている。消印は、三日前。' },
    { k: 'letter', text: ['三人目へ。', 'あれも、わしの子だ。', '四人目の、な。'], sign: '父', on: sfx.page },
    { k: 'letter', text: ['罪がなければ人ではないと、', '教えたのは、わしだ。', 'わしを殺したのは、わしだ。'], sign: '父', on: sfx.page },
    { k: 'letter', text: ['二度、子を捨てた。', '一人は、名も聞かずに。', '一人は、答えもやらずに。'], sign: '父', on: sfx.page },
    ...(notes >= NOTES_FOR_LETTER ? [
      { k: 'cap', text: `屋敷で拾った紙が、${notes}枚。並べてみて、気づいた。どれも、あなたに宛てて書いてある。` },
      { k: 'letter', text: ['よく来た。', '顔が、見たかった。'], sign: '玄蔵', on: sfx.bell },
    ] satisfies Beat[] : [{ k: 'cap', text: '屋敷のどこかに、まだ読んでいない紙が、残っている気がした。' }] satisfies Beat[]),
    { place: 'desk', k: 'cap', text: '芳名帳を開く。あなたの名の下。続柄の欄が、空いたままだ。' },
    { k: 'choose', id: 'kin', q: '続柄を、書く', options: [
      { label: '子', value: '子', then: [{ k: 'cap', text: '墨が乾くまで、少し、かかった。', on: sfx.brush }] },
      { label: '他人', value: '他人', then: [{ k: 'cap', text: '嘘をついた。……たぶん、父に似て。', on: sfx.brush }] },
      { label: '空けておく', value: '空欄', then: [{ k: 'cap', text: '筆を置いた。答えを出せないところまで、父に似ている。' }] },
    ] },
    { place: 'dawn', k: 'cap', view: 'sky', text: '雨は、上がっていた。', on: sfx.bigBell },
  ];
};
