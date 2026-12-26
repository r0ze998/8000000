/** 人形の骨組み。胴の形を一つにまとめたあと、腕・足・座る形へ動かせるようにする */
import * as THREE from 'three';

export type V3 = readonly [number, number, number];
/** 体の構え。角度はラジアン。腕は [前へ上げる・外へ開く・ひねる] */
export interface Pose { /** 歩みの拍 */ step: number; /** 歩きの強さ 0〜1 */ gait: number; /** 正座の深さ 0〜1 */ sit: number; l: V3; r: V3; /** 上体の前傾 */ lean: number; /** 上体のひねり */ twist: number }
export const REST: Pose = { step: 0, gait: 0, sit: 0, l: [0, 0, 0], r: [0, 0, 0], lean: 0, twist: 0 };
/** 正座で腰の下がる量と、腰の高さ */
export const SINK = 1.95, HIP = 3.4;
const ARM: V3 = [1.42, 6.05, 0], LEG: V3 = [0.6, HIP, 0];
/** その形がどこに付くか。手に持つ物は、両方の腕に半分ずつ */
export type Limb = 'body' | 'left' | 'right' | 'held' | 'foot';

const smooth = THREE.MathUtils.smoothstep;
/** 立ち姿の点を、正座へ移す。腰から下を膝の山に畳み、裾を広げ、足は体の下へしまう */
export function kneel(x: number, y: number, z: number, limb: Limb, o: THREE.Vector3): THREE.Vector3 {
  if (limb === 'foot') return o.set(x * 0.8, 0.25 + y * 0.5, z - 1.5);
  if (y >= HIP || limb === 'left' || limb === 'right' || limb === 'held') return o.set(x, y - SINK, z);
  const k = 1 - Math.max(0, y) / HIP, fwd = smooth(z, -0.9, 1.5), out = Math.sqrt(Math.min(1, k * 1.7)); return o.set(x * (1 + 0.2 * out), y * (HIP - SINK) / HIP, z * (1 + 0.12 * out) + 1.55 * fwd * out - 0.35 * (1 - fwd) * out);
}
/** 骨の重み。[胴, 左腕, 右腕, 左足, 右足] */
export function weigh(x: number, y: number, z: number, limb: Limb, w: number[]): void {
  w.fill(0);
  if (limb === 'held') { w[1] = w[2] = 0.5; return; }
  if (limb === 'left' || limb === 'right') { const s = limb === 'left' ? -1 : 1, k = smooth(Math.hypot(x - s * 1.18, y - 6.28, z + 0.05), 0.15, 1.35); w[0] = 1 - k; w[s < 0 ? 1 : 2] = k; return; }
  const k = limb === 'foot' ? 1 : smooth(HIP - y, 0.1, 2.6), r = smooth(x, -0.5, 0.5); w[0] = 1 - k; w[3] = k * (1 - r); w[4] = k * r;
}

