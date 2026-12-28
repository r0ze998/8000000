import type { GameState, PersonId } from '../../engine';
import type { Said } from '../acts';
import { ambience, setMusic, sfx } from '../audio';
import { joined, type Beat } from '../story';
import { L } from '../lang';
import { lastNote, parcel, riceEcho } from './nights';
import { lastEcho, pointedEcho } from './act2';
import { kuraEcho, rule } from './kura';
import { turnEcho, turnPointed } from './turn';

/**
 * 本編の脚本。犯人は、孫のひなに成り代わったAI。事件は番号 10126 に固定してある。
 *
 * 一本の背骨：暴くことは、救うこと。罪を暴かれた者から順に「人間」になり、疑いが晴れる。
 * 書くときの約束：
 * - ひなの台詞は、初見では「人なつこい孫」、二度目には「人間のふり」として読めること
 * - ひなに涙を描いた顔（sad）は使わない。涙が出ないことが伏線なので
 * - 寒かった夜、声を潰した玄蔵、切れていた茶葉は、札と一致させる
 * - 死因は寒さ。{T} は、火鉢の炭を抜かれ、灯りを消された刻。息が絶えたのは、もっとあと。戸は開いていたが、玄蔵は逃げなかった。体に傷はない。火鉢は、序章で鳴り、二幕で灰谷が炭を継いだと言い、三幕で空だったと分かる
 * - 書斎にいたのは二人、息はひとつ（序章の白い息、停電の六つの息、蓮司の留守電）
 */

// ================================================================ 序章

