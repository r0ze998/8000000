import type { GameState, PersonId, PressHint, RoomId } from '../../engine';
import type { Line } from '../bits';
import type { Expr } from '../portraits';
import { sfx } from '../audio';
import { L } from '../lang';

/**
 * 本編だけの掛け合い。罪を暴かれるたびに、その者の疑いが晴れ、少しだけ楽になる。
 * ひなは「お父さん」と一度も言わない。告発の場で、初めて言う。
 */
const say = (who: PersonId, expr: Expr, text: string, more: Partial<Line> = {}): Line => ({ who, expr, text, ...more });
const nar = (text: string, sound?: () => void): Line => ({ text, ...(sound ? { sound } : {}) });

export const opening = (act: number, T: string): Line[] => [
  [
    say('soichi', 'angry', L('犯人だの機械だの、いい加減にしろ！　ここは通夜の席だぞ！', 'Murderers, machines! Enough! This is a wake!'), { loud: true }),
    say('renji', 'laugh', L('兄貴、声デカいって。仏さんが起きちまう', 'Keep it down, bro. You’ll wake the dead.')),
    say('chiyo', 'smirk', L('起きてくれりゃ、話が早いんだけどねえ', 'If only. It would save us all some time.')),
    say('makabe', 'normal', L(`整理します。先生が亡くなった${T}、皆さんは別々の場所にいた。ここまでは、一致しています`, `To summarize: at ${T}, when he died, each of you was somewhere different. On that much, you agree.`)),
    say('hina', 'smirk', L('てか、全員ひとりってヤバくない？　誰も誰のこと、見てないじゃん', 'So everyone was alone? Sketchy much? Nobody can vouch for anybody.')),
    say('haitani', 'normal', L('では、お一人ずつ、お話を。……お客様が、聞いておられます', 'Then let each of you speak in turn. ...Our guest is listening.')),
    say('hina', 'normal', L('ね、迷ったら「問い詰める」押して。うちが、顔見て教えたげる', 'Hey, if you’re stuck, hit Press. I’ll read their faces for you.')),
  ],
  [
    say('hina', 'angry', L('さっきの停電、誰。マジで誰。笑えないんだけど', 'Okay, who killed the lights? Seriously, who? Not funny.'), { loud: true }),
    say('soichi', 'normal', L('……ひな。学費の話は、あとだ。こっちへ来て座れ', '...Hina. We’ll discuss the tuition later. Come and sit over here.')),
    say('hina', 'normal', L('やだ。うちの席、ここだから', 'No. This is my seat.')),
    say('makabe', 'smirk', L('席より、昨夜の話を。自白だけでは足りません。裏づけのない自白は、ただの作文です', 'Never mind the seats. Last night, please. A confession is not enough. Without evidence, it is merely an essay.')),
    say('soichi', 'angry', L('作文だと！？　恥をさらした人間に、言う言葉か！', 'An essay!? Is that what you say to a person who bared their shame!?'), { loud: true }),
    say('chiyo', 'normal', L('恥ってのはね、さらした本人にしか、重さが分からんもんだよ', 'Shame is a funny thing. Only the one who bares it knows how much it weighs.')),
    say('haitani', 'angry', L('……重さのない恥が、ひとつ混じっている。そういうことで、ございますか', '...And among them is one that weighs nothing at all. Is that what you mean?')),
    nar(L('ざわめきが、急所の前を横切る。払いのければ、線香がわずかに戻る。', 'Murmurs will drift across the weak spot. Swat them away and a little incense returns.')),
  ],
  [
    say('renji', 'normal', L('なあ。人間の証明って、どうやんの', 'Hey. How do you even prove you’re human?')),
    say('hisako', 'smirk', L('泣いてみせるとか？　涙くらい、わたくしいつでも出せましてよ', 'By weeping, perhaps? I can produce tears whenever I like.')),
    say('renji', 'smirk', L('じゃあ真壁だろ。あいつが笑ったとこ、誰か見たことあんのかよ', 'Then it’s Makabe. Has anyone ever seen that face smile?')),
    say('makabe', 'normal', L('必要が、ありませんでしたので', 'There was never any need.')),
    say('chiyo', 'smirk', L('昨夜の話をすりゃいいのさ。寒いだの、まずいだの、くだらんことをね', 'Just talk about last night. How cold it was, how bad the food was. The silly little things.')),
    say('haitani', 'normal', L('くだらないことを言えるのは、生きている者だけでございます', 'Only the living can speak of silly little things.')),
    say('hina', 'normal', L('……くだらないこと、ね', '...Silly little things. Right.')),
    nar(L('ひなは、もう隣にいない。顔を読むのは、あなた一人だ。', 'Hina is no longer beside you. From here on, you read the faces alone.')),
  ],
][act]!;

