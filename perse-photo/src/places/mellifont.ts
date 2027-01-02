// メリフォント修道院跡（アイルランド）の、洗盤堂のまわり。
// 手前に腰の高さの石垣と細い柱、奥に芝生の抜けがあり、手前と奥を重ねて撮りやすい。

import { vec, type Place } from '../engine';
import { onGround, readMesh } from './mesh';

export const mellifont = (data: ArrayBuffer): Place => {
  const mesh = readMesh(data), on = onGround(mesh);
  const wall = (x: number, z: number, w: number, d: number) => ({ at: vec(x, 4, z), half: vec(w, 9, d) });
  return {
    name: 'メリフォント修道院跡',
    mesh,
    // スプラットが崩れはじめる手前に、見えない柵を立てる。床の板は、メッシュの穴から落ちないため
    boxes: [wall(-14.2, 0, 0.5, 20), wall(13, 0, 0.5, 20), wall(0, 18.6, 20, 0.5), wall(0, -17, 20, 0.5), { at: vec(0, -1.9, 0), half: vec(20, 0.5, 20) }],
    people: {
      ki: { at: on(-2.5, 11.5, 2), yaw: -0.15 }, aka: { at: on(-4.5, 8.2, 2), yaw: Math.PI }, midori: { at: on(1.5, -4, 2), yaw: Math.PI }, ao: { at: on(6.5, 9, 2), yaw: 2.4 },
    },
    props: [
      { kind: 'boulder', at: on(7.6, 4.5, 2), yaw: 0.6 }, { kind: 'cow', at: on(-9, 10, 2), yaw: 0.9 }, { kind: 'rubberduck', at: on(-1.4, 11.6, 2) }, { kind: 'chair', at: on(1.6, 12.4, 2), yaw: 2.6 },
      { kind: 'gnome', at: on(-5.2, 12.2, 2), yaw: 2.8 }, { kind: 'barrel', at: on(3.4, 7.8, 2) }, { kind: 'ball', at: on(0, 9.4, 2) }, { kind: 'croissant', at: on(1.7, 12.5, 2, 0.5) },
      { kind: 'cat', at: on(5.4, 2, 2), yaw: 2.4 }, { kind: 'dog', at: on(-7, 6.4, 2), yaw: 2 }, { kind: 'duck', at: on(4, 12.8, 2), yaw: 1.4 }, { kind: 'crate', at: on(4.6, 9.9, 2), yaw: 0.5 },
    ],
    ways: [
      { at: on(-5, 9, 2), to: [1, 2, 6] }, { at: on(0, 10, 2), to: [0, 2, 3] }, { at: on(-2, 13, 2), to: [0, 1] }, { at: on(6, 9, 2), to: [1, 4] },
      { at: on(7, 2, 2), to: [3, 5] }, { at: on(1.3, -4.2, 2), to: [6, 7] }, { at: on(-7, 1, 2), to: [0, 5] }, { at: on(0.4, 1, 2), to: [5] },
    ],
    low: vec(-13.6, -3, -16.4), high: vec(12.4, 40, 18),
  };
};
