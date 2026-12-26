// 境内にお迎えする神さま。氏神さまに決めた社の祭神が、祈りの場に現れる。
// 話は『古事記』『日本書紀』と各社の由緒に伝わるもの。異なる伝えのあるものは「と伝わる」と書く

import { GoenId, KamiId } from '../types';
import { findGoen } from './goen';
import { findGreatShrine } from './greatShrines';

export type KamiHold =
  | 'mirror' | 'rice' | 'sword' | 'staff' | 'rod' | 'biwa' | 'mallet' | 'bow' | 'shaku' | 'fan' | 'spear' | 'branch'
  | 'jewel' | 'comb' | 'bells' | 'bowl' | 'torch' | 'rock' | 'sapling' | 'scroll' | 'thread' | 'gourd' | 'hammer';
export type KamiHair = 'mizura' | 'long' | 'court' | 'eboshi' | 'elder' | 'wild';
export type KamiCrown = 'sun' | 'moon' | 'flower' | 'gold' | 'shell' | 'leaf';

/** 姿の手がかり。装束の色、髪、持ち物、そばにいる使い */
export interface KamiLook {
  /** light は、人の姿をとらず、光だけで現れる */
  figure: 'goddess' | 'god' | 'light';
  robe: string;
  under: string;
  accent: string;
  hair?: KamiHair;
  crown?: KamiCrown;
  hold?: KamiHold;
  /** scene/shrineFeatures.ts の動物 */
  mate?: string;
  /** 足もと */
  base?: 'cloud' | 'wave' | 'flame' | 'blossom' | 'leaf' | 'rock';
  /** 三柱で一組の神さま。左右に小さな光を添える */
  isTrio?: boolean;
  /** 高い鼻 */
  hasNose?: boolean;
}

export interface Kami {
  id: KamiId;
  name: string;
  reading: string;
  /** どんな神さまか、ひとことで */
  title: string;
  /** 祈るたびに、1つずつ伝える話 */
  tales: [string, string, string];
  /** 祭神の名の、さまざまな書き方 */
  match: RegExp;
  look: KamiLook;
}

const RED = '#d8432f';
const WHITE = '#fdf9f0';
const GOLD = '#efc14e';