/** 白状のあとの一幕。暴かれた者の疑いが晴れるところまで */
const AFTER: Partial<Record<PersonId, Line[]>> = {
  renji: [
    say('hina', 'smirk', L('てことは、その時間、車庫で土下座してたんでしょ。……じゃ、書斎にいなかったじゃん', 'So at that hour, you were on your knees in the garage. ...Then you weren’t in the study.')),
    say('renji', 'shaken', L('……え、俺、助かったの？　これで？', '...Wait, I’m off the hook? Because of that?')),
    say('chiyo', 'laugh', L('借金に命を救われた男は、初めて見たよ', 'First time I’ve seen a man saved by his debts.')),
  ],
  hisako: [
    say('makabe', 'normal', L('その時刻、奥様は庭におられた。……疑いは、晴れました', 'At that hour, madam was in the garden. ...That clears her.')),
    say('hisako', 'sad', L('晴れましたの？　……いやだわ。これ、本物の涙ですのよ', 'It does? ...Oh, how embarrassing. These are real tears, you know.')),
  ],
  haitani: [
    say('renji', 'shaken', L('六年、給金なし？　……それで毎朝、廊下磨いてたのかよ', 'Six years without pay? ...And you still polished that corridor every morning?')),
    say('haitani', 'normal', L('磨いておりますと、たまに、旦那様がお通りになりますので', 'When I polish it, every so often, the master walks by.')),
    say('haitani', 'normal', L('昨夜も、夕餉のあとに、書斎の火鉢へ炭を継ぎました。……朝まで、もつほどに', 'Last night, too, I built up the brazier in the study after dinner. ...Enough to last until morning.')),
    say('chiyo', 'normal', L('……それじゃ、殺しやしないね。待ってるほうの人間は', '...Then it wasn’t you. People who wait for someone don’t kill them.')),
  ],
  soichi: [
    say('makabe', 'normal', L('……遺言は、十一回書き直されました。毎回残った一行は、あなたの名です。総一さん', '...The will was rewritten eleven times. The one line that always stayed was your name, Soichi.')),
    say('soichi', 'shaken', L('……なに？', '...What?')),
    say('makabe', 'normal', L('偽造など、必要なかった。……訊けば、よかったのです。私も、あなたも', 'There was no need to forge anything. ...We should have asked him. You and I both.')),
  ],
  chiyo: [
    say('hisako', 'normal', L('……お名前は、ございましたの？', '...Did the child have a name?')),
    say('chiyo', 'sad', L('あるよ。だけど教えない。あの子と、あたしだけのもんだ', 'Yes. But I won’t tell you. It belongs to that child and me.')),
    say('renji', 'normal', L('……ばあちゃん。明日からさ、俺も手、合わせていい？', '...Auntie. Starting tomorrow, can I come and pray too?')),
  ],
  makabe: [
    say('renji', 'shaken', L('おい真壁。お前、手、震えてんぞ', 'Hey, Makabe. Your hands are shaking.')),
    say('makabe', 'shaken', L('笑うと、ばれる気がしたのです。……三年間、ずっと', 'I thought that if I ever smiled, everyone would know. ...For three years.')),
    say('renji', 'laugh', L('なんだよ。お前が、いちばん人間じゃん', 'Well, damn. You’re the most human one here.')),
  ],
};
/** 一幕。ひなの打ち明け話。罪があるなら、人間だ */
const HINA_ACT1: Line[] = [
  say('soichi', 'shaken', L('……退学？　聞いておらんぞ。なぜ、言わなかった', '...Expelled? No one told me. Why didn’t you say something?')),
  say('hina', 'normal', L('言ったら、怒鳴るじゃん', 'Because you’d shout.')),
  nar(L('総一の口が開いて、何も言わずに閉じた。', 'Soichi opened his mouth, and closed it again without a word.')),
  nar(L('ひなは手巾で目を押さえた。折り目は、きれいなままだった。', 'Hina pressed a handkerchief to her eyes. Its creases were still perfectly crisp.')),
  say('renji', 'smirk', L('……ま、これでお前も、立派にうちの子だな', '...Well, that makes you a proper member of this family.')),
];
const HINA_SLIP: Line[] = [
  say('haitani', 'normal', L('……昨夜の仏間は、花瓶の水が凍っておりました', '...Last night, the water in the altar vase froze.')),
  say('haitani', 'shaken', L('……書斎の火鉢も、今朝、空でございました。炭が、ひとつ残らず。……わたくしの落ち度かと、思っておりました', '...And this morning, the brazier in the study was empty. Not one coal left. ...I had thought it was my own failing.')),
  say('makabe', 'normal', L('傷も、血もない。……凍える夜に、火を奪う。八十八の方には、それで足りたのです', 'No wound, no blood. ...On a freezing night, someone took away the fire. For a man of eighty-eight, that was enough.')),
  say('makabe', 'normal', L('あの刻に奪われたのは、火です。息のほうは……もっと、あとまで', 'What was taken at that hour was the fire. His breath... went on for some time after.')),
  say('hina', 'normal', L('……どっちって言えば、よかったの。寒い？　暑い？', '...Which one was I supposed to say? Cold? Hot?')),
];
const HINA_BODY: Line[] = [
  nar(L('検温表の最後のひとつ。18.2。', 'The last number on the chart. 18.2.'), sfx.heart),
  nar(L('停電の闇で、袖をつかんだ指の冷たさを、思い出した。', 'You remembered the blackout, and how cold those fingers were on your sleeve.')),
];

