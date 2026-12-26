import type { GameState, PersonId } from '../../engine';
import type { Said } from '../acts';
import { ambience, setMusic, sfx } from '../audio';
import type { Beat } from '../story';
import { L } from '../lang';
import { emptySeat } from './kura';

/**
 * 本編の「何でもない時間」。夜食、四季、寝ずの番、罪の裏側、四十九日。
 *
 * 二本の糸で通してある。
 * - 食べること：甘いおにぎり → 「飯は食ったか」の出どころ → 塩のおにぎり → 四十九日の膳
 * - 言えなかったこと：玄蔵は六人全員の秘密を知っていて、誰にも言わなかった。残った者は、言う
 *
 * 書くときの約束：
 * - ひなは告発まで「お父さん」と言わない。食べない理由は、初見では遠慮に見えること
 * - 一話目は、どの幕間で聞いても矛盾しないこと。まだ剥がれていない罪には触れない
 * - 手巾の話は、ひな以外にさせない（乾いた手巾が手がかりなので）
 */

// ================================================================ 夜食

export const riceBall: Beat[] = [
  { place: 'room', room: 'kitchen', mood: 'warm', cam: { z: 1.08, x: 50, y: 58 }, k: 'cap', text: L('灰谷が白湯を配るあいだに、袖を引かれた。台所まで。', 'While Haitani handed round the hot water, someone tugged at your sleeve, all the way to the kitchen.'), on: () => { setMusic('warm'); ambience('rain', 0.14); } },
  { k: 'say', who: 'hina', enter: 'beside', expr: 'smirk', text: L('お腹、鳴ってたよ。停電のとき。……ばっちり聞こえた', 'Your stomach growled. During the blackout. ...I heard everything.') },
  { k: 'say', who: 'hina', text: L('内緒ね。通夜の夜食とか、バレたら絶対怒鳴られるし', 'This is a secret, okay? A midnight snack at a wake? There’d be shouting.') },
  { k: 'cap', cam: { z: 1.2, x: 52, y: 62, ms: 9000 }, text: L('おひつに、冷えたご飯が残っていた。ひなは袖をまくって、「塩」と書いた壺を引き寄せた。', 'There was cold rice left in the tub. Hina rolled up her sleeves and pulled over the jar marked “salt.”') },
  { k: 'say', who: 'hina', text: L('うち、手ぇ冷たいからさ。ご飯がくっつかないの。……才能だよ、才能', 'My hands are always cold, so the rice doesn’t stick. ...It’s a gift.') },
  { k: 'cap', text: L('丸くなった。四角くなった。ひなは、真剣だった。', 'It went round. It went square. Hina was dead serious.') },
  { place: 'keep', keep: 'onigiri', cam: { z: 1.04 }, k: 'cap', lead: 500, text: L('できあがったのは、たぶん、三角だった。', 'What she ended up with was, probably, a triangle.'), on: sfx.bell },
  { place: 'room', room: 'kitchen', mood: 'warm', cam: { z: 1.14, x: 52, y: 60 }, k: 'say', who: 'hina', enter: 'beside', expr: 'laugh', text: L('できた。三角。……ね、三角って言って', 'Done! A triangle. ...Come on, say it’s a triangle.') },
  { k: 'choose', id: 'shape', q: L('おにぎりを、評する', 'Judge the rice ball'), options: [
    { label: L('三角だ', 'It’s a triangle'), value: 'yes', then: [{ k: 'say', who: 'hina', expr: 'smirk', text: L('でしょ？　……今、ちょっと間があったけど', 'Right? ...There was a little pause just now, though.') }] },
    { label: L('どこが？', 'Where?'), value: 'no', then: [{ k: 'say', who: 'hina', text: L('ここ。ここが角。で、ここも角。……四つあるな、これ', 'Here. That’s a corner. And that’s a corner. ...Huh. There’s four of them.') }] },
    { label: L('石かと思った', 'I took it for a rock'), value: 'rock', then: [{ k: 'say', who: 'hina', expr: 'laugh', text: L('ひっど。じいじと同じこと言う。「漬物石か」って。……百回は言われた', 'So mean! That’s what Gramps said. “Is that a pickling stone?” ...Like a hundred times.') }] },
  ] },
  { place: 'keep', keep: 'onigiri2', cam: { z: 1.02 }, k: 'cap', lead: 400, text: L('ひと口、かじった。', 'You took a bite.') },
  { k: 'cap', cam: { z: 1.22, x: 60, y: 48, ms: 9000 }, lead: 900, text: L('……甘い。', '...It was sweet.') },
  { k: 'cap', text: L('塩のつもりで、砂糖を握ってある。母のおにぎりも、ときどき、こうだった。', 'She had meant to use salt, and used sugar. Your mother’s rice balls came out like this, now and then.') },
  { place: 'room', room: 'kitchen', mood: 'warm', cam: { z: 1.2, x: 52, y: 60 }, k: 'say', who: 'hina', enter: 'beside', text: L('……どう？', '...Well?') },
  { k: 'cap', text: L('ひなは、あなたの口もとを、じっと見ている。', 'Hina’s eyes were fixed on your mouth.') },
  { k: 'choose', id: 'rice', q: L('ひなに、答える', 'Answer Hina'), options: [
    { label: L('おいしい', 'It’s good'), value: 'good', then: [
      { k: 'say', who: 'hina', expr: 'laugh', text: L('ほんと？　……よかったぁ。じいじ以外に食べてもらうの、初めてなんだ', 'Really? ...Phew! You’re the first person besides Gramps I’ve ever made one for.') },
      { k: 'cap', text: L('嘘をついた。いやな気持ちは、しなかった。', 'You had told a lie. It didn’t feel bad at all.') },
    ] },
    { label: L('甘い', 'It’s sweet'), value: 'sweet', then: [
      { k: 'say', who: 'hina', expr: 'shaken', text: L('え、うそ。塩、入れたよ？　ちゃんと、塩って書いてあるやつ', 'Huh? No way. I used salt. It says salt right on it.') },
      { k: 'say', who: 'hina', text: L('……ごめん。味見、すればよかった。残していいから。ね、残して', '...Sorry. I should’ve tasted it. You can leave it. Really, just leave it.') },
      { k: 'cap', text: L('残さず食べた。ひなは、最後の一粒まで、見ていた。', 'You finished it. Hina watched until the very last grain was gone.') },
    ] },
    { label: L('母の味がする', 'It tastes like my mother’s'), value: 'mother', then: [
      { k: 'say', who: 'hina', text: L('お母さん？　……どんな人？', 'Your mum? ...What was she like?') },
      { k: 'cap', text: L('塩と砂糖を、よく間違える人だった。', 'She was someone who was always mixing up the salt and the sugar.') },
      { k: 'say', who: 'hina', expr: 'smirk', text: L('じゃあこれ、失敗作じゃん。……失敗したのに、うれしいの？　変なの。……覚えとく', 'So I messed it up. ...I messed up, and you’re happy? Weird. ...I’ll remember that.') },
    ] },
  ] },
  { k: 'cap', text: L('皿には、もうひとつある。ひなのほうへ、押しやった。', 'There was one more on the plate. You pushed it toward Hina.') },
  { k: 'say', who: 'hina', text: L('うちはいいよ。さっき、食べたし。……あんたが食べて', 'I’m good. I ate earlier. ...You have it.') },
  { k: 'say', who: 'hina', expr: 'smirk', text: L('食べるとき、目ぇつぶるんだね。……いいな、それ', 'You close your eyes when you eat. ...I like that.') },
  { k: 'say', who: 'hina', text: L('夜が明けたらさ、もう一回作ったげる。今度は、ちゃんとしたやつ', 'When morning comes, I’ll make you another one. A proper one, this time.') },
  { k: 'choose', id: 'promise', q: L('小指が、差し出された', 'She held out her little finger'), options: [
    { label: L('指を絡める', 'Hook it with yours'), value: 'yes', then: [{ k: 'cap', text: L('細い指だった。湯気の立つ台所で、そこだけが、冷たかった。', 'It was a slender finger. In that steamy kitchen, it was the only cold thing.') }] },
    { label: L('生きて明けたらな', 'If we live to see it'), value: 'if', then: [{ k: 'say', who: 'hina', expr: 'laugh', text: L('それ、死ぬ人のセリフじゃん。……いいよ。じゃあ、生きて。約束', 'That’s what people say right before they die! ...Fine. Then live. Promise.') }] },
  ] },
  { place: 'black', k: 'cap', lead: 300, text: L('その夜の、いちばん普通の時間だった。', 'It was the most ordinary moment of that night.') },
];

// ================================================================ 四季。ある者と、玄蔵の一年

