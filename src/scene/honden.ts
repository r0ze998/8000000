// =============================================================================
// 本殿の様式ごとの組み立て。屋根の架け方で様式を描き分ける
// =============================================================================

import * as THREE from 'three';
import { ShrinePaint, ShrineRoofing } from '../types';
import { ModelBuilder } from './modelBuilder';

interface Palette {
  post: string;
  wall: string;
  trim: string;
  door: string;
  floor: string;
  lattice: string;
  gable: string;
  metal: string;
}

const GOLD = '#efbd4a';
const LAMP = '#ffe1a0';

/** 塗りの違い。S 素木、A 古色、V 朱塗り、R 総朱漆、K 黒漆と金、G 金、W 白いコンクリート */
export const PAINTS: Record<ShrinePaint, Palette> = {
  S: { post: '#d9ae76', wall: '#efd2a2', trim: '#c08f58', door: '#b9854f', floor: '#e2bd88', lattice: '#a97a4a', gable: '#f0d3a4', metal: GOLD },
  A: { post: '#7a5236', wall: '#a8794f', trim: '#5f3f2a', door: '#6b472f', floor: '#96694a', lattice: '#4c3324', gable: '#8a5f3f', metal: '#d8a63e' },
  V: { post: '#d63f26', wall: '#fbf6ea', trim: '#b93520', door: '#a92c1b', floor: '#c9573a', lattice: '#3d7f63', gable: '#d63f26', metal: GOLD },
  R: { post: '#a92f20', wall: '#c2452f', trim: '#82231a', door: '#6d1d16', floor: '#9c3a28', lattice: '#4a1b16', gable: '#b53a27', metal: GOLD },
  K: { post: '#2f2829', wall: '#8f2f24', trim: '#e0ab3e', door: '#2a2324', floor: '#4a2a26', lattice: '#d79f36', gable: '#3a2f30', metal: GOLD },
  G: { post: '#3a2f2a', wall: '#e3b03f', trim: '#c08a26', door: '#3a2f2a', floor: '#5a3a2a', lattice: '#8a5f1e', gable: '#e3b03f', metal: '#ffd668' },
  W: { post: '#d8d2c4', wall: '#f3eee2', trim: '#b8b0a0', door: '#8a6b4c', floor: '#cfc8b8', lattice: '#8f8878', gable: '#e4ddce', metal: GOLD },
};

interface Roofing {
  /** 葺き材の筋。2色を交互に置く */
  face: [string, string];
  edge: string;
  ridge: string;
  /** 軒の厚み。檜皮や茅は厚い */
  thick: number;
}

/** 屋根の違い。H 檜皮、K 茅、M 緑青の銅板、C 若い銅板、T 瓦、B 青緑の瓦、R 赤い屋根、P 赤銅 */
export const ROOFINGS: Record<ShrineRoofing, Roofing> = {
  H: { face: ['#7d5c48', '#765643'], edge: '#5a4032', ridge: '#4d3a31', thick: 0.075 },
  K: { face: ['#b79a66', '#ae915e'], edge: '#8d7146', ridge: '#7b613d', thick: 0.095 },
  M: { face: ['#4f9a8a', '#62ab9b'], edge: '#3b7a6e', ridge: '#2f6a60', thick: 0.045 },
  C: { face: ['#7f8f8c', '#8b9b97'], edge: '#62706e', ridge: '#53605f', thick: 0.045 },
  T: { face: ['#565d68', '#697180'], edge: '#444a54', ridge: '#3b4049', thick: 0.05 },
  B: { face: ['#2f8a93', '#46a0a6'], edge: '#246c74', ridge: '#1f5c64', thick: 0.05 },
  R: { face: ['#b04a37', '#bf5a45'], edge: '#8c3a2b', ridge: '#7a3125', thick: 0.045 },
  P: { face: ['#b07f72', '#bb8c7e'], edge: '#8d6157', ridge: '#7b544b', thick: 0.05 },
};

export interface HondenLook {
  roof: ShrineRoofing;
  paint: ShrinePaint;
  /** 正面に千鳥破風、唐破風を付ける */
  chidori?: boolean;
  kara?: boolean;
}

interface Look {
  p: Palette;
  r: Roofing;
  chidori: boolean;
  kara: boolean;
}

// =============================================================================
// 屋根
// =============================================================================

interface Gable {
  /** 棟の長さ */
  w: number;
  span: number;
  h: number;
  y: number;
  z?: number;
  front?: number;
  /** 反りのない古い形 */
  straight?: boolean;
  /** 千木を載せる。long は破風がそのまま突き抜ける神明造の形 */
  chigi?: 'long' | 'short';
  logs?: number;
}

