// 祭りの日の飾り。社殿の前に立てる幟と提灯、年の瀬の注連縄、神前と直会の膳

import * as THREE from 'three';
import { PartId, Season } from '../types';
import { ModelBuilder } from './modelBuilder';
import { buildPart } from './models';

const STRAW = '#d9b765';
const STRAW_DARK = '#b99343';
const WOOD = '#7a5236';
const INK = '#33292a';
const HINOKI = '#e2bd86';
const HINOKI_LIGHT = '#f0d3a2';
const LACQUER = '#a5281c';
const WHITE = '#fffdf8';

type Vec3 = [number, number, number];

/** 真ん中が下がる綱の、t（0〜1）での場所 */
const sag = (t: number, width: number, height: number, z: number, drop: number): Vec3 => [(t - 0.5) * width, height - Math.sin(t * Math.PI) * drop, z];

/** 紅白の丸い提灯 */
const drawChochin = (b: ModelBuilder, [x, y, z]: Vec3, s: number, isRed: boolean) => {
  b.ball(0.1 * s, isRed ? '#ff7a55' : '#ffe9bd', { at: [x, y, z], size: [1, 1.15, 1], glow: true }, 14);
  [-1, 1].forEach(k => b.cylinder(0.05 * s, 0.05 * s, 0.028 * s, INK, { at: [x, y + k * 0.112 * s, z] }, 12));
  b.cylinder(0.004, 0.004, 0.06 * s, INK, { at: [x, y + 0.15 * s, z] }, 5);
};

/** 紙垂 */
const drawShide = (b: ModelBuilder, [x, y, z]: Vec3, s: number) => {
  [0, 1, 2, 3].forEach(i => b.box(0.05 * s, 0.055 * s, 0.006, WHITE, { at: [x + (i % 2 ? 0.026 : 0) * s, y - i * 0.046 * s, z] }));
};

/** 自分の神社の例祭。mikoshi は、参道が空いていて、神輿を持っているとき */
export const buildOwnMatsuri = (season: Season, hasMikoshi: boolean): ModelBuilder => {
  const b = new ModelBuilder(false);
  const add = (id: PartId, at: Vec3, scale: number, turn = 0) => b.graft(buildPart(id, season), { at, scale, turn });
  [-1, 1].forEach(side => {
    add('flag-1', [side * 0.62, 0, 0.5], 0.62);
    b.cylinder(0.016, 0.02, 0.86, WOOD, { at: [side * 0.44, 0.43, 0.52] }, 8);
  });
  // 参道の上に渡した提灯
  const count = 5;
  for (let i = 0; i < 12; i += 1) b.limb(sag(i / 12, 0.88, 0.85, 0.52, 0.09), sag((i + 1) / 12, 0.88, 0.85, 0.52, 0.09), 0.006, 0.006, INK);
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = sag((i + 0.5) / count, 0.88, 0.85, 0.52, 0.09);
    drawChochin(b, [x, y - 0.1, z], 0.62, i % 2 === 0);
  }
  b.light(0, 0.7, 0.55);
  if (hasMikoshi) add('mikoshi-1', [0, 0.02, 0.98], 0.78);
  return b;
};