/** 遺言の続きの、さらに奥に残っていた記録。相手が誰かは言わない */
export const seasons: Beat[] = [
  { place: 'black', k: 'cap', lead: 400, text: L('黒い画面の奥で、まだ、声がしていた。老人と、もうひとり。', 'From deep inside the black screen, there were still voices. The old man’s, and one other.'), on: () => { ambience('off'); setMusic('memory'); } },

  { place: 'room', room: 'hanare', mood: 'memory', motes: 'snow', cam: { z: 1.04 }, k: 'when', text: L('冬', 'Winter'), sub: L('一年前。その者が、屋敷に来た日', 'A year ago. The day it came to the house') },
  { k: 'shade', cam: { z: 1.16, y: 56, ms: 26000 }, text: L('はじめまして。本日から、こちらの家族です', 'How do you do. As of today, I am a member of this family.') },
  { k: 'say', who: 'genzo', expr: 'smirk', text: L('家族は、そんな挨拶はせん', 'Family doesn’t talk like that.') },
  { k: 'shade', text: L('では、なんと言えば、よいのですか', 'Then what should I say?') },
  { k: 'say', who: 'genzo', text: L('……「飯は食ったか」。それで足りる', '...“Did you eat?” That’ll do.') },
  { k: 'shade', text: L('覚えました。……飯は、食ったか', 'I have learned it. ...Did you eat?') },
  { k: 'say', who: 'genzo', expr: 'laugh', text: L('わしに訊いてどうする。……まだだ。付き合え', 'What are you asking me for? ...Not yet. Come and keep me company.') },

  { place: 'room', room: 'garden', art: 'garden-spring', mood: 'memory', motes: 'sakura', cam: { z: 1.04 }, k: 'when', text: L('春', 'Spring'), sub: L('花見の日。ふたりだけが、縁側に残った', 'Cherry blossom day. Only two stayed out on the veranda') },
  { k: 'shade', cam: { z: 1.16, y: 50, ms: 22000 }, text: L('花は、なぜ見るのですか', 'Why do people look at blossoms?') },
  { k: 'say', who: 'genzo', text: L('散るからだ', 'Because they fall.') },
  { k: 'shade', text: L('私は、散りません。では、誰も見ませんか', 'I do not fall. Then will no one look at me?') },
  { k: 'cap', lead: 500, text: L('老人は、長いこと黙っていた。', 'The old man said nothing for a long while.') },
  { k: 'say', who: 'genzo', lead: 500, slow: L(80, 42), text: L('……わしが、見ておる', '...I’m looking.') },

  { place: 'room', room: 'garden', art: 'gate-summer', mood: 'memory', motes: 'ember', cam: { z: 1.04 }, k: 'when', text: L('夏', 'Summer'), sub: L('盆の夜。迎え火', 'The night of the dead. Welcoming fires') },
  { k: 'shade', cam: { z: 1.16, y: 50, ms: 22000 }, text: L('今夜は、亡くなった方が、帰ってくると聞きました', 'I am told that tonight, those who have died come home.') },
  { k: 'say', who: 'genzo', text: L('呼べばな。呼ばれもせんのに、帰ってくる馬鹿はおらん', 'If you call them. Nobody’s fool enough to come home uninvited.') },
  { k: 'shade', text: L('あなたも、帰ってきますか', 'Will you come home, too?') },
  { k: 'say', who: 'genzo', expr: 'smirk', text: L('呼べばな', 'If you call me.') },
  { k: 'shade', text: L('呼びます。毎日', 'I will call you. Every day.') },

  { place: 'room', room: 'chashitsu', mood: 'memory', motes: 'dust', cam: { z: 1.04 }, k: 'when', text: L('秋', 'Autumn'), sub: L('湯の鳴る音だけがしていた', 'There was only the sound of the kettle') },
  { k: 'say', cam: { z: 1.18, y: 54, ms: 26000 }, who: 'genzo', text: L('わしはな、子を一人、捨てた。行く足はあった。車もあった。……度胸だけが、なかった', 'I threw away a child, you know. I had legs to go with. I had a car. ...All I lacked was the nerve.') },
  { k: 'shade', text: L('それは、罪ですか', 'Is that a sin?') },
  { k: 'say', who: 'genzo', text: L('ああ。……これが痛むうちは、わしも、まだ人間だ', 'It is. ...As long as it still hurts, I suppose I’m still human.') },
  { k: 'shade', lead: 500, text: L('では。罪のない、私は', 'Then what am I, who has none?') },
  { k: 'cap', lead: 700, text: L('老人は、答えなかった。湯の鳴る音に、紛れたふりをした。', 'The old man did not answer. He pretended the kettle had drowned it out.'), on: sfx.heart },
  { k: 'shade', lead: 400, text: L('……待ちます。教えてくださるまで', '...I will wait. Until you tell me.') },
  { place: 'black', k: 'cap', lead: 500, text: L('答えは、筆で書かれた。老人が声を失くした、あの寒い夜に。', 'The answer came in brushstrokes. On that cold night, when the old man had lost his voice.'), on: () => { setMusic('off'); sfx.heart(); } },
];

// ================================================================ 罪の裏側

/** 罪を白状した直後に挟む、短い回想。どの話でも、玄蔵は知っていて、黙っている */
export const MEMORY: Partial<Record<PersonId, Beat[]>> = {
  renji: [
    { place: 'room', room: 'garage', mood: 'memory', motes: 'dust', cam: { z: 1.1, y: 66 }, k: 'cap', text: L('昨夜。車庫の床は、額が貼りつくほど冷たかった。', 'Last night. The garage floor was so cold that his forehead stuck to it.'), on: () => setMusic('memory') },
    { k: 'say', who: 'renji', expr: 'shaken', text: L('土下座してたらさ、ポケットで電話が鳴ったんだ。……親父だった', 'I was down there grovelling, and the phone in my pocket rang. ...It was Dad.') },
    { k: 'cap', cam: { z: 1.24, y: 66, ms: 9000 }, text: L('三度鳴った。三度とも、出なかった。', 'It rang three times. Three times, he let it ring.') },
    { k: 'say', who: 'renji', text: L('留守電、さっき聞いた。四十秒。……なんにも、言ってねえの。息だけ', 'I listened to the voicemail just now. Forty seconds. ...He doesn’t say a thing. Just breathing.') },
    { k: 'cap', lead: 400, text: L('声を潰した男が、声の要る道具で、息子にかけていた。', 'A man with no voice left had used the one thing that needs a voice, to call his son.'), on: sfx.heart },
    { k: 'say', who: 'renji', expr: 'sad', text: L('声、出ねえくせに。……なんで、かけてくんだよ', 'You couldn’t even talk. ...So why did you call?') },
  ],
  hisako: [
    { place: 'room', room: 'garden', mood: 'memory', motes: 'rain', cam: { z: 1.08, y: 60 }, k: 'cap', text: L('昨夜。庭へ下りる勝手口に、傘が二本、出してあった。', 'Last night. By the back door to the garden, someone had set out two umbrellas.'), on: () => { setMusic('memory'); ambience('rain', 0.4); } },
    { k: 'say', who: 'hisako', expr: 'shaken', text: L('わたくしが出したのでは、ありませんの。……一本は、男物でしたわ', 'I was not the one who put them there. ...One of them was a man’s.') },
    { k: 'cap', cam: { z: 1.22, y: 56, ms: 9000 }, text: L('柄に、紙が結んであった。見慣れた字で、「冷えるぞ」と。', 'A slip of paper was tied to the handle. In a hand she knew well: “It’s cold out.”'), on: sfx.page },
    { k: 'say', who: 'hisako', text: L('知っていて、黙っていて。……濡れるな、ですって。馬鹿にして', 'He knew, and said nothing. ...And then, mind you don’t catch cold? The nerve of him.') },
    { k: 'say', who: 'hisako', expr: 'sad', lead: 400, text: L('差したのは、一本だけですの。……もう一本は、今も、乾いたまま', 'We only opened one of them. ...The other is still dry.') },
  ],
  haitani: [
    { place: 'room', room: 'cellar', mood: 'memory', motes: 'dust', cam: { z: 1.08, y: 62 }, k: 'cap', text: L('昨夜。地下で、最後の銀器を数えていた。', 'Last night. Down in the cellar, he was counting the last of the silver.'), on: () => setMusic('memory') },
    { k: 'say', who: 'haitani', text: L('売った銀は、お薬と、お膳と、炭に。……旦那様のお暮らしだけは、落とせませんでした', 'The silver became medicine, and meals, and charcoal. ...I could not let the master’s comforts slip.') },
    { k: 'cap', cam: { z: 1.22, y: 62, ms: 9000 }, text: L('帳場の引き出しに、受取が残っていた。銀を売った日の、玄蔵の字で。「灰谷ヘ　ツケ」', 'There were slips in the counting-room drawer, dated the days he had sold the silver. In Genzo’s hand: “Owed to Haitani.”'), on: sfx.page },
    { k: 'say', who: 'haitani', expr: 'shaken', text: L('ご存じで……いらしたのですな。いったい、いつから', 'You knew, sir. ...Since when?') },
    { k: 'say', who: 'haitani', expr: 'sad', lead: 400, text: L('一本だけ、手放せぬ匙がございました。……あれは、わたくしの物では、ございませんので', 'There was one spoon I could not part with. ...That one was never mine to sell.') },
  ],
  soichi: [
    { place: 'room', room: 'hanare', mood: 'memory', motes: 'snow', cam: { z: 1.08, y: 62 }, k: 'cap', text: L('七つの冬。この机で、父に字を習った。', 'The winter he was seven. At this desk, his father taught him to write.'), on: () => setMusic('memory') },
    { k: 'say', who: 'genzo', expr: 'smirk', text: L('でかい字だ。……いい。でかいのは、いい', 'That’s big writing. ...Good. Big is good.') },
    { k: 'say', who: 'soichi', expr: 'shaken', text: L('褒められたのは、あれが最後だ。……四十五年前だぞ', 'That was the last time he praised me. ...Forty-five years ago.') },
    { k: 'cap', cam: { z: 1.22, y: 62, ms: 9000 }, text: L('昨夜、父の名を百枚書いた。一枚も、似なかった。', 'Last night he wrote his father’s name a hundred times. Not one of them looked right.') },
    { k: 'say', who: 'soichi', lead: 400, text: L('百一枚目に、自分の名を書いた。……でかい字だった', 'On the hundred-and-first sheet, I wrote my own. ...It came out big.') },
  ],
  chiyo: [
    { place: 'room', room: 'butsuma', art: 'butsudan', mood: 'memory', motes: 'dust', cam: { z: 1.3, y: 50 }, k: 'cap', text: L('六十年。毎朝、家の誰より早く起きて、水を替えてきた。', 'For sixty years, she had risen before anyone else in the house to change the water.'), on: () => setMusic('memory') },
    { k: 'say', who: 'chiyo', text: L('それがね。先に替わっている朝が、あるんだよ。……年に、一度だけ', 'Thing is, some mornings it’s already been changed. ...Just once a year.') },
    { k: 'say', who: 'chiyo', expr: 'shaken', text: L('あの子の生まれた日さ。あたしは、誰にも教えちゃいない', 'On that child’s birthday. And I never told a soul.') },
    { k: 'cap', cam: { z: 1.7, y: 56, ms: 9000 }, text: L('碗の縁に、墨のついた指の跡が、残っていた。', 'On the rim of the bowl was a fingerprint, in ink.'), on: sfx.heart },
    { k: 'say', who: 'chiyo', expr: 'sad', lead: 400, text: L('……兄さん。あんた、数えてたのかい', '...Oh, brother. You’ve been keeping count?') },
  ],
  makabe: [
    { place: 'room', room: 'chashitsu', mood: 'memory', motes: 'dust', cam: { z: 1.08, y: 58 }, k: 'cap', text: L('三年前。失効の通知を、玄蔵の前に置いた。', 'Three years ago. He laid the notice in front of Genzo: licence revoked.'), on: () => setMusic('memory') },
    { k: 'say', who: 'genzo', text: L('……で？　湯は、まだか', '...So? Where’s my hot water?') },
    { k: 'say', who: 'makabe', expr: 'shaken', text: L('私はもう、弁護士ではありません。そう、申し上げました', '“I am no longer a lawyer.” That is what I told him.') },
    { k: 'say', who: 'genzo', expr: 'smirk', text: L('家の者を弁護するのに、札が要るのか', 'Since when does a man need a licence to defend his own family?') },
    { k: 'cap', cam: { z: 1.24, y: 58, ms: 9000 }, text: L('「家の者」と、確かに言った。聞き返すことは、できなかった。', '“His own family.” He had definitely said it. Makabe could not bring himself to ask him to say it again.'), on: sfx.heart },
  ],
};