export const KAMI: Kami[] = [
  {
    id: 'amaterasu', name: '天照大御神', reading: 'あまてらすおおみかみ', title: '世を照らす、太陽の女神', match: /天照|大日孁/,
    tales: ['岩屋に隠れると、世界は闇に包まれた。神々は祭りをひらき、外へ誘い出した', '孫の邇邇芸命に、鏡と玉と剣を授けて、地上へ送り出した', '伊勢の内宮に祀られ、「お伊勢さん」と親しまれてきた'],
    look: { figure: 'goddess', robe: WHITE, under: RED, accent: GOLD, hair: 'long', crown: 'sun', hold: 'mirror', mate: 'cock' }
  },
  {
    id: 'tsukuyomi', name: '月読命', reading: 'つくよみのみこと', title: '夜をつかさどる、月の神', match: /月読|月夜見/,
    tales: ['伊邪那岐命が右の目を洗ったときに生まれた', '夜の世界を治めるよう、父の神から任された', '名は、月を読むこと。月の満ち欠けで日を数えた、暦と結びつけられる'],
    look: { figure: 'god', robe: '#4a5a9a', under: '#e6e9f6', accent: '#f4e7a4', hair: 'mizura', crown: 'moon', hold: 'scroll', mate: 'rabbit' }
  },
  {
    id: 'susanoo', name: '須佐之男命', reading: 'すさのおのみこと', title: '大蛇を退治した、荒ぶる神', match: /素[盞戔]|須佐之男|櫛御気野/,
    tales: ['八つの頭をもつ八岐大蛇を退治し、その尾から一振りの剣を見つけた', '天照大御神の弟。乱暴がすぎて、高天原を追われた', '妻を迎えて宮を建てたとき、「八雲立つ」と歌を詠んだ。最初の和歌といわれる'],
    look: { figure: 'god', robe: '#35508c', under: '#f3ead6', accent: RED, hair: 'wild', hold: 'sword', base: 'wave' }
  },
  {
    id: 'kushinada', name: '櫛名田比売', reading: 'くしなだひめ', title: '大蛇から救われた、稲田の女神', match: /稲田姫|櫛名田/,
    tales: ['八岐大蛇に差し出されるところを、須佐之男命に救われた', '櫛に姿を変え、須佐之男命の髪に挿されて、大蛇との戦いに寄り添った', '名は、霊妙な稲田の姫を表すとされる'],
    look: { figure: 'goddess', robe: '#f3c65a', under: '#fff4d8', accent: '#6a9a4a', hair: 'long', crown: 'leaf', hold: 'comb', base: 'leaf' }
  },
  {
    id: 'izanagi', name: '伊邪那岐命', reading: 'いざなぎのみこと', title: '国と神々を生んだ、父の神', match: /伊弉諾|伊[邪耶]那岐/,
    tales: ['天の浮橋から矛をおろして海をかきまわし、最初の島をつくった', '黄泉の国から戻ってみそぎをすると、天照大御神、月読命、須佐之男命が生まれた', '亡くなった妻を追い、黄泉の国まで会いに行った'],
    look: { figure: 'god', robe: WHITE, under: '#dfe6ef', accent: '#4c7fb0', hair: 'mizura', hold: 'spear' }
  },
  {
    id: 'izanami', name: '伊邪那美命', reading: 'いざなみのみこと', title: '国と神々を生んだ、母の神', match: /伊弉[冉冊册]|伊邪那美/,
    tales: ['伊邪那岐命とともに、日本の島々を生んだ', '海、山、風、木と、多くの神々を生んだ', '火の神を生んだときのやけどで亡くなり、黄泉の国へ去った'],
    look: { figure: 'goddess', robe: '#b9a3cf', under: WHITE, accent: '#7a4a9a', hair: 'long', crown: 'gold', hold: 'jewel' }
  },
  {
    id: 'kagutsuchi', name: '火之迦具土神', reading: 'ひのかぐつちのかみ', title: '暮らしの火を守る、火の神', match: /迦具土|火産霊|火牟須比/,
    tales: ['秋葉神社や、各地の愛宕神社に祀られ、火の用心を願われてきた', '生まれるとき、母の伊邪那美命にやけどを負わせてしまった', '火産霊（ほむすび）ともいう。火のもつ、生み出す力を表す名とされる'],
    look: { figure: 'god', robe: '#e2602c', under: '#7a2620', accent: '#ffd45e', hair: 'wild', hold: 'torch', base: 'flame' }
  },
  {
    id: 'sumiyoshi', name: '住吉三神', reading: 'すみよしさんじん', title: '船の旅を守る、三柱の神', match: /筒男|住吉三神/,
    tales: ['伊邪那岐命のみそぎのとき、海の底と、中ほどと、水面で生まれた', '底筒男命、中筒男命、表筒男命の三柱で一組', '遣唐使も、船出の前に、住吉の神に無事を祈った'],
    look: { figure: 'god', robe: '#3f8fa8', under: WHITE, accent: GOLD, hair: 'elder', hold: 'staff', mate: 'rabbit', base: 'wave', isTrio: true }
  },
  {
    id: 'watatsumi', name: '綿津見神', reading: 'わたつみのかみ', title: '海をつかさどる神', match: /綿津見|少童命/,
    tales: ['「わた」は海を表す、古い言葉', '海の底にある宮に住み、訪ねてきた山幸彦をもてなした', '潮を満たす玉と、潮を引かせる玉を持つ'],
    look: { figure: 'god', robe: '#2f6f8f', under: '#c8edf0', accent: '#f0a48a', hair: 'elder', crown: 'shell', hold: 'jewel', mate: 'turtle', base: 'wave' }
  },
  {
    id: 'munakata', name: '宗像三女神', reading: 'むなかたさんじょしん', title: '海の道を守る、三柱の女神', match: /[市巿](杵|寸)島|田心姫|湍津姫|多紀理|中津島姫|宗像大神/,
    tales: ['天照大御神と須佐之男命の誓約で、剣から生まれた姉妹', '厳島神社と宗像大社に祀られ、海を渡る人々を守ってきた', '市杵島姫命は、水辺の弁天さまと重ねられ、芸ごとの神としても親しまれる'],
    look: { figure: 'goddess', robe: '#58b0b8', under: '#fbe9e4', accent: '#f08a7a', hair: 'long', crown: 'gold', hold: 'biwa', mate: 'snake', base: 'wave', isTrio: true }
  },
  {
    id: 'ukanomitama', name: '宇迦之御魂神', reading: 'うかのみたまのかみ', title: 'お稲荷さんと呼ばれる、実りの神', match: /宇迦|倉稲|稲倉|稲荷/,
    tales: ['「うか」は、穀物や食べもののこと。稲のたましいを表す名', '狐は神さまではなく、そのお使い', '田の実りの神から、商いの神へ。願いの広がりとともに、全国に祀られた'],
    look: { figure: 'goddess', robe: RED, under: WHITE, accent: GOLD, hair: 'long', crown: 'leaf', hold: 'rice', mate: 'fox' }
  },
  {
    id: 'toyouke', name: '豊受大御神', reading: 'とようけのおおみかみ', title: '食べものをつかさどる女神', match: /豊受/,
    tales: ['天照大御神の食事をつかさどる神として、伊勢の外宮に祀られる', '「うけ」は、食べものを表す古い言葉', '丹波の国から、伊勢へ迎えられたと伝わる'],
    look: { figure: 'goddess', robe: '#f0d9a0', under: '#c8743c', accent: '#8aa64c', hair: 'long', crown: 'gold', hold: 'bowl' }
  },
  {
    id: 'okuninushi', name: '大国主神', reading: 'おおくにぬしのかみ', title: '国をつくり、縁を結ぶ神', match: /大国主|大己貴|大那牟遅|八千戈|顕国魂/,
    tales: ['皮をはがれて泣く白兎に、傷の治し方を教えた', '少名毘古那神と力を合わせ、国をつくった', '国を天の神々にゆずり、出雲の大きな宮に鎮まった'],
    look: { figure: 'god', robe: '#6a7f3c', under: '#f3ead6', accent: '#b5563a', hair: 'mizura', hold: 'mallet', mate: 'rabbit' }
  },
  {
    id: 'sukunabikona', name: '少名毘古那神', reading: 'すくなびこなのかみ', title: '小さな体の、薬と知恵の神', match: /少彦名|少名毘古/,
    tales: ['ガガイモの実を舟にして、海の向こうからやって来た', '大国主神とともに国をつくり、やがて常世の国へ渡っていった', '薬や、酒、温泉の神としても親しまれてきた'],
    look: { figure: 'god', robe: '#8fb35a', under: '#f6f0dc', accent: '#d98a3a', hair: 'mizura', crown: 'leaf', hold: 'gourd', base: 'leaf' }
  },
  {
    id: 'kotoshironushi', name: '事代主神', reading: 'ことしろぬしのかみ', title: '神の言葉を告げる神', match: /事代主/,
    tales: ['大国主神の子。国をゆずるかどうか、父の神から答えを任された', '国ゆずりを知らされたとき、美保の岬で漁をしていた', '釣りをする姿から、えびすさまと重ねられた'],
    look: { figure: 'god', robe: '#4f86b8', under: WHITE, accent: GOLD, hair: 'eboshi', hold: 'rod', base: 'wave' }
  },
  {
    id: 'ebisu', name: 'えびす大神', reading: 'えびすおおかみ', title: '漁と商いの、福の神', match: /西宮大神|蛭子|えびす/,
    tales: ['釣り竿と鯛を持つ姿で、七福神のひとりに数えられる', '西宮では、海から現れた神像を祀ったのが始まりと伝わる', '海の幸をもたらす神から、商いの神へと広がった'],
    look: { figure: 'god', robe: '#d9773a', under: '#3f6a8c', accent: GOLD, hair: 'eboshi', hold: 'rod', mate: 'bream', base: 'wave' }
  },
  {
    id: 'takeminakata', name: '建御名方神', reading: 'たけみなかたのかみ', title: '諏訪に鎮まる、力の神', match: /建御名方/,
    tales: ['大きな岩を指先で持ち上げて現れ、建御雷神に力くらべを挑んだ', '敗れて諏訪の湖まで来て、この地を離れないと誓った', '風と水、狩りの神。のちに武の神としても敬われた'],
    look: { figure: 'god', robe: '#4c7a52', under: '#e9dfc4', accent: '#8b5a34', hair: 'wild', hold: 'rock', mate: 'snake' }
  },
  {
    id: 'omononushi', name: '大物主神', reading: 'おおものぬしのかみ', title: '三輪山に鎮まる神', match: /大物主/,
    tales: ['三輪山そのものが、この神さまの鎮まる所。大神神社には本殿がない', '国づくりに悩む大国主神のもとへ、海を照らして現れた', '蛇の姿で現れた話が伝わり、酒づくりの神としても敬われる'],
    look: { figure: 'god', robe: '#5a4a7c', under: '#efe6d2', accent: '#c9b24a', hair: 'court', hold: 'gourd', mate: 'snake' }
  },
  {
    id: 'takemikazuchi', name: '建御雷神', reading: 'たけみかづちのかみ', title: '雷と剣の、武の神', match: /武甕槌|[建武]御賀豆智|武雷/,
    tales: ['出雲の浜に剣を逆さに立て、その切っ先にあぐらをかいて座った', '白い鹿に乗って、鹿島から奈良の春日へ移ったと伝わる', '地震を起こす大鯰を、要石で押さえているといわれる'],
    look: { figure: 'god', robe: '#3c4470', under: '#f0d58a', accent: '#ffe066', hair: 'mizura', hold: 'sword', mate: 'deer' }
  },
  {
    id: 'futsunushi', name: '経津主神', reading: 'ふつぬしのかみ', title: '香取に鎮まる、剣の神', match: /経津主|伊波比主/,
    tales: ['日本書紀では、武甕槌神とともに、国ゆずりの使いに立った', '「ふつ」は、剣が物を断ち切る音ともいわれる', '鹿島と香取は、利根川の下流をはさんで、対になる武の神として敬われた'],
    look: { figure: 'god', robe: '#8c3a3a', under: '#e8e4da', accent: '#c9cdd6', hair: 'mizura', hold: 'sword' }
  },
  {
    id: 'kasuga', name: '春日神', reading: 'かすがのかみ', title: '御蓋山のふもとに並ぶ、四柱の神', match: /春日神|天児屋/,
    tales: ['武甕槌命、経津主命、天児屋根命、比売神の四柱をまとめた呼び名', '武甕槌命が白い鹿に乗って来たと伝わり、奈良の鹿は神さまの使いとされる', '天児屋根命は、天の岩屋の前で祝詞をあげた神。藤原氏の祖とされる'],
    look: { figure: 'god', robe: '#7a5aa8', under: WHITE, accent: '#c8a6e6', hair: 'court', hold: 'shaku', mate: 'deer' }
  },
  {
    id: 'ninigi', name: '邇邇芸命', reading: 'ににぎのみこと', title: '天から降りた、太陽の女神の孫', match: /瓊瓊杵|邇邇[杵芸藝]/,
    tales: ['天照大御神の孫。雲をかきわけ、高千穂の峰に降り立った', '地上に稲をもたらした神と伝わる', '木花之佐久夜毘売と出会い、妻に迎えた'],
    look: { figure: 'god', robe: '#f4ead0', under: '#c23a2e', accent: GOLD, hair: 'mizura', crown: 'gold', hold: 'rice' }
  },
  {
    id: 'sakuya', name: '木花之佐久夜毘売', reading: 'このはなのさくやびめ', title: '花のように咲く、富士山の女神', match: /木花|木之花/,
    tales: ['火をつけた産屋の中で、三柱の子を無事に産んだ', '山の神、大山津見神の娘。名は、花の咲くさまにたとえられる', '富士山の神として、各地の浅間神社に祀られる'],
    look: { figure: 'goddess', robe: '#f7b6c8', under: '#fff3f5', accent: '#e2708f', hair: 'long', crown: 'flower', hold: 'branch', base: 'blossom' }
  },
  {
    id: 'oyamatsumi', name: '大山津見神', reading: 'おおやまつみのかみ', title: '山をつかさどる神', match: /大山[祇積祗]|大山津見/,
    tales: ['伊邪那岐命と伊邪那美命から生まれた、山の神', '木花之佐久夜毘売の父', '瀬戸内の大三島に祀られ、海の武士たちも鎧や刀を納めた'],
    look: { figure: 'god', robe: '#3f6a4a', under: '#d9c9a0', accent: '#a3743c', hair: 'elder', crown: 'leaf', hold: 'staff', base: 'rock' }
  },
  {
    id: 'yamasachi', name: '彦火火出見尊', reading: 'ひこほほでみのみこと', title: '海の宮を訪ねた、山幸彦', match: /火火出見|穂々出見/,
    tales: ['兄に借りた釣り針をなくし、海の神の宮まで探しに行った', '海の宮で、豊玉毘売と結ばれた', '潮の満ち引きを操る、二つの玉を授かって帰った'],
    look: { figure: 'god', robe: '#5fa38a', under: WHITE, accent: '#e8b04a', hair: 'mizura', hold: 'bow', base: 'wave' }
  },
  {
    id: 'toyotama', name: '豊玉毘売', reading: 'とよたまびめ', title: '海の宮の姫', match: /豊玉/,
    tales: ['海の神の娘。釣り針を探しに来た山幸彦と結ばれた', '子を産む姿を見られたことを恥じ、海へ帰っていった', '海に帰ったあとも、夫と歌を贈りあった'],
    look: { figure: 'goddess', robe: '#4f8fc0', under: '#e6f5f2', accent: '#f5c6cf', hair: 'long', crown: 'shell', hold: 'jewel', base: 'wave' }
  },
  {
    id: 'tamayori', name: '玉依姫命', reading: 'たまよりひめのみこと', title: '神霊のよりつく女神', match: /玉依姫/,
    tales: ['名は、神霊のよりつく姫を表すとされる', '豊玉毘売の妹。海へ帰った姉に代わり、その子を育てた', '同じ名の姫が、下鴨神社では、上賀茂の神の母として祀られる'],
    look: { figure: 'goddess', robe: '#cfe0c2', under: '#fdf4ee', accent: '#c95a4a', hair: 'long', crown: 'gold', hold: 'jewel' }
  },
  {
    id: 'sarutahiko', name: '猿田彦大神', reading: 'さるたひこのおおかみ', title: '道をひらき、導く神', match: /猿田彦|興玉神/,
    tales: ['天から降りる邇邇芸命を、道の分かれ目で迎えて案内した', '長い鼻と、鏡のように輝く目をもつと伝わる', '祭りの行列で、天狗の面をつけて先頭を歩くのは、この神さまの役'],
    look: { figure: 'god', robe: '#b5482e', under: '#e6d7a8', accent: '#3f6a4a', hair: 'elder', hold: 'spear', hasNose: true }
  },
  {
    id: 'uzume', name: '天宇受売命', reading: 'あめのうずめのみこと', title: '踊りで光を呼び戻した女神', match: /宇受売|鈿女/,
    tales: ['岩屋の前で踊って神々を笑わせ、天照大御神が顔を出すきっかけをつくった', '道に立つ猿田彦大神に、ひるまず名をたずねた', '芸能の神として、舞や歌に関わる人に敬われる'],
    look: { figure: 'goddess', robe: '#f29a5a', under: RED, accent: '#7fae4a', hair: 'long', crown: 'leaf', hold: 'bells' }
  },
  {
    id: 'tajikarao', name: '天手力男命', reading: 'あめのたぢからおのみこと', title: '岩戸をひらいた、力の神', match: /手力/,
    tales: ['岩屋のわきに隠れて待ち、天照大御神の手をとって外へ導いた', '投げた岩戸が落ちて、信濃の戸隠山になったと伝わる', '腕の力にちなみ、力のいる仕事や競技に向かう人に敬われる'],
    look: { figure: 'god', robe: '#a8542e', under: '#efe2c6', accent: '#4a3a30', hair: 'wild', hold: 'rock', base: 'rock' }
  },
  {
    id: 'omoikane', name: '思金神', reading: 'おもいかねのかみ', title: '深く考える、知恵の神', match: /思兼|思金/,
    tales: ['岩屋に隠れた天照大御神に出てもらう方法を、考え出した', '名は、多くの考えを兼ねそなえることを表すとされる', '秩父神社では、八意思兼命の名で祀られる'],
    look: { figure: 'god', robe: '#5a6f8c', under: '#f3eedd', accent: '#d9b45a', hair: 'elder', hold: 'scroll' }
  },
  {
    id: 'kukurihime', name: '菊理媛神', reading: 'くくりひめのかみ', title: '白山に鎮まる、結ぶ女神', match: /菊理|白山比咩/,
    tales: ['黄泉の境で伊邪那岐命に何かを申し上げ、ほめられた、と日本書紀にある', '「くくり」を「括り」とみて、縁を結ぶ神とされる', '雪をいただく白山の神、白山比咩大神と同じ神とされる'],
    look: { figure: 'goddess', robe: '#eef3fa', under: '#b9cbe6', accent: '#d8566a', hair: 'long', crown: 'flower', hold: 'thread' }
  },
  {
    id: 'oyamakui', name: '大山咋神', reading: 'おおやまくいのかみ', title: '比叡山と松尾に鎮まる、山の神', match: /大山咋/,
    tales: ['比叡の山と、京都の松尾に鎮まると、古事記に記される', '日吉の猿は「まさる」と呼ばれ、魔が去ることにかけて親しまれる', '松尾大社では、酒づくりの神として敬われる'],
    look: { figure: 'god', robe: '#7f8f3a', under: '#f6eeda', accent: '#c94f36', hair: 'court', hold: 'staff', mate: 'monkey' }
  },
  {
    id: 'takaokami', name: '高龗神', reading: 'たかおかみのかみ', title: '雨と水をつかさどる神', match: /龗/,
    tales: ['京都の貴船神社などに祀られる水の神。闇龗神と同じ神ともいう', '雨を願うときは黒い馬、晴れを願うときは白い馬が捧げられた', '「おかみ」は、水をつかさどる龍の神を表すとされる'],
    look: { figure: 'god', robe: '#3a6f9c', under: '#dff0f4', accent: '#9fd8de', hair: 'long', hold: 'jewel', mate: 'horse', base: 'wave' }
  },
  {
    id: 'mizuhanome', name: '罔象女神', reading: 'みづはのめのかみ', title: '清らかな水の女神', match: /罔象|弥都波/,
    tales: ['伊邪那美命が、火の神を生んで伏したときに生まれた', '奈良の東吉野村、丹生川上神社の中社に祀られる', '井戸や、田へ引く水の神として敬われてきた'],
    look: { figure: 'goddess', robe: '#8fd0d8', under: '#f2fbfb', accent: '#4c9fb0', hair: 'long', hold: 'bowl', base: 'wave' }
  },
  {
    id: 'wakeikazuchi', name: '賀茂別雷大神', reading: 'かもわけいかづちのおおかみ', title: '雷の力をもつ、上賀茂の神', match: /別雷/,
    tales: ['川を流れてきた赤い矢を、玉依媛命が持ち帰り、授かった子と伝わる', '祝いの席で、父に盃をと促されると、天に向かって杯を捧げ、昇っていった', '五月の葵祭は、上賀茂と下鴨、二つの社の祭り'],
    look: { figure: 'god', robe: '#2f7a5a', under: '#f4eeda', accent: '#ffe066', hair: 'mizura', crown: 'leaf', hold: 'bow' }
  },
  {
    id: 'itakeru', name: '五十猛命', reading: 'いたけるのみこと', title: '国じゅうに木を植えた神', match: /五十猛|射楯/,
    tales: ['須佐之男命の子。たくさんの木の種を持って、天から降りてきた', '九州から始めて国じゅうに種をまき、青々とした山にした', '木の国、紀伊の伊太祁曽神社に祀られる'],
    look: { figure: 'god', robe: '#5f9a4a', under: '#efe4c2', accent: '#8b5a34', hair: 'mizura', crown: 'leaf', hold: 'sapling', base: 'leaf' }
  },
  {
    id: 'yamatotakeru', name: '日本武尊', reading: 'やまとたけるのみこと', title: '西へ東へ旅した、英雄の神', match: /日本武/,
    tales: ['草原で火に囲まれたとき、剣で草をなぎ払って難を逃れた', '亡くなったあと、白い鳥になって飛んでいったと伝わる', '荒れる海を鎮めるため、妻の弟橘媛が身を投じた'],
    look: { figure: 'god', robe: '#f3f1ea', under: '#b03a34', accent: '#5a86b0', hair: 'mizura', hold: 'sword', base: 'leaf' }
  },
  {
    id: 'hachiman', name: '八幡大神', reading: 'はちまんおおかみ', title: '人々と国を守る、弓矢の神', match: /応神|誉田別|品陀和気|八幡大神/,
    tales: ['応神天皇の神霊とされ、九州の宇佐から全国へ広がった', '源氏が氏神として敬い、武士の守り神になった', '鳩が、神さまの使いとされる'],
    look: { figure: 'god', robe: '#a83a32', under: '#f3ead6', accent: GOLD, hair: 'court', hold: 'bow', mate: 'dove' }
  },
  {
    id: 'jingu', name: '神功皇后', reading: 'じんぐうこうごう', title: '安産と子育ての神', match: /神功|[息気]長[足帯]/,
    tales: ['応神天皇の母。八幡さまの社に、親子で祀られることが多い', '身ごもったまま海を渡り、帰ってから子を産んだと伝わる', '住吉の神の言葉を受けたと、日本書紀に記される'],
    look: { figure: 'goddess', robe: '#d9574a', under: '#fbeee0', accent: '#e8b84a', hair: 'long', crown: 'gold', hold: 'fan' }
  },
  {
    id: 'kumano', name: '熊野大神', reading: 'くまののおおかみ', title: 'よみがえりの地、熊野の神', match: /熊野|家都美御子|夫須美|^速玉/,
    tales: ['本宮、速玉、那智の三つの社に祀られる神々をまとめた呼び名', '三本足の八咫烏が、神さまの使い', '「蟻の熊野詣」といわれるほど、多くの人が山道を歩いてお参りした'],
    look: { figure: 'god', robe: '#4a4458', under: '#e9dcc0', accent: '#d8662f', hair: 'elder', hold: 'staff', mate: 'crow' }
  },
  {
    id: 'michizane', name: '菅原道真公', reading: 'すがわらのみちざねこう', title: '学問の神さま、天神さま', match: /道真|天満大神/,
    tales: ['平安時代の学者で、右大臣にまで昇った', '都を去る日に別れの歌を詠んだ庭の梅が、太宰府まで飛んできたと伝わる', '牛とのゆかりが深く、伏せた牛の像が多くの天満宮にある'],
    look: { figure: 'god', robe: '#2f2f3c', under: '#f3efe6', accent: '#d8566a', hair: 'court', hold: 'shaku', mate: 'ox', base: 'blossom' }
  },
  {
    id: 'kibitsuhiko', name: '吉備津彦命', reading: 'きびつひこのみこと', title: '桃太郎のもとといわれる神', match: /吉備津彦/,
    tales: ['温羅という鬼を退治したと伝わり、桃太郎の話のもとといわれる', '吉備津神社では、釜の鳴る音で吉凶を占う神事が伝わる', '吉備の国、いまの岡山のあたりを治めたとされる'],
    look: { figure: 'god', robe: '#f2a7a0', under: '#fbf4e8', accent: '#7fa650', hair: 'mizura', hold: 'bow' }
  },
  {
    id: 'minakanushi', name: '天之御中主神', reading: 'あめのみなかぬしのかみ', title: '天地のはじめに現れた神', match: /御中主/,
    tales: ['天と地がひらけたとき、いちばんはじめに現れた', '現れるとすぐに姿を隠した、と古事記にある。そのためここでも、光で表す', '北極星の信仰とも重ねられ、水天宮などに祀られる'],
    look: { figure: 'light', robe: '#fff6d8', under: '#ffe9a8', accent: '#bcd4ff' }
  },
  {
    id: 'shiotsuchi', name: '塩土老翁神', reading: 'しおつちおじのかみ', title: '潮の道を知る、翁の神', match: /塩土/,
    tales: ['釣り針をなくして困る山幸彦に、海の宮への行き方を教えた', '人々に塩づくりを伝えたといわれる', '宮城の鹽竈神社に祀られる'],
    look: { figure: 'god', robe: '#8aa6b0', under: '#f1ede0', accent: '#4c7f98', hair: 'elder', hold: 'staff', base: 'wave' }
  },
  {
    id: 'kanayamahiko', name: '金山毘古神', reading: 'かなやまびこのかみ', title: '鉱山と金物の神', match: /金山[毘彦]/,
    tales: ['伊邪那美命が、火の神を生んで苦しむ中で生まれた', '美濃の南宮大社に祀られ、金物づくりの人々が集う', '鍛冶や鋳物に関わる人に敬われてきた'],
    look: { figure: 'god', robe: '#6f665c', under: '#d9b45a', accent: '#e08a3a', hair: 'eboshi', hold: 'hammer', base: 'rock' }
  },
  {
    id: 'takeiwatatsu', name: '健磐龍命', reading: 'たけいわたつのみこと', title: '阿蘇をひらいた神', match: /磐龍/,
    tales: ['湖だった阿蘇の、外輪山を蹴破って水を流し、田をひらいたと伝わる', '蹴破ったとき尻もちをつき、立てぬと言ったのが「立野」の名の由来という', '熊本の阿蘇神社に、家族の神々とともに祀られる'],
    look: { figure: 'god', robe: '#7a4a34', under: '#cfe0a8', accent: '#e2602c', hair: 'wild', hold: 'rice', base: 'rock' }
  },
  {
    id: 'ubusuna', name: '土地の神さま', reading: 'うぶすながみ', title: 'その土地に暮らす人を見守る神', match: /産土/,
    tales: ['生まれた土地、暮らす土地の神さまを、産土神という', '名が伝わらない神さまも、その土地では大切に祀られてきた', '社の由緒書きで名が分かったら、氏神さまの画面で選び直せます'],
    look: { figure: 'light', robe: '#f3ffd9', under: '#b9dc8a', accent: '#ffe08a' }
  },
  {
    id: 'hikari', name: 'この社の神さま', reading: '', title: 'この社に祀られている神さま', match: /(?!)/,
    tales: ['どんな方かは、社の由緒書きが、いちばんよく知っています', '同じ名の社でも、祀る神さまが違うことがあります', '社には、いくつもの神さまを一緒に祀ることが多くあります'],
    look: { figure: 'light', robe: '#fff3cf', under: '#ffd987', accent: '#ffc6b0' }
  }
];

