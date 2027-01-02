/** 店の舞台。店先・手の仕事・市の屋台を、一つの舞台の上で切り替える */
import * as THREE from 'three';
import { dayOf, type Fair } from '../core/calendar';
import { HEAT_SEC } from '../core/kumi';
import { callers, patOf, eye, type Caller, type Sale } from '../core/shop';
import type { Kind } from '../core/taste';
import { hiOf, type Name } from '../core/words';
import { Bench } from './bench';
import { Craft } from './craft';
import { Jars } from './jars';
import { person, type Look, type Person } from './kit/people';
import { sfx } from './kit/sound';
import { at, type Act, type Stage } from './kit/stage';
import { Shop, TOP, type Air } from './room';
import { stall } from './stall';
import { store } from './store';

const LOOKS: Record<Kind, readonly Look[]> = {
  child: [{ seed: 31, wear: 'yukata', base: '#f2c84b', ink: '#c8442c', belt: '#3c6a9a', hair: 'bob', tall: 6.3 }, { seed: 33, wear: 'work', base: '#e8e4d8', ink: '#fff', belt: '#333', hair: 'short', cap: ['#1e2430', '小'], tall: 6.5 }],
  girl: [{ seed: 36, wear: 'yukata', base: '#e7a9b6', ink: '#fbeef0', belt: '#6b2f4a', hair: 'bun', tall: 8.2 }, { seed: 37, wear: 'yukata', base: '#8fb6c4', ink: '#f7fbfb', belt: '#c8506a', hair: 'bob', tall: 8.1 }],
  worker: [{ seed: 40, wear: 'work', base: '#2c4468', ink: '#fff', belt: '#222', hair: 'short', apron: ['#1c2c48', '匠'], tall: 8.9 }, { seed: 41, wear: 'work', base: '#6a7358', ink: '#fff', belt: '#222', hair: 'short', tall: 8.8, girth: 1.1 }],
  elder: [{ seed: 22, wear: 'yukata', base: '#5a6a7a', ink: '#dfe6e8', belt: '#2c3f5a', hair: 'grey', tall: 8.1 }, { seed: 45, wear: 'yukata', base: '#8a7b66', ink: '#efe6d2', belt: '#4a3a5a', hair: 'grey', tall: 7.8 }],
  student: [{ seed: 50, wear: 'work', base: '#23262e', ink: '#fff', belt: '#111', hair: 'short', cap: ['#15171d', '大'], tall: 8.9 }, { seed: 51, wear: 'work', base: '#3d4a5c', ink: '#fff', belt: '#111', hair: 'bob', tall: 8.2 }],
  traveler: [{ seed: 55, wear: 'work', base: '#a88f68', ink: '#fff', belt: '#333', hair: 'short', tall: 8.9 }, { seed: 57, wear: 'work', base: '#a8475a', ink: '#fff', belt: '#333', hair: 'bun', tall: 8.2 }],
};
const FACES: Record<Name, Look> = { mitsu: { seed: 21, wear: 'yukata', base: '#f0e6d2', ink: '#d8543c', belt: '#c8402a', hair: 'bob', tall: 6.3 }, gen: { seed: 60, wear: 'work', base: '#2a4a78', ink: '#fff', belt: '#222', hair: 'grey', apron: ['#16305a', '源'], tall: 9, girth: 1.12 }, sono: { seed: 24, wear: 'yukata', base: '#6d5a9a', ink: '#f1e6f6', belt: '#e8c45a', hair: 'bun', tall: 8.6 }, kashiwagi: { seed: 63, wear: 'work', base: '#5c5148', ink: '#fff', belt: '#333', hair: 'grey', tall: 8.9 }, shin: { seed: 66, wear: 'work', base: '#c9a06a', ink: '#fff', belt: '#333', hair: 'short', cap: ['#27406b', '新'], tall: 6.8 }, toyo: { seed: 69, wear: 'yukata', base: '#4f6b52', ink: '#e9efdc', belt: '#8a4a2c', hair: 'grey', apron: ['#f3ead6', ' '], tall: 7.6, girth: 1.08 }, yoko: { seed: 72, wear: 'work', base: '#e8ecf0', ink: '#fff', belt: '#333', hair: 'bob', tall: 8.3 } };
/** 銅の鍋。触ると飴作りへ */
const POT = new THREE.Box3(new THREE.Vector3(7, TOP, -1), new THREE.Vector3(12, TOP + 2.2, 3.5));
export interface Visit { c: Caller; n: number; step: 'in' | 'hi' | 'look' | 'say' | 'out'; t: number; slot: number; sale: Sale | null; help: boolean; p: Person }
export class World implements Act {
  changed = () => {}; /** 次のこまを頼む */ live = () => {}; private bench: Bench; private lit = ''; private envShop: THREE.Texture; private envHand: THREE.Texture; readonly shop = new Shop(); craft: Craft | null = null; visit: Visit | null = null; private fairs = new Map<Fair, THREE.Group>(); private jars = new Jars(); private folk = new Map<string, Person>(); private sun = new THREE.DirectionalLight('#fff6e6', 1.15); private hemi = new THREE.HemisphereLight('#f4f2e6', '#7a6048', 0.95); private lamp = new THREE.PointLight('#ffb864', 0, 40, 1.3); private rain: THREE.LineSegments; private air = ''; private t = 0; private gone: { p: Person; x: number } | null = null; private un: () => void; private view = '';
  constructor(readonly s: Stage) {
    const S = s.scene; S.fog = new THREE.Fog('#dfe3d4', 60, 260); this.sun.position.set(2, 9, 24); this.lamp.position.set(0, 13, 4); S.add(this.shop.root, this.sun, this.hemi, this.lamp, this.jars.root); s.light('#fff1d2', 2.7, [-9, 24, 12], 15); this.envShop = s.reflect('#6b5a48', [['#ffffff', 5, [0, 6, -12], 16, 6], ['#ffe9c4', 7, [-8, 10, 6], 5, 3], ['#ffd6a0', 3, [9, 6, 6], 4, 4]], 0.7);
    /* 手の仕事では、頭の上の長い格子窓と、左の障子。切り口が向く奥の低い所は暗くして、柄に白くかぶらないようにする */
    this.envHand = s.reflect('#3a2c22', [...[-5.4, -1.8, 1.8, 5.4].flatMap((x): [string, number, [number, number, number], number, number][] => [['#fff8ea', 15, [x, 11, 0.9], 3.1, 0.62], ['#fff8ea', 15, [x, 11, 1.9], 3.1, 0.34]]), ['#ffe6c0', 3.2, [-12, 4, 3], 4, 6], ['#ffd9b0', 1.1, [6, 3, 12], 9, 3]]);
    this.bench = new Bench(s, () => this.live()); this.bench.root.visible = false; S.add(this.bench.root);
    const n = 700, pos = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 60, y = Math.random() * 30, z = -7 - Math.random() * 18; pos.set([x, y, z, x - 0.12, y - 1.5, z], i * 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#dfe8ee', transparent: true, opacity: 0.4, fog: false })); this.rain.visible = false; S.add(this.rain); this.un = store.subscribe(() => this.sync()); this.sync(); s.cut(s.shot);
  }
  get fast() { return store.opts.fast ? 3.4 : 1.25; }
  private px(v: THREE.Vector3): [number, number] { const [x, y] = this.s.screen(v); return [((x + 1) / 2) * innerWidth, ((1 - y) / 2) * innerHeight]; }
  /** 客の頭の上、瓶の上の、画面での位置。吹き出しを添える */
  headAt = (): [number, number] | null => { const p = this.visit?.p; return p ? this.px(p.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 4.2 * p.root.scale.y, 0))) : null; };
  jarAt = (i: number): [number, number] | null => { const s = store.s; if (!s || i < 0) return null; const [x, y, z, k] = this.jars.spot(s, i); return this.px(new THREE.Vector3(x, y + 3 * k, z)); };
  /** 店の今に、舞台を合わせる */
  private sync() {
    const st = store.s, day = st?.day ?? 1, d = dayOf(day), night = !!st && ['night', 'week', 'end', 'shut'].includes(st.phase), fair = st && !night ? d.fair : undefined, air: Air = night ? 'night' : d.sky === '雨' ? 'rain' : d.sky === '曇り' ? 'cloud' : 'day', green = day >= 13, key = `${fair ?? air}${green}${!!d.koi}`;
    if (key !== this.air) { this.air = key; if (fair && !this.fairs.has(fair)) { const g = stall(fair); this.fairs.set(fair, g); this.s.scene.add(g); } this.fairs.forEach((g, k) => (g.visible = k === fair)); this.shop.root.visible = !fair; if (!fair) this.shop.set(air, green, !!d.koi); this.rain.visible = air === 'rain' && !fair; const dim = { day: 1, cloud: 0.78, rain: 0.62, night: 0.06 }[air]; this.s.key.intensity = (fair ? 2.5 : 2) * dim; this.sun.intensity = 1.15 * dim; this.hemi.intensity = air === 'night' ? 0.35 : 0.95; this.s.scene.environmentIntensity = air === 'night' ? 0.16 : 0.7; this.hemi.color.set(air === 'night' ? '#8a90c8' : '#f4f2e6'); this.lamp.intensity = air === 'night' ? 170 : air === 'rain' ? 90 : 0; this.key0 = this.s.key.intensity; this.sun0 = this.sun.intensity; this.hemi0 = this.hemi.intensity; this.lamp0 = this.lamp.intensity; this.env0 = this.s.scene.environmentIntensity; this.lit = ''; (this.s.scene.fog as THREE.Fog).color.set(air === 'night' ? '#1b2038' : air === 'rain' ? '#a9b1ad' : '#dfe3d4'); }
    if (store.crafting && !this.craft && st) { this.craft = new Craft(this.s, { seed: st.seed * 7 + st.day * 31 + st.pots, sec: HEAT_SEC * (st.tools.includes('brazier') ? 1.4 : 1), helped: () => store.opts.helped, linen: this.bench.linen, cradle: (r, low) => this.bench.cradle(r, low), bench: store.bench, design: store.base, changed: () => this.changed(), keep: store.keep }); this.s.scene.add(this.craft.root); } else if (!store.crafting && this.craft) { this.craft.dispose(); this.craft = null; this.view = ''; }
    this.hands(!!this.craft, `${fair ?? air}${green}${!!d.koi}`, fair); this.jars.root.visible = !this.craft; this.jars.tall = this.s.tall; if (st) this.jars.show(st); else this.jars.root.visible = false; if (!this.craft) { const v = !st ? 'title' : st.phase === 'open' && store.slot < 0 ? 'open' : night ? 'night' : store.slot >= 0 ? 'slot' : 'shop'; if (v !== this.view) { this.view = v; this.s.soft = 2.4; this.s.shot = v === 'title' ? { eye: [0, 10.4, 19], at: [0, 8.6, -4], fov: 34, tall: [0, 11, 24], lookTall: [0, 8.4, -4] } : v === 'slot' ? { eye: [0, 11.6, 17.5], at: [0, 3.1, 0.6], fov: 37, tall: [0, 12.4, 21.5], lookTall: [0, 3.4, 0.6] } : { eye: [0, 10.4, 18.2], at: [0, 7.1, -0.8], fov: 35, tall: [0, 10.8, 21.5], lookTall: [0, 6.9, -0.8] }; } }
    if (st?.phase !== 'open' && this.visit && this.visit.step !== 'out') { this.visit.p.root.visible = false; this.visit = null; } this.changed();
  }
  /** 手の仕事の間は、店と路地をしまい、ぼかした一枚と台だけにする。光も、窓からの一つを主にする */
  private hands(on: boolean, key: string, fair: Fair | undefined) {
    const k = on ? `手${key}` : key; if (k === this.lit) return; this.lit = k; const S = this.s; if (on) { const others = [this.jars.root, ...[...this.folk.values()].map((p) => p.root), ...(this.craft ? [this.craft.root] : [])]; this.shop.root.visible = !fair; this.fairs.forEach((g, n) => (g.visible = n === fair)); this.bench.bake(key, others); this.shop.root.visible = false; this.fairs.forEach((g) => (g.visible = false)); this.folk.forEach((p) => (p.root.visible = false)); this.rain.visible = false; S.light('#fff0d8', 2.35, [-9, 13.5, -4], 9, 1, 60); this.sun.intensity = 1.1; this.hemi.intensity = 0.5; this.lamp.intensity = 0; S.scene.environment = this.envHand; S.scene.environmentIntensity = 0.9; }
    else { this.shop.root.visible = !fair; this.fairs.forEach((g, n) => (g.visible = n === fair)); S.light('#fff1d2', this.key0, [-9, 24, 12], 15); this.sun.intensity = this.sun0; this.hemi.intensity = this.hemi0; this.lamp.intensity = this.lamp0; S.scene.environment = this.envShop; S.scene.environmentIntensity = this.env0; this.rain.visible = key.startsWith('rain'); } this.bench.root.visible = on;
  }
  private key0 = 2; private sun0 = 1.15; private hemi0 = 0.95; private lamp0 = 0; private env0 = 0.7;
  private who(c: Caller, n: number): Person { const key = c.who ?? `${c.kind}${n % 2}`; let p = this.folk.get(key); if (!p) { p = person(c.who ? FACES[c.who] : LOOKS[c.kind][n % 2]!); this.folk.set(key, p); this.s.scene.add(p.root); } return p; }
  offer() { if (this.visit && ['look', 'hi', 'in'].includes(this.visit.step) && store.s!.taste > 0) { this.visit.help = true; sfx.tap(); this.changed(); } }
  private go(v: Visit, step: Visit['step']) { v.step = step; v.t = 0; this.changed(); }
  /** 客が一人ずつ来て、瓶を眺め、買うか戻す。棚を直している間は待つ */
  private serve(dt: number): boolean {
    const st = store.s; if (!st || this.craft) return false; let v = this.visit; if (!v) { if (st.phase !== 'open' || store.paused) return false; const c = callers(st)[st.at]; if (!c) return false; let p = this.who(c, st.at); if (this.gone?.p === p) p = this.who({ ...c, who: null }, st.at + 1); p.root.visible = true; p.mood('calm'); p.arm('l', 0); const y = c.kind === 'child' ? 3.3 : 1.5; at(p.root, -11, y, -2.9); v = this.visit = { c, n: st.at, step: 'in', t: 0, slot: eye(st, c), sale: null, help: false, p }; this.changed(); return true; }
    v.t += dt * this.fast; const p = v.p; if (v.step === 'in') { const u = Math.min(1, v.t / 1.1); p.root.position.x = -11 * (1 - u); p.root.rotation.y = 0.9 * (1 - u); p.walk(v.t, 1 - u); if (u >= 1) this.go(v, v.c.who && hiOf(v.c.who, st.day, patOf(st, st.had[v.c.who])?.name) ? 'hi' : 'look'); }
    else if (v.step === 'hi') { if (v.t > 3) this.go(v, 'look'); }
    else if (v.step === 'look') { const x = v.slot < 0 ? 0 : this.jars.spot(st, v.slot)[0]; p.head.rotation.set(0.32, Math.sign(x) * Math.min(0.55, Math.abs(x) * 0.18), 0); if (store.paused) { v.t = Math.min(v.t, 0.5); v.slot = eye(st, v.c); return v.t < 0.5; } if (v.t > 1.7) { const r = store.serve(v.help); if (!r) { this.visit = null; p.root.visible = false; return true; } v.sale = r.sale; v.slot = r.sale.slot; if (r.sale.n) { sfx.coin(); this.jars.hop(r.sale.slot); p.mood('glad'); p.arm('l', 0.55); } else p.mood(r.sale.why === 'hum' ? 'calm' : 'think'); this.go(v, 'say'); } }
    else if (v.step === 'say') { p.head.rotation.set(0, 0, 0); if (v.t > (v.sale?.n ? 1.9 : 2.3)) { this.go(v, 'out'); if (this.gone) this.gone.p.root.visible = false; this.gone = { p, x: 0 }; this.visit = null; this.changed(); } } return true;
  }
  frame(raw: number) { return this.craft?.frame(raw) ?? false; }
  down(x: number, y: number) {
    if (this.craft) { this.craft.down(x, y); return; } const s = store.s; if (!s || store.sheet !== 'none' || !['morning', 'open'].includes(s.phase)) return; const ray = this.s.aim(x, y), i = this.jars.pick(ray); if (i >= 0) { if (s.stock.length) { sfx.tap(); this.jars.hop(i); store.touch(i === store.slot ? -1 : i); } else if (s.phase === 'morning' && s.pots) store.open('pots'); return; }
    if (store.slot >= 0) { store.touch(-1); return; } if (s.phase === 'morning' && s.pots && !dayOf(s.day).fair && ray.ray.intersectBox(POT, new THREE.Vector3())) store.open('pots');
  }
  move(x: number, y: number) { this.craft?.move(x, y); }
  up() { this.craft?.up(); }
  step(dt: number): boolean {
    this.t += dt; if (this.craft) return this.craft.step(dt); const hop = this.jars.tick(dt), busy = this.serve(dt) || !!this.gone; if (this.gone) { const g = this.gone; g.x += dt * this.fast * 9; g.p.root.position.x = g.x; g.p.root.rotation.y = Math.min(0.9, g.x * 0.4); g.p.walk(this.t, 1); if (g.x > 12) { g.p.root.visible = false; this.gone = null; } } if (this.visit && this.visit.step !== 'look') this.visit.p.head.rotation.y = Math.sin(this.t * 0.9) * 0.07; if (this.rain.visible) this.rain.position.y = -((this.t * 26) % 6) + 3; const wind = this.shop.tick(this.t); return hop || busy || wind || this.rain.visible;
  }
  dispose() { this.un(); }
}
export { TOP };