/** 年の瀬に掛け替えた、新しい注連縄。竹の柱に渡す */
export const buildNewRope = (): ModelBuilder => {
  const b = new ModelBuilder(false);
  [-1, 1].forEach(side => {
    const x = side * 0.46;
    // 斜めに切った三本の竹と、松
    [[0, 0.8, 0], [-0.045, 0.34, 0.04], [0.045, 0.28, 0.04]].forEach(([dx, h, dz]) => {
      b.cylinder(0.024, 0.026, h as number, '#7fae5a', { at: [x + (dx as number), (h as number) / 2, 0.52 + (dz as number)] }, 10);
      [0.3, 0.65].forEach(t => b.cylinder(0.028, 0.028, 0.012, '#5f8d43', { at: [x + (dx as number), (h as number) * t, 0.52 + (dz as number)] }, 10));
    });
    b.cylinder(0.085, 0.09, 0.13, STRAW, { at: [x, 0.065, 0.54] }, 14);
    b.cylinder(0.094, 0.094, 0.02, STRAW_DARK, { at: [x, 0.075, 0.54] }, 14);
    [0, 1, 2, 3, 4].forEach(i => b.ball(0.05, i % 2 ? '#3f7a45' : '#4f8f50', { at: [x + Math.cos(i * 1.26) * 0.07, 0.17, 0.55 + Math.sin(i * 1.26) * 0.05], size: [1, 0.8, 1] }, 8));
    b.ball(0.022, '#d5402f', { at: [x + side * -0.03, 0.2, 0.61] }, 8);
  });
  // 真ん中ほど太い、左綯いの縄
  const steps = 26;
  const at = (i: number) => sag(i / steps, 0.92, 0.74, 0.52, 0.07);
  const thick = (i: number) => 0.018 + Math.sin((i / steps) * Math.PI) * 0.026;
  for (let i = 0; i < steps; i += 1) {
    b.limb(at(i), at(i + 1), thick(i), thick(i + 1), STRAW);
    const [x, y, z] = at(i + 0.5);
    b.add(new THREE.TorusGeometry(thick(i), 0.006, 5, 14), STRAW_DARK, { at: [x, y, z], turn: [0, Math.PI / 2 - 0.55, 0], smooth: true });
  }
  [0.2, 0.4, 0.6, 0.8].forEach(t => {
    const [x, y, z] = sag(t, 0.92, 0.74, 0.52, 0.07);
    drawShide(b, [x, y - 0.06, z + 0.02], 0.9);
  });
  [0.3, 0.5, 0.7].forEach(t => {
    const [x, y, z] = sag(t, 0.92, 0.74, 0.52, 0.07);
    b.cylinder(0.012, 0.03, 0.13, STRAW, { at: [x, y - 0.09, z] }, 10);
  });
  return b;
};

/** 氏神さまの小島に立てる、例祭の幟と提灯 */
export const drawUjigamiFestival = (b: ModelBuilder, season: Season) => {
  [-1, 1].forEach(side => {
    b.graft(buildPart('flag-1', season), { at: [side * 0.84, 0.02, 0.42], scale: 0.78 });
    [0, 1].forEach(i => {
      const at: Vec3 = [side * (0.46 + i * 0.12), 0.5 - i * 0.02, 0.98 - i * 0.16];
      b.limb([at[0], 0.02, at[2]], [at[0], 0.62, at[2]], 0.013, 0.011, WOOD);
      drawChochin(b, at, 0.8, i === 0);
    });
  });
  b.light(0, 0.5, 0.95);
};

// =============================================================================
// 膳
// =============================================================================

const dish = (b: ModelBuilder, x: number, y: number, z: number, r: number, color = WHITE) => {
  b.cylinder(r, r * 0.6, 0.026, color, { at: [x, y + 0.013, z] }, 20);
};

/** 毎月一日に新しくするお供え。米、塩、水。高さおよそ 0.3 */
export const drawOffering = (b: ModelBuilder) => {
  b.box(0.3, 0.13, 0.3, HINOKI_LIGHT, { at: [0, 0.065, 0] });
  b.ball(0.036, WOOD, { at: [0, 0.07, 0.15], size: [1, 1.15, 0.08] }, 12);
  b.box(0.46, 0.018, 0.4, HINOKI, { at: [0, 0.14, 0] });
  [-1, 1].forEach(k => {
    b.box(0.46, 0.04, 0.012, HINOKI_LIGHT, { at: [0, 0.165, k * 0.195] });
    b.box(0.012, 0.04, 0.4, HINOKI_LIGHT, { at: [k * 0.225, 0.165, 0] });
  });
  const y = 0.15;
  // 奥に米、手前に塩と水
  dish(b, 0, y, -0.07, 0.085);
  b.ball(0.07, '#fffef9', { at: [0, y + 0.03, -0.07], size: [1, 0.8, 1] }, 18);
  dish(b, -0.12, y, 0.085, 0.062);
  b.cylinder(0.004, 0.045, 0.075, '#ffffff', { at: [-0.12, y + 0.06, 0.085] }, 18);
  b.cylinder(0.046, 0.034, 0.075, WHITE, { at: [0.12, y + 0.04, 0.085] }, 18);
  b.cylinder(0.05, 0.05, 0.012, WHITE, { at: [0.12, y + 0.083, 0.085] }, 18);
  b.ball(0.012, WHITE, { at: [0.12, y + 0.095, 0.085] }, 8);
};