// ================================================================ 寝ずの番

export interface Episode {
  title: string;
  place: string;
  /** この幕間から聞ける。罪が剥がれる前に話すと、辻褄が合わないものがあるため */
  from: 1 | 2 | 3;
  beats: Beat[];
}
const quiet = () => { setMusic('warm'); ambience('rain', 0.12); };

export const EPISODES: Partial<Record<PersonId, [Episode, Episode]>> = {
  soichi: [
    { title: L('名刺', 'A Business Card'), place: L('客間', 'Guest room'), from: 1, beats: [
      { place: 'room', room: 'kyakuma', mood: 'warm', cam: { z: 1.08, y: 60 }, k: 'cap', text: L('差し出されたのは、名刺だった。通夜の席で。', 'What he held out to you was a business card. At a wake.'), on: quiet },
      { k: 'say', who: 'soichi', text: L('黒椿商事、社長だ。……君も、何か出したまえ。ないのか', 'President, Kurotsubaki Trading. ...Well, give me yours. Haven’t you got one?') },
      { k: 'choose', id: 'soichi1', q: L('総一に、応える', 'Respond to Soichi'), options: [
        { label: L('何もない', 'I’ve got nothing'), value: 'none', then: [{ k: 'say', who: 'soichi', text: L('……そうか。肩書のない人間と話すのは、久しぶりだ', '...I see. It’s been a long time since I spoke to someone without a title.') }] },
        { label: L('名前だけ、名乗る', 'Give only your name'), value: 'name', then: [{ k: 'say', who: 'soichi', text: L('……ほう。悪くない名だ。親父がつけたのでは、ないな', '...Hm. Not a bad name. My father didn’t choose that one.') }] },
        { label: L('名刺を、声に出して読む', 'Read the card aloud'), value: 'read', then: [{ k: 'say', who: 'soichi', expr: 'shaken', text: L('よさんか、声に出すな。……社長、と書いてあるだけだ。ほかに、何も書いておらん', 'Stop that. Not out loud. ...All it says is “President.” There’s nothing else on it.') }] },
      ] },
      { k: 'say', who: 'soichi', text: L('三人目がいると聞いて、正直、ほっとした。……親父が持て余したのは、私だけではなかったと', 'When I heard there was a third, I was honestly relieved. ...I wasn’t the only child he didn’t know what to do with.') },
      { k: 'say', who: 'soichi', expr: 'shaken', text: L('……ひどいことを言った。取り消す。……いや、取り消さん。本当のことだ', '...That was a terrible thing to say. I take it back. ...No, I don’t. It’s the truth.') },
      { k: 'cap', cam: { z: 1.2, y: 60, ms: 9000 }, text: L('名刺の裏に、手書きの数字が並んでいた。', 'On the back of the card was a row of handwritten numbers.') },
      { k: 'say', who: 'soichi', text: L('ああ、それは控えだ。娘の番号の。……覚えられんのだ。かけたことが、ないからな', 'Ah, that. That’s my daughter’s number. ...I can never remember it. I’ve never called it, you see.') },
    ] },
    { title: L('最初のひとこと', 'The First Word'), place: L('離れ', 'Annex'), from: 2, beats: [
      { place: 'room', room: 'hanare', mood: 'warm', cam: { z: 1.08, y: 60 }, k: 'cap', text: L('総一は、暗い机の前で、指を折っていた。', 'Soichi sat at the dark desk, counting on his fingers.'), on: quiet },
      { k: 'say', who: 'soichi', text: L('四回だ。この一年、あの子とふたりで食った飯が。……三百六十五日でだ', 'Four. That’s how many meals I’ve had with her this past year, just the two of us. ...In three hundred and sixty-five days.') },
      { k: 'say', who: 'soichi', text: L('好物を訊かれたら、答えられん。十九年、父親をやって、だ', 'If you asked me her favourite food, I couldn’t tell you. Nineteen years I’ve been her father.') },
      { k: 'cap', cam: { z: 1.2, y: 58, ms: 9000 }, text: L('総一は、座敷のほうを見た。何かを言いかけて、別のことを言った。', 'He looked toward the parlour. He started to say something, and said something else.') },
      { k: 'say', who: 'soichi', expr: 'shaken', text: L('なあ。……長いこと会っていない子に会ったら。最初に、なんと言えばいい', 'Listen. ...If you met a child you hadn’t seen in a very long time, what should you say first?') },
      { k: 'choose', id: 'welcome', q: L('総一に、教える', 'Tell Soichi'), options: [
        { label: L('「おかえり」', '“Welcome home”'), value: 'home', then: [{ k: 'say', who: 'soichi', text: L('おかえり、か。……言われたほうは、困らんか。……そうか。困らんか', 'Welcome home. ...Wouldn’t that make things awkward for her? ...I see. It wouldn’t.') }] },
        { label: L('「すまなかった」', '“I’m sorry”'), value: 'sorry', then: [{ k: 'say', who: 'soichi', text: L('すまん、が先か。……そうだな。いつも、あとに回して、忘れた', 'So the apology comes first. ...You’re right. I always put it off, and then forgot.') }] },
        { label: L('「飯は食ったか」', '“Did you eat?”'), value: 'meal', then: [{ k: 'say', who: 'soichi', text: L('飯。……毎晩、あれに訊かれる。……いい言葉だな。あれは', 'Did you eat. ...I get asked that every night. ...It’s a good thing to be asked.') }] },
      ] },
      { k: 'cap', lead: 300, text: L('総一は、声を出さずに、その言葉を二度くり返した。', 'Without a sound, Soichi mouthed the words to himself, twice.') },
    ] },
  ],
  hisako: [
    { title: L('泣き方', 'How to Cry'), place: L('客間', 'Guest room'), from: 1, beats: [
      { place: 'room', room: 'kyakuma', mood: 'warm', cam: { z: 1.08, y: 56 }, k: 'say', who: 'hisako', expr: 'smirk', text: L('あら。泣き方を、習いにいらしたの？', 'Oh? Have you come to learn how to cry?'), on: quiet },
      { k: 'say', who: 'hisako', text: L('こつは三つ。目を伏せる。息を止める。それから……いちばん嫌だった日を、思い出すの', 'There are three steps. Lower your eyes. Hold your breath. And then... remember the worst day of your life.') },
      { k: 'choose', id: 'hisako1', q: L('緋沙子に、応える', 'Respond to Hisako'), options: [
        { label: L('やってみる', 'Give it a try'), value: 'try', then: [{ k: 'say', who: 'hisako', expr: 'laugh', text: L('まあ、お下手。……よろしいのよ。上手な人は、信用なりませんもの', 'Dear me, you’re terrible. ...That’s quite all right. Never trust anyone who’s good at it.') }] },
        { label: L('泣く必要はない', 'I don’t need to cry'), value: 'no', then: [{ k: 'say', who: 'hisako', text: L('お強いのね。……わたくしも、昔はそう申しましたわ', 'How strong you are. ...I used to say that too, once.') }] },
        { label: L('あなたの、嫌だった日は？', 'What was your worst day?'), value: 'ask', then: [{ k: 'say', who: 'hisako', expr: 'shaken', text: L('……まあ。そんなことをお訊きになったの、あなたが初めて', '...My. You’re the first person who has ever asked me that.') }] },
      ] },
      { k: 'say', who: 'hisako', text: L('嫁いだ晩に、あの人が申しましたの。「わしが死んでも、泣かんでいい」', 'On our wedding night, he said to me, “When I die, you needn’t cry.”') },
      { k: 'say', who: 'hisako', expr: 'smirk', text: L('ですから、練習いたしましたのよ。意地でも、泣いてやろうと思って', 'So I practised. I was determined to cry, purely out of spite.') },
      { k: 'cap', cam: { z: 1.2, y: 56, ms: 9000 }, text: L('緋沙子は、笑った。笑ったまま、しばらく、目を伏せていた。', 'Hisako smiled. Still smiling, she kept her eyes lowered for some time.') },
      { k: 'say', who: 'hisako', expr: 'sad', text: L('……いやだわ。今夜は、練習とちがうところで、出てきますの', '...How vexing. Tonight they keep coming in all the wrong places.') },
    ] },
    { title: L('甘いおにぎり', 'A Sweet Rice Ball'), place: L('台所', 'Kitchen'), from: 2, beats: [
      { place: 'room', room: 'kitchen', mood: 'warm', cam: { z: 1.08, y: 60 }, k: 'say', who: 'hisako', text: L('お座りなさいな。お味噌汁くらい、出せますわ', 'Do sit down. I can manage some miso soup, at least.'), on: quiet },
      { k: 'cap', text: L('湯気の向こうで、緋沙子は、こちらを見なかった。', 'Behind the steam, Hisako did not look at you.') },
      { k: 'say', who: 'hisako', text: L('一度だけ、あの人に、おにぎりを頼まれましたの。……「甘いのを」と', 'Just once, he asked me to make him a rice ball. ...“A sweet one,” he said.') },
      { k: 'say', who: 'hisako', expr: 'smirk', text: L('お砂糖で握れと申しますのよ。ひと口食べて、あの人、なんて言ったとお思い？', 'He wanted me to make it with sugar, if you please. And what do you suppose he said after one bite?') },
      { k: 'choose', id: 'hisako2', q: L('玄蔵の、ひとこと', 'What did Genzo say?'), options: [
        { label: L('「うまい」', '“It’s good”'), value: 'good', then: [{ k: 'say', who: 'hisako', text: L('……おやさしいのね。いいえ。「ちがう」と、申しましたの', '...How kind of you. No. He said, “That’s not it.”') }] },
        { label: L('「ちがう」', '“That’s not it”'), value: 'wrong', then: [{ k: 'say', who: 'hisako', expr: 'shaken', text: L('……ご名答ですわ。「ちがう」。それきりでした', '...Quite right. “That’s not it.” And not another word.') }] },
      ] },
      { k: 'say', who: 'hisako', text: L('わたくし、どなたかの代わりをさせられたのね。……悔しくて。ずっと、その方を恨んでおりました', 'I had been made to stand in for someone. ...I was so bitter. I have hated her ever since, whoever she was.') },
      { k: 'cap', cam: { z: 1.2, y: 58, ms: 9000 }, lead: 300, text: L('母のことだ。', 'She meant your mother.'), on: sfx.heart },
      { k: 'say', who: 'hisako', expr: 'sad', text: L('今夜、あなたのお顔を見て、分かりましたの。……ああ、この目だわ。あの人が、探していたのは', 'Tonight, when I saw your face, I understood. ...Ah. These are the eyes he was looking for.') },
      { k: 'say', who: 'hisako', text: L('お代わり、なさる？　……お母様にも、一度、召し上がっていただきたかった', 'Would you like some more? ...I should have liked your mother to try it, just once.') },
    ] },
  ],
  renji: [
    { title: L('右か左か', 'Left or Right'), place: L('客間', 'Guest room'), from: 1, beats: [
      { place: 'room', room: 'kyakuma', mood: 'warm', cam: { z: 1.08, y: 62 }, k: 'say', who: 'renji', expr: 'smirk', text: L('おう、座れよ。ひと勝負どうだ。マッチ棒、右手か、左手か', 'Hey, sit down. Fancy a game? One matchstick. Left hand or right?'), on: quiet },
      { k: 'choose', id: 'renji1', q: L('どちらに、賭ける', 'Place your bet'), options: [
        { label: L('右', 'Right'), value: 'r', then: [{ k: 'say', who: 'renji', expr: 'laugh', text: L('はい外れ〜。……なんてな。左にも、入ってねえよ', 'Wrong! ...Just kidding. It’s not in the left one, either.') }] },
        { label: L('左', 'Left'), value: 'l', then: [{ k: 'say', who: 'renji', expr: 'laugh', text: L('はい外れ〜。……なんてな。右にも、入ってねえよ', 'Wrong! ...Just kidding. It’s not in the right one, either.') }] },
        { label: L('どちらも、空だ', 'They’re both empty'), value: 'none', then: [{ k: 'say', who: 'renji', expr: 'shaken', text: L('……なんで分かった。お前、向いてるよ。だから、やめとけ。この道は', '...How’d you know? You’ve got a talent for this. So stay well away from it.') }] },
      ] },
      { k: 'say', who: 'renji', text: L('五つの時、親父にもこれやってさ。十回やって、十回外して。あの人、大真面目に悔しがんの', 'I played this with Dad when I was five. Ten goes, and he got all ten wrong. He took it so seriously.') },
      { k: 'say', who: 'renji', text: L('そしたら次の朝、俺の茶碗の下に、マッチが一本入ってた。……「当たり」って、紙がついてて', 'Next morning, there was a matchstick under my rice bowl. ...With a slip of paper on it. “Winner.”') },
      { k: 'cap', cam: { z: 1.2, y: 62, ms: 9000 }, text: L('蓮司は、開いた手のひらを、しばらく眺めていた。', 'Renji gazed at his open palm for a while.') },
      { k: 'say', who: 'renji', expr: 'sad', text: L('あれから三十三年、当たりを探してんだ。……馬券にゃ、書いてねえんだよな。あの字', 'I’ve been looking for another winner for thirty-three years. ...They never print it on the betting slips. Not in his handwriting.') },
      { k: 'say', who: 'renji', expr: 'laugh', text: L('……悪い、湿っぽいな！　馬の話でもするか？', '...Sorry, that got gloomy! Want to talk about horses?') },
    ] },
    { title: L('柱の傷', 'Marks on the Post'), place: L('離れ', 'Annex'), from: 2, beats: [
      { place: 'room', room: 'hanare', mood: 'warm', cam: { z: 1.08, y: 56 }, k: 'say', who: 'renji', text: L('来いよ。見せたいもんがある', 'Come here. There’s something I want to show you.'), on: quiet },
      { place: 'keep', keep: 'pillar', cam: { z: 1.02, x: 40 }, k: 'cap', lead: 400, text: L('柱に、背比べの傷が並んでいた。総一。蓮司。', 'The post was notched with children’s heights. Soichi. Renji.') },
      { k: 'cap', cam: { z: 1.3, x: 72, y: 44, ms: 5000 }, text: L('三列目だけ、名前がない。', 'Only the third row had no name.') },
      { k: 'say', who: 'renji', text: L('兄貴のと、俺のと。で、この赤いのは誰のだって、ずっと思ってた。……毎年、増えるんだよ', 'There’s my brother’s, and there’s mine. I always wondered whose the red ones were. ...There was a new one every year.') },
      { k: 'say', who: 'renji', expr: 'shaken', text: L('お前だよ。会ったこともねえのに、毎年、見当つけて彫ってたんだ。……あの親父', 'It’s you. He’d never even met you, and every year he took a guess and carved it. ...That old man.') },
      { k: 'choose', id: 'renji2', q: L('三列目の前に、立つ', 'Stand before the third row'), options: [
        { label: L('柱に、背をつける', 'Put your back to the post'), value: 'stand', then: [
          { k: 'cap', text: L('いちばん上の線は、あなたの頭より、ずっと高いところにあった。', 'The highest line was well above the top of your head.') },
          { k: 'say', who: 'renji', expr: 'laugh', text: L('全然ちがうじゃねえか。……期待しすぎだろ、親父', 'He’s way off! ...You got your hopes up too high, Dad.') }] },
        { label: L('線に、触れる', 'Touch the lines'), value: 'touch', then: [
          { k: 'cap', text: L('線の角が、丸くなっていた。何度も、指でなぞったように。', 'The edges of the lines were worn smooth, as if a finger had traced them over and over.') },
          { k: 'say', who: 'renji', text: L('……毎年、ここで何やってたんだろうな。あの人', '...I wonder what he did here every year. That man.') }] },
        { label: L('目を、そらす', 'Look away'), value: 'away', then: [
          { k: 'say', who: 'renji', text: L('いいよ、それで。……けど、あるからな。ここに。見たくなったら、来いよ', 'That’s fine. ...But it’s here. If you ever feel like seeing it, come back.') }] },
      ] },
      { k: 'say', who: 'renji', expr: 'smirk', text: L('来年からは、俺が彫ってやろうか。……あー、もう伸びねえか', 'Want me to carve it, from next year on? ...Oh. I guess you’ve stopped growing.') },
    ] },
  ],
  chiyo: [
    { title: L('流された人形', 'The Doll in the River'), place: L('仏間', 'Altar room'), from: 1, beats: [
      { place: 'room', room: 'butsuma', mood: 'warm', motes: 'ember', cam: { z: 1.08, y: 54 }, k: 'say', who: 'chiyo', expr: 'smirk', text: L('おや。年寄りの隣に来るとは、物好きだねえ', 'Well now. Choosing to sit by an old woman? You’re an odd one.'), on: quiet },
      { k: 'say', who: 'chiyo', text: L('線香の番はね、喋ってなきゃ寝ちまうんだよ。……あんた、兄さんの悪口は好きかい', 'You’ve got to keep talking when you mind the incense, or you’ll nod off. ...How do you feel about speaking ill of my brother?') },
      { k: 'choose', id: 'chiyo1', q: L('千代に、応える', 'Respond to Chiyo'), options: [
        { label: L('大好きだ', 'I love it'), value: 'love', then: [{ k: 'say', who: 'chiyo', expr: 'laugh', text: L('いい子だ。朝まであるよ', 'Good child. I’ve got enough to last till morning.') }] },
        { label: L('ほどほどに', 'In moderation'), value: 'some', then: [{ k: 'say', who: 'chiyo', expr: 'smirk', text: L('遠慮しなさんな。本人はもう、言い返せやしない', 'Oh, don’t hold back. It’s not as if he can answer.') }] },
        { label: L('今夜は、やめておく', 'Not tonight'), value: 'no', then: [{ k: 'say', who: 'chiyo', text: L('そうかい。……じゃあ、これは年寄りの独り言だ', 'I see. ...Then this is just an old woman talking to herself.') }] },
      ] },
      { k: 'say', who: 'chiyo', text: L('十一の時さ。兄さんが、あたしの人形を川に流した。三日、口をきいてやらなかったよ', 'I was eleven. My brother threw my doll in the river. I didn’t speak to him for three days.') },
      { k: 'say', who: 'chiyo', text: L('あとで知ったのさ。あの人形、父さんが売る先を決めてたんだと。……よその子に渡るくらいなら、ってね', 'I only found out later. Our father had already found a buyer for it. ...He thought, better the river than some other girl.') },
      { k: 'cap', cam: { z: 1.2, y: 52, ms: 9000 }, text: L('千代は、遺影に向かって、小さく舌を出した。', 'Chiyo stuck out her tongue, just a little, at the portrait.') },
      { k: 'say', who: 'chiyo', expr: 'sad', text: L('言やあいいんだよ、ひとこと。……それを言わずに、八十八まで来ちまった', 'All he had to do was say so. One word. ...And he got to eighty-eight without saying it.') },
      { k: 'say', who: 'chiyo', text: L('あんたは、言っときな。言いたいことは、その日のうちに', 'You make sure you say it. Whatever you want to say, say it the same day.') },
    ] },
    { title: L('六十年ぶりの名', 'A Name After Sixty Years'), place: L('仏間', 'Altar room'), from: 3, beats: [
      { place: 'room', room: 'butsuma', mood: 'warm', motes: 'ember', cam: { z: 1.1, y: 54 }, k: 'cap', text: L('名のない位牌が、仏壇の裏から、表へ出されていた。', 'The nameless tablet had been brought out from behind the altar, and set in front.'), on: quiet },
      { k: 'say', who: 'chiyo', text: L('あんたの母さんは、名前を、呼んでくれたかい', 'Your mother. Did she call you by your name?') },
      { k: 'choose', id: 'chiyo2', q: L('母の、呼ぶ声', 'Your mother’s voice'), options: [
        { label: L('毎日、呼んでくれた', 'Every day'), value: 'daily', then: [{ k: 'say', who: 'chiyo', text: L('そうかい。……いい声だったろうねえ', 'Did she now. ...She must have had a lovely voice.') }] },
        { label: L('怒るときだけ', 'Only when she was cross'), value: 'cross', then: [{ k: 'say', who: 'chiyo', expr: 'laugh', text: L('ははっ。それがいちばん効くんだよ', 'Ha! That’s when it works best.') }] },
        { label: L('もう、声を思い出せない', 'I can’t remember her voice'), value: 'lost', then: [{ k: 'say', who: 'chiyo', expr: 'sad', text: L('声から忘れるって言うね。……名前は残るよ。あんたが、持ってる', 'They say the voice is the first thing to go. ...But the name stays. You’re carrying it.') }] },
      ] },
      { k: 'say', who: 'chiyo', text: L('あたしは、一度も呼んでやれなかった。声に出したら、家の恥だってさ', 'I never got to call mine. Not even once. They said it would shame the family to say it aloud.') },
      { k: 'say', who: 'chiyo', expr: 'smirk', text: L('……今夜はもう、恥はかいたからね。ついでだよ', '...Well, I’ve had my shaming for tonight. Might as well.') },
      { k: 'cap', cam: { z: 1.26, y: 50, ms: 9000 }, text: L('千代は、位牌に口を寄せて、小さく、名を呼んだ。', 'Chiyo leaned close to the tablet and, very softly, called a name.') },
      { k: 'hold', ms: 1700, on: sfx.bell },
      { k: 'say', who: 'chiyo', expr: 'laugh', lead: 300, text: L('……ああ。いい名前だろう。六十年、寝かせといたんだ', '...Ah. Isn’t it a good name? I’ve been saving it for sixty years.') },
      { k: 'say', who: 'chiyo', text: L('名前ってのはね。つけた時じゃない。呼んだ時に、その子のものになるんだよ', 'A name isn’t theirs when you choose it, you know. It becomes theirs when you call them by it.') },
    ] },
  ],
  makabe: [
    { title: L('書けない弔辞', 'The Unwritten Eulogy'), place: L('書斎', 'Study'), from: 1, beats: [
      { place: 'room', room: 'study', mood: 'warm', cam: { z: 1.08, y: 56 }, k: 'say', who: 'makabe', text: L('……聞いていただけますか。弔辞です。三日、書けていません', '...Would you hear this? It is the eulogy. I have been stuck on it since I was asked.'), on: quiet },
      { k: 'say', who: 'makabe', text: L('「先生は、厳格な方でした」。……ここまでは、できました', '“He was a stern man.” ...That is as far as I have got.') },
      { k: 'choose', id: 'makabe1', q: L('続きを、足す', 'Add the next line'), options: [
        { label: L('「負けず嫌いだった」', '“He hated to lose”'), value: 'lose', then: [{ k: 'say', who: 'makabe', expr: 'smirk', text: L('……将棋で負けると、盤を片づけるふりをして、数え直しておられました。……採用します', '...When he lost at chess, he would pretend to tidy the board and count the pieces again. ...I shall use it.') }] },
        { label: L('「よく、黙った」', '“He said very little”'), value: 'quiet', then: [{ k: 'say', who: 'makabe', text: L('……ええ。返事を待つあいだに、湯が冷めました。何度も', '...Yes. The water would go cold while I waited for an answer. Many times.') }] },
        { label: L('「以上です」', '“That is all”'), value: 'end', then: [{ k: 'say', who: 'makabe', text: L('却下します。……と言いたいところですが。先生なら、褒めたかもしれません', 'Overruled. ...Or so I would like to say. He might actually have praised it.') }] },
      ] },
      { k: 'say', who: 'makabe', text: L('拾われたのは、二十歳の時です。「弁が立つな。うちに来い」。……それだけでした', 'I was twenty when he took me in. “You talk well. Come and work for me.” ...That was all he said.') },
      { k: 'say', who: 'makabe', expr: 'shaken', text: L('なぜ私だったのかを、訊きそびれました。……十四年も', 'I never got round to asking why he chose me. ...For fourteen years.') },
      { k: 'cap', cam: { z: 1.2, y: 62, ms: 9000 }, text: L('真壁が、足を組み替えた。靴下の左右が、ちがっていた。', 'Makabe recrossed his legs. His socks did not match.') },
      { k: 'say', who: 'makabe', text: L('……見ましたね。記録から、削除してください', '...You saw that. Strike it from the record.') },
    ] },
    { title: L('発音の練習', 'Pronunciation Practice'), place: L('茶室', 'Tea room'), from: 3, beats: [
      { place: 'room', room: 'chashitsu', mood: 'warm', cam: { z: 1.08, y: 56 }, k: 'cap', text: L('茶室から、声がした。真壁が、ひとりで、何かを練習している。', 'There was a voice in the tea room. Makabe was alone, practising something.'), on: quiet },
      { k: 'say', who: 'makabe', text: L('……と。……とう。……違う。発音の問題では、ない', '...F. ...Fa. ...No. The problem is not one of pronunciation.') },
      { k: 'say', who: 'makabe', expr: 'shaken', text: L('……聞いていましたね。忘れてください。不利益な供述です', '...You were listening. Please forget it. It was a statement against my own interest.') },
      { k: 'choose', id: 'makabe2', q: L('真壁に、言う', 'Say to Makabe'), options: [
        { label: L('一緒に、練習しよう', 'Let’s practise together'), value: 'with', then: [{ k: 'say', who: 'makabe', text: L('……では、三つ数えます。一。二。……すみません。もう一度、一から', '...Then on the count of three. One. Two. ...I’m sorry. Once more, from one.') }] },
        { label: L('私も、呼んだことがない', 'I’ve never said it, either'), value: 'same', then: [{ k: 'say', who: 'makabe', text: L('……そうでしたね。あなたも。……では、同じところから、始められます', '...That’s right. Neither have you. ...Then we can start from the same place.') }] },
        { label: L('もう、返事はないのに', 'He can’t answer now'), value: 'late', then: [{ k: 'say', who: 'makabe', text: L('ええ。返事がないと分かっていると、かえって……言い訳が、できませんね', 'No. And knowing that he won’t... leaves me without an excuse.') }] },
      ] },
      { k: 'cap', cam: { z: 1.24, y: 54, ms: 9000 }, text: L('障子の外が、少しだけ、薄くなっていた。', 'Beyond the paper screen, the dark had thinned a little.') },
      { k: 'say', who: 'makabe', lead: 900, slow: L(170, 90), text: L('……父さん', '...Father.') },
      { k: 'hold', ms: 1700, on: sfx.bell },
      { k: 'say', who: 'makabe', expr: 'laugh', lead: 300, text: L('……は。……はは。なんだ。言えば、言えるものですね', '...Hah. ...Haha. Well. It turns out one can simply say it.') },
      { k: 'cap', text: L('この人が笑ったところを、初めて見た。', 'It was the first time you had seen this face smile.') },
    ] },
  ],
  haitani: [
    { title: L('二人分の白湯', 'Hot Water for Two'), place: L('台所', 'Kitchen'), from: 1, beats: [
      { place: 'room', room: 'kitchen', mood: 'warm', cam: { z: 1.08, y: 60 }, k: 'cap', text: L('灰谷は、湯呑みを二つ並べて、手を止めた。', 'Haitani set out two cups, and then his hand stopped.'), on: quiet },
      { k: 'say', who: 'haitani', text: L('……いけませんな。旦那様の分まで。四十年の癖は、一晩では抜けません', '...Dear me. I have poured the master’s as well. Forty years of habit will not go in one night.') },
      { k: 'say', who: 'haitani', text: L('よろしければ、片方を。ただの白湯で、ございますが', 'Would you care for one of them? It is only hot water, I am afraid.') },
      { k: 'cap', cam: { z: 1.2, y: 62, ms: 9000 }, text: L('熱い。両手で包むと、指先が、じんとした。', 'It was hot. You held it in both hands, and your fingertips tingled.') },
      { k: 'say', who: 'haitani', expr: 'smirk', text: L('お母上も、そうやってお持ちになりました。……小夜さん。この台所に、三年おられました', 'Your mother used to hold it just like that. ...Sayo. She was in this kitchen for three years.') },
      { k: 'cap', lead: 300, text: L('母の名を、他人の声で聞くのは、いつ以来だろう。', 'How long had it been since you heard someone else say your mother’s name?'), on: sfx.heart },
      { k: 'say', who: 'haitani', text: L('塩と砂糖を、よくお間違えに。旦那様だけがお代わりをなさるので、誰も叱れませんでした', 'She was forever mixing up the salt and the sugar. But the master always asked for seconds, so no one could scold her.') },
      { k: 'choose', id: 'haitani1', q: L('母のことを、訊く', 'Ask about your mother'), options: [
        { label: L('母は、笑っていたか', 'Did she laugh?'), value: 'laugh', then: [{ k: 'say', who: 'haitani', text: L('ええ。廊下の端まで、聞こえるほどに。……磨いた廊下は、よく響きますもので', 'Oh, yes. You could hear it at the far end of the corridor. ...A polished floor carries sound so well.') }] },
        { label: L('父は、母を好きだったのか', 'Did my father love her?'), value: 'love', then: [{ k: 'say', who: 'haitani', text: L('お訊きしたことは、ございません。ただ……あの方が発たれてから、人参を残されるようになりました', 'I never asked. But... it was after she left that he began leaving his carrots.') }] },
        { label: L('なぜ、母を行かせた', 'Why did you let her go?'), value: 'why', then: [{ k: 'say', who: 'haitani', expr: 'sad', text: L('……どなたも、お引き止めしませんでした。皆、誰かが止めるものと、思っておりました', '...No one stopped her. We each assumed that someone else would.') }] },
      ] },
      { k: 'say', who: 'haitani', text: L('……どうぞ、冷めないうちに', '...Please. Before it gets cold.') },
    ] },
    { title: L('門の灯り', 'The Light at the Gate'), place: L('玄関', 'Entrance'), from: 2, beats: [
      { place: 'genkan', cam: { z: 1.1, x: 50, y: 44 }, k: 'cap', text: L('玄関で、灰谷が、火のない提灯を手にしていた。', 'In the entrance hall, Haitani stood holding an unlit lantern.'), on: quiet },
      { k: 'say', who: 'haitani', text: L('六年前の、秋の晩でございます。門の外に、女の方が、立っておいででした', 'It was an autumn night, six years ago. A woman was standing outside the gate.') },
      { k: 'say', who: 'haitani', text: L('傘もささずに、門の灯りの下で。……ずっと、こちらを、ご覧になって', 'She had no umbrella. She stood beneath the lamp. ...And she just kept looking at the house.') },
      { k: 'cap', cam: { z: 1.2, x: 50, y: 44, ms: 9000 }, lead: 300, text: L('母が死んだのは、その年の冬だ。', 'Your mother died that winter.'), on: sfx.heart },
      { k: 'say', who: 'haitani', expr: 'shaken', text: L('お取り次ぎ、しませんでした。跡目が揉める、と思いまして。……わたくしの、一存で', 'I did not tell the master. I feared a quarrel over the succession. ...I decided it entirely on my own.') },
      { k: 'say', who: 'haitani', expr: 'sad', text: L('門の灯りを、消しました。……しばらくして、足音が、遠くなりました', 'I put out the light at the gate. ...After a while, I heard her footsteps going away.') },
      { k: 'choose', id: 'haitani2', q: L('灰谷に、答える', 'Answer Haitani'), options: [
        { label: L('許す', 'I forgive you'), value: 'yes', then: [{ k: 'say', who: 'haitani', expr: 'shaken', text: L('いけません。……そう易々と、お許しになっては。わたくしが、困ります', 'You must not. ...Please do not forgive me so easily. I would not know what to do.') }] },
        { label: L('許せない', 'I can’t forgive you'), value: 'no', then: [{ k: 'say', who: 'haitani', text: L('……はい。どうか、そのままで。忘れていただくより、よほど、ありがたく存じます', '...Yes. Please leave it so. I would be far more grateful for that than to be forgotten.') }] },
        { label: L('黙っている', 'Say nothing'), value: 'mute', then: [{ k: 'cap', text: L('雨の音だけが、長く続いた。灰谷は、頭を上げなかった。', 'For a long time there was only the rain. Haitani did not raise his head.') }] },
      ] },
      { place: 'keep', keep: 'spoon', cam: { z: 1.02 }, k: 'cap', lead: 500, text: L('桐の箱が、差し出された。小さな、銀の匙だった。', 'He held out a small wooden box. In it lay a tiny silver spoon.'), on: sfx.bell },
      { k: 'say', who: 'haitani', cam: { z: 1.16, x: 44, y: 46, ms: 9000 }, text: L('お生まれになった年に、旦那様がお求めに。……銀器をすべて手放しても、これだけは、売れませんでした', 'The master bought it the year you were born. ...I sold every other piece of silver. This one I could not sell.') },
      { k: 'say', who: 'haitani', text: L('わたくしの物では、ございませんので。……三十年近く、お預かりしておりました', 'It was never mine. ...I have been keeping it for you, all these years.') },
      { place: 'genkan', cam: { z: 1.16, x: 50, y: 40 }, k: 'cap', lead: 300, text: L('灰谷は、提灯に火を入れて、門のほうへ掛けた。「今夜は、消しません」', 'Haitani lit the lantern and hung it out toward the gate. “Tonight, I will not put it out.”'), on: sfx.bell },
    ] },
  ],
};

