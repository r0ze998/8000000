/** 品物に付く小さな部品。鉄瓶の鐶付、古銅の獣面と遊環、掛け軸の八双・鐶・掛緒・軸棒 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { FormId } from '../../engine';
import { SHEET, shapeOf, uvOf } from '../../craft/surface';
import { tile } from './textures';

/** 部品の面を、胴の (patch, s, t) のまわりに写す。そこの汚れや錆が、そのまま部品にも出る */
function onto(g: THREE.BufferGeometry, form: FormId, patch: number, s: number, t: number, span = 0.05): THREE.BufferGeometry {
  if (!g.index) g.setIndex([...Array(g.getAttribute('position').count).keys()]);
  const p = shapeOf(form).patches[patch]!, q = g.getAttribute('position'), n = q.count, uv = new Float32Array(n * 2); g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() || 1;
  for (let i = 0; i < n; i++) { const [u, v] = uvOf(p, s + ((q.getX(i) - c.x + q.getZ(i) - c.z) / r) * span, t + ((q.getY(i) - c.y) / r) * span); uv[i * 2] = u; uv[i * 2 + 1] = v; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('wall', new THREE.BufferAttribute(new Float32Array(n), 1)); return g;
}
const ball = (x: number, y: number, z: number, a: number, b = a, c = a) => new THREE.SphereGeometry(1, 14, 10).scale(a, b, c).translate(x, y, z);
const hoop = (R: number, r: number, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, 8, 26, arc);
const cache = new Map<FormId, THREE.BufferGeometry | null>();
/** 金物の部品。形は一度だけ作り、品ごとに写しを渡す */
export function fitting(form: FormId): THREE.BufferGeometry | null {
  let g = cache.get(form); if (g === undefined) cache.set(form, (g = form === 'tetsubin' ? kettle() : form === 'kodo' ? vase() : null)); return g?.clone() ?? null;
}
function kettle(): THREE.BufferGeometry {
  const l: THREE.BufferGeometry[] = [];
  for (const m of [1, -1]) { // 鐶付は鬼の面。弦の先は環を抜けて、外へ巻く
    const at = (g: THREE.BufferGeometry) => { l.push(onto(g, 'tetsubin', 0, m > 0 ? 0 : 0.5, 0.64)); }, x = m * 0.535, y = 0.665;
    at(new THREE.CylinderGeometry(0.052, 0.074, 0.09, 12).rotateZ(-m * 0.85).translate(m * 0.545, 0.645, 0)); at(hoop(0.047, 0.017).rotateY(Math.PI / 2 * 0).translate(x - m * 0.02, y + 0.045, 0));
    for (const z of [0.028, -0.028]) { at(ball(x + m * 0.062, y - 0.012, z, 0.015)); at(new THREE.ConeGeometry(0.013, 0.05, 7).rotateX(z > 0 ? 0.5 : -0.5).translate(x + m * 0.035, y + 0.035, z * 1.5)); at(ball(x + m * 0.056, y - 0.048, z * 0.75, 0.018, 0.012, 0.018)); } at(ball(x + m * 0.075, y - 0.03, 0, 0.013, 0.02, 0.012));
    const hook = new THREE.TorusGeometry(0.032, 0.017, 8, 18, Math.PI * 1.45).rotateZ(m > 0 ? -2.3 : -0.35).translate(m * 0.527, 0.683, 0); l.push(onto(hook, 'tetsubin', 3, 0.5, m > 0 ? 0.97 : 0.03, 0.02));
  }
  l.push(onto(hoop(0.053, 0.0075).rotateX(Math.PI / 2).translate(0, 0.907, 0), 'tetsubin', 1, 0.3, 0.55, 0.03)); // 摘みの座
  return mergeGeometries(l)!;
}
function vase(): THREE.BufferGeometry {
  const l: THREE.BufferGeometry[] = [];
  for (const m of [1, -1]) { // 耳の付け根に獣の面。下に環が遊ぶ
    const k = m > 0 ? 2 : 3, at = (g: THREE.BufferGeometry, span = 0.05) => { l.push(onto(g, 'kodo', k, 0.3, 0.5, span)); }, X = m * 0.236, Y = 1.228; at(ball(X, Y, 0, 0.038, 0.034, 0.036)); at(ball(X + m * 0.034, Y - 0.012, 0, 0.02, 0.016, 0.022));
    for (const z of [0.02, -0.02]) { at(ball(X + m * 0.02, Y + 0.02, z, 0.0095)); at(new THREE.ConeGeometry(0.011, 0.04, 7).rotateX(z > 0 ? 0.6 : -0.6).translate(X - m * 0.008, Y + 0.044, z * 1.35)); }
    at(hoop(0.078, 0.0125).rotateY(Math.PI / 2 - m * 0.18).translate(m * 0.287, 1.052, 0), 0.12); // 遊環
  }
  return mergeGeometries(l)!;
}

/** 組紐。二本の束がよじれて見える太さの管 */
function braid(p: readonly (readonly [number, number, number])[], r: number, twist: number): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), n = Math.max(24, Math.round(c.getLength() * 60)), g = new THREE.TubeGeometry(c, n, r, 8), q = g.getAttribute('position'), nr = g.getAttribute('normal');
  for (let i = 0; i <= n; i++) for (let j = 0; j <= 8; j++) { const k = i * 9 + j, d = r * 0.32 * Math.sin(i * twist + (j / 8) * Math.PI * 4); q.setXYZ(k, q.getX(k) + nr.getX(k) * d, q.getY(k) + nr.getY(k) * d, q.getZ(k) + nr.getZ(k) * d); } g.computeVertexNormals(); return g;
}
/** 掛け軸の、裂の外に出る部品。本紙と表装の上には何も被せない（しみ抜きの邪魔をしない） */
export function scrollGear(form: FormId, extra: { dispose: () => void }[]): THREE.Object3D[] {
  const o: THREE.Object3D[] = [], keep = <T extends { dispose: () => void }>(x: T) => { extra.push(x); return x; }, H = SHEET.h, W = SHEET.w, warm = form === 'sansui';
  const wood = keep(new THREE.MeshStandardMaterial({ map: tile('kiri').map, color: 0x6b4a34, roughness: 0.6 })), cloth = keep(new THREE.MeshStandardMaterial({ normalMap: tile('silk').normal, color: warm ? 0x4a4f3f : 0x8b8069, roughness: 0.85 })), brass = keep(new THREE.MeshStandardMaterial({ color: 0xb98a3c, metalness: 0.9, roughness: 0.34 })), silk = keep(new THREE.MeshStandardMaterial({ color: warm ? 0x6d5a34 : 0x4a5568, roughness: 0.75 }));
  const add = (l: THREE.BufferGeometry[], m: THREE.Material, shadow = true) => { const g = keep(l.length > 1 ? mergeGeometries(l)! : l[0]!), k = new THREE.Mesh(g, m); k.castShadow = shadow; k.raycast = () => undefined; o.push(k); };
  // 八双は半月形。裂に包まれ、端だけ木口が見える。軸棒は裂で巻く
  const half = new THREE.CylinderGeometry(0.05, 0.05, W + 0.02, 18, 1, false).scale(1, 1, 0.62).rotateZ(Math.PI / 2).translate(0, H + 0.03, 0); add([half, new THREE.CylinderGeometry(0.085, 0.085, W + 0.01, 24, 1, true).rotateZ(Math.PI / 2).translate(0, -0.06, 0)], cloth); add([1, -1].flatMap((m) => [new THREE.CylinderGeometry(0.044, 0.044, 0.03, 16).scale(1, 1, 0.6).rotateZ(Math.PI / 2).translate(m * (W / 2 + 0.018), H + 0.03, 0), new THREE.CylinderGeometry(0.07, 0.07, 0.03, 20).rotateZ(Math.PI / 2).translate(m * (W / 2 + 0.014), -0.06, 0)]), wood);
  // 鐶（かん）四つ。座金を打って、紐を通す
  const xs = [-0.62, -0.36, 0.36, 0.62]; add(xs.flatMap((x) => [hoop(0.028, 0.0065).rotateY(Math.PI / 2).translate(x, H + 0.1, 0), new THREE.CylinderGeometry(0.02, 0.026, 0.012, 12).translate(x, H + 0.078, 0)]), brass);
  const y = H + 0.104, top = H + 0.42; add([braid([[-0.62, y, 0], [-0.36, y + 0.012, 0], [-0.17, y + 0.17, 0], [0, top, 0], [0.17, y + 0.17, 0], [0.36, y + 0.012, 0], [0.62, y, 0]], 0.013, 0.9), ...[-0.62, 0.62].map((x) => ball(x + Math.sign(x) * 0.018, y - 0.004, 0, 0.021, 0.019, 0.02))], silk);
  // 巻緒は右へ寄せて、裂の裏へ垂らす
  add([braid([[0.36, y, -0.01], [0.42, y + 0.05, -0.04], [0.5, H + 0.02, -0.075], [0.53, H - 0.3, -0.06], [0.5, H - 0.7, -0.06]], 0.011, 0.9)], silk, false);
  return o;
}
