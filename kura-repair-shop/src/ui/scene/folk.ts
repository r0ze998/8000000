/** 十人の客。どの人も、髪・着るもの・持ち物・顔立ちを、暮らしに合わせて一人ずつ組む */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ClientId } from '../../engine';
import { HEAD_R, HEAD_Y, around, band, bundleGeo, clothTex, drape, faceGeo, faceTex, hairGeo, headGeo, lock, mirror, onFace, paper, sleeveGeo, strandTex, surf, vee, wrap, type Face, type Mood, type P, type Weave } from './doll';

export interface Doll { root: THREE.Group; head: THREE.Group; chest: THREE.Group; mood: (m: Mood) => void; dispose: () => void }
export type Folk = Exclude<ClientId, 'matsui'> | 'tokujiro' | 'fusa';
type V = [number, number, number];
const FONT = "'Shippori Mincho', 'Hiragino Mincho ProN', serif";
const FACE: Face = { open: 1, tilt: 0, iris: '#5b3218', brow: '#2a1914', browW: 13, browH: 0, lip: '#b8483c', lipW: 42, blush: 0.3, old: 0, smile: 0.35, lash: 0 };

/** 人形師の道具。作った形・素材・絵を覚えておき、帰ったら片づける */
class Maker {
  readonly root = new THREE.Group(); readonly chest = new THREE.Group(); readonly head = new THREE.Group();
  private bin: { dispose: () => void }[] = []; private faces = new Map<Mood, THREE.CanvasTexture>(); private mask!: THREE.MeshPhysicalMaterial;
  constructor(readonly skinColor: string, readonly old: number) { this.root.add(this.chest, this.head); this.head.position.y = HEAD_Y; }
  keep<T extends { dispose: () => void }>(x: T): T { this.bin.push(x); return x; }
  mat(color: THREE.ColorRepresentation, roughness = 0.6, more: THREE.MeshPhysicalMaterialParameters = {}) { return this.keep(new THREE.MeshPhysicalMaterial({ color, roughness, side: THREE.DoubleSide, ...more })); }
  skin = () => (this.gofun ??= this.mat(this.skinColor, 0.46, { clearcoat: 0.22, clearcoatRoughness: 0.42, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb59a'), emissive: '#f0c9a8', emissiveIntensity: 0.05, side: THREE.FrontSide }));
  private gofun: THREE.MeshPhysicalMaterial | null = null;
  metal = (c: string, r = 0.28) => this.mat(c, r, { metalness: 0.9 });
  cloth(w: Weave, base: string, a: string, b: string, sheet = false, rough = 0.72) { return this.mat('#ffffff', rough, { map: this.keep(clothTex(w, base, a, b, sheet)), sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(base).lerp(new THREE.Color('#ffffff'), 0.4) }); }
  hair(c: string) { return this.mat(c, 0.36, { map: strandTex(), bumpMap: strandTex(), bumpScale: 2.2, clearcoat: 0.25, clearcoatRoughness: 0.45 }); }
  put(g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = this.chest, at: V = [0, 0, 0], rot: V = [0, 0, 0], size: V | number = 1) { const x = new THREE.Mesh(this.keep(g), m); x.position.set(...at); x.rotation.set(...rot); if (typeof size === 'number') x.scale.setScalar(size); else x.scale.set(...size); x.castShadow = x.receiveShadow = true; to.add(x); return x; }
  ball(r: number, m: THREE.Material, to: THREE.Object3D, at: V, size: V | number = 1, rot: V = [0, 0, 0]) { return this.put(new THREE.SphereGeometry(r, 28, 20), m, to, at, rot, size); }
  rod(r: number, len: number, m: THREE.Material, to: THREE.Object3D, at: V, rot: V, r2 = r) { return this.put(new THREE.CylinderGeometry(r2, r, len, 18), m, to, at, rot); }
  /** 頭と顔と耳 */
  face(f: Face, ear = 1) {
    const s = this.skin(); this.put(headGeo(this.old), s, this.head); this.mask = this.keep(new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.44, clearcoat: 0.25, clearcoatRoughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })); const m = this.put(faceGeo(this.old), this.mask, this.head); m.castShadow = false; this.drawn = f; this.mood('calm');
    if (ear) for (const k of [-1, 1]) { const p = onFace(k * 1.6, 1.66, 0), g = new THREE.Group(); g.position.copy(p); g.rotation.set(0.06, k * 0.5, k * -0.1); this.head.add(g); this.ball(0.4 * ear, s, g, [k * 0.04, 0, 0], [0.34, 1.12, 0.74]); this.put(new THREE.TorusGeometry(0.31 * ear, 0.07 * ear, 10, 30), s, g, [k * 0.12, 0.03, 0.02], [0, Math.PI / 2, 0], [0.8, 1.18, 1]); this.ball(0.13 * ear, s, g, [k * 0.08, -0.42 * ear, 0.06]); }
  }
  private drawn!: Face;
  mood = (m: Mood) => { let t = this.faces.get(m); if (!t) this.faces.set(m, t = this.keep(faceTex(this.drawn, m))); this.mask.map = t; this.mask.needsUpdate = true; };
  /** 重ねた手。指は四本と親指 */
  hands(y: number, z: number, x = 0.36) { for (const s of [-1, 1]) this.hand(s, [s * x, y + s * 0.09, z + (s > 0 ? 0.14 : 0)], [0.1, s * 0.12, s * 0.3]); }
  hand(s: number, at: V, rot: V) {
    const g = new THREE.Group(), k = this.skin(); g.position.set(...at); g.rotation.set(...rot); this.chest.add(g); this.ball(0.31, k, g, [s * 0.12, 0, 0], [1.1, 0.92, 0.66]);
    for (let i = 0; i < 4; i++) { const l = [0.36, 0.42, 0.4, 0.3][i]!; this.put(lock([[s * -0.06, 0.2 - i * 0.13, 0.08], [s * (-0.14 - l * 0.4), 0.2 - i * 0.14, 0.17], [s * (-0.12 - l), 0.17 - i * 0.135, 0.07]], (t) => 0.108 * (1 - 0.3 * t) * Math.min(1, Math.sqrt(Math.max(0, 1 - t) * 9))), k, g); }
    this.put(lock([[s * 0.1, 0.16, 0.1], [s * 0.0, 0.34, 0.16], [s * -0.13, 0.42, 0.14]], (t) => 0.12 * Math.min(1, Math.sqrt(Math.max(0, 1 - t) * 8))), k, g); return g;
  }
  sleeves(m: THREE.Material, wrist: V, hang: number, fat = 0, lining: THREE.Material | null = null) { const dark = lining ?? this.mat('#2a1712', 0.9); for (const s of [-1, 1]) { const { tube, mouth } = sleeveGeo(s, new THREE.Vector3(s * wrist[0], wrist[1], wrist[2]), hang, fat); this.put(tube, m); this.put(mouth, dark); } }
  /** 着物。前は本人の左が上。衿・半衿・帯・合わせの線 */
  kimono(body: THREE.Material, sleeve: THREE.Material, eri: THREE.Material, obi: THREE.Material, o: { obi: P; hang: number; wrist: V; eriW?: number; fat?: number; sleeves?: boolean; inner?: THREE.Material }) {
    const [y0, y1] = o.obi, w = o.eriW ?? 0.42, white = this.mat('#f4ede0', 0.75); this.put(wrap(-Math.PI, Math.PI, 0, 7.4, drape(0, 0.16, 3)), body); this.put(vee(y1 - 0.1, 7.3, 0.76, 0.06), o.inner ?? white);
    for (const s of [-1, 1]) this.put(band([[s * 2.7, 7.1], [s * 1.7, 7.12], [s * 0.88, 6.94], [s * 0.42, 6.3], [s * 0.08, 5.65], [s * -0.2, y1 - 0.15]], w * 0.8, 0.12 + (s > 0 ? 0.03 : 0), 0.05), white);
    for (const s of [-1, 1]) this.put(band([[s * 2.7, 6.86], [s * 1.8, 6.88], [s * 1.06, 6.72], [s * 0.62, 6.1], [s * 0.24, 5.45], [s * -0.08, y1 - 0.2]], w, 0.18 + (s > 0 ? 0.05 : 0), 0.07), eri);
    this.put(band([[-0.34, y0 + 0.1], [-0.4, y0 * 0.5], [-0.5, 0.04]], 0.09, 0.05, 0.05), sleeve); this.put(wrap(-Math.PI, Math.PI, y0, y1, (_, v) => 0.2 + 0.05 * Math.sin(Math.PI * v)), obi); if (o.sleeves !== false) this.sleeves(sleeve, o.wrist, o.hang, o.fat);
  }
  /** 羽織。前を開け、紐で留める */
  haori(m: THREE.Material, sleeve: THREE.Material, o: { hang: number; wrist: V; open: number; hem: number; cord: string; fat?: number }) {
    this.put(wrap(o.open, Math.PI * 2 - o.open, o.hem, 6.95, (u, v) => drape(0.26, 0.16, 8)(u, v) + 0.14 * smoothAt(v, 0.6, 1)), m); for (const s of [-1, 1]) this.put(band([[s * 2.7, 6.98], [s * 1.7, 7], [s * 0.98, 6.8], [s * 0.66, 6], [s * (o.open + 0.04), 4.8], [s * (o.open + 0.02), o.hem]], 0.4, 0.4, 0.08), m); this.sleeves(sleeve, o.wrist, o.hang, 0.08 + (o.fat ?? 0));
    const c = this.mat(o.cord, 0.7), y = 4.75, L = surf(-o.open, y, 0.34), R = surf(o.open, y, 0.34); this.put(lock([[L.x, L.y, L.z], [L.x * 0.5, y - 0.2, L.z + 0.14], [0, y - 0.24, L.z + 0.2], [R.x * 0.5, y - 0.2, R.z + 0.14], [R.x, R.y, R.z]], () => 0.055), c); for (const s of [-1, 1]) this.put(lock([[0, y - 0.24, L.z + 0.22], [s * 0.1, y - 0.6, L.z + 0.22], [s * 0.13, y - 1, L.z + 0.18]], (t) => 0.05 + 0.05 * t), c); this.ball(0.12, c, this.chest, [0, y - 0.24, L.z + 0.22]);
  }
  /** 背広。胸元の三角・襟・釦・ズボン */
  suit(m: THREE.Material, s2: THREE.Material, shirt: THREE.Material, o: { deep: number; wrist: V; lapel: number; fat?: number; buttons: string }) {
    for (const s of [-1, 1]) { this.rod(0.72, 2.6, s2, this.chest, [s * 0.76, 1.3, 0], [0, 0, 0], 0.8); this.ball(0.62, this.mat('#1d1412', 0.25, { clearcoat: 1 }), this.chest, [s * 0.76, 0.18, 0.42], [0.95, 0.5, 1.5]); }
    this.put(wrap(-Math.PI, Math.PI, 1.9, 7.4, (u, v) => 0.05 + 0.13 * (1 - v) ** 3 + 0.02 * Math.sin(u * 40) * (1 - v) ** 2), m); this.put(vee(o.deep, 7.35, 0.72, 0.09), shirt); this.sleeves(s2, o.wrist, 0.46, o.fat ?? -0.02, shirt);
    for (const s of [-1, 1]) { this.put(band([[s * 2.7, 7.06], [s * 1.7, 7.08], [s * 1.02, 6.9], [s * 0.72, 6.35], [s * 0.36, (o.deep + 6.2) / 2], [s * 0.02, o.deep - 0.1]], (t) => o.lapel * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.04)) ** 1.5) * (t > 0.92 ? 0.7 : 1), 0.12 + (s > 0 ? 0.05 : 0), 0.06), s2); this.put(band([[s * 0.45, 3.1], [s * 0.86, 3.16]], 0.3, 0.13, 0.05), s2); }
    this.put(band([[0.04, o.deep], [0.06, 3], [0.2, 1.95]], 0.05, 0.16, 0.05), s2); const b = this.mat(o.buttons, 0.3, { clearcoat: 0.6 }); for (const y of [o.deep - 0.35, o.deep - 1.05]) { const p = surf(-0.08, y, 0.2); this.ball(0.12, b, this.chest, [p.x, p.y, p.z], [1, 1, 0.4]); }
  }
  glasses(c: THREE.Material, r: number, square = 1) { const lens = this.mat('#dfeaf0', 0.05, { transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false }), at = [-1, 1].map((s) => onFace(s * 0.365, 1.68, 0.2, this.old)); at.forEach((p, i) => { const s = i ? 1 : -1; this.put(new THREE.TorusGeometry(r, 0.045, 12, 44), c, this.head, [p.x, p.y, p.z], [-0.05, s * 0.3, 0], [1.06, square, 1]); this.put(new THREE.CircleGeometry(r, 36), lens, this.head, [p.x, p.y, p.z], [-0.05, s * 0.3, 0], [1.06, square, 1]).castShadow = false; const e = onFace(s * 1.5, 1.6, 0.1); this.put(lock([[p.x + s * r, p.y + 0.06, p.z - 0.14], [(p.x + s * r + e.x) / 2 + s * 0.2, p.y + 0.1, (p.z + e.z) / 2 + 0.16], [e.x, e.y, e.z]], () => 0.035), c, this.head); }); const [a, b] = at as [THREE.Vector3, THREE.Vector3]; this.put(lock([[a.x + r, a.y + 0.05, a.z + 0.13], [0, a.y + 0.17, a.z + 0.3], [b.x - r, b.y + 0.05, b.z + 0.13]], () => 0.04), c, this.head); }
  /** 頭の上に這わせる房。[角度, 天頂からの角, 浮き] を通る */
  tress(m: THREE.Material, pts: readonly V[], r: number, tip = 0.15, flat = 0.55) { return this.put(lock(pts.map(([a, th, up]) => { const p = onFace(a, th, up); return [p.x, p.y, p.z] as V; }), (t) => r * Math.max(tip * (1 - t), Math.sin(Math.PI * (0.12 + 0.88 * t) ** 0.8) ** 0.7) + 0.004, flat), m, this.head); }
  /** 同じ素材の形を一つにまとめ、描く回数を減らす */
  private weld(box: THREE.Group) { box.updateMatrixWorld(true); const back = box.matrixWorld.clone().invert(), sets = new Map<THREE.Material, { g: THREE.BufferGeometry[]; cast: boolean }>(); box.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const e = sets.get(o.material as THREE.Material) ?? { g: [], cast: o.castShadow }; e.g.push((o.geometry as THREE.BufferGeometry).clone().applyMatrix4(back.clone().multiply(o.matrixWorld))); sets.set(o.material as THREE.Material, e); }); box.clear(); for (const [m, e] of sets) { const x = new THREE.Mesh(this.keep(mergeGeometries(e.g)), m); x.castShadow = e.cast; x.receiveShadow = true; box.add(x); } }
  done(size: number, wide = 1): Doll { this.weld(this.chest); this.weld(this.head); this.root.scale.setScalar(size); this.chest.scale.set(wide, 1, wide); return { root: this.root, head: this.head, chest: this.chest, mood: this.mood, dispose: () => { for (const b of this.bin) b.dispose(); } }; }
}
/** 髪の厚み。生え際で薄く終わる */
const thick = (k: number, wave = 0) => (a: number, j: number) => k * Math.sqrt(Math.max(0, 1 - j ** 6)) + 0.006 + wave * Math.sin(a * 9 + j * 5) * (1 - j);
const bead = (m: Maker, mat: THREE.Material, pts: readonly V[], n: number, r: number, to: THREE.Object3D = m.chest) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), true), p = new THREE.Vector3(); for (let i = 0; i < n; i++) { c.getPointAt(i / n, p); m.put(new THREE.SphereGeometry(i % 27 ? r : r * 1.6, 14, 10), mat, to, [p.x, p.y, p.z]); } };