/** 棟が左右に通る切妻屋根 */
const gable = (b: ModelBuilder, { r, p }: Look, o: Gable) => {
  const { w, span, h, y, z = 0, front = span / 2, straight = false, chigi, logs = 0 } = o;
  const bend = straight ? 1 : 1.5;
  b.roof(span, w, h, r.face[0], { at: [0, y, z], front, thickness: r.thick, bend });
  b.roof(span * 0.95, w * 0.95, h * 0.96, p.trim, { at: [0, y - r.thick * 0.7, z], front: front * 0.95, thickness: 0.03, bend, snow: false });
  // 板や瓦の筋。檜皮と茅は筋を立てず、厚い軒で見せる
  if (r.thick < 0.06) {
    const seams = Math.max(4, Math.round(w / 0.15));
    for (let i = 0; i <= seams; i += 1) {
      b.roof(span * 1.005, 0.02, h, r.face[1], { at: [(i / seams - 0.5) * (w - 0.03), y + 0.012, z], front: front * 1.004, thickness: 0.02, bend, snow: false });
    }
  } else {
    b.roof(span * 1.012, w * 1.012, h, r.edge, { at: [0, y - r.thick * 0.45, z], front: front * 1.012, thickness: r.thick * 0.5, bend, snow: false });
  }
  [-1, 1].forEach(side => {
    b.roof(span * 1.01, 0.028, h, p.gable, { at: [side * (w / 2 + 0.01), y - 0.02, z], front: front * 1.01, thickness: 0.06, bend, snow: false });
    b.box(0.02, 0.07, 0.05, p.metal, { at: [side * (w / 2 + 0.028), y + h - 0.12, z] });
  });
  const top = y + h;
  b.box(w + 0.05, 0.05, 0.08, r.ridge, { at: [0, top + 0.012, z] });
  b.box(w + 0.08, 0.02, 0.1, r.face[1], { at: [0, top + 0.044, z], snow: true });
  if (chigi) {
    const lean = chigi === 'long' ? Math.atan2(span / 2, h) : 0.62;
    const length = chigi === 'long' ? 0.42 : 0.32;
    [-1, 1].forEach(x => [-1, 1].forEach(side => {
      const at: [number, number, number] = [x * (w / 2 - (chigi === 'long' ? -0.01 : 0.05)), top + Math.cos(lean) * length * 0.34, z + side * Math.sin(lean) * length * 0.34];
      b.box(0.032, length, 0.04, p.gable, { at, turn: [side * lean, 0, 0] });
      b.box(0.036, 0.026, 0.044, p.metal, { at: [at[0], at[1] + Math.cos(lean) * length * 0.42, at[2] + side * Math.sin(lean) * length * 0.42], turn: [side * lean, 0, 0] });
    }));
  }
  for (let i = 0; i < logs; i += 1) {
    const x = ((i + 0.5) / logs - 0.5) * (w - 0.2);
    b.cylinder(0.03, 0.03, 0.22, p.gable, { at: [x, top + 0.082, z], turn: [Math.PI / 2, 0, 0] }, 8);
    b.cylinder(0.032, 0.032, 0.234, p.metal, { at: [x, top + 0.082, z], turn: [Math.PI / 2, 0, 0], size: [0.72, 1, 0.72] }, 6);
  }
};

interface Hip {
  w: number;
  d: number;
  h: number;
  y: number;
  z?: number;
  /** 上に載る切妻の幅の割合。0 なら寄棟 */
  gableRatio?: number;
  /** 隅の反り上がり */
  lift?: number;
  /** 上を切妻にせず平らに残す */
  skirtOnly?: number;
}

