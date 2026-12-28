import type { PersonId, RoomId } from '../engine';
import { ambience, setMusic, sfx } from './audio';
import type { Expr } from './portraits';
import { L } from './lang';

/**
 * 序章の脚本。{T} は事件ごとに変わる死亡時刻。
 *
 * 書くときの約束：七人の誰がAIでも成り立つこと。
 * - 冒頭の影は、背丈・眼鏡・利き手・装い・口調を一切見せない（本編の証言になるため）
 * - 七人の台詞に、昨夜の体験と、数字での言い間違いを入れない（本編の証拠になるため）
 * - 昨夜の事実（寒さ、玄蔵が声を潰していたこと、乾いた手巾）は本編の札と一致させる
 */
export type Place = 'candle' | 'dawn' | 'dark' | 'black' | 'desk' | 'gate' | 'genkan' | 'zashiki' | 'tv' | 'ring' | 'blue' | 'close' | 'book' | 'phone' | 'feet' | 'morning' | 'room' | 'keep' | 'inside';
export type Who = PersonId | 'genzo' | 'guest';
/** カメラ。x と y は注視点（百分率）、z は寄り、ms は次の構図へ移る時間 */
export interface Cam { z: number; x?: number; y?: number; ms?: number }
export type Pose = 'back' | 'turn' | 'face' | 'shield';
/** 一度決めた演出は、場所が変わるか、書き換えるまで続く */
export interface Staging {
  cam?: Cam;
  /** 円座で、灯りが当たる者 */
  ring?: { who: PersonId; lit: boolean };
  /** 顔だけの大写し */
  face?: { who: PersonId; expr?: Expr; glitch?: 0 | 1 | 2 | 3 };
  /** 立っている人物。null で退場 */
  actor?: { who: PersonId; pose: Pose; expr?: Expr } | null;
  guest?: 'normal' | 'sad' | 'none';
  tint?: 'cyan' | 'blue' | 'warm';
  /** place が room のとき。どの部屋を、どんな光で見せるか */
  room?: RoomId;
  /** 同じ部屋の、別の季節の絵 */
  art?: 'garden-spring' | 'gate-summer' | 'butsudan' | 'hoyo' | 'genkan-day' | 'kura-shut' | 'kura-open' | 'kura-dawn';
  mood?: 'warm' | 'memory' | 'day' | 'night' | 'dawn';
  motes?: 'ember' | 'petal' | 'sakura' | 'dust' | 'rain' | 'snow';
  /** place が keep のとき。大写しにする思い出の品 */
  keep?: 'onigiri' | 'onigiri2' | 'bundle' | 'spoon' | 'pillar' | 'table' | 'phone';
}
/** lead は話し出すまでの間、slow は一文字あたりのミリ秒 */
interface Common extends Staging { on?: () => void; shock?: Shock; place?: Place; lead?: number; slow?: number }
export type Enter = 'slam' | 'slouch' | 'veil' | 'rise' | 'cut' | 'bow' | 'pop' | 'beside';
/** 名乗りの場面で、指定がなければこの入り方をする */
export const SIGNATURE: Record<PersonId, Enter> = { soichi: 'slam', renji: 'slouch', hisako: 'veil', chiyo: 'rise', makabe: 'cut', haitani: 'bow', hina: 'pop' };
/** 一撃の種類。割れる・乱れる・色が抜ける・脈打つ・指を差す */
export type Shock = 'crack' | 'tear' | 'drain' | 'pulse' | 'point';
export type Beat = Common & (
  | { k: 'when'; text: string; sub?: string }
  | { k: 'cap'; text: string; view?: 'shoes' | 'cloth' | 'dry' | 'breath' | 'six' | 'shaken' | 'walk' | 'desk' | 'sky' | 'fourth' | 'mine' | 'post' }
  | { k: 'ink'; text: string; small?: string }
  | { k: 'shade'; text: string; ear?: 'l' | 'r' }
  | { k: 'out' }
  | { k: 'letter'; text: string[]; sign: string }
  /** bare は立ち絵も枠も出さず、画面の人物に喋らせる */
  | { k: 'say'; who: Who; text: string; name?: string; /** 肩書きを、その場面だけ変える */ role?: string; expr?: Expr; card?: string; glitch?: 0 | 1 | 2 | 3; enter?: Enter; bare?: boolean }
  /** 一文字ごとの速さまで決めた台詞。[言葉, 一文字のミリ秒] */
  | { k: 'line'; who: Who; parts: [string, number][] }
  /** 誰も喋らない時間 */
  | { k: 'hold'; ms: number }
  | { k: 'stroke' }
  | { k: 'breaths' }
  | { k: 'tear'; text: string }
  | { k: 'papers'; /** もういない者 */ gone?: PersonId | null }
  | { k: 'sin' }
  | { k: 'answer' }
  | { k: 'peel' }
  | { k: 'uproar' }
  /** 答えによって続きが変わる。value は結末まで覚えておく */
  | { k: 'choose'; id: string; q: string; options: { label: string; value: string; then: Beat[] }[] }
);