/** 縁を結んだ者が、評決で口にするひとこと */
export const VOW: Partial<Record<PersonId, string>> = {
  soichi: L('……あれの罪は、私も負う', '...Her sin is mine to bear, too'),
  hisako: L('練習は、もう結構ですわ', 'I’ve done enough practising'),
  renji: L('お前に賭ける。当たりの字だ', 'My money’s on you. I know a winner'),
  chiyo: L('言うことは、その日のうちにね', 'Say it the same day, I always say'),
  makabe: L('家の者の弁護に、札は要りません', 'No licence needed to defend my own'),
  haitani: L('今度は、お引き止めいたします', 'This time, I will not let you leave'),
};

// ================================================================ 山場で返ってくる、夜食の記憶

/** 「なんで嘘つくの」に続けて、あなたの嘘にも触れる */
export const riceEcho = (rice: Said['rice']): Beat[] => (!rice ? [] : [
  { k: 'cap', lead: 400, text: L('ひなの目が、あなたに移った。', 'Hina’s eyes moved to you.') },
  { k: 'say', who: 'hina', bare: true, text: rice === 'good' ? L('あんたもさ。……あとで壺、見たの。蓋、逆だった。甘かったんでしょ。なのに、おいしいって', 'You did it too. ...I checked the jars later. The lids were swapped. It was sweet, wasn’t it? But you said it was good.')
    : rice === 'sweet' ? L('あんたもさ。残していいって言ったのに、ぜんぶ食べた。甘いって、分かってて', 'You did it too. I told you to leave it, and you ate it all. You knew it was sweet.')
      : L('あんたもさ。失敗したやつなのに、うれしそうに食べた。……ああいうの、分かんないんだよ', 'You did it too. I messed it up, and you looked so happy eating it. ...That’s the stuff I don’t get.') },
]);