/** 四方に流れる屋根に切妻を載せた、入母屋屋根 */
const hipGable = (b: ModelBuilder, look: Look, o: Hip) => {
  const { r, p } = look;
  const { w, d, h, y, z = 0, gableRatio = 0.7, lift = 0.075, skirtOnly } = o;
  const W = w / 2;
  const D = d / 2;
  const iw = skirtOnly ? W * skirtOnly : gableRatio ? W * gableRatio : Math.max(0.02, W - D * 0.95);
  const id = skirtOnly ? D * skirtOnly : gableRatio ? D * 0.5 : 0.012;
  const rise = skirtOnly || !gableRatio ? h : h * 0.42;
  const at = (side: number, u: number, v: number, drop = 0): [number, number, number] => {
    const t = u * 2 - 1;
    const wide = side < 2 ? W + (iw - W) * v : D + (id - D) * v;
    const deep = side < 2 ? D + (id - D) * v : W + (iw - W) * v;
    const height = y - drop + rise * Math.pow(v, 1.35) + lift * Math.pow(Math.abs(t), 3.2) * (1 - v) * (1 - v);
    const x = t * wide;
    if (side === 0) return [x, height, z + deep];
    if (side === 1) return [-x, height, z - deep];
    if (side === 2) return [deep, height, z - x];
    return [-deep, height, z + x];
  };
  [0, 1, 2, 3].forEach(side => {
    const nu = Math.max(8, Math.round((side < 2 ? w : d) / 0.11) & ~1);
    b.sheet((u, v) => at(side, u, v), nu, 4, r.face);
    // 軒の小口と、軒裏
    b.sheet((u, v) => at(side, u, 0, r.thick * (1 - v)), nu, 1, [r.edge, r.edge], { snow: false });
    b.sheet((u, v) => at(side, 1 - u, v * 0.6, r.thick), 8, 1, [p.trim, p.post], { snow: false });
  });
  // 降り棟
  [[1, 0, 1], [0, 0, 0], [0, 1, 1], [1, 1, 0]].forEach(([, side, end]) => {
    const points = [0, 0.33, 0.66, 1].map(v => at(side as number, end as number, v, -0.014));
    points.slice(1).forEach((to, i) => b.limb(points[i] as [number, number, number], to, 0.022, 0.022, r.ridge));
  });
  if (skirtOnly) return;
  if (gableRatio) {
    const base = y + rise - 0.015;
    const span = id * 2 + 0.07;
    const upper = h - rise;
    // 妻の壁。屋根の反りに合わせて、左右の端にだけ立てる
    const side = Array.from({ length: 6 }, (_, i) => new THREE.Vector2(-id * (1 - i / 5), upper * 0.92 * Math.pow(i / 5, 1.5)));
    const shape = new THREE.Shape([...side, ...side.slice(0, -1).reverse().map(v => new THREE.Vector2(-v.x, v.y))]);
    [-1, 1].forEach(end => {
      b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }), p.wall, { at: [end * (iw - 0.03) - 0.01, base, z], turn: [0, Math.PI / 2, 0] });
      b.box(0.02, upper * 0.6, 0.03, p.post, { at: [end * (iw - 0.02), base + upper * 0.3, z] });
      b.box(0.022, 0.05, 0.06, p.metal, { at: [end * (iw - 0.012), base + upper * 0.52, z] });
    });
    gable(b, look, { w: iw * 2 + 0.05, span, h: upper, y: base, z });
  } else {
    b.box(iw * 2 + 0.1, 0.06, 0.08, r.ridge, { at: [0, y + rise + 0.01, z], snow: true });
  }
};

/** 中央が丸く盛り上がる唐破風 */
const karahafu = (b: ModelBuilder, { r, p }: Look, w: number, h: number, depth: number, y: number, z: number) => {
  const arc = (thick: number, wide: number, d: number, color: string, at: [number, number, number], snow = false) => {
    const line = Array.from({ length: 15 }, (_, i) => {
      const t = (i / 14) * 2 - 1;
      return new THREE.Vector2(t * (w / 2) * wide, h * (0.5 + 0.5 * Math.cos(Math.PI * t)) + h * 0.24 * Math.pow(Math.abs(t), 5));
    });
    const shape = new THREE.Shape([...line, ...[...line].reverse().map(v => new THREE.Vector2(v.x, v.y - thick))]);
    b.add(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), color, { at, snow });
  };
  arc(r.thick, 1, depth, r.face[0], [0, y, z - depth], true);
  arc(0.05, 0.98, 0.03, p.gable, [0, y - 0.028, z - 0.004]);
  arc(0.012, 0.98, 0.034, p.metal, [0, y - 0.07, z - 0.004]);
  b.box(0.05, 0.05, depth, r.ridge, { at: [0, y + h + 0.012, z - depth / 2], snow: true });
  b.box(0.06, 0.07, 0.02, p.metal, { at: [0, y + h - 0.1, z + 0.02] });
};

/** 屋根の正面に載る三角の破風 */
const chidoriHafu = (b: ModelBuilder, look: Look, w: number, h: number, y: number, z: number, depth: number) => {
  const child = b.fresh();
  gable(child, look, { w: depth, span: w, h, y: 0 });
  const shape = new THREE.Shape([new THREE.Vector2(-w * 0.4, 0), new THREE.Vector2(w * 0.4, 0), new THREE.Vector2(0, h * 0.86)]);
  child.add(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }), look.p.wall, { at: [depth / 2 - 0.05, 0, 0], turn: [0, Math.PI / 2, 0] });
  b.graft(child, { at: [0, y, z - depth / 2], turn: -Math.PI / 2 });
};

// =============================================================================
// 壁と床
// =============================================================================

interface Body {
  w: number;
  d: number;
  wall: number;
  /** 床の高さ */
  floor?: number;
  bays?: number;
  x?: number;
  z?: number;
  /** 縁側と階段 */
  veranda?: boolean;
  stairs?: boolean;
  open?: boolean;
}

