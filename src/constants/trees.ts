// 祈りで育つ木。1本ごとに違う姿と育ち具合を、部品の番号の中に書き込む。
// 絵を描く側は番号だけを見ればよく、記録が無くなっても木の姿は変わらない。育つと番号も変わる

import { BasicPartId, PartId, Sky, TreeId, TreeSpecies } from '../types';

export interface TreeLook {
  species: TreeSpecies;
  /** TREE_VARIETIES の順番 */
  variety: number;
  /** 0〜9。大きいほど背が高い */
  height: number;
  /** 枝ぶりを決める種。育っても変わらない */
  seed: number;
  /** 育ち具合。植えた日が1で、祈った日ごとに1つ増える */
  growth: number;
}

interface Variety {
  name: string;
  note: string;
}

type Varieties = [Variety, Variety, Variety, Variety];

/** 祈った時刻で決まる、木の品種。昼・朝・夕・夜の順 */
export const TREE_VARIETIES: Record<TreeSpecies, Varieties> = {
  sakura: [
    { name: '染井吉野', note: '葉より先に、淡い花がいっせいに咲く' },
    { name: '山桜', note: '白い花と赤い若葉が、いっしょに開く' },
    { name: '八重桜', note: '花びらを幾重にもかさねた、遅咲きの桜' },
    { name: '枝垂桜', note: '夜のとばりのように、花が枝を伝って降りる' }
  ],
  maple: [
    { name: '伊呂波紅葉', note: '葉の切れ込みを、いろはにほへとと数えた' },
    { name: '青紅葉', note: '日に透ける若い緑。朝の境内によく似合う' },
    { name: '板屋楓', note: '夕日の色をうつしたように、黄金に染まる' },
    { name: '野村紅葉', note: '芽吹きから赤紫。夜の色をした楓' }
  ],
  pine: [
    { name: '黒松', note: '潮風に負けない、力強い枝' },
    { name: '五葉松', note: '短い葉が5本ずつ束になる、端正な松' },
    { name: '赤松', note: '夕日のように赤い幹で、すっと立つ' },
    { name: '臥龍の松', note: '地を這う龍のように、横へ枝を伸ばした松' }
  ],
  cedar: [
    { name: '杉', note: 'まっすぐ天を指す、森の柱' },
    { name: '北山杉', note: 'こずえだけに葉を残して、すらりと磨かれた杉' },
    { name: '黄金杉', note: '葉の先が、夕日を浴びたように色づく' },
    { name: '台杉', note: '1つの株から、何本もの幹が立ちあがる' }
  ],
  bamboo: [
    { name: '孟宗竹', note: '太く、まっすぐに伸びる竹' },
    { name: '金明竹', note: '金色の幹に、緑の筋が入る' },
    { name: '業平竹', note: '日に当たると、幹が赤紫に染まる' },
    { name: '黒竹', note: '夜のように黒くつややかな竹' }
  ]
};

const VARIETY_BY_SKY: Record<Sky, number> = { day: 0, dawn: 1, dusk: 2, night: 3 };
export const getVarietyFor = (sky: Sky): number => VARIETY_BY_SKY[sky];
export const VARIETY_HOURS = ['昼', '朝', '夕方', '夜'] as const;

export const TREE_SPECIES = Object.keys(TREE_VARIETIES) as TreeSpecies[];

/** 木の段階。祈った日の数で進む */
export const TREE_STAGES = [
  { growth: 1, label: '若木', tree: '', bamboo: '' },
  { growth: 5, label: '成木', tree: '', bamboo: '' },
  { growth: 15, label: '大木', tree: 'の大木', bamboo: 'の竹林' },
  { growth: 40, label: '古木', tree: 'の古木', bamboo: 'の大竹林' },
  { growth: 100, label: '神木', tree: 'の神木', bamboo: 'の神の竹林' }
] as const;
type TreeStage = typeof TREE_STAGES[number];

const [, FULL, GREAT] = TREE_STAGES;
const MAX_GROWTH = 9999;

export const getTreeStage = (growth: number): TreeStage =>
  TREE_STAGES.reduce<TreeStage>((current, stage) => (growth >= stage.growth ? stage : current), TREE_STAGES[0]);

export const getNextTreeStage = (growth: number): TreeStage | null => TREE_STAGES.find(stage => stage.growth > growth) ?? null;

/** 竹は1本の大木にならず、竹林に広がる */
export const getStageLabel = (stage: TreeStage, species: TreeSpecies): string => {
  if (species !== 'bamboo') return stage.label;
  return stage.bamboo ? stage.bamboo.slice(1) : stage.label.replace('木', '竹');
};

const PATTERN = /^tree-(sakura|maple|pine|cedar|bamboo)([12])-([0-3])([0-9])-([0-9a-z]{1,7})(?:-([1-9][0-9]{0,3}))?$/;

/** 種類のあとの数字は、大木なら2 */
const getGrade = (growth: number) => (growth >= GREAT.growth ? 2 : 1);

/**
 * 育ち具合は最後に書く。ただし育ちきった木と、なったばかりの大木では省く。
 * 育ち具合を持たなかった版 (3.5.0 まで) の番号が、そのまま同じ姿の木として読める
 */
export const toTreeId = ({ species, variety, height, seed, growth }: TreeLook): TreeId => {
  const suffix = growth === FULL.growth || growth === GREAT.growth ? '' : `-${growth}`;
  return `tree-${species}${getGrade(growth)}-${variety}${height}-${(seed >>> 0).toString(36)}${suffix}`;
};

export const parseTree = (id: string): TreeLook | null => {
  const [, species, grade, variety, height, seed, growth] = PATTERN.exec(id) ?? [];
  if (!species) return null;
  const look: TreeLook = {
    species: species as TreeSpecies,
    variety: Number(variety),
    height: Number(height),
    seed: parseInt(seed as string, 36) >>> 0,
    growth: growth ? Number(growth) : grade === '2' ? GREAT.growth : FULL.growth
  };
  // 同じ木に2通りの番号を認めない
  return toTreeId(look) === id ? look : null;
};

export const isTreeId = (id: string): id is TreeId => parseTree(id) !== null;

export const isGreatTree = ({ growth }: TreeLook): boolean => growth >= GREAT.growth;

/** 祈った日の木。背は lift だけ高くなり、枝ぶりは変わらない */
export const growLook = (look: TreeLook, lift: number): TreeLook => ({
  ...look,
  height: Math.min(9, look.height + lift),
  growth: Math.min(MAX_GROWTH, look.growth + 1)
});

export const getVariety = ({ species, variety }: TreeLook): Variety => TREE_VARIETIES[species][variety] as Variety;

export const getTreeName = (look: TreeLook): string =>
  getVariety(look).name + getTreeStage(look.growth)[look.species === 'bamboo' ? 'bamboo' : 'tree'];

/** 部品としての種類。どの桜も 'sakura-1'、大木になった桜は 'sakura-2' として扱う */
export const getPartKind = (id: PartId): PartId => {
  const look = parseTree(id);
  return look ? (`${look.species}-${getGrade(look.growth)}` as BasicPartId) : id;
};