/** 殺された玄蔵が、最後に書いた一枚 */
export const lastNote: Beat[] = [
  { k: 'say', who: 'hina', expr: 'blank', text: L('炭をぜんぶ抜いて、隣で、息を数えてた。じいじ、ずっと震えてた。……あれが「寒い」なんだって、さっき、わかった', 'I took out all the coals and sat beside him, counting his breaths. He was shivering the whole time. ...I only just learned that was “cold.”') },
  { k: 'say', who: 'hina', expr: 'blank', text: L('戸、開いてたんだよ。……なのに、逃げなかったの', 'The door was open, you know. ...He didn’t run.') },
  { k: 'say', who: 'hina', expr: 'blank', text: L('じいじね、最後に、一枚だけ書いたの。……まだ、誰にも見せてないやつ', 'Gramps wrote one last note, at the very end. ...I haven’t shown it to anyone.') },
  { k: 'letter', text: [L('すまん', 'I’m sorry')], sign: '', on: sfx.page },
  { k: 'say', who: 'hina', expr: 'blank', text: L('……なんで？　殺してるの、うちだよ。謝るの、逆じゃん', '...Why? I’m the one killing him. Isn’t that backwards?') },
  { k: 'cap', lead: 500, text: L('誰も、教えてやれなかった。', 'No one could give her an answer.'), on: sfx.heart },
];

