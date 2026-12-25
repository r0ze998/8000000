/** 画面の状態。engine に操作を送り、結果をどこにどう見せるかを決める。ルールは持たない */
import { useSyncExternalStore } from 'react';
import {
  CASES, FINISHES, FINISH_STEP, FORMS, ROW_NAME, STATE_VERSION, STEPS, apply, appraise, createGame, dayOf, fullyRead, itemOf, kindOf, kuraReady, letterOf, onShelf, orderOf, workable, yoiyama,
  type Command, type FinishId, type FormId, type GameEvent, type GameState, type Item, type Keep, type L, type Offer, type Order, type Page, type Phase, type Place, type Row, type Spot, type Truth, type ToolId, type Way, type ClientId,
} from '../engine';
import { pack } from '../craft/codec';
import { TOOLS, type Session } from '../craft/session';
import { say, t } from './i18n';
import { openSession } from './scene/textures';
import { settings } from './settings';
import { rubStop, setHour, setScene, sfx } from './sound';

/** 朝の出先。弘法市と天神市の日は境内へ、ほかの日は寺町の道具屋へ */
export type Outing = 'kobo' | 'tenjin' | 'tera';
export type View = 'shop' | 'market' | 'bench' | 'shelf' | 'counter' | 'garden' | 'photo' | 'street' | 'letter';
/** 金継ぎの話。導入と、初めての節目 */
export type TaleId = 'intro' | 'urushi' | 'keshiki' | 'yobi';
const TOLD = 'kura.tales';
export type Modal = 'settings' | 'pick' | 'cert' | 'guest' | 'evening' | 'ledger' | 'kura' | 'notes' | 'thanks' | 'letter' | 'yoiyama' | 'sandbox' | 'wipe' | null;
export type Shot = 'turn' | 'drift' | 'macro';
export type Glow = 'warm' | 'cool' | 'rim';
export interface Toast { id: number; text: string; tone: 'plain' | 'good' | 'bad' }
const SAVE = 'kura.save';

/** 手応え。もう済んだ所 / この道具では落ちない / 的から外れている / 含みが切れた / 速すぎる / 破片がずれている */
export type Feel = 'clean' | 'stuck' | 'off' | 'dry' | 'fast' | 'loose';
class Store {
  ready = false;
  progress = 0;
  mode: 'title' | 'play' | 'sandbox' = 'title';
  game: GameState | null = null;
  view: View = 'shop';
  modal: Modal = null;
  /** 流している金継ぎの話 */
  tale: TaleId | null = null; private then: (() => void) | null = null;
  /** 作業台の品 */
  item: Item | null = null;
  session: Session | null = null;
  tool: ToolId = 'brush';
  finish: FinishId | null = null;
  opening = false;
  /** 工程の進みとはみ出し。描画とは別に、ゆっくり更新する */
  meter = { p: 0, spill: 0, worn: 0, ink: 1 };
  feel: Feel | null = null;
  sense(f: Store['feel']) { if (f !== this.feel) { this.feel = f; this.poke(); } }
  /** 仕上がりの小さな祝い。数が増えるたびに粉が舞う */
  burst = 0;
  loupe = false;
  offer: number | null = null;
  hover: string | null = null;
  /** 棚で手に取っている品 */
  chosen: number | null = null;
  visit = 0;
  /** 納めたあとの、客の言葉 */
  thanks: { client: ClientId; line: L; fee: number; rep: number; bond: number; way: Way; secret: L | null } | null = null;
  /** 今朝の便り */
  letter: { keep: Keep; place: Place } | null = null;
  /** 宵山の頁 */
  pages: Page[] = [];
  page = 0;
  photo: { form: FormId; seed: number; step: number; mask: string | null; finish: FinishId | null; from: 'title' | 'play' | 'sandbox' } | null = null;
  shot: Shot = 'turn';
  /** 直す前と後の境。画面の左からの割合。null なら見比べない */
  split: number | null = null;
  glow: Glow = 'warm';
  /** 出かける・帰る間の暗転 */
  trip: 'out' | 'home' | 'sale' | null = null;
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

