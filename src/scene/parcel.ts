// おみくじに付いてくる、白い紙の包み。口をひねった一枚の紙が、ほどけて四角く広がる

import * as THREE from 'three';
import { stroke, TAU, Vec3 } from './charmTools';
import { ModelBuilder } from './modelBuilder';
import type { Stage } from './stage';

const AROUND = 72;
const RINGS = 18;
/** 閉じた包みの輪郭。[半径, 高さ]。底、ふくらみ、ひねった首、ひらいた口 */
const SHUT = new THREE.CatmullRomCurve3(
  ([[0, 0.005], [0.2, 0.008], [0.34, 0.09], [0.37, 0.24], [0.27, 0.4], [0.075, 0.51], [0.085, 0.56], [0.2, 0.7], [0.27, 0.78]] as Array<[number, number]>)
    .map(([r, y]) => new THREE.Vector3(r, y, 0))
);
const smooth = (t: number) => t * t * (3 - 2 * t);

export interface Parcel {
  root: THREE.Group;
  /** 0 で閉じ、1 で広がりきる */
  open: (amount: number) => void;
}

export const createParcel = (stage: Stage): Parcel => {
  const root = new THREE.Group();
  const profile = SHUT.getPoints(RINGS);
  const position = new THREE.BufferAttribute(new Float32Array((RINGS + 1) * (AROUND + 1) * 3), 3);
  const paper = new THREE.BufferGeometry();
  paper.setAttribute('position', position);
  const faces: number[] = [];
  for (let i = 0; i < RINGS; i += 1) {
    for (let k = 0; k < AROUND; k += 1) {
      const a = i * (AROUND + 1) + k;
      faces.push(a, a + AROUND + 1, a + 1, a + 1, a + AROUND + 1, a + AROUND + 2);
    }
  }
  paper.setIndex(faces);
  const material = new THREE.MeshToonMaterial({ color: '#fffdf6', gradientMap: stage.solid.gradientMap, side: THREE.DoubleSide });
  const sheet = new THREE.Mesh(paper, material);
  sheet.castShadow = true;
  sheet.receiveShadow = true;

  // 首に結んだ、紅白の水引
  const cord = new ModelBuilder(false);
  ['#cf3a2a', '#fffaf0'].forEach((color, i) => {
    cord.add(new THREE.TorusGeometry(0.092, 0.012, 8, 28), color, { at: [0, 0.515 + i * 0.021, 0], turn: [Math.PI / 2, 0, 0], smooth: true });
    [-1, 1].forEach(x => {
      const y = 0.52 + i * 0.02;
      stroke(cord, ([[0, y, 0.1], [x * 0.09, y + 0.055, 0.13], [x * 0.17, y + 0.02, 0.13], [x * 0.1, y - 0.03, 0.13], [0, y, 0.105]] as Vec3[]), 0.0105, color);
      stroke(cord, ([[0, y, 0.105], [x * 0.06, y - 0.07, 0.17], [x * (0.1 + i * 0.03), y - 0.15, 0.24]] as Vec3[]), 0.0105, color, 0.009);
    });
  });
  const knot = stage.createObject(cord, true, false);
  root.add(sheet, knot);

  let shown = -1;
  const open = (amount: number) => {
    if (amount === shown) return;
    shown = amount;
    const t = smooth(Math.min(1, Math.max(0, amount)));
    for (let i = 0; i <= RINGS; i += 1) {
      const { x: r, y } = profile[i] as THREE.Vector3;
      const v = i / RINGS;
      for (let k = 0; k <= AROUND; k += 1) {
        const a = (k / AROUND) * TAU;
        // 首へ寄るほど、ひだが深い
        const fold = Math.sin(a * 14) * (0.05 + Math.max(0, v - 0.3) * 0.42) * Math.min(1, v * 3);
        const shutR = r * (1 + fold);
        // 広げると四角。折り目の跡が、うっすら残る
        const corner = 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
        const flatR = v * 0.62 * (1 + (corner - 1) * v);
        const flatY = 0.006 + Math.sin(a * 14) * 0.009 * v + Math.pow(v, 5) * 0.05 * corner;
        const radius = shutR + (flatR - shutR) * t;
        // ひらく途中は、縁がいちど大きく持ち上がる
        const lift = Math.sin(t * Math.PI) * v * 0.12;
        const twist = (1 - t) * Math.max(0, v - 0.4) * 0.9;
        position.setXYZ(i * (AROUND + 1) + k, Math.sin(a + twist) * radius, y + (flatY - y) * t + lift, Math.cos(a + twist) * radius);
      }
    }
    position.needsUpdate = true;
    paper.computeVertexNormals();
    // 水引はするりと抜けて、紙の手前へ落ちる
    const slip = Math.min(1, amount * 2.2);
    knot.visible = slip < 1;
    knot.scale.setScalar(1 + slip * 0.7);
    knot.position.set(0, -slip * slip * 0.5, slip * 0.35);
    knot.rotation.x = slip * 0.9;
  };
  open(0);
  return { root, open };
};
