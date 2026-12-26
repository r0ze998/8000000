// 境内のまわりの小島。1マス 1、地面の高さは 0、正面は手前（z の正の向き）。社は別に載せる

import * as THREE from 'three';
import { getIsland } from '../constants/islands';
import { IslandId, PartId, Season } from '../types';
import { ModelBuilder } from './modelBuilder';
import { buildPart } from './models';
import { createRandom } from './noise';
import { buildIslet } from './terrain';

type Vec3 = [number, number, number];

const STONE = ['#cfcabb', '#beb9a9', '#d9d4c6'];
const ROCK = ['#a8a294', '#8f8a7e', '#bdb7a8'];
const SAND: [string, string] = ['#f1e8d3', '#e4d7b8'];
const SNOWY_SAND: [string, string] = ['#f3efe6', '#e9e8e4'];
const MOSS: [string, string] = ['#8fb35a', '#a3c069'];
const WATER = '#6fc0cf';
const FOAM = '#eefafb';

/** 水の落ちる所。島の縁の、右寄りの手前 */
export const FALL = { x: 1.5, z: 2.3, width: 0.72, length: 4.6 } as const;

/** 木と、島ごとの景色 */
const SCENES: Record<IslandId, (b: ModelBuilder, add: (id: PartId, at: Vec3, scale?: number, turn?: number) => void, random: () => number) => void> = {
  hana: (b, add) => {
    add('sakura-2', [0.1, 0, -1.45], 1.5);
    add('sakura-1', [-1.45, 0, -1.05], 1.05, 1.2);
    add('nanohana-1', [1.35, 0, -0.95], 0.9);
    add('nanohana-1', [-1.75, 0, 1.0], 0.62, 1);
    add('suisen-1', [1.72, 0, 1.02], 0.6);
  },
  momiji: (b, add) => {
    add('maple-2', [0.55, 0, -1.6], 1.5);
    add('maple-1', [-1.25, 0, -1.45], 1.15, 2);
    add('moss-1', [1.75, 0, -0.6], 0.95);
    add('moss-1', [-2.0, 0, -0.45], 0.8, 2);
    add('moss-1', [0.95, 0, 1.75], 0.7, 1);
    add('kikyo-1', [-1.15, 0, 1.65], 0.7);
  },
  matsu: (b, add, random) => {
    add('pine-2', [-0.5, 0, -1.6], 1.45);
    add('pine-1', [1.5, 0, -1.2], 1.1, 2);
    [[2.02, -0.35, 0.3, 0.5], [1.78, -0.2, 0.17, 0.25], [-2.05, -0.55, 0.26, 0.34], [0.72, 1.86, 0.2, 0.26], [0.98, 1.72, 0.13, 0.15]].forEach(([x, z, r, h], i) =>
      b.blob(r as number, ROCK[i % 3] as string, random, { at: [x as number, (h as number) * 0.42, z as number], size: [1.05, (h as number) / (r as number), 0.9], snow: true })
    );
    // 砂紋。岩のまわりを、波のように囲む
    [[0.82, 1.8], [2.02, -0.35]].forEach(([cx, cz]) => {
      for (let ring = 0; ring < 3; ring += 1) {
        const radius = 0.4 + ring * 0.13;
        for (let i = 0; i < 26; i += 1) {
          const a = (i / 26) * Math.PI * 2;
          const [x, z] = [(cx as number) + Math.cos(a) * radius, (cz as number) + Math.sin(a) * radius * 0.8];
          if (Math.hypot(x, z) > 2.25) continue;
          b.box(radius * 0.26, 0.012, 0.028, '#cdbd97', { at: [x, 0.05, z], turn: [0, -a + Math.PI / 2, 0], ground: true });
        }
      }
    });
  },
  taki: (b, add, random) => {
    add('cedar-2', [-0.75, 0, -1.95], 1.5);
    add('cedar-1', [0.75, 0, -2.0], 1.5, 1);
    add('cedar-1', [-1.95, 0, -1.25], 1.35, 2);
    add('cedar-1', [2.05, 0, -1.15], 1.2, 3);
    add('moss-1', [-0.75, 0, 1.9], 0.7);
    // 泉から縁へ流れ、滝になって落ちる
    const points: Array<[number, number, number]> = [[0.42, 0.78, 0.5], [0.66, 1.05, 0.44], [0.92, 1.36, 0.36], [1.16, 1.7, 0.34], [FALL.x - 0.03, FALL.z - 0.05, 0.36]];
    points.forEach(([x, z, r], i) => {
      b.add(new THREE.CylinderGeometry(r, r, 0.03, 22), WATER, { at: [x, 0.05, z], ground: true });
      const next = points[i + 1];
      if (!next) return;
      const length = Math.hypot(next[0] - x, next[1] - z);
      const turn = Math.atan2(next[0] - x, next[1] - z);
      b.box(r + next[2], 0.03, length, WATER, { at: [(x + next[0]) / 2, 0.05, (z + next[1]) / 2], turn: [0, turn, 0], ground: true });
    });
    [[0.3, 0.72, 0.3], [0.52, 0.9, 0.2], [0.8, 1.2, 0.22], [1.08, 1.6, 0.2], [1.3, 1.92, 0.3]].forEach(([x, z, w], i) =>
      b.box(w as number, 0.006, 0.02, i % 2 ? FOAM : '#a9dfe6', { at: [x as number, 0.069, z as number], turn: [0, 0.6 + i * 0.1, 0], ground: true })
    );
    [[-0.1, 0.72, 0.13], [0.02, 1.08, 0.16], [0.32, 1.42, 0.13], [0.62, 1.76, 0.17], [1.0, 2.3, 0.18], [0.8, 0.52, 0.12], [1.12, 0.86, 0.16], [1.42, 1.34, 0.14], [1.9, 1.94, 0.18]].forEach(([x, z, r], i) =>
      b.blob(r as number, ROCK[i % 3] as string, random, { at: [x as number, 0.05, z as number], size: [1.1, 0.85, 1], snow: true })
    );
  }
};

