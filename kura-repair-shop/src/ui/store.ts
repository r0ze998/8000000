/** 画面の状態。engine に操作を送り、結果をどこにどう見せるかを決める。ルールは持たない */
import { useSyncExternalStore } from 'react';
import {
  FINISHES, FINISH_STEP, FORMS, STATE_VERSION, STEPS, apply, appraise, createGame, itemOf, kindOf, kuraReady, onShelf, orderOf, workable,
  type Command, type FinishId, type FormId, type GameEvent, type GameState, type Item, type Offer, type Order, type Phase, type ToolId,
} from '../engine';
import { pack } from '../craft/codec';
import { TOOLS, type Session } from '../craft/session';
import { say, t } from './i18n';
import { openSession } from './scene/textures';
import { settings } from './settings';
import { rubStop, setHour, sfx } from './sound';

export type View = 'shop' | 'market' | 'bench' | 'shelf' | 'counter' | 'photo';
export type Modal = 'settings' | 'pick' | 'cert' | 'guest' | 'evening' | 'ledger' | 'kura' | 'sandbox' | 'wipe' | null;
export type Shot = 'turn' | 'drift' | 'macro';
export type Glow = 'warm' | 'cool' | 'rim';
export interface Toast { id: number; text: string; tone: 'plain' | 'good' | 'bad' }
const SAVE = 'kura.save';

class Store {
  ready = false;
  progress = 0;
  mode: 'title' | 'play' | 'sandbox' = 'title';
  game: GameState | null = null;
  view: View = 'shop';
  modal: Modal = null;
  /** 作業台の品 */
  item: Item | null = null;
  session: Session | null = null;
  tool: ToolId = 'brush';
  finish: FinishId | null = null;
  opening = false;
  /** 工程の進みとはみ出し。描画とは別に、ゆっくり更新する */
  meter = { p: 0, spill: 0, worn: 0 };
  /** 仕上がりの小さな祝い。数が増えるたびに粉が舞う */
  burst = 0;
  loupe = false;
  offer: number | null = null;
  hover: string | null = null;
  /** 棚で手に取っている品 */
  chosen: number | null = null;
  visit = 0;
  photo: { form: FormId; seed: number; step: number; mask: string | null; finish: FinishId | null; from: 'title' | 'play' | 'sandbox' } | null = null;
  shot: Shot = 'turn';
  glow: Glow = 'warm';
  hud = true;
  recording = 0;
  toasts: Toast[] = [];
  /** 初日の案内が済んだもの */
  taught = new Set<string>();

  private n = 1;
  private version = 0;
  private subs = new Set<() => void>();
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.version;
  poke = () => { this.version++; this.subs.forEach((f) => f()); };

  get phase(): Phase { return this.mode === 'play' && this.game ? this.game.phase : 'noon'; }
  get order(): Order | undefined { return this.item && this.game ? orderOf(this.game, this.item.order) : undefined; }
  get guest(): Order | undefined { return this.mode === 'play' ? this.game?.orders.find((o) => o.state === 'waiting') : undefined; }
  get lot(): Offer | undefined { return this.game?.offers.find((o) => o.id === this.offer); }
  get gear() { const u = this.mode === 'play' ? this.game?.upgrades ?? [] : []; return { brush: u.includes('brush'), fude: u.includes('fude') }; }
  has(u: Parameters<GameState['upgrades']['includes']>[0]) { return this.mode === 'play' && !!this.game?.upgrades.includes(u); }

  /* ---- 保存 ---- */
  saved(): GameState | null { try { const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as GameState | null; return s && s.version === STATE_VERSION ? s : null; } catch { return null; } }
  private save() { if (this.mode !== 'play' || !this.game) return; try { localStorage.setItem(SAVE, JSON.stringify(this.game)); } catch { /* 保存できなくても遊べる */ } }

  /* ---- 出入り ---- */
  private clear() { this.modal = null; this.item = null; this.session = null; this.view = 'shop'; this.offer = null; this.loupe = false; this.photo = null; this.hud = true; this.finish = null; this.toasts = []; rubStop(); }
  start(seed: number) { this.clear(); this.mode = 'play'; this.game = createGame(seed); this.taught.clear(); setHour('morning'); sfx.door(); this.save(); this.poke(); }
  resume() {
    const s = this.saved(); if (!s) return;
    this.clear(); this.mode = 'play'; this.game = s; if (s.day > 1) ['market', 'guest', 'bench', 'work'].forEach((k) => this.taught.add(k));
    if (s.phase === 'evening') { this.visit = s.visits.length; this.modal = 'evening'; } if (s.phase === 'night') this.modal = kuraReady(s) ? 'kura' : 'ledger'; if (s.phase !== 'morning') this.view = s.phase === 'noon' ? 'shop' : 'counter';
    setHour(s.phase); sfx.door(); this.poke();
  }
  toTitle() { this.stash(); this.clear(); this.mode = 'title'; this.game = null; setHour('morning'); this.poke(); }
  practice() { this.clear(); this.mode = 'sandbox'; this.game = null; this.modal = 'sandbox'; setHour('noon'); sfx.page(); this.poke(); }

