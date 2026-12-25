// 同じ神さまを祀る社どうしの縁。神社の名前から見分けるので、分からない社は「土地の神さま」にまとめる。
// 使いの動物と、もとになった社は、ウィキペディア日本語版の「神使」と各信仰の記事で確かめた

import { GoenId, GoenLevel, GoenPartId, PartId } from '../types';
import { isMemorialShrine } from './memorialShrines';

export interface Goen {
  id: GoenId;
  /** 呼び名 */
  name: string;
  /** 記録や一覧で使う短い名 */
  short: string;
  /** 神社の名前にこれがあれば、この縁とみなす */
  match: RegExp;
  /** match に当たっても、別の神さまを祀るもの */
  except?: RegExp;
  /** 何の神さまとして親しまれてきたか */
  note: string;
  /** もとになった社、または中心とされる社。社の形もこれにならう */
  origin?: { id: string; name: string };
  /** 社に添えるもの。scene/shrineFeatures.ts の名前 */
  features: string[];
}

/** 上から順に見て、はじめに当たったものにする */
const NAMED: Goen[] = [
  { id: 'hachiman', name: '八幡さま', short: '八幡', match: /八幡/, note: '武家が守り神として敬い、広まった', origin: { id: 'Q715632', name: '宇佐神宮' }, features: ['dove'] },
  { id: 'inari', name: 'お稲荷さん', short: '稲荷', match: /稲荷|稻荷|伊奈利/, note: '五穀豊穣の神さま。のちに商売繁盛も', origin: { id: 'Q714828', name: '伏見稲荷大社' }, features: ['fox'] },
  { id: 'itsukushima', name: '弁天さま', short: '厳島・弁天', match: /厳島|嚴島|市杵島|弁財天|弁才天|弁天/, note: '海の女神。水辺の弁天さまと重ねられた', origin: { id: 'Q191763', name: '厳島神社' }, features: ['lake', 'snake'] },
  { id: 'tenjin', name: '天神さま', short: '天神', match: /天満|天神社|天神宮|菅原神社|北野神社|北野天神/, except: /[乃主水]天神社|舎人天神社/, note: '学問の神さま、菅原道真公', origin: { id: 'Q662176', name: '北野天満宮' }, features: ['ox', 'plum'] },
  { id: 'shinmei', name: '神明さま', short: '神明', match: /神明|皇大神|天照|伊勢神社|大神宮/, note: '伊勢の神宮と同じ、天照大御神', origin: { id: 'Q11581011', name: '皇大神宮' }, features: ['cock'] },
  { id: 'hakusan', name: '白山さま', short: '白山', match: /白山/, note: '雪をいただく霊峰、白山の神さま', origin: { id: 'Q704702', name: '白山比咩神社' }, features: ['snowmountain', 'snowtree'] },
  { id: 'kumano', name: '熊野さま', short: '熊野', match: /熊野/, note: '熊野三山から迎えた神さま', origin: { id: 'Q335618', name: '熊野速玉大社' }, features: ['crow'] },
  { id: 'suwa', name: 'お諏訪さま', short: '諏訪', match: /諏訪|諏方/, note: '狩りと漁を守る神さま', origin: { id: 'Q218813', name: '諏訪大社' }, features: ['onbashira', 'snake'] },
  { id: 'hikawa', name: '氷川さま', short: '氷川', match: /氷川/, note: '武蔵の国に広がる、須佐之男命の社', origin: { id: 'Q703633', name: '氷川神社' }, features: ['stage'] },
  { id: 'kasuga', name: '春日さま', short: '春日', match: /春日/, note: '奈良の春日大社から広まった', origin: { id: 'Q714559', name: '春日大社' }, features: ['deer', 'redlanterns'] },
  { id: 'kashima', name: '鹿島・香取さま', short: '鹿島・香取', match: /鹿島|鹿嶋|香取/, note: '東国にならび立つ、武の神さま', origin: { id: 'Q706499', name: '鹿島神宮' }, features: ['deer', 'cedar'] },
  { id: 'gion', name: '天王さま', short: '八坂・津島', match: /八坂|八阪|八雲|祇園|津島|素[盞戔]|須賀神社|須賀社|牛頭/, except: /玉津島|[大横]須賀/, note: '夏祭りで知られる、疫病よけの神さま', origin: { id: 'Q692714', name: '八坂神社' }, features: ['gate'] },
  { id: 'hie', name: '山王さま', short: '日枝・日吉', match: /日枝|日吉|山王/, note: '比叡山のふもと、日吉大社の神さま', origin: { id: 'Q656451', name: '日吉大社' }, features: ['monkey', 'maple'] },
  { id: 'sengen', name: '浅間さま', short: '浅間', match: /浅間|富士神社|富士嶽|冨士/, note: '富士山の神さま', origin: { id: 'Q653180', name: '富士山本宮浅間大社' }, features: ['fuji', 'monkey'] },
  { id: 'sumiyoshi', name: '住吉さま', short: '住吉', match: /住吉/, note: '海の道を守る三柱の神さま', origin: { id: 'Q705949', name: '住吉大社' }, features: ['rabbit'] },
  { id: 'konpira', name: 'こんぴらさん', short: '金刀比羅', match: /金刀比羅|琴平|金比羅|金毘羅|事比羅/, note: '船乗りに慕われた、海の守り神', origin: { id: 'Q94760', name: '金刀比羅宮' }, features: ['boat'] },
  { id: 'ebisu', name: 'えびすさま', short: 'えびす', match: /恵比[寿須]|恵美須|戎神社|戎社|蛭子|えびす|事代主|西宮神社/, note: '漁と商いの、福の神さま', origin: { id: 'Q705297', name: '西宮神社' }, features: ['ebisu'] },
  { id: 'izumo', name: '出雲さま', short: '出雲', match: /出雲|大国主|大黒/, except: /出雲[乃伊]/, note: '縁結びで知られる、大国主大神', origin: { id: 'Q696362', name: '出雲大社' }, features: ['bigrope', 'rabbit'] },
  { id: 'hibuse', name: '火伏せの神さま', short: '愛宕・秋葉', match: /秋葉|愛宕/, note: '火の用心の神さま', origin: { id: 'Q713021', name: '愛宕神社' }, features: ['mountain'] },
  { id: 'mishima', name: '三島さま', short: '三島・大山祇', match: /三島|三嶋|大山祇|大山積/, except: /三島鴨/, note: '山と海をつかさどる神さま', origin: { id: 'Q703904', name: '大山祇神社' }, features: ['camphor'] }
];