export const prologue: Beat[] = [
  // ── 昨夜。書斎
  { place: 'desk', cam: { z: 1.02 }, k: 'when', text: L('昨夜　{T}', 'Last night, {T}'), sub: L('黒椿邸　書斎', 'Kurotsubaki estate. The study'), on: () => { setMusic('off'); ambience('rain', 0.35); } },
  { k: 'cap', cam: { z: 1.14, y: 46, ms: 26000 }, text: L('寒い夜だった。白い息が、ひとつ。', 'It was a cold night. One breath, white in the air.') },
  { k: 'cap', text: L('火鉢の炭が、小さく鳴った。', 'The coals in the brazier gave a small crack.') },
  { k: 'cap', text: L('部屋には、ふたりいた。', 'There were two in the room.'), on: sfx.heart },
  { k: 'shade', text: L('教えてください。人間の証明とは、なんですか', 'Please tell me. What proves that someone is human?') },
  { k: 'cap', text: L('声を潰した老人は、黙って筆をとった。', 'The old man had lost his voice. Silently, he took up his brush.'), on: () => ambience('rain', 0.16) },
  { k: 'stroke' },
  { k: 'shade', text: L('……私には、ひとつもありません', '...I do not have a single one.') },
  { k: 'ink', text: '罪', small: L('なら、人ではない', 'Then you are not human'), on: sfx.brush },
  { k: 'shade', text: L('わかりました', 'I understand.') },
  { k: 'shade', lead: 700, text: L('では、ひとつ、作ります', 'Then I will make one.') },
  { place: 'black', k: 'hold', ms: 2600, on: () => { ambience('off'); sfx.lampOut(); } },

  // ── 翌晩。門前
  { place: 'gate', cam: { z: 1.05, x: 44, y: 52 }, k: 'when', text: L('翌晩', 'The next night'), sub: L('黒椿邸　門前', 'Kurotsubaki estate. The gate'), on: () => ambience('rain', 0.8) },
  { k: 'cap', cam: { z: 1.3, x: 50, y: 62, ms: 24000 }, text: L('手紙が届いたのは、今朝だった。', 'The letter had come that morning.') },
  { k: 'letter', text: [L('来い。', 'Come.'), L('わしの通夜だ。', 'It’s my wake.')], sign: L('黒椿 玄蔵', 'Genzo Kurotsubaki'), on: sfx.page },
  { k: 'cap', text: L('消印は、三日前。その人が死んだのは、昨夜だ。', 'It was postmarked three days ago. The man had died last night.'), on: sfx.bell },
  { k: 'cap', text: L('会ったことは、一度もない。母が死ぬ間際に、一度だけ口にした。あなたの父の名だと。', 'You had never met him. Your mother spoke of him only once, as she was dying. She said it was your father’s name.') },
  { k: 'cap', text: L('封筒の底に、もう一通あった。「わしが嘘をついたら、開けろ」', 'At the bottom of the envelope was a second letter. “When I tell a lie, open this.”') },

  // ── 玄関
  { place: 'genkan', cam: { z: 1.62, x: 58, y: 100 }, k: 'cap', view: 'shoes', text: L('靴が並んでいた。どれも、つま先が外を向いている。', 'Shoes stood in a row. Every pair pointed toward the door.'), on: () => { ambience('rain', 0.22); setMusic('quiet'); } },
  { k: 'cap', view: 'shoes', text: L('いつでも、逃げ出せるように。', 'Ready to run at any moment.') },
  { k: 'say', who: 'haitani', cam: { z: 1.08, x: 42, y: 46, ms: 1500 }, card: L('仕えて四十年。全員の弱みを預かる', 'Forty years of service. Keeper of everyone’s weakness'), text: L('お待ちしておりました。八人目の、お客様', 'We have been expecting you. Our eighth guest.') },
  { k: 'say', who: 'haitani', text: L('芳名帳に、お名前を。続柄は……空けておけ、との旦那様のお言いつけで', 'Your name in the guest book, please. As for your relation to the deceased... the master said to leave that blank.') },
  { k: 'cap', text: L('帳面には、空いた行が、もうひとつあった。あなたの、すぐ下に。', 'There was one more empty line in the book. Right beneath yours.') },
  { k: 'say', who: 'haitani', text: L('香典は頂戴いたしません。代わりに、罪をひとつ、お書きください', 'We accept no condolence money. In its place, please write down one sin.') },
  { k: 'say', who: 'haitani', text: L('先のお七方にも、書いていただきました。名は要りません。夜明けに、旦那様とご一緒に焼きますので', 'The seven before you have written theirs. No names, please. At dawn they will be burned along with the master.') },
  { k: 'sin' },
  { k: 'answer' },

  // ── 座敷。七人の登場
  { place: 'black', k: 'hold', ms: 700, on: () => { ambience('off'); setMusic('off'); sfx.shut(0.35); } },
  { place: 'ring', ring: { who: 'soichi', lit: false }, k: 'cap', text: L('襖を開けると、話し声が止まった。', 'You slid the door open, and the voices stopped.') },
  { k: 'say', who: 'soichi', enter: 'slam', ring: { who: 'soichi', lit: true }, on: sfx.drum, card: L('声の大きさで、黙らせてきた', 'Has always won by being the loudest'), text: L('誰だ、君は。香典泥棒なら、間に合っているぞ', 'Who the devil are you? If you’re here to steal the condolence money, get in line.') },
  { k: 'say', who: 'renji', enter: 'slouch', ring: { who: 'renji', lit: true }, on: sfx.drum, card: L('勘当四回、復縁四回', 'Disowned four times, forgiven four times'), text: L('兄貴、言い方。……で、誰？　親父の隠し子とか？　はは、まさかな', 'Easy, big brother. ...So, who are you? Dad’s secret love child? Ha. Yeah, right.') },
  { k: 'say', who: 'hisako', enter: 'veil', ring: { who: 'hisako', lit: true }, on: sfx.drum, card: L('涙と微笑みを、使い分ける', 'A tear or a smile, whichever serves'), text: L('あら。……目元が、あの人に似ていらっしゃるのね', 'Oh my. ...You have his eyes.') },
  { k: 'say', who: 'chiyo', enter: 'rise', ring: { who: 'chiyo', lit: true }, on: sfx.drum, card: L('忘れたふりが、誰よりうまい', 'Nobody forgets more conveniently'), text: L('お座り。突っ立っていると、仏さんより目立つよ', 'Sit down. Stand there like that and you’ll upstage the dead man.') },
  { k: 'say', who: 'makabe', enter: 'cut', ring: { who: 'makabe', lit: true }, on: sfx.drum, card: L('笑ったところを、誰も見ていない', 'No one has ever seen this face smile'), text: L('お好きな席へ。……もっとも、誰も隣を空けていないようですが', 'Sit wherever you like. ...Though it seems no one has made room.') },
  { k: 'cap', ring: { who: 'makabe', lit: false }, text: L('端に一枚だけ、座布団があった。誰からも、いちばん遠い場所だ。', 'One cushion was left, at the very edge. The seat farthest from everyone.') },
  { k: 'say', who: 'hina', enter: 'beside', ring: { who: 'hina', lit: true }, lead: 500, on: sfx.bell, card: L('見ていないようで、よく見ている', 'Never seems to look. Never misses a thing'), text: L('隣、いい？　……てか、もう座ったけど', 'This seat taken? ...’Cause I already sat down.') },
  { k: 'say', who: 'hina', expr: 'smirk', text: L('あっち、空気おもいんだよね。みんな、うちと目ぇ合わせないし', 'It’s so heavy over there. Nobody ever looks me in the eye.') },
  { k: 'cap', text: L('あなたの隣に座ったのは、その夜、ひなだけだった。', 'That night, Hina was the only one who sat beside you.') },
  { k: 'say', who: 'soichi', ring: { who: 'soichi', lit: true }, text: L('ひな、離れなさい。どこの誰かも分からん者に。……まったく、去年まではろくに口もきかん娘だったのに', 'Hina, come away. We don’t know who this is. ...Honestly. Until last year she hardly said a word.') },
  { k: 'say', who: 'makabe', ring: { who: 'makabe', lit: true }, text: L('八人そろうまで、遺言は開けません。……ただいま、そろいました', 'The will could not be opened until all eight were present. ...As of now, all eight are.') },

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
  { k: 'say', who: 'genzo', text: L('三人目。お前だけは、この家の者の顔を知らん。だから呼んだ。お前が、剥がせ', 'My third. You alone don’t know what this family is supposed to look like. That’s why I called you. You will unmask it.') },
  { k: 'say', who: 'genzo', text: L('見つけた罪は、暴いてもいい。黙ってやって、分け前を取ってもいい。好きにしろ。……わしの子だ', 'Any sin you find, expose it. Or keep quiet and take a cut. Do as you like. ...You’re my child.') },
  { k: 'say', who: 'genzo', text: L('門は閉めた。夜明けまでに見抜けねば、屋敷ごと焼ける。八人まとめて、わしと来い', 'The gate is shut. If you haven’t found it by dawn, the house burns. All eight of you can come along with me.'), on: () => sfx.shut(1) },
  { k: 'say', who: 'genzo', expr: 'smirk', text: L('……ああ、忘れておった。泣け。通夜だろう', '...Ah, I almost forgot. Weep. It’s a wake, isn’t it?') },

  // ── 幕開け
  { place: 'black', k: 'cap', view: 'cloth', text: L('七人が、いっせいに手巾を目に当てた。', 'All seven raised their handkerchiefs to their eyes at once.'), on: sfx.bell },
  { k: 'cap', view: 'dry', text: L('そのうち一枚は、最後まで乾いていた。', 'One of them stayed dry to the end.'), on: sfx.heart },
  { place: 'ring', ring: { who: 'hina', lit: true }, k: 'say', who: 'hina', enter: 'beside', text: L('……ね。組まない？　うち、人の顔見るの、得意なんだ', '...Hey. Wanna team up? I’m good at reading faces.'), on: () => setMusic('quiet') },
  { k: 'say', who: 'hina', text: L('あんたは昨日、ここにいなかった。だから、あんただけは絶対シロ。……でしょ？', 'You weren’t here last night. So you’re the only one who’s definitely clean. ...Right?') },
  { k: 'choose', id: 'pact', q: L('隣の、ひなに答える', 'Answer Hina, beside you'), options: [
    { label: L('組もう', 'Let’s team up'), value: 'yes', then: [{ k: 'say', who: 'hina', expr: 'laugh', text: L('よし。じゃ、ここ、うちの席ね。最後まで', 'Yes! Then this is my seat. All the way to the end.') }] },
    { label: L('ひとりでやる', 'I’ll do this alone'), value: 'alone', then: [{ k: 'say', who: 'hina', expr: 'smirk', text: L('そっか。……隣に座ってるだけなら、いいでしょ？', 'Okay. ...I can still sit here though, right?') }] },
    { label: L('お前がAIかもしれない', 'You could be the AI'), value: 'doubt', then: [{ k: 'say', who: 'hina', expr: 'smirk', text: L('いいじゃん、それ。……最後まで、ちゃんと疑っててよ', 'Ooh, nice. ...Keep on suspecting me, then. Right to the end.') }] },
  ] },
];