/** まとめた形に、骨の重みと座った形を書き込む */
export function flex(g: THREE.BufferGeometry, limb: Limb): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, c = p.count, si = new Uint8Array(c * 4), sw = new Float32Array(c * 4), mp = new Float32Array(c * 3), mn = new Float32Array(c * 3), w = [0, 0, 0, 0, 0], a = new THREE.Vector3(), b = new THREE.Vector3(), j = new THREE.Matrix3(), e = 1e-3, q = new THREE.Vector3(), d = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < c; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); weigh(x, y, z, limb, w); w.map((v, k) => [v, k] as const).filter(([v]) => v > 0).slice(0, 4).forEach(([v, k], s) => { si[i * 4 + s] = k; sw[i * 4 + s] = v; });
    kneel(x, y, z, limb, a); mp[i * 3] = a.x - x; mp[i * 3 + 1] = a.y - y; mp[i * 3 + 2] = a.z - z;
    // 面の向きは、移し方の傾きから求める
    for (let k = 0; k < 3; k++) { kneel(x + (k === 0 ? e : 0), y + (k === 1 ? e : 0), z + (k === 2 ? e : 0), limb, b); d[k]!.subVectors(b, a).divideScalar(e); } j.set(d[0]!.x, d[1]!.x, d[2]!.x, d[0]!.y, d[1]!.y, d[2]!.y, d[0]!.z, d[1]!.z, d[2]!.z); q.set(n.getX(i), n.getY(i), n.getZ(i)); if (Math.abs(j.determinant()) > 1e-6) q.applyMatrix3(j.invert().transpose()).normalize(); mn[i * 3] = q.x - n.getX(i); mn[i * 3 + 1] = q.y - n.getY(i); mn[i * 3 + 2] = q.z - n.getZ(i);
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.userData.kneel = [mp, mn]; return g;
}
/** まとめたあとの形へ、座った形を渡す */
export function fold(g: THREE.BufferGeometry, parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const [k, name] of [[0, 'position'], [1, 'normal']] as const) { const all = new Float32Array(g.attributes.position!.count * 3); let at = 0; for (const p of parts) { const v = (p.userData.kneel as [Float32Array, Float32Array])[k]; all.set(v, at); at += v.length; } g.morphAttributes[name] = [new THREE.BufferAttribute(all, 3)]; } g.morphTargetsRelative = true; return g;
}

const T = new THREE.Matrix4(), B = new THREE.Matrix4(), E = new THREE.Euler();
/** c を中心に回す */
const about = (m: THREE.Matrix4, c: V3, dy: number, rx: number, ry: number, rz: number, lift = 0) => m.makeTranslation(c[0], c[1] + dy + lift, c[2]).multiply(T.makeRotationFromEuler(E.set(rx, ry, rz))).multiply(B.makeTranslation(-c[0], -c[1] - dy, -c[2]));
export class Rig {
  readonly bones = Array.from({ length: 5 }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; });
  readonly skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
  readonly skins: THREE.SkinnedMesh[] = [];
  constructor(private chest: THREE.Group, private head: THREE.Group, private headY: number) { chest.add(...this.bones); }
  add(m: THREE.SkinnedMesh) { m.bind(this.skeleton, new THREE.Matrix4()); m.frustumCulled = false; this.skins.push(m); }
  set(p: Pose) {
    const dy = -SINK * p.sit, walk = p.gait * (1 - p.sit), s = Math.sin(p.step), c = Math.cos(p.step), arm = (i: 1 | 2, a: V3) => { const k = i === 1 ? -1 : 1; about(this.bones[i]!.matrix, [ARM[0] * k, ARM[1], ARM[2]], dy, -a[0] + walk * 0.1 * s * k, a[1] * k, a[2] * k); };
    arm(1, p.l); arm(2, p.r);
    // 裾さばきは小さく、足は交互に浮く
    for (const [i, k] of [[3, -1], [4, 1]] as const) about(this.bones[i]!.matrix, [LEG[0] * k, LEG[1], LEG[2]], 0, -walk * 0.3 * s * k, 0, 0, walk * 0.2 * Math.max(0, c * k));
    for (const b of this.bones) b.matrixWorldNeedsUpdate = true; for (const m of this.skins) m.morphTargetInfluences![0] = p.sit;
    this.chest.rotation.set(p.lean, p.twist, 0); const q = this.headY + dy; this.head.position.set(Math.sin(p.twist) * Math.sin(p.lean) * q, q * Math.cos(p.lean), q * Math.sin(p.lean) * Math.cos(p.twist));
  }
}
/** 構えを少しずつ近づける */
export const ease = (a: Pose, b: Pose, k: number): Pose => { const m = (x: number, y: number) => x + (y - x) * k, v = (x: V3, y: V3): V3 => [m(x[0], y[0]), m(x[1], y[1]), m(x[2], y[2])]; return { step: b.step, gait: m(a.gait, b.gait), sit: m(a.sit, b.sit), l: v(a.l, b.l), r: v(a.r, b.r), lean: m(a.lean, b.lean), twist: m(a.twist, b.twist) }; };
