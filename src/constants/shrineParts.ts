// 境内に置く部品と、授かる条件

import { LandStage, OmikujiRank, Part, PartId } from '../types';
import { getGoenPartName, parseGoenPart } from './goen';
import { describeShrine, getGreatShrine } from './greatShrines';
import { getTreeName, getVariety, parseTree } from './trees';

export const PARTS: Part[] = [
  // 地面
  { id: 'path-1', name: '敷石', group: 'ground', description: '参道をつくる石畳。並べるとつながる' },
  { id: 'water-1', name: '水辺', group: 'ground', description: '澄んだ池。並べると広がる' },

  // 祈りで育つ木。手もとに来るのは1本ごとに違う木 (constants/trees.ts) で、ここは種類の説明
  { id: 'sakura-1', name: '桜', group: 'tree', description: '感謝の祈りで育つ' },
  { id: 'maple-1', name: '楓', group: 'tree', description: '願いの祈りで育つ' },
  { id: 'pine-1', name: '松', group: 'tree', description: '今に集中する祈りで育つ' },
  { id: 'cedar-1', name: '杉', group: 'tree', description: '平和の祈りで育つ' },
  { id: 'bamboo-1', name: '竹', group: 'tree', description: '癒しの祈りで育つ' },

  // 同じ木に祈りつづけると、大木になる
  { id: 'sakura-2', name: '桜の大木', group: 'tree', description: '祈りを重ねて広がった、花の天蓋' },
  { id: 'maple-2', name: '楓の大木', group: 'tree', description: '祈りを重ねて広がった、燃える紅' },
  { id: 'pine-2', name: '松の大木', group: 'tree', description: '祈りを重ねて伸びた、幾重もの枝' },
  { id: 'cedar-2', name: '杉の大木', group: 'tree', description: '祈りを重ねて伸びた、森の柱' },
  { id: 'bamboo-2', name: '竹林', group: 'tree', description: '祈りを重ねて広がった、深い竹やぶ' },

  // おみくじと参拝で授かる小物
  { id: 'lantern-stone', name: '石灯籠', group: 'ornament', description: '夜になると灯りがともる' },
  { id: 'lantern-1', name: '提灯', group: 'ornament', description: '夜になると灯りがともる' },
  { id: 'flag-1', name: '幟', group: 'ornament', description: '風になびく奉納の旗' },
  { id: 'rock-1', name: '庭石', group: 'ornament', description: '苔のついた石' },
  { id: 'flower-1', name: '紫陽花', group: 'ornament', description: '足もとを彩る花' },
  { id: 'ema-1', name: '絵馬掛け', group: 'ornament', description: '願いを書いた絵馬が並ぶ' },
  { id: 'musubi-1', name: 'おみくじ結び所', group: 'ornament', description: '凶が出た日に授かる' },

  // 実際の参拝でしか授からないもの
  { id: 'torii-1', name: '鳥居', group: 'building', description: '境内の入口' },
  { id: 'temizu-1', name: '手水舎', group: 'building', description: '参拝の前に手を清める' },
  { id: 'komainu-1', name: '狛犬', group: 'building', description: '参道の両脇に置きたい' },
  { id: 'bridge-1', name: '太鼓橋', group: 'building', description: '水辺の隣が似合う' },
  { id: 'fox-1', name: '稲荷狐', group: 'building', description: '赤い前掛けの狐' },
  { id: 'kagura-1', name: '神楽殿', group: 'building', description: '舞を奉納する舞台' },
  { id: 'senbon-1', name: '千本鳥居', group: 'building', description: '並べると朱の回廊になる' },
  { id: 'goshinboku-1', name: '御神木', group: 'building', description: '注連縄を張った大木' }
];

export const getPart = (id: PartId): Part => {
  const shrine = getGreatShrine(id);
  if (shrine) return { id, name: shrine.name, group: 'yashiro', description: describeShrine(shrine) };
  const tree = parseTree(id);
  if (tree) return { id, name: getTreeName(tree), group: 'tree', description: getVariety(tree).note };
  const goen = parseGoenPart(id);
  if (goen) return { id, name: getGoenPartName(goen.goen, goen.level), group: 'yashiro', description: goen.goen.note };
  return PARTS.find(part => part.id === id) as Part;
};

/** はじめに持っている部品 */
export const STARTER_PARTS: PartId[] = ['torii-1', 'path-1', 'path-1', 'path-1'];

/** 訪れた神社の数で授かるもの。一度きり */
export const VISIT_MILESTONES: Array<{ shrines: number; parts: PartId[] }> = [
  { shrines: 1, parts: ['temizu-1'] },
  { shrines: 2, parts: ['komainu-1', 'komainu-1'] },
  { shrines: 3, parts: ['bridge-1', 'water-1', 'water-1'] },
  { shrines: 5, parts: ['fox-1', 'fox-1'] },
  { shrines: 7, parts: ['kagura-1'] },
  { shrines: 10, parts: ['senbon-1', 'senbon-1', 'senbon-1', 'senbon-1'] },
  { shrines: 15, parts: ['goshinboku-1'] }
];

export const ORNAMENT_POOL: PartId[] = [
  'lantern-stone',
  'lantern-1',
  'flag-1',
  'rock-1',
  'flower-1',
  'ema-1',
  'water-1'
];

/** くり返し授かる部品は、この数まで。置ききれないほど配ると、置く楽しみが薄れる */
export const STOCK_LIMITS: Partial<Record<PartId, number>> = {
  'path-1': 40,
  'torii-1': 12,
  'musubi-1': 3,
  ...Object.fromEntries(ORNAMENT_POOL.map(id => [id, 6]))
};

/** 小物が添えられるおみくじ */
export const LUCKY_RANKS: OmikujiRank[] = ['大吉', '中吉'];

/** 文化資本で広がる境内 */
export const LAND_STAGES: [LandStage, ...LandStage[]] = [
  { name: '祠の庭', radius: 2, requiredCapital: 0 },
  { name: '村の社', radius: 3, requiredCapital: 100 },
  { name: '里の社', radius: 4, requiredCapital: 300 },
  { name: '杜の宮', radius: 5, requiredCapital: 700 },
  { name: '八百万の杜', radius: 6, requiredCapital: 1500 }
];

export const VISIT_CAPITAL = { first: 100, again: 50 } as const;

export const OMIKUJI: Array<{ rank: OmikujiRank; weight: number; messages: string[] }> = [
  { rank: '大吉', weight: 16, messages: ['思い立った日が、いちばんいい日。', '今日の一歩は、遠くまで届く。'] },
  { rank: '中吉', weight: 22, messages: ['急がなくても、ちゃんと近づいている。', '人に譲った分だけ、道がひらく。'] },
  { rank: '吉', weight: 24, messages: ['いつもの道に、いい知らせがある。', '小さく続けたことが、根を張る。'] },
  { rank: '小吉', weight: 18, messages: ['少し早く帰って、よく眠るとよい。', '足もとを片づけると、風が通る。'] },
  { rank: '末吉', weight: 14, messages: ['つぼみの時期。水をやって待つとよい。', '遅れて咲く花ほど、長く残る。'] },
  { rank: '凶', weight: 6, messages: ['ここに結んで、置いていこう。', '底を見た日は、あとは上るだけ。'] }
];
