/** 手の仕事の台。木の台と、店の中をぼかした一枚だけ。路地や客や瓶は、この間は描かない。
 *  木と布の写真は ambientCG（CC0）。出どころは docs/数字と資料.md */
import * as THREE from 'three';
import linenN from '../assets/linen-n.webp';
import linenC from '../assets/linen.webp';
import tableN from '../assets/table-n.webp';
import tableR from '../assets/table-r.webp';
import tableC from '../assets/table.webp';
import { box, mesh, phy, std, type Stage } from './kit/stage';
import { TOP } from './room';

const BACK = { z: -7.5, w: 54, y0: TOP - 3, y1: TOP + 21, eye: 26 };
const load = new THREE.TextureLoader();
/** 写真を読む。届いたら描き直す */
const photo = (s: Stage, url: string, rep: [number, number], color: boolean, on: () => void, plain: string) => { const t = load.load(url, () => { s.stir(); on(); }, undefined, () => { /* 届かない時は、一色で代える */ const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d')!; g.fillStyle = plain; g.fillRect(0, 0, 4, 4); (t as THREE.Texture<unknown>).image = c; t.needsUpdate = true; s.stir(); on(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
const BLUR = { vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D a; uniform vec2 d; void main(){ vec4 s=vec4(0.); float w=0.; for(int i=-7;i<=7;i++){ float k=exp(-float(i*i)/22.); s+=min(texture2D(a,v+d*float(i)),vec4(2.))*k; w+=k; } gl_FragColor=s/w; }' };
export class Bench {
  readonly root = new THREE.Group(); private back: THREE.Mesh; private kin: [THREE.Texture, THREE.Texture][] = []; private shots = new Map<string, THREE.WebGLRenderTarget>(); /** 盆に敷く布 */ readonly linen: THREE.MeshStandardMaterial; /** 受け台の木。台と同じ写真 */ readonly wood: THREE.MeshPhysicalMaterial; private cloth: THREE.MeshStandardMaterial;
  constructor(private s: Stage, on: () => void) {
    const rep: [number, number] = [2.6, 1.6], map = photo(s, tableC, rep, true, on, '#8a5a34'), wood = phy({ map, normalMap: photo(s, tableN, rep, false, on, '#8080ff'), roughnessMap: photo(s, tableR, rep, false, on, '#909090'), color: '#ffe3bd', roughness: 0.95, specularIntensity: 0.3, envMapIntensity: 0.5, normalScale: new THREE.Vector2(0.7, 0.7) }), top = mesh(new THREE.PlaneGeometry(46, 23.4), wood, 0, TOP, 5); top.rotation.x = -Math.PI / 2; top.castShadow = false;
    const edge = box(46, 1.5, 0.5, phy({ map, color: '#c99a72', roughness: 0.7, envMapIntensity: 0.4 }), 0, TOP - 0.77, 16.5), under = mesh(new THREE.PlaneGeometry(60, 30), std({ color: '#1d120b', roughness: 1 }), 0, TOP - 16.3, 14); this.back = new THREE.Mesh(new THREE.PlaneGeometry(BACK.w, BACK.y1 - BACK.y0), new THREE.MeshBasicMaterial({ fog: false })); this.back.position.set(0, (BACK.y0 + BACK.y1) / 2, BACK.z);
    const own = (x: THREE.Texture, k: number) => { const c = x.clone(); c.repeat.set(k, k); return c; }; this.wood = phy({ map: own(map, 0.22), normalMap: own(wood.normalMap!, 0.22), color: '#ffffff', emissive: '#6b3c18', emissiveIntensity: 0.28, roughness: 0.62, specularIntensity: 0.5, envMapIntensity: 0.6 }); this.kin.push([map, this.wood.map!], [wood.normalMap!, this.wood.normalMap!]);
    this.linen = std({ map: photo(s, linenC, [3, 1.6], true, on, '#d8d4cc'), normalMap: photo(s, linenN, [3, 1.6], false, on, '#8080ff'), color: '#fff3dc', roughness: 1 }); this.cloth = this.linen.clone(); this.cloth.side = THREE.DoubleSide; /* 何度も使う材質。飴を片づける時に捨てない */ for (const m of [this.linen, this.cloth, this.wood]) m.userData.keep = true; this.root.add(top, edge, under, this.back);
  }
  /** 組む飴を受ける台。丸くくり抜いた木に、布を掛ける。r は飴の半径 */
  cradle(r: number, low: number): THREE.Group { for (const [a, b] of this.kin) if (a.image && !b.version) b.needsUpdate = true; const g = new THREE.Group(), s = new THREE.Shape(), w = r * 1.05, top = -r * 0.5, a0 = Math.asin(-top / r); s.moveTo(-w - 0.32, low); s.lineTo(w + 0.32, low); s.lineTo(w + 0.16, top + 0.08); s.quadraticCurveTo(w + 0.1, top + 0.2, w - 0.02, top + 0.16); s.lineTo(Math.cos(a0) * r + 0.02, top); s.absarc(0, 0, r, -a0, -Math.PI + a0, true); s.lineTo(-w + 0.02, top + 0.16); s.quadraticCurveTo(-w - 0.1, top + 0.2, -w - 0.16, top + 0.08); s.closePath(); for (const z of [-1.15, 0.55]) { const e = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 28 }); g.add(mesh(e, this.wood, 0, 0, z)); } g.add(box(w * 2 + 0.5, 0.12, 2.2, this.wood, 0, low + 0.07, 0)); const c = new THREE.CylinderGeometry(r - 0.015, r - 0.015, 3.36, 40, 6, true, -1.12, 2.24), p = c.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + Math.sin(p.getY(i) * 7 + x * 3) * 0.006; p.setX(i, x * k); p.setZ(i, z * k); } c.computeVertexNormals(); const cl = mesh(c, this.cloth); cl.rotation.x = Math.PI / 2; g.add(cl); return g; }
  /** いまの店を一度だけ描き、ぼかして背に立てる。同じ天気なら使い回す */
  bake(key: string, hide: THREE.Object3D[]) {
    let t = this.shots.get(key); const gl = this.s.gl; if (!t) {
      const mk = () => new THREE.WebGLRenderTarget(384, 172, { type: THREE.HalfFloatType }), a = mk(), b = mk(); t = mk(); const cam = new THREE.PerspectiveCamera(), y = TOP + 5, n = 0.5, f = n / BACK.eye; cam.position.set(0, y, BACK.z + BACK.eye); cam.updateMatrixWorld(); cam.projectionMatrix.makePerspective(-BACK.w / 2 * f, BACK.w / 2 * f, (BACK.y1 - y) * f, (BACK.y0 - y) * f, n, 400); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); const was = hide.map((o) => o.visible), me = this.root.visible; hide.forEach((o) => (o.visible = false)); this.root.visible = false; gl.setRenderTarget(a); gl.clear(); gl.render(this.s.scene, cam); hide.forEach((o, i) => (o.visible = was[i]!)); this.root.visible = me;
      const m = new THREE.ShaderMaterial({ ...BLUR, uniforms: { a: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false, toneMapped: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(); q.frustumCulled = false; sc.add(q); let from = a; for (const [to, x, yy] of [[b, 1 / 384, 0], [a, 0, 1 / 172], [b, 1.6 / 384, 0], [t, 0, 1.6 / 172]] as const) { m.uniforms.a!.value = from.texture; (m.uniforms.d!.value as THREE.Vector2).set(x, yy); gl.setRenderTarget(to); gl.render(sc, cam); from = to; } gl.setRenderTarget(null); a.dispose(); b.dispose(); m.dispose(); q.geometry.dispose(); this.shots.set(key, t);
    } const m = this.back.material as THREE.MeshBasicMaterial; if (m.map !== t.texture) { m.map = t.texture; m.color.setScalar(0.62); m.needsUpdate = true; }
  }
}
