/** 店の今。規則を呼んで進め、場面の区切りごとに自動で保存する */
import type { Design, Rod } from '../core/kumi';
import { pack, unpack, type Bench } from '../core/save';
import { cook, keepCore, nextWeek, rewind, serve, settle, start, type State } from '../core/shop';

const SAVE = 'ameya.save', BACK = 'ameya.week', OPTS = 'ameya.opts';
export interface Opts { mute: boolean; /** 手を添えてもらう。急いでも崩れにくい */ helped: boolean; /** 注文の印を、いつも詳しく出す */ plain: boolean; fast: boolean; low: boolean; /** 絵の軽さの段階。遅い端末では、次もここから始める */ level: number; /** もう分かった手引き */ seen: string[] }
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
export type Sheet = 'none' | 'pots' | 'book' | 'menu' | 'letter';
class Store {
  s: State | null = null; bench: Bench | null = null; /** これから組む飴のもと。null なら白い棒から */ base: Design | null = null; crafting = false; sheet: Sheet = 'none'; /** 触っている瓶 */ slot = -1; made: { name: string; bags: number; q: number; staple: boolean } | null = null; note = '';
  /** この場所に保存が残るか */ kept = write('ameya.try', '1'); opts: Opts = { mute: false, helped: false, plain: false, fast: false, low: false, level: 0, seen: [] }; private subs = new Set<() => void>(); private n = 0;
  constructor() { try { Object.assign(this.opts, JSON.parse(read(OPTS) ?? '{}')); } catch { /* 初めの設定のまま */ } }
  subscribe = (f: () => void) => { this.subs.add(f); return () => void this.subs.delete(f); }; snap = () => this.n; poke = () => { this.n++; this.subs.forEach((f) => f()); };
  get saved() { return unpack(read(SAVE)); }
  private save() { if (this.s) this.kept = write(SAVE, pack(this.s, this.bench)); }
  set(s: State) { this.s = s; this.save(); this.poke(); }
  open(k: Sheet) { this.sheet = k; this.slot = -1; this.poke(); }
  touch(i: number) { this.slot = i; if (i >= 0) this.know('jar'); this.poke(); }
  know(k: string) { if (!this.opts.seen.includes(k)) this.option({ seen: [...this.opts.seen, k] }); }
  get paused() { return this.sheet !== 'none' || this.slot >= 0; }
  option(o: Partial<Opts>) { Object.assign(this.opts, o); write(OPTS, JSON.stringify(this.opts)); this.poke(); }
  begin(seed = 1 + Math.floor(Math.random() * 9000)) { this.week(start(seed)); }
  private week(s: State) { this.slot = -1; this.bench = this.base = this.made = null; this.crafting = false; this.sheet = 'letter'; write(BACK, pack(s, null)); this.set(s); }
  resume(text?: string) { const x = text === undefined ? this.saved : unpack(text); if (!x) return false; this.bench = x.bench; this.base = this.made = null; this.crafting = !!x.bench; this.sheet = 'none'; /* 週の控えが無ければ、いまの姿を控えにする */ if (!unpack(read(BACK))) write(BACK, pack(x.state, null)); this.set(x.state); return true; }
  /** 次の週の朝へ。ここを、やり直す時の戻り先にする */
  nextWeek() { if (this.s) this.week(nextWeek(this.s)); }
  /** その週の初めからやり直す。柄帳は持っていく */
  retry() { if (!this.s) return; const back = unpack(read(BACK)); this.week(rewind(back?.state ?? start(this.s.seed), this.s)); }
  /** ひと月が終わった後、柄帳を持って、もう一度春から */
  again() { if (this.s) this.week(start(this.s.seed + 1, this.s.book)); }
  text() { return this.s ? pack(this.s, this.bench) : ''; }
  craft(base: Design | null) { this.slot = -1; this.base = base; this.bench = null; this.crafting = true; this.sheet = 'none'; this.poke(); }
  keep = (b: Bench) => { this.bench = b; this.save(); };
  leave() { this.crafting = false; this.bench = null; this.save(); this.poke(); }
  finish(d: Design, c: Rod, name: string, core = false) { if (!this.s) return; const r = cook(this.s, d, c, name); if (core) { const b = r.s.stock.filter((x) => x.pat === r.pat.id).at(-1); if (b) r.s = keepCore(r.s, r.pat.id, b.id); } this.made = { name: r.pat.name, bags: r.bags, q: r.q, staple: r.pat.well === 2 && r.q >= 0.8 }; this.crafting = false; this.bench = null; this.set(r.s); }
  serve(help: boolean) { if (!this.s) return null; const r = serve(this.s, help); if (r) this.set(r.s); return r; }
  settle() { if (this.s) { const s = settle(this.s); if (s !== this.s) this.set(s); } }
}
export const store = new Store();
