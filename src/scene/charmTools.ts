// 縁起物の立体を作る道具

import * as THREE from 'three';
import { CharmLook } from '../types';
import { ModelBuilder } from './modelBuilder';

export type Vec3 = [number, number, number];
export type Draw = (b: ModelBuilder, look: CharmLook) => void;

export const C = {
  ink: '#33292a',
  gold: '#efbd4a',
  goldLight: '#ffdf8c',
  goldDark: '#c08a2c',
  hinoki: '#e2bd88',
  hinokiLight: '#f0d3a4',
  hinokiDark: '#a97a4a',
  timber: '#7a5236',
  lacquer: '#4a2b26',
  white: '#fffaf0',
  cream: '#f7e6c8',
  red: '#d63f26',
  redDark: '#a92c1b',
  pink: '#f3a5a0',
  bamboo: '#b9bd6a',
  bambooDark: '#8f9a4e',
  cord: '#d8432b',
};
export const TAU = Math.PI * 2;

// =============================================================================
// 丸い形の上に描く道具
// =============================================================================

/** つぶした球。yaw は左右、pitch は上下の向きで、0 と 0 が正面 */
export interface Egg {
  at: Vec3;
  r: number;
  size?: Vec3;
}

export const onEgg = ({ at, r, size = [1, 1, 1] }: Egg, yaw: number, pitch: number, lift = 1.01): Vec3 => [
  at[0] + Math.sin(yaw) * Math.cos(pitch) * r * size[0] * lift,
  at[1] + Math.sin(pitch) * r * size[1] * lift,
  at[2] + Math.cos(yaw) * Math.cos(pitch) * r * size[2] * lift,
];

export const egg = (b: ModelBuilder, shape: Egg, color: string, sides = 22) => b.ball(shape.r, color, { at: shape.at, size: shape.size }, sides);

/** 丸い模様を、面に沿って貼る。stretch で縦長にも横長にもなる */
export const spot = (b: ModelBuilder, { at, r, size }: Egg, yaw: number, pitch: number, angle: number, color: string, lift = 1.012, stretch: [number, number] = [1, 1]) => {
  const geometry = new THREE.SphereGeometry(r * lift, angle > 0.2 ? 20 : 12, angle > 0.2 ? 5 : 3, 0, TAU, 0, angle);
  const position = geometry.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    // 伸ばしたあとも、球の面から離れないようにする
    point.fromBufferAttribute(position as THREE.BufferAttribute, i);
    point.set(point.x * stretch[0], point.y, point.z * stretch[1]).setLength(r * lift);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.rotateX(Math.PI / 2 - pitch).rotateY(yaw);
  geometry.computeVertexNormals();
  b.add(geometry, color, { at, size, smooth: true });
};

/** 点をつないだ、丸い筆の線 */
export const stroke = (b: ModelBuilder, points: Vec3[], thick: number, color: string, end = thick) => {
  points.slice(1).forEach((to, i) => {
    const at = (k: number) => thick + (end - thick) * (k / (points.length - 1));
    b.limb(points[i] as Vec3, to, at(i), at(i + 1), color);
    b.ball(at(i + 1), color, { at: to }, 6);
  });
  b.ball(thick, color, { at: points[0] }, 6);
};

/** 球の上に引く線 */
export const trace = (b: ModelBuilder, shape: Egg, path: Array<[number, number]>, thick: number, color: string, end = thick) =>
  stroke(b, path.map(([yaw, pitch]) => onEgg(shape, yaw, pitch)), thick, color, end);

export const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** 回して作る器。[半径, 高さ] を下から並べる */
export const turned = (b: ModelBuilder, profile: Array<[number, number]>, color: string, at: Vec3, turn?: Vec3, sides = 26) =>
  b.add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), color, { at, turn, smooth: true });

/** 座布団。角をふくらませ、四隅に房を付ける */
export const cushion = (b: ModelBuilder, color: string, tassel: string, half = 0.27, y = 0) => {
  const shape = new THREE.Shape();
  range(48).forEach(i => {
    const a = (i / 48) * TAU;
    const r = half / Math.pow(Math.pow(Math.abs(Math.cos(a)), 5) + Math.pow(Math.abs(Math.sin(a)), 5), 1 / 5);
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  });
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 3 });
  b.add(geometry.rotateX(-Math.PI / 2), color, { at: [0, y + 0.022, 0] });
  [-1, 1].forEach(x => [-1, 1].forEach(z => {
    b.ball(0.016, tassel, { at: [x * half * 0.97, y + 0.045, z * half * 0.97] }, 8);
    b.cylinder(0.007, 0.019, 0.05, tassel, { at: [x * half * 1.06, y + 0.026, z * half * 1.06], turn: [z * 0.9, 0, -x * 0.9] }, 8);
  }));
};

/** 脚のある、低い塗りの台 */
export const stand = (b: ModelBuilder, w: number, d: number, h: number, color: string, edge = C.gold) => {
  b.box(w, 0.032, d, color, { at: [0, h - 0.016, 0] });
  b.box(w + 0.012, 0.008, d + 0.012, edge, { at: [0, h - 0.026, 0] });
  [-1, 1].forEach(x => [-1, 1].forEach(z => {
    b.box(0.04, h - 0.03, 0.04, color, { at: [x * (w / 2 - 0.035), (h - 0.03) / 2, z * (d / 2 - 0.035)] });
    b.box(0.056, 0.016, 0.056, color, { at: [x * (w / 2 - 0.035), 0.008, z * (d / 2 - 0.035)] });
  }));
};

/** 別に組み立てた物を、好きな向きに傾けて組み込む */
export const place = (b: ModelBuilder, child: ModelBuilder, at: Vec3, turn: Vec3 = [0, 0, 0], scale = 1) => {
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).scale(new THREE.Vector3(scale, scale, scale)).setPosition(...at);
  child.chunks.forEach(chunk => b.chunks.push({ ...chunk, geometry: chunk.geometry.translate(...chunk.at).applyMatrix4(matrix), at: [0, 0, 0] }));
};

/** 小判。正面を向けて立てる */
export const koban = (b: ModelBuilder, at: Vec3, r: number, turn: Vec3 = [0, 0, 0]) => {
  const child = b.fresh();
  child.cylinder(r, r, 0.016, C.gold, { turn: [Math.PI / 2, 0, 0], size: [0.72, 1, 1] }, 26);
  child.add(new THREE.TorusGeometry(r * 0.9, r * 0.07, 6, 26), C.goldLight, { at: [0, 0, 0.008], size: [0.7, 1, 1], smooth: true });
  range(5).forEach(i => child.box(r * 0.62, r * 0.05, 0.004, C.goldDark, { at: [0, r * (0.46 - i * 0.23), 0.0095] }));
  place(b, child, at, turn);
};
