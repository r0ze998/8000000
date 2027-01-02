/** 店の舞台。店先・手の仕事・市の屋台を、一つの舞台の上で切り替える */
import * as THREE from 'three';
import { dayOf, type Fair } from '../core/calendar';
import { HEAT_SEC } from '../core/kumi';
import { callers, patOf, eye, type Caller, type Sale } from '../core/shop';
import type { Kind } from '../core/taste';
import { hiOf, type Name } from '../core/words';
import { Bench } from './bench';
import { cast, type Who } from './cast';
import { Craft } from './craft';
import { Jars } from './jars';
import { folkHere, folkReady, type Folk } from './kit/folk';
import { person, type Look } from './kit/people';
import { sfx } from './kit/sound';
import { onPhoto } from './mats';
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
/** 空ごとの光。主な光、正面、まわり、映り込み、灯り、主な光の色 */
const LIGHT: Record<Air | 'fair', [number, number, number, number, number, string]> = { day: [2.6, 1.05, 0.6, 0.95, 0, '#fff0d8'], cloud: [1.9, 0.95, 0.85, 0.85, 0, '#f2f1ec'], rain: [1, 0.65, 0.7, 0.6, 70, '#dbe6f0'], fair: [2.1, 0.8, 0.5, 0.85, 0, '#fff0d8'], night: [0.28, 0.08, 0.42, 0.3, 82, '#9fb0e0'] };
/** 銅の鍋。触ると飴作りへ */
const POT = new THREE.Box3(new THREE.Vector3(7, TOP, -1), new THREE.Vector3(12, TOP + 2.2, 3.5));
export interface Visit { c: Caller; n: number; step: 'in' | 'hi' | 'look' | 'say' | 'out'; t: number; slot: number; sale: Sale | null; help: boolean; p: Folk }
export class World implements Act {
  changed = () => {}; /** 次のこまを頼む */ live = () => {}; private bench: Bench; private lit = '';  readonly shop = new Shop(); craft: Craft | null = null; visit: Visit | null = null; private fairs = new Map<Fair, { far: THREE.Group; near: THREE.Group }>(); private jars = new Jars(); private folk = new Map<string, Folk>(); private sun = new THREE.DirectionalLight('#fff6e6', 1.15); private hemi = new THREE.HemisphereLight('#f4f2e6', '#7a6048', 0.95); private lamp = new THREE.PointLight('#ffb864', 0, 40, 1.3); private rain: THREE.LineSegments; private t = 0; private gone: { p: Folk; x: number } | null = null; private un: () => void; private view = '';
  constructor(readonly s: Stage) {
    const S = s.scene; S.fog = new THREE.Fog('#dfe3d4', 60, 260); this.sun.position.set(2, 9, 24); this.lamp.position.set(0, 13, 4); S.add(this.shop.root, this.shop.far, this.sun, this.hemi, this.lamp, this.jars.root);
    /* 映り込みの部屋。頭の上の長い格子窓と、左の障子。切り口が向く奥の低い所は暗くして、柄に白くかぶらないようにする */
    s.reflect('#3a2c22', [...[-5.4, -1.8, 1.8, 5.4].flatMap((x): [string, number, [number, number, number], number, number][] => [['#fff8ea', 15, [x, 11, 0.9], 3.1, 0.62], ['#fff8ea', 15, [x, 11, 1.9], 3.1, 0.34]]), ['#ffe6c0', 3.2, [-12, 4, 3], 4, 6], ['#ffd9b0', 1.1, [6, 3, 12], 9, 3]], 0.9); onPhoto(() => { s.stir(); this.live(); }); void folkReady();
    this.bench = new Bench(s); S.add(this.bench.root, this.bench.back, this.bench.counter, this.bench.deck);
    const n = 460, pos = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 34, y = Math.random() * 26, z = -5.7 - Math.random() * 1.5; pos.set([x, y, z, x - 0.09, y - 1.1, z], i * 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#dfe8ee', transparent: true, opacity: 0.34, fog: false })); this.rain.visible = false; S.add(this.rain); this.un = store.subscribe(() => this.sync()); this.sync(); s.cut(s.shot);
  }
  get fast() { return store.opts.fast ? 3.4 : 1.25; }
  private px(v: THREE.Vector3): [number, number] { const [x, y] = this.s.screen(v); return [((x + 1) / 2) * innerWidth, ((1 - y) / 2) * innerHeight]; }
  /** 客の頭の上、瓶の上の、画面での位置。吹き出しを添える */
  headAt = (): [number, number] | null => { const p = this.visit?.p; return p ? this.px(p.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 4.2 * p.root.scale.y, 0))) : null; };
  jarAt = (i: number): [number, number] | null => { const s = store.s; if (!s || i < 0) return null; const [x, y, z, k] = this.jars.spot(s, i); return this.px(new THREE.Vector3(x, y + 3 * k, z)); };
  /** 店の今に、舞台を合わせる */
  private sync() {
    const st = store.s, day = st?.day ?? 1, d = dayOf(day), night = !!st && ['night', 'week', 'end', 'shut'].includes(st.phase), fair = st && !night ? d.fair : undefined, air: Air = night ? 'night' : d.sky === '雨' ? 'rain' : d.sky === '曇り' ? 'cloud' : 'day', green = day >= 13;
    if (store.crafting && !this.craft && st) { this.craft = new Craft(this.s, { seed: st.seed * 7 + st.day * 31 + st.pots, sec: HEAT_SEC * (st.tools.includes('brazier') ? 1.4 : 1), helped: () => store.opts.helped, linen: this.bench.linen, cradle: (r, low) => this.bench.cradle(r, low), bench: store.bench, design: store.base, changed: () => this.changed(), keep: store.keep }); this.s.scene.add(this.craft.root); } else if (!store.crafting && this.craft) { this.craft.dispose(); this.craft = null; this.view = ''; }
    this.stage(!!this.craft, air, green, fair, !!d.koi); this.jars.root.visible = !this.craft; this.jars.tall = this.s.tall; if (st) this.jars.show(st); else this.jars.root.visible = false; if (!this.craft) { const v = !st ? 'title' : st.phase === 'open' && store.slot < 0 ? 'open' : night ? 'night' : store.slot >= 0 ? 'slot' : 'shop'; if (v !== this.view) { this.view = v; this.s.soft = 2.4; this.s.shot = v === 'title' ? { eye: [0, 10.4, 19], at: [0, 8.6, -4], fov: 34, tall: [0, 11, 24], lookTall: [0, 8.4, -4] } : v === 'slot' ? { eye: [0, 11.6, 17.5], at: [0, 3.1, 0.6], fov: 37, tall: [0, 12.4, 21.5], lookTall: [0, 3.4, 0.6] } : { eye: [0, 10.4, 18.2], at: [0, 7.1, -0.8], fov: 35, tall: [0, 10.8, 21.5], lookTall: [0, 6.9, -0.8] }; } }
    if (st?.phase !== 'open' && this.visit && this.visit.step !== 'out') { this.visit.p.root.visible = false; this.visit = null; } this.changed();
  }
  /** 場面をそろえる。景色は、その天気の光で一度だけ描いて後ろに立て、手前には台と小物だけを残す。手の仕事の間は、さらに台だけにする */
  private stage(hand: boolean, air: Air, green: boolean, fair: Fair | undefined, koi: boolean) {
    const key = `${fair ?? air}${green}`, lit = `${hand ? '手' : '店'}${key}${koi}`; if (lit === this.lit) return; this.lit = lit; const S = this.s, [k, sun, hemi, env, lamp, tone] = LIGHT[fair ? 'fair' : air]; S.light(tone, k, [-9, 22, 13], 13, 1, 60); this.sun.intensity = sun; this.hemi.intensity = hemi; this.hemi.color.set(air === 'night' ? '#7f8ad0' : air === 'day' ? '#f4f2e6' : '#dfe8f2'); this.lamp.intensity = lamp; S.scene.environmentIntensity = env; (S.scene.fog as THREE.Fog).color.set(air === 'night' ? '#1b2038' : air === 'rain' ? '#a9b1ad' : '#dfe3d4'); this.shop.set(air, koi); this.jars.dim(air === 'night' ? 0.3 : air === 'rain' ? 0.75 : 1);
    if (fair && !this.fairs.has(fair)) { const g = stall(fair); g.far.visible = g.near.visible = false; this.fairs.set(fair, g); S.scene.add(g.far, g.near); } const mine = fair && this.fairs.get(fair), near = [this.shop.root, this.jars.root, this.bench.root, this.bench.back, this.bench.counter, this.bench.deck, this.rain, ...[...this.folk.values()].map((p) => p.root), ...[...this.fairs.values()].map((f) => f.near), ...(this.craft ? [this.craft.root] : [])], was = near.map((o) => o.visible);
    this.bench.bake(key, () => { near.forEach((o) => (o.visible = false)); if (mine) mine.far.visible = true; else { this.shop.scene(air, green); this.shop.far.visible = true; } }, () => { near.forEach((o, i) => (o.visible = was[i]!)); this.shop.far.visible = false; if (mine) mine.far.visible = false; }); this.bench.show(key, hand, fair ? 0.86 : 1);
    this.bench.root.visible = hand; this.bench.counter.visible = !hand && !fair; this.bench.deck.visible = !hand && !!fair; this.shop.root.visible = !hand && !fair; this.fairs.forEach((g, n) => (g.near.visible = !hand && n === fair)); this.rain.visible = !hand && !fair && air === 'rain'; if (hand) { this.folk.forEach((p) => (p.root.visible = false)); S.light('#fff0d8', 2.35, [-9, 13.5, -4], 9, 1, 60); this.sun.intensity = 1.1; this.hemi.intensity = 0.5; this.hemi.color.set('#f4f2e6'); this.lamp.intensity = 0; S.scene.environmentIntensity = 0.9; }
  }
  private who(c: Caller, n: number): Folk { const key: Who = c.who ?? `${c.kind}${(n % 2) as 0 | 1}`; let p = this.folk.get(key); if (!p) { p = (folkHere() && cast(key)) || { ...person(c.who ? FACES[c.who] : LOOKS[c.kind][n % 2]!), tick: () => false }; this.folk.set(key, p); this.s.scene.add(p.root); } return p; }
  offer() { if (this.visit && ['look', 'hi', 'in'].includes(this.visit.step) && store.s!.taste > 0) { this.visit.help = true; sfx.tap(); this.changed(); } }
  private go(v: Visit, step: Visit['step']) { v.step = step; v.t = 0; this.changed(); }
  /** 客が一人ずつ来て、瓶を眺め、買うか戻す。棚を直している間は待つ */
  private serve(dt: number): boolean {
    const st = store.s; if (!st || this.craft) return false; let v = this.visit; if (!v) { if (st.phase !== 'open' || store.paused) return false; const c = callers(st)[st.at]; if (!c) return false; let p = this.who(c, st.at); if (this.gone?.p === p) p = this.who({ ...c, who: null }, st.at + 1); p.root.visible = true; p.mood('calm'); p.arm('l', 0); const y = c.kind === 'child' ? 3.3 : 1.5; at(p.root, -11, y, -2.9); v = this.visit = { c, n: st.at, step: 'in', t: 0, slot: eye(st, c), sale: null, help: false, p }; this.changed(); return true; }
    v.t += dt * this.fast; const p = v.p; p.tick(dt); if (v.step === 'in') { const u = Math.min(1, v.t / 1.1); p.root.position.x = -11 * (1 - u); p.root.rotation.y = 0.9 * (1 - u); p.walk(v.t, 1 - u); if (u >= 1) this.go(v, v.c.who && hiOf(v.c.who, st.day, patOf(st, st.had[v.c.who])?.name) ? 'hi' : 'look'); }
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
    this.t += dt; if (this.craft) return this.craft.step(dt); const hop = this.jars.tick(dt), busy = this.serve(dt) || !!this.gone; if (this.gone) { const g = this.gone; g.p.tick(dt); g.x += dt * this.fast * 9; g.p.root.position.x = g.x; g.p.root.rotation.y = Math.min(0.9, g.x * 0.4); g.p.walk(this.t, 1); if (g.x > 12) { g.p.root.visible = false; this.gone = null; } } if (this.visit && this.visit.step !== 'look') this.visit.p.head.rotation.y = Math.sin(this.t * 0.9) * 0.07; if (this.rain.visible) this.rain.position.y = -((this.t * 26) % 6) + 3; const wind = this.shop.tick(this.t); return hop || busy || wind || this.rain.visible;
  }
  dispose() { this.un(); }
}
export { TOP };
