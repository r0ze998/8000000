import type { PersonId } from '../engine';
import { ambience, setMusic, sfx } from './audio';
import type { Expr } from './portraits';

/**
 * 序章の脚本。{T} は事件ごとに変わる死亡時刻。
 *
 * 書くときの約束：七人の誰がAIでも成り立つこと。
 * - 冒頭の影は、背丈・眼鏡・利き手・装い・口調を一切見せない（本編の証言になるため）
 * - 七人の台詞に、昨夜の体験と、数字での言い間違いを入れない（本編の証拠になるため）
 * - 昨夜の事実（寒さ、玄蔵が声を潰していたこと、乾いた手巾）は本編の札と一致させる
 */
export type Place = 'candle' | 'dawn' | 'dark' | 'black' | 'desk' | 'gate' | 'genkan' | 'zashiki' | 'tv';
export type Who = PersonId | 'genzo';
interface Common { on?: () => void; place?: Place }
export type Beat = Common & (
  | { k: 'when'; text: string; sub?: string }
  | { k: 'cap'; text: string; view?: 'shoes' | 'cloth' | 'dry' | 'breath' | 'six' | 'shaken' | 'walk' | 'desk' | 'sky' }
  | { k: 'ink'; text: string; small?: string }
  | { k: 'shade'; text: string }
  | { k: 'out' }
  | { k: 'letter'; text: string[]; sign: string }
  | { k: 'say'; who: Who; text: string; expr?: Expr; card?: string; glitch?: 0 | 1 | 2 | 3 }
  | { k: 'sin' }
  | { k: 'answer' }
  | { k: 'peel' }
  | { k: 'uproar' }
  /** 答えによって続きが変わる。value は結末まで覚えておく */
  | { k: 'choose'; id: string; q: string; options: { label: string; value: string; then: Beat[] }[] }
);

/** 縦書きの札は / で改行する。文中で使うときは joined で外す */
export const joined = (t: string) => t.replaceAll('/', '');
export const broken = (t: string) => t.replaceAll('/', '\n');

export interface Sin { label: string; reply: string }
/** 受付で書く、プレイヤー自身の罪。結末の一覧に載る */
export const SINS: Sin[] = [
  { label: '母が死んだことを、/父に知らせなかった', reply: '……旦那様は、ご存じでした。毎年その日に、花を一輪だけ' },
  { label: 'ここへ来る前に、/遺産の額を調べた', reply: '八十八億八千万円。……皆様、最初にお調べになります' },
  { label: '父が死んだと聞いて、/少しほっとした', reply: 'でしたら、お気が合いましょう。今夜はまだ、どなたも泣いておられません' },
];

export const PEEL = {
  lines: ['先月、弁護士と執事を、/わしの籍に入れた', '妻を三人もらって、/三人とも泣かせた', '子は二人。/総一と、蓮司だけだ'],
  lie: 2,
  wrong: [
    { who: 'makabe' as PersonId, text: '事実です。私が、その一人ですので' },
    { who: 'hisako' as PersonId, text: '本当ですわ。三人目が、申しますもの' },
  ],
};

export const UPROAR: [PersonId, string][] = [
  ['soichi', '馬鹿な！'], ['hisako', 'どなたが？'], ['renji', '冗談だろ'], ['chiyo', '悪趣味だねえ'],
  ['hina', 'え、どれ？'], ['makabe', '根拠は？'], ['haitani', '……まさか'],
];