const MAKE: Record<Folk, () => Doll> = {
  /** 澄。矢絣に、豆腐屋の前掛け。おさげに赤い紐 */
  osumi() {
    const m = new Maker('#f8e6d6', 0); m.face({ ...FACE, open: 1.12, tilt: 0.1, blush: 0.42, lip: '#c4524a', lipW: 36, smile: 0.5, lash: 0.8, browW: 11 });
    const y = m.cloth('yagasuri', '#8d2f3b', '#f1dfcf', '#d9b65c', true), sl = m.cloth('yagasuri', '#8d2f3b', '#f1dfcf', '#d9b65c'), red = m.mat('#c5382f', 0.6), linen = m.mat('#fff', 0.85, { map: m.keep(paper(1024, 1024, (g) => { g.fillStyle = '#efe9da'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 1024; i += 4) { g.fillStyle = `rgba(120,100,70,${0.05 + 0.05 * ((i * 0.618) % 1)})`; g.fillRect(i, 0, 1, 1024); g.fillRect(0, i, 1024, 1); } g.fillStyle = '#27406b'; g.fillRect(0, 962, 1024, 26); g.beginPath(); g.arc(512, 400, 190, 0, 7); g.lineWidth = 20; g.strokeStyle = '#27406b'; g.stroke(); g.font = `700 250px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('豆', 512, 404); })) });
    m.kimono(y, sl, m.mat('#e9c46a', 0.7), m.cloth('stripe', '#d8a94a', '#8f5a22', '#f3e2b0'), { obi: [3.95, 5.05], hang: 1.05, wrist: [0.72, 3.72, 1.72] }); m.put(wrap(-0.92, 0.92, 0.55, 4.2, (u, v) => 0.17 + 0.05 * Math.sin(u * 17) * (1 - v), true), linen); m.put(wrap(-Math.PI, Math.PI, 4.1, 4.4, () => 0.2), m.mat('#27406b', 0.8)); m.hands(3.62, 2.02);
    for (const s of [-1, 1]) m.put(lock([[s * 0.05, 4.28, 1.82], [s * 0.42, 4.5, 1.9], [s * 0.4, 4.16, 1.88], [s * 0.06, 4.26, 1.86]], () => 0.055), m.mat('#27406b', 0.8));
    const h = m.hair('#1d120e'); m.put(hairGeo(around(mirror([[0, 0.9], [0.4, 1.02], [0.8, 1.2], [1.15, 1.62], [1.5, 1.85], [2.2, 2.2], [3.15, 2.3]])), thick(0.075)), h, m.head); for (let i = 0; i < 11; i++) { const a = -0.72 + i * 0.144; m.tress(h, [[a * 0.35, 0.35, 0.16], [a * 0.8, 0.8, 0.2], [a * 1.06, 1.26 + 0.05 * Math.sin(i * 2.3) + Math.abs(a) * 0.12, 0.05]], 0.25, 0.1, 0.4); }
    for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 2.05, -0.95, -0.4), new THREE.Vector3(s * 2.12, -1.8, 0.15), new THREE.Vector3(s * 1.62, -2.7, 1.1), new THREE.Vector3(s * 1.36, -3.75, 1.42)]), p = new THREE.Vector3(); for (let i = 0; i < 15; i++) { c.getPointAt(i / 14, p); const k = 0.36 - i * 0.008; m.ball(k, h, m.head, [p.x + (i % 2 ? 0.11 : -0.11), p.y, p.z], [1, 0.72, 0.8], [0, 0, i % 2 ? 0.6 : -0.6]); } c.getPointAt(1, p); m.rod(0.17, 0.16, red, m.head, [p.x, p.y - 0.12, p.z], [0, 0, 0]); for (const q of [-1, 1]) m.put(lock([[p.x, p.y - 0.12, p.z + 0.12], [p.x + q * 0.4, p.y + 0.12, p.z + 0.2], [p.x + q * 0.38, p.y - 0.24, p.z + 0.2], [p.x, p.y - 0.12, p.z + 0.14]], () => 0.07, 0.5), red, m.head); m.put(lock([[p.x, p.y - 0.15, p.z], [p.x, p.y - 0.45, p.z + 0.03], [p.x - s * 0.06, p.y - 0.72, p.z]], (t) => 0.2 * (1 - t) + 0.02), h, m.head); }
    return m.done(0.98);
  },
  /** 宗庵。宗匠頭巾に十徳、白い眉と顎髭。扇子を持つ */
  soan() {
    const m = new Maker('#f1dcc4', 0.9); m.face({ ...FACE, open: 0.62, old: 0.9, brow: '#e7e2d8', browW: 21, browH: -4, blush: 0.16, lip: '#a45a48', lipW: 38, smile: 0.1, iris: '#43301f' }, 1.12);
    const g = m.cloth('komon', '#59624f', '#a5ad93', '#3c4437', true), gs = m.cloth('komon', '#59624f', '#a5ad93', '#3c4437'), jt = m.cloth('tsumugi', '#26272a', '#4b4d52', '#1b1c1e'), white = m.hair('#f0ece3');
    m.kimono(g, gs, gs, m.mat('#7a6a48', 0.7), { obi: [3.3, 3.95], hang: 0.9, wrist: [0.78, 3.62, 1.66], sleeves: false }); m.haori(jt, jt, { hang: 1.25, wrist: [0.8, 3.7, 1.7], open: 0.42, hem: 1.5, cord: '#26272a' }); m.hands(3.6, 2.0);
    const fan = m.mat('#e6d3a8', 0.5), ink = m.mat('#23160f', 0.35, { clearcoat: 0.7 }); m.rod(0.12, 2.3, fan, m.chest, [0.1, 3.82, 2.38], [0, 0, 1.18], 0.1); m.rod(0.135, 0.75, ink, m.chest, [-0.8, 3.45, 2.38], [0, 0, 1.18]);
    const cap = m.mat('#1b1b1e', 0.62, { sheen: 0.6, sheenColor: new THREE.Color('#6d6d78') }); m.put(new THREE.LatheGeometry([[2.05, 0], [2.13, 0.1], [2.15, 0.35], [2.02, 0.55], [2.08, 0.9], [2.1, 1.5], [1.98, 1.78], [1.6, 1.92], [0, 1.95]].map(([x, y]) => new THREE.Vector2(x, y)), 72), cap, m.head, [0, 0.86, -0.12], [-0.13, 0, 0], [1, 1, 1]);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.tress(white, [[s * (0.2 + i * 0.09), 1.5 - i * 0.02, 0.02], [s * (0.36 + i * 0.09), 1.44 - i * 0.01, 0.09], [s * (0.56 + i * 0.07), 1.53 + i * 0.03, 0.1]], 0.085, 0.2);
    m.put(hairGeo(around(mirror([[0, 0.6], [0.9, 0.7], [1.25, 1.45], [1.45, 1.62], [2, 1.95], [3.15, 2.1]])), thick(0.03)), white, m.head); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.07; m.put(lock([onFace(a, 2.42, 0, 0.9), onFace(a * 1.1, 2.62, 0.2, 0.9)].map((p) => [p.x, p.y, p.z] as V).concat([[a * 1.2, -2.75, 1.75 + Math.abs(a) * -0.6], [a * 0.5, -3.35, 1.72]]), (t) => 0.16 * (1 - t) ** 0.7 + 0.01, 0.6), white, m.head); }
    return m.done(0.96);
  },
  /** 千鶴。藤紫の訪問着、夜会巻きに鼈甲の簪、翡翠の帯留 */
  okami() {
    const m = new Maker('#fbeee2', 0.12); m.face({ ...FACE, open: 0.84, tilt: 0.9, old: 0.12, lip: '#b3202c', lipW: 38, blush: 0.24, lash: 1, smile: 0.3, browW: 9, browH: 8, mole: [62, 22] }, 0.95);
    const k = m.cloth('houmongi', '#57457e', '#e8c9d8', '#2f2550', true, 0.5), ks = m.cloth('houmongi', '#57457e', '#e8c9d8', '#2f2550', false, 0.5), obi = m.cloth('brocade', '#c9a24a', '#7a2f35', '#f3e3b4', false, 0.4), cord = m.mat('#d9707e', 0.55), jade = m.mat('#4f9a78', 0.15, { clearcoat: 1 }), gold = m.metal('#d8b061');
    m.kimono(k, ks, ks, obi, { obi: [3.55, 5.15], hang: 1.35, wrist: [0.7, 3.4, 1.72] }); m.put(wrap(-Math.PI, Math.PI, 5.05, 5.34, (u) => 0.12 + 0.03 * Math.sin(u * 60)), m.mat('#e9b8c0', 0.85)); m.put(wrap(-Math.PI, Math.PI, 4.27, 4.45, () => 0.24), cord); m.ball(0.23, jade, m.chest, [0, 4.36, 1.78], [1.3, 1, 0.5]); m.put(new THREE.TorusGeometry(0.25, 0.04, 10, 36), gold, m.chest, [0, 4.36, 1.84], [0, 0, 0], [1.26, 0.98, 1]); m.put(new THREE.BoxGeometry(2.1, 1.7, 0.7, 4, 4, 2), obi, m.chest, [0, 4.5, -1.75], [0.05, 0, 0]); m.hands(3.18, 1.98);
    const h = m.hair('#150d0c'); m.put(hairGeo(around(mirror([[0, 0.72], [0.35, 0.8], [0.75, 1.02], [1.1, 1.4], [1.4, 1.62], [2, 2.05], [3.15, 2.36]])), (a, j) => (0.12 + 0.07 * Math.exp(-((Math.abs(a) - 1.25) ** 2) / 0.16)) * Math.sqrt(Math.max(0, 1 - j ** 5)) + 0.006), h, m.head); m.ball(1.12, h, m.head, [0, 1.72, -1.4], [1.05, 0.86, 0.92]); for (let i = 0; i < 5; i++) m.put(lock([[-0.95 + i * 0.1, 1.1 + i * 0.3, -0.5 - i * 0.2], [0, 1.9 + i * 0.22, -0.45 - i * 0.26], [0.95 - i * 0.1, 1.1 + i * 0.3, -0.5 - i * 0.2]], (t) => 0.24 * Math.sin(Math.PI * (0.1 + 0.8 * t)), 0.7), h, m.head);
    const tort = m.mat('#a8602a', 0.12, { clearcoat: 1, transparent: true, opacity: 0.94 }); m.rod(0.06, 3, tort, m.head, [0.75, 2.05, -0.75], [0.1, 0.2, -1.02], 0.09); m.ball(0.27, m.mat('#c8362e', 0.15, { clearcoat: 1 }), m.head, [1.95, 2.62, -0.92]); m.put(new THREE.TorusGeometry(0.62, 0.16, 12, 40, Math.PI), tort, m.head, [0, 2.0, -0.28], [-0.5, 0, 0], [1.1, 0.75, 0.6]); for (let i = 0; i < 5; i++) m.ball(0.075, gold, m.head, [1.78 + Math.sin(i) * 0.03, 2.36 - i * 0.17, -0.78]);
    return m.done(1.02, 0.96);
  },
  /** ホイットロック。ツイードの三つ揃いに蝶ネクタイ、丸眼鏡と赤毛の髭。首から写真機 */
  whitlock() {
    const m = new Maker('#fae0cf', 0.35); m.face({ ...FACE, open: 1.02, old: 0.3, iris: '#4f7f9c', brow: '#a5622c', browW: 17, blush: 0.5, lip: '#b8584a', lipW: 40, smile: 0.5, freckle: true }, 1.08);
    const t = m.cloth('tweed', '#6f6047', '#94835f', '#4d4231', true, 0.9), ts = m.cloth('tweed', '#6f6047', '#94835f', '#4d4231', false, 0.9), shirt = m.mat('#f3efe4', 0.75), tie = m.cloth('komon', '#7c2430', '#f0dcc0', '#fff'), brass = m.metal('#c79a4b'), leather = m.mat('#5b321c', 0.45, { clearcoat: 0.35 });
    m.suit(t, ts, shirt, { deep: 4.5, wrist: [0.84, 3.1, 1.62], lapel: 0.62, buttons: '#3a2212' }); m.put(vee(4.3, 5.9, 0.42, 0.13), m.cloth('tweed', '#a5803d', '#c29a50', '#7d5d28')); for (const s of [-1, 1]) m.put(lock([[s * 0.05, 6.55, 1.5], [s * 0.42, 6.72, 1.52], [s * 0.72, 6.6, 1.36]], (q) => 0.09 + 0.2 * q, 0.55), tie); m.ball(0.14, tie, m.chest, [0, 6.55, 1.55]);
    for (const s of [-1, 1]) m.put(band([[s * 1.1, 6.86], [s * 0.72, 6], [s * 0.3, 5], [s * 0.2, 4.4]], 0.13, 0.27, 0.04), leather); m.put(new THREE.BoxGeometry(1.36, 0.82, 0.5, 2, 2, 2), m.mat('#1c1a1a', 0.7), m.chest, [0, 4.05, 2.05]); m.put(new THREE.BoxGeometry(1.38, 0.2, 0.52), m.metal('#cfcdc6', 0.3), m.chest, [0, 4.5, 2.05]); m.rod(0.34, 0.42, m.metal('#bdbbb4', 0.25), m.chest, [0, 4, 2.45], [Math.PI / 2, 0, 0], 0.3); m.ball(0.25, m.mat('#1b2440', 0.03, { clearcoat: 1 }), m.chest, [0, 4, 2.6], [1, 1, 0.4]); m.rod(0.09, 0.1, brass, m.chest, [0.45, 4.63, 2.05], [0, 0, 0]);
    m.hand(-1, [-0.72, 3.45, 2.02], [0, 0.5, 0.5]); m.hand(1, [0.72, 3.45, 2.02], [0, -0.5, -0.5]);
    const h = m.hair('#a65f2c'); m.put(hairGeo(around(mirror([[0, 0.72], [0.45, 0.66], [0.8, 0.95], [1.05, 1.4], [1.3, 1.95], [1.42, 1.72], [2, 1.95], [3.15, 2.2]])), thick(0.07, 0.012)), h, m.head); for (let i = 0; i < 9; i++) m.tress(h, [[-0.75 + i * 0.03, 0.72 - i * 0.05, 0.1], [-0.15 + i * 0.07, 0.6 - i * 0.03, 0.42], [0.75 + i * 0.06, 0.72 + i * 0.02, 0.24], [1.15 + i * 0.05, 1.02 + i * 0.03, 0.05]], 0.27, 0.2);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.put(lock([[s * 0.03, -0.93 - i * 0.06, 2.42], [s * 0.42, -0.98 - i * 0.08, 2.38], [s * 0.86, -1.12 - i * 0.03, 2.12], [s * 1.1, -0.92 + i * 0.03, 1.98]], (q) => 0.15 * (1 - q) ** 0.6 + 0.012, 0.7), h, m.head); m.ball(0.15, h, m.head, [0, -0.98, 2.42], [1, 1, 0.8]); m.glasses(brass, 0.56);
    return m.done(1.04, 1.06);
  },
  /** 寂円。剃った頭に福耳、墨の衣と金襴の袈裟、長い数珠 */
  jakuen() {
    const m = new Maker('#f0d3b4', 0.5); m.face({ ...FACE, slit: true, old: 0.45, blush: 0.4, brow: '#4a423d', browW: 19, lip: '#b06050', lipW: 50, smile: 0.9, open: 0.8 }, 1.38);
    const r = m.cloth('tsumugi', '#28262b', '#45424b', '#1a191c', true), rs = m.cloth('tsumugi', '#28262b', '#45424b', '#1a191c'), kesa = m.cloth('kesa', '#7b3b22', '#b8863a', '#3f5146', false, 0.5), wood = m.mat('#5a2a1a', 0.25, { clearcoat: 0.8 });
    m.kimono(r, rs, rs, m.mat('#28262b', 0.8), { obi: [3.5, 3.9], hang: 1.75, wrist: [0.62, 3.75, 1.72], fat: 0.1, eriW: 0.46 }); m.put(band([[0.98, 6.92], [0.55, 6.1], [0.1, 5.1], [-0.42, 4.1], [-0.9, 3.2], [-1.6, 2.5], [-2.6, 2.6]], 1.15, 0.38, 0.09), kesa); m.put(band([[0.98, 6.92], [1.6, 7], [2.3, 6.3], [2.9, 5]], 0.8, 0.38, 0.09), kesa); m.put(new THREE.TorusGeometry(0.3, 0.07, 12, 40), m.metal('#d8b061'), m.chest, [0.62, 5.72, 1.96], [-0.2, 0.3, 0]);
    m.hands(3.85, 2.08, 0.3); bead(m, wood, [[-0.5, 3.95, 2.35], [0.5, 4, 2.42], [0.74, 3.1, 2.3], [0.2, 2.2, 2.16], [-0.32, 2.2, 2.16], [-0.72, 3.1, 2.28]], 46, 0.095); for (const s of [-1, 1]) m.put(lock([[-0.06, 2.16, 2.16], [s * 0.08 - 0.06, 1.8, 2.2], [s * 0.12 - 0.06, 1.4, 2.16]], (t) => 0.04 + 0.1 * t), m.mat('#8b2f2a', 0.8));
    m.put(hairGeo(around(mirror([[0, 0.86], [0.7, 0.98], [1.15, 1.35], [1.45, 1.65], [2.1, 2], [3.15, 2.2]])), () => 0.003), m.mat('#33464f', 0.6, { transparent: true, opacity: 0.3, clearcoat: 0.4 }), m.head); return m.done(1.0, 1.15);
  },
  /** 蔵持。鳥打帽に縞の着物と羽織、無精髭。唐草の風呂敷と、首に吊った拡大鏡 */
  kuramochi() {
    const m = new Maker('#eccfae', 0.6); m.face({ ...FACE, open: 0.72, tilt: 0.7, old: 0.6, brow: '#4d4742', browW: 20, browH: -10, blush: 0.2, lip: '#9c5040', lipW: 44, smile: 0.2, stubble: '#57504a' }, 1.1);
    const k = m.cloth('stripe', '#6a5639', '#2f2516', '#a58a58', true), ks = m.cloth('stripe', '#6a5639', '#2f2516', '#a58a58'), hr = m.cloth('tsumugi', '#33404f', '#5d6d7e', '#222b36'), brass = m.metal('#b98d42', 0.35);
    m.kimono(k, ks, ks, m.mat('#1d2a3a', 0.7), { obi: [3.25, 3.8], hang: 0.9, wrist: [0.8, 3.4, 1.66], sleeves: false }); m.haori(hr, hr, { hang: 0.95, wrist: [0.86, 3.35, 1.62], open: 0.5, hem: 1.4, cord: '#b9a06a' });
    const kara = m.mat('#fff', 0.8, { map: m.keep(paper(1024, 1024, (g) => { g.fillStyle = '#2d5a41'; g.fillRect(0, 0, 1024, 1024); g.strokeStyle = '#efe7d2'; g.lineCap = 'round'; for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = i * 170 + (j % 2) * 85 + 60, y = j * 256 + 120, s = (i + j) % 2 ? 1 : -1; for (const q of [-1, 1]) { g.lineWidth = 11; g.beginPath(); for (let t = 0; t < 40; t++) { const a = t * 0.24, r = 62 * (1 - t / 44); g.lineTo(x + q * 40 + Math.cos(a * s * q + 1.6) * r, y + q * 34 + Math.sin(a * s * q + 1.6) * r); } g.stroke(); } } })) }); m.put(bundleGeo(), kara, m.chest, [0, 2.95, 2.75], [0, 0, 0], [1.42, 1.15, 1.05]); for (const s of [-1, 1]) m.put(lock([[0, 3.86, 2.75], [s * 0.35, 4.3, 2.85], [s * 0.78, 4.16, 2.95]], (t) => 0.13 + 0.17 * Math.sin(Math.PI * t) * (1 - t * 0.5), 0.5), kara); m.ball(0.23, kara, m.chest, [0, 3.88, 2.78]);
    m.hand(-1, [-1.18, 3.05, 2.8], [0, 0.9, 0.2]); m.hand(1, [1.18, 3.05, 2.8], [0, -0.9, -0.2]); for (const s of [-1, 1]) m.put(band([[s * 0.95, 6.85], [s * 0.5, 6], [s * 0.05, 5]], 0.05, 0.27, 0.03), m.mat('#2a1a12', 0.6)); m.put(new THREE.TorusGeometry(0.33, 0.06, 12, 40), brass, m.chest, [0, 4.72, 1.98], [-0.15, 0, 0]); m.put(new THREE.CircleGeometry(0.31, 36), m.mat('#cfe0e6', 0.03, { transparent: true, opacity: 0.35, clearcoat: 1 }), m.chest, [0, 4.72, 1.99], [-0.15, 0, 0]);
    const h = m.hair('#8a857d'); m.put(hairGeo(around(mirror([[0, 0.5], [0.8, 0.8], [1.12, 1.4], [1.32, 1.82], [1.44, 1.66], [2, 1.9], [3.15, 2.12]])), thick(0.05)), h, m.head); const cap = m.cloth('tweed', '#5a4a34', '#7d6a4b', '#3b2f20', false, 0.9);
    m.put(hairGeo(around(mirror([[0, 1.0], [0.7, 1.04], [1.4, 1.12], [2.2, 1.25], [3.15, 1.32]])), (a, j) => 0.1 + 0.13 * Math.sin(Math.PI * Math.min(1, j * 0.95)) + 0.05 * Math.cos(a) * (1 - j)), cap, m.head);
    m.put(lock([[-1.42, 1.08, 1.75], [-0.75, 1.02, 2.42], [0, 1.0, 2.62], [0.75, 1.02, 2.42], [1.42, 1.08, 1.75]], (t) => 0.06 + 0.36 * Math.sin(Math.PI * t) ** 0.6, 0.3), cap, m.head, [0, 0.02, 0.06]); m.ball(0.14, cap, m.head, [0, 2.62, 0.1], [1, 0.5, 1]);
    return m.done(0.98, 1.04);
  },
  /** 徳次郎。五つ紋の黒羽織、灰色の髪を撫でつけ、縁のない眼鏡 */
  tokujiro() {
    const m = new Maker('#f3dcc3', 0.45); m.face({ ...FACE, open: 0.82, old: 0.45, brow: '#5b554f', browW: 16, lip: '#a65648', lipW: 40, smile: 0, blush: 0.18 }, 1.05);
    const k = m.cloth('komon', '#4b5063', '#7d8397', '#33384a', true), ks = m.cloth('komon', '#4b5063', '#7d8397', '#33384a'), crest = m.keep(paper(2048, 1024, (g) => { g.fillStyle = '#19181c'; g.fillRect(0, 0, 2048, 1024); for (const x of [1024 - 290, 1024 + 290, 10]) { g.save(); g.translate(x, 205); g.fillStyle = '#f3eee2'; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); g.fillStyle = '#19181c'; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); g.fillStyle = '#f3eee2'; for (let i = 0; i < 3; i++) { g.rotate(2.094); g.beginPath(); g.moveTo(0, -2); g.quadraticCurveTo(-22, -12, 0, -31); g.quadraticCurveTo(22, -12, 0, -2); g.fill(); } g.restore(); } })), hb = m.mat('#ffffff', 0.55, { map: crest, sheen: 0.5, sheenColor: new THREE.Color('#55525e') }), hs = m.mat('#19181c', 0.55, { sheen: 0.5, sheenColor: new THREE.Color('#55525e') });
    m.kimono(k, ks, ks, m.mat('#8a7a55', 0.6), { obi: [3.3, 3.9], hang: 0.9, wrist: [0.78, 3.6, 1.66], sleeves: false }); m.haori(hb, hs, { hang: 1.2, wrist: [0.8, 3.65, 1.68], open: 0.4, hem: 1.2, cord: '#f2ede0' }); m.hands(3.52, 1.98);
    const h = m.hair('#8f8c88'); m.put(hairGeo(around(mirror([[0, 0.62], [0.4, 0.5], [0.75, 0.86], [1.02, 1.36], [1.28, 1.78], [1.42, 1.64], [2, 1.95], [3.15, 2.2]])), thick(0.05)), h, m.head); m.glasses(m.metal('#a9a59b', 0.2), 0.5, 0.74);
    return m.done(1.0);
  },
  /** ふさ。白髪の小さな髷、藤鼠の紬に肩掛け。杖をつく */
  fusa() {
    const m = new Maker('#f6e4d2', 1); m.face({ ...FACE, slit: true, old: 1, open: 0.7, brow: '#cfc8bd', browW: 10, lip: '#a95a50', lipW: 32, smile: 0.55, blush: 0.34 }, 1.05);
    const k = m.cloth('tsumugi', '#7b7086', '#a89db3', '#5c5266', true), ks = m.cloth('tsumugi', '#7b7086', '#a89db3', '#5c5266'), shawl = m.cloth('shantung', '#cbbfae', '#e6dccb', '#a5978a'); m.kimono(k, ks, ks, m.cloth('brocade', '#4a4a3c', '#a89a62', '#6d6a52'), { obi: [3.7, 4.9], hang: 1.0, wrist: [0.62, 3.75, 1.75] });
    m.put(wrap(0.3, Math.PI * 2 - 0.3, 4.75, 6.95, (u, v) => 0.62 - 0.36 * v + 0.05 * Math.sin(u * 52) * (1 - v)), shawl); for (const s of [-1, 1]) m.put(band([[s * 1.3, 6.9], [s * 0.72, 6.5], [s * 0.36, 5.7], [s * 0.3, 4.8]], 0.42, 0.42, 0.09), shawl); for (let i = 0; i < 40; i++) { const a = 0.34 + (i / 39) * (Math.PI * 2 - 0.68), p = surf(a, 4.8, 0.62), q = surf(a, 4.4, 0.68); m.put(lock([[p.x, p.y, p.z], [q.x, q.y, q.z]], () => 0.028), shawl); }
    m.hands(3.75, 2.12, 0.22); const wood = m.mat('#4a2716', 0.3, { clearcoat: 0.7 }); m.rod(0.11, 3.7, wood, m.chest, [0.02, 1.85, 2.3], [0.03, 0, 0]); m.put(lock([[-0.55, 3.92, 2.38], [-0.2, 4.02, 2.38], [0.3, 4, 2.38], [0.6, 3.82, 2.38]], (t) => 0.13 * Math.sin(Math.PI * (0.2 + 0.6 * t))), wood);
    const h = m.hair('#eeeae2'); m.put(hairGeo(around(mirror([[0, 0.76], [0.4, 0.84], [0.8, 1.08], [1.12, 1.42], [1.4, 1.6], [2, 2], [3.15, 2.3]])), thick(0.07)), h, m.head); for (let i = 0; i < 9; i++) m.tress(h, [[-0.85 + i * 0.21, 0.86 + Math.abs(i - 4) * 0.055, 0.03], [-0.8 + i * 0.2, 0.5, 0.2], [-0.9 + i * 0.22, 0.12, 0.16]], 0.19, 0.2); m.ball(0.74, h, m.head, [0, 2.1, -0.75], [1.1, 0.75, 1]); m.put(new THREE.TorusGeometry(0.62, 0.15, 12, 36), h, m.head, [0, 1.92, -0.72], [Math.PI / 2, 0, 0]); m.rod(0.06, 2.3, m.mat('#33231a', 0.25, { clearcoat: 1 }), m.head, [0.2, 2.15, -0.7], [0, 0, 1.3]); return m.done(0.84, 1.02);
  },
  /** 澪。絵具だらけの上っ張りに赤いベレー、首巻き。耳に筆を挟む */
  mio() {
    const m = new Maker('#f9e2cc', 0); m.face({ ...FACE, open: 1.2, tilt: 0.3, iris: '#6b4a1f', blush: 0.4, lip: '#c2574a', lipW: 38, smile: 0.7, freckle: true, smudge: '#33689a', lash: 0.6, brow: '#4a2c20' }, 0);
    const sm = m.cloth('smock', '#e6dfce', '#d5482f', '#2f6f7d', true, 0.85), ss = m.cloth('smock', '#e6dfce', '#d5482f', '#2f6f7d', false, 0.85), jean = m.cloth('tsumugi', '#34507a', '#5c7aa6', '#243a5a'), scarf = m.cloth('stripe', '#2f6f7d', '#f0e2c0', '#d9a93a'), red = m.mat('#c23a2c', 0.85, { sheen: 0.9, sheenColor: new THREE.Color('#ff9a80') });
    for (const s of [-1, 1]) { m.rod(0.7, 2.4, jean, m.chest, [s * 0.76, 1.2, 0], [0, 0, 0], 0.78); m.ball(0.6, m.mat('#ece5d6', 0.8), m.chest, [s * 0.76, 0.2, 0.4], [0.95, 0.5, 1.5]); } m.put(wrap(-Math.PI, Math.PI, 1.5, 7.2, (u, v) => 0.08 + 0.3 * (1 - v) ** 1.6 + 0.07 * (1 - v) * Math.sin(u * 50)), sm); m.sleeves(ss, [0.8, 3.35, 1.7], 0.6, 0.06);
    for (const s of [-1, 1]) m.put(wrap(s > 0 ? 0.42 : -1.12, s > 0 ? 1.12 : -0.42, 2.35, 3.5, (_, v) => 0.33 - 0.08 * v), ss); for (let i = 0; i < 4; i++) { const p = surf(0, 5.9 - i * 0.75, 0.2 + i * 0.03); m.ball(0.12, m.mat('#7a5232', 0.4), m.chest, [p.x, p.y, p.z], [1, 1, 0.4]); }
    m.put(band([[-Math.PI, 6.62], [-1.6, 6.6], [-0.7, 6.42], [0, 6.22], [0.7, 6.42], [1.6, 6.6], [Math.PI, 6.62]], 0.62, 0.3, 0.17), scarf); m.ball(0.27, scarf, m.chest, [0.3, 6.1, 1.98]); for (const s of [-1, 1]) m.put(lock([[0.3, 6.05, 2.0], [0.3 + s * 0.2, 5.5, 2.12], [0.32 + s * 0.38, 4.85, 2.1]], (t) => 0.1 + 0.2 * t, 0.35), scarf);
    m.put(new THREE.BoxGeometry(1.9, 1.35, 0.14), m.mat('#fff', 0.7, { map: m.keep(paper(512, 360, (g) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 512, 360); g.strokeStyle = '#3a2c22'; g.lineWidth = 4; g.beginPath(); g.moveTo(170, 120); g.bezierCurveTo(165, 260, 210, 290, 256, 292); g.bezierCurveTo(302, 290, 347, 260, 342, 120); g.ellipse(256, 120, 86, 22, 0, 0, 7); g.stroke(); g.strokeStyle = '#c9402c'; g.lineWidth = 6; g.beginPath(); g.moveTo(215, 138); g.lineTo(250, 190); g.lineTo(236, 230); g.lineTo(272, 286); g.moveTo(250, 190); g.lineTo(312, 214); g.stroke(); })) }), m.chest, [0, 3.35, 2.25], [-0.12, 0, 0.05]); m.hand(-1, [-0.95, 3.2, 2.26], [0, 0.4, 0.1]); m.hand(1, [0.95, 3.2, 2.26], [0, -0.4, -0.1]);
    const h = m.hair('#4a2a1e'); m.put(hairGeo(around(mirror([[0, 0.92], [0.5, 1.05], [0.88, 1.3], [1.02, 2.0], [1.2, 2.36], [2, 2.46], [3.15, 2.5]])), (a, j) => 0.09 + 0.1 * smoothAt(Math.abs(a), 0.8, 1.4) * j ** 2 * (1 - 0.6 * j ** 12)), h, m.head); for (let i = 0; i < 10; i++) { const a = -0.78 + i * 0.173; m.tress(h, [[a * 0.5 - 0.1, 0.5, 0.18], [a * 0.9, 0.9, 0.24], [a * 1.05 + 0.06, 1.33 + 0.07 * Math.sin(i * 1.9), 0.06]], 0.26, 0.1, 0.4); }
    m.put(new THREE.LatheGeometry([[0, 0.85], [0.9, 0.8], [1.7, 0.6], [2.2, 0.28], [2.3, 0.02], [2.12, -0.2], [1.9, -0.24]].map(([x, y]) => new THREE.Vector2(x, y)), 60), red, m.head, [0.3, 1.78, -0.35], [-0.3, 0, -0.26]); m.rod(0.05, 0.36, red, m.head, [0.55, 2.75, -0.55], [-0.3, 0, -0.4]); m.rod(0.05, 2.3, m.mat('#d9a93a', 0.4), m.head, [2.42, 0.25, 0.5], [1.25, 0, 0.12], 0.07); m.rod(0.08, 0.26, m.metal('#cfcdc6'), m.head, [2.46, 0.6, 1.7], [1.25, 0, 0.12]); m.put(new THREE.ConeGeometry(0.1, 0.36, 14), m.mat('#33689a', 0.5), m.head, [2.5, 0.7, 2.0], [1.25, 0, 0.12]);
    return m.done(0.97);
  },
  /** ローラン。黒い徳利の襟に細身の背広、葡萄酒色の襟巻き。こめかみに白いもの */
  laurent() {
    const m = new Maker('#f5dbc6', 0.25); m.face({ ...FACE, open: 0.8, tilt: 0.5, old: 0.25, iris: '#5c7558', brow: '#33231b', browW: 16, browH: -6, blush: 0.14, lip: '#a8564c', lipW: 44, smile: 0.15, stubble: '#4a3930' }, 1.05);
    const j = m.cloth('tsumugi', '#23262e', '#3d424e', '#16181d', true, 0.6), js = m.cloth('tsumugi', '#23262e', '#3d424e', '#16181d', false, 0.6), knit = m.cloth('stripe', '#17161a', '#24232a', '#0e0d10', false, 0.9), wine = m.cloth('shantung', '#7a1f31', '#a63c4c', '#4d101d', false, 0.6);
    m.suit(j, js, knit, { deep: 4.3, wrist: [0.8, 3.3, 1.64], lapel: 0.5, buttons: '#0f0f12' }); m.put(wrap(-Math.PI, Math.PI, 6.55, 7.3, () => 0.18), knit); m.hands(3.2, 1.96); m.put(band([[-Math.PI, 6.98], [-1.7, 7], [-0.95, 6.78], [-0.5, 5.8], [-0.44, 4.4], [-0.46, 2.6]], 0.56, 0.3, 0.12), wine); m.put(band([[Math.PI, 6.98], [1.7, 7], [0.95, 6.78], [0.52, 5.8], [0.46, 4.4], [0.48, 3]], 0.56, 0.3, 0.12), wine); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const y = s < 0 ? 2.6 : 3, p = surf(s * 0.47 + (i - 3.5) * 0.034, y, 0.38); m.put(lock([[p.x, p.y, p.z], [p.x, p.y - 0.36, p.z + 0.02]], () => 0.026), wine); }
    const h = m.hair('#38271d'), g = m.hair('#a39a90'); m.put(hairGeo(around(mirror([[0, 0.66], [0.45, 0.58], [0.8, 0.95], [1.06, 1.42], [1.26, 1.86], [1.42, 1.7], [2, 2.1], [3.15, 2.45]])), thick(0.075)), h, m.head); for (let i = 0; i < 12; i++) { const a = -0.72 + i * 0.13; m.tress(h, [[a, 0.7 + 0.05 * Math.cos(i * 2), 0.02], [a * 1.05 + 0.1, 0.5, 0.52 - Math.abs(a) * 0.2], [a * 1.6 + 0.2, 0.42, 0.34], [a * 2.2 + 0.25, 0.9, 0.18]], 0.26, 0.15); } for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.tress(g, [[s * (0.94 + i * 0.09), 1.12, 0.09], [s * (1.06 + i * 0.09), 1.34, 0.13], [s * (1.18 + i * 0.06), 1.66 + i * 0.04, 0.09]], 0.1, 0.15);
    return m.done(1.05, 0.94);
  },
};
const smoothAt = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const makeFolk = (f: Folk): Doll => MAKE[f]();
export const PARTY: Partial<Record<ClientId, readonly Folk[]>> = { matsui: ['tokujiro', 'fusa'] };
export const HEAD_TOP = HEAD_Y + HEAD_R;
