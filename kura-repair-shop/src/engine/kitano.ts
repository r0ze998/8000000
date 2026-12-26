/**
 * 北野を歩く。六月二十五日、先代の足あとを六つたどる。
 * 町の移り変わりは資料に拠り（docs/SOURCES.md）、人と先代の言葉は創作。
 */
import type { L } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
export type WalkId = 'densha' | 'hata' | 'ushi' | 'ishi' | 'chaya' | 'hoshi';
export const WALKS: readonly WalkId[] = ['densha', 'hata', 'ushi', 'ishi', 'chaya', 'hoshi'];
/** by が無い行は、主の見たもの・思ったこと */
export interface Say { by?: true; text: L }
export interface Stone { id: 'round' | 'edge' | 'flat'; name: L; stays: boolean; line: L }
export interface Meet {
  who: L | null; role: L | null; place: L; open: readonly Say[]; asks: readonly { q: L; a: readonly Say[] }[];
  /** 別れぎわ */ end: Say; /** 帳面に残る一行 */ note: L; stones?: readonly Stone[];
}
const me = (ja: string, en: string): Say => ({ text: l(ja, en) }), they = (ja: string, en: string): Say => ({ by: true, text: l(ja, en) });
export const WALK_INTRO: readonly L[] = [
  l('先代の帳面の、六月二十五日の頁。', "The old master's ledger, open at the twenty-fifth of June."),
  l('「朝、北野を歩く。仕事はせん」　それだけ書いてある。', '"Morning. Walk in Kitano. No work." Nothing else is written there.'),
];
export const MEETS: Record<WalkId, Meet> = {
  densha: {
    who: l('辰造', 'Tatsuzo'), role: l('もと市電の運転士', 'Once a tram driver'), place: l('電車の来ない道', 'The street without a tram'),
    open: [they('……来えへんのは、分かってるんやけどな。朝のこの時分になると、足がここへ向くんや。', '...I know it is not coming. But this time of the morning, my feet still bring me here.'), me('店と店のあいだを、細い道がまっすぐ抜けている。敷石が二筋、そこだけ色が違う。', 'A narrow street runs straight between the shops. Two bands of paving are a different colour from the rest.'), they('チンチン電車や。京都駅からここの天神さんまで、軒すれすれに走ってな。三年前に、のうなった。', 'The ding-ding tram. All the way from Kyoto Station to the shrine, close enough to brush the eaves. Three years gone now.')],
    asks: [
      { q: l('どんな電車でしたか', 'What was it like?'), a: [they('よその町に先がけて走った電車の、末の子や。うちの親父の子供時分は、電車の前を子供が走って「電車が来まっせ」て触れて回ったんやて。', 'The last child of the first trams in the country. When my father was small, boys ran ahead of it shouting that the tram was coming.'), they('わしも悪さするたんびに言われたわ。「前走りにするぞ」て。', 'Whenever I misbehaved they told me, "We will make you a tram runner."')] },
      { q: l('先代を、ご存じですか', 'Did you know the old master?'), a: [they('これ見てみ。わしの運転台の把手や。最後の年に、木ぃの握りが割れてな。あんたとこの先代が、漆で継いでくれはった。', 'Look here. The handle from my cab. The wooden grip split in the last year, and your old master joined it with lacquer.'), they('もうすぐ走らんようになる電車の把手やで、て言うたら、「走らんでも、握るもんは要りますやろ」やて。', '"The tram is about to stop for good," I told him. "Even so," he said, "a man needs something to hold."')] },
    ],
    end: they('ほな、出発や。……チン、チン。', 'Well then. Departing. ...Ding, ding.'), note: l('走らなくても、握るものは要る。', 'Even when nothing runs, a hand needs something to hold.'),
  },
  hata: {
    who: l('きぬ', 'Kinu'), role: l('西陣の織り手', 'A Nishijin weaver'), place: l('機の音のする軒', 'Eaves where the loom is heard'),
    open: [me('格子の奥で、機が鳴っている。ガチャン、ガチャン。', 'Behind the lattice a loom is going. Clack, clack.'), they('うちの亭主どす。ひと息つきに出ても、音の届くとこから、よう離れられしまへんのや。', 'That is my husband. Even when I step out for a breath, I cannot seem to go beyond the sound of it.'), they('休みの日ぃだけは別どすえ。千本へ出て、映画を一本。千ブラ言うて、西陣の職人はみな、あそこを歩きますねん。', 'Holidays are different. We go down to Senbon and see a picture. Sen-bura, we call it. Every weaver in Nishijin strolls there.')],
    asks: [
      { q: l('お仕事は、忙しいですか', 'Is there plenty of work?'), a: [they('忙しおす。忙しおすけど……近所の娘さん、お祝いの日ぃも洋服どした。', 'Plenty. Plenty, and yet... the girl down the lane wore a Western dress, even for her celebration.'), they('機の音が一つ減っても、その日ぃは分からしまへん。ある朝ふっと、静かやなあ、て思うんどす。', 'When one loom stops, you do not notice that day. Then one morning you think, how quiet it is.')] },
      { q: l('先代が、来ませんでしたか', 'Did the old master ever come by?'), a: [they('この杼。おばあさんから三代、使てきたんを、うちが落として割ってしもて。', 'This shuttle. Three generations had used it, and I was the one who dropped it and split it.'), they('新しいの買うたほうが早いのに、先代さん、「三代分の手ぇの跡は、どこにも売ってまへん」て。', 'A new one would have been quicker. But he said, "Three generations of hands. You cannot buy that anywhere."')] },
    ],
    end: they('ほな、戻りますわ。音が、うちを呼んでます。', 'I had better go back. The sound is calling me.'), note: l('手の跡は、どこにも売っていない。', 'The marks of hands are not sold anywhere.'),
  },
  ushi: {
    who: l('澄', 'Sumi'), role: l('隣の豆腐屋の娘', 'From the tofu shop next door'), place: l('撫で牛', 'The ox to stroke'),
    open: [they('あ、修理屋さん。……おばあちゃんと、毎月ここへ来てたんです。牛さんを撫でて、おんなじとこを自分も撫でるんやて。', 'Oh, it is you. ...I used to come here every month with Grandmother. You stroke the ox, then the same place on yourself.'), me('石の牛の頭だけが、つるりと光っている。', "Only the stone ox's head is worn smooth and bright."), they('ここの牛はみんな伏せてるけど、ご本殿の彫りもんに、一頭だけ立ってるのがいるんですよ。おばあちゃんに教えてもろた。', 'Every ox here is lying down. But in the carvings of the main hall there is one, just one, standing. Grandmother showed me.')],
    asks: [
      { q: l('今日は、どこを撫でたの？', 'Where did you stroke today?'), a: [they('手ぇです。よう滑らす手ぇ。……お茶碗を割ってから、ものを持つんが、ちょっと怖うて。', 'My hands. My slippery hands. ...Since I broke the bowl, I am a little afraid of holding things.'), me('濡れた石の頭に、小さな手がもう一度触れた。', 'A small hand touched the wet stone once more.')] },
      { q: l('おばあさんは、先代と？', 'Did your grandmother know the old master?'), a: [they('ここでよう会うたて。牛の角が、ちょっと減ってますやろ。「直したげて」て頼んだら、先代さん、「これは直したらあかん」て。', 'They often met here. See how the horn is worn? She asked him to mend it, and he said, "This one must not be mended."'), they('「みんなに撫でられて減ったんやから、これで出来上がりや」て。', '"It wore down from everyone stroking it. This is it, finished."')] },
    ],
    end: they('……うち、お茶碗、また持てるようになりたいです。', '...I want to be able to hold a bowl again.'), note: l('直さないことが、出来上がりのこともある。', 'Sometimes leaving it alone is the finished work.'),
  },
  ishi: {
    who: null, role: null, place: l('大黒さんの石灯籠', 'The lantern with Daikoku'),
    open: [me('石灯籠の台に、大黒さんが彫ってある。口もとが、石を乗せた跡で窪んでいる。', 'Daikoku is carved on the base of the lantern. The mouth is hollowed where people have set stones.'), me('先代の帳面に、絵があった。「口に小石が乗って落ちなんだら、財布へ。金に困らん、いう」', 'There was a sketch in the ledger. "Set a pebble in the mouth. If it stays, put it in your purse, and they say you will never want for money."'), me('その下に、小さく。「三べん落ちた」', 'And below, very small: "It fell three times."')],
    asks: [],
    stones: [
      { id: 'round', name: l('丸い石', 'A round one'), stays: false, line: l('つるりと滑って、濡れた敷石を転がっていった。', 'It slipped straight out and rolled away over the wet paving.') },
      { id: 'edge', name: l('角ばった石', 'A sharp-edged one'), stays: false, line: l('角が一つだけ当たって、くるりと落ちた。', 'It caught on a single corner, turned over, and fell.') },
      { id: 'flat', name: l('平たい石', 'A flat one'), stays: true, line: l('窪みに、ぴたりと座った。指を離しても、動かない。', 'It sat neatly in the hollow. Take the finger away, and it does not move.') },
    ],
    end: me('合う形を探すのは、仕事と同じだった。小石を、財布にしまう。', 'Looking for the shape that fits. It was the same as work. The pebble goes into the purse.'), note: l('合う形は、探せばある。先代は三べん落とした。', 'There is a shape that fits, if you look. The old master dropped three.'),
  },
  chaya: {
    who: l('ふみ', 'Fumi'), role: l('上七軒のお茶屋の娘', 'Daughter of a Kamishichiken teahouse'), place: l('上七軒', 'Kamishichiken'),
    open: [they('おはようさんどす。雨の天神さんも、よろしおすなあ。', 'Good morning. Tenjin-san is lovely in the rain, too.'), they('ここの始まりの七軒は、天神さんを建て直したときの、残りの材木で建てたんやそうどす。余りもんから始まった町どすねん。', 'They say the first seven houses here were built from timber left over when the shrine was repaired. A quarter that began with leftovers.')],
    asks: [
      { q: l('夏は、どんなふうですか', 'What are the summers like?'), a: [they('もうじき、庭にビールの席を出しますねん。西陣の旦那さん方が、涼みに来はって。', 'Soon we set out beer tables in the garden. The Nishijin gentlemen come to cool off.'), they('まだ十年ほどの習わしどすけど、もう、これがないと夏が来た気がしまへん。', 'It has only been ten years or so, but already it does not feel like summer without it.')] },
      { q: l('先代も、ここへ？', 'Did the old master come here?'), a: [they('月に一ぺん。欠けた盃を見つけると、黙って袂へ入れて帰らはるんどす。次に来はったら、直ってますねん。', 'Once a month. If he found a chipped cup he slipped it into his sleeve without a word. Next time he came, it was mended.'), they('お代は、て聞いたら、「もう飲んだ」て。', 'When we asked what we owed him, he said, "I have already drunk it."')] },
    ],
    end: they('次は、暮れ方においでやす。提灯に灯ぃが入りますえ。', 'Come at dusk next time. The lanterns will be lit.'), note: l('余りもので始めても、町になる。', 'Begin with leftovers, and it may become a town.'),
  },
  hoshi: {
    who: null, role: null, place: l('星のない門', 'The gate without a star'),
    open: [me('日、月、星で三光。この門は三光門という。けれど、日と月はあるのに、星が見当たらない。', 'Sun, moon and stars are the three lights, and this is the Three Lights Gate. There is a sun. There is a moon. There is no star.'), me('帝が御所から祈られたとき、門の真上に北の星が光っていた。だから彫らなかった、と言われている。', 'When the emperor prayed toward it from the palace, they say, the north star stood right above the gate. So nobody carved one.'), me('電車の来ない道。減っていく機の音。撫でられて減った牛。余りものの町。先代が歩いていたのは、欠けたところばかりだった。', 'A street with no tram. Looms going quiet. An ox worn down by hands. A town made of leftovers. Everywhere the old master walked, something was missing.'), me('帳面の、最後の行。「無いところへ、いちばんええもんが来る。継ぎ目も、そうや」', 'The last line in the ledger. "The best of it comes to the place where something is missing. A join is the same."')],
    asks: [], end: me('……店へ帰ろう。手が、動きたがっている。', '...Time to go home. My hands want to work.'), note: l('無いところへ、いちばんいいものが来る。', 'The best of it comes to the place where something is missing.'),
  },
};
/** 三光門の前で、まだ足りないとき */
export const TOO_SOON: Say = me('門の梁に、日と月がある。……帳面には「ほかを歩いてから、もう一ぺん見ること」と書いてある。', 'There is a sun and a moon on the beam of the gate. ...The ledger says, "Walk the rest first. Then look again."');
export const canEnd = (seen: readonly WalkId[]) => WALKS.every((w) => w === 'hoshi' || seen.includes(w));
