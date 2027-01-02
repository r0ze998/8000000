/** 飴の見た目。芯が明るく縁が透ける材質と、棒と粒の形 */
import * as THREE from 'three';
import { CELLS, SEG, from, longOf, type Design, type Rod } from '../core/kumi';
import { clamp } from '../core/vec';
import { paint, phy } from './kit/stage';
import { HUE } from './room';
import { dice } from '../core/rng';

/** 透ける光。白と桃は空気を含んだ不透明、鮮やかな色ほど奥が透ける。窓の光が裏から抜け、縁ほど明るく濃い。熱いうちは、にじんで柔らかい。
 *  three.js の SubsurfaceScatteringShader は厚みの絵と光の数だけの計算が要るので、窓の光一つと縁の一項だけに絞った */
export interface Glow { heat: { value: number } }
export function candy(o: THREE.MeshPhysicalMaterialParameters, glow: Glow): THREE.MeshPhysicalMaterial {
  const m = phy({ roughness: 0.36, clearcoat: 0.9, clearcoatRoughness: 0.06, envMapIntensity: 1, ...o }); m.onBeforeCompile = (s) => { s.uniforms.uHeat = glow.heat; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHeat;').replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.clearcoatRoughness = min(1., material.clearcoatRoughness + .07 * uHeat); float cHi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), cLo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), clear = smoothstep(.55, .93, 1. - cLo / max(cHi, .001)) * smoothstep(.02, .12, cHi); material.diffuseColor = mix(material.diffuseColor, pow(material.diffuseColor, vec3(1.5)) * .96, clear);`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 V = normalize(vViewPosition), d = diffuseColor.rgb; float e = 1. - saturate(dot(normal, V)); vec3 deep = pow(d, vec3(1. + .35 * clear)), warmth = mix(vec3(1.), vec3(1.3, .84, .55), uHeat * .75);
        reflectedLight.indirectDiffuse += deep * warmth * (.03 + .16 * uHeat + (.14 + .2 * uHeat + .3 * clear) * pow(e, 1.8));
        #if NUM_DIR_LIGHTS > 0
          vec3 L = directionalLights[0].direction; float thru = pow(saturate(dot(V, -normalize(L + normal * .45))), 2.5) + .3 * saturate(.55 - dot(normal, L)); reflectedLight.directDiffuse += deep * directionalLights[0].color * thru * (.05 + .2 * clear + .07 * uHeat);
        #endif
      }`); }; m.customProgramCacheKey = () => 'candy3'; return m;
}
/** 外側の輪の色と、細い筋。引いて空気を含んだ絹のような艶 */
export const silk = (d: Design) => { const t = paint(1024, 512, (c) => { const r = dice(5), pale = d.rim === 'white' ? HUE.pink : HUE.white; c.fillStyle = HUE[d.rim]; c.fillRect(0, 0, 1024, 512); for (let i = 0; i < 6; i++) { const y = i * 85.3 + 30; c.fillStyle = pale; c.fillRect(0, y, 1024, 15); c.globalAlpha = 0.35; c.fillRect(0, y - 4, 1024, 23); c.globalAlpha = 1; } for (let i = 0; i < 420; i++) { c.globalAlpha = 0.02 + r() * 0.06; c.fillStyle = r() < 0.62 ? '#fff' : '#5a2a20'; const x = r() * 1024, w = 200 + r() * 800; c.fillRect(x, r() * 512, w, 0.6 + r() * 1.8); c.fillRect(x - 1024, r() * 512, w, 0.6 + r() * 1.6); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
let fine: THREE.Texture | null = null;
/** 引いた向きの細い凹凸。どの飴にも同じ一枚を使う */
export const grain = () => (fine ??= (() => { const t = paint(512, 512, (c) => { const r = dice(9); c.fillStyle = '#808080'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 700; i++) { c.globalAlpha = 0.1 + r() * 0.22; c.fillStyle = r() < 0.5 ? '#fff' : '#000'; const x = r() * 512, w = 120 + r() * 400, y = r() * 512, h = 0.7 + r() * 2; c.fillRect(x, y, w, h); c.fillRect(x - 512, y, w, h); } }); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })());
/** 切り口の細かな凹凸。棒の境のごく浅い溝と、小さな気泡。どの柄にも同じ一枚を使う */
let pores: THREE.Texture | null = null;
export const pore = () => (pores ??= (() => { const t = paint(512, 512, (c) => { const r = dice(3); c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 512); c.filter = 'blur(1.6px)'; c.strokeStyle = '#8a8a8a'; c.lineWidth = 2.2; for (const e of CELLS) { c.globalAlpha = 0.34; c.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 6) * 6.2832 + 0.5236, q = 0.098; c.lineTo(256 + (e.x * 0.9 + Math.cos(a) * q * 0.9) * 256, 256 - (e.y * 0.9 + Math.sin(a) * q * 0.9) * 256); } c.stroke(); } c.filter = 'blur(9px)'; c.lineWidth = 15; for (let i = 0; i < 9; i++) { c.globalAlpha = 0.1; c.strokeStyle = i % 2 ? '#fff' : '#555'; c.beginPath(); c.arc(-60 - i * 9, 560, 190 + i * 62, -1.5, 0.1); c.stroke(); } c.filter = 'none'; for (let i = 0; i < 2600; i++) { c.globalAlpha = 0.06 + r() * 0.12; c.fillStyle = r() < 0.5 ? '#fff' : '#444'; c.fillRect(r() * 512, r() * 512, 1.3, 1.3); } c.fillStyle = '#3a3a3a'; for (let i = 0; i < 190; i++) { const a = r() * 7, d = Math.sqrt(r()) * 244; c.globalAlpha = 0.25 + r() * 0.5; c.beginPath(); c.arc(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 0.7 + r() * 1.6, 0, 7); c.fill(); } }); t.colorSpace = THREE.NoColorSpace; return t; })());

const NX = 88, NA = 44;
/** 棒。つかんだ所がくぼみ、指に付いてくる */
export class Log {
  readonly mesh: THREE.Mesh; readonly root = new THREE.Group(); private ends: THREE.Mesh[] = []; private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute;
  constructor(side: THREE.Material, face: THREE.Material, private L0: number) {
    const g = new THREE.BufferGeometry(), n = (NX + 1) * (NA + 1), uv = new Float32Array(n * 2), ix: number[] = []; for (let i = 0; i <= NX; i++) for (let a = 0; a <= NA; a++) { const k = i * (NA + 1) + a; uv[k * 2] = (i / NX) * 2; uv[k * 2 + 1] = a / NA; if (i < NX && a < NA) ix.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2); } this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, side); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.root.add(this.mesh); for (const q of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(1, 48), face); e.rotation.y = q * Math.PI / 2; e.castShadow = true; this.ends.push(e); this.root.add(e); }
  }
  /** give は伸び縮みの余韻、grip はつかんだ所（棒の上の横の位置）と強さ */
  shape(c: Rod, off: number, give: number, grip: { x: number; k: number; lift: number }, low = 0) {
    const len = this.L0 * longOf(c) * (1 + give), cum = [0]; for (let i = 0; i < SEG; i++) cum.push(cum[i]! + 1 / c.r[i]! ** 2); const tot = cum[SEG]!, P = this.pos.array as Float32Array, N = this.nor.array as Float32Array, thin = 1 / Math.sqrt(1 + Math.max(-0.3, give)), xs: number[] = [], rs: number[] = [], ys: number[] = [], fl: number[] = []; let k = 0;
    for (let i = 0; i <= NX; i++) { const u = (i / NX) * SEG, j = Math.min(SEG - 1, Math.floor(u)), f = u - j, j2 = Math.min(SEG - 1, j + 1), x = ((cum[j]! + (cum[j + 1]! - cum[j]!) * f) / tot - 0.5) * len + off, s = c.sag[j]! + (c.sag[j2]! - c.sag[j]!) * f; let r = (c.r[j]! + (c.r[j2]! - c.r[j]!) * Math.max(0, f - 0.5) + (c.r[Math.max(0, j - 1)]! - c.r[j]!) * Math.max(0, 0.5 - f)) * thin; const d = (x - grip.x) / (0.34 + r * 0.55), b = Math.exp(-d * d); r *= 1 - 0.2 * grip.k * b + 0.07 * grip.k * Math.exp(-((Math.abs(d) - 1.7) ** 2) * 1.6); xs.push(x); rs.push(r); fl.push(s); ys.push(low + r * (1 - s * 0.7) + grip.lift * grip.k * Math.exp(-d * d * 0.16)); }
    for (let i = 0; i <= NX; i++) { const i0 = Math.max(0, i - 1), i1 = Math.min(NX, i + 1), dx = Math.max(1e-4, xs[i1]! - xs[i0]!), sl = (rs[i1]! - rs[i0]!) / dx, sy = (ys[i1]! - ys[i0]!) / dx, r = rs[i]!, s = fl[i]!, A = 1 - s * 0.7, B = 1 + s * 0.45; for (let a = 0; a <= NA; a++, k += 3) { const t = (a / NA) * 6.283185, sn = Math.sin(t), cs = Math.cos(t), ny = sn / A, nz = cs / B, nx = -sl - sy * sn, l = Math.hypot(nx, ny, nz); P[k] = xs[i]!; P[k + 1] = ys[i]! + sn * r * A; P[k + 2] = cs * r * B; N[k] = nx / l; N[k + 1] = ny / l; N[k + 2] = nz / l; } }
    this.pos.needsUpdate = this.nor.needsUpdate = true; this.ends.forEach((e, q) => { const i = q ? NX : 0; e.position.set(xs[i]!, ys[i]!, 0); e.scale.set(rs[i]! * (1 + fl[i]! * 0.45), rs[i]! * (1 - fl[i]! * 0.7), 1); });
  }
  /** 横の位置 x にある所が、棒の端からどのくらいか */
  static at(c: Rod, x: number, L0: number) { let s = 0; const tot = c.r.reduce((a, r) => a + 1 / (r * r), 0), w = (x / (L0 * longOf(c)) + 0.5) * tot; for (let i = 0; i < SEG; i++) { s += 1 / c.r[i]! ** 2; if (s >= w) return i / (SEG - 1); } return 1; }
}
/** 一粒。角を丸めた輪の胴と、切り口。歪みは、切り口の絵を引く場所を動かして出すので、絵は一枚で足りる */
export function bit(c: Rod, p: number, r: number, h: number, side: THREE.Material, face: THREE.Material): THREE.Group {
  const g = new THREE.Group(), b = Math.min(0.07, r * 0.14), H = h / 2, body = new THREE.Mesh(new THREE.LatheGeometry([[r - b, -H], [r - b * 0.4, -H + b * 0.16], [r - b * 0.08, -H + b * 0.55], [r, -H + b], [r, H - b], [r - b * 0.08, H - b * 0.55], [r - b * 0.4, H - b * 0.16], [r - b, H]].map(([x, y]) => new THREE.Vector2(x!, y!)), 44), side); body.castShadow = body.receiveShadow = true; g.add(body);
  const R = r - b, rings = [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.7, 0.8, 0.884, 0.886, 0.94, 1], NA = 44, P: number[] = [], U: number[] = [], N: number[] = [], ix: number[] = []; rings.forEach((q, i) => { for (let a = 0; a <= NA; a++) { const t = (a / NA) * 6.283185, x = Math.cos(t) * q, y = Math.sin(t) * q; P.push(x * R, 0.012 * (1 - q * q), -y * R); N.push(x * 0.05, 1, -y * 0.05); let u = x, v = y; if (q < 0.885) { [u, v] = from(c, p, x / 0.9, y / 0.9); u *= 0.9; v *= 0.9; const l = Math.hypot(u, v), m = 0.875; if (l > m) { u *= m / l; v *= m / l; } } U.push(u / 2 + 0.5, v / 2 + 0.5); if (i < rings.length - 1 && a < NA) { const k = i * (NA + 1) + a; ix.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2); } } });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(ix); for (const q of [1, -1]) { const f = new THREE.Mesh(G, face); f.position.y = q * H; if (q < 0) { f.rotation.x = Math.PI; } f.receiveShadow = true; g.add(f); } return g;
}
export const mid = (c: Rod, p: number) => c.r[clamp(Math.round(p * (SEG - 1)), 0, SEG - 1)]!;

/** 組む前の柔らかい棒。角の丸い六角で、先がふくらむ。z が手前 */
export function stickGeo(): THREE.BufferGeometry {
  const A = 24, rings: [number, number][] = [[1.2, 1], [1.38, 1], [1.47, 0.95], [1.535, 0.84], [1.575, 0.64], [1.595, 0.36]], P: number[] = [], ix: number[] = [], R = (t: number) => { let s = 0; for (let k = 0; k < 3; k++) s += Math.abs(Math.cos(t - k * Math.PI / 3)) ** 11; return 0.9 / s ** (1 / 11); };
  for (const [z, q] of rings) for (let a = 0; a < A; a++) { const t = (a / A) * 6.283185, r = R(t) * q; P.push(Math.cos(t) * r, Math.sin(t) * r, z); } P.push(0, 0, 1.6); const top = P.length / 3 - 1; for (let i = 0; i < rings.length - 1; i++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, k = i * A; ix.push(k + a, k + b, k + A + a, k + b, k + A + b, k + A + a); } for (let a = 0; a < A; a++) ix.push((rings.length - 1) * A + a, (rings.length - 1) * A + ((a + 1) % A), top);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** 外側の輪。厚みのある飴の板で、口の縁が丸い */
export const hoop = (r: number, w: number, l: number) => { const b = Math.min(w * 0.45, 0.14), g = new THREE.LatheGeometry([[r, -l / 2], [r, l / 2 - b], [r + b * 0.3, l / 2 - b * 0.3], [r + b, l / 2], [r + w - b, l / 2], [r + w - b * 0.3, l / 2 - b * 0.3], [r + w, l / 2 - b], [r + w, -l / 2], [r, -l / 2]].reverse().map(([x, y]) => new THREE.Vector2(x!, y!)), 72); g.rotateX(Math.PI / 2); /* 棒の胴と同じ絵を、同じ向きで巻けるように */ const v = g.attributes.uv as THREE.BufferAttribute, z = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < v.count; i++) v.setXY(i, (z.getZ(i) / l + 0.5) * 2, 1 - v.getX(i)); return g; };