/** 剥がしたあとの会話。null なら共通の文に任せる */
export function aftermath(speaker: PersonId, lie: string | null | undefined): Line[] | null {
  if (lie === 'aiAlibi') return HINA_ACT1;
  if (lie === 'aiSlip') return HINA_SLIP;
  if (lie === 'aiBody') return HINA_BODY;
  return AFTER[speaker] ?? null;
}

export const ENDING: Line[][] = [
  [
    nar(L('三つの嘘が剥がれた。三つの罪が出た。', 'Three lies stripped away. Three sins laid bare.')),
    say('hina', 'smirk', L('罪があったら、人間なんでしょ？　……じゃ、うちもシロってことで', 'A sin means you’re human, right? ...So I’m in the clear, too.')),
    nar(L('だが、出てきた罪が本物とは限らない。裏を取る必要がある。', 'But a sin laid bare may still be false. They need to be verified.')),
  ],
  [nar(L('ひとつだけ、裏のない告白があった。次は、人間かどうかを問う。', 'One confession had nothing behind it. Next, the question is who is human.'))],
  [nar(L('嘘はすべて剥がれた。あとは、指を差すだけだ。', 'Every lie has been stripped away. All that remains is to point.')), nar(L('指を差す。それだけのことが、こんなに重い。', 'Just point a finger. Such a small thing, and so heavy.'))],
];

/** 隣のひなの助言。二幕の途中、告白が崩れるまで */
export const HINA_HINT: Record<PressHint, string> = {
  truth: L('言い淀み、なし。……これは、ほんとっぽい', 'Not even a pause. ...I think that one’s true.'),
  elsewhere: L('今、目が泳いだ。別の場所にいたんだよ。跡、残ってるって', 'See that shifty look? They were somewhere else. There’ll be a trace.'),
  notThere: L('部屋の様子、言えてないじゃん。その部屋の札、当ててみ？', 'They can’t even describe the room. Try that room’s card.'),
  neverLived: L('言い方がテンプレ。……それ、ほんとに体験した人の言い方？', 'That’s so scripted. ...Would you say it like that if you’d been there?'),
};
export const beside = (g: GameState) => g.act < 2 && !g.broken.some((id) => id === 'r2ai');

/** 様子をうかがったときの答え。本編で上書きするものだけ */
export const TALK: Partial<Record<PersonId, [string, string, string]>> = {
  hina: [
    L('じいじ、うちの配信ぜんぶ見てたんだって。毎晩、感想くれた。……ふたりで、朝までしゃべったこともある', 'Gramps watched every one of my streams. Told me what he thought, every night. ...Sometimes we’d talk till morning.'),
    L('今朝、いっこだけ投稿したんだ。「席、あけとくね」って。……返事？　来るわけないじゃん', 'I posted just one thing this morning. “I’ll save you a seat.” ...A reply? Yeah, right.'),
    L('ここ、寒い？　……そっか。寒いんだ、これ', 'Is it cold in here? ...Oh. So this is cold.'),
  ],
  soichi: [
    L('娘か。最近は、よく話す娘でな。……会社の話まで、聞きたがる。去年までが、嘘のようだ', 'My daughter? She’s become quite the talker. ...She even asks about the company. You’d never know she was the same girl.'),
    L('退学とはな。なぜ言わなかった、と言いかけて……やめた。訊かなかったのは、私のほうだ', 'Expelled. I was about to ask why she never told me. ...I stopped. I’m the one who never asked.'),
    L('……今、数えていた。この一年、あの子と、何回飯を食ったかをな', '...I was counting, just now. How many meals I’ve had with her this past year.'),
  ],
};
/** 本編だけ差し替える筆談の紙 */
export const NOTES: Partial<Record<RoomId, string>> = { attic: L('この写真の子は、もう、ここにはおらん', 'The child in this photograph is no longer here.') };