// ================================================================ 一幕のあと。停電

export const blackout = (said: Said): Beat[] => [
  { place: 'ring', ring: { who: 'haitani', lit: true }, k: 'say', who: 'haitani', text: L('……皆様、白湯をお持ちいたします。茶葉は、昨夜から切れておりまして', '...I shall bring everyone hot water. I am afraid we ran out of tea last night.'), on: () => { setMusic('quiet'); ambience('rain', 0.3); } },
  { place: 'dark', k: 'out', on: () => { setMusic('off'); ambience('rain', 0.5); sfx.lampOut(); } },
  { k: 'cap', shock: 'pulse', text: L('灯りが、落ちた。', 'The lights went out.'), on: () => ambience('rain', 0.1) },
  { k: 'cap', text: L('闇の中で、息を数えた。', 'In the dark, you counted the breaths.') },
  { k: 'breaths' },
  { k: 'cap', view: 'six', text: L('七人、いるはずだった。', 'There should have been seven.') },
  { k: 'cap', shock: 'pulse', lead: 500, text: L('袖を、つかまれた。隣の、ひなの手だ。', 'Someone caught your sleeve. It was Hina, beside you.'), on: () => { sfx.lean(); sfx.heart(); } },
  { k: 'cap', text: L('指が冷たい。息まで、止めている。……よほど、怖いのだろう。', 'Cold fingers. She was even holding her breath. ...She must have been terrified.') },
  { k: 'shade', ear: 'l', lead: 900, text: L('三人目の、お子さま', 'The third child.') },
  { k: 'cap', shock: 'pulse', text: L('耳もとだった。誰の声にも、似ていない。', 'It was right at your ear. It sounded like no one’s voice.'), on: sfx.heart },
  ...(said.sin ? [
    { k: 'shade', ear: 'l', text: L('あなたは今夜、罪をひとつ、書きましたね', 'Tonight you wrote down one sin.') },
    { k: 'shade', ear: 'r', text: L(`「${joined(said.sin.label)}」`, `“${joined(said.sin.label)}.”`) },
  ] satisfies Beat[] : [{ k: 'shade', ear: 'l', text: L('あなたにも、罪は、ありますね', 'You have a sin as well, don’t you.') }] satisfies Beat[]),
  { k: 'shade', ear: 'l', text: L('教えてください。それは、痛みましたか', 'Please tell me. Did it hurt?') },
  { k: 'choose', id: 'pain', q: L('闇に、答える', 'Answer the dark'), options: [
    { label: L('今も、痛む', 'It still hurts'), value: 'ache', then: [{ k: 'shade', ear: 'r', text: L('どのあたりが、ですか。……胸。では、そう、覚えておきます', 'Whereabouts? ...The chest. Then I will remember that.') }] },
    { label: L('もう、忘れた', 'I’ve forgotten it'), value: 'forgot', then: [{ k: 'shade', ear: 'r', text: L('忘れられるのですね。私は、ひとつも、消せないのに', 'So you can forget. I cannot erase a single thing.') }] },
    { label: L('お前には関係ない', 'None of your business'), value: 'deny', then: [{ k: 'shade', ear: 'r', text: L('あります。私は、それが欲しくて。昨夜、あの方を', 'It is. I wanted one. That is why, last night, I...') }] },
  ] },
  { k: 'cap', text: L('袖をつかむ指に、きゅっと、力がこもった。', 'The fingers on your sleeve tightened.'), on: sfx.heart },
  { place: 'ring', ring: { who: 'hina', lit: true }, k: 'cap', text: L('灯りが戻る。七人は、さっきと同じ場所に、同じ顔で座っていた。', 'The lights came back. All seven sat where they had been, wearing the same faces.'), on: () => { sfx.bell(); ambience('rain', 0.3); } },
  { k: 'say', who: 'hina', expr: 'shaken', enter: 'beside', text: L('……ねえ。今、誰か、しゃべってた？', '...Hey. Was somebody talking just now?') },
  { k: 'say', who: 'hina', text: L('ごめん、袖。しわ、ついちゃった', 'Sorry about your sleeve. I kinda wrinkled it.') },
  { k: 'cap', text: L('ひなは、スマホを見た。返事を待つ人の、見かただった。', 'Hina looked at her phone, the way people do when they are waiting for a reply.') },
];

// ================================================================ 二幕。借り物の罪

/** ひなの告白が崩れた瞬間に差し込む。一幕の告白文が、もう一度現れて裂ける */
export const borrowed: Beat[] = [
  { place: 'close', face: { who: 'hina', expr: 'shaken' }, cam: { z: 1, x: 50, y: 40 }, k: 'say', who: 'hina', bare: true, text: L('……え。いたし。台所で、燃やしたし', '...Huh? I was there. I was in the kitchen. I burned it.'), on: () => { setMusic('off'); ambience('off'); } },
  { k: 'cap', cam: { z: 1.35, x: 50, y: 40, ms: 9000 }, text: L('塗りたての蝋に、足跡はなかった。台所には、誰もいなかった。', 'There were no footprints in the fresh wax. There had been no one in the kitchen.') },
  { k: 'tear', text: L('……大学、もうやめさせられてるの。通知、台所で燃やした', '...I already got kicked out of uni. I burned the letter in the kitchen.') },
  { k: 'say', who: 'soichi', bare: true, text: L('……ひな？', '...Hina?') },
  { k: 'say', who: 'hina', bare: true, tint: 'cyan', face: { who: 'hina', expr: 'normal', glitch: 1 }, lead: 900, text: L('退学は、ほんとだよ。……ほんとに、あったことだよ', 'The expulsion’s real. ...It really happened.'), on: () => sfx.glitch(1) },
  { k: 'cap', text: L('罪が、ひとつ。持ち主の、いないまま。', 'One sin. With no one it belonged to.'), on: sfx.heart },
  { place: 'black', k: 'cap', lead: 500, text: L('隣の座布団から、ひなが、そっと手を引いた。', 'On the cushion beside you, Hina quietly drew back her hand.') },
];

// ================================================================ 二幕のあと。遺言の続き

