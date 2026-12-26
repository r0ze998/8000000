import { PERSON_IDS, type PersonId } from '../engine';
import type { Line } from './bits';
import type { Expr } from './portraits';
import { L } from './lang';

/**
 * 論戦の掛け合い、野次、木魚問答の言い逃れ。
 * 告発が済むまで、七人の誰がAIでも成り立つこと。罪の中身や居場所を「知っている」とは言わせない。
 */
const say = (who: PersonId, expr: Expr, text: string, loud = false): Line => ({ who, expr, text, loud });

/** 論戦の前口上。{T} は死亡時刻 */
export const opening = (act: number, T: string): Line[] => [
  [
    say('soichi', 'angry', L('犯人だの機械だの、いい加減にしろ！　ここは通夜の席だぞ！', 'Murderers, machines! Enough! This is a wake!'), true),
    say('renji', 'laugh', L('兄貴、声デカいって。仏さんが起きちまう', 'Keep it down, bro. You’ll wake the dead.')),
    say('chiyo', 'smirk', L('起きてくれりゃ、話が早いんだけどねえ', 'If only. It would save us all some time.')),
    say('makabe', 'normal', L(`整理します。先生が亡くなった${T}、皆さんは別々の場所にいた。ここまでは、一致しています`, `To summarize: at ${T}, when he died, each of you was somewhere different. On that much, you agree.`)),
    say('hina', 'smirk', L('てか、全員ひとりってヤバくない？　誰も誰のこと、見てないじゃん', 'So everyone was alone? Sketchy much? Nobody can vouch for anybody.')),
    say('hisako', 'smirk', L('ひとりになりたい夜も、ございますわ', 'There are nights when one wishes to be alone.')),
    say('haitani', 'normal', L('では、お一人ずつ、お話を。……お客様が、聞いておられます', 'Then let each of you speak in turn. ...Our guest is listening.')),
  ],
  [
    say('hina', 'angry', L('さっきの停電、誰。マジで誰。笑えないんだけど', 'Okay, who killed the lights? Seriously, who? Not funny.'), true),
    say('renji', 'shaken', L('俺じゃねえ。……って、全員言うよな、これ', 'Wasn’t me. ...Which is what everyone’s going to say, huh.')),
    say('hisako', 'sad', L('罪を白状した方まで、まだお疑いになりますの？', 'Must we doubt even those who have already confessed?')),
    say('makabe', 'smirk', L('自白だけでは足りません。裏づけのない自白は、ただの作文です', 'A confession is not enough. Without evidence, it is merely an essay.')),
    say('soichi', 'angry', L('作文だと！？　恥をさらした人間に、言う言葉か！', 'An essay!? Is that what you say to a person who bared their shame!?'), true),
    say('chiyo', 'normal', L('恥ってのはね、さらした本人にしか、重さが分からんもんだよ', 'Shame is a funny thing. Only the one who bares it knows how much it weighs.')),
    say('haitani', 'angry', L('……重さのない恥が、ひとつ混じっている。そういうことで、ございますか', '...And among them is one that weighs nothing at all. Is that what you mean?')),
    { text: L('ざわめきが、急所の前を横切る。払いのければ、線香がわずかに戻る。', 'Murmurs will drift across the weak spot. Swat them away and a little incense returns.') },
  ],
  [
    say('renji', 'normal', L('なあ。人間の証明って、どうやんの', 'Hey. How do you even prove you’re human?')),
    say('hina', 'normal', L('……泣く、とか？', '...Cry, I guess?')),
    say('hisako', 'smirk', L('あら。涙くらい、わたくしいつでも出せましてよ', 'Oh, my dear. I can produce tears whenever I like.')),
    say('soichi', 'angry', L('くだらん！　この家に、人間でない者などいるものか！', 'Ridiculous! There is no one in this house who isn’t human!'), true),
    say('makabe', 'normal', L('いるから、先生は亡くなったのです', 'There is. That is why he is dead.')),
    say('chiyo', 'smirk', L('昨夜の話をすりゃいいのさ。寒いだの、まずいだの、くだらんことをね', 'Just talk about last night. How cold it was, how bad the food was. The silly little things.')),
    say('haitani', 'normal', L('くだらないことを言えるのは、生きている者だけでございます', 'Only the living can speak of silly little things.')),
  ],
][act]!;

