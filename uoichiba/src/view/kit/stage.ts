/** 舞台。描画、光のにじみ、目の動き、指の当たりを受け持つ */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, ease, type V3 } from '../../core/vec';

export interface Shot { eye: V3; at: V3; fov?: number; /** 縦長の画面での目。無ければ少し引く */ tall?: V3; lookTall?: V3; /** 縦長の画面で、絵の上にする向き。魚を縦に置いて大きく見せる */ upTall?: V3; fovTall?: number }
export const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
export const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
export const phy = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const b = at(new THREE.Mesh(g, m), x, y, z); b.castShadow = b.receiveShadow = true; return b; };
export const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const v3 = (p: V3) => new THREE.Vector3(...p);
export const FONT = "'Shippori Mincho','Hiragino Mincho ProN','Noto Serif CJK JP',serif";
export function paint(w: number, h: number, f: (g: CanvasRenderingContext2D) => void, rep?: [number, number]): THREE.CanvasTexture { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }

export class Stage {
  readonly gl: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(32, 1, 0.3, 500); readonly key = new THREE.DirectionalLight('#fff', 2); private comp: EffectComposer; private bloom: UnrealBloomPass; private eye = new THREE.Vector3(0, 5, 20); private look = new THREE.Vector3(); private fov = 32; private up = new THREE.Vector3(0, 1, 0); private ray = new THREE.Raycaster(); shot: Shot = { eye: [0, 5, 20], at: [0, 0, 0] }; /** 目の移る速さ */ soft = 2.6; private jump = true; private shake = 0; private t = 0;
  constructor(readonly canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', preserveDrawingBuffer: true }); this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0005; this.key.shadow.normalBias = 0.04; this.scene.add(this.key, this.key.target); this.comp = new EffectComposer(this.gl, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.5, 0.95); this.comp.addPass(new RenderPass(this.scene, this.camera)); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
  }
  get tall() { return this.camera.aspect < 1; }
  private full: [number, number, number] | null = null;
  size(w: number, h: number, ratio: number) { if (w !== 480 || h !== 320) this.full = [w, h, ratio]; this.gl.setPixelRatio(ratio); this.gl.setSize(w, h, false); this.comp.setPixelRatio(ratio); this.comp.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.jump = true; }
  /** 影を落とす広さと、主な光の向き */
  light(color: string, k: number, from: V3, span: number, near = 1, far = 120) { this.key.color.set(color); this.key.intensity = k; this.key.position.set(...from); const c = this.key.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.near = near; c.far = far; c.updateProjectionMatrix(); }
  /** 映り込みだけのための、小さな部屋 */
  reflect(bg: string, lamps: readonly [color: string, k: number, p: V3, w: number, h: number][], k = 1) { const s = new THREE.Scene(); s.background = new THREE.Color(bg); for (const [c, i, p, w, h] of lamps) { const m = at(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })), ...p); m.lookAt(0, 0, 0); s.add(m); } const pm = new THREE.PMREMGenerator(this.gl); this.scene.environment?.dispose(); this.scene.environment = pm.fromScene(s, 0.03).texture; this.scene.environmentIntensity = k; pm.dispose(); }
  cut(s: Shot) { this.shot = s; this.jump = true; }
  bump(k: number) { this.shake = Math.max(this.shake, k); }
  aim(x: number, y: number) { this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera); return this.ray; }
  hit(x: number, y: number, o: THREE.Object3D[]) { return this.aim(x, y).intersectObjects(o, true)[0]; }
  onPlane(x: number, y: number, p: THREE.Plane) { return this.aim(x, y).ray.intersectPlane(p, new THREE.Vector3()); }
  screen(p: THREE.Vector3): [number, number] { const q = p.clone().project(this.camera); return [q.x, q.y]; }
  step(dt: number) {
    this.t += dt; const s = this.shot, a = v3(s.at), e = v3(s.eye); let f = s.fov ?? 32; if (this.tall) { if (s.tall) e.set(...s.tall); else e.sub(a).multiplyScalar(1.5).add(a); if (s.lookTall) a.set(...s.lookTall); f = s.fovTall ?? f + 8; } const top = this.tall && s.upTall ? v3(s.upTall) : new THREE.Vector3(0, 1, 0); const k = this.jump ? 1 : 1 - Math.exp(-this.soft * dt); this.jump = false; this.eye.lerp(e, k); this.look.lerp(a, k); this.up.lerp(top, k).normalize(); this.fov += (f - this.fov) * k; this.shake = Math.max(0, this.shake - dt * 2.5); const C = this.camera; C.position.copy(this.eye); C.position.x += Math.sin(this.t * 71) * this.shake * 0.12; C.position.y += Math.sin(this.t * 53) * this.shake * 0.12; C.up.copy(this.up); C.lookAt(this.look); C.fov = this.fov; C.updateProjectionMatrix(); C.updateMatrixWorld();
  }
  /** 別の目で一枚だけ撮る。写しの大きさで描き、すぐ元へ戻す */
  photo(s: Shot, w = 480, h = 320): string {
    const was = { shot: this.shot, eye: this.eye.clone(), look: this.look.clone(), fov: this.fov, up: this.up.clone(), shake: this.shake, jump: this.jump }, full = this.full; this.size(w, h, 1); this.shake = 0; this.cut(s); this.step(0); this.render(); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(this.gl.domElement, 0, 0, w, h);
    this.shot = was.shot; this.eye.copy(was.eye); this.look.copy(was.look); this.fov = was.fov; this.up.copy(was.up); this.shake = was.shake; if (full) this.size(...full); this.jump = was.jump; if (full) { this.step(0); this.render(); } return c.toDataURL('image/jpeg', 0.84);
  }
  ease(level: number) { this.bloom.enabled = level < 2; this.gl.shadowMap.enabled = level < 3; }
  render() { this.comp.render(); }
  dispose() { this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) { (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose(); } } }); this.scene.environment?.dispose(); this.comp.dispose(); this.gl.dispose(); this.gl.forceContextLoss(); }
}
/** 一場面。画面はこれを通してだけ場面に触る */
export interface Act { step(dt: number): void; down(x: number, y: number): void; move(x: number, y: number): void; up(): void; changed: () => void }
/** 0 から 1 へ、決まった時間で進む動き */
export class Tween { private list: { t: number; sec: number; f: (u: number) => void; end?: (() => void) | undefined }[] = []; add(sec: number, f: (u: number) => void, end?: () => void, wait = 0) { this.list.push({ t: -wait, sec, f, end }); } get busy() { return this.list.length > 0; } step(dt: number) { const over: (() => void)[] = []; this.list = this.list.filter((w) => { w.t += dt; if (w.t < 0) return true; const u = clamp(w.t / w.sec); w.f(ease(u)); if (u < 1) return true; if (w.end) over.push(w.end); return false; }); over.forEach((f) => f()); } }