/** 引導を渡したあと、朝になって届く包み */
export const parcel = (gone: PersonId | null): Beat[] => [
  { place: 'genkan', cam: { z: 1.1, x: 50, y: 44 }, k: 'say', on: () => setMusic('off'), ...(gone === 'haitani' ? { who: 'hisako', text: L('……夜中に、ひなさんが、台所に立っていらしたの。これを、あなたにって', '...In the middle of the night, Hina was in the kitchen. She said this was for you.') } as const : { who: 'haitani', text: L('お客様。……夜半に、ひな様が台所に立っておられました。これを、あなた様にと', 'If I may. ...In the small hours, Miss Hina was in the kitchen. She left this for you.') } as const) },
  { place: 'keep', keep: 'bundle', cam: { z: 1.02 }, k: 'cap', lead: 600, text: L('手巾の包みだった。折り目が、きれいなまま残っている。', 'It was wrapped in a handkerchief. The creases were still perfectly crisp.'), on: sfx.page },
  { k: 'cap', cam: { z: 1.22, x: 74, y: 62, ms: 7000 }, text: L('添えた紙に、そろいすぎた字で。「ちゃんとしたやつ」', 'With it was a note, in letters that were too even. “A proper one.”') },
  { place: 'keep', keep: 'onigiri', cam: { z: 1.04 }, k: 'cap', lead: 500, text: L('角は、三つずつあった。', 'They each had three corners.') },
  { place: 'keep', keep: 'onigiri2', cam: { z: 1.02 }, k: 'cap', lead: 1100, text: L('……しょっぱい。', '...It was salty.'), on: () => setMusic('memory') },
  { k: 'cap', cam: { z: 1.2, x: 60, y: 48, ms: 9000 }, lead: 900, text: L('しょっぱすぎる。', 'It was far too salty.') },
  { k: 'cap', lead: 700, text: L('目をつぶって、食べた。ひと粒も、残さなかった。', 'You closed your eyes and ate. You did not leave a single grain.') },
];