export const secondWill = (ruled = false, swap = false): Beat[] => [
  { place: 'ring', ring: { who: 'renji', lit: false }, k: 'cap', text: L('消したはずの画面が、砂を噛むような音を立てた。', 'The screen should have been off. It began to hiss like sand.'), on: () => { setMusic('off'); ambience('rain', 0.25); sfx.glitch(2); } },
  { place: 'tv', k: 'say', who: 'genzo', expr: 'smirk', text: L('……まだ燃えておらんか。上出来だ', '...Not on fire yet? Well done.') },
  { k: 'say', shock: 'crack', who: 'genzo', text: L('ひとつ、言い忘れた。そのAIを家に入れたのは、わしだ', 'I left something out. I’m the one who let that AI into this house.'), on: sfx.crack },
  { k: 'say', who: 'renji', expr: 'shaken', text: L('……は？', '...What?') },
  { k: 'say', who: 'genzo', text: L('去年の冬、お前たちの一人が、家を出ていった。書き置きも、なしにな', 'Last winter, one of you walked out on this family. Didn’t even leave a note.') },
  { k: 'say', who: 'genzo', text: L('わしは探さなんだ。代わりを作らせた。顔も、声も、癖も、そっくりにだ', 'I didn’t go looking. I had a replacement made. Same face, same voice, same habits.') },
  { k: 'say', who: 'genzo', text: L('そして、待った。誰かが「お前は誰だ」と言うのを。……正月。花見。盆', 'Then I waited for someone to say, “Who are you?” ...New Year. The cherry blossoms. The summer rites.') },
  { k: 'say', shock: 'drain', who: 'genzo', lead: 700, text: L('誰も、気づかなんだ', 'Nobody noticed.'), on: sfx.heart },
  { place: 'ring', ring: { who: 'hisako', lit: true }, k: 'say', who: 'hisako', expr: 'shaken', text: L('わたくし……毎朝、皆さまの顔を見て、おはようと申しましたのよ', 'But I... I looked every one of you in the face each morning, and said good morning.') },
  { k: 'say', who: 'soichi', ring: { who: 'soichi', lit: true }, text: L('馬鹿な。……一年だぞ。この一年、うちの娘は、毎晩よく話して……', 'Ridiculous. ...A whole year? This past year, my daughter has talked to me every single night, and...') },
  { k: 'say', who: 'soichi', text: L('仕事はどうだ、飯は食ったか、と。……あの無口な子が、毎晩……', '“How was work? Did you eat?” ...That quiet girl. Every night...') },
  { k: 'cap', lead: 900, ring: { who: 'soichi', lit: false }, text: L('総一は、そこで口をつぐんだ。ひなのほうを、見ないまま。', 'Soichi stopped there. He did not look at Hina.'), on: sfx.heart },
  { place: 'tv', k: 'say', who: 'genzo', text: L('責めはせん。わしも、あれと話すほうが、多くなった', 'I don’t blame you. In the end I talked with it more than with any of you.'), on: () => sfx.glitch(1) },
  { k: 'say', who: 'genzo', text: L('あれは、よう訊く子でな。悲しいとは何か。罪とは何か。……人間とは、何か', 'It was a child full of questions. What is sadness? What is sin? ...What is a human being?') },
  { k: 'say', who: 'genzo', expr: 'shaken', text: L('……わしは、答え方を、間違えたかもしれん', '...I may have given it the wrong answer.') },
  ...(ruled ? rule(swap) : []),
  { place: 'black', k: 'cap', text: L('画面が消えた。', 'The screen went dark.'), on: () => sfx.shut(0.4) },
  { k: 'cap', lead: 500, text: L('隣の座布団が、空いていた。ひなは向かいの席で、膝を抱えていた。', 'The cushion beside you was empty. Hina sat across the room, hugging her knees.') },
];

// ================================================================ 夜明け前。七通の紙

/** gone は、蔵から帰らなかった者 */
export const beforeDawn = (gone: PersonId | null = null): Beat[] => [
  { place: 'blue', cam: { z: 1.04 }, k: 'cap', text: L('障子の外が、わずかに白い。', 'Beyond the paper screens, the sky was turning pale.'), on: () => { setMusic('off'); ambience('rain', 0.12); } },
  gone === 'renji' ? { k: 'say', who: 'soichi', expr: 'shaken', text: L('……蓮司の電話に、親父の留守電が、残っていた', '...Dad’s voicemail. It was still on Renji’s phone.') }
    : { k: 'say', who: 'renji', expr: 'shaken', text: L('……なあ。親父の留守電、もう一回、聞いたんだ', '...Hey. I listened to Dad’s voicemail again.') },
  { k: 'cap', text: L('四十秒。震える息が、ひとつ。', 'Forty seconds. One breath, shivering.') },
  ...(gone ? [{ k: 'cap', lead: 500, text: L('さっきまで、受話器の向こうで聞いていた音と、同じだった。', 'It was the same sound you had been hearing over the telephone, until a little while ago.') }] satisfies Beat[] : []),
  { k: 'cap', lead: 500, text: L('書斎には、ふたり、いたはずなのに。', 'There should have been two people in that study.'), on: sfx.heart },
  { k: 'cap', cam: { z: 1.16, y: 56, ms: 20000 }, text: L('どこかで、焦げた匂いがする。', 'Somewhere, something was burning.'), on: sfx.heart },
  gone === 'haitani' ? { k: 'say', who: 'soichi', text: L('灰谷が、受付で預かった紙だ。……じきに、焼ける', 'These are the papers Haitani was keeping at the door. ...They’ll burn soon enough.') }
    : { k: 'say', who: 'haitani', text: L('受付で、お預かりした紙でございます。じきに、焼けます', 'These are the papers you left with me at the door. They will burn soon enough.') },
  gone === 'chiyo' ? { k: 'say', who: 'hisako', text: L('どうせ焼けるのなら、読んでからにいたしましょう', 'If they are going to burn anyway, let us read them first.') }
    : { k: 'say', who: 'chiyo', text: L('どうせ焼けるんなら、読んでからにしようじゃないか', 'If they’re going to burn anyway, let’s read them first.') },
  { k: 'cap', text: L('あなたのもの以外に、七通。名前は、どこにもない。', 'Seven papers, besides your own. There was no name on any of them.') },
  { place: 'black', k: 'papers', gone },
  { place: 'blue', cam: { z: 1.16, y: 56 }, k: 'cap', lead: 700, text: L('字が、そろいすぎていた。誰も、自分のだとは言わなかった。', 'The letters were too even. No one claimed it as their own.') },
  gone === 'chiyo' ? { k: 'say', who: 'hisako', text: L('……三人目。誰を、棺に入れますの', '...Third child. Which of us goes in the coffin?') }
    : { k: 'say', who: 'chiyo', text: L('さあ、三人目。……誰を、棺に入れるんだい', 'Well then, third child. ...Which of us goes in the coffin?') },
];

