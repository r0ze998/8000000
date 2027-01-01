/**
 * お代をどうするか。いつもどおり・半分に負ける・頂かない。
 * 事情のある五話にだけ置く。返り方は話ごとに決めてあり、賽は振らない。何も返らない話も、かえって気を悪くする話もある。
 * 得か損かは、選ぶ前には見せない。
 */
import type { CaseId, Grace, L } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
export const GRACES: readonly Grace[] = ['full', 'half', 'free'];
export const GRACE_RATE: Record<Grace, number> = { full: 1, half: 0.5, free: 0 };
export const GRACE_NAME: Record<Grace, L> = { full: l('いつもどおり頂く', 'Charge as agreed'), half: l('半分に負ける', 'Take half'), free: l('頂かない', 'Take nothing') };
interface Back { /** その場の返事 */ line: L; bond: number; rep: number; /** 便りの追伸 */ post?: L; /** 便りと一緒に届く品 */ gift?: boolean; /** 伊勢仙に口を利いてもらい、いちばん後の払いが軽くなる */ ease?: number; /** 宵山の夜 */ night?: L }
export interface Plight { /** 納めるときに見える事情 */ why: L; half: Back; free: Back }
export const PLIGHTS: Partial<Record<CaseId, Plight>> = {
  osumi1: {
    why: l('お澄さんは、布の袋から小銭を出して、帳場の隅で数え直している。', 'Osumi has taken coins from a cloth bag and is counting them again in the corner.'),
    half: { bond: 1, rep: 0, line: l('半分で、ええんですか。……残りで、お花買うて帰ります。おばあちゃんに。', 'Only half? ...Then I will buy flowers with the rest. For Grandmother.') },
    free: {
      bond: 2, rep: 3, line: l('えっ……あかん、そんなん。……ほな、毎朝、お豆腐持ってきます。雨の日も。', 'What? ...No, I cannot. ...Then I will bring you tofu every morning. Even when it rains.'),
      post: l('お豆腐、角の欠けたんばっかりで、すみません。お母ちゃんが、買いに来る人みんなに、おたくの話をしてはります。', 'Sorry the tofu always has a broken corner. Mother tells everyone who comes to buy about your shop.'),
      night: l('毎朝のお豆腐、先生のお代の分は、とうに済んでるんです。……でも、明日も持ってきます。', 'The morning tofu paid off your fee long ago. ...I will still bring it tomorrow.'),
    },
  },
  mio1: {
    why: l('澪さんの財布は、薄い。今月は絵の具を一本あきらめた、と笑っていた。', 'Mio has a thin purse. One tube of paint had to be given up this month, and that was told with a laugh.'),
    half: { bond: 1, rep: 0, line: l('半額！　学割や。……ほんまは、ちょっと助かります。', 'Half price! A student rate. ...Honestly, it helps.') },
    free: {
      bond: 2, rep: 0, gift: true, line: l('ただは、あかんでしょ。……ほな、現物で返します。待っててください。', 'Free is no good. ...Then I will pay you in kind. Just wait.'),
      post: l('約束の現物です。下駄屋さんの隣の、床下にありました。割れてますけど、どうにかしはるでしょ。', 'Payment in kind, as promised. It was under the floor next door to the clog maker. It is broken, but you will manage.'),
      night: l('あの床下のお皿、どうなりました？　……うち、あれ渡したとき、ちょっと弟子になった気がしたんです。', 'What became of that dish from under the floor? ...When I handed it over, I felt a little like your apprentice.'),
    },
  },
  byobu: {
    why: l('徳次郎さんは、封筒を出す前に、指で少しだけ厚みを確かめた。この家を手放すかどうかの、夏だという。', 'Before handing over the envelope, Tokujiro felt its thickness with one finger. This is the summer they decide whether to give up the house.'),
    half: {
      bond: 1, rep: 2, line: l('（徳次郎）……お気遣い、恐れ入ります。浮いた分は、町内の鉾に納めさせてもらいます。', '(Tokujiro) ...You are considerate. What we save will go to the float of our block.'),
      night: l('松居の町内の鉾に、新しい縄が一巻き掛かっていた。寄進の札の、徳次郎の名の隣に、この店の名が小さくある。', "A new coil of rope hangs on the Matsui block's float. On the donor's tag, beside Tokujiro's name, is the name of this shop, small."),
    },
    free: {
      bond: 2, rep: 4, ease: 7000, line: l('（徳次郎）……それは、いけません。うちが潰れると、思てはりますのか。（ふさ）徳次郎。……「おおきに」で、ええのや。……伊勢仙はんには、うちから一言、言うときます。', '(Tokujiro) ...That will not do. Do you think this house is going under? (Fusa) Tokujiro. ..."Thank you" is enough. ...I will have a word with Isesen.'),
      night: l('帰りぎわ、ふささんが白い包みを持たせてくれた。中は、白生地の端切れが一枚。「お代やおへん。うちで最初に織らせた布どす。……拭くもんにでも」', 'As you leave, Fusa presses a white parcel on you. Inside is one offcut of silk. "It is not payment. It is from the first cloth this house ever had woven. ...Use it for wiping, if you like."'),
    },
  },
  osumi2: {
    why: l('店を閉める支度に、思ったよりお金がかかるらしい。お澄さんは、今日は小銭を数えなかった。', 'Closing a shop costs more than they had thought. Today Osumi did not count the coins.'),
    half: { bond: 2, rep: 0, line: l('半分は、もろてくれはるんですね。……よかった。お父ちゃんに、ちゃんと言えます。', 'So you will take half. ...Good. Then I can tell Father properly.') },
    free: {
      bond: -1, rep: 0, line: l('……お父ちゃんに、叱られます。施しはいらん、て。……うちが、黙っときます。', '...Father will scold me. He wants no charity. ...I will keep quiet about it.'),
      post: l('お父ちゃんに、ばれました。「商いをたたむ家に、情けはいらん」て、一晩怒ってはりました。……うちは、うれしかったです。ほんまに。', 'Father found out. "A house closing its trade needs no pity," he said, and was angry all night. ...I was glad. Truly.'),
      night: l('お父ちゃんが、お揚げさん、鍋ごと持っていけ、て。……まだ怒ってはるけど、いちばん大きい鍋です。', 'Father said to take the whole pot of tofu to you. ...He is still angry, but it is our biggest pot.'),
    },
  },
  mio2: {
    why: l('窯代を払ったばかりで、帰りの電車賃しかないらしい。それでも澪さんは、代金を封筒に入れてきた。', 'The kiln fee is just paid, and only the train fare home is left. Even so, Mio has brought the money in an envelope.'),
    half: { bond: 1, rep: 0, line: l('半分。……はい。残りは、うまなったら払いに来ます。利子つきで。', 'Half. ...Yes. I will come and pay the rest when I am good at this. With interest.') },
    free: { bond: 0, rep: 0, line: l('……おおきに。でも、ちょっと、くやしいです。自分の失敗くらい、自分で払いたかった。', '...Thank you. But it stings a little. I wanted to pay for my own mistake.') },
  },
};
/** その話で、お代を選べるか */
export const plightOf = (story: CaseId | null | undefined): Plight | undefined => (story ? PLIGHTS[story] : undefined);
export const backOf = (story: CaseId | null | undefined, g: Grace | undefined): Back | undefined => (g && g !== 'full' ? plightOf(story)?.[g] : undefined);
