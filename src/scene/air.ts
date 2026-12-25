// その時期の空気。空から舞うものと、地面に咲く花の色を、候ごとに決める。
// 節気の名前ではなく、本州の平地でその日ごろに見られるものに合わせてある

import { KOU_COUNT } from '../constants/koyomi';
import { Season } from '../types';

export interface Drift {
  shape: 'petal' | 'round' | 'leaf' | 'rain';
  colors: string[];
  count: number;
  size: number;
  /** 1秒に落ちる高さ。負なら昇る */
  fall: number;
  /** 横へ流れる速さ */
  wind?: number;
  /** 自分で光り、明滅する */
  isLight?: boolean;
}

export interface Air {
  drift: Drift;
  flowers: string[];
}

const drift = (shape: Drift['shape'], colors: string[], count: number, size: number, fall: number, rest: Partial<Drift> = {}): Drift => ({ shape, colors, count, size, fall, ...rest });

const SNOW = drift('round', ['#ffffff'], 90, 0.034, 0.42);
const LIGHT_SNOW = drift('round', ['#ffffff'], 38, 0.03, 0.32);
const PLUM = drift('petal', ['#fff1f4', '#ffd0dc'], 14, 0.042, 0.26);
const PEACH = drift('petal', ['#ffb3c8', '#ffd3de'], 16, 0.044, 0.28);
const SAKURA_FEW = drift('petal', ['#ffe0e8', '#fbc4d2'], 20, 0.05, 0.28);
const SAKURA = drift('petal', ['#fbc4d2', '#ffe4eb', '#fdd3de'], 74, 0.055, 0.34, { wind: 0.22 });
const FLUFF = drift('round', ['#ffffff', '#fff8e2'], 18, 0.03, -0.06, { wind: 0.16 });
const NEW_LEAVES = drift('leaf', ['#b9dc7d', '#9ccc62'], 12, 0.055, 0.26, { wind: 0.2 });
const SHOWER = drift('rain', ['#d3ebf5'], 70, 0.34, 4.6, { wind: 0.3 });
const FIREFLY = drift('round', ['#e4ff8a', '#fff2a0'], 18, 0.042, -0.04, { isLight: true });
const SUNLIGHT = drift('round', ['#ffe9a0', '#fffbe4'], 16, 0.032, -0.05, { isLight: true });
const BREEZE = drift('leaf', ['#8abf5c', '#c6d873'], 10, 0.05, 0.16, { wind: 0.6 });
const SEEDS = drift('round', ['#fff4d6', '#ffffff'], 18, 0.026, 0.05, { wind: 0.4 });
const OSMANTHUS = drift('petal', ['#f7a83a', '#ffc766'], 26, 0.03, 0.3);
const RED_LEAVES = drift('leaf', ['#d8492c', '#ea8a35', '#e8b84a'], 34, 0.072, 0.34, { wind: 0.12 });
const LAST_LEAVES = drift('leaf', ['#b8683a', '#d99a45', '#8f5a34'], 30, 0.07, 0.4, { wind: 0.9 });

/** 候を渡さない場面での、季節のもの */
export const SEASON_DRIFT: Record<Season, Drift> = {
  spring: drift('petal', ['#fbc4d2'], 46, 0.055, 0.32),
  summer: drift('round', ['#ffe27a'], 16, 0.05, -0.05),
  autumn: drift('petal', ['#e0672f'], 36, 0.06, 0.36),
  winter: SNOW
};

/** [この候から, 舞うもの, 地面の花]。次の行の前まで続く */
const TABLE: Array<[from: number, drift: Drift, flowers: string[]]> = [
  [0, LIGHT_SNOW, ['#ffffff', '#f7d65a', '#ffd0dc']],
  [2, PLUM, ['#ffffff', '#ffd0dc', '#f7d65a']],
  [6, PLUM, ['#7f9fe8', '#ffffff', '#ffe08a']],
  [7, PEACH, ['#7f9fe8', '#f7d65a', '#ffffff']],
  [9, SAKURA_FEW, ['#f7d65a', '#b79be0', '#ffffff']],
  [11, SAKURA, ['#f7d65a', '#fbc4d2', '#b79be0']],
  [15, NEW_LEAVES, ['#f19ac0', '#ffffff', '#f7d65a']],
  [18, FLUFF, ['#ffffff', '#f7d65a', '#c7a4ea']],
  [21, FLUFF, ['#e2587c', '#ffffff', '#f0bf3c']],
  [24, FIREFLY, ['#7fa0e8', '#b99be6', '#ffffff']],
  [26, SHOWER, ['#6f8fe0', '#a98be0', '#e8a4cc']],
  [28, SHOWER, ['#6f8fe0', '#a98be0', '#ffffff']],
  [30, SUNLIGHT, ['#5f86d8', '#ffffff', '#f7d65a']],
  [33, SUNLIGHT, ['#f7c93a', '#5f86d8', '#ee7a98']],
  [35, SHOWER, ['#f7c93a', '#5f86d8', '#ee7a98']],
  [36, BREEZE, ['#f7c93a', '#ee7a98', '#8f86e0']],
  [39, SEEDS, ['#8f86e0', '#f19ac0', '#ffffff']],
  [42, SEEDS, ['#8f86e0', '#e2587c', '#ffffff']],
  [45, SEEDS, ['#e8432f', '#ffffff', '#f19ac0']],
  [47, OSMANTHUS, ['#f19ac0', '#e2587c', '#ffffff']],
  [49, OSMANTHUS, ['#f5bf2f', '#ffffff', '#b8487a']],
  [51, RED_LEAVES, ['#d8492c', '#ea8a35', '#f5bf2f']],
  [57, LAST_LEAVES, ['#c96a33', '#e8b84a', '#d8492c']],
  [60, LIGHT_SNOW, ['#d8433a', '#ffffff', '#ee7a98']],
  [63, SNOW, ['#d8433a', '#ffffff', '#f7d65a']]
];

export const getAir = (kouIndex: number): Air => {
  const index = ((kouIndex % KOU_COUNT) + KOU_COUNT) % KOU_COUNT;
  const [, look, flowers] = [...TABLE].reverse().find(([from]) => from <= index) as (typeof TABLE)[number];
  return { drift: look, flowers };
};
