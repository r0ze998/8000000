// 社の中の光。ゆれる火、窓からの光の筋、御扉のすき間からもれる光

import * as THREE from 'three';
import { Sky } from '../types';
import { ROOM_WINDOW } from './room';

/** 時刻ごとの、窓からの光の色と強さ */
const BEAMS: Record<Sky, { color: string; power: number; pane: string }> = {
  dawn: { color: '#ffcfae', power: 0.7, pane: '#ffe6d8' },
  day: { color: '#fff0c4', power: 0.75, pane: '#fffaec' },
  dusk: { color: '#ffa066', power: 0.65, pane: '#ffbe8c' },
  night: { color: '#8fa6ff', power: 0.4, pane: '#4c5f9e' }
};
/** 窓から床へ、光の進む向き。高さ1につき、横と奥行きにどれだけ進むか */
const SLANT = { x: 1.05, z: 0.22 } as const;

/** 透けて明るさを足す面。頂点ごとに濃さを変える */
const createVeil = (positions: number[], alphas: number[], color: string): THREE.Mesh => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(alphas.flatMap(alpha => [1, 1, 1, alpha]), 4));
  const material = new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.raycast = () => undefined;
  return mesh;
};

/** 格子窓から差しこむ光と、床に落ちる格子の影 */
export const createSunbeam = (sky: Sky): THREE.Group => {
  const { color, power, pane } = BEAMS[sky];
  const { x, from, to, bottom, top } = ROOM_WINDOW;
  const group = new THREE.Group();
  const floorAt = (y: number, z: number) => [x + y * SLANT.x, 0.012, z + y * SLANT.z];

  const outside = new THREE.Mesh(new THREE.PlaneGeometry(to - from, top - bottom + 0.06), new THREE.MeshBasicMaterial({ color: pane }));
  outside.rotation.y = Math.PI / 2;
  outside.position.set(x - 0.07, (top + bottom) / 2, (from + to) / 2);
  group.add(outside);

  // 床の明るい升目
  const patch: number[] = [];
  const patchAlpha: number[] = [];
  const [columns, rows] = [10, 5];
  for (let i = 0; i < columns; i += 1) {
    for (let k = 0; k < rows; k += 1) {
      const [z0, z1] = [from + ((to - from) * (i + 0.1)) / columns, from + ((to - from) * (i + 0.9)) / columns];
      const [y0, y1] = [bottom + ((top - bottom) * (k + 0.1)) / rows, bottom + ((top - bottom) * (k + 0.9)) / rows];
      const [a, b, c, d] = [floorAt(y0, z0), floorAt(y1, z0), floorAt(y1, z1), floorAt(y0, z1)] as [number[], number[], number[], number[]];
      patch.push(...a, ...b, ...c, ...a, ...c, ...d);
      patchAlpha.push(...Array.from({ length: 6 }, () => 0.3 * power));
    }
  }
  group.add(createVeil(patch, patchAlpha, color));

  // 宙を渡る光の筋
  const beam: number[] = [];
  const beamAlpha: number[] = [];
  for (let i = 0; i < 5; i += 1) {
    const z = from + ((to - from) * (i + 0.5)) / 5;
    const quad = [[x + 0.03, bottom, z], [x + 0.03, top, z], floorAt(top, z), floorAt(bottom, z)] as [number[], number[], number[], number[]];
    const alpha = [0.11, 0.11, 0.02, 0.02].map(value => value * power);
    [0, 1, 2, 0, 2, 3].forEach(index => {
      beam.push(...(quad[index] as number[]));
      beamAlpha.push(alpha[index] as number);
    });
  }
  group.add(createVeil(beam, beamAlpha, color));
  return group;
};

export interface Flame {
  root: THREE.Group;
  update: (elapsed: number) => void;
}

const drop = (radius: number, height: number) =>
  new THREE.LatheGeometry(
    [[0, 0], [0.72, 0.1], [1, 0.28], [0.8, 0.5], [0.38, 0.76], [0, 1]].map(([r, h]) => new THREE.Vector2((r as number) * radius, (h as number) * height)),
    12
  );

/** ろうそくの火。seed を変えて、左右でゆれをずらす */
export const createFlame = (size: number, seed: number): Flame => {
  const root = new THREE.Group();
  [
    [0.026, 0.115, '#ff9a3c', 0.72],
    [0.017, 0.078, '#ffd873', 0.95],
    [0.009, 0.045, '#fffbe6', 1]
  ].forEach(([radius, height, color, opacity]) => {
    const mesh = new THREE.Mesh(
      drop((radius as number) * size, (height as number) * size),
      new THREE.MeshBasicMaterial({ color: color as string, transparent: true, opacity: opacity as number, depthWrite: false })
    );
    mesh.raycast = () => undefined;
    root.add(mesh);
  });
  return {
    root,
    update: elapsed => {
      const t = elapsed + seed * 7.3;
      const breath = Math.sin(t * 7.1) * 0.05 + Math.sin(t * 13.7) * 0.035 + Math.sin(t * 2.3) * 0.05;
      root.scale.set(1 - breath * 0.6, 1 + breath * 1.6, 1 - breath * 0.6);
      root.rotation.z = Math.sin(t * 1.9) * 0.07 + Math.sin(t * 5.3) * 0.035;
    }
  };
};

/** 閉じた御扉の合わせ目。手を合わせ終えると、中から光がもれる */
export const createDoorGlow = () => {
  const [z, bottom, top] = [-1.392, 0.47, 1.65];
  const root = new THREE.Group();
  const line = (half: number, alpha: number) => {
    const positions = [-half, bottom, z, 0, bottom, z, 0, top, z, -half, bottom, z, 0, top, z, -half, top, z, 0, bottom, z, half, bottom, z, half, top, z, 0, bottom, z, half, top, z, 0, top, z];
    return createVeil(positions, [0, alpha, alpha, 0, alpha, 0, alpha, 0, 0, alpha, 0, alpha], '#ffe08a');
  };
  root.add(line(0.022, 1), line(0.34, 0.5));
  root.visible = false;
  return {
    root,
    setPower: (power: number) => {
      root.visible = power > 0.01;
      root.children.forEach(child => {
        ((child as THREE.Mesh).material as THREE.Material).opacity = power;
      });
    }
  };
};

/** ここで作った物は、材質も自分で持っている */
export const disposeLight = (object: THREE.Object3D) => {
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    (child.material as THREE.Material).dispose();
  });
};