/** 縦書きの札は / で改行する。文中で使うときは joined で外す */
export const joined = (t: string) => t.replaceAll('/', L('', ' '));
export const broken = (t: string) => t.replaceAll('/', '\n');

export interface Sin { label: string; reply: string }
/** 受付で書く、プレイヤー自身の罪。結末の一覧に載る */
export const SINS: Sin[] = [
  { label: L('母が死んだことを、/父に知らせなかった', 'I never told my father/that my mother/had died'), reply: L('……旦那様は、ご存じでした。毎年その日に、花を一輪だけ', '...The master knew. Every year on that day, he bought a single flower.') },
  { label: L('ここへ来る前に、/遺産の額を調べた', 'Before I came here,/I looked up what/he was worth'), reply: L('八十八億八千万円。……皆様、最初にお調べになります', 'Eight point eight eight billion yen. ...Everyone looks that up first.') },
  { label: L('父が死んだと聞いて、/少しほっとした', 'When I heard my father/was dead, I felt/a little relieved'), reply: L('でしたら、お気が合いましょう。今夜はまだ、どなたも泣いておられません', 'Then you will get along well. No one here has wept yet tonight.') },
];

export const PEEL = {
  lines: [L('先月、弁護士と執事を、/わしの籍に入れた', 'Last month,/I adopted my lawyer/and my butler'), L('妻を三人もらって、/三人とも泣かせた', 'I married three women/and made/all three cry'), L('子は二人。/総一と、蓮司だけだ', 'I fathered two children./Soichi and Renji./No one else')],
  lie: 2,
  wrong: [
    { who: 'makabe' as PersonId, text: L('事実です。私が、その一人ですので', 'That is a fact. I am one of the two.') },
    { who: 'hisako' as PersonId, text: L('本当ですわ。三人目が、申しますもの', 'That one is true, dear. You have it from the third.') },
  ],
};

export const UPROAR: [PersonId, string][] = [
  ['soichi', L('馬鹿な！', 'Absurd!')], ['hisako', L('どなたが？', 'But who?')], ['renji', L('冗談だろ', 'No way.')], ['chiyo', L('悪趣味だねえ', 'Tasteless.')],
  ['hina', L('え、どれ？', 'Wait, which?')], ['makabe', L('根拠は？', 'On what basis?')], ['haitani', L('……まさか', '...Surely not')],
];