/**
 * growth は、遠くに見えているだけの 0 から、渡れる 1 まで。
 * filled は祀った社の数。すべて埋まると、石灯籠に灯がともる
 */
export const buildIsland = (id: IslandId, season: Season, growth: 0 | 1, filled = 0): ModelBuilder => {
  const { size, slots, tree } = getIsland(id);
  // どの季節でも、その島の色を保つ
  const own: Season = season === 'winter' ? 'winter' : id === 'hana' ? 'spring' : id === 'momiji' ? 'autumn' : 'summer';
  const ground = id === 'matsu' ? (season === 'winter' ? SNOWY_SAND : SAND) : id === 'momiji' && season !== 'winter' ? MOSS : undefined;
  const b = buildIslet(own, growth ? size : 1, ground);
  const add = (part: PartId, at: Vec3, scale = 1, turn = 0) => b.graft(buildPart(part, own), { at, scale, turn });
  if (!growth) {
    add(tree, [0, 0, 0], 1.25);
    return b;
  }
  const random = createRandom(size * 100);
  SCENES[id](b, add, random);

  // 入口の鳥居から、それぞれの社へ飛び石をわたす
  const gate: [number, number] = id === 'taki' ? [-0.55, size * 1.02] : [0, size * 0.98];
  if (filled > 0) {
    add('torii-1', [gate[0], 0, gate[1]], 0.66);
    slots.forEach((slot, i) => {
      const end = [slot.x + Math.sin(slot.turn) * 0.72, slot.z + Math.cos(slot.turn) * 0.72] as const;
      const steps = Math.max(2, Math.round(Math.hypot(end[0] - gate[0], end[1] - gate[1]) / 0.3));
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps;
        const x = gate[0] + (end[0] - gate[0]) * t;
        // 鳥居からまっすぐ入り、社の手前で分かれる
        const z = gate[1] - 0.25 + (end[1] - gate[1] + 0.25) * t ** 0.8;
        if (id === 'taki' && x > 0.12 && z > 0.62) continue;
        const r = 0.085 + random() * 0.03;
        b.cylinder(r, r * 1.06, 0.03, STONE[(i + k) % 3] as string, { at: [x, 0.055, z], turn: [0, random() * 3, 0], size: [1.15, 1, 1], ground: true }, 7);
      }
    });
  }
  // 社の台になる敷石
  slots.forEach(({ x, z, turn }) => {
    const pad = b.fresh();
    for (let i = 0; i < 9; i += 1) {
      const [col, row] = [i % 3, Math.floor(i / 3)];
      pad.box(0.32, 0.035, 0.32, STONE[(i * 2 + row) % 3] as string, { at: [(col - 1) * 0.335, 0.05, (row - 1) * 0.335], ground: true });
    }
    b.graft(pad, { at: [x, 0, z], turn });
  });
  if (filled === slots.length) {
    [-1, 1].forEach(s => add('lantern-stone', [gate[0] + s * 0.56, 0, gate[1] - 0.12], 0.56));
  }
  return b;
};

/** 流れ落ちる水。筋を描いた布を、下へ送り続ける */
export const createFall = (): { object: THREE.Mesh; update: (elapsed: number) => void; dispose: () => void } => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  context.fillStyle = '#9fdbe5';
  context.fillRect(0, 0, 64, 256);
  const random = createRandom(12);
  for (let i = 0; i < 70; i += 1) {
    context.fillStyle = ['#ffffff', '#d3f1f5', '#7cc6d6'][i % 3] as string;
    const [x, y, h] = [random() * 62, random() * 256, 24 + random() * 70];
    // 上下がつながるよう、はみ出した分を反対側にも描く
    [0, -256].forEach(shift => context.fillRect(x, y + shift, 1.5 + (i % 3), h));
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(1, 1.4);
  const rows = 26;
  const geometry = new THREE.PlaneGeometry(FALL.width, 1, 6, rows);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i += 1) {
    const t = 0.5 - position.getY(i);
    const side = position.getX(i) / FALL.width;
    // 縁を越えてから落ち、下へ行くほど広がって消える
    position.setXYZ(i, position.getX(i) * (0.86 + t * 0.4), 0.075 - 0.06 * Math.min(1, t * 9) - t ** 1.25 * FALL.length, Math.sqrt(Math.min(1, t * 5)) * 0.3 + t * 0.16 - side * side * 0.22);
    const alpha = Math.min(1, (1 - t) * 1.5) * (1 - Math.max(0, Math.abs(side) - 0.36) * 4);
    colors.set([1, 1, 1, Math.max(0, alpha)], i * 4);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ map, vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const object = new THREE.Mesh(geometry, material);
  object.position.set(FALL.x, 0, FALL.z + 0.04);
  object.rotation.y = Math.atan2(FALL.x, FALL.z) * 0.9;
  return {
    object,
    update: elapsed => {
      map.offset.y = (elapsed * 0.55) % 1;
    },
    dispose: () => {
      map.dispose();
      material.dispose();
    }
  };
};
