/** 店の寸法と、立ち位置と、時刻ごとの光。長さの単位は 10cm */
import * as THREE from 'three';
import type { Phase } from '../../engine';
import type { View } from '../store';

export type P3 = readonly [number, number, number];
export const ROOM = { x: 27, front: -34, step: -14, back: 24, top: 24, doma: -4 };
export const BENCH: P3 = [8, 3.3, 5];
export const MARKET: P3 = [15, -0.6, -22];
export const DESK: P3 = [-12, 0, -8.5];
export const GUEST: P3 = [-3.5, -4, -19];
/** 棚の置き場所。下の段から埋める */
export const SLOTS: readonly P3[] = [...[0, 6, 12].map((z) => [-24.4, 5.05, z] as const), ...[0, 6, 12].map((z) => [-24.4, 10.45, z] as const)];
export const STAGE: P3 = [0, 80, 0];

/** 立ち位置。目・見る先・画角・見回せる幅 */
export const VIEWS: Record<Exclude<View, 'bench' | 'photo'>, { eye: P3; at: P3; fov: number; turn: number }> = {
  shop: { eye: [3.5, 12.4, 22.4], at: [-1.6, 4.6, -14], fov: 54, turn: 0.72 },
  market: { eye: [14.6, 5.4, -12.2], at: [14.9, 0.1, -22], fov: 40, turn: 0.16 },
  shelf: { eye: [-9.6, 9, 6], at: [-26, 7.7, 6], fov: 47, turn: 0.18 },
  counter: { eye: [-6.2, 8.6, -1.4], at: [-4.4, 4.1, -19], fov: 45, turn: 0.22 },
};
/** 店の外から射す日の向き。戸口の格子を抜けて、畳の手前まで届く */
export const HOURS: Record<Phase, { sun: P3; sunColor: number; sunPower: number; sky: number; skyPower: number; paper: P3; street: P3; env: number; lamp: number; shaft: number; exposure: number }> = {
  morning: { sun: [0.42, -0.5, 1], sunColor: 0xffdcae, sunPower: 7.5, sky: 0xbcd0e6, skyPower: 0.34, paper: [1.75, 1.55, 1.24], street: [1.55, 1.5, 1.4], env: 0.62, lamp: 0.3, shaft: 1, exposure: 1 },
  noon: { sun: [0.2, -0.95, 1], sunColor: 0xfff3dc, sunPower: 6.5, sky: 0xd6e2ee, skyPower: 0.44, paper: [1.9, 1.84, 1.66], street: [2, 2, 1.95], env: 0.74, lamp: 0.22, shaft: 0.6, exposure: 1 },
  evening: { sun: [-0.38, -0.36, 1], sunColor: 0xff9446, sunPower: 8.5, sky: 0xb58a7c, skyPower: 0.26, paper: [2.05, 1.02, 0.46], street: [2, 1.02, 0.55], env: 0.46, lamp: 0.75, shaft: 1.15, exposure: 1 },
  night: { sun: [0.3, -0.7, 1], sunColor: 0x7f9fdc, sunPower: 0.9, sky: 0x26344f, skyPower: 0.2, paper: [0.1, 0.14, 0.24], street: [0.09, 0.12, 0.21], env: 0.24, lamp: 1.35, shaft: 0.16, exposure: 1.08 },
};
export const v3 = (p: P3) => new THREE.Vector3(p[0], p[1], p[2]);
/** 時刻の移ろい。0→1 でなめらかに次の光へ */
export const sky = { from: 'morning' as Phase, to: 'morning' as Phase, k: 1 };
export const mixHour = (f: (h: (typeof HOURS)[Phase]) => number) => { const a = f(HOURS[sky.from]), b = f(HOURS[sky.to]); return a + (b - a) * sky.k; };