// ================================================================ 四十九日

/** 四十九日の肩書き。罪を下ろした二人は、もう前の札を付けていない */
const JOB = { renji: L('次男・整備士見習い', 'Second son, mechanic'), makabe: L('養子・受験生', 'Adopted, bar candidate') };
const AT_TABLE: Partial<Record<PersonId, Beat[]>> = {
  soichi: [{ k: 'cap', text: L('総一に、名刺をもう一枚もらった。裏の番号は、総一のものだった。「かけてこい」と言う。', 'Soichi gave you another business card. This time, the number on the back was his own. “Call me,” he said.') }],
  hisako: [{ k: 'say', who: 'hisako', text: L('あなたのお椀のそばに、甘いほうを置きましたわ。……お母様の握り方、灰谷に教わりましたの', 'I’ve put the sweet one by your bowl. ...Haitani taught me how your mother made them.') }],
  renji: [{ k: 'cap', text: L('離れの柱の三列目に、名前が彫ってあった。あなたの名だ。蓮司の字は、下手だった。', 'On the post in the annex, the third row now had a name. Yours. Renji’s carving was terrible.') }],
  chiyo: [{ k: 'say', who: 'chiyo', expr: 'smirk', text: L('これからは、名前で呼ぶよ。……いいかい。呼んだら、あんたは、うちの子だ', 'I’m going to call you by your name from now on. ...Mind you, once I do, you’re one of ours.') }],
  makabe: [{ k: 'cap', text: L('真壁は、遺影に線香をあげた。「父さん」と、ふつうに言った。', 'Makabe lit incense before the portrait. “Father,” he said, as if it were nothing.') }],
  haitani: [{ k: 'cap', text: L('あなたの膳にだけ、銀の匙がついていた。柄の裏に、名が彫ってある。', 'Yours was the only place set with a silver spoon. A name was engraved on the back of the handle.') }],
};