  /* ---- 店の中 ---- */
  go(v: View) {
    if (v === this.view && !(v === 'counter' && this.guest)) return;
    if (this.view === 'bench' && v !== 'bench') this.stash();
    this.view = v; this.modal = null; this.loupe = false; this.offer = null; this.chosen = null; sfx.walk();
    if (v === 'counter' && this.guest) this.modal = 'guest';
    if (v === 'shop' && this.mode === 'sandbox') this.modal = 'sandbox';
    this.poke();
  }
  /** 作業台を選んだ。直す品が載っていなければ、選ぶ札を開く */
  toBench() {
    if (this.mode === 'play' && this.phase !== 'noon') { sfx.no(); this.toast(t('benchShut')); return; }
    if (this.item && this.session && this.item.result === null) { this.go('bench'); return; } this.modal = 'pick'; sfx.tap(); this.poke(); }
  open(m: Modal) { this.modal = m; if (m) sfx.page(); this.poke(); }
  toast(text: string, tone: Toast['tone'] = 'plain') { const id = this.n++; this.toasts = [...this.toasts.slice(-2), { id, text, tone }]; window.setTimeout(() => { this.toasts = this.toasts.filter((x) => x.id !== id); this.poke(); }, 3600); this.poke(); }
  teach(k: string) { if (!this.taught.has(k)) { this.taught.add(k); this.poke(); } }

  send(c: Command): boolean {
    if (!this.game) return false;
    const r = apply(this.game, c);
    if (r.error) { sfx.no(); this.toast(say(r.error), 'bad'); return false; }
    this.game = r.state; if (this.item && this.mode === 'play') this.item = itemOf(r.state, this.item.id) ?? null;
    this.save(); r.events.forEach((e) => this.react(e)); this.poke(); return true;
  }
  private react(e: GameEvent) {
    switch (e.t) {
      case 'found': sfx.glint(); this.toast(`${t('found')}：${say(FORMS[e.form].mark)}`, 'good'); break;
      case 'bought': sfx.pay(); break;
      case 'delivered': sfx.pay(); this.toast(`+¥${e.fee.toLocaleString()}　${t('rep')} ${e.rep >= 0 ? '+' : ''}${e.rep}`, e.rep > 0 ? 'good' : 'bad'); break;
      case 'upgraded': sfx.pay(); if (e.id === 'furin') sfx.chime(0.8); break;
      case 'note': this.toast(say(e.text), e.tone); break;
      default: break;
    }
  }
  /** 時を進める */
  next() {
    this.stash(); if (!this.send({ c: 'next' })) return;
    const s = this.game!; this.offer = null; this.loupe = false; this.modal = null; this.item = null; this.session = null; setHour(s.phase);
    if (s.phase === 'morning') { this.view = 'shop'; sfx.page(); }
    if (s.phase === 'noon') { this.view = 'shop'; if (this.guest) sfx.guest(); else sfx.door(); }
    if (s.phase === 'evening') { this.view = 'counter'; this.visit = 0; this.modal = 'evening'; if (s.visits.length) this.welcome(); else sfx.chime(); }
    if (s.phase === 'night') { this.view = 'counter'; this.modal = kuraReady(s) ? 'kura' : 'ledger'; sfx.soroban(); }
    this.poke();
  }
  private welcome() { sfx.guest(); if (this.game!.visits[this.visit]?.bought) window.setTimeout(() => { if (this.game?.phase === 'evening') sfx.pay(); }, 1900); }
  nextVisit() { this.visit++; if (this.visit < this.game!.visits.length) this.welcome(); else sfx.page(); this.poke(); }

  /* ---- 古物市 ---- */
  look(id: number | null) { this.offer = id; this.loupe = false; if (id !== null) { sfx.pick(); this.teach('market'); } this.poke(); }
  toggleLoupe() { this.loupe = !this.loupe; sfx.pick(); this.poke(); }
  spot() { if (this.offer !== null) this.send({ c: 'find', offer: this.offer }); else if (this.item && this.mode === 'play') this.send({ c: 'discover', item: this.item.id }); else if (this.item && this.item.mark && !this.item.found) { this.item = { ...this.item, found: true }; this.react({ t: 'found', form: this.item.form }); this.poke(); } }