const LOCAL: Goen = {
  id: 'local',
  name: '土地の神さま',
  short: '土地',
  match: /^/,
  note: 'その土地を見守ってきた、八百万の神さま',
  features: ['forest']
};

/** 参拝帳に並べる順。社の多い、出会いやすい順にする */
const ORDER: GoenId[] = [
  'local', 'hachiman', 'inari', 'shinmei', 'tenjin', 'kashima', 'gion', 'suwa', 'kumano', 'hie', 'sengen', 'hibuse',
  'hikawa', 'hakusan', 'kasuga', 'mishima', 'itsukushima', 'sumiyoshi', 'konpira', 'ebisu', 'izumo'
];
const byId = new Map([LOCAL, ...NAMED].map(goen => [goen.id, goen]));
export const GOEN: Goen[] = ORDER.map(id => byId.get(id) as Goen);

export const getGoen = (id: GoenId): Goen => byId.get(id) as Goen;
export const isGoenId = (id: string): id is GoenId => byId.has(id as GoenId);

/** その神社の縁。慰霊の神社には無い */
export const findGoen = (shrineName: string): Goen | null => {
  if (isMemorialShrine(shrineName)) return null;
  return NAMED.find(({ match, except }) => match.test(shrineName) && !except?.test(shrineName)) ?? LOCAL;
};

/** 社の段階と、そこに届く神社の数 */
export const GOEN_LEVELS: Array<{ level: GoenLevel; shrines: number; suffix: string }> = [
  { level: 1, shrines: 1, suffix: '祠' },
  { level: 2, shrines: 3, suffix: '社' },
  { level: 3, shrines: 7, suffix: '宮' }
];

export const getGoenLevel = (shrines: number): GoenLevel | 0 =>
  GOEN_LEVELS.reduce<GoenLevel | 0>((current, item) => (shrines >= item.shrines ? item.level : current), 0);

export const getNextGoenLevel = (shrines: number) => GOEN_LEVELS.find(item => item.shrines > shrines) ?? null;

export const toGoenPart = (id: GoenId, level: GoenLevel): GoenPartId => `goen-${id}-${level}`;

/** 部品の番号から、どの縁の何段目かを調べる。縁の社でなければ null */
export const parseGoenPart = (partId: PartId | string): { goen: Goen; level: GoenLevel } | null => {
  const [, id = '', level] = /^goen-([a-z]+)-([123])$/.exec(partId) ?? [];
  return isGoenId(id) ? { goen: getGoen(id), level: Number(level) as GoenLevel } : null;
};

export const getGoenPartName = (goen: Goen, level: GoenLevel): string =>
  `${goen.name}の${GOEN_LEVELS[level - 1]?.suffix}`;
