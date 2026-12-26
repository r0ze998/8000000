/** 店の寸法と、立ち位置と、時刻ごとの光。長さの単位は 10cm */
import * as THREE from 'three';
import { GOODS, kindOf, type FormId, type Phase } from '../../engine';
import type { View } from '../store';

export type P3 = readonly [number, number, number];
export const ROOM = { x: 27, front: -34, step: -14, back: 24, top: 24, doma: -4 };
export const BENCH: P3 = [8, 3.3, 5];
/** 朝の出先を組む所。店から離して、出かけている間だけ描く */
export const FAIR: P3 = [0, -260, 0];
export const MARKET: P3 = [0, -261, -62];
/** 持ち帰った荷を置く、土間の縁台 */
export const INTAKE: P3 = [15, -0.6, -22];
export const DESK: P3 = [-12, 0, -8.5];
export const GUEST: P3 = [-3.5, -4, -19];
/** 棚の置き場所。下の段から埋める */
export const SLOTS: readonly P3[] = [5.05, 10.45].flatMap((y) => [6, 12, 0].map((z) => [-24.4, y, z] as const));
/** 店の間（売り場）を組む所と、品を並べる場所。手前の段から埋める */
export const SALE: P3 = [0, -440, 0];
export const SHOW: readonly P3[] = [[2.6, -6.4], [6.4, -11.4]].flatMap(([y, z]) => [-3.4, -9, 2.2].map((x) => [x, y!, z!] as const));
export const PATRON: P3 = [11.2, -440, -9.5];
export const STAGE: P3 = [0, 80, 0];
/** 金継ぎの話の舞台。語りの間だけ組む */
export const TALE: P3 = [0, 300, 0];
/** 蔵。売らずに残した品を並べる、土壁の部屋 */
export const VAULT: P3 = [0, -620, 0];
export const VAULT_WALL = -10;
/** 蔵の中の、形ごとの決まった置き場所。軸は両脇の壁に掛ける */
export const VAULT_AT: ReadonlyMap<FormId, P3> = (() => { const roll = (f: FormId) => kindOf(f) === 'scroll', m = new Map<FormId, P3>(); GOODS.filter((f) => !roll(f)).forEach((f, i) => m.set(f, [[-5.25, -1.75, 1.75, 5.25][i % 4]!, [9.98, 6.48, 2.98][Math.floor(i / 4)]!, VAULT_WALL + 1.75])); GOODS.filter(roll).forEach((f, i) => m.set(f, [i ? 9.9 : -9.9, 3.5, VAULT_WALL + 0.7])); return m; })();
/** 客が差し出した品を置く、上がり口 */
export const OFFERED: P3 = [-5.2, 0.02, -12.9];
/** 漆風呂。畳の手前に据えて、乾きを待つ品がいつも見える */
export const FURO: P3 = [-12.2, 0.12, 4.6];
/** 通りの地面の高さと、向かいの家並の面 */
/** 六月二十五日の北野。主が歩く町 */
export const KITANO: P3 = [0, -900, 0];
export const STREET = { y: -4.4, far: -98 };
/** 便りの場面を組む所 */
export const FAR: P3 = [0, -90, 0];

/** 立ち位置。目・見る先・画角・見回せる幅 */
export const VIEWS: Record<Exclude<View, 'bench' | 'photo' | 'walk'> | 'title' | 'sale' | 'screen' | 'close' | 'hoko', { eye: P3; at: P3; fov: number; turn: number }> = {
  shop: { eye: [-7, 12.2, 22.8], at: [5.4, 4.5, -13], fov: 55, turn: 0.8 },
  market: { eye: [0.8, -254.6, -47.6], at: [0.8, -256.9, -62], fov: 52, turn: 0.3 },
  shelf: { eye: [-1.2, -430.4, 14.6], at: [2.6, -436, -9], fov: 47, turn: 0.26 },
  // 夕方の売り場。品と客を並べて見る
  sale: { eye: [5, -430.4, 14.6], at: [5.4, -434.6, -9], fov: 47, turn: 0.2 },
  vault: { eye: [4, -611.6, 18.5], at: [4.2, -612.5, -9], fov: 48, turn: 0.3 },
  furo: { eye: [-8.7, 4.3, 14.9], at: [-11.6, 1.5, 4.8], fov: 31, turn: 0.34 },
  garden: { eye: [24.4, 8, 1.6], at: [46, 2.4, -3.6], fov: 62, turn: 0.5 },
  // 外。表紙は雨の宵の店先、street は宵山の通り
  title: { eye: [21, 3.4, -86], at: [10.5, 9.4, -36], fov: 46, turn: 0.2 },
  street: { eye: [-30, 3.2, -76], at: [40, 20, -72], fov: 52, turn: 0.4 },
  hoko: { eye: [34, 6, -50.3], at: [58, 13, -66.4], fov: 76, turn: 0.4 },
  screen: { eye: [-4, 5.4, -60], at: [0, 3.6, -112], fov: 42, turn: 0.12 },
  close: { eye: [9, 7, -84], at: [11, 4.4, -112], fov: 26, turn: 0.08 },
  letter: { eye: [1.4, -84.6, 13.6], at: [0.2, -87.9, 0], fov: 31, turn: 0.12 },
  counter: { eye: [-3.4, 8.4, -1.6], at: [-0.2, 3.6, -19], fov: 45, turn: 0.22 },
};
/** 店の外から射す日の向き。戸口の格子を抜けて、畳の手前まで届く */
export const HOURS: Record<Phase, { sun: P3; sunColor: number; sunPower: number; sky: number; skyPower: number; paper: P3; street: P3; env: number; lamp: number; shaft: number; exposure: number }> = {
  morning: { sun: [0.42, -0.5, 1], sunColor: 0xffdcae, sunPower: 7.5, sky: 0xbcd0e6, skyPower: 0.34, paper: [1.75, 1.55, 1.24], street: [1.55, 1.5, 1.4], env: 0.62, lamp: 0.3, shaft: 1, exposure: 1 },
  noon: { sun: [0.2, -0.95, 1], sunColor: 0xfff3dc, sunPower: 6.5, sky: 0xd6e2ee, skyPower: 0.44, paper: [1.9, 1.84, 1.66], street: [2, 2, 1.95], env: 0.74, lamp: 0.22, shaft: 0.6, exposure: 1 },
  evening: { sun: [-0.38, -0.36, 1], sunColor: 0xff9446, sunPower: 8.5, sky: 0xb58a7c, skyPower: 0.26, paper: [2.05, 1.02, 0.46], street: [2, 1.02, 0.55], env: 0.46, lamp: 0.75, shaft: 1.15, exposure: 1 },
  night: { sun: [0.3, -0.7, 1], sunColor: 0x7f9fdc, sunPower: 0.9, sky: 0x26344f, skyPower: 0.2, paper: [0.1, 0.14, 0.24], street: [0.09, 0.12, 0.21], env: 0.24, lamp: 1.35, shaft: 0.16, exposure: 1.08 },
};
export const v3 = (p: P3) => new THREE.Vector3(p[0], p[1], p[2]);
/** 空模様。rain は雨脚、sun は日差しの強さ、glow は灯りの目立つ暗さ（どれも 0〜1） */
export const air = { rain: 0, sun: 1, glow: 0 };
/** 時刻の移ろい。0→1 でなめらかに次の光へ */
export const sky = { from: 'morning' as Phase, to: 'morning' as Phase, k: 1 };
export const mixHour = (f: (h: (typeof HOURS)[Phase]) => number) => { const a = f(HOURS[sky.from]), b = f(HOURS[sky.to]); return a + (b - a) * sky.k; };
