/** 画面の状態。engine の結果を受け取り、出来事を1つずつ見せる順番を管理する。ルールは持たない */
import { useSyncExternalStore } from 'react';
import {
  BAL, STATE_VERSION, address, apply, audit, createGame, kindOf, nameOf, plotsOf, starter,
  type ActorId, type Audit, type Bidder, type Command, type Contract, type GameEvent, type GameState, type News, type Step,
} from '../engine';
import { fx } from './fx';
import { NEON } from './scene';
import { sfx } from './sound';
import { cr } from './text';

export type Tab = 'news' | 'credit' | 'mine';
export interface Receipt { text: string; tone: 'plain' | 'good' | 'bad' | 'hot' }
export interface Play {
  mode: 'night' | 'deal' | 'auction';
  flows: Record<number, { in: number; out: number }>;
  /** 差し押さえの封印を貼った区画 */
  taped: number[];
  news: News[];
  flash: number | null;
  receipts: Receipt[];
  net: number | null;
  bids: { who: Bidder; price: number }[];
  sold: { to: string; price: number } | null;
  /** 演出中の所持金。約定の1行ごとに動く */
  cash: number;
  /** 実行中の取引。置いた順に電線でつなぐ */
  pair: Step[];
}
interface Frame { ms: number; run: () => void }

const SAVE = 'contractblock.save', LEARNED = 'contractblock.learned';
/** はじめての3手。0＝穴を突く、1＝店を建てる、2＝日を進める、3＝競売、4＝卒業 */
export type Lesson = 0 | 1 | 2 | 3 | 4;

class Store {
  game: GameState | null = null;
  sel: number | null = null;
  tray: Step[] = [];
  /** 監査ボタンを押したか。トレイの中身が変わるまで数字を出し続ける */
  audited = false;
  /** 結果の札にカーソルを乗せて、覗いている分岐 */
  branch: number | null = null;
  builder: { plot: number; draft: Contract } | null = null;
  tab: Tab = 'news';
  help = false;
  play: Play | null = null;
  toast: { id: number; text: string } | null = null;
  lesson: Lesson = 4;
  shaking = false;
  /** 寄りで見せる区画 */
  focus: number | null = null;
  /** カーソルを乗せて覗いている区画と、つかんで運んでいる区画 */
  peek: number | null = null;
  drag: number | null = null;

  private after: GameState | null = null;
  private frames: Frame[] = [];
  private timer = 0;
  private n = 1;
  private version = 0;
  private subs = new Set<() => void>();
  private memo: { key: string; value: Audit | string } | null = null;

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.version;
  private emit() { this.version++; this.subs.forEach((f) => f()); }

  get busy() { return this.play !== null; }
  get home(): number | null { return this.game ? plotsOf(this.game, 'you')[0]?.id ?? null : null; }
  /** トレイの監査結果。同じ中身なら計算し直さない */
  get report(): Audit | string | null {
    if (!this.game || !this.tray.length) return null;
    const key = `${this.game.nextId}:${this.game.turn}:${this.game.used.length}:${JSON.stringify(this.tray)}`;
    if (this.memo?.key !== key) this.memo = { key, value: audit(this.game, 'you', this.tray) };
    return this.memo.value;
  }