interface Voice { react: [Expr, string][]; murmur: string[]; deny: string; excuse: string[]; fold: string }
export const VOICE: Record<PersonId, Voice> = {
  soichi: {
    react: [['angry', L('この家の恥さらしが……！　続けろ。最後まで聞いてやる', 'A disgrace to this family...! Go on. I’ll hear all of it.')], ['smirk', L('ふん。隠し事があるのは、私だけではなかったか', 'Hmph. So I’m not the only one here with something to hide.')]],
    murmur: [L('聞くに堪えん', 'Unbearable.'), L('時間の無駄だ', 'Waste of time.'), L('株価に響くぞ', 'Think of the shares.')],
    deny: L('黙れ黙れ黙れ！　誰に向かって口をきいている！', 'Silence! Silence! Do you know who you’re talking to!?'),
    excuse: [L('知らん！', 'Never!'), L('記憶にない！', 'I don’t recall!'), L('私は長男だぞ！', 'I’m the eldest!'), L('侮辱だ！', 'An insult!'), L('弁護士を呼べ！', 'Get my lawyer!'), L('聞こえんな！', 'Can’t hear you!'), L('会社が黙っていない！', 'My company will sue!'), L('くだらん！', 'Rubbish!')],
    fold: L('……ぐ、うう……もういい。もう、いい……', '...Ngh... Enough. That’s... enough...'),
  },
  hisako: {
    react: [['smirk', L('ふふ。秘密のお値段って、口にした途端に下がりますのね', 'Hehe. A secret loses its value the moment it’s spoken, doesn’t it?')], ['laugh', L('まあ。お線香より、よほど濃い香りのするお話ですこと', 'My. That story has a stronger scent than the incense.')]],
    murmur: [L('まあ、こわい', 'How frightful.'), L('お茶が冷めますわ', 'The tea’s going cold.'), L('あの方、汗を……', 'Is that sweat...?')],
    deny: L('いや……いやですわ！　それ以上、おっしゃらないで！', 'No... No! Don’t you dare say another word!'),
    excuse: [L('存じません！', 'I don’t know!'), L('誤解ですわ！', 'You’re mistaken!'), L('わたくし未亡人よ！', 'I’m a widow!'), L('ひどい方！', 'You brute!'), L('頭が痛いの！', 'My head aches!'), L('夢でしたの！', 'It was a dream!'), L('泣きますわよ！', 'I’ll cry!'), L('女の恥です！', 'Spare my shame!')],
    fold: L('……もう、おやめになって。帯が、苦しいの……', '...Please, stop. I can’t... my sash, I can’t breathe...'),
  },
  renji: {
    react: [['laugh', L('ぶはっ！　……悪い。通夜だった', 'Pfft! ...Sorry. Wake. Right.')], ['smirk', L('うちの家系図さ、前科の欄いるんじゃねえの', 'Our family tree’s gonna need a column for criminal records.')]],
    murmur: [L('俺に聞くなって', 'Don’t ask me.'), L('賭けるか？', 'Wanna bet?'), L('腹減った……', 'So hungry...')],
    deny: L('待て待て待て！　今のナシ！　ノーカン！　ノーカンだって！', 'Wait wait wait! Doesn’t count! That one doesn’t count!'),
    excuse: [L('ナシナシ！', 'Nope, nope!'), L('酔ってた！', 'I was drunk!'), L('双子の兄貴が！', 'My twin did it!'), L('時計が狂ってた！', 'The clock’s wrong!'), L('明日話す！', 'Ask me tomorrow!'), L('腹が痛え！', 'Stomachache!'), L('馬が悪い！', 'Blame the horse!'), L('ノーカン！', 'Doesn’t count!')],
    fold: L('……はは。大穴、当てられちまった……', '...Ha. The long shot came in...'),
  },
  chiyo: {
    react: [['laugh', L('ほっほ。仏さんも、棺の中で耳をふさいでるよ', 'Hoho. Even the dead man’s covering his ears in there.')], ['normal', L('長生きは、するもんだねえ。……するもんかねえ', 'It’s good to live a long life. ...Or is it?')]],
    murmur: [L('ばちが当たるよ', 'You’ll be cursed.'), L('膝が痛い……', 'My knees...'), L('お茶はまだかね', 'Where’s my tea?')],
    deny: L('やかましい！　年寄りの心臓を、止める気かい！', 'Hush! Are you trying to stop an old woman’s heart!?'),
    excuse: [L('耳が遠くてねえ！', 'Can’t hear you!'), L('忘れたよ！', 'I forget!'), L('膝が痛い！', 'My knees!'), L('青いねえ！', 'So naive!'), L('入れ歯が！', 'My dentures!'), L('昔の話さ！', 'Ancient history!'), L('寝言をお言いでない！', 'You’re dreaming!'), L('お茶をおくれ！', 'More tea!')],
    fold: L('……ああ、もう。八十年ぶんの息が、切れちまったよ……', '...Oh, dear. That’s eighty years of breath, all gone...'),
  },
  hina: {
    react: [['shaken', L('待って。うちの家族、全員ヤバくない？', 'Wait. Is my entire family messed up?')], ['smirk', L('今の、切り抜きたい。……切り抜かないけど。たぶん', 'I want to clip that so bad. ...I won’t. Probably.')]],
    murmur: [L('え、だる', 'Ugh.'), L('それ盛ってない？', 'Exaggerating much?'), L('電波わる……', 'No signal...')],
    deny: L('ムリムリムリムリ！　それ以上言ったら、マジで泣くから！', 'No no no no! One more word and I will literally cry!'),
    excuse: [L('ムリ！', 'Can’t even!'), L('盛っただけ！', 'It’s a filter!'), L('捏造じゃん！', 'Fake news!'), L('ブロックする！', 'Blocked!'), L('コラでしょ！', 'Photoshopped!'), L('寝起きだし！', 'I just woke up!'), L('充電切れ！', 'Battery’s dead!'), L('通報した！', 'Reported!')],
    fold: L('……もうやだ。スマホ、持ってるのに……何も打てない……', '...I hate this. I’m holding my phone and... I can’t type a thing...'),
  },
  makabe: {
    react: [['normal', L('記録しました。……私情を挟むなら、聞きたくなかった', 'Noted for the record. ...Personally, I would rather not have heard it.')], ['smirk', L('動機としては十分です。犯人としては、まだ不十分です', 'Sufficient as a motive. Insufficient, as yet, for a conviction.')]],
    murmur: [L('誘導尋問です', 'Leading question.'), L('要点を', 'To the point.'), L('前例がない', 'No precedent.')],
    deny: L('却下！　却下です！　却下却下却下……却下ッ！', 'Overruled! Overruled! Overruled, overruled... OVERRULED!'),
    excuse: [L('却下！', 'Overruled!'), L('黙秘します！', 'I plead silence!'), L('証拠不十分！', 'Insufficient!'), L('時効です！', 'It’s expired!'), L('伝聞です！', 'Hearsay!'), L('管轄外だ！', 'Not your court!'), L('違法収集です！', 'Illegally obtained!'), L('控訴する！', 'I’ll appeal!')],
    fold: L('……弁護人を。いえ……弁護人は、私でした……', '...I want a lawyer. No... I am the lawyer...'),
  },
  haitani: {
    react: [['normal', L('お茶を……いえ。塩を、お持ちいたしましょうか', 'Shall I bring tea... no. Shall I bring the purifying salt?')], ['normal', L('お屋敷の埃は、磨けば磨くほど出てまいりますな', 'The more one polishes this house, the more dust there seems to be.')]],
    murmur: [L('お静かに', 'Quiet, please.'), L('お足元に御注意を', 'Mind your step.'), L('嘆かわしい……', 'Deplorable...')],
    deny: L('なりません！　その戸だけは……開けては、なりません！', 'You must not! That door alone... you must not open it!'),
    excuse: [L('存じません！', 'I couldn’t say!'), L('御用の途中です！', 'Duty calls!'), L('鍵がございません！', 'No key, sir!'), L('お戯れを！', 'Surely you jest!'), L('旦那様の御命令！', 'Master’s orders!'), L('腰が……！', 'My back...!'), L('掃除中です！', 'I’m cleaning!'), L('お引き取りを！', 'Kindly leave!')],
    fold: L('……四十年磨いた廊下で、足を滑らせるとは……', '...To slip, on the very floor I polished for forty years...'),
  },
};

