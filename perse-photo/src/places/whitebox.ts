// 手触りを確かめるための白い箱。段差、抜け、狭い隙間を1つずつ置く

import { vec, type Place } from '../engine';

const box = (x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => ({ at: vec(x, y + h / 2, z), half: vec(w / 2, h / 2, d / 2), yaw });

export const whitebox: Place = {
  name: '白箱',
  boxes: [
    box(0, -1, 0, 60, 1, 60),
    // 奥の階段と、その上の広場
    ...Array.from({ length: 12 }, (_, i) => box(0, i * 0.17, -9 - i * 0.34, 5, 0.17, 0.36)),
    box(0, 0, -16.1, 14, 2.04, 6.4),
    // 腰の高さの塀と、細い隙間
    box(-3.4, 0, -3, 3.2, 0.95, 0.35), box(5, 0, -5, 0.5, 3, 4), box(6.2, 0, -5, 0.5, 3, 4),
    // 塔
    box(-8, 0, -14, 2.4, 9, 2.4),
  ],
  people: { ki: { at: vec(0, 0, 4), yaw: 0 }, aka: { at: vec(0, 0, -6), yaw: Math.PI }, midori: { at: vec(3, 0, -3), yaw: 2 }, ao: { at: vec(-2, 2.1, -15), yaw: Math.PI } },
  props: [
    { kind: 'boulder', at: vec(-6, 0.1, -8) }, { kind: 'cow', at: vec(4, 0, 1), yaw: 2 }, { kind: 'rubberduck', at: vec(-3.4, 1, -3) }, { kind: 'chair', at: vec(2, 0, -1) },
    { kind: 'gnome', at: vec(-1.6, 0, 1.5) }, { kind: 'barrel', at: vec(3, 2.1, -14.5) }, { kind: 'ball', at: vec(1, 0, 1) }, { kind: 'cake', at: vec(-2.6, 1, -3) },
  ],
  ways: [
    { at: vec(0, 0, -6), to: [1, 2, 3] }, { at: vec(3, 0, -2), to: [0, 2] }, { at: vec(-2, 0, -1), to: [0, 1] }, { at: vec(0, 2.1, -14.5), to: [0, 4] }, { at: vec(4, 2.1, -16), to: [3] },
  ],
  low: vec(-28, -6, -28), high: vec(28, 30, 28),
};