  saved(): GameState | null {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as GameState | null;
      return s && s.version === STATE_VERSION && s.phase !== 'over' ? s : null;
    } catch { return null; }
  }
  private save(s: GameState) { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch { /* 保存できなくても遊べる */ } }
  private reset() {
    clearTimeout(this.timer);
    Object.assign(this, { frames: [], play: null, after: null, tray: [], audited: false, builder: null, toast: null, tab: 'news', shaking: false, focus: null, help: false, peek: null, drag: null });
  }
  start(seed = (Math.random() * 2 ** 31) | 0) {
    this.reset(); this.game = createGame(seed); this.sel = this.home; this.save(this.game);
    let learned = false; try { learned = localStorage.getItem(LEARNED) === '1'; } catch { /* 毎回案内する */ }
    this.lesson = learned ? 4 : 0;
    if (!learned) this.sel = null;
    sfx.deploy(); this.emit();
  }
  resume() { this.reset(); this.game = this.saved(); this.sel = this.home; this.lesson = 4; sfx.tap(); this.emit(); }
  toTitle() { this.reset(); this.game = null; this.emit(); }
  teach(l: Lesson) { this.lesson = l; if (l === 4) { try { localStorage.setItem(LEARNED, '1'); } catch { /* 無視してよい */ } } this.emit(); }

  select(plot: number | null) { if (this.play) return; this.sel = plot; if (this.builder && this.builder.plot !== plot) this.builder = null; sfx.tap(); this.emit(); }
  show(tab: Tab) { this.tab = tab; sfx.tap(); this.emit(); }
  toggleHelp(v: boolean) { this.help = v; this.emit(); }
  build(plot: number, draft?: Contract) { this.sel = plot; this.builder = { plot, draft: draft ?? this.game!.plots[plot]!.contract ?? starter('casino') }; sfx.tap(); this.emit(); }
  draft(c: Contract) { if (this.builder) { this.builder.draft = c; this.emit(); } }
  closeBuilder() { this.builder = null; this.emit(); }

  put(plot: number, stake?: number) {
    const c = this.game?.plots[plot]?.contract;
    if (!c || this.play) return;
    const me = this.game!.actors.you.cash, s = stake ?? Math.max(c.entry.min, Math.min(c.entry.max, Math.round((c.entry.min + Math.min(c.entry.max, me * 0.6)) / 2 / 10) * 10));
    const i = this.tray.findIndex((t) => t.plot === plot);
    if (i >= 0) this.tray = this.tray.map((t, k) => (k === i ? { plot, stake: s } : t));
    else if (this.tray.length >= BAL.chain) { sfx.no(); this.say(`つなげるのは${BAL.chain}軒まで。どれかを外してから置く。`); return; }
    else this.tray = [...this.tray, { plot, stake: s }];
    if (i < 0) { this.audited = false; sfx.tap(); }
    this.emit();
  }
  look(plot: number | null) { if (this.peek === plot || this.play || this.builder) return; this.peek = plot; this.emit(); }
  carry(plot: number | null) { this.drag = plot; this.peek = null; this.emit(); }
  /** つかんだ店を、狙った枠に置く */
  place(plot: number, at: number) {
    const rest = this.tray.filter((t) => t.plot !== plot), old = this.tray; this.tray = []; this.put(plot);
    const it = this.tray[0]; if (!it) { this.tray = old; return; }
    // 空きがあれば、その位置に挟み込む。満杯なら入れ替える
    this.tray = rest.length < BAL.chain ? [...rest.slice(0, at), it, ...rest.slice(at)] : rest.map((t, i) => (i === at ? it : t));
    this.sel = plot; this.audited = false; this.branch = null; sfx.brick(at); this.emit();
  }
  fill(steps: Step[]) { this.tray = steps; this.audited = false; this.sel = steps[0]?.plot ?? this.sel; sfx.tap(); this.emit(); }
  take(plot: number) { this.tray = this.tray.filter((t) => t.plot !== plot); this.audited = false; this.branch = null; this.emit(); }
  /** i 軒目と、その次を入れ替える */
  swap(i: number) { const t = [...this.tray]; [t[i], t[i + 1]] = [t[i + 1]!, t[i]!]; this.tray = t; this.branch = null; sfx.tap(); this.emit(); }
  view(i: number | null) { if (this.branch !== i) { this.branch = i; this.emit(); } }
  check() { this.audited = true; this.branch = null; sfx.stamp(); this.emit(); }
  say(text: string) {
    const id = this.n++; this.toast = { id, text };
    window.setTimeout(() => { if (this.toast?.id === id) { this.toast = null; this.emit(); } }, 3600);
    this.emit();
  }

  send = (cmd: Command): boolean => {
    if (!this.game || this.play) return false;
    const r = apply(this.game, cmd);
    if (r.error) { sfx.no(); this.say(r.error); return false; }
    this.save(r.state); this.peek = null;
    this.after = r.state;
    this.play = { mode: cmd.c === 'endTurn' ? 'night' : cmd.c === 'bid' || cmd.c === 'pass' ? 'auction' : 'deal', flows: {}, taped: [], news: [], flash: null, receipts: [], net: null, bids: [], sold: null, cash: this.game.actors.you.cash, pair: cmd.c === 'use' ? cmd.steps : [] };
    if (cmd.c === 'endTurn') { sfx.night(); this.builder = null; this.tray = []; this.audited = false; }
    this.frames = cmd.c === 'use' ? this.deal(r.events) : cmd.c === 'endTurn' ? this.night(r.events) : cmd.c === 'bid' || cmd.c === 'pass' ? this.gavel(r.events, cmd) : [];
    if (cmd.c === 'use') { this.tray = []; this.audited = false; this.branch = null; if (this.lesson === 0) this.lesson = 1; }
    if (cmd.c === 'deploy') { sfx.deploy(); fx.rise(cmd.plot, NEON[kindOf(cmd.contract)]); this.builder = null; if (this.lesson === 1) this.lesson = 2; }
    if (cmd.c === 'repay') sfx.coin();
    this.emit(); this.pump();
    return true;
  };

  /** 取引は、執行された順に1行ずつ約定していく */
  private deal(ev: GameEvent[]): Frame[] {
    const p = this.play!, g = this.game!, fs: Frame[] = [], say = (r: Receipt, ms: number, extra?: () => void) => fs.push({ ms, run: () => { p.receipts = [...p.receipts, r]; extra?.(); } });
    const sign = (id: number) => g.plots[id]?.contract?.sign ?? '';
    const lent = new Set<number>();
    for (const e of ev) {
      if (e.t === 'gas') say({ text: `${this.play!.pair.length}軒ぶんのガス代 ${cr(e.amount)} CR`, tone: 'plain' }, 360, () => { p.cash -= e.amount; sfx.tick(); });
      else if (e.t === 'call' && !e.why) { lent.add(e.plot); say({ text: `「${sign(e.from)}」が ${address(e.plot)} を自動で呼び出す（掛金 ${cr(e.stake)} CR）`, tone: 'hot' }, 620, () => { p.flash = e.plot; sfx.zap(); fx.flow(e.from, e.plot, NEON.insurance, 300); }); }
      else if (e.t === 'call') say({ text: `組み込み先 ${address(e.plot)} は素通り：${e.why}`, tone: 'plain' }, 420);
      else if (e.t === 'flow' && e.dir === 'out' && e.to && e.to !== 'you' && lent.has(e.plot)) say({ text: `${address(e.plot)} が${nameOf(e.to)}の損 ${cr(e.amount)} CR を肩代わり`, tone: 'hot' }, 620, () => { p.flash = e.plot; fx.over(e.plot, `−${cr(e.amount)}`, '#ff7a70', 20); });
      else if (e.t === 'flow' && e.from === 'you' && e.dir === 'in') say({ text: `「${sign(e.plot)}」に ${cr(e.amount)} CR 支払い`, tone: 'plain' }, 520, () => { p.flash = e.plot; p.cash -= e.amount; sfx.tick(); fx.pay(e.plot, e.amount, false); });
      else if (e.t === 'flow' && e.to === 'you') say({ text: `${nameOf(e.from ?? 'you')}から ${cr(e.amount)} CR 受け取り`, tone: 'good' }, 720, () => { p.flash = e.plot; p.cash += e.amount; sfx.cascade(); fx.pay(e.plot, e.amount, true); fx.over(e.plot, `+${cr(e.amount)}`, '#55e39a'); });
      else if (e.t === 'roll' && e.who === 'you') {
        const c = g.plots[e.plot]!.contract!, spin = 1080;
        say({ text: `勝率 ${c.condition.t === 'chance' ? Math.round(c.condition.p * 1000) / 10 : 100}% の判定…`, tone: 'plain' }, spin, () => { p.flash = e.plot; fx.wheel(e.plot, c.condition.t === 'chance' ? c.condition.p : 1, e.win, spin, NEON[kindOf(c)]); });
        say(e.win ? { text: `当たり。配当 ${cr(e.amount)} CR`, tone: 'good' } : { text: 'はずれ', tone: 'bad' }, 520, () => { const at = fx.center(e.plot); if (e.win) { sfx.win(); if (at) fx.burst(at, '#55e39a', 34); } else sfx.lose(); });
      } else if (e.t === 'claim' && e.who === 'you') say({ text: `契約が発動。「${sign(e.plot)}」に ${cr(e.amount)} CR を請求`, tone: 'hot' }, 640, () => { p.flash = e.plot; sfx.zap(); const at = fx.center(e.plot); if (at) fx.burst(at, NEON[kindOf(g.plots[e.plot]!.contract!)], 20); });
      else if (e.t === 'seized') say({ text: `${nameOf(e.former)}、支払い不能で破綻`, tone: 'hot' }, 1350, () => { p.taped = [...p.taped, e.plot]; p.flash = null; this.focus = e.plot; fx.collapse(e.plot); fx.freeze(110); this.shake(); });
      else if (e.t === 'patched') say({ text: `「${sign(e.plot)}」が条件を改定：${e.what}`, tone: 'plain' }, 700, () => { p.flash = e.plot; });
      else if (e.t === 'net') fs.push({ ms: 1150, run: () => { p.net = e.amount; this.focus = null; (e.amount >= 0 ? sfx.coin : sfx.lose)(); } });
      else if (e.t === 'news') fs.push({ ms: 0, run: () => { p.news = [...p.news, e.news]; } });
    }
    return fs;
  }
  private night(ev: GameEvent[]): Frame[] {
    const p = this.play!, g = this.game!, fs: Frame[] = [], home = (id: ActorId | null) => (id ? plotsOf(g, id)[0]?.id ?? null : null);
    const show = (e: Extract<GameEvent, { t: 'flow' }>) => {
      const c = g.plots[e.plot]!.contract, color = c ? NEON[kindOf(c)] : '#ffd36b', mine = g.plots[e.plot]!.owner === 'you';
      if (e.dir === 'in') fx.flow(home(e.from), e.plot, color, e.amount); else if (e.amount >= 150) { const to = home(e.to); if (to !== null) fx.flow(e.plot, to, '#ffd36b', e.amount); }
      if (mine) { p.cash += e.dir === 'in' ? e.amount : -e.amount; fx.over(e.plot, `${e.dir === 'in' ? '+' : '−'}${cr(e.amount)}`, e.dir === 'in' ? '#55e39a' : '#ff7a70', 19); sfx[e.dir === 'in' ? 'coin' : 'lose'](); }
    };
    for (const e of ev) {
      if (e.t === 'dawn') break;
      if (e.t === 'flow') fs.push({ ms: g.plots[e.plot]!.owner === 'you' ? 150 : 0, run: () => { show(e); const f = p.flows[e.plot] ?? { in: 0, out: 0 }; p.flows = { ...p.flows, [e.plot]: { in: f.in + (e.dir === 'in' ? e.amount : 0), out: f.out + (e.dir === 'out' ? e.amount : 0) } }; } });
      if (e.t === 'seized') fs.push({ ms: 540, run: () => { p.taped = [...p.taped, e.plot]; p.flash = null; fx.collapse(e.plot); fx.freeze(70); this.shake(); } });
      if (e.t === 'news') { const big = e.news.tone === 'hot' || e.news.tone === 'gavel'; fs.push({ ms: big ? 380 : 140, run: () => { p.news = [...p.news, e.news]; p.flash = e.news.plot; if (big) sfx.tick(); } }); }
    }
    fs.push({ ms: 500, run: () => { p.flash = null; } });
    return fs;
  }
  private gavel(ev: GameEvent[], cmd: Command): Frame[] {
    const p = this.play!, fs: Frame[] = [];
    let done = false, first = true;
    for (const e of ev) {
      if (e.t === 'news') fs.push({ ms: 0, run: () => { p.news = [...p.news, e.news]; } });
      if (done) continue;
      if (e.t === 'bid') { const quick = first && cmd.c === 'bid'; first = false; fs.push({ ms: quick ? 380 : 330, run: () => { p.bids = [...p.bids, { who: e.who, price: e.price }]; sfx.tick(); } }); }
      if (e.t === 'sold') { done = true; fs.push({ ms: 1450, run: () => { p.sold = { to: e.to ? nameOf(e.to) : '', price: e.price }; sfx.gavel(); this.jolt(); if (e.to === 'you') { sfx.win(); fx.confetti(); } } }); if (this.lesson === 3) this.teach(4); }
    }
    return fs;
  }
  private shake() { sfx.crash(); this.jolt(); }
  private jolt() { this.shaking = true; window.setTimeout(() => { this.shaking = false; this.emit(); }, 300); }

  private pump = () => {
    clearTimeout(this.timer);
    while (this.frames.length) {
      const f = this.frames.shift()!;
      f.run();
      if (f.ms > 0) { this.emit(); this.timer = window.setTimeout(this.pump, f.ms); return; }
    }
    this.finish();
  };
  /** 残りの演出を飛ばす */
  skip = () => { if (!this.play) return; fx.clear(); clearTimeout(this.timer); this.frames = []; this.finish(); };
  private finish() {
    const was = this.play?.mode; this.focus = null;
    this.game = this.after; this.after = null; this.play = null;
    const g = this.game!;
    if (was === 'night' && this.lesson === 2 && g.phase === 'auction') this.lesson = 3;
    if (was === 'night' && this.lesson === 2 && g.phase === 'day') this.teach(4);
    if (was === 'night') this.sel = this.home;
    if (g.phase === 'over' && (g.ending?.kind === 'top' || g.ending?.kind === 'monopoly')) { sfx.win(); fx.confetti(); }
    if (was === 'auction' && g.phase === 'day') { const blank = plotsOf(g, 'you').find((p) => !p.contract); this.sel = blank?.id ?? this.home; if (blank) this.builder = { plot: blank.id, draft: starter('casino') }; }
    this.emit();
  }
}

export const store = new Store();
fx.onTick = sfx.wheel;
export function useStore() { useSyncExternalStore(store.subscribe, store.snapshot); return store; }