  /* ---- 作業台 ---- */
  async work(it: Item) {
    if (this.opening) return;
    if (this.mode === 'play' && it.step === 0 && this.game!.hands <= 0) { sfx.no(); this.toast(t('noHands'), 'bad'); return; }
    this.opening = true; this.item = it; this.session = null; this.modal = null; this.view = 'bench'; this.finish = it.finish; sfx.walk(); this.poke();
    const ses = await openSession(it.form, it.seed, it.step, it.mask);
    this.opening = false; if (this.item?.id !== it.id) return;
    this.session = ses; this.enter(); this.poke();
  }
  try(form: FormId) { const seed = 1 + Math.floor(Math.random() * 9000); void this.work({ id: -seed, form, seed, name: seed % 3, mark: true, found: false, order: null, cost: 0, step: 0, marks: {}, finish: null, mask: null, result: null, shelf: null }); }
  private enter() { const s = this.session!; this.tool = (s.now && TOOLS[s.now][0]) || 'loupe'; this.loupe = false; this.meter = { p: s.progress(), spill: 0, worn: 0 }; }
  hold(tool: ToolId) {
    if (tool === 'loupe') { this.toggleLoupe(); return; }
    const now = this.session?.now; this.loupe = false;
    if (now && TOOLS[now].includes(tool)) { this.tool = tool; sfx.pick(); } else sfx.no(); this.poke();
  }
  /** 仕上げを選ぶ必要があるか */
  get choosing(): boolean { return !!this.session && !!this.item && this.session.now === FINISH_STEP[kindOf(this.item.form)] && !this.finish; }
  choose(f: FinishId) { this.finish = f; sfx.glint(); this.poke(); }
  get finishes() { return this.item ? FINISHES[kindOf(this.item.form)] : []; }
  measure() { const s = this.session; if (!s) return; const p = s.progress(), j = s.judge(); this.meter = { p, spill: s.now === 'urushi' || s.now === 'makie' || s.now === 'lining' ? s.spill() : 0, worn: s.now === 'urushi' || s.now === 'makie' || s.now === 'lining' ? 0 : 100 - j.patina }; this.poke(); }
  private stash() { rubStop(); const s = this.session, i = this.item; if (this.mode === 'play' && s && i && !i.result && s.version > 0 && this.game?.phase === 'noon' && workable(this.game).some((w) => w.id === i.id)) this.send({ c: 'stash', item: i.id, mask: pack(s.mask) }); }
  /** 画面を離れるときの控え。作業は続けられる */
  hide() { this.stash(); }
  advance() {
    const s = this.session, i = this.item; if (!s || !i || !s.now || this.meter.p < 0.5) return;
    const step = s.now, marks = s.judge(), mask = s.close(), finish = this.finish ?? undefined; rubStop(); sfx.done(); this.burst++;
    if (this.mode === 'play') { if (!this.send({ c: 'work', item: i.id, step, marks, finish, mask })) return; }
    else {
      const n: Item = { ...i, marks: { ...i.marks, [step]: marks }, mask, step: i.step + 1, finish: this.finish };
      if (n.step >= STEPS[kindOf(n.form)].length) n.result = appraise(n, this.finish!, { want: null, weigh: null, richGold: false });
      this.item = n;
    }
    if (this.item?.result) { const g = this.item.result.grade; window.setTimeout(() => { if (!this.item?.result) return; this.modal = 'cert'; sfx.cert(g === 'S'); this.poke(); }, 1500); } else this.enter();
    this.poke();
  }
  /** 直した品を台から下ろす */
  private putAway(v: View) { this.modal = null; this.item = null; this.session = null; this.view = v; this.poke(); }
  deliver() { const o = this.order; if (o && this.send({ c: 'deliver', order: o.id })) this.putAway('shop'); }
  toShelf() { this.putAway('shelf'); sfx.walk(); }
  putDown() { this.putAway('shop'); if (this.mode === 'sandbox') this.modal = 'sandbox'; sfx.page(); this.poke(); }

  /* ---- 撮影 ---- */
  shoot(p: Pick<Item, 'form' | 'seed' | 'step' | 'mask' | 'finish'> | null) {
    const pick = p ?? (this.game ? onShelf(this.game)[0] ?? null : null) ?? SAMPLE('raku');
    this.photo = { form: pick.form, seed: pick.seed, step: pick.step, mask: pick.mask, finish: pick.finish, from: this.mode }; this.view = 'photo'; this.modal = null; this.hud = true; this.shot = 'turn'; sfx.shutter(); this.poke();
  }
  sample(form: FormId) { if (!this.photo) return; const s = SAMPLE(form); this.photo = { ...s, from: this.photo.from }; sfx.tap(); this.poke(); }
  dress(f: FinishId) { if (this.photo) { this.photo = { ...this.photo, finish: f }; sfx.glint(); this.poke(); } }
  endShoot() { const from = this.photo?.from; this.photo = null; this.hud = true; this.view = this.session ? 'bench' : 'shop'; if (from === 'sandbox' && !this.session) this.modal = 'sandbox'; if (this.item?.result) this.modal = 'cert'; sfx.page(); this.poke(); }
  toggleHud() { this.hud = !this.hud; this.poke(); }
}
/** 撮影用の、仕上がった見本。マスクの代わりに step で「完成」を知らせる */
export const SAMPLE = (form: FormId) => ({ form, seed: 42, step: STEPS[kindOf(form)].length, mask: null as string | null, finish: FORMS[form].suits });

export const store = new Store();
export function useStore() { useSyncExternalStore(store.subscribe, store.snapshot); return store; }
/** 必要な値だけを見張る。変わらなければ描き直さない（返す値は数・文字・同じ参照に限る） */
export const useSel = <T,>(f: (s: Store) => T): T => useSyncExternalStore(store.subscribe, () => f(store));
export const calm = () => !settings().motion;