/** 高床の壁。上端の高さを返す */
const body = (b: ModelBuilder, { p }: Look, o: Body): number => {
  const { w, d, wall, floor = 0.16, bays = 3, x = 0, z = 0, veranda = true, stairs = true, open = false } = o;
  const top = floor + wall;
  b.box(w + 0.16, 0.05, d + 0.16, '#c9c6bb', { at: [x, 0.025, z] });
  for (let i = 0; i <= bays; i += 1) {
    [-1, 1].forEach(side => b.cylinder(0.022, 0.024, top - 0.04, p.post, { at: [x + (i / bays - 0.5) * w, (top + 0.04) / 2, z + side * (d / 2)] }, 6));
  }
  [-1, 1].forEach(side => b.cylinder(0.022, 0.024, top - 0.04, p.post, { at: [x + side * (w / 2), (top + 0.04) / 2, z] }, 6));
  if (!open) {
    b.box(w - 0.02, wall, d - 0.02, p.wall, { at: [x, floor + wall / 2, z] });
    [0.08, 0.66, 0.95].forEach(t => b.box(w + 0.02, 0.024, d + 0.02, p.trim, { at: [x, floor + wall * t, z] }));
    const bay = w / bays;
    const front = z + d / 2;
    for (let i = 0; i < bays; i += 1) {
      const cx = x + ((i + 0.5) / bays - 0.5) * w;
      const isDoor = bays < 3 || Math.abs(i - (bays - 1) / 2) < (bays > 4 ? 1.1 : 0.6);
      const height = wall * 0.6;
      const cy = floor + wall * 0.08 + height / 2;
      b.box(bay * 0.72, height, 0.012, isDoor ? LAMP : p.lattice, { at: [cx, cy, front], glow: isDoor });
      const bars = isDoor ? 4 : 5;
      for (let k = 1; k < bars; k += 1) b.box(isDoor ? 0.012 : 0.008, height, 0.02, isDoor ? p.door : p.post, { at: [cx + (k / bars - 0.5) * bay * 0.72, cy, front + 0.004] });
      if (isDoor) [0.2, 0.55].forEach(t => b.box(bay * 0.72, 0.012, 0.02, p.door, { at: [cx, floor + wall * 0.08 + height * t, front + 0.004] }));
    }
  } else {
    b.box(w, 0.03, d, p.trim, { at: [x, top - 0.03, z] });
  }
  if (veranda) {
    b.box(w + 0.15, 0.028, d + 0.15, p.floor, { at: [x, floor, z] });
    const edge = w / 2 + 0.065;
    const face = d / 2 + 0.065;
    const gap = stairs ? 0.15 : 0;
    [0.05, 0.1].forEach(h => {
      [-1, 1].forEach(side => {
        b.box(0.014, 0.014, d + 0.13, p.post, { at: [x + side * edge, floor + h, z] });
        b.box(edge - gap, 0.014, 0.014, p.post, { at: [x + side * (edge + gap) / 2, floor + h, z + face] });
      });
    });
    [-1, 1].forEach(side => {
      b.box(0.02, 0.13, 0.02, p.post, { at: [x + side * edge, floor + 0.06, z + face] });
      b.ball(0.016, p.metal, { at: [x + side * edge, floor + 0.135, z + face] }, 6);
      if (gap) b.box(0.02, 0.13, 0.02, p.post, { at: [x + side * gap, floor + 0.06, z + face] });
    });
    if (stairs) {
      const steps = Math.max(2, Math.round(floor / 0.06));
      for (let i = 0; i < steps; i += 1) b.box(0.27, 0.026, 0.055, p.floor, { at: [x, floor - ((i + 0.6) / steps) * (floor - 0.04), z + face + 0.025 + i * 0.045] });
    }
  }
  b.box(w + 0.08, 0.035, d + 0.08, p.post, { at: [x, top + 0.01, z] });
  return top;
};

/** 向拝の柱と虹梁 */
const porchPosts = (b: ModelBuilder, { p }: Look, w: number, top: number, z: number) => {
  [-1, 1].forEach(side => {
    b.box(0.036, top, 0.036, p.post, { at: [side * (w / 2), top / 2, z] });
    b.box(0.06, 0.03, 0.06, p.metal, { at: [side * (w / 2), 0.06, z] });
  });
  b.box(w + 0.08, 0.036, 0.034, p.post, { at: [0, top - 0.03, z] });
  b.box(w * 0.2, 0.034, 0.038, p.metal, { at: [0, top - 0.03, z] });
};

// =============================================================================
// 様式
// =============================================================================

const BAY_WIDTH: Record<number, number> = { 1: 0.5, 2: 0.62, 3: 0.78, 5: 1.02, 7: 1.24, 9: 1.62 };

