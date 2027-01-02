// 数値はここに集める

import hulls from './hulls.json';
import { vec, type Vec } from './math';

export type PropKind = keyof typeof hulls;
export const PROPS: Record<PropKind, { name: string; /** kg */ mass: number; bounce: number }> = {
  boulder: { name: '大岩', mass: 5200, bounce: 0.05 }, rubberduck: { name: 'ゴムのアヒル', mass: 0.2, bounce: 0.55 }, gnome: { name: '庭の小人', mass: 9, bounce: 0.1 },
  barrel: { name: '酒樽', mass: 45, bounce: 0.15 }, chair: { name: '椅子', mass: 3, bounce: 0.3 }, croissant: { name: 'クロワッサン', mass: 0.06, bounce: 0.25 },
  ball: { name: 'サッカーボール', mass: 0.43, bounce: 0.75 }, cake: { name: 'ケーキ', mass: 1.1, bounce: 0.05 }, cat: { name: '石の猫', mass: 7, bounce: 0.05 },
  crate: { name: '木箱', mass: 14, bounce: 0.1 }, camera: { name: 'カメラ', mass: 0.6, bounce: 0.1 },
  cow: { name: '牛', mass: 480, bounce: 0.1 }, dog: { name: '犬', mass: 11, bounce: 0.2 }, duck: { name: 'カモ', mass: 1.2, bounce: 0.3 },
};
export const HULLS = Object.fromEntries(Object.entries(hulls).map(([k, v]) => [k, v.map(([x, y, z]) => vec(x, y, z))])) as Record<PropKind, Vec[]>;

export type Who = 'ki' | 'aka' | 'midori' | 'ao';
export const PEOPLE: Record<Who, { name: string; color: string }> = {
  ki: { name: 'キイロ', color: '#f2c230' }, aka: { name: 'アカネ', color: '#e2453c' }, midori: { name: 'ミドリ', color: '#3fb56f' }, ao: { name: 'アオイ', color: '#3f74e0' },
};
export const WHO = Object.keys(PEOPLE) as Who[];

export const TUNE = {
  /** 1秒を何回に分けて動かすか */
  hz: 60,
  /** 写真の読み取り。列の数と、1列を何段で見上げるか */
  scan: { columns: 13, rows: 18 },
  /** 列のうちこの割合が見えていれば「写っている」 */
  visible: 0.25,
  /** この差までは、同じ距離とみなす。立っているだけの人が変わらないように */
  same: 0.17,
  /** 足もととみなす高さと、手前のものに触れている割合 */
  sole: 0.16, share: 0.25,
  /** 足もとの下を、どれだけ離れた所まで見るか（写真の中の背丈に対する割合） */
  gaps: [0.006, 0.05, 0.1, 0.15],
  /** つまめる大きさ（写真の幅と高さに対する割合） */
  pinchWide: 0.42, pinchTall: 0.75,
  /** 変わったあとの、いちばん長い辺の大きさ（m） */
  small: 0.02, large: 12,
  /** 空に浮いて見えるものを、どこまで遠くにあるとみなすか */
  sky: 32,
  /** 変わったものが、落ちる前に宙に止まる時間（秒） */
  hang: 0.38,
  /** 取り消せる写真の枚数 */
  album: 24,
};

export const BODY = {
  height: 1.75, radius: 0.24, eye: 1.25, crouch: 0.5, mass: 70,
  walk: 2.3, run: 4.6, jump: 4.4, gravity: 9.81,
  /** 倒れてから起き上がるまで（秒） */
  down: 1.5, downMax: 4.5,
};

/** 手の位置。カメラから見た m。画角を変えても、画面の同じ所に見えるように横だけ縮める */
export const HANDS = {
  palm: vec(0, -0.14, -0.5), pinch: vec(0, 0.015, -0.46), rest: vec(-0.2, -0.32, -0.64),
  /** つまむ所から足もとまでの、いちばん長い長さ（m） */
  hang: 0.19,
  /** 手のひらの厚みと広さの半分 */
  size: vec(0.05, 0.012, 0.045),
  base: (55 * Math.PI) / 180,
};

/** 倒れるときの体。位置は足もとからの m、half は長さの半分と太さ */
export interface Part { name: string; at: Vec; half: number; r: number; lie?: boolean; to?: number; joint?: Vec; mass: number }
export const PARTS: Part[] = [
  { name: 'pelvis', at: vec(0, 0.46, 0), half: 0.03, r: 0.17, mass: 14 },
  { name: 'chest', at: vec(0, 0.7, 0), half: 0.04, r: 0.14, to: 0, joint: vec(0, 0.58, 0), mass: 18 },
  { name: 'head', at: vec(0, 1.18, 0), half: 0.02, r: 0.3, to: 1, joint: vec(0, 0.86, 0), mass: 14 },
  { name: 'armL', at: vec(-0.2, 0.7, 0), half: 0.04, r: 0.07, to: 1, joint: vec(-0.17, 0.775, 0), mass: 2.5 },
  { name: 'foreL', at: vec(-0.24, 0.55, 0), half: 0.04, r: 0.065, to: 3, joint: vec(-0.22, 0.63, 0), mass: 2 },
  { name: 'armR', at: vec(0.2, 0.7, 0), half: 0.04, r: 0.07, to: 1, joint: vec(0.17, 0.775, 0), mass: 2.5 },
  { name: 'foreR', at: vec(0.24, 0.55, 0), half: 0.04, r: 0.065, to: 5, joint: vec(0.22, 0.63, 0), mass: 2 },
  { name: 'thighL', at: vec(-0.12, 0.33, 0), half: 0.03, r: 0.09, to: 0, joint: vec(-0.12, 0.42, 0), mass: 6 },
  { name: 'calfL', at: vec(-0.13, 0.15, 0), half: 0.03, r: 0.085, to: 7, joint: vec(-0.13, 0.25, 0), mass: 4 },
  { name: 'thighR', at: vec(0.12, 0.33, 0), half: 0.03, r: 0.09, to: 0, joint: vec(0.12, 0.42, 0), mass: 6 },
  { name: 'calfR', at: vec(0.13, 0.15, 0), half: 0.03, r: 0.085, to: 9, joint: vec(0.13, 0.25, 0), mass: 4 },
];