/** 同じ事件では何度見ても同じになる、軽い散らし */
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h ^ (h >>> 13)) >>> 0; };
/** 白状を聞いた者の一言。二人まで */
export function reactions(who: PersonId, key: string, n = 2): Line[] {
  const h = hash(key), rest = PERSON_IDS.filter((p) => p !== who), a = rest.splice(h % rest.length, 1)[0]!, b = rest[(h >>> 5) % rest.length]!;
  return [a, b].slice(0, n).map((p, i) => { const [expr, text] = VOICE[p].react[(h >>> (9 + i)) % 2]!; return { who: p, expr, text }; });
}
/** 証言のときの顔つき。嘘かどうかとは無関係に、文面だけで決める */
export const mood = (id: string, text: string): Expr => (['normal', 'smirk', 'angry', 'normal', 'smirk'] as const)[hash(id.slice(0, 2) + text) % 5]!;
/** 証言の前を横切るざわめき。二幕から */
export function murmurs(act: number, speaker: PersonId, text: string): { who: PersonId; text: string; at: number }[] {
  const h = hash(text), rest = PERSON_IDS.filter((p) => p !== speaker), n = act === 0 ? 0 : act === 1 ? h % 2 : 1 + (h % 2);
  return Array.from({ length: n }, (_, i) => { const p = rest[(((h >>> 3) % 6) + i * (1 + ((h >>> 9) % 5))) % 6]!; /* 二つ目は必ず別の者 */ return { who: p, text: VOICE[p].murmur[(h >>> (6 + i)) % 3]!, at: 0.44 + i * 0.16 }; });
}