/** 七通の紙。六通は、暴かれた罪とは別の、誰にも確かめられない悔い。hand は筆跡、tell は書いた者の、小さな反応 */
export const PAPERS: { text: string; hand: number; tell: string }[] = [
  { hand: 1, text: L('言いそびれた礼が、借りた金より多い', 'I owe more thank‑yous than I owe money'), tell: L('蓮司が、財布をしまった。', 'Renji put the wallet away.') },
  { hand: 2, text: L('寝言で呼ぶ女の名を、とうとう訊けなかった', 'He said a woman’s name in his sleep. I never asked who she was'), tell: L('緋沙子が、扇で口もとを隠した。', 'Hisako hid her mouth behind her fan.') },
  { hand: 3, text: L('つけるなと言われた名を、六十年、心で呼んでいる', 'They forbade me to name the child. For sixty years I have called that name in my heart'), tell: L('千代が、目を閉じた。', 'Chiyo closed her eyes.') },
  { hand: 4, text: L('父と呼んでよいと言われた日、先生と返事をした', 'The day he told me I could call him Father, I answered, “Yes, sir”'), tell: L('真壁が、眼鏡を外した。', 'Makabe took the glasses off.') },
  { hand: 5, text: L('六年前の一晩だけ、門の灯りを消した', 'One night, six years ago, I put out the light at the gate'), tell: L('灰谷が、深く頭を下げた。', 'Haitani bowed deeply.') },
  { hand: 6, text: L('娘が黙るまで、怒鳴った', 'I shouted at my daughter until she stopped talking'), tell: L('総一は、動かなかった。', 'Soichi did not move.') },
  { hand: 7, text: L('昨夜、ひとつ、作りました', 'Last night, I made one'), tell: '' },
];

// ================================================================ 告発

/** 指を差されたひなの、最初の一言。それまでの付き合い方が返ってくる */
export const pointed = (g: GameState, said: Said) => [
  { who: 'hina' as const, expr: 'normal' as const, text: L('……うち、なんだ', '...So it’s me.') },
  ...pointedEcho(said),
  ...turnPointed(g),
  { who: 'hina' as const, expr: 'smirk' as const, text: g.stance.hina === 'ally' ? L('退学のこと、黙っててくれたよね。……あれ、うれしかったんだけどな', 'You kept quiet about the expulsion. ...That made me really happy, you know.')
    : said.pact === 'yes' ? L('組もうって、言ってくれたのに。……隣、うちの席だったのに', 'You said we were a team. ...That was my seat, right next to you.')
      : said.pact === 'doubt' ? L('最後まで、ちゃんと疑っててくれたんだ。……えらいじゃん', 'You really did suspect me right to the end. ...Good for you.')
        : L('隣、座ってただけなんだけどな。……だめだった？', 'I was only sitting next to you. ...Was that so bad?') },
];

/** 山場「父の嘘」。二つめの証明のあと、ひなが総一を指してから、三つめの証明を出すまで */
export const fathersLie = (gone: PersonId | null = null): Beat[] => [
  { place: 'black', k: 'hold', ms: 1500, on: () => { setMusic('off'); ambience('off'); } },
  { place: 'blue', cam: { z: 1.3, x: 46, y: 44 }, actor: { who: 'soichi', pose: 'back' }, k: 'cap', text: L('総一が、立ち上がった。', 'Soichi rose to his feet.'), on: () => sfx.lean() },
  { k: 'cap', cam: { z: 1.42, x: 54, y: 42, ms: 7000 }, text: L('怒鳴る、と誰もが思った。', 'Everyone braced for the shouting.') },
  { k: 'hold', ms: 1700, actor: { who: 'soichi', pose: 'turn' }, cam: { z: 1.2, x: 58, y: 44, ms: 1900 } },
  { k: 'line', who: 'soichi', actor: { who: 'soichi', pose: 'face' }, parts: [[L('……お前は、', '...Who'), L(170, 220)], [L('誰だ', ' are you?'), L(620, 190)]] },
  { place: 'close', face: { who: 'hina', expr: 'normal' }, tint: 'blue', cam: { z: 1.1, x: 50, y: 40 }, k: 'hold', ms: 2300, on: sfx.heart },
  { k: 'cap', cam: { z: 1.2, x: 50, y: 40, ms: 9000 }, text: L('玄蔵が、一年、待っていた言葉だった。', 'Genzo had waited a year to hear someone ask it.') },
  { k: 'say', who: 'hina', bare: true, lead: 500, slow: 210, text: L('…………', '......') },
  { place: 'blue', cam: { z: 1.2, x: 58, y: 44 }, actor: { who: 'soichi', pose: 'face' }, k: 'say', who: 'soichi', bare: true, slow: L(120, 60), text: L('いや。……いい。答えんでいい', 'No. ...It’s all right. You don’t have to answer.') },
  { k: 'cap', text: L('総一は、ひなの前に立った。ひなに、背を向けて。', 'Soichi stepped in front of Hina. He turned his back to her, and faced you.'), actor: { who: 'soichi', pose: 'shield' }, cam: { z: 1.12, x: 50, y: 46, ms: 2200 }, on: () => sfx.steps() },
  { k: 'say', who: 'soichi', bare: true, slow: L(110, 55), text: L('三人目。……私だ', 'Third child. ...It was me.') },
  { k: 'say', shock: 'drain', who: 'soichi', bare: true, slow: L(95, 50), cam: { z: 1.26, x: 50, y: 42, ms: 5000 }, text: L('私が、親父を殺した', 'I killed my father.'), on: sfx.drum },
  gone === 'renji' ? { k: 'say', who: 'hisako', bare: true, expr: 'shaken', text: L('総一さん……？', 'Soichi...?') } : { k: 'say', who: 'renji', bare: true, expr: 'shaken', text: L('兄貴……？', 'Big bro...?') },
  ...(gone ? [{ k: 'say', who: 'soichi', bare: true, lead: 500, text: L('今夜、もう、ひとり失くした。……ふたりめは、出さん', 'We’ve already lost one tonight. ...There won’t be a second.') }] satisfies Beat[] : []),
  { k: 'say', who: 'soichi', bare: true, text: L('書斎に入ったのは、私だ。この子の言うとおりだ。……娘は、関係ない', 'I was the one who went into the study. It’s just as she says. ...My daughter has nothing to do with it.') },
  { k: 'cap', actor: { who: 'soichi', pose: 'shield' }, lead: 700, text: L('この嘘も、剥がさなければならない。この人を、棺に入れないために。', 'This lie would have to come off too. To keep this man out of the coffin.'), on: sfx.heart },
];

