/** 品物の形と表面を、描ける形に組み立てる */
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { FINISH_STEP, ROWS, STEPS, kindOf, type FinishId, type FormId, type Truth } from '../../engine';
import { cluesOf, type Broken } from '../../craft/fracture';
import { SHEET, shapeOf, uvOf, type Mesh, type V3 } from '../../craft/surface';
import { ItemMaterial, byteTex } from './itemMaterial';
import { tile } from './textures';

export function toGeometry(m: Mesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2)); g.setAttribute('wall', new THREE.BufferAttribute(m.wall, 1)); g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeBoundingSphere(); return g;
}
/** 銘の置き場所を、テクスチャ座標と拡大率に直す */
export function markUv(form: FormId, at: readonly [number, number, number, number] = shapeOf(form).mark, fit = 1.5): [number, number, number, number] {
  const sh = shapeOf(form), [k, s, t, size] = at, p = sh.patches[k]!, a: V3 = [0, 0, 0], b: V3 = [0, 0, 0], e = 0.01, uv = uvOf(p, s, t), len = () => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  p.pos(s, t, a); p.pos(s + e, t, b); const w = len() / (e * (p.rect[2] - p.rect[0])); p.pos(s, t + e, b); const h = len() / (e * (p.rect[3] - p.rect[1]));
  return [uv[0], uv[1], w / (size * fit), h / (size * fit)];
}
/** 呼継ぎで迎える、よその器 */
const FRIEND: Partial<Record<FormId, FormId>> = { raku: 'seiji', shino: 'imari', seiji: 'shino', imari: 'raku', bizen: 'imari', ninsei: 'raku', kenzan: 'ninsei' };
export interface Parts { /** 工程と仕上げを、見た目に移す */ dress: (step: number, finish: FinishId | null, done: boolean, rich: boolean) => void; /** 手がかりの跡を貼る */ sign: (t: Truth) => void; form: FormId; body: THREE.Mesh; pieces: THREE.Mesh[]; material: ItemMaterial; mask: THREE.DataTexture; /** 外側をいちばん高く走る継ぎ目が、正面に来る向き */ front: number; paths: Broken['paths']; dispose: () => void }

const KNOB: Partial<Record<FinishId, [number, number, number]>> = { bone: [0xe9dfc6, 0.35, 0.4], ebony: [0x14100f, 0.25, 0.7], vermilion: [0x96190f, 0.16, 1] };
/** 軸先の色 */
export function knobMaterial(f: FinishId | null): THREE.MeshPhysicalMaterial { const [c, r, k] = KNOB[f ?? 'bone'] ?? KNOB.bone!; return new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: k, clearcoatRoughness: 0.1 }); }
const knob = (side: number) => { const g = new THREE.LatheGeometry([[0, 0], [0.085, 0], [0.085, 0.05], [0.1, 0.1], [0.125, 0.22], [0.13, 0.25], [0.115, 0.27], [0, 0.275]].map(([x, y]) => new THREE.Vector2(x, y! - 0.13)), 28); g.rotateZ(-side * Math.PI / 2); return g; };

/** raw は worker が用意した中身。bvh を作ると、面を指す計算が速くなる */
const rise = (l: readonly (readonly number[])[]) => Math.max(...l.map((q) => q[1]!)) - Math.min(...l.map((q) => q[1]!));
export function build(form: FormId, broken: Omit<Broken, 'shape'>, mask: Uint8Array, map: Uint8Array, finish: FinishId | null, bvh = false): Parts {
  const mt = byteTex(mask), m2 = byteTex(map), material = new ItemMaterial(form, mt, m2, markUv(form));
  const extra: { dispose: () => void }[] = [];
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (bvh) { (g as unknown as { boundsTree: MeshBVH }).boundsTree = new MeshBVH(g); o.raycast = acceleratedRaycast; } extra.push(g); return o; };
  const body = mesh(toGeometry(broken.body), material);
  const pieces = broken.pieces.map((p) => { if (p.mesh) return mesh(toGeometry(p.mesh), material); const km = knobMaterial(finish); extra.push(km); return mesh(knob(p.side), km); });
  // 呼継ぎの破片は、同じ割れ口のまま、釉だけがよその器になる
  let friend: ItemMaterial | null = null; const near = FRIEND[form], swap = broken.pieces.length > 1 ? 1 : 0;
  const dress: Parts['dress'] = (step, f, done, rich) => {
    material.dress(step, f, done, rich); const on = f === 'yobi' && !!near && step >= STEPS.ceramic.indexOf(FINISH_STEP.ceramic); if (on && !friend) { friend = new ItemMaterial(near!, mt, m2, markUv(form), material.u); extra.push(friend); }
    if (near && pieces[swap]) pieces[swap]!.material = on ? friend! : material;
  };
  const sign = (t: Truth) => { const c = cluesOf({ ...broken, shape: shapeOf(form) }); material.sign(t, ROWS.map((r) => markUv(form, c[r], 2.2))); };
  if (kindOf(form) === 'scroll') {
    // 八双と軸棒
    const w = new THREE.MeshStandardMaterial({ map: tile('kiri').map, color: 0x6b4a34, roughness: 0.6 }); extra.push(w);
    const rod = (y: number, r: number, l: number) => { const g = new THREE.CylinderGeometry(r, r, l, 20); g.rotateZ(Math.PI / 2); extra.push(g); const o = new THREE.Mesh(g, w); o.position.y = y; o.castShadow = true; o.raycast = () => undefined; body.add(o); };
    rod(SHEET.h + 0.03, 0.045, SHEET.w + 0.04); rod(-0.06, 0.085, SHEET.w + 0.02);
    const cg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.5, SHEET.h + 0.07, 0), new THREE.Vector3(0, SHEET.h + 0.42, 0), new THREE.Vector3(0.5, SHEET.h + 0.07, 0)]), cm = new THREE.LineBasicMaterial({ color: 0x5a4a34 }); extra.push(cg, cm); const cord = new THREE.Line(cg, cm); cord.raycast = () => undefined; body.add(cord);
  }
  const seam = broken.paths.filter((p) => p.patch === 0).sort((a, b) => rise(b.line) - rise(a.line))[0], o: [number, number, number] = [0, 0, 1]; if (seam && kindOf(form) !== 'scroll' && kindOf(form) !== 'screen') { const m = seam.line[seam.line.length >> 1]!; shapeOf(form).patches[0]!.pos(m[0], m[1], o); }
  return { paths: broken.paths, dress, sign, form, body, pieces, material, mask: mt, front: Math.hypot(o[0], o[2]) < 0.05 ? 0 : -Math.atan2(o[0], o[2]), dispose: () => { extra.forEach((e) => e.dispose()); material.dispose(); mt.dispose(); m2.dispose(); } };
}