  get phase(): Phase { return this.pages.length ? 'night' : this.mode === 'play' && this.game ? this.game.phase : this.mode === 'title' ? 'evening' : 'noon'; }
  get order(): Order | undefined { return this.item && this.game ? orderOf(this.game, this.item.order) : undefined; }
  get guest(): Order | undefined { return this.mode === 'play' ? this.game?.orders.find((o) => o.state === 'waiting') : undefined; }
  get lot(): Offer | undefined { return this.game?.offers.find((o) => o.id === this.offer); }
  get gear() { const u = this.mode === 'play' ? this.game?.upgrades ?? [] : []; return { brush: u.includes('brush'), fude: u.includes('fude') }; }
  /** いまの日。表紙では、雨の宵 */
  get today() { return dayOf(this.mode === 'play' && this.game ? this.game.day : this.mode === 'title' ? 4 : 6); }
  get dayNo() { return this.mode === 'play' && this.game ? this.game.day : this.mode === 'title' ? 9 : 6; }
  get outing(): Outing { return this.today.fair ?? 'tera'; }
  has(u: Parameters<GameState['upgrades']['includes']>[0]) { return this.mode === 'play' && !!this.game?.upgrades.includes(u); }

  /* ---- 保存 ---- */
  saved(): GameState | null { try { const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as GameState | null; return s && s.version === STATE_VERSION ? s : null; } catch { return null; } }
  private save() { if (this.mode !== 'play' || !this.game) return; try { localStorage.setItem(SAVE, JSON.stringify(this.game)); } catch { /* 保存できなくても遊べる */ } }

  /* ---- 出入り ---- */
  private clear() { this.trip = null; this.modal = null; this.item = null; this.session = null; this.view = 'shop'; this.offer = null; this.loupe = false; this.photo = null; this.hud = true; this.finish = null; this.toasts = []; this.thanks = null; this.letter = null; this.pages = []; this.page = 0; rubStop(); }
  /** 空模様と囃子の遠さを、音に伝える */
  private air() { setHour(this.phase); setScene({ rain: this.today.weather === 'rain', day: this.dayNo, open: this.view === 'street' || this.view === 'market', fair: this.view === 'market' }); }
  start(seed: number) { this.clear(); this.mode = 'play'; this.game = createGame(seed); this.taught.clear(); this.air(); this.save(); this.tell('intro', () => sfx.door()); this.poke(); }
  resume() {
    const s = this.saved(); if (!s) return;
    this.clear(); this.mode = 'play'; this.game = s; if (s.day > 1) ['market', 'guest', 'bench', 'work'].forEach((k) => this.taught.add(k));
    if (s.phase === 'evening') { this.visit = s.visits.length; this.modal = 'evening'; } if (kuraReady(s)) this.toYoiyama(); if (s.phase === 'night') this.modal = 'ledger'; if (s.phase === 'morning') this.post(); else if (!kuraReady(s)) this.view = s.phase === 'noon' ? 'shop' : s.phase === 'evening' ? 'shelf' : 'counter';
    this.air(); sfx.door(); this.poke();
  }
  toTitle() { this.stash(); this.clear(); this.mode = 'title'; this.game = null; this.air(); this.poke(); }
  practice() { this.clear(); this.mode = 'sandbox'; this.game = null; this.modal = 'sandbox'; this.air(); sfx.page(); this.poke(); }