/** 流造。前の屋根が長く伸びて庇になる */
const nagare = (b: ModelBuilder, look: Look, bays: number) => {
  const w = BAY_WIDTH[bays] ?? 0.78;
  const d = 0.44;
  const top = body(b, look, { w, d, wall: 0.36, bays });
  const front = d / 2 + 0.42;
  const h = 0.36;
  gable(b, look, { w: w + 0.28, span: d + 0.34, h, y: top + 0.05, front, chigi: look.p === PAINTS.S ? 'short' : undefined, logs: look.p === PAINTS.S ? 3 : 0 });
  const drop = (front - (d + 0.34) / 2) * 0.35;
  porchPosts(b, look, Math.min(w, 0.8) * (bays > 3 ? 0.7 : 0.86), top + 0.03 - drop, d / 2 + 0.33);
  if (look.chidori) chidoriHafu(b, look, 0.4, 0.22, top + 0.16, 0.36, 0.42);
  if (look.kara) karahafu(b, look, 0.52, 0.12, 0.46, top - 0.02, front + 0.04);
};

/** 両流造。前にも後ろにも長く流れる */
const ryoNagare = (b: ModelBuilder, look: Look) => {
  const w = 0.98;
  const top = body(b, look, { w, d: 0.5, wall: 0.34, bays: 5 });
  gable(b, look, { w: w + 0.26, span: 1.2, h: 0.44, y: top + 0.0 });
  [-1, 1].forEach(side => [-0.5, -0.17, 0.17, 0.5].forEach(t => b.box(0.03, top, 0.03, look.p.post, { at: [t * w, top / 2, side * 0.48] })));
};

/** 神明造。反りのない茅葺きに、破風が突き抜けた千木と並ぶ鰹木 */
const shinmei = (b: ModelBuilder, look: Look) => {
  const w = 0.94;
  const d = 0.48;
  const top = body(b, look, { w, d, wall: 0.36, floor: 0.2 });
  gable(b, look, { w: w + 0.24, span: d + 0.46, h: 0.42, y: top, straight: true, chigi: 'long', logs: 7 });
  // 妻の外に立つ棟持柱
  [-1, 1].forEach(side => b.cylinder(0.026, 0.03, top + 0.36, look.p.post, { at: [side * (w / 2 + 0.08), (top + 0.36) / 2, 0] }, 8));
};

/** 妻を正面に向けて組み、90度回す */
const facing = (b: ModelBuilder, look: Look, o: Gable, x = 0, z = 0) => {
  const child = b.fresh();
  gable(child, look, o);
  b.graft(child, { at: [x, 0, z], turn: Math.PI / 2 });
};

/** 妻の三角の壁 */
const gableWall = (b: ModelBuilder, color: string, w: number, h: number, y: number, z: number, x = 0) => {
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }), color, { at: [x, y, z - 0.015] });
};

/** 大社造。床が高く、入口が右に寄る */
const taisha = (b: ModelBuilder, look: Look, x = 0) => {
  const { p } = look;
  const w = 0.64;
  const floor = 0.36;
  const top = body(b, look, { w, d: 0.6, wall: 0.36, floor, bays: 2, x, stairs: false });
  facing(b, look, { w: 0.88, span: w + 0.34, h: 0.42, y: top + 0.02, chigi: 'short', logs: 3 }, x);
  gableWall(b, p.wall, w * 0.9, 0.3, top + 0.03, 0.3, x);
  // 右に寄った階段と、その屋根
  const side = x + 0.15;
  for (let i = 0; i < 7; i += 1) b.box(0.22, 0.028, 0.055, p.floor, { at: [side, floor - 0.02 - i * 0.046, 0.4 + i * 0.045] });
  [-1, 1].forEach(s => b.box(0.026, 0.42, 0.026, p.post, { at: [side + s * 0.13, 0.21, 0.72] }));
  const canopy = b.fresh();
  gable(canopy, look, { w: 0.4, span: 0.36, h: 0.12, y: 0 });
  b.graft(canopy, { at: [side, 0.42, 0.6], turn: Math.PI / 2 });
};

/** 住吉造。奥行きが深く、反りのない屋根 */
const sumiyoshi = (b: ModelBuilder, look: Look, x = 0, depth = 0.86) => {
  const w = 0.5;
  const top = body(b, look, { w, d: depth, wall: 0.38, floor: 0.12, bays: 2, x, veranda: false });
  facing(b, look, { w: depth + 0.2, span: w + 0.36, h: 0.36, y: top + 0.02, straight: true, chigi: 'short', logs: depth > 0.7 ? 5 : 3 }, x);
  gableWall(b, look.p.wall, w * 0.94, 0.26, top + 0.03, depth / 2, x);
};