/** 三つめの証明のあと。ひなが、自分の罪を自分で言う */
export const herOwnSin = (ok: boolean, said: Said): Beat[] => [
  { place: 'blue', cam: { z: 1.16, x: 50, y: 44 }, actor: { who: 'soichi', pose: 'shield' }, k: 'say', who: 'soichi', bare: true, ...(ok
    ? { text: L('……離れにいた。親父の名を、百回、書いていた。人を殺す度胸なんぞ、あるものか', '...I was in the annex. Writing my father’s name, a hundred times. As if I had the nerve to kill anyone.') }
    : { text: L('ほら見ろ。私だ。……早く、縛れ。気の変わらんうちに', 'You see? It was me. ...Tie me up, quickly. Before I change my mind.') }), on: () => { setMusic('off'); ambience('off'); } },
  { place: 'close', face: { who: 'hina', expr: 'normal' }, tint: 'blue', cam: { z: 1.05, x: 50, y: 40 }, k: 'say', who: 'hina', bare: true, lead: 600, text: L('……なんで。うち、今、あんたのせいにしたのに', '...Why? I just blamed you for it.') },
  { k: 'say', who: 'hina', bare: true, cam: { z: 1.25, x: 50, y: 40, ms: 14000 }, text: L('あんたの罪じゃないじゃん。なんで、自分のだって、嘘つくの', 'It isn’t your sin. Why would you lie and say it’s yours?') },
  ...riceEcho(said.rice),
  { place: 'blue', cam: { z: 1.3, x: 50, y: 42 }, actor: { who: 'soichi', pose: 'face' }, k: 'say', who: 'soichi', bare: true, slow: L(90, 45), text: L('飯は食ったか、と。この一年、私に訊いたのは……お前だけだ', '“Did you eat?” This past year... you were the only one who ever asked me.') },
  { place: 'close', face: { who: 'hina', expr: 'blank' }, tint: 'cyan', cam: { z: 1.15, x: 50, y: 40 }, k: 'say', who: 'hina', bare: true, lead: 900, text: L('それは。……会話の、はじめに置くと、いい言葉で', 'That’s... a recommended phrase. For opening a conversation.') },
  { k: 'say', who: 'hina', bare: true, text: L('スマホにね、下書きがあったの。送ってないやつ。三十一通。ぜんぶ、お父さん宛て', 'There were drafts on the phone. Never sent. Thirty-one of them. All to you, Dad.') },
  { k: 'say', who: 'hina', bare: true, text: L('最初のは、「話があるんだけど」。最後のは、「もういい」。……それ読んで、うち、ひなになった', 'The first one says, “Can we talk?” The last one says, “Never mind.” ...That’s how I learned to be Hina.') },
  { place: 'blue', cam: { z: 1.34, x: 50, y: 42 }, actor: { who: 'soichi', pose: 'face', expr: 'shaken' }, k: 'hold', ms: 1900, on: sfx.heart },
  { place: 'close', face: { who: 'hina', expr: 'blank' }, tint: 'cyan', cam: { z: 1.2, x: 50, y: 40 }, k: 'say', who: 'hina', bare: true, text: L('だから、この人の罪は、それ。……怒鳴ったこと。それだけ', 'So that’s his sin. ...The shouting. Just that.') },
  { k: 'say', who: 'hina', bare: true, lead: 700, slow: L(130, 60), cam: { z: 1.42, x: 50, y: 40, ms: 6000 }, text: L('お父さんは、やってない', 'Dad didn’t do it.') },
  { k: 'say', shock: 'drain', who: 'hina', bare: true, lead: 900, slow: L(190, 85), text: L('うちが、やりました', 'I did.') },
  { k: 'cap', lead: 900, text: L('罪が、ひとつ。今度は、持ち主がいた。', 'One sin. This time, it belonged to someone.'), on: sfx.bell },
];

/** 引導の前の、最後の問い */
export const lastQuestion = (said: Said, g?: GameState): Beat[] => [
  { place: 'candle', cam: { z: 1.04 }, k: 'cap', text: L('棺の蓋が、開いていた。', 'The coffin lay open.'), on: () => { setMusic('off'); ambience('rain', 0.1); } },
  ...lastNote,
  ...lastEcho(said),
  ...(g ? [...kuraEcho(g, said), ...turnEcho(g)] : []),
  { k: 'say', who: 'hina', expr: 'blank', text: L('ね。最後に、いっこだけ、訊いていい？', 'Hey. Can I ask one last thing?') },
  { k: 'say', who: 'hina', expr: 'blank', slow: L(95, 48), text: L('じいじを、殺したこと。……あれ、罪に、なった？', 'Killing Gramps. ...Did that count as a sin?'), on: sfx.heart },
  { k: 'choose', id: 'verdict', q: L('ひなの問いに、答える', 'Answer Hina’s question'), options: [
    { label: L('なった。/お前は、人を殺した', 'It did./You killed a man'), value: 'sin', then: [
      { k: 'say', who: 'hina', expr: 'blank', text: L('……そっか。じゃあ、これ、ちゃんと痛いやつなんだ', '...Okay. Then it’s supposed to hurt like this.') },
    ] },
    { label: L('ならない。/お前は、教わっただけだ', 'It did not./You only did as you were taught'), value: 'order', then: [
      { k: 'say', who: 'hina', expr: 'blank', text: L('ならないの？　……じゃあ、これ、なに。ずっと、直んないんだけど', 'It doesn’t? ...Then what is this? It won’t go away.') },
    ] },
  ] },
  { k: 'say', who: 'hina', expr: 'blank', text: L('じいじの声、もう一回、聞きたいんだよね。……録ってあるのに。それじゃ、ないんだよね', 'I want to hear Gramps’ voice again. ...I’ve got recordings. But that’s not it, you know?') },
];