const byId = new Map(KAMI.map(kami => [kami.id, kami]));
export const getKami = (id: KamiId): Kami => byId.get(id) as Kami;
export const isKamiId = (id: unknown): id is KamiId => byId.has(id as KamiId);
/** 自分で選べる神さま。社ごとの名で現れる「光」は選べない */
export const KAMI_CHOICES = KAMI.filter(({ id }) => id !== 'hikari');

/** 社の祭神が分からないとき、ご縁から見当をつける */
const BY_GOEN: Record<GoenId, KamiId> = {
  local: 'ubusuna', hachiman: 'hachiman', inari: 'ukanomitama', itsukushima: 'munakata', tenjin: 'michizane', shinmei: 'amaterasu',
  hakusan: 'kukurihime', kumano: 'kumano', suwa: 'takeminakata', hikawa: 'susanoo', kasuga: 'kasuga', kashima: 'takemikazuchi',
  gion: 'susanoo', hie: 'oyamakui', sengen: 'sakuya', sumiyoshi: 'sumiyoshi', konpira: 'omononushi', ebisu: 'ebisu',
  izumo: 'okuninushi', hibuse: 'kagutsuchi', mishima: 'oyamatsumi'
};

export interface Enshrined {
  id: KamiId;
  /** その社での呼び名 */
  name: string;
  /** 祭神を資料で確かめたか。名前からの見当なら false */
  isKnown: boolean;
}

/** その社に祀られる神さま。はじめのものが、おもな祭神。慰霊の神社では空 */
export const findEnshrined = (shrineId: string, shrineName: string): Enshrined[] => {
  const goen = findGoen(shrineName);
  if (!goen) return [];
  const names = findGreatShrine(shrineId)?.deity.split('、').filter(Boolean) ?? [];
  if (names.length) {
    const found = names.map((name): Enshrined => ({ id: KAMI.find(({ match }) => match.test(name))?.id ?? 'hikari', name, isKnown: true }));
    return found.filter(({ id }, i) => id === 'hikari' || found.findIndex(item => item.id === id) === i);
  }
  const id = goen.id === 'kashima' && /香取/.test(shrineName) ? 'futsunushi' : BY_GOEN[goen.id];
  return [{ id, name: getKami(id).name, isKnown: false }];
};