/** 春日造。妻を正面に向け、庇を足す */
const kasuga = (b: ModelBuilder, look: Look, x = 0) => {
  const { p, r } = look;
  const w = 0.38;
  const d = 0.4;
  const top = body(b, look, { w, d, wall: 0.36, floor: 0.2, bays: 1, x });
  facing(b, look, { w: d + 0.2, span: w + 0.32, h: 0.34, y: top + 0.02, chigi: 'short', logs: 2 }, x);
  gableWall(b, p.wall, w * 0.94, 0.24, top + 0.03, d / 2, x);
  const half = (w + 0.3) / 2;
  const slope = (u: number, v: number, drop = 0): [number, number, number] => {
    const t = u * 2 - 1;
    return [x + t * half * (0.86 + 0.14 * v), top + 0.1 - 0.16 * Math.pow(v, 0.8) - drop + 0.04 * Math.pow(Math.abs(t), 3) * v, d / 2 + 0.02 + v * 0.3];
  };
  b.sheet((u, v) => slope(u, 1 - v), 8, 3, r.face);
  b.sheet((u, v) => slope(u, 1, r.thick * (1 - v)), 8, 1, [r.edge, r.edge], { snow: false });
  b.sheet((u, v) => slope(u, v, r.thick), 4, 1, [p.trim, p.trim], { snow: false });
  [-1, 1].forEach(side => b.box(0.028, top - 0.06, 0.028, p.post, { at: [x + side * w * 0.5, (top - 0.06) / 2, d / 2 + 0.25] }));
};

/** 八幡造。前後2つの屋根が、谷を作って並ぶ */
const hachiman = (b: ModelBuilder, look: Look, bays = 3, x = 0) => {
  const w = bays === 3 ? 0.78 : 0.5;
  const child = b.fresh();
  const back = body(child, look, { w, d: 0.34, wall: 0.36, bays, z: -0.27, stairs: false });
  gable(child, look, { w: w + 0.22, span: 0.56, h: 0.32, y: back + 0.03, z: -0.27 });
  const front = body(child, look, { w, d: 0.26, wall: 0.34, bays, z: 0.21 });
  gable(child, look, { w: w + 0.22, span: 0.46, h: 0.26, y: front + 0.03, z: 0.21, front: 0.4 });
  child.box(w + 0.16, 0.03, 0.06, GOLD, { at: [0, back + 0.03, 0.0] });
  porchPosts(child, look, w * 0.8, front - 0.04, 0.52);
  b.graft(child, { at: [x, 0, 0] });
};

/** 入母屋造 */
const irimoya = (b: ModelBuilder, look: Look, o: { w?: number; d?: number; wall?: number; h?: number; porch?: boolean } = {}) => {
  const { w = 0.8, d = 0.54, wall = 0.38, h = 0.46, porch = true } = o;
  const top = body(b, look, { w, d, wall, bays: w > 0.95 ? 5 : 3 });
  hipGable(b, look, { w: w + 0.4, d: d + 0.42, h, y: top + 0.03 });
  if (look.chidori) chidoriHafu(b, look, 0.44, 0.24, top + 0.13, d / 2 + 0.12, 0.42);
  if (!porch) return top;
  if (look.kara) karahafu(b, look, 0.5, 0.13, 0.44, top + 0.0, d / 2 + 0.4);
  else {
    const child = b.fresh();
    child.sheet((u, v) => [(u - 0.5) * (0.62 - 0.04 * v), 0.12 * Math.pow(v, 1.2) + 0.03 * Math.pow(Math.abs(u * 2 - 1), 3) * (1 - v), 0.24 * (1 - v)], 8, 3, look.r.face);
    child.sheet((u, v) => [(u - 0.5) * 0.62, -look.r.thick * (1 - v) + 0.03 * Math.pow(Math.abs(u * 2 - 1), 3), 0.24], 8, 1, [look.r.edge, look.r.edge], { snow: false });
    child.sheet((u, v) => [(0.5 - u) * 0.6, 0.1 * v - look.r.thick, 0.24 * (1 - v)], 4, 1, [look.p.trim, look.p.trim], { snow: false });
    b.graft(child, { at: [0, top - 0.02, d / 2 + 0.18] });
  }
  porchPosts(b, look, 0.48, top - 0.03, d / 2 + 0.36);
  return top;
};

/** 権現造。拝殿と本殿を、低い石の間でつなぐ */
const gongen = (b: ModelBuilder, look: Look, twin = false) => {
  const front = b.fresh();
  irimoya(front, { ...look, chidori: true, kara: true }, { w: twin ? 1.2 : 0.98, d: 0.4, h: 0.42 });
  b.graft(front, { at: [0, 0, 0.3] });
  const back = b.fresh();
  if (twin) nagare(back, { ...look, chidori: true, kara: false }, 7);
  else irimoya(back, { ...look, chidori: false, kara: false }, { w: 0.72, d: 0.44, wall: 0.44, h: 0.5, porch: false });
  b.graft(back, { at: [0, 0.03, -0.5] });
  const link = b.fresh();
  body(link, look, { w: 0.42, d: 0.4, wall: 0.3, bays: 1, veranda: false });
  b.graft(link, { at: [0, 0, -0.12] });
  facing(b, look, { w: 0.62, span: 0.62, h: 0.2, y: 0.5 }, 0, -0.12);
};