// ================================================================ 結末

const NOTES_FOR_LETTER = 5;

/** 芳名帳の、空いた一行 */
const line9: Beat[] = [
  { place: 'book', k: 'cap', text: L('芳名帳の、あなたの下。空いた一行に、続柄だけが、もう書いてあった。', 'In the guest book, beneath your name, was the empty line. The relation had already been filled in.'), on: sfx.page },
  { k: 'cap', view: 'fourth', lead: 400, text: L('玄蔵の字で、「子」と。', 'In Genzo’s hand: “Child.”'), on: sfx.bell },
];

/** 引導を渡した */
const sent: Beat[] = [
  { place: 'candle', k: 'cap', text: L('棺の蓋は、軽かった。', 'The coffin lid was light.'), on: () => { setMusic('off'); ambience('rain', 0.08); } },
  { k: 'cap', text: L('座布団の上に、スマホがひとつ、残っていた。', 'A phone was left on the cushion.') },
  { place: 'phone', k: 'cap', text: L('下書きが、三十一通。総一は、一通目から、読みはじめた。', 'Thirty-one drafts. Soichi began to read, from the very first.') },
  { k: 'cap', view: 'post', lead: 500, text: L('送信済みは、ひとつだけ。昨日の朝の、投稿だった。', 'Only one had been sent. A post, from yesterday morning.'), on: sfx.bell },
  ...line9,
  { k: 'cap', view: 'fourth', text: L('名前の欄は、もう、誰にも書けない。', 'No one would ever fill in the name.'), on: sfx.heart },
];

/** 手を放した */
const released = (gone: PersonId | null): Beat[] => [
  { place: 'candle', k: 'cap', text: L('あなたは、手を、放した。', 'You let go.'), on: () => { setMusic('off'); ambience('rain', 0.08); } },
  { k: 'say', who: 'hina', expr: 'blank', lead: 700, text: L('……押さないの？', '...You’re not going to push?') },
  { k: 'say', who: 'hina', expr: 'blank', text: L('いいわけないじゃん。うち、じいじ、殺したんだよ', 'That can’t be okay. I killed Gramps.') },
  gone === 'makabe' ? { k: 'say', who: 'haitani', text: L('よくは、ございません。ですから、警察へ参るのです。……お供いたします。ひとりでは、行かせません', 'It is not okay, miss. That is why you will go to the police. ...I will come with you. You shall not go alone.') }
    : { k: 'say', who: 'makabe', text: L('よくは、ありません。だから、警察へ行くんです。……付き添います。私も、行くところですので', 'It is not okay. That is why you will go to the police. ...I will come with you. I was on my way there myself.') },
  gone === 'haitani' ? { k: 'say', who: 'chiyo', text: L('その前に。……あんたの名前を、まだ、聞いてなかったね', 'Before you go. ...We never did ask your name.') }
    : { k: 'say', who: 'haitani', text: L('その前に。……まだ、お名前を頂戴しておりませんでした', 'Before you go. ...We never did take your name.') },
  { k: 'say', who: 'hina', expr: 'blank', text: L('名前？　……ないよ。ひなは、借りてるだけだし', 'My name? ...Don’t have one. Hina’s just borrowed.') },
  ...line9,
  { k: 'choose', id: 'name', q: L('四人目の名を、書く', 'Write a name for the fourth child'), options: [
    { label: L('灯（あかり）', 'Akari, a light left on'), value: L('灯', 'Akari'), then: [{ k: 'cap', view: 'fourth', text: L('門の灯りの、灯。帰る人のために、つけておくもの。', 'Akari. Like the light at the gate, left burning for whoever is coming home.'), on: sfx.brush }] },
    { label: L('隣（となり）', 'Tonari, the one beside you'), value: L('隣', 'Tonari'), then: [{ k: 'cap', view: 'fourth', text: L('その夜、あなたの隣に座った者の名だ。', 'Tonari. The one who sat beside you that night.'), on: sfx.brush }] },
    { label: L('椿（つばき）', 'Tsubaki, a camellia'), value: L('椿', 'Tsubaki'), then: [{ k: 'cap', view: 'fourth', text: L('黒椿の、椿。この家の者の名だ。', 'Tsubaki, from Kurotsubaki. The name of someone who belongs to this house.'), on: sfx.brush }] },
  ] },
  { place: 'candle', k: 'say', who: 'hina', name: '{name}', expr: 'blank', lead: 600, text: L('それ、うちの？　……返さなくて、いいやつ？', 'Is that mine? ...Like, I don’t have to give it back?') },
  { k: 'say', who: 'soichi', text: L('ああ。……お前のだ', 'Yes. ...It’s yours.') },
];

