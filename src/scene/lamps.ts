// 生まれた日にまつわる灯。木の枠に紙を張った、小さな行灯

import * as THREE from 'three';
import { ModelBuilder } from './modelBuilder';

const FRAME = '#6b4632';
const PAPER = '#ffe2a6';
const DARK_PAPER = '#8f97b4';

/** 高さおよそ 0.52。band は紙のすそに巻く色 */
export const drawAndon = (b: ModelBuilder, isLit: boolean, band = '#e4573d') => {
  b.box(0.3, 0.035, 0.3, FRAME, { at: [0, 0.018, 0] });
  b.box(0.23, 0.36, 0.23, isLit ? PAPER : DARK_PAPER, { at: [0, 0.225, 0], glow: isLit, ground: true });
  b.box(0.236, 0.05, 0.236, band, { at: [0, 0.085, 0], glow: isLit, ground: true });
  [-1, 1].forEach(x => [-1, 1].forEach(z => b.box(0.026, 0.4, 0.026, FRAME, { at: [x * 0.12, 0.23, z * 0.12] })));
  // 紙の真ん中の桟
  [0, Math.PI / 2].forEach(turn => b.box(0.012, 0.36, 0.242, FRAME, { at: [0, 0.225, 0], turn: [0, turn, 0] }));
  b.box(0.242, 0.012, 0.242, FRAME, { at: [0, 0.27, 0] });
  b.box(0.3, 0.03, 0.3, FRAME, { at: [0, 0.43, 0] });
  b.add(new THREE.TorusGeometry(0.075, 0.011, 6, 16, Math.PI), FRAME, { at: [0, 0.44, 0] });
};

/** 生まれた候のあいだ、本殿の前にともる一対の灯。すその色が、その人の星の色になる */
export const buildBirthLamps = (color: string): ModelBuilder => {
  const b = new ModelBuilder(false);
  [-1, 1].forEach(side => {
    const lamp = b.fresh();
    drawAndon(lamp, true, color);
    b.graft(lamp, { at: [side * 0.5, 0, 0.5], scale: 0.62 });
  });
  return b;
};