/** 祭りのあとに皆でいただく、直会の膳 */
const drawNaorai = (b: ModelBuilder) => {
  b.box(0.86, 0.03, 0.6, LACQUER, { at: [0, 0.2, 0] });
  [-1, 1].forEach(k => {
    b.box(0.86, 0.045, 0.02, INK, { at: [0, 0.222, k * 0.3] });
    b.box(0.02, 0.045, 0.6, INK, { at: [k * 0.43, 0.222, 0] });
    [-1, 1].forEach(z => b.box(0.05, 0.19, 0.05, INK, { at: [k * 0.36, 0.095, z * 0.23] }));
  });
  const y = 0.215;
  // 赤飯
  b.cylinder(0.12, 0.075, 0.09, INK, { at: [-0.25, y + 0.045, 0.13] }, 22);
  b.ball(0.105, '#d98f86', { at: [-0.25, y + 0.09, 0.13], size: [1, 0.55, 1] }, 18);
  for (let i = 0; i < 9; i += 1) b.ball(0.014, '#7d2f33', { at: [-0.25 + Math.cos(i * 2.4) * 0.018 * Math.sqrt(i) * 1.5, y + 0.145 - i * 0.003, 0.13 + Math.sin(i * 2.4) * 0.018 * Math.sqrt(i) * 1.5] }, 7);
  // 吸い物
  b.cylinder(0.11, 0.07, 0.09, LACQUER, { at: [0.25, y + 0.045, 0.13] }, 22);
  b.cylinder(0.098, 0.098, 0.008, '#e9c98f', { at: [0.25, y + 0.088, 0.13] }, 22);
  b.ball(0.03, '#fffdf8', { at: [0.23, y + 0.09, 0.14], size: [1, 0.4, 1] }, 10);
  b.box(0.05, 0.008, 0.012, '#4f8f50', { at: [0.28, y + 0.095, 0.12], turn: [0, 0.6, 0] });
  // 鯛
  b.box(0.42, 0.018, 0.2, '#6fa39a', { at: [0.03, y + 0.01, -0.14] });
  b.ball(0.1, '#ec6a56', { at: [0.02, y + 0.06, -0.14], size: [1.45, 0.62, 0.6] }, 18);
  b.ball(0.05, '#ec6a56', { at: [0.19, y + 0.075, -0.14], size: [0.7, 1.05, 0.3] }, 10);
  b.ball(0.012, INK, { at: [-0.085, y + 0.085, -0.095] }, 8);
  [0, 1, 2].forEach(i => b.ball(0.026, '#f08a72', { at: [-0.02 + i * 0.05, y + 0.12, -0.14], size: [1, 0.7, 0.3] }, 8));
  // 御神酒と盃
  const profile = [[0, 0], [0.036, 0], [0.058, 0.09], [0.026, 0.165], [0.016, 0.19], [0.022, 0.205], [0, 0.205]].map(([r, h]) => new THREE.Vector2(r, h));
  b.add(new THREE.LatheGeometry(profile, 20), '#ffffff', { at: [-0.32, y, -0.15], smooth: true });
  dish(b, 0, y, 0.16, 0.06, LACQUER);
  // 箸
  [-1, 1].forEach(k => b.limb([-0.16, y + 0.012, 0.255 + k * 0.012], [0.16, y + 0.012, 0.255 + k * 0.012], 0.006, 0.004, HINOKI));
};

export type FeastPictureId = 'feast-offering' | 'feast-naorai' | 'feast-rope';
export const isFeastPicture = (id: string): id is FeastPictureId => id.startsWith('feast-');

export const buildFeast = (id: FeastPictureId): ModelBuilder => {
  if (id === 'feast-rope') return buildNewRope();
  const b = new ModelBuilder(false);
  if (id === 'feast-offering') drawOffering(b);
  else drawNaorai(b);
  return b;
};