export const STORY: Beat[] = [
  // ── 昨夜。書斎
  { place: 'desk', k: 'when', text: '昨夜　{T}', sub: '黒椿邸　書斎', on: () => { setMusic('off'); ambience('rain', 0.35); } },
  { k: 'cap', text: '寒い夜だった。白い息が、ひとつ。' },
  { k: 'cap', text: '部屋には、ふたりいた。', on: sfx.heart },
  { k: 'shade', text: '教えてください。人間の証明とは、なんですか' },
  { k: 'cap', text: '声を潰した老人は、黙って筆をとった。' },
  { k: 'ink', text: '罪', on: sfx.brush },
  { k: 'shade', text: '……私には、ひとつもありません' },
  { k: 'ink', text: '罪', small: 'なら、人ではない', on: sfx.brush },
  { k: 'shade', text: 'わかりました' },
  { k: 'shade', text: 'では、ひとつ、作ります' },
  { place: 'black', k: 'out', on: () => { ambience('off'); sfx.lampOut(); } },

  // ── 翌晩。門前
  { place: 'gate', k: 'when', text: '翌晩', sub: '黒椿邸　門前', on: () => ambience('rain', 0.8) },
  { k: 'cap', text: '手紙が届いたのは、今朝だった。' },
  { k: 'letter', text: ['来い。', 'わしの通夜だ。'], sign: '黒椿 玄蔵', on: sfx.page },
  { k: 'cap', text: '消印は、三日前。その人が死んだのは、昨夜だ。', on: sfx.bell },
  { k: 'cap', text: '会ったことは、一度もない。母が死ぬ間際に、一度だけ口にした。あなたの父の名だと。' },
  { k: 'cap', text: '封筒の底に、もう一通あった。「わしが嘘をついたら、開けろ」' },

  // ── 玄関
  { place: 'genkan', k: 'cap', view: 'shoes', text: '靴が並んでいた。どれも、つま先が外を向いている。', on: () => { ambience('rain', 0.22); setMusic('quiet'); } },
  { k: 'cap', view: 'shoes', text: 'いつでも、逃げ出せるように。' },
  { k: 'say', who: 'haitani', card: '仕えて四十年。全員の弱みを預かる', text: 'お待ちしておりました。八人目の、お客様' },
  { k: 'say', who: 'haitani', text: '芳名帳に、お名前を。続柄は……空けておけ、との旦那様のお言いつけで' },
  { k: 'say', who: 'haitani', text: '香典は頂戴いたしません。代わりに、罪をひとつ、お書きください' },
  { k: 'say', who: 'haitani', text: '先のお七方にも、書いていただきました。……ええ、わたくしも' },
  { k: 'sin' },
  { k: 'answer' },

  // ── 座敷
  { place: 'zashiki', k: 'cap', text: '襖を開けると、話し声が止まった。', on: () => { ambience('off'); sfx.shut(0.35); } },
  { k: 'say', who: 'soichi', card: '声の大きさで、黙らせてきた', text: '誰だ、君は。香典泥棒なら、間に合っているぞ' },
  { k: 'say', who: 'renji', card: '勘当四回、復縁四回', text: '兄貴、言い方。……で、誰？　親父の隠し子とか？　はは、まさかな' },
  { k: 'say', who: 'hisako', card: '涙と微笑みを、使い分ける', text: 'あら。……目元が、あの人に似ていらっしゃるのね' },
  { k: 'say', who: 'hina', card: '見ていないようで、よく見ている', text: 'え待って。じいじの通夜って、乱入アリなの？' },
  { k: 'say', who: 'chiyo', card: '忘れたふりが、誰よりうまい', text: 'お座り。突っ立っていると、仏さんより目立つよ' },
  { k: 'say', who: 'makabe', card: '笑ったところを、誰も見ていない', text: '八人そろうまで、遺言は開けません。……ただいま、そろいました' },
  { k: 'say', who: 'soichi', text: '先月、弁護士と執事まで籍に入れた親父だ。今さら一人増えたところで、驚かんよ' },

  // ── 遺言
  { place: 'tv', k: 'say', who: 'genzo', text: '……映っておるか。黒椿玄蔵だ。これが流れておるなら、わしは死んでおる', on: () => { setMusic('off'); sfx.glitch(1); } },
  { k: 'say', who: 'genzo', expr: 'smirk', text: 'おめでとう。遺産は八十八億八千万。そこにいる八人で、分けろ' },
  { k: 'say', who: 'genzo', text: 'だがその前に、手本を見せてやる。今から三つ話す。ひとつは、嘘だ' },
  { k: 'say', who: 'genzo', text: '封をした手紙を、持っておる者がいるな。嘘だと思ったら……開けろ' },
  { k: 'peel' },
  { k: 'letter', text: ['三人目へ。', 'お前を捨てた。', '名も聞かずに。'], sign: '父', on: sfx.page },
  { k: 'say', who: 'renji', expr: 'shaken', text: '……俺、さっき「まさか」って言ったよな？' },
  { k: 'say', who: 'genzo', text: '剥がしたな。……そうだ。わしは、我が子を捨てた。八十八年で、いちばん重い罪だ' },
  { k: 'say', who: 'genzo', text: '人間は、剥がせば罪が出る。だから嘘をつく。だから……人間だ' },
  { k: 'say', who: 'genzo', text: 'ところがその座敷に、一人。剥がしても、何も出てこん者がおる', on: sfx.heart },
  { k: 'say', who: 'genzo', text: 'そいつは、AIだ。家族の誰かに、なりすましておる', on: () => { sfx.heart(); sfx.glitch(1); } },
  { k: 'uproar', on: sfx.drum },
  { k: 'say', who: 'genzo', expr: 'smirk', text: 'わしが寿命で死んでおらんなら、殺したのもそいつだ' },
  { k: 'say', who: 'genzo', text: '三人目。お前だけは、昨夜そこにおらんかった。だから呼んだ。お前が、剥がせ' },
  { k: 'say', who: 'genzo', text: '見つけた罪は、暴いてもいい。黙ってやって、分け前を取ってもいい。好きにしろ。……わしの子だ' },
  { k: 'say', who: 'genzo', text: '門は閉めた。夜明けまでに見抜けねば、屋敷ごと焼ける。八人まとめて、わしと来い', on: () => sfx.shut(1) },
  { k: 'say', who: 'genzo', expr: 'smirk', text: '……ああ、忘れておった。泣け。通夜だろう' },

  // ── 幕開け
  { place: 'black', k: 'cap', view: 'cloth', text: '七人が、いっせいに手巾を目に当てた。', on: sfx.bell },
  { k: 'cap', view: 'dry', text: 'そのうち一枚は、最後まで乾いていた。', on: sfx.heart },
];