/** 浅間造。寄棟の上に、流造の社が載る */
const sengen = (b: ModelBuilder, look: Look) => {
  const top = body(b, look, { w: 1.02, d: 0.76, wall: 0.36, bays: 5 });
  hipGable(b, look, { w: 1.4, d: 1.12, h: 0.26, y: top + 0.03, skirtOnly: 0.5 });
  const upper = b.fresh();
  nagare(upper, look, 3);
  b.graft(upper, { at: [0, top + 0.22, -0.05], scale: 0.8 });
};

/** 尾張造。拝殿、祭文殿、本殿が奥へ並ぶ */
const owari = (b: ModelBuilder, look: Look) => {
  const front = b.fresh();
  const top = body(front, look, { w: 0.6, d: 0.56, wall: 0.36, bays: 3, open: true, floor: 0.12 });
  facing(front, look, { w: 0.8, span: 1.0, h: 0.44, y: top - 0.02 });
  gableWall(front, look.p.wall, 0.56, 0.3, top + 0.01, 0.3);
  b.graft(front, { at: [0, 0, 0.42] });
  const back = b.fresh();
  nagare(back, look, 3);
  b.graft(back, { at: [0, 0.05, -0.42] });
  [-1, 1].forEach(side => {
    b.box(0.3, 0.2, 0.05, look.p.wall, { at: [side * 0.48, 0.16, -0.02] });
    b.roof(0.18, 0.34, 0.07, look.r.face[0], { at: [side * 0.48, 0.28, -0.02], thickness: 0.03 });
  });
};

/** 吉備津造（比翼入母屋造）。大きな屋根に、2つの切妻が前後に並ぶ */
const kibitsu = (b: ModelBuilder, look: Look) => {
  const { p, r } = look;
  const top = body(b, look, { w: 0.98, d: 1.0, wall: 0.36, bays: 5 });
  hipGable(b, look, { w: 1.44, d: 1.46, h: 0.26, y: top + 0.02, skirtOnly: 0.62 });
  const y = top + 0.26;
  b.box(0.86, 0.03, 0.88, r.ridge, { at: [0, y, 0] });
  [-0.23, 0.23].forEach(z => {
    const wall = b.fresh();
    gableWall(wall, p.wall, 0.42, 0.26, 0, 0.41);
    gableWall(wall, p.wall, 0.42, 0.26, 0, -0.41);
    b.graft(wall, { at: [0, y, z], turn: Math.PI / 2 });
    gable(b, look, { w: 0.94, span: 0.5, h: 0.34, y, z, chigi: 'short', logs: 2 });
  });
};

/** 妻入りの入母屋に唐破風の向拝。中山造、織田造など */
const sideways = (b: ModelBuilder, look: Look) => {
  const child = b.fresh();
  const top = body(child, look, { w: 0.74, d: 0.72, wall: 0.4, bays: 3 });
  hipGable(child, look, { w: 1.12, d: 1.08, h: 0.52, y: top + 0.03, gableRatio: 0.72 });
  b.graft(child, { turn: Math.PI / 2 });
  body(b, look, { w: 0.72, d: 0.74, wall: 0.4, bays: 3 });
  karahafu(b, look, 0.56, 0.14, 0.5, top + 0.0, 0.8);
  porchPosts(b, look, 0.46, top - 0.02, 0.7);
};

/** 二階のある社。貫前造、近江造など */
const storied = (b: ModelBuilder, look: Look) => {
  const top = body(b, look, { w: 0.9, d: 0.62, wall: 0.34, bays: 5 });
  hipGable(b, look, { w: 1.24, d: 0.98, h: 0.18, y: top + 0.03, skirtOnly: 0.62 });
  const upper = b.fresh();
  const upperTop = body(upper, look, { w: 0.62, d: 0.4, wall: 0.24, floor: 0.06, bays: 3, stairs: false });
  hipGable(upper, look, { w: 1.02, d: 0.8, h: 0.42, y: upperTop + 0.02 });
  b.graft(upper, { at: [0, top + 0.16, 0] });
  if (look.kara) karahafu(b, look, 0.5, 0.12, 0.46, top + 0.0, 0.62);
  porchPosts(b, look, 0.44, top - 0.02, 0.52);
};