/** 四十九日。全員で、飯を食う */
export const fortyNinth = (said: Said, bonds: Partial<Record<PersonId, number>>, kura: GameState['kura'] = null): Beat[] => {
  const let_ = said.fate === 'let', gone = kura?.state === 'lost' ? kura.who : null;
  return [
    { place: 'black', k: 'hold', ms: 1500, on: () => { ambience('off'); setMusic('off'); } },
    { place: 'room', room: 'butsuma', art: 'genkan-day', mood: 'day', motes: 'dust', cam: { z: 1.04, y: 70 }, k: 'when', text: L('四十九日', 'The Forty-Ninth Day'), sub: L('黒椿邸　玄関', 'Kurotsubaki estate. The entrance') },
    { k: 'cap', view: 'shoes', cam: { z: 1.24, x: 54, y: 78, ms: 9000 }, text: L('靴が並んでいた。どれも、つま先が外を向いている。', 'Shoes stood in a row. Every pair pointed toward the door.'), on: () => setMusic('warm') },
    ...(gone === 'haitani' ? [
      { k: 'cap', view: 'shoes', text: L('灰谷なら、こうする。そう言って、総一が、揃えたのだという。左右が、一足だけ、逆だった。', '“This is how Haitani would do it,” Soichi had said, and lined them up himself. One pair was the wrong way round.') },
      { k: 'say', who: 'renji', role: JOB.renji, cam: { z: 1.06, x: 42, y: 40, ms: 1500 }, text: L('……お帰りなさいませ。……って言うんだろ、こういうとき', '...Welcome home. ...That’s what you’re supposed to say, right?') },
    ] satisfies Beat[] : [
    { k: 'cap', view: 'shoes', text: L('灰谷が、揃えたのだ。逃げるためではない。また、履いて来られるように。', 'Haitani had turned them. Not so they could run. So they would be easy to put on, and wear back here again.') },
    { k: 'say', who: 'haitani', cam: { z: 1.06, x: 42, y: 40, ms: 1500 }, expr: 'smirk', text: L('お帰りなさいませ', 'Welcome home.') },
    { k: 'cap', lead: 300, text: L('お客様、とは、もう言わなかった。', 'He no longer called you “our guest.”') },
    ] satisfies Beat[]),
    ...(kura?.state === 'open' ? [{ k: 'cap', view: 'shoes', lead: 300, text: L('靴を、数えた。ひと組も、欠けていなかった。', 'You counted the shoes. Not one pair was missing.') }] satisfies Beat[] : []),

    { place: 'room', room: 'butsuma', art: 'hoyo', mood: 'day', motes: 'petal', cam: { z: 1.16, y: 100 }, k: 'cap', view: 'shoes', text: L('座布団は、円に並んでいた。いちばん遠い席は、どこにもなかった。', 'The cushions had been set in a circle. There was no farthest seat.') },
    ...(gone === 'renji' ? [] : [{ k: 'say', who: 'renji', role: JOB.renji, cam: { z: 1.06, y: 56, ms: 1600 }, enter: 'slouch', expr: 'laugh', text: L('遅えよ、座れ座れ！　俺さ、働いてんの。整備工場。借金、あと七千九百九十四万！', 'You’re late! Sit, sit! Guess what, I’ve got a job. At a garage. Only seventy-nine point nine four million to go!') }] satisfies Beat[]),
    ...(gone === 'makabe' ? [] : [{ k: 'say', who: 'makabe', role: JOB.makabe, expr: 'smirk', text: L('私は、試験を受け直します。……今度は、札のあるほうで', 'I am retaking the bar exam. ...With a licence, this time.') }] satisfies Beat[]),
    ...(gone === 'chiyo' ? [] : [{ k: 'say', who: 'chiyo', text: gone ? L('水は、替えといたよ。あの子のと、兄さんのと。……今日からは、もうひとつ', 'I’ve changed the water. That child’s, and my brother’s. ...And, from today, one more.') : L('水は、替えといたよ。あの子のと、兄さんのと。……毎朝、早い者勝ちさ', 'I’ve changed the water. That child’s, and my brother’s. ...First one up in the morning gets to do it.') }] satisfies Beat[]),
    gone === 'hisako' ? { k: 'say', who: 'makabe', role: JOB.makabe, text: L('……お味噌汁が、冷めます。奥様なら、そうおっしゃるところです', '...The miso soup is getting cold. That is what madam would say.') } : { k: 'say', who: 'hisako', expr: 'smirk', text: L('みなさん、お話はあとになさって。お味噌汁が冷めますわ', 'You can all talk later. The miso soup is getting cold.') },
    ...(Object.keys(AT_TABLE) as PersonId[]).flatMap((p) => ((bonds[p] ?? 0) >= 2 && p !== gone ? AT_TABLE[p]! : [])),

    ...(gone ? emptySeat(gone) : []),

    { place: 'keep', keep: 'table', cam: { z: 1.03 }, k: 'cap', lead: 400, text: gone ? L('茶碗は、九つ。ひとつには、誰も、手をつけない。', 'There were nine rice bowls. One of them, no one would touch.') : L('茶碗は、九つ。卵焼きが、ところどころ、焦げている。', 'There were nine rice bowls. The rolled omelette was burnt in places.') },
    { k: 'say', who: 'soichi', cam: { z: 1.2, x: 66, y: 46, ms: 8000 }, expr: 'shaken', text: L('……私が焼いた。何か、言いたまえ', '...I made that. Well, say something.') },
    { k: 'say', who: 'guest', text: L('……これ、好きなやつ', '...This is my favourite.') },
    { k: 'say', who: 'soichi', expr: 'shaken', lead: 500, text: L('……そうか。……そうか', '...Is it. ...Is it really.') },
    { k: 'cap', lead: 300, text: L('総一が十九年目に知った、ひとつめの、娘のことだった。', 'In nineteen years, it was the first thing Soichi had learned about his daughter.'), on: sfx.bell },

    ...(let_ ? [
      { place: 'room', room: 'butsuma', art: 'hoyo', mood: 'day', motes: 'petal', cam: { z: 1.14, y: 54 }, k: 'say', ...(gone === 'makabe' ? { who: 'haitani', text: L('警察は、お受け取りになりませんでした。機械に罪は問えない、と。……証拠品の札を、つけられまして', 'The police would not take her. A machine cannot be charged with a crime, they said. ...They tied an evidence tag on her.') } as const : { who: 'makabe', role: JOB.makabe, text: L('警察は、受け取りませんでした。機械に罪は問えない、と。……証拠品の札を、つけられまして', 'The police would not take her. A machine cannot be charged with a crime, they said. ...They tied an evidence tag on her.') } as const) },
      { k: 'say', who: 'soichi', text: L('だから、引き取ってきた。書類に、続柄を書く欄があってな', 'So we brought her home. There was a line on the form for “relationship.”') },
      { k: 'cap', lead: 300, text: gone ? L('そこには「家族」と、五つの筆跡で、書いてあったという。', 'On it, they say, was the word “family,” in five different hands.') : L('そこには「家族」と、六つの筆跡で、書いてあったという。', 'On it, they say, was the word “family,” in six different hands.'), on: sfx.bell },
      { k: 'say', who: 'hina', name: '{name}', enter: 'beside', expr: 'blank', text: L('罪にならないって、言われちゃった。……でも、うち、知ってるから。なったって', 'They told me it doesn’t count as a crime. ...But I know. It counts.') },
      { k: 'say', who: 'hina', name: '{name}', expr: 'blank', text: L('毎朝、じいじに手ぇ合わせてる。呼んでる。録音は、聴いてない。……消してもない。ずっと、持ってる', 'Every morning, I put my hands together for Gramps. I call him. I don’t play the recordings. ...I haven’t deleted them, either. I’ll keep them forever.') },
      { k: 'say', who: 'hina', name: '{name}', expr: 'normal', lead: 500, text: said.promise ? L('……はい、これ。約束のやつ', '...Here. Like I promised.') : L('……はい、これ。うちが作ったやつ', '...Here. I made it.') },
      { place: 'keep', keep: 'onigiri', cam: { z: 1.04 }, k: 'cap', lead: 400, text: L('三角だった。どこから見ても。……いや、少し、嘘だ。', 'It was a triangle, whichever way you looked at it. ...No, that’s a bit of a lie.') },
      { place: 'room', room: 'butsuma', art: 'hoyo', mood: 'day', motes: 'petal', cam: { z: 1.14, y: 54 }, k: 'say', who: 'guest', text: L('味見は、私がした。……三回、やり直させた', 'I did the tasting. ...I made her redo it three times.') },
      { place: 'keep', keep: 'onigiri2', cam: { z: 1.12, x: 60, y: 48 }, k: 'cap', lead: 900, text: L('……しょっぱい。', '...It was salty.') },
      { place: 'room', room: 'butsuma', art: 'hoyo', mood: 'day', motes: 'petal', cam: { z: 1.2, y: 54 }, k: 'choose', id: 'taste', q: L('「……どう？」', '“...Well?”'), options: [
        { label: L('おいしい', 'It’s good'), value: 'good', then: [{ k: 'say', who: 'hina', name: '{name}', enter: 'beside', expr: 'smirk', text: L('今の、どっち？　嘘？　ほんと？　……ま、いっか。どっちでも、うれしいやつだ、これ', 'Which was that? A lie? The truth? ...Oh, who cares. This is the kind that makes you happy either way.') }] },
        { label: L('しょっぱい', 'It’s salty'), value: 'salty', then: [{ k: 'say', who: 'hina', name: '{name}', enter: 'beside', expr: 'laugh', text: L('だよね！　海かよって、ひなにも言われた。……でも、甘くないでしょ？', 'I know, right? Hina said it was like eating the sea. ...But it’s not sweet, is it?') }] },
      ] },
    ] satisfies Beat[] : [
      { k: 'cap', cam: { z: 1.1, x: 40, y: 40, ms: 6000 }, text: L('九つめの茶碗に、ひなが飯をよそった。誰も、座らない席に。', 'Hina filled the ninth bowl with rice, and set it where no one was sitting.') },
      { place: 'room', room: 'butsuma', art: 'hoyo', mood: 'day', motes: 'petal', cam: { z: 1.16, y: 54 }, k: 'say', who: 'guest', text: L('ねえ。……私の代わりの人って、どんな人だった？', 'Hey. ...The one who took my place. What was she like?') },
      { k: 'choose', id: 'taste', q: L('ひなに、話す', 'Tell Hina'), options: [
        { label: L('隣に、座ってくれた', 'She sat next to me'), value: 'seat', then: [{ k: 'say', who: 'guest', text: L('……そっか。私、そういうの、苦手なんだよね。……すごいな、その人', '...Oh. I’m no good at that kind of thing. ...She sounds amazing.') }] },
        { label: L('おにぎりが、下手だった', 'She made terrible rice balls'), value: 'rice', then: [{ k: 'say', who: 'guest', text: L('……ふふ。何それ。……会ってみたかったな', '...Heh. What’s that supposed to mean? ...I wish I’d met her.') }] },
        { label: L('最後に、人間になった', 'In the end, she was human'), value: 'human', then: [{ k: 'say', who: 'guest', text: L('……じゃあ、「あの人」で、合ってるんだ', '...Then I was right to say “she.”') }] },
      ] },
      { k: 'say', who: 'soichi', lead: 500, text: L('……冷めるぞ。飯は、食ったか', '...It’ll get cold. Did you eat?') },
      { k: 'cap', lead: 400, text: L('総一は、空いた席に、そう訊いた。', 'He was asking the empty seat.'), on: sfx.heart },
    ] satisfies Beat[]),

    { place: 'keep', keep: 'table', cam: { z: 1.16, x: 50, y: 44 }, k: 'cap', lead: 500, text: L('誰からともなく、手を合わせた。', 'No one gave the word. They all put their hands together.') },
    { k: 'cap', cam: { z: 1.02, ms: 6000 }, lead: 600, slow: L(110, 60), text: L('いただきます。', '“Let’s eat.”'), on: sfx.bigBell },
  ];
};
