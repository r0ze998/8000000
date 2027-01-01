/** 夜店の一場面。指の動きを飴に伝え、目が二つ入ったら命を宿す。時計は外から進められるので、録画はいつも同じ絵になる */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { KNOTS, PULL, bodyOf, cool, dot2, drag, dye, grab, nearest, newCandy, pinch, reheat, snip, type Candy, type Grip, type Tint } from '../core/candy';
import { sample } from '../core/samples';
import { skinOf } from '../core/skin';
import { Walker } from '../core/walk';
import { dice } from '../core/rng';
import { clamp, ease, type V3 } from '../core/vec';
import { Alive, Eye, candyMaterial, geometryOf } from './body';
import { STREET_Z, TOP, glowRoom, makeHand, makeSet, makeShears } from './props';

export type Tool = 'pull' | 'pinch' | 'snip' | 'dye' | 'eye';
export type Stage = 'craft' | 'wake' | 'run';
export const HOME = TOP + 3.9;
export interface Cam { eye: V3; at: V3; fov: number; /** 絞り。0 で全部に焦点 */ blur: number }
const v3 = (p: V3) => new THREE.Vector3(...p), arr = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

export class Game {
  candy: Candy = newCandy(); stage: Stage = 'craft'; tool: Tool = 'pull'; tint: Tint = 'red'; yaw = 0; /** 画面の知らせ先 */ changed: () => void = () => {}; busy = false;
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400); readonly gl: THREE.WebGLRenderer; readonly set = makeSet(); readonly hand = makeHand(); readonly shears = makeShears(); readonly holder = new THREE.Group(); hero: Alive | null = null; crowd: Alive[] = []; /** 録画のとき、目の置き場を外から決める */ cam: Cam | null = null; private stick: THREE.Mesh;
  private pin = this.set.stall.getObjectByName('stand')!; private mat = candyMaterial(); private still = candyMaterial(); private mesh: THREE.Mesh; private eyes: Eye[] = []; private grip: Grip | null = null; private want = new THREE.Vector3(); private dirty = true; private bits: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = []; private spin: number | null = null; private lastX = 0; private plane = new THREE.Plane(); private ray = new THREE.Raycaster(); private t = 0; private wake = 0; private jump: { v: number } | null = null; private comp: EffectComposer; private bokeh: BokehPass; private bloom: UnrealBloomPass; private look = { eye: new THREE.Vector3(0, HOME + 1.6, 15), at: new THREE.Vector3(0, HOME - 0.2, 0), fov: 30, blur: 1 }; private key: THREE.DirectionalLight; private cut = 0; /** 目が通りに降りているか。台をまたぐときは、なめらかに寄せず切り替える */ private street = false; rough = 0.085;
  constructor(readonly canvas: HTMLCanvasElement, private fine: boolean) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.02; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap;
    const S = this.scene; S.background = new THREE.Color('#0b0a16'); S.fog = new THREE.Fog('#170f18', 60, 190); const pm = new THREE.PMREMGenerator(this.gl); S.environment = pm.fromScene(glowRoom(), 0.03).texture; S.environmentIntensity = 0.75; pm.dispose(); S.add(this.set.root, new THREE.HemisphereLight('#4a5aa8', '#3a1c10', 0.42));
    this.key = new THREE.DirectionalLight('#ffe0b4', 1.5); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); const c = this.key.shadow.camera; c.left = c.bottom = -16; c.right = c.top = 16; c.near = 1; c.far = 80; this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.03; S.add(this.key, this.key.target);
    const back = new THREE.DirectionalLight('#6d8dff', 0.5); back.position.set(10, 46, -24); S.add(back);
    this.stick = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 6.4, 14), new THREE.MeshStandardMaterial({ color: '#e2c08a', roughness: 0.6 })); this.stick.position.y = -3; this.stick.castShadow = true; this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.holder.add(this.mesh, this.stick); this.holder.position.set(0, HOME, 0); S.add(this.holder, this.hand, this.shears.root); this.hand.visible = this.shears.root.visible = false;
    this.comp = new EffectComposer(this.gl, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.bokeh = new BokehPass(S, this.camera, { focus: 15, aperture: 0.0007, maxblur: 0.011 }); this.bokeh.enabled = fine; this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 0.92); this.comp.addPass(new RenderPass(S, this.camera)); this.comp.addPass(this.bokeh); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); this.show();
  }
  size(w: number, h: number, ratio: number) { this.gl.setPixelRatio(ratio); this.gl.setSize(w, h, false); this.comp.setPixelRatio(ratio); this.comp.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** 縁日を歩く、よその飴。作った飴もここに混ざる */
  people(n: number, own: Candy[] = []) { for (const a of this.crowd) a.dispose(); const list = [...own, ...Array.from({ length: Math.max(0, n - own.length) }, (_, i) => sample(300 + i))]; this.crowd = list.map((c, i) => { const way = i % 4 ? 1 : -1, r = dice(i * 131 + 3), x = r() * 100 - 50, z = STREET_Z + 11 - r() * 23, a = new Alive(c, new Walker(c, i, [x, 0, z], (way * Math.PI) / 2), this.still, 0.11, this.fine); this.scene.add(a.root); return a; }); }

  /** 通りの飴どうしが重ならないよう、そっと押し分ける。足は地に付いたまま、次の一歩で付いてくる */
  private part(dt: number) { const all = [...this.crowd, ...this.guests]; if (this.hero && this.hero.walk.pos[2] < -10) all.push(this.hero); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i]!.walk.pos, b = all[j]!.walk.pos, x = b[0] - a[0], z = b[2] - a[2], d = Math.hypot(x, z), need = 3.4; if (d >= need || d < 1e-4) continue; const k = (need - d) / d * Math.min(0.5, dt * 2.5); a[0] -= x * k * 0.3; a[2] -= z * k; b[0] += x * k * 0.3; b[2] += z * k; } }
  /** 動画の主役など、外から通りに加えた飴 */
  guests: Alive[] = [];

  /* ---- 手を動かす ---- */
  private show() { this.dirty = false; const t0 = performance.now(); geometryOf(skinOf(this.candy, this.grip ? this.rough : 0.055), this.mesh.geometry); /* 引いている間は指に遅れないことを優先し、かかった時間を見て網の細かさを変える。録画では変えない */ if (this.grip && !this.busy) { const ms = performance.now() - t0; this.rough = clamp(this.rough * (ms > 11 ? 1.06 : ms < 6 ? 0.98 : 1), 0.08, 0.14); } for (const e of this.eyes) e.root.removeFromParent(); this.eyes = this.candy.eyes.map((e) => { const k = new Eye(v3(e.p), v3(e.n), e.on < 0 ? 0.27 : 0.2); this.holder.add(k.root); return k; }); this.stick.position.y = -3.2 - bodyOf(this.candy) * 0.5; }
  redraw() { this.dirty = true; }
  local(p: V3): V3 { return arr(this.holder.worldToLocal(v3(p))); }
  aim(x: number, y: number) { this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera); const h = this.stage === 'craft' ? this.ray.intersectObject(this.mesh, false)[0] : undefined; return h ? { p: arr(this.holder.worldToLocal(h.point.clone())), n: arr(h.normal ?? h.face!.normal), world: h.point } : null; }
  down(x: number, y: number) {
    if (this.stage !== 'craft' || this.busy) return; const h = this.aim(x, y); this.lastX = x; if (!h) { this.spin = x; return; } const c = this.candy, near = nearest(c, h.p);
    if (this.tool === 'pull') { if (this.take(h.p, h.n)) { this.plane.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(new THREE.Vector3()).negate(), h.world); this.want.copy(h.world); } }
    else if (this.tool === 'pinch') this.press(near.on); else if (this.tool === 'snip') this.chop(near.on, near.at, h.world); else if (this.tool === 'dye') { dye(c, near.on, this.tint); this.dirty = true; } else this.mark(h.p, h.n);
    this.changed();
  }
  move(x: number, y: number) { if (this.spin !== null) { this.yaw += (x - this.lastX) * 2.2; this.lastX = x; return; } if (!this.grip) return; this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera); this.ray.ray.intersectPlane(this.plane, this.want); }
  up() { this.spin = null; if (this.grip) { this.grip = null; this.dirty = true; } this.changed(); }
  take(p: V3, n: V3): boolean { this.grip = grab(this.candy, p, n); return !!this.grip; }
  lead(world: V3) { this.want.set(...world); }
  press(on: number) { const d = this.camera.position.clone().sub(this.holder.position).normalize().applyQuaternion(this.holder.quaternion.clone().invert()); if (pinch(this.candy, on, arr(d))) this.dirty = true; }
  chop(on: number, at: number, world: THREE.Vector3) { const r = snip(this.candy, on, at); this.cut = 0.28; this.shears.root.position.copy(world); if (!r) return; this.dirty = true; if (r.piece.length > 1) { const pts = r.piece.map((p) => this.holder.localToWorld(v3(p))), m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.14, 8), new THREE.MeshPhysicalMaterial({ color: '#f2d6a6', roughness: 0.2, clearcoat: 1 })); this.scene.add(m); this.bits.push({ m, v: new THREE.Vector3(0.8, 2, 2), t: 0 }); } }
  mark(p: V3, n: V3) { const born = dot2(this.candy, p, n); this.dirty = true; if (born) { this.stage = 'wake'; this.wake = 0; } }
  warm() { if (this.stage !== 'craft') return; reheat(this.candy); this.dirty = true; this.changed(); }
  again() { if (this.hero) { const h = this.hero; h.walk.pos[2] = STREET_Z + 8; h.lift = 0; this.crowd.push(h); if (this.crowd.length > 44) this.crowd.splice(0, 1)[0]!.dispose(); this.hero = null; } this.candy = newCandy(); this.stage = 'craft'; this.yaw = 0; this.holder.visible = true; this.jump = null; this.tool = 'pull'; this.dirty = true; this.changed(); }

  /* ---- 時を進める ---- */
  step(dt: number) {
    this.t += dt; const c = this.candy, t = this.t; if (this.stage === 'craft') { if (!this.busy) cool(c, dt); if (this.grip) { drag(c, this.grip, arr(this.holder.worldToLocal(this.want.clone())), dt); this.dirty = true; if (this.grip.snapped) { this.grip = null; this.changed(); } } }
    this.mat.heat.value = this.stage === 'craft' ? ease((c.heat - 0.1) / 0.9) : Math.max(0, this.mat.heat.value - dt * 1.5); this.mat.roughness = 0.16 + (1 - c.gloss) * 0.5; this.mat.clearcoat = c.gloss; this.holder.rotation.y = this.yaw; this.holder.updateMatrixWorld(true); if (this.dirty) this.show();
    if (this.stage === 'wake') { this.wake += dt; const u = this.wake; this.eyes.forEach((e) => { const o = ease((u - 0.55) / 0.22), b = u > 0.95 && u < 1.06 ? 0.1 : 1; e.look(o, b, 0, 0); }); this.holder.position.x = u > 0.3 && u < 0.55 ? Math.sin(u * 90) * 0.05 : 0; if (u > 1.2) this.free(); }
    if (this.hero && this.stage === 'run') this.flee(dt);
    for (const a of this.crowd) { if (a.walk.pos[0] > 62) a.walk.pos[0] = -62; if (a.walk.pos[0] < -62) a.walk.pos[0] = 62; a.step(dt); }
    this.part(dt); for (const f of this.set.folk) { f.t += dt; f.g.position.x += f.v * dt; if (Math.abs(f.g.position.x) > 110) f.g.position.x *= -0.99; f.g.position.y = Math.abs(Math.sin(f.t * Math.abs(f.v) * 0.9)) * 0.5; f.g.rotation.z = Math.sin(f.t * Math.abs(f.v) * 0.9) * 0.025; }
    this.set.swing.forEach((o, i) => { o.rotation.z = Math.sin(t * 1.1 + i) * 0.04; });
    this.bits = this.bits.filter((b) => { b.t += dt; b.v.y -= 22 * dt; b.m.position.addScaledVector(b.v, dt); if (b.t < 1) return true; b.m.removeFromParent(); b.m.geometry.dispose(); return false; });
    // 手と鋏
    const tip = this.grip ? c.limbs[this.grip.limb]?.pts[KNOTS - 1] : undefined; this.hand.visible = !!tip; if (tip) { this.hand.position.copy(this.holder.localToWorld(v3(tip))); const s = this.hand.position.x >= -0.2 ? 1 : -1; this.hand.scale.set(s, 1, 1); } this.cut = Math.max(0, this.cut - dt); this.shears.root.visible = this.cut > 0; this.shears.close(clamp(1 - Math.abs(this.cut - 0.12) / 0.12)); this.shears.root.rotation.z = 0.35; this.view(dt);
  }
  /** 棒を離れる */
  private free() { const c = this.candy; c.heat = 0; c.limbs.forEach((l) => { l.pts = l.pts.map((p) => this.turned(p)); l.face = this.turned(l.face); }); c.eyes = c.eyes.map((e) => ({ ...e, p: this.turned(e.p), n: this.turned(e.n) })); const n = c.eyes.reduce((a, e) => [a[0] + e.n[0], a[1] + e.n[2]], [0, 0]), w = new Walker(c, Math.round(bodyOf(c) * 9999), [0, 0, 0], Math.atan2(n[0]!, n[1]!)); w.go = 0; this.hero = new Alive(c, w, this.mat, 0.055); this.hero.lift = Math.max(TOP, HOME - w.height); this.scene.add(this.hero.root); this.holder.visible = false; this.stage = 'run'; this.wake = 0; this.jump = { v: 0 }; this.changed(); }
  private turned(p: V3): V3 { const a = this.yaw, s = Math.sin(a), k = Math.cos(a); return [p[0] * k + p[2] * s, p[1], -p[0] * s + p[2] * k]; }
  /** 台に降り、あたりを見て、縁から飛び降り、通りを走る */
  private flee(dt: number) {
    const h = this.hero!, w = h.walk; this.wake += dt; const onTop = w.pos[2] > -9.8, floor = onTop ? TOP : 0; if (this.jump || h.lift > floor) { this.jump ??= { v: 5 }; this.jump.v -= 34 * dt; h.lift += this.jump.v * dt; if (h.lift <= floor) { h.lift = floor; this.jump = null; } }
    const goal = onTop ? Math.PI + 0.25 : Math.PI / 2; if (this.wake > 0.75) { w.go = this.jump ? 1.2 : 1.5; let d = (((goal - w.heading) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI; if (!onTop && w.pos[2] > STREET_Z + 6) d += 0.9; w.heading += clamp(d, -1, 1) * Math.min(1, dt * 4.2); } if (w.pos[0] > 58) w.pos[0] = -58; h.step(dt);
  }
  private view(dt: number) {
    const tall = this.camera.aspect < 1, L = this.look; let eye: V3, at: V3, fov = tall ? 38 : 30, blur = 1, soft = 3.2;
    if (this.cam) { ({ eye, at, fov, blur } = this.cam); soft = 1e3; } else if (this.stage !== 'run' || !this.hero) { if (this.street) { this.street = false; soft = 1e3; } eye = [0, HOME + 1.5, tall ? 21 : 15]; at = [0, HOME - (tall ? 1.3 : 0.3), 0]; if (soft < 1e3) soft = 5; } else { const p = this.hero.walk.pos, y = this.hero.lift; if (p[2] > -9.5 || y > 0.3) { eye = [p[0] * 0.5 + 2, y + 5.5, p[2] + 15]; at = [p[0], y + 1.6, p[2]]; } else { if (!this.street) { this.street = true; soft = 1e3; } eye = [p[0] + 9, 3.6, Math.min(-10.5, p[2] + (tall ? 15 : 11))]; at = [p[0] + 0.5, y + 1.7, p[2]]; } }
    const k = 1 - Math.exp(-soft * dt); L.eye.lerp(v3(eye), k); L.at.lerp(v3(at), k); L.fov += (fov - L.fov) * k; L.blur += (blur - L.blur) * k; const C = this.camera; C.position.copy(L.eye); C.lookAt(L.at); if (Math.abs(C.fov - L.fov) > 1e-3) { C.fov = L.fov; C.updateProjectionMatrix(); } C.updateMatrixWorld();
    const u = this.bokeh.uniforms as Record<string, { value: number }>; u.focus!.value = L.eye.distanceTo(L.at); u.aperture!.value = 0.0014 * L.blur; u.maxblur!.value = 0.018 * L.blur; this.key.target.position.copy(L.at); this.key.position.copy(L.at).add(new THREE.Vector3(-9, 21, 13)); this.set.stall.visible = L.eye.z > -9; this.pin.visible = this.stage !== 'run';
  }
  /** 遅い機械では、ぼかしを外す */
  ease(level: number) { this.bokeh.enabled = this.fine && level < 1; this.bloom.enabled = level < 3; this.gl.shadowMap.enabled = level < 2; }
  render() { this.comp.render(); }
  get cold() { return this.candy.heat < PULL.snap; }
}