  /* ---- 店の中 ---- */
  go(v: View) {
    if (v === this.view && !(v === 'counter' && this.guest)) return;
    if (v === 'market' || v === 'shelf' || this.view === 'market' || this.view === 'shelf') { this.travel(v); return; }
    if (this.view === 'bench' && v !== 'bench') this.stash();
    this.view = v; this.modal = null; this.loupe = false; this.offer = null; this.chosen = null; sfx.walk();
    if (v === 'counter' && this.guest) this.modal = 'guest';
    if (v === 'shop' && this.mode === 'sandbox') this.modal = 'sandbox';
    this.poke();
  }
  /** 市や店の間へ行く、作業場へ戻る。暗くしてから場所を替え、描き終えてから明ける */
  private travel(v: View) {
    if (this.trip || (v === 'market' && this.phase !== 'morning')) return; const trip = (this.trip = v === 'market' ? 'out' : v === 'shelf' ? 'sale' : 'home'); this.modal = null; this.loupe = false; if (trip === 'out') sfx.door(); else sfx.walk(); this.poke();
    window.setTimeout(() => { if (this.trip !== trip) return; this.view = v; this.offer = null; this.chosen = null; this.air(); if (trip === 'home') sfx.door(); this.poke(); this.reveal(trip); }, 620);
  }
  /** 新しい場所を描き終えてから、幕を上げる */
  private reveal(trip: 'out' | 'home' | 'sale') { this.trip = trip; requestAnimationFrame(() => requestAnimationFrame(() => window.setTimeout(() => { if (this.trip === trip) { this.trip = null; this.poke(); } }, 700))); }
  /** 時が移って、その場で場所が替わる */
  private cut(v: View) { const far = v === 'shelf' || this.view === 'shelf'; if (far && v !== this.view) this.reveal(v === 'shelf' ? 'sale' : 'home'); this.view = v; }
  /** 夕方の客を迎えに、店の間へ */
  toEvening() { this.cut('shelf'); this.modal = 'evening'; sfx.page(); this.poke(); }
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
      case 'found': sfx.glint(); this.toast(e.what === 'mark' ? `${t('found')}：${say(FORMS[e.form].mark)}` : `${t('clue')}：${say(ROW_NAME[e.what])}`, 'good'); break;
      case 'haggled': if (e.won) sfx.soroban(); else sfx.no(); this.toast(`${t(e.won ? 'hagWon' : 'hagLost')}　¥${e.price.toLocaleString()}`, e.won ? 'good' : 'bad'); break;
      case 'bought': sfx.pay(); break;
      case 'delivered': { sfx.pay(); const o = this.game!.orders.find((x) => x.id === e.order)!; this.thanks = { client: o.client, line: e.line, fee: e.fee, rep: e.rep, bond: e.bond, way: e.way, secret: null }; break; }
      case 'upgraded': sfx.pay(); if (e.id === 'furin') sfx.chime(0.8); break;
      case 'note': this.toast(say(e.text), e.tone); break;
      default: break;
    }
  }
  /** 時を進める */
  next() {
    this.stash(); if (!this.send({ c: 'next' })) return;
    const s = this.game!; this.offer = null; this.loupe = false; this.modal = null; this.item = null; this.session = null; const was = this.view; this.view = 'shop'; this.air();
    if (s.phase === 'morning') { this.post(); sfx.page(); }
    if (s.phase === 'noon') { this.view = 'shop'; if (this.guest) sfx.guest(); else sfx.door(); }
    if (kuraReady(s)) this.toYoiyama();
    else if (s.phase === 'evening') { this.view = was; this.cut('shelf'); this.visit = 0; this.modal = 'evening'; if (s.visits.length) this.welcome(); else sfx.chime(); }
    if (s.phase === 'night') { this.view = was; this.cut('counter'); this.modal = 'ledger'; sfx.soroban(); }
    this.poke();
  }
  /** 朝いちばんに届いた便りを開く */
  private post() { const k = letterOf(this.game!); if (!k) return; this.letter = { keep: k, place: CASES[k.story].place }; this.view = 'letter'; this.modal = 'letter'; }
  readLetter() { const k = this.letter; if (!k) return; this.send({ c: 'told', story: k.keep.story }); this.letter = null; this.modal = null; this.view = 'shop'; sfx.page(); this.poke(); }
  private toYoiyama() { const g = this.game!; this.pages = yoiyama(g); this.page = 0; this.view = 'street'; this.modal = 'yoiyama'; this.air(); }
  turnPage() { sfx.page(); if (this.page < this.pages.length - 1) { this.page++; this.view = this.pages[this.page]!.scene === 'shop' ? 'counter' : 'street'; this.air(); this.poke(); } else { this.view = 'street'; this.modal = 'kura'; this.poke(); } }
  /** 七月を締めくくり、夜の勘定へ */
  closeJuly() { this.send({ c: 'openKura' }); this.next(); }
  private welcome() { sfx.guest(); if (this.game!.visits[this.visit]?.bought) window.setTimeout(() => { if (this.game?.phase === 'evening') sfx.pay(); }, 1900); }
  nextVisit() { this.visit++; if (this.visit < this.game!.visits.length) this.welcome(); else sfx.page(); this.poke(); }

  /* ---- 古物市 ---- */
  look(id: number | null) { this.offer = id; this.loupe = false; if (id !== null) { sfx.pick(); this.teach('market'); } this.poke(); }
  toggleLoupe() { this.loupe = !this.loupe; sfx.pick(); this.poke(); }
  spot(what: Spot) { if (this.offer !== null) this.send({ c: 'find', offer: this.offer, what }); else if (this.item && this.mode === 'play') this.send({ c: 'discover', item: this.item.id, what }); else if (what !== 'mark') { if (this.item && !this.item.seen.includes(what)) { this.item = { ...this.item, seen: [...this.item.seen, what] }; this.react({ t: 'found', form: this.item.form, what }); this.poke(); } } else if (this.item && this.item.mark && !this.item.found) { this.item = { ...this.item, found: true }; this.react({ t: 'found', form: this.item.form, what: 'mark' }); this.poke(); } }

  /** 見立てを書く。同じ札をもう一度選ぶと消える */
  read(row: Row, as: Truth[Row]) { const i = this.item; if (!i) return; if (this.mode === 'play') this.send({ c: 'read', item: i.id, row, as }); else this.item = { ...i, read: { ...i.read, [row]: as } }; sfx.page(); this.poke(); }
  /** その客に、前に納めたことがあるか */
  knows(c: ClientId) { return !!this.game?.orders.some((o) => o.client === c && o.state === 'done'); }

  /* ---- 作業台 ---- */
  async work(it: Item) {
    if (this.opening) return;
    if (this.mode === 'play' && it.step === 0 && this.game!.hands <= 0) { sfx.no(); this.toast(t('noHands'), 'bad'); return; }
    this.opening = true; this.item = it; this.session = null; this.modal = null; this.view = 'bench'; this.finish = it.finish; sfx.walk(); this.poke();
    const ses = await openSession(it.form, it.seed, it.step, it.mask);
    this.opening = false; if (this.item?.id !== it.id) return;
    this.session = ses; this.enter(); this.poke();
  }
  try(form: FormId) { const seed = 1 + Math.floor(Math.random() * 9000); void this.work({ id: -seed, form, seed, name: seed % 3, mark: true, found: false, truth: { origin: (['true', 'copy', 'fake'] as const)[seed % 3]!, cause: (['blow', 'fire', 'time'] as const)[seed % 4 % 3]!, past: (['none', 'urushi', 'glue'] as const)[seed % 5 % 3]! }, seen: [], read: {}, order: null, cost: 0, step: 0, marks: {}, finish: null, mask: null, result: null, shelf: null }); }
  private enter() { const s = this.session!; this.tool = (s.now && TOOLS[s.now][0]) || 'loupe'; this.loupe = false; this.feel = null; this.meter = { p: s.progress(), spill: 0, worn: 0, ink: 1 }; }
  hold(tool: ToolId) {
    if (tool === 'loupe') { this.toggleLoupe(); return; }
    const now = this.session?.now; this.loupe = false;
    if (now && TOOLS[now].includes(tool)) { this.tool = tool; this.feel = null; sfx.pick(); } else sfx.no(); this.poke();
  }
  /** 仕上げを選ぶ必要があるか */
  get choosing(): boolean { return !!this.session && !!this.item && this.session.now === FINISH_STEP[kindOf(this.item.form)] && !this.finish; }
  choose(f: FinishId) { this.finish = f; sfx.glint(); this.poke(); }
  get finishes() { return this.item ? FINISHES[kindOf(this.item.form)] : []; }
  measure() { const s = this.session; if (!s) return; const p = s.progress(), j = s.judge(), was = this.meter.p; if (p >= 0.985 && was < 0.985 && s.now !== 'fit' && s.now !== 'jiku') sfx.full(); this.meter = { ink: s.ink, p, spill: LINES.has(s.now!) ? s.spill() : 0, worn: LINES.has(s.now!) ? 0 : 100 - j.patina }; this.poke(); }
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
    if (this.item?.result) { const g = this.item.result.grade; const id = this.item.id, show = () => { if (this.item?.id !== id || !this.item.result) return; this.modal = 'cert'; sfx.cert(g === 'S'); this.poke(); }, f = this.item.result.finish; window.setTimeout(() => { if (this.item?.id !== id) return; if (kindOf(this.item.form) !== 'ceramic') show(); else if (f === 'yobi') this.tell('yobi', show); else if (f === 'gold') this.tell('keshiki', show); else show(); }, 1500); } else { this.enter(); if (step === 'urushi' && kindOf(i.form) === 'ceramic') this.tell('urushi', () => undefined); }
    this.poke();
  }
  /** 初めての節目なら話を挟み、終えてから続ける。聞いた話は、店を替えても繰り返さない */
  private tell(id: TaleId, then: () => void) {
    let told: string[] = []; try { told = JSON.parse(localStorage.getItem(TOLD) ?? '[]') as string[]; } catch { /* 初めてとみなす */ }
    if (told.includes(id)) { then(); return; } try { localStorage.setItem(TOLD, JSON.stringify([...told, id])); } catch { /* 覚えられなくても遊べる */ }
    this.tale = id; this.then = then; this.poke();
  }
  /** 表紙から、もう一度見る */
  retell() { this.tale = 'intro'; this.then = null; sfx.page(); this.poke(); }
  endTale() { const f = this.then; this.tale = null; this.then = null; f?.(); this.poke(); }
  /** 直した品を台から下ろす */
  private putAway(v: View) { this.modal = null; this.item = null; this.session = null; this.cut(v); this.poke(); }
  deliver() { this.handOver({ c: 'deliver', order: this.order?.id ?? -1 }); }
  /** 直さずに返す */
  giveBack() { this.stash(); this.handOver({ c: 'leave', order: this.order?.id ?? -1 }); }
  private handOver(c: Command) {
    const o = this.order, i = this.item; if (!o || !i) return;
    // 見立てが三つとも当たっていたら、客が続きを話す
    const secret = o.story && fullyRead(i) ? CASES[o.story].secret : null; if (!this.send(c)) return;
    this.putAway('counter'); if (this.thanks) this.thanks.secret = secret; this.modal = 'thanks'; this.poke();
  }
  endThanks() { this.thanks = null; this.modal = null; this.view = 'shop'; sfx.page(); this.poke(); }
  toShelf() { this.putAway('shelf'); sfx.walk(); }
  putDown() { this.putAway('shop'); if (this.mode === 'sandbox') this.modal = 'sandbox'; sfx.page(); this.poke(); }

  /* ---- 撮影 ---- */
  shoot(p: Pick<Item, 'form' | 'seed' | 'step' | 'mask' | 'finish'> | null, compare = false) {
    const pick = p ?? (this.game ? onShelf(this.game)[0] ?? null : null) ?? SAMPLE('raku');
    this.photo = { form: pick.form, seed: pick.seed, step: pick.step, mask: pick.mask, finish: pick.finish, from: this.mode }; this.view = 'photo'; this.modal = null; this.hud = true; this.shot = 'turn'; this.split = compare ? 0.5 : null; sfx.shutter(); this.poke();
  }
  sample(form: FormId) { if (!this.photo) return; const s = SAMPLE(form); this.photo = { ...s, from: this.photo.from }; sfx.tap(); this.poke(); }
  dress(f: FinishId) { if (this.photo) { this.photo = { ...this.photo, finish: f }; sfx.glint(); this.poke(); } }
  endShoot() { const from = this.photo?.from; this.photo = null; this.hud = true; this.view = this.session ? 'bench' : 'shop'; if (from === 'sandbox' && !this.session) this.modal = 'sandbox'; if (this.item?.result) this.modal = 'cert'; sfx.page(); this.poke(); }
  compare() { this.split = this.split === null ? 0.5 : null; sfx.tap(); this.poke(); }
  slide(k: number) { if (this.split === null) return; const v = Math.min(0.94, Math.max(0.06, k)); if (Math.floor(v * 24) !== Math.floor(this.split * 24)) sfx.graze(); this.split = v; this.poke(); }
  toggleHud() { this.hud = !this.hud; this.poke(); }
}
/** はみ出しを測る工程 */
const LINES = new Set<string>(['urushi', 'makie', 'lining', 'haku']);
/** 撮影用の、仕上がった見本。マスクの代わりに step で「完成」を知らせる */
export const SAMPLE = (form: FormId) => ({ form, seed: 42, step: STEPS[kindOf(form)].length, mask: null as string | null, finish: FORMS[form].suits });

export const store = new Store();
export function useStore() { useSyncExternalStore(store.subscribe, store.snapshot); return store; }
/** 必要な値だけを見張る。変わらなければ描き直さない（返す値は数・文字・同じ参照に限る） */
export const useSel = <T,>(f: (s: Store) => T): T => useSyncExternalStore(store.subscribe, () => f(store));
export const calm = () => !settings().motion;
