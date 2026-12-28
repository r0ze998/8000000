// 来客のひとこと。生きものは人の言葉を話さないので、見えたとおりの様子を書く。
// 神使の言い伝えは、社や自治体の説明で確かめたものだけを使う

import { GuestId, PartId, Season, Sky } from '../types';

export interface GuestLines {
  /** ふだんの様子 */
  usual: string;
  /** その季節か時刻にだけ見られる様子 */
  when: { seasons?: Season[]; hours?: Sky[]; text: string };
  /** なじみになってからの様子 */
  close: string;
  /** 好きなものと、そのそばでの様子。来る条件とは関わりがなく、置かなくても何も減らない */
  fond: { part: PartId; text: string };
}

export const GUEST_LINES: Record<GuestId, GuestLines> = {
  'guest-sparrow': {
    usual: '地面をつついて、落ちた実をさがしている',
    when: { seasons: ['winter'], text: '羽をふくらませて、まんまるになっている' },
    close: '近づいても、もう逃げない',
    fond: { part: 'gravel-1', text: '玉砂利のくぼみで、砂浴びをしている' }
  },
  'guest-cat': {
    usual: '毛づくろいを終えて、丸くなる',
    when: { hours: ['night'], text: '目を光らせて、境内を見まわっている' },
    close: 'あなたの足音を、もう覚えている',
    fond: { part: 'rock-1', text: '庭石のそばで、うとうとしている' }
  },
  'guest-tanuki': {
    usual: '鼻をひくひくさせて、落ちたものを確かめる',
    when: { seasons: ['autumn', 'winter'], text: '寒さにそなえて、ひとまわり丸くなった' },
    close: '目が合うと、首をかしげてみせる',
    fond: { part: 'taiko-1', text: '太鼓をまねて、おなかをぽんと鳴らす' }
  },
  'guest-owl': {
    usual: '首だけを、くるりとうしろへ向ける',
    when: { seasons: ['winter'], text: '雪の夜も、小さな物音を聞いている' },
    close: '見張りの合間に、こちらへ会釈する',
    fond: { part: 'iwakura-1', text: '磐座を見おろして、ひと声鳴く' }
  },
  'guest-mejiro': {
    usual: '花に顔を入れて、蜜を吸っている',
    when: { hours: ['dawn'], text: '朝いちばんの花を、選んでいる' },
    close: '手の届きそうな枝まで、降りてくる',
    fond: { part: 'tsukubai-1', text: '蹲踞の水で、羽を洗っている' }
  },
  'guest-butterfly': {
    usual: '羽を開いて閉じて、ひと休み',
    when: { seasons: ['summer'], text: '強い日ざしに、影がくっきりと落ちる' },
    close: 'あなたのそばを、ひとまわりする',
    fond: { part: 'nanohana-1', text: '菜の花の黄色に、まぎれてとまる' }
  },
  'guest-frog': {
    usual: 'のどをふくらませて、鳴きはじめる',
    when: { hours: ['night'], text: '夜の水辺に、声がひびいている' },
    close: '帰ってきたあなたを、待っていた顔',
    fond: { part: 'stepping-1', text: '飛び石のそばで、跳ぶけいこをしている' }
  },
  'guest-firefly': {
    usual: '息を合わせるように、ともって消える',
    when: { hours: ['night'], text: '暗いところほど、よく光る' },
    close: 'ひとつだけ、そばまで来て光る',
    fond: { part: 'well-1', text: '井戸の水の気配に、集まってきた' }
  },
  'guest-dragonfly': {
    usual: '飛んではとまり、同じ先へ戻ってくる',
    when: { hours: ['day'], text: '夏を山で過ごし、赤くなって里へ下りてきた' },
    close: 'さし出した指に、とまりそうになる',
    fond: { part: 'fence-1', text: '玉垣の上を選んで、羽を休めている' }
  },
  'guest-squirrel': {
    usual: '両手で持って、かりかりとかじる',
    when: { seasons: ['autumn'], text: '冬のために、木の実を集めてまわる' },
    close: 'ひとつ、分けてくれそうなそぶり',
    fond: { part: 'moss-1', text: '苔のそばを掘って、木の実をかくす' }
  },
  'guest-duck': {
    usual: 'さかさになって、水の底をさがす',
    when: { hours: ['dusk'], text: '夕方の水に、波の輪をひろげる' },
    close: 'あなたのいる岸へ、泳いでくる',
    fond: { part: 'bridge-1', text: '太鼓橋のそばが、お気に入りの泳ぎ場' }
  },
  'guest-turtle': {
    usual: '首をのばして、あたりを見る',
    when: { seasons: ['autumn'], text: '冬ごもりの前の、日なたぼっこ' },
    close: 'あなたの前では、首をひっこめない',
    fond: { part: 'stepping-1', text: '飛び石のそばで、ゆっくり首をのばす' }
  },
  'guest-crane': {
    usual: '長い首をまげて、羽をととのえる',
    when: { hours: ['dawn'], text: '朝の光に、白い羽が透けている' },
    close: '首を下げて、あいさつを返す',
    fond: { part: 'kagura-1', text: '神楽殿を見て、舞いはじめる' }
  },
  'guest-fox': {
    usual: '耳を立てて、遠くの音を聞く',
    when: { hours: ['night'], text: '暗がりから、じっとこちらを見ている' },
    close: 'しっぽを、ゆっくりとふる',
    fond: { part: 'lantern-1', text: '提灯の灯りを、狐火と見くらべる' }
  },
  'guest-redstart': {
    usual: '鳥居のてっぺんから、あたりを見わたす',
    when: { hours: ['dawn'], text: '寒い朝に、ひ、ひ、と鳴く' },
    close: 'あなたを見て、ていねいにおじぎをする',
    fond: { part: 'kagami-1', text: '御神鏡に映った自分と、にらめっこ' }
  },
  'guest-musasabi': {
    usual: '幹にはりついて、すきを見て飛ぶ',
    when: { seasons: ['winter'], text: '冬も眠らず、枝をわたっている' },
    close: '飛び立つ前に、あなたを見おろす',
    fond: { part: 'fuji-1', text: '藤棚を見おろして、行ったり来たり' }
  },
  'guest-deer': {
    usual: '頭を下げて、草をはむ',
    when: { seasons: ['autumn'], text: '秋の深まりに、声が遠くまで通る' },
    close: 'おじぎをすると、おじぎを返す',
    fond: { part: 'lantern-stone', text: '石灯籠に向かって、頭を下げている' }
  },
  'guest-crow': {
    usual: '首をかしげて、道をたしかめる',
    when: { hours: ['dawn'], text: '朝日を背に、翼をひろげる' },
    close: '先に立って、ふり返る',
    fond: { part: 'pillar-1', text: '社号標の前で、ここだと鳴いて知らせる' }
  },
  'guest-rabbit': {
    usual: '立ちあがって、耳をすます',
    when: { hours: ['night'], text: '月を見あげて、耳を立てている' },
    close: '鼻先を、そっと近づける',
    fond: { part: 'water-1', text: '波に兎の文様のように、水辺で跳ねる' }
  },
  'guest-monkey': {
    usual: '頭をかいて、しばらく考える',
    when: { seasons: ['winter'], text: '背を丸めて、日なたをえらぶ' },
    close: 'あなたのしぐさを、まねしている',
    fond: { part: 'komainu-1', text: '狛犬の「あ」の口を、まねている' }
  },
  'guest-cock': {
    usual: '胸をはって、長く鳴く',
    when: { hours: ['dawn'], text: '天岩戸の前でも鳴いた、と伝わる声' },
    close: 'あなたの前を、得意げに歩く',
    fond: { part: 'torii-1', text: '鳥居を見あげて、ひときわ高く鳴く' }
  },
  'guest-dove': {
    usual: '二羽でかわるがわる、首をふる',
    when: { hours: ['day'], text: '日ざしの中で、羽をふくらませる' },
    close: '道案内をするように、先を歩く',
    fond: { part: 'gate-1', text: '楼門の額の「八」の字を、二羽でまねる' }
  },
  'guest-boar': {
    usual: '鼻先で、土をほりかえす',
    when: { hours: ['night'], text: '鼻を鳴らす音が、暗がりから聞こえる' },
    close: '和気清麻呂を守った話のように、そばに立つ',
    fond: { part: 'steps-1', text: '石段を見あげて、足をふみならす' }
  },
  'guest-snake': {
    usual: 'かま首を、ゆっくりともちあげる',
    when: { hours: ['night'], text: '暗がりに、白い体が浮かんで見える' },
    close: '目が合うと、静かにうなずく',
    fond: { part: 'barrels-1', text: '酒樽のかおりに、首をのばしている' }
  },
  'guest-horse': {
    usual: '首をふって、たてがみをゆらす',
    when: { seasons: ['winter'], text: '白い息を、ふうと吐く' },
    close: 'あなたのほうへ、鼻先をよせる',
    fond: { part: 'ema-1', text: '絵馬を1枚ずつ、のぞきこんでいる' }
  }
};

/** 一緒に来た日に、向き合う組 */
export const GUEST_PAIRS: Array<{ ids: [GuestId, GuestId]; text: string }> = [
  { ids: ['guest-tanuki', 'guest-fox'], text: '化けくらべの、にらみあい' },
  { ids: ['guest-cat', 'guest-sparrow'], text: '目が合って、どちらも動かない' },
  { ids: ['guest-rabbit', 'guest-frog'], text: '絵巻物の兎と蛙のように、向き合っている' },
  { ids: ['guest-monkey', 'guest-horse'], text: '猿は馬の守り、という言い伝えのとおり' },
  { ids: ['guest-owl', 'guest-musasabi'], text: '夜ふかしどうし、互いをうかがっている' }
];

export const isGuestPair = (a: GuestId, b: GuestId): boolean => GUEST_PAIRS.some(({ ids }) => ids.includes(a) && ids.includes(b) && a !== b);
