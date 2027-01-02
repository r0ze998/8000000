/** 手の仕事。組む → つかんで引く → すべらせて切る。終わったら、棒を店へ渡す */
import * as THREE from 'three';
import { CELLS, PIECES, RINGS, SEG, cellAt, STIFF, THIN, blank, done, placeOf, ready, rodOf, sameDesign, thick, under, warm, wide, type Design, type Inlay, type Ink, type Plain, type Rod } from '../core/kumi';
import { HASTE, drag, fingers, gain, grab, loose, stroke } from '../core/pull';
import type { Bench } from '../core/save';
import { cover, mirror, type Mirror, type Part } from '../core/tehon';
import { clamp } from '../core/vec';
import { Log, bit, candy, grain, mid, pore, silk } from './candy';
import { sfx } from './kit/sound';
import { Tween, at, box, mesh, phy, std, type Stage } from './kit/stage';
import { wood } from './kit/town';
import { HUE, TOP } from './room';
import { crack, draw, sectionTex } from './section';

const R0 = 2.15, FACE: [number, number, number] = [0, 8.1, 4], L0 = 3.4, /** 棒を置く奥行き */ ROW = 3.2, CH = 0.62, CW = 0.5;
/** core は、取っておいた芯を入れる */
export type Brush = 'stick' | 'core' | Part;
const plainOf = (d: Design): Design => ({ cells: [...d.cells], rim: d.rim, ...(d.inlays?.length ? { inlays: [...d.inlays] } : {}) });
export interface CraftOpts { seed: number; sec: number; helped: () => boolean; bench: Bench | null; /** 盆に敷く布 */ linen: THREE.Material; design: Design | null; changed: () => void; /** 区切りごとに保存する */ keep: (b: Bench) => void }
export class Craft {
  readonly root = new THREE.Group(); phase: 'build' | 'pull' | 'chop' | 'name' = 'build'; design: Design; ink: Ink = 'red'; brush: Brush = 'stick'; mirror: Mirror = 'pair'; /** いま選んでいる芯と、入れる大きさ */ gem: Plain | null = null; big: 1 | 2 = 2; rod: Rod; cuts = 0; hover = -1; fires = 0; readonly f = fingers();
  private undos: Design[] = []; private tw = new Tween(); private gems = new THREE.Group(); private shown: readonly Inlay[] | undefined; private sticks: THREE.InstancedMesh; private core: THREE.Group; private rim: THREE.Mesh; private log: Log | null = null; private glow = { heat: { value: 1 } }; private face: THREE.MeshPhysicalMaterial | null = null; private side: THREE.MeshPhysicalMaterial | null = null; /** 引く間だけ呼ぶ。画面の小さな部品はこれを聞く */ readonly ears = new Set<() => void>(); private grip = { x: 0, k: 0, lift: 0.2 }; private pulls = 0; private way = 0; private off = 0; private give = 0; private gv = 0; private want = 0; private slid = 0; private lastX = 0; private lastZ = 0; private knife = new THREE.Group(); private bits: THREE.Group[] = []; private tray = new THREE.Group(); private painting = false;   private flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(FACE[2] + 1.5)); private auto = 0; private n = 0; private busy = false; private cols = 7;
  constructor(private s: Stage, private o: CraftOpts) {
    this.design = o.bench?.design ?? (o.design ? plainOf(o.design) : blank()); this.rod = o.bench?.rod ? structuredClone(o.bench.rod) : rodOf(o.seed, o.sec); const g = new THREE.CylinderGeometry(1, 1, 3, 6); g.rotateX(Math.PI / 2); this.sticks = new THREE.InstancedMesh(g, candy({ roughness: 0.3 }, this.glow), CELLS.length); this.sticks.castShadow = true; this.core = at(new THREE.Group(), ...FACE); this.rim = mesh(new THREE.CylinderGeometry(R0 * 1.1, R0 * 1.1, 2.9, 64, 1, true), candy({ side: THREE.DoubleSide }, this.glow)); this.rim.rotation.x = Math.PI / 2; const w = std({ map: wood('#a97a48', '#4d2d14', 3), roughness: 0.7 }); this.core.add(this.sticks, this.gems, this.rim, box(3.6, 0.5, 2.6, w, 0, -2.34, 0)); for (const q of [-1, 1]) { const b = box(0.5, 1.1, 2.6, w, q * 1.75, -1.9, 0); b.rotation.z = -q * 0.5; this.core.add(b); }
    this.root.add(this.core); const bl = mesh(new THREE.BoxGeometry(0.09, 2.1, 4.2), std({ color: '#f2f4f5', metalness: 0.72, roughness: 0.28, envMapIntensity: 2.2 }), 0, 1.05, 0), hd = mesh(new THREE.CylinderGeometry(0.2, 0.22, 2.2, 14), std({ map: wood('#8a5a34', '#2a160b', 5), roughness: 0.6 }), 0, 1.75, 3.1); hd.rotation.x = Math.PI / 2; this.knife.add(bl, hd); this.knife.visible = false; this.tray.visible = false; this.root.add(this.knife, this.tray); this.recolor();
    const step = o.bench?.step ?? 'build'; if (step === 'build') { this.tw.add(0.5, (u) => { this.core.position.y = FACE[1] - 3 * (1 - u); this.core.scale.setScalar(0.5 + 0.5 * u); }); this.look('build'); return; }
    this.core.visible = false; this.makeLog(); this.log!.root.visible = false; this.makeBits(); this.setTray(); this.cuts = o.bench!.cuts; this.bits.forEach((b, k) => { if (k < this.cuts) { b.position.copy(this.seat(k)); b.rotation.set(0, 0, 0); } }); this.phase = step; this.knife.visible = step === 'chop' && this.cuts < PIECES; this.knife.position.set(this.edge(this.cuts), TOP + 2, 2.4); this.look(this.cuts < PIECES ? 'chop' : 'row');
  }
  private look(k: 'build' | 'pull' | 'chop' | 'row') { const s = this.s; if (k === 'build') s.shot = { eye: [1.7, 9, 15.4], at: [1.7, 7.8, 3], fov: 34, tall: [0, 9, 20.6], lookTall: [0, 6.5, 5] }; else if (k === 'pull') this.near(); else if (k === 'chop') s.cut({ eye: [0, 12.6, 14.2], at: [0, 5.5, 3.5], fov: 34, tall: [0, 15.5, 18.5], lookTall: [0, 4.9, 3.9] }); else s.shot = { eye: [0, 14.2, 11.8], at: [0, 5, 5.9], fov: 34, tall: [0, 23, 13], lookTall: [0, 5.2, 8] }; }
  /** 細くなるほど、目を寄せる */
  private near() { const u = clamp((1 - thick(this.rod)) / (1 - THIN)), m = (a: number, b: number) => a + (b - a) * u; this.s.shot = { eye: [0, m(12.2, 11.2), m(14.4, 11.8)], at: [0, m(5.1, 5.2), m(3, 3)], fov: m(32, 23), tall: [0, m(15.6, 13.6), m(18, 14.6)], lookTall: [0, m(4.3, 4.7), m(3.9, 3.6)] }; }
  private bench(step: Bench['step']): Bench { return { design: this.design, step, rod: step === 'build' ? null : this.rod, cuts: this.cuts }; }
  /* ---- 組む ---- */
  private marks(): number[] { return this.hover < 0 ? [] : this.brush === 'core' ? this.seats(this.hover).flatMap((i) => under(i, this.big)) : mirror(this.mirror, this.brush === 'stick' ? [this.hover] : cover(this.brush, this.hover)); }
  /** 芯を入れる場所。写した先で重なるなら、初めの一つだけにする */
  private seats(at: number): number[] { const o: number[] = []; for (const i of mirror(this.mirror, [at])) if (o.every((j) => Math.hypot(CELLS[i]!.x - CELLS[j]!.x, CELLS[i]!.y - CELLS[j]!.y) > wide(this.big) * 1.85)) o.push(i); return o; }
  /** 芯は、棒の上に丸い断面として見せる */
  private setGems() { const a = this.design.inlays; if (a === this.shown) return; this.shown = a; for (const m of [...this.gems.children] as THREE.Mesh[]) { m.geometry.dispose(); m.removeFromParent(); } for (const g of a ?? []) { const c = CELLS[g.at]!, r = wide(g.r) * R0, f = phy({ map: sectionTex(g.d, null, 0.5, 192), roughness: 0.3, clearcoat: 0.6 }), m = mesh(new THREE.CylinderGeometry(r, r, 3.06, 40), [candy({ color: HUE[g.d.rim] }, this.glow), f, f] as unknown as THREE.Material, c.x * R0, c.y * R0, 0.02); m.rotation.set(Math.PI / 2, Math.PI / 2, 0); this.gems.add(m); } }
  private recolor() { this.setGems(); const o = new THREE.Object3D(), c = new THREE.Color(), k = (1 / (RINGS + 0.62)) * R0 * 0.57, on = new Set(this.marks()); CELLS.forEach((e, i) => { o.position.set(e.x * R0, e.y * R0, on.has(i) ? 0.12 : 0); o.scale.set(k, k, 1); o.updateMatrix(); this.sticks.setMatrixAt(i, o.matrix); c.set(HUE[this.design.cells[i]!]); if (on.has(i)) c.lerp(new THREE.Color(this.brush === 'core' ? '#ffd24a' : HUE[this.ink]), 0.55); this.sticks.setColorAt(i, c); }); this.sticks.instanceMatrix.needsUpdate = true; this.sticks.instanceColor!.needsUpdate = true; (this.rim.material as THREE.MeshPhysicalMaterial).color.set(HUE[this.design.rim]); }
  private push() { this.undos.push(this.design); if (this.undos.length > 60) this.undos.shift(); }
  private set(d: Design) { this.design = d; this.recolor(); this.o.changed(); }
  get canUndo() { return this.undos.length > 0; }
  undo() { const d = this.undos.pop(); if (d) { this.set(d); this.o.keep(this.bench('build')); } }
  use(d: Design) { this.push(); this.set(plainOf(d)); sfx.tap(); this.o.keep(this.bench('build')); }
  setRim(k: Ink) { this.use({ ...this.design, rim: k }); }
  pick(x: { ink?: Ink; brush?: Brush; mirror?: Mirror; gem?: Plain; big?: 1 | 2 }) { Object.assign(this, x); sfx.tap(); this.o.changed(); }
  private put(i: number) { if (this.brush !== 'stick' && !this.painting) return; this.hover = i; if (this.brush === 'core') { if (this.gem) this.inlay(i, this.gem); return; } const all = this.marks(), js = all.filter((j) => this.design.cells[j] !== this.ink || this.design.inlays?.some((g) => under(g.at, g.r).includes(j))); if (!js.length) return; const cells = [...this.design.cells]; js.forEach((j) => (cells[j] = this.ink)); sfx.tap(); /* 塗った所に芯があれば、芯は外れる */ const left = this.design.inlays?.filter((g) => !under(g.at, g.r).some((j) => js.includes(j))); this.set({ cells, rim: this.design.rim, ...(left?.length ? { inlays: left.length === this.design.inlays!.length ? this.design.inlays! : left } : {}) }); }
  private inlay(at: number, d: Plain) { const add = this.seats(at).map((i): Inlay => ({ at: i, r: this.big, d })), far = (a: Inlay, b: Inlay) => Math.hypot(CELLS[a.at]!.x - CELLS[b.at]!.x, CELLS[a.at]!.y - CELLS[b.at]!.y) > (wide(a.r) + wide(b.r)) * 0.92, left = (this.design.inlays ?? []).filter((g) => add.every((a) => far(a, g))); sfx.wet(); this.set({ ...this.design, inlays: [...left, ...add].slice(-13) }); }
  /** いまの柄に、この芯を何本使っているか */
  using(d: Plain) { return (this.design.inlays ?? []).filter((g) => sameDesign(g.d, d)).length; }
  private cellOf(x: number, y: number) { const p = this.s.onPlane(x, y, this.plane); return p ? cellAt((p.x - FACE[0]) / R0, (p.y - FACE[1]) / R0) : -1; }
  /** 外側の輪に触れたか */
  private onRim(x: number, y: number) { const p = this.s.onPlane(x, y, this.plane), l = p ? Math.hypot(p.x - FACE[0], p.y - FACE[1]) / R0 : 9; return l > 0.9 && l < 1.3; }
  /** 棒の画面の位置。確かめに使う */
  spotOf(i: number): [number, number] { const c = CELLS[i]!; return this.s.screen(new THREE.Vector3(FACE[0] + c.x * R0, FACE[1] + c.y * R0, FACE[2] + 1.5)); }
  /* ---- 伸ばす ---- */
  private makeLog() { const d = this.design, n = 448, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!; draw(g, n, d, null, 0.5); crack(g, n, 0.4, this.rod.cracks); g.globalCompositeOperation = 'destination-over'; g.fillStyle = HUE[d.rim]; g.fillRect(0, 0, n, n); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; this.face = candy({ map, color: '#dcdcdc', bumpMap: pore(), bumpScale: 0.9, roughness: 0.42, clearcoat: 0.3, envMapIntensity: 0.5 }, this.glow); this.side = candy({ map: silk(d), bumpMap: grain(), bumpScale: 1.1 }, this.glow); this.log = new Log(this.side, this.face, L0); at(this.log.root, 0, TOP, ROW); this.root.add(this.log.root); this.shape(); }
  toPull() {
    if (this.phase !== 'build') return; this.phase = 'pull'; this.hover = -1; this.recolor(); sfx.wet(); this.o.keep(this.bench('build')); this.makeLog(); this.log!.root.visible = false; const a = this.core, p = a.position.clone(); this.tw.add(0.5, (u) => { a.rotation.y = (Math.PI / 2) * u; a.position.set(p.x, p.y + (TOP + 1.1 - p.y) * u, p.z + (ROW - p.z) * u); a.scale.setScalar(1 - 0.52 * u); }, () => { a.visible = false; this.log!.root.visible = true; this.give = 0.07; this.gv = -0.6; this.s.bump(0.15); this.o.changed(); }); this.look('pull'); this.o.changed();
  }
  private shape() { const c = this.rod; this.log!.shape(c, this.off, this.give, this.grip); this.side!.map!.offset.set(0, -c.turn / 6.283); this.side!.bumpMap!.offset.set(0, -c.turn / 6.283); this.glow.heat.value = c.heat; }
  get pulling() { return this.phase === 'pull' && !!this.log?.root.visible; }
  /** いまの手つき。言葉は、崩れ始める前に変わる */
  get feel(): 'cold' | 'fast' | 'near' | 'good' | 'wait' { const c = this.rod; if (c.heat <= STIFF + 0.02) return 'cold'; if (this.o.helped()) return this.f.h > 0.12 ? 'good' : 'wait'; if (this.f.h > HASTE) return 'fast'; if (this.f.h > HASTE * 0.82) return 'near'; return this.f.h > 0.12 || this.f.on ? 'good' : 'wait'; }
  /** この棒を、どれだけ引いたか */
  get tugged() { return this.pulls; }
  get canCut() { return this.pulling && ready(this.rod); }
  heat() { if (!this.pulling) return; warm(this.rod); this.fires++; sfx.lamp(); this.o.changed(); }
  /** 台の上の、指の場所 */
  private spotAt(x: number, y: number) { this.flat.constant = -(TOP + Math.min(0.9, thick(this.rod))); return this.s.onPlane(x, y, this.flat); }
  /** 画面の端までの半分の広さ。引く割合は、これに合わせる */
  private half() { const a = this.s.screen(new THREE.Vector3(0, TOP + 0.5, ROW)), b = this.s.screen(new THREE.Vector3(1, TOP + 0.5, ROW)); return 1 / Math.max(0.05, b[0] - a[0]); }
  /** つかむ所の画面の位置。手引きの印と、確かめに使う */
  gripAt(): [number, number] { return this.s.screen(new THREE.Vector3(0, TOP + thick(this.rod), ROW)); }
  private hold(x: number, y: number) { const p = this.spotAt(x, y); if (!p) return; this.grip.x = p.x; this.lastX = p.x; this.lastZ = p.z; this.way = 0; grab(this.f, Log.at(this.rod, p.x - this.off, L0)); sfx.squish(); }
  private tow(x: number, y: number) { const p = this.spotAt(x, y); if (!p || !this.f.on) return; const dx = p.x - this.lastX; if (!this.way && Math.abs(p.x) > 0.5) this.way = Math.sign(p.x); if (!this.way && Math.abs(dx) > 0.02) this.way = Math.sign(dx); const w = this.way || 1; drag(this.f, gain(w * Math.max(0, p.x * w), dx, this.half() * 0.4), (p.z - this.lastZ) / Math.max(0.4, thick(this.rod))); this.lastX = p.x; this.lastZ = p.z; }
  /** 一こま。引いた分だけ伸ばし、つかんだ所を指へ寄せ、離した後は小さく弾む */
  frame(raw: number): boolean {
    if (!this.pulling) return false; const c = this.rod, cr = c.cracks, dt = Math.max(0.001, Math.min(0.6, raw)), more = stroke(this.f, c, dt, this.o.helped()); if (more > 0) { const A = -(this.way || 1) * this.half() * 0.4, k = Math.exp(more); this.off = A + (this.off - A) * k; this.grip.x = A + (this.grip.x - A) * k; this.pulls += more; }
    if (this.f.on) this.grip.x += (this.lastX - this.grip.x) * (1 - Math.exp(-dt * 5)); else this.off *= Math.exp(-dt * 3.4); this.grip.k += ((this.f.on ? 1 : 0) - this.grip.k) * (1 - Math.exp(-dt * (this.f.on ? 16 : 9))); const to = this.f.on ? Math.min(0.1, this.f.h * 0.035) : 0; for (let n = Math.max(1, Math.ceil(dt / 0.008)), i = 0; i < n; i++) { this.gv += ((to - this.give) * 420 - this.gv * 15) * (dt / n); this.give += this.gv * (dt / n); }
    this.shape(); this.near(); sfx.stretch(this.f.on ? this.f.h : 0, c.heat); if (Math.floor(c.cracks * 3) > Math.floor(cr * 3)) { sfx.crack(); this.s.bump(0.35); } if (this.n++ % 6 === 0) this.ears.forEach((f) => f()); if (done(c)) this.toChop(); return true;
  }
  /* ---- 切る ---- */
  toChop() { if (!this.pulling) return; this.phase = 'chop'; loose(this.f); sfx.stretch(0, 0); sfx.lamp(); this.o.keep(this.bench('chop')); this.tw.add(0.2, () => {}, () => { this.log!.root.visible = false; this.makeBits(); this.knife.visible = true; this.knife.position.set(this.edge(0), TOP + 2, 2.4); this.setTray(); this.look('chop'); this.o.changed(); }); this.o.changed(); }
  private setTray() { this.cols = this.s.tall ? 4 : 7; const w = this.cols * 1.45 + 0.6, d = this.s.tall ? 5.5 : 3.5, lac = phy({ color: '#3a1a12', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 }); this.tray.add(box(w, 0.16, d, this.o.linen as THREE.MeshStandardMaterial, 0, 0.1, 0)); for (const q of [-1, 1]) this.tray.add(box(w + 0.34, 0.42, 0.2, lac, 0, 0.21, q * (d / 2 + 0.07)), box(0.2, 0.42, d + 0.2, lac, q * (w / 2 + 0.07), 0.21, 0)); at(this.tray, 0, TOP, this.s.tall ? 5.17 : 5.1); this.tray.visible = true; }
  private edge(k: number) { return (this.s.tall ? 3.6 : 5.1) - k * CW * 1.02 - 0.02; }
  private seat(k: number) { const n = this.cols, col = k % n, row = Math.floor(k / n), last = row === Math.floor((PIECES - 1) / n) ? ((PIECES - 1) % n) + 1 : n; return new THREE.Vector3((col - (last - 1) / 2) * 1.45, TOP + 0.2 + CW / 2, n === 7 ? 4.32 + row * 1.5 : 3.25 + row * 1.28); }
  private makeBits() { if (this.rod.cracks > 0.2) { const c = this.face!.map!.image as HTMLCanvasElement; crack(c.getContext('2d')!, c.width, 0.4, this.rod.cracks); this.face!.map!.needsUpdate = true; } const m = thick(this.rod); for (let k = 0; k < PIECES; k++) { const p = placeOf(k), i = Math.round(p * (SEG - 1)), g = bit(this.rod, p, clamp(mid(this.rod, p) / m, 0.72, 1.3) * CH, CW, this.side!, this.face!); g.scale.set(1 - this.rod.sag[i]! * 0.5, 1, 1 + this.rod.sag[i]! * 0.35); g.rotation.z = -Math.PI / 2; at(g, this.edge(k) - CW / 2, TOP + CH, 1.6); this.root.add(g); this.bits.push(g); } }
  chop() {
    if (this.phase !== 'chop' || this.busy || !this.bits.length || this.cuts >= PIECES) return; const k = this.cuts, b = this.bits[k]!, x = this.edge(k + 1), y = this.knife.position.y; this.busy = true; this.tw.add(0.045, (u) => this.knife.position.set(x, y + (TOP - y) * u, 2.4), () => { sfx.chop(k); this.cuts++; this.busy = false; const p0 = b.position.clone(), to = this.seat(k), sp = ((k * 37) % 10) / 10 - 0.5;
      /* 跳ねて、盆の上で一度弾んで落ち着く */
      this.tw.add(0.42, (u) => { const a = Math.min(1, u / 0.72), z = u > 0.72 ? Math.sin(((u - 0.72) / 0.28) * Math.PI) * 0.16 : 0; b.position.lerpVectors(p0, to, a); b.position.y += Math.sin(a * Math.PI) * 1.3 + z; b.rotation.set(z * sp * 1.4, sp * 2.2 * (1 - a), (-Math.PI / 2) * (1 - a) + z * sp); }, () => { b.rotation.set(0, 0, 0); sfx.land(k); }); this.tw.add(0.07, (u) => this.knife.position.set(x - CW * 0.4 * u, TOP + 1.5 * u, 2.4), () => { if (this.want > this.cuts) this.chop(); }); if (this.cuts === PIECES) this.tw.add(0.6, () => {}, () => { this.knife.visible = false; this.phase = 'name'; sfx.reveal(); this.look('row'); this.o.keep(this.bench('name')); this.o.changed(); }); if (this.cuts === 3) this.o.changed(); });
  }
  down(x: number, y: number) { if (this.phase === 'build') { const i = this.cellOf(x, y); if (i >= 0) { this.push(); this.painting = true; this.put(i); } else if (this.onRim(x, y) && this.design.rim !== this.ink) this.setRim(this.ink); } else if (this.phase === 'pull') { if (this.pulling) this.hold(x, y); } else if (this.phase === 'chop') { this.auto = 0.001; this.slid = 0; this.want = this.cuts + 1; this.lastX = this.spotAt(x, y)?.x ?? 0; this.chop(); } }
  move(x: number, y: number) { if (this.phase === 'build') { const i = this.cellOf(x, y); if (i !== this.hover) { this.hover = i; this.recolor(); } if (this.painting && i >= 0 && this.brush === 'stick') this.put(i); } else if (this.phase === 'pull') this.tow(x, y); else if (this.phase === 'chop' && this.auto > 0) { const p = this.spotAt(x, y); if (!p) return; this.slid += Math.abs(p.x - this.lastX); this.lastX = p.x; if (Math.abs(this.slid) > 0.05) this.auto = 0.001; /* すべらせた長さの分だけ、続けて切る */ while (this.slid > CW * 0.8) { this.slid -= CW * 0.8; this.want = Math.max(this.want, this.cuts) + 1; } this.chop(); } }
  up() { if (this.painting) this.o.keep(this.bench('build')); this.painting = false; if (this.f.on) { loose(this.f); sfx.stretch(0, 0); } this.auto = 0; if (this.hover >= 0) { this.hover = -1; this.recolor(); } }
  step(dt: number): boolean { this.tw.step(dt); if (this.phase === 'chop' && this.auto > 0) { this.auto += dt; if (this.auto > 0.3) { this.auto = 0.16; this.want = this.cuts + 1; this.chop(); } } return this.tw.busy || (this.phase === 'chop' && this.auto > 0); }
  dispose() { sfx.stretch(0, 0); this.root.removeFromParent(); this.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m !== this.o.linen) { (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose(); } } }); }
}
