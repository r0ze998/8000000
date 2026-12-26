// 氏神さまの小島。境内の向こうに浮かび、通うほど近づいて、整っていく。
// 1マス 1、地面の高さは 0、正面は手前（z の正の向き）

import { findGoen, getGoen } from '../constants/goen';
import { findGreatShrine } from '../constants/greatShrines';
import { TIE_STAGES } from '../constants/ujigami';
import { GoenLevel, PartId, Season, Ujigami } from '../types';
import { drawGoen } from './goen';
import { drawUjigamiFestival } from './matsuri';
import { ModelBuilder } from './modelBuilder';
import { buildPart } from './models';
import { buildIslet } from './terrain';
import { drawYashiro } from './yashiro';

const STONE = '#c9c6bb';
const STONE_DARK = '#a3a198';
const VERMILION = '#d63f26';
const LAST = TIE_STAGES.length - 1;

/** stage は TIE_STAGES の番号。isLit は、今日参拝して灯りがともっている。isFestival は例祭の日 */
export const buildUjigami = ({ shrineId, shrineName }: Pick<Ujigami, 'shrineId' | 'shrineName'>, stage: number, isLit: boolean, season: Season, isFestival = false): ModelBuilder => {
  const b = buildIslet(season);
  const add = (id: PartId, at: [number, number, number], scale: number, turn = 0) => b.graft(buildPart(id, season), { at, scale, turn });

  if (isFestival) drawUjigamiFestival(b, season);
  if (stage === 0) {
    add('torii-1', [0, 0, 0.1], 1.1);
    return b;
  }

  const great = findGreatShrine(shrineId);
  const shrine = b.fresh();
  if (great) drawYashiro(shrine, great);
  else drawGoen(shrine, findGoen(shrineName) ?? getGoen('local'), Math.min(3, stage < 3 ? 1 : stage < 5 ? 2 : 3) as GoenLevel);
  b.graft(shrine, { at: [0, 0.02, -0.3], scale: great ? 1 + stage * 0.05 : 1.15 });

  if (stage >= 2) {
    for (let i = 0; i < 4; i += 1) {
      b.box(0.34 - (i % 2) * 0.04, 0.03, 0.17, i % 2 ? STONE_DARK : STONE, { at: [(i % 2) * 0.03, 0.045, 0.36 + i * 0.2], ground: true });
    }
    add('torii-1', [0, 0.02, 0.92], 0.62);
  }
  if (stage >= 3) [-1, 1].forEach(s => add('lantern-stone', [s * 0.48, 0.02, 0.56], 0.5));
  if (stage >= 4) {
    // 社の左右と後ろを囲む玉垣
    const post = (x: number, z: number) => {
      b.box(0.05, 0.24, 0.05, STONE, { at: [x, 0.14, z] });
      b.box(0.066, 0.02, 0.066, STONE_DARK, { at: [x, 0.265, z], snow: true });
    };
    const back = -0.95;
    for (let i = 0; i <= 8; i += 1) post(-0.64 + i * 0.16, back);
    [-1, 1].forEach(s => {
      for (let i = 1; i <= 6; i += 1) post(s * 0.64, back + i * 0.17);
      [0.1, 0.2].forEach(y => b.box(0.03, 0.03, 1.02, STONE_DARK, { at: [s * 0.64, y, back + 0.51] }));
    });
    [0.1, 0.2].forEach(y => b.box(1.28, 0.03, 0.03, STONE_DARK, { at: [0, y, back] }));
  }
  if (stage >= 5) add('goshinboku-1', [-0.86, 0.02, 0.02], 0.74);
  if (stage >= LAST) {
    // 境内へ向けて反る、朱の橋
    const at = (i: number, x: number, lift: number): [number, number, number] => [x, 0.02 + Math.sin((i / 8) * Math.PI) * 0.22 + lift, 1.2 + (i / 8) * 1.05];
    for (let i = 0; i <= 8; i += 1) {
      b.box(0.4, 0.04, 0.15, i % 2 ? '#b98a58' : '#c99a66', { at: at(i, 0, 0) });
      [-1, 1].forEach(s => {
        if (i % 2 === 0) b.box(0.035, 0.22, 0.035, VERMILION, { at: at(i, s * 0.2, 0.09) });
        if (i < 8) b.limb(at(i, s * 0.2, 0.18), at(i + 1, s * 0.2, 0.18), 0.02, 0.02, VERMILION);
      });
    }
  }
  if (isLit) {
    // 今日の灯り。昼でも分かるよう、小さな提灯を下げる
    [-1, 1].forEach(s => {
      b.limb([s * 0.72, 0.02, 0.8], [s * 0.72, 0.52, 0.8], 0.016, 0.014, '#7a5236');
      b.ball(0.095, '#ffc15a', { at: [s * 0.72, 0.5, 0.8], size: [1, 1.25, 1], glow: true }, 14);
      [-1, 1].forEach(k => b.cylinder(0.05, 0.05, 0.025, '#33292a', { at: [s * 0.72, 0.5 + k * 0.115, 0.8] }, 12));
      b.light(s * 0.72, 0.5, 0.8);
    });
  }
  return b;
};