export const STORY: Beat[] = [
  // ── 昨夜。書斎
  { place: 'desk', k: 'when', text: L('昨夜　{T}', 'Last night, {T}'), sub: L('黒椿邸　書斎', 'Kurotsubaki estate. The study'), on: () => { setMusic('off'); ambience('rain', 0.35); } },
  { k: 'cap', text: L('寒い夜だった。白い息が、ひとつ。', 'It was a cold night. One breath, white in the air.') },
  { k: 'cap', text: L('部屋には、ふたりいた。', 'There were two in the room.'), on: sfx.heart },
  { k: 'shade', text: L('教えてください。人間の証明とは、なんですか', 'Please tell me. What proves that someone is human?') },
  { k: 'cap', text: L('声を潰した老人は、黙って筆をとった。', 'The old man had lost his voice. Silently, he took up his brush.') },
  { k: 'ink', text: L('罪', 'Sin'), on: sfx.brush },
  { k: 'shade', text: L('……私には、ひとつもありません', '...I do not have a single one.') },
  { k: 'ink', text: L('罪', 'Sin'), small: L('なら、人ではない', 'Then you are not human'), on: sfx.brush },
  { k: 'shade', text: L('わかりました', 'I understand.') },
  { k: 'shade', text: L('では、ひとつ、作ります', 'Then I will make one.') },
  { place: 'black', k: 'out', on: () => { ambience('off'); sfx.lampOut(); } },

  // ── 翌晩。門前
  { place: 'gate', k: 'when', text: L('翌晩', 'The next night'), sub: L('黒椿邸　門前', 'Kurotsubaki estate. The gate'), on: () => ambience('rain', 0.8) },
  { k: 'cap', text: L('手紙が届いたのは、今朝だった。', 'The letter had come that morning.') },
  { k: 'letter', text: [L('来い。', 'Come.'), L('わしの通夜だ。', 'It’s my wake.')], sign: L('黒椿 玄蔵', 'Genzo Kurotsubaki'), on: sfx.page },
  { k: 'cap', text: L('消印は、三日前。その人が死んだのは、昨夜だ。', 'It was postmarked three days ago. The man had died last night.'), on: sfx.bell },
  { k: 'cap', text: L('会ったことは、一度もない。母が死ぬ間際に、一度だけ口にした。あなたの父の名だと。', 'You had never met him. Your mother spoke of him only once, as she was dying. She said it was your father’s name.') },
  { k: 'cap', text: L('封筒の底に、もう一通あった。「わしが嘘をついたら、開けろ」', 'At the bottom of the envelope was a second letter. “When I tell a lie, open this.”') },

  // ── 玄関
  { place: 'genkan', k: 'cap', view: 'shoes', text: L('靴が並んでいた。どれも、つま先が外を向いている。', 'Shoes stood in a row. Every pair pointed toward the door.'), on: () => { ambience('rain', 0.22); setMusic('quiet'); } },
  { k: 'cap', view: 'shoes', text: L('いつでも、逃げ出せるように。', 'Ready to run at any moment.') },
  { k: 'say', who: 'haitani', card: L('仕えて四十年。全員の弱みを預かる', 'Forty years of service. Keeper of everyone’s weakness'), text: L('お待ちしておりました。八人目の、お客様', 'We have been expecting you. Our eighth guest.') },
  { k: 'say', who: 'haitani', text: L('芳名帳に、お名前を。続柄は……空けておけ、との旦那様のお言いつけで', 'Your name in the guest book, please. As for your relation to the deceased... the master said to leave that blank.') },
  { k: 'say', who: 'haitani', text: L('香典は頂戴いたしません。代わりに、罪をひとつ、お書きください', 'We accept no condolence money. In its place, please write down one sin.') },
  { k: 'say', who: 'haitani', text: L('先のお七方にも、書いていただきました。……ええ、わたくしも', 'The seven before you have all written theirs. ...Yes. Myself included.') },
  { k: 'sin' },
  { k: 'answer' },

  // ── 座敷
  { place: 'zashiki', k: 'cap', text: L('襖を開けると、話し声が止まった。', 'You slid the door open, and the voices stopped.'), on: () => { ambience('off'); sfx.shut(0.35); } },
  { k: 'say', who: 'soichi', card: L('声の大きさで、黙らせてきた', 'Has always won by being the loudest'), text: L('誰だ、君は。香典泥棒なら、間に合っているぞ', 'Who the devil are you? If you’re here to steal the condolence money, get in line.') },
  { k: 'say', who: 'renji', card: L('勘当四回、復縁四回', 'Disowned four times, forgiven four times'), text: L('兄貴、言い方。……で、誰？　親父の隠し子とか？　はは、まさかな', 'Easy, big brother. ...So, who are you? Dad’s secret love child? Ha. Yeah, right.') },
  { k: 'say', who: 'hisako', card: L('涙と微笑みを、使い分ける', 'A tear or a smile, whichever serves'), text: L('あら。……目元が、あの人に似ていらっしゃるのね', 'Oh my. ...You have his eyes.') },
  { k: 'say', who: 'hina', card: L('見ていないようで、よく見ている', 'Never seems to look. Never misses a thing'), text: L('え待って。じいじの通夜って、乱入アリなの？', 'Wait, what? You can just crash Gramps’ wake?') },
  { k: 'say', who: 'chiyo', card: L('忘れたふりが、誰よりうまい', 'Nobody forgets more conveniently'), text: L('お座り。突っ立っていると、仏さんより目立つよ', 'Sit down. Stand there like that and you’ll upstage the dead man.') },
  { k: 'say', who: 'makabe', card: L('笑ったところを、誰も見ていない', 'No one has ever seen this face smile'), text: L('八人そろうまで、遺言は開けません。……ただいま、そろいました', 'The will could not be opened until all eight were present. ...As of now, all eight are.') },
  { k: 'say', who: 'soichi', text: L('先月、弁護士と執事まで籍に入れた親父だ。今さら一人増えたところで、驚かんよ', 'Father adopted his lawyer and his butler last month. One more at this point surprises no one.') },

  // ── 遺言
  { place: 'tv', k: 'say', who: 'genzo', text: L('……映っておるか。黒椿玄蔵だ。これが流れておるなら、わしは死んでおる', '...Is this thing on? Genzo Kurotsubaki here. If you’re watching this, I’m dead.'), on: () => { setMusic('off'); sfx.glitch(1); } },
  { k: 'say', who: 'genzo', expr: 'smirk', text: L('おめでとう。遺産は八十八億八千万。そこにいる八人で、分けろ', 'Congratulations. The estate is 8.88 billion yen. Split it among the eight of you.') },
  { k: 'say', who: 'genzo', text: L('だがその前に、手本を見せてやる。今から三つ話す。ひとつは、嘘だ', 'But first, let me show you how it’s done. I’ll tell you three things. One of them is a lie.') },
  { k: 'say', who: 'genzo', text: L('封をした手紙を、持っておる者がいるな。嘘だと思ったら……開けろ', 'One of you is holding a sealed letter. When you think I’m lying... open it.') },
  { k: 'peel' },
  { k: 'letter', text: [L('三人目へ。', 'To my third child.'), L('お前を捨てた。', 'I abandoned you.'), L('名も聞かずに。', 'I never even asked your name.')], sign: L('父', 'Your father'), on: sfx.page },
  { k: 'say', who: 'renji', expr: 'shaken', text: L('……俺、さっき「まさか」って言ったよな？', '...Didn’t I just say “yeah, right”?') },
  { k: 'say', who: 'genzo', text: L('剥がしたな。……そうだ。わしは、我が子を捨てた。八十八年で、いちばん重い罪だ', 'You tore it off. ...That’s right. I abandoned my own child. In eighty-eight years, my heaviest sin.') },
  { k: 'say', who: 'genzo', text: L('人間は、剥がせば罪が出る。だから嘘をつく。だから……人間だ', 'Tear the mask off a human and you find a sin. That’s why they lie. That’s why... they’re human.') },
  { k: 'say', who: 'genzo', text: L('ところがその座敷に、一人。剥がしても、何も出てこん者がおる', 'But in that room sits one with nothing underneath. Tear all you like.'), on: sfx.heart },
  { k: 'say', shock: 'tear', who: 'genzo', text: L('そいつは、AIだ。家族の誰かに、なりすましておる', 'That one is an AI, passing itself off as one of the family.'), on: () => { sfx.heart(); sfx.glitch(1); } },
  { k: 'uproar', on: sfx.drum },
  { k: 'say', who: 'genzo', expr: 'smirk', text: L('わしが寿命で死んでおらんなら、殺したのもそいつだ', 'And if it wasn’t old age that got me, that’s also my killer.') },
  { k: 'say', who: 'genzo', text: L('三人目。お前だけは、昨夜そこにおらんかった。だから呼んだ。お前が、剥がせ', 'My third. You alone were not in that house last night. That’s why I called you. You will unmask it.') },
  { k: 'say', who: 'genzo', text: L('見つけた罪は、暴いてもいい。黙ってやって、分け前を取ってもいい。好きにしろ。……わしの子だ', 'Any sin you find, expose it. Or keep quiet and take a cut. Do as you like. ...You’re my child.') },
  { k: 'say', who: 'genzo', text: L('門は閉めた。夜明けまでに見抜けねば、屋敷ごと焼ける。八人まとめて、わしと来い', 'The gate is shut. If you haven’t found it by dawn, the house burns. All eight of you can come along with me.'), on: () => sfx.shut(1) },
  { k: 'say', who: 'genzo', expr: 'smirk', text: L('……ああ、忘れておった。泣け。通夜だろう', '...Ah, I almost forgot. Weep. It’s a wake, isn’t it?') },

  // ── 幕開け
  { place: 'black', k: 'cap', view: 'cloth', text: L('七人が、いっせいに手巾を目に当てた。', 'All seven raised their handkerchiefs to their eyes at once.'), on: sfx.bell },
  { k: 'cap', view: 'dry', text: L('そのうち一枚は、最後まで乾いていた。', 'One of them stayed dry to the end.'), on: sfx.heart },
];