/** 隠岐造。茅葺きの妻入りに、別の屋根の向拝 */
const oki = (b: ModelBuilder, look: Look) => {
  const { p } = look;
  const top = body(b, look, { w: 0.58, d: 0.6, wall: 0.4, bays: 2 });
  facing(b, look, { w: 0.86, span: 0.98, h: 0.5, y: top - 0.02, chigi: 'short', logs: 2 });
  gableWall(b, p.wall, 0.56, 0.34, top, 0.3);
  const porch: Look = { ...look, r: ROOFINGS.C };
  gable(b, porch, { w: 0.74, span: 0.34, h: 0.14, y: top - 0.02, z: 0.46 });
  porchPosts(b, look, 0.5, top - 0.04, 0.54);
};

/** 祇園造。本殿と拝殿を、1つの大屋根で覆う */
const gion = (b: ModelBuilder, look: Look) => {
  irimoya(b, look, { w: 1.12, d: 0.86, wall: 0.38, h: 0.66 });
};

/** 横に翼のつく入母屋。香椎造 */
const kashii = (b: ModelBuilder, look: Look) => {
  irimoya(b, { ...look, chidori: true }, { w: 0.84, d: 0.6, h: 0.5 });
  [-1, 1].forEach(side => {
    const wing = b.fresh();
    body(wing, look, { w: 0.24, d: 0.34, wall: 0.3, bays: 1, stairs: false });
    gable(wing, look, { w: 0.36, span: 0.56, h: 0.22, y: 0.48 });
    b.graft(wing, { at: [side * 0.58, 0, 0] });
  });
};

/** 横に並べる。間隔は社の幅に合わせる */
const row = (count: number, gap: number, draw: (x: number) => void) =>
  Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * gap).forEach(draw);

/** 本殿がなく、山や岩を拝む神社の拝殿 */
const haiden = (b: ModelBuilder, look: Look) => {
  const top = body(b, look, { w: 1.0, d: 0.42, wall: 0.36, bays: 5, open: true });
  hipGable(b, look, { w: 1.36, d: 0.82, h: 0.42, y: top + 0.02 });
  karahafu(b, look, 0.5, 0.13, 0.42, top + 0.0, 0.5);
  porchPosts(b, look, 0.44, top - 0.02, 0.4);
};

/** 様式の記号（種類＋間口の柱間×棟数）から本殿を組む */
export const buildHondenStyle = (b: ModelBuilder, form: string, options: HondenLook) => {
  const look: Look = {
    p: PAINTS[options.paint],
    r: ROOFINGS[options.roof],
    chidori: options.chidori ?? false,
    kara: options.kara ?? false,
  };
  const [, kind = 'naga', bayText, countText] = /^([a-z]+?)(\d*)(?:x(\d))?$/.exec(form) ?? [];
  const bays = Number(bayText || 3);
  const count = Number(countText || 1);

  switch (kind) {
    case 'shin': return shinmei(b, look);
    case 'tai': return row(count === 1 && bays === 2 ? 2 : count, 0.96, x => taisha(b, look, x));
    case 'sumi': return row(count, 0.92, x => sumiyoshi(b, look, x));
    case 'ohtori': return sumiyoshi(b, look, 0, 0.6);
    case 'kasu': return row(count > 1 ? count : bayText === '3' ? 3 : 1, 0.68, x => kasuga(b, look, x));
    case 'ryo': return ryoNagare(b, look);
    case 'hachi': return row(count, 0.86, x => hachiman(b, look, count > 1 ? 1 : 3, x));
    case 'gon': return gongen(b, look, bays === 2);
    case 'iri': irimoya(b, look); return undefined;
    case 'yose': {
      const top = body(b, look, { w: 0.76, d: 0.6, wall: 0.38 });
      return hipGable(b, look, { w: 1.14, d: 1.0, h: 0.44, y: top + 0.03, gableRatio: 0 });
    }
    case 'hiyo': irimoya(b, look, { w: 0.96, d: 0.56, h: 0.44 }); return undefined;
    case 'sen': return sengen(b, look);
    case 'owa': return owari(b, look);
    case 'kibi': return kibitsu(b, look);
    case 'gion': return gion(b, look);
    case 'naka':
    case 'oda': return sideways(b, look);
    case 'oki': return oki(b, look);
    case 'iku':
    case 'oji': return nagare(b, { ...look, chidori: true, kara: true }, 5);
    case 'kashi': return kashii(b, look);
    case 'nuki':
    case 'dome': return storied(b, { ...look, kara: true });
    case 'none': return haiden(b, look);
    case 'kiri': {
      const top = body(b, look, { w: 0.98, d: 0.5, wall: 0.38, bays: 5 });
      return gable(b, look, { w: 1.24, span: 0.94, h: 0.38, y: top + 0.02, chigi: 'short', logs: 5 });
    }
    default:
      return row(count, (BAY_WIDTH[bays] ?? 0.78) + 0.36, x => {
        const child = b.fresh();
        nagare(child, look, bays);
        b.graft(child, { at: [x, 0, 0] });
      });
  }
};
