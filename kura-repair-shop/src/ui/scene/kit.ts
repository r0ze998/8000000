/** 小道具を組む道具箱。箱・筒・挽物・管を置いていき、最後に素材ごとの一つの形にまとめて、描く回数を抑える */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { slab, tinted } from './Room';
import type { P3 } from './places';
import { board, canvasTex } from './textures';
import { dyed } from './Town';

export type P2 = readonly [number, number];
const O: P3 = [0, 0, 0];
export const FONT = "'Shippori Mincho', 'Hiragino Mincho ProN', serif";
/** 屋内の、無地の素材 */
const cache = new Map<string, THREE.MeshPhysicalMaterial>();
export function stuff(color: number, rough = 0.7, o: { metal?: number; coat?: number; glass?: number } = {}): THREE.MeshPhysicalMaterial {
  const key = [color, rough, o.metal, o.coat, o.glass].join(); let m = cache.get(key);
  if (!m) cache.set(key, (m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: o.metal ?? 0, clearcoat: o.coat ?? 0, clearcoatRoughness: 0.2, side: THREE.DoubleSide, transparent: !!o.glass, opacity: o.glass ?? 1 }))); return m;
}
/** 字や柄を描いた面 */
const drawn = new Map<string, THREE.MeshStandardMaterial>();
export function sheet(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rough = 0.9): THREE.MeshStandardMaterial {
  let m = drawn.get(key); if (!m) drawn.set(key, (m = new THREE.MeshStandardMaterial({ map: canvasTex(board(w, h, draw), true, THREE.RepeatWrapping), roughness: rough, side: THREE.DoubleSide }))); m.userData.flat = true; return m;
}
/** 縦書きの字 */
export function tate(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, ink = '#1d1713', weight = 700, step = 1.1) { g.fillStyle = ink; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...s].forEach((c, i) => g.fillText(c, x, y + (i - (s.length - 1) / 2) * size * step)); }
/** 決まった並びの乱数。毎回同じ散らかり方になる */
export const roll = (seed: number) => { let s = (seed * 2654435761) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/** 無地の素材は、手触りの近いものどうしで一つにまとめ、色は頂点へ移す */
const pools = new Map<string, THREE.MeshPhysicalMaterial>();
export function pool(m: THREE.Material): THREE.Material | null {
  if (m instanceof THREE.MeshStandardMaterial && m.map && m.normalMap) return tinted(m);
  if (!(m instanceof THREE.MeshStandardMaterial) || m.map || m.transparent || m.vertexColors) return null; const rough = Math.max(0.05, Math.round(m.roughness * 5) / 5);
  if (m.userData.k !== undefined) return dyed(rough, m.userData.k > 1.1 ? 1.3 : 1); if (m.emissive.getHex() || !(m instanceof THREE.MeshPhysicalMaterial)) return null;
  const metal = Math.round(m.metalness * 2) / 2, coat = m.clearcoat ? 0.8 : 0, key = [rough, metal, coat].join(); let p = pools.get(key); if (!p) pools.set(key, (p = new THREE.MeshPhysicalMaterial({ roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: 0.2, side: THREE.DoubleSide, vertexColors: true }))); return p;
}

/** 広い場所に散った物は、一区画ごとに分けてまとめる。映らない区画と、影の届かない区画を、丸ごと省ける */
const PLOT = 14, LEAST = 4000;
const count = (g: THREE.BufferGeometry) => g.index!.count / 3;
function plots(l: THREE.BufferGeometry[]): THREE.BufferGeometry[][] {
  if (l.reduce((n, g) => n + count(g), 0) < LEAST * 2) return [l];
  const cells = new Map<string, { n: number; l: THREE.BufferGeometry[] }>(), c = new THREE.Vector3();
  for (const g of l) { g.computeBoundingBox(); g.boundingBox!.getCenter(c); const key = `${Math.floor(c.x / PLOT)},${Math.floor(c.z / PLOT)}`; let s = cells.get(key); if (!s) cells.set(key, (s = { n: 0, l: [] })); s.n += count(g); s.l.push(g); }
  const out: THREE.BufferGeometry[][] = [], rest: THREE.BufferGeometry[] = []; for (const s of cells.values()) if (s.n < LEAST) rest.push(...s.l); else out.push(s.l); if (rest.length) out.push(rest); return out;
}

export class Kit {
  private bag = new Map<THREE.Material, THREE.BufferGeometry[]>(); private now = new THREE.Matrix4();
  /** 場所を移して、その中で組む */
  at(p: P3, r: P3, s: number | P3, f: () => void) { const was = this.now.clone(), k: P3 = typeof s === 'number' ? [s, s, s] : s; this.now.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...k))); f(); this.now.copy(was); }
  add(g: THREE.BufferGeometry, m: THREE.Material, p: P3 = O, r: P3 = O, s: P3 | number = 1) { const k: P3 = typeof s === 'number' ? [s, s, s] : s, c = g.clone(); for (const n of Object.keys(c.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') c.deleteAttribute(n); /* 押し出した形には索引がない。揃えないと、一つにまとめられない */ if (!c.index) c.setIndex(Array.from({ length: c.attributes.position!.count }, (_, i) => i)); c.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...k)).premultiply(this.now)); const l = this.bag.get(m); if (l) l.push(c); else this.bag.set(m, [c]); return this; }
  box(m: THREE.Material, s: P3, p: P3 = O, r: P3 = O, per = 9) { return this.add(slab(s[0], s[1], s[2], per), m, p, r); }
  rod(m: THREE.Material, r0: number, r1: number, h: number, p: P3 = O, r: P3 = O, n = Math.max(r0, r1) < 0.2 ? 7 : 14) { return this.add(new THREE.CylinderGeometry(r1, r0, h, n), m, p, r); }
  ball(m: THREE.Material, r: number, p: P3 = O, s: P3 | number = 1, rot: P3 = O, n = r < 0.2 ? 8 : r < 0.5 ? 12 : 16) { return this.add(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), m, p, rot, s); }
  turn(m: THREE.Material, pts: readonly P2[], p: P3 = O, r: P3 = O, s: P3 | number = 1, n = 28) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), m, p, r, s); }
  ring(m: THREE.Material, r: number, t: number, p: P3 = O, rot: P3 = O, arc = Math.PI * 2, n = r < 0.7 ? 18 : 28) { return this.add(new THREE.TorusGeometry(r, t, t < 0.1 ? 4 : t < 0.2 ? 6 : 8, n, arc), m, p, rot); }
  face(m: THREE.Material, w: number, h: number, p: P3 = O, r: P3 = O) { return this.add(new THREE.PlaneGeometry(w, h), m, p, r); }
  /** 点をつなぐ管。縄・針金・枝 */
  line(m: THREE.Material, pts: readonly P3[], r: number, n = pts.length * 6, sides = 6) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), n, r, sides), m); }
  /** 二点の間のまっすぐな棒 */
  bar(m: THREE.Material, a: P3, b: P3, r: number, n = 8) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q), c = A.add(B).multiplyScalar(0.5); return this.rod(m, r, r, d.length(), [c.x, c.y, c.z], [e.x, e.y, e.z], n); }
  /** たるんだ電線 */
  sag(m: THREE.Material, a: P3, b: P3, drop: number, r = 0.05) { const pts: P3[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } return this.line(m, pts, r, 24, 4); }
  make(cast = true): THREE.Group {
    const g = new THREE.Group(), sets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const [m, l] of this.bag) { const p = pool(m), c = (m as THREE.MeshStandardMaterial).color; if (p) for (const q of l) { const n = q.attributes.position!.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); } const k = p ?? m, was = sets.get(k); if (was) was.push(...l); else sets.set(k, [...l]); }
    for (const [m, all] of sets) for (const l of m.transparent ? [all] : plots(all)) { const x = new THREE.Mesh(mergeGeometries(l), m); l.forEach((q) => q.dispose()); x.castShadow = cast && !m.transparent && !m.userData.flat; x.receiveShadow = true; g.add(x); } this.bag.clear(); return g;
  }
}
export const build = (f: (k: Kit) => void, cast = true) => { const k = new Kit(); f(k); return k.make(cast); };
export const discard = (g: THREE.Group) => g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