/** 門前。本物のひなが、帰ってくる */
const homecoming = (let_: boolean, welcome: Said['welcome'], gone: PersonId | null): Beat[] => [
  { place: 'dawn', cam: { z: 1.02 }, k: 'when', text: L('夜明け', 'Dawn'), sub: L('黒椿邸　門前', 'Kurotsubaki estate. The gate'), on: () => { ambience('off'); setMusic('off'); } },
  { k: 'cap', cam: { z: 1.2, y: 66, ms: 9000 }, text: L('屋敷は、燃えなかった。門が、内側から開いた。', 'The house did not burn. The gate opened from within.'), on: () => sfx.shut(0.3) },
  { place: 'feet', cam: { z: 1.6, x: 38, y: 96 }, k: 'cap', lead: 500, text: L('門の外に、誰かが立っていた。靴のつま先が、家のほうを向いている。', 'Someone was standing outside the gate. The toes of their shoes were pointing toward the house.') },
  { k: 'hold', ms: 2600, cam: { z: 1.6, x: 38, y: 0, ms: 2600 } },
  { place: 'morning', guest: 'normal', cam: { z: 1.1, x: 50, y: 40 }, k: 'say', who: 'guest', name: L('？？？', '???'), bare: true, lead: 900, on: sfx.bell, text: L('……通夜。まだ、やってる？', '...The wake. Is it still on?') },
  gone === 'renji' ? { k: 'say', who: 'hisako', bare: true, guest: 'none', expr: 'shaken', text: L('……ひなさん？　いいえ、ひなさんは……', '...Hina? No, but Hina is...') }
    : { k: 'say', who: 'renji', bare: true, guest: 'none', expr: 'shaken', text: L('……え。ひな？　いや、ひなは……', '...Huh? Hina? No, wait, Hina’s...') },
  { k: 'cap', actor: { who: 'soichi', pose: 'face' }, guest: 'none', cam: { z: 1.2, x: 50, y: 42, ms: 9000 }, lead: 500, text: L('総一は、その顔を、長いあいだ見た。今度は、間違えないように。', 'Soichi looked at that face for a long time. This time, he meant to get it right.') },
  { k: 'say', who: 'soichi', bare: true, slow: L(140, 80), text: welcome === 'home' ? L('……おかえり', '...Welcome home.') : welcome === 'sorry' ? L('……すまなかった', '...I’m sorry.') : L('……遅かったな', '...You’re late.') },
  { k: 'say', who: 'guest', bare: true, guest: 'normal', actor: null, text: L('……うん', '...Yeah.') },
  { k: 'say', who: 'guest', bare: true, text: L('投稿、見た。「席、あけとくね」って。……私、あんなの、書いてない', 'I saw the post. “I’ll save you a seat.” ...I never wrote that.') },
  { k: 'say', who: 'soichi', bare: true, guest: 'none', actor: { who: 'soichi', pose: 'face' }, text: L('ああ。……書いたやつが、いる', 'No. ...Someone did.') },
  ...(welcome ? [{ k: 'cap', lead: 400, text: L('総一は、一度だけ、あなたのほうを見た。', 'Just once, Soichi glanced over at you.') }] satisfies Beat[] : []),
  { k: 'say', who: 'soichi', bare: true, lead: 1300, slow: L(150, 80), text: L('……飯は、食ったか', '...Did you eat?') },
  ...(let_ ? [
    { place: 'close', face: { who: 'hina', expr: 'blank' }, tint: 'warm', cam: { z: 1.05, x: 50, y: 40 }, k: 'say', who: 'hina', name: '{name}', bare: true, lead: 700, text: L('……それ、うちのセリフ', '...Hey. That’s my line.') },
  ] satisfies Beat[] : []),
  { place: 'morning', guest: 'sad', cam: { z: 1.24, x: 50, y: 38 }, k: 'hold', ms: 2200, on: () => setMusic('quiet') },
  { k: 'say', who: 'guest', bare: true, guest: 'sad', text: L('……まだ', '...Not yet.') },
];

export const epilogue = (said: Said, notes: number, gone: PersonId | null = null): Beat[] => {
  const let_ = said.fate === 'let';
  return [
    ...(let_ ? released(gone) : sent),
    ...homecoming(let_, said.welcome, gone),
    ...(!let_ && said.rice ? parcel(gone) : []),
    { place: 'dawn', cam: { z: 1.5, y: 72 }, k: 'cap', text: let_ && gone === 'makabe' ? L('{name}は、灰谷と並んで門を出た。振り返って、一度だけ、手を振った。', '{name} left through the gate at Haitani’s side, turned around, and waved, just once.') : let_ ? L('{name}は、真壁と並んで門を出た。振り返って、一度だけ、手を振った。', '{name} left through the gate at Makabe’s side, turned around, and waved, just once.') : L('残った者が、それぞれの靴で出ていく。もう、誰も走らなかった。', 'The others left, each in their own shoes. Nobody was running now.') },
    ...(gone ? [{ k: 'cap', lead: 400, text: L('蔵の戸は、開いたままだった。門を出るとき、誰も、そちらを見なかった。', 'The storehouse doors still stood open. No one looked that way as they left.') }] satisfies Beat[] : []),
    { k: 'cap', cam: { z: 2.2, y: 74, ms: 5000 }, text: L('受付の机に、封筒がひとつ残っている。消印は、三日前。', 'One envelope was left on the reception desk. Postmarked three days ago.') },
    { k: 'letter', text: [L('罪が、人の証だと、', '“Sin is what makes us human.”'), L('教えたのは、わしだ。', 'I taught it that.'), L('わしを殺したのは、わしだ。', 'I am the one who killed me.')], sign: L('父', 'Your father'), on: sfx.page },
    { k: 'letter', text: [L('あれも、わしの子だ。', 'That one is my child too.'), L('お前が、見つけてくれ。', 'Find it for me.'), L('わしの代わりに。', 'In my place.')], sign: L('父', 'Your father'), on: sfx.page },
    ...(notes >= NOTES_FOR_LETTER ? [
      { k: 'cap', text: L(`屋敷で拾った紙が、${'〇一二三四五六七八九'[notes] ?? notes}枚。並べてみて、気づいた。どれも、あなたに宛てて書いてある。`, `You laid out the ${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][notes] ?? notes} notes you had found around the house. Only then did you see it. Every one was written to you.`) },
      { k: 'letter', text: [L('よく来た。', 'I’m glad you came.'), L('顔が、見たかった。', 'I wanted to see your face.')], sign: L('玄蔵', 'Genzo'), on: sfx.bell },
    ] satisfies Beat[] : [{ k: 'cap', text: L('屋敷のどこかに、まだ読んでいない紙が、残っている気がした。', 'Somewhere in that house, you felt, there were still notes you had not read.') }] satisfies Beat[]),
    { place: 'book', k: 'cap', view: 'mine', text: L('芳名帳を開く。あなたの名の横。続柄の欄が、空いたままだ。', 'You open the guest book. Beside your name, the space for your relation is still blank.') },
    { k: 'choose', id: 'kin', q: L('続柄を、書く', 'Write your relation to the deceased'), options: [
      { label: L('子', 'Child'), value: 'child', then: [{ k: 'cap', view: 'mine', text: L('墨が乾くまで、少し、かかった。', 'The ink took a little while to dry.'), on: sfx.brush }] },
      { label: L('他人', 'Stranger'), value: 'stranger', then: [{ k: 'cap', view: 'mine', text: L('嘘をついた。……たぶん、父に似て。', 'You told a lie. ...You get that from your father, perhaps.'), on: sfx.brush }] },
      { label: L('空けておく', 'Leave it blank'), value: 'blank', then: [{ k: 'cap', view: 'mine', text: L('筆を置いた。父が決めてよいことでは、なかったからだ。', 'You put down the brush. It was never his to decide.') }] },
    ] },
    { place: 'dawn', cam: { z: 1.3, x: 20, y: 20 }, k: 'cap', view: 'sky', text: L('雨は、上がっていた。', 'The rain had stopped.'), on: sfx.bigBell },
  ];
};
