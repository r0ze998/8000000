/** 店先と手の仕事で共に使う材質。木と布の写真は ambientCG（CC0）。出どころは docs/数字と資料.md */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import linenN from '../assets/linen-n.webp';
import linenC from '../assets/linen.webp';
import tableN from '../assets/table-n.webp';
import tableR from '../assets/table-r.webp';
import tableC from '../assets/table.webp';
import { phy, std } from './kit/stage';

let arrived = (_all: boolean) => {}, wait = 0; /** 写真が届いたら呼ぶ。描き直しに使う。all は、頼んだ分がそろった時だけ true */
export const onPhoto = (f: (all: boolean) => void) => { arrived = f; };
const loader = new THREE.TextureLoader(), roots = new Map<string, { t: THREE.Texture; kin: THREE.Texture[] }>();
/** 写真を一度だけ読み、繰り返しの違う写しを渡す。届かない時は、一色で代える */
export function photo(url: string, plain: string, color: boolean, rep: [number, number]): THREE.Texture {
  let r = roots.get(url); if (!r) { const kin: THREE.Texture[] = [], done = () => { for (const k of kin) k.needsUpdate = true; wait--; arrived(wait === 0); }, t = loader.load(url, done, undefined, () => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d')!; g.fillStyle = plain; g.fillRect(0, 0, 4, 4); (t as THREE.Texture<unknown>).image = c; done(); }); wait++; r = { t, kin }; roots.set(url, r); }
  const k = r.t.clone(); k.wrapS = k.wrapT = THREE.RepeatWrapping; k.repeat.set(...rep); k.anisotropy = 8; if (color) k.colorSpace = THREE.SRGBColorSpace; r.kin.push(k); if (r.t.image) k.needsUpdate = true; return k;
}
/** 写真の木。tint は色合い。1 を超えると明るい木になる */
export function timber(rep: [number, number], tint: [number, number, number] = [1, 0.88, 0.72], o: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshPhysicalMaterial { const m = phy({ map: photo(tableC, '#8a5a34', true, rep), normalMap: photo(tableN, '#8080ff', false, rep), roughnessMap: photo(tableR, '#909090', false, rep), roughness: 0.95, specularIntensity: 0.3, envMapIntensity: 0.5, normalScale: new THREE.Vector2(0.7, 0.7), ...o }); m.color.setRGB(...tint); m.userData.keep = true; return m; }
export const linen = (rep: [number, number], color: string, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => { const m = std({ map: photo(linenC, '#d8d4cc', true, rep), normalMap: photo(linenN, '#8080ff', false, rep), color, roughness: 1, ...o }); m.userData.keep = true; return m; };
export const weave = (rep: [number, number]) => photo(linenN, '#8080ff', false, rep);
/** 同じ材の部品を一つにまとめ、描く命令を減らす */
export function fuse(src: THREE.Object3D): THREE.Group {
  const by = new Map<THREE.Material, { g: THREE.BufferGeometry[]; cast: boolean }>(); src.updateMatrixWorld(true); const inv = src.matrixWorld.clone().invert(), out = new THREE.Group(), keep: THREE.Object3D[] = [];
  src.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; if (o instanceof THREE.InstancedMesh || Array.isArray(o.material)) { keep.push(o); return; } const g0 = o.geometry as THREE.BufferGeometry, g = g0.index ? g0.toNonIndexed() : g0.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); const a = by.get(o.material) ?? { g: [], cast: false }; a.g.push(g); a.cast ||= o.castShadow; by.set(o.material, a); });
  by.forEach((a, m) => { const b = new THREE.Mesh(mergeGeometries(a.g)!, m); b.castShadow = a.cast; b.receiveShadow = true; out.add(b); }); for (const o of keep) { const m = inv.clone().multiply(o.matrixWorld); o.removeFromParent(); m.decompose(o.position, o.quaternion, o.scale); out.add(o); } out.position.copy(src.position); out.quaternion.copy(src.quaternion); out.scale.copy(src.scale); return out;
}
/** 平らな板の絵を、置いた場所に合わせる。店先と手の仕事の台で、木目がそろう */
export const lay = (g: THREE.BufferGeometry, x0: number, z0: number, w: number, d: number) => { const p = g.attributes.position!, u = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + x0) / w + 0.5, (-p.getY(i) + z0) / d); return g; };
