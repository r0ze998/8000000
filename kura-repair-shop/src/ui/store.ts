/** 画面の状態。engine に操作を送り、結果をどこにどう見せるかを決める。ルールは持たない */
import { useSyncExternalStore } from 'react';
import {
  CASES, FINISHES, caseOf, FINISH_STEP, FORMS, ROW_NAME, STATE_VERSION, STEPS, bareLine, revive, apply, appraise, createGame, dayOf, daysToDry, fullyRead, itemOf, kindOf, kuraReady, letterOf, onShelf, orderOf, proofOf, readTrace, restKind, traceOf, workable, yoiyama, EXTRAS, HEIR, HEIR_PAST, HEIR_SAYS, heirAsks, furoSize, inFuro, restAfter,
  MEETS, TOO_SOON, canEnd, type Temper,
  type Deal, type Say, type Stone, type WalkId, type Command, type FinishId, type FormId, type GameEvent, type GameState, type Item, type Keep, type L, type Offer, type Order, type Page, type Phase, type Place, type Row, type Spot, type Truth, type ToolId, type Way, type ClientId, type Grace,
} from '../engine';
import { pack } from '../craft/codec';
import { toolsOf, type Session } from '../craft/session';
import { jot } from './hand';
import { say, t, tDays, yen } from './i18n';
import { SPOTS, stroller } from './scene/stroll';
import { openSession } from './scene/textures';
import { settings } from './settings';
import { rubStop, setHour, setScene, sfx } from './sound';

/** 朝の出先。弘法市と天神市の日は境内へ、ほかの日は寺町の道具屋へ */
export type Outing = 'kobo' | 'tenjin' | 'tera';
export type View = 'shop' | 'market' | 'bench' | 'shelf' | 'counter' | 'garden' | 'vault' | 'furo' | 'photo' | 'street' | 'letter' | 'walk';
/** 北野での立ち話。いまの一行と、まだ出ていない行 */
export interface Meeting { id: WalkId; /** いま見せている行 */ line: Say; rest: readonly Say[]; asked: number[]; /** 別れの一行まで来た */ over: boolean; /** 笑っている */ warm: boolean; /** まだ早い三光門 */ soon: boolean }
/** 金継ぎの話。導入と、初めての節目 */
export type TaleId = 'intro' | 'urushi' | 'keshiki' | 'yobi';
const TOLD = 'kura.tales';
export type Modal = 'settings' | 'pick' | 'cert' | 'guest' | 'evening' | 'ledger' | 'kura' | 'notes' | 'thanks' | 'letter' | 'yoiyama' | 'sandbox' | 'wipe' | 'early' | 'heir' | null;
export type Shot = 'turn' | 'drift' | 'macro';
export type Glow = 'warm' | 'cool' | 'rim';
export interface Toast { id: number; text: string; tone: 'plain' | 'good' | 'bad' }
const SAVE = 'kura.save';

/** 手応え。もう済んだ所 / この道具では落ちない / 的から外れている / 含みが切れた / 速すぎる / 破片がずれている / まだ冷たい / もう緩んだ / 応えがない / 何か挟まっている / 縁が崩れる / 窪みに届かない */
export type Feel = 'clean' | 'stuck' | 'off' | 'dry' | 'fast' | 'loose' | 'cold' | 'warm' | 'vain' | 'jam' | 'crumble' | 'dent' | 'thick' | 'sunk';
class Store {
  ready = false;
  progress = 0;
  mode: 'title' | 'play' | 'sandbox' = 'title';
  game: GameState | null = null;
  view: View = 'shop';
  modal: Modal = null;
  /** 流している金継ぎの話 */
  tale: TaleId | null = null; /** 語りの舞台が立っている。店は描かない */ lit = false; private then: (() => void) | null = null;
  /** 作業台の品 */
  item: Item | null = null;
  session: Session | null = null;
  tool: ToolId = 'brush';
  finish: FinishId | null = null;
  opening = false;
  /** 工程の進みとはみ出し。描画とは別に、ゆっくり更新する */
  meter = { p: 0, spill: 0, worn: 0, ink: 1, thick: 0 };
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
  thanks: { client: ClientId; line: L; fee: number; rep: number; bond: number; way: Way; secret: L | null; /** お代を負けたときの返事 */ grace?: L; /** 先代の茶碗を売ったときの内訳 */ heir?: number } | null = null;
  /** 乾く前に手を付けるか、尋ねている品 */
  early: Item | null = null;
  /** 今朝の便り */
  letter: { keep: Keep; place: Place } | null = null;
  /** 宵山の頁 */
  pages: Page[] = [];
  page = 0;
  photo: { form: FormId; seed: number; step: number; mask: string | null; finish: FinishId | null; trace: string | null; from: 'title' | 'play' | 'sandbox' } | null = null;
  shot: Shot = 'turn';
  /** 直す前と後の境。画面の左からの割合。null なら見比べない */
  split: number | null = null;
  glow: Glow = 'warm';
  /** 出かける・帰る間の暗転 */
  trip: 'out' | 'home' | 'sale' | 'vault' | 'walk' | null = null;
  hud = true;
  /** 北野。いまの話・声の届く人・石・たどった足あと・手綱 */
  meet: Meeting | null = null; nearby: WalkId | null = null; stone: { id: Stone['id']; n: number } | null = null; strolled: WalkId[] = []; rein: { x: number; y: number; dx: number; dy: number } | null = null; ring = 0; private hailed = false; /** 別れたあとに知らせる控え */ private jot: WalkId | null = null;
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

  get phase(): Phase { return this.view === 'walk' ? 'morning' : this.pages.length ? 'night' : this.mode === 'play' && this.game ? this.game.phase : this.mode === 'title' ? 'evening' : 'noon'; }
  get order(): Order | undefined { return this.item && this.game ? orderOf(this.game, this.item.order) : undefined; }
  get guest(): Order | undefined { return this.mode === 'play' ? this.game?.orders.find((o) => o.state === 'waiting') : undefined; }
  get lot(): Offer | undefined { return this.game?.offers.find((o) => o.id === this.offer); }
  get gear() { const u = this.mode === 'play' ? this.game?.upgrades ?? [] : []; return { brush: u.includes('brush'), fude: u.includes('fude') }; }
  /** いまの日。表紙では、雨の宵 */
  get today() { return dayOf(this.view === 'walk' && this.mode !== 'play' ? 2 : this.mode === 'play' && this.game ? this.game.day : this.mode === 'title' ? 4 : 6); }
  get dayNo() { return this.mode === 'play' && this.game ? this.game.day : this.mode === 'title' ? 9 : 6; }
  get outing(): Outing { return this.today.fair ?? 'tera'; }
  has(u: Parameters<GameState['upgrades']['includes']>[0]) { return this.mode === 'play' && !!this.game?.upgrades.includes(u); }

  /* ---- 保存 ---- */
  saved(): GameState | null { try { return revive(JSON.parse(localStorage.getItem(SAVE) ?? 'null'), STATE_VERSION); } catch { return null; } }
  private save() {
    const g = this.game; if (this.mode !== 'play' || !g) return;
    // 入りきらないときは、もう見せ終えた品の手跡から手放す
    const thin = (): GameState => ({ ...g, sent: g.sent.map((k) => ({ ...k, mask: null })), keeps: g.keeps.map((k) => (k.told && k.story !== 'byobu' ? { ...k, mask: null } : k)) });
    for (const make of [() => g, thin]) try { localStorage.setItem(SAVE, JSON.stringify(make())); return; } catch { /* 保存できなくても遊べる */ }
  }

  /* ---- 出入り ---- */
  private clear() { this.trip = null; this.modal = null; this.item = null; this.session = null; this.view = 'shop'; this.offer = null; this.loupe = false; this.photo = null; this.hud = true; this.finish = null; this.toasts = []; this.thanks = null; this.early = null; this.letter = null; this.pages = []; this.page = 0; rubStop(); }
  /** 空模様と囃子の遠さを、音に伝える */
  private air() { setHour(this.phase); setScene({ rain: this.today.weather === 'rain', day: this.dayNo, open: this.view === 'street' || this.view === 'market' || this.view === 'walk', fair: this.view === 'market' || this.view === 'walk' }); }
  start(seed: number, temper?: Temper) { this.clear(); this.mode = 'play'; this.game = createGame(seed, temper); this.taught.clear(); this.air(); this.save(); this.tell('intro', () => sfx.door()); this.poke(); }
  resume() {
    const s = this.saved(); if (!s) return;
    this.clear(); this.mode = 'play'; this.game = s; if (s.day > 1) ['market', 'guest', 'bench', 'work'].forEach((k) => this.taught.add(k));
    if (s.phase === 'evening') { this.visit = Math.max(0, s.visits.length - 1); this.modal = 'evening'; } if (kuraReady(s)) this.toYoiyama(); if (s.phase === 'night') this.modal = 'ledger'; if (s.phase === 'morning') this.post(); else if (!kuraReady(s)) this.view = s.phase === 'noon' ? 'shop' : s.phase === 'evening' ? 'shelf' : 'counter';
    this.air(); sfx.door(); this.poke();
  }
  toTitle() { this.stash(); this.clear(); this.mode = 'title'; this.game = null; this.air(); this.poke(); }
  practice() { this.clear(); this.mode = 'sandbox'; this.game = null; this.modal = 'sandbox'; this.air(); sfx.page(); this.poke(); }

  /* ---- 店の中 ---- */
  go(v: View) {
    if (v === this.view && !(v === 'counter' && this.guest)) return;
    if (FAR_VIEWS.has(v) || FAR_VIEWS.has(this.view)) { this.travel(v); return; }
    if (this.view === 'bench' && v !== 'bench') this.stash();
    this.view = v; this.modal = null; this.loupe = false; this.offer = null; this.chosen = null; sfx.walk();
    if (v === 'counter' && this.guest) this.modal = 'guest';
    if (v === 'shop' && this.mode === 'sandbox') this.modal = 'sandbox';
    this.poke();
  }
  /** 一つ手前へ。蔵で品に寄っていれば、まず棚の前まで下がる */
  back() { if (this.view === 'vault' && this.chosen !== null) { this.chosen = null; sfx.tap(); this.poke(); } else this.go(this.view === 'vault' ? 'shelf' : this.view === 'walk' && this.mode === 'play' ? 'market' : 'shop'); }
  /** 市や店の間へ行く、作業場へ戻る。暗くしてから場所を替え、描き終えてから明ける */
  private travel(v: View) {
    if (this.trip || ((v === 'market' || (v === 'walk' && this.mode === 'play')) && this.phase !== 'morning')) return; const trip = (this.trip = v === 'walk' ? 'walk' : v === 'market' ? 'out' : v === 'shelf' ? 'sale' : v === 'vault' ? 'vault' : 'home'); this.modal = null; this.loupe = false; if (trip === 'out') sfx.door(); else if (trip === 'vault') sfx.vault(); else sfx.walk(); this.poke();
    window.setTimeout(() => { if (this.trip !== trip) return; this.view = v; this.offer = null; this.chosen = null; this.leave(); if (v === 'walk') this.arrive(); if (v === 'shop' && this.mode === 'sandbox') this.modal = 'sandbox'; this.air(); if (trip === 'home') sfx.door(); this.poke(); this.reveal(trip); }, 620);
  }
  /* ---- 北野を歩く ---- */
  /** 着いた。店の控えがあれば、そこまでの足あとから続ける */
  private arrive() { stroller.reset(); this.strolled = this.mode === 'play' && this.game ? [...this.game.walked] : this.strolled; this.hailed = this.strolled.length > 0; }
  private leave() { this.meet = null; this.nearby = null; this.stone = null; this.rein = null; this.ring = 0; }
  /** 初めて着いたときの、帳面の頁を読んだか */
  get page0() { return this.view === 'walk' && !this.hailed; }
  hail() { this.hailed = true; sfx.page(); this.poke(); }
  come(id: WalkId | null) { this.nearby = id; if (id) sfx.hover(); this.poke(); }
  /** 近くの人の前まで行って、話す */
  approach() { const id = this.nearby; if (!id || this.meet) return; const [x, z] = SPOTS[id].stand; if (Math.hypot(stroller.x - x, stroller.z - z) < 1) this.meetUp(id); else stroller.walk(x, z, id); }
  meetUp(id: WalkId) { if (this.meet) return; this.hailed = true; const soon = id === 'hoshi' && !canEnd(this.strolled), [line, ...rest] = soon ? [TOO_SOON] : MEETS[id].open; this.stone = null; this.meet = { id, line: line!, rest, asked: [], over: soon, warm: false, soon }; stroller.stick = [0, 0]; stroller.path = []; sfx.page(); this.poke(); }
  /** 次の行へ。行が尽きて話が済んでいれば、別れる */
  onward() { const m = this.meet; if (!m) return; if (m.rest.length) { this.meet = { ...m, line: m.rest[0]!, rest: m.rest.slice(1) }; sfx.tap(); } else if (m.over) { this.part(); return; } else if (!MEETS[m.id].asks.length && !MEETS[m.id].stones) this.farewell(); this.poke(); }
  inquire(n: number) { const m = this.meet; if (!m) return; const [line, ...rest] = MEETS[m.id].asks[n]!.a; this.meet = { ...m, line: line!, rest, asked: [...m.asked, n] }; sfx.tap(); this.poke(); }
  /** 石を一つ、口に乗せてみる */
  place(id: Stone['id']) { const m = this.meet; if (!m) return; const s = MEETS[m.id].stones!.find((q) => q.id === id)!; this.stone = { id, n: (this.stone?.n ?? 0) + 1 }; this.meet = { ...m, line: { text: s.line }, rest: [], asked: s.stays ? m.asked : [...m.asked, MEETS[m.id].stones!.indexOf(s)] }; if (s.stays) window.setTimeout(() => { sfx.peg(); if (this.meet?.id === m.id) { this.farewell(); this.poke(); } }, settings().motion ? 1500 : 400); else window.setTimeout(() => sfx.clink(0.6), settings().motion ? 1600 : 200); sfx.pick(); this.poke(); }
  /** 別れの一行。足あとが一つ増える */
  farewell() { const m = this.meet; if (!m || m.over) return; this.meet = { ...m, line: MEETS[m.id].end, rest: [], over: true, warm: true }; if (m.id === 'densha') sfx.tram(); if (!this.strolled.includes(m.id)) { this.strolled = [...this.strolled, m.id]; if (this.mode === 'play') this.send({ c: 'walk', id: m.id }); sfx.full(); this.jot = m.id; } this.poke(); }
  part() { const done = this.meet?.id === 'hoshi' && !this.meet.soon; this.meet = null; this.stone = null; sfx.page(); if (this.jot) { this.toast(`${t('walkNote')}　${say(MEETS[this.jot].note)}`, 'good'); this.jot = null; } this.poke(); if (done) this.go('shop'); }
  passRing() { this.ring = 1; sfx.ring(); this.toast(t('walkRing'), 'plain'); }
  /** 新しい場所を描き終えてから、幕を上げる */
  private reveal(trip: NonNullable<Store['trip']>) { this.trip = trip; requestAnimationFrame(() => requestAnimationFrame(() => window.setTimeout(() => { if (this.trip === trip) { this.trip = null; this.poke(); } }, 700))); }
  /** 時が移って、その場で場所が替わる */
  private cut(v: View) { const far = FAR_VIEWS.has(v) || FAR_VIEWS.has(this.view); if (far && v !== this.view) this.reveal(v === 'shelf' ? 'sale' : 'home'); this.view = v; }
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
      case 'haggled': { const o = this.lot, soft = o?.talk === 'soft'; if (e.won) sfx.soroban(); else sfx.no(); this.toast(e.won ? `${t(soft ? 'hagSoft' : 'hagWon')}　${yen(e.price)}` : t('hagLost'), e.won ? 'good' : 'bad'); if (o && !soft) jot({ k: 'claim', day: this.game!.day, eyes: o.seen.includes('origin') && o.tried.includes('origin') ? 2 : 1, won: e.won }); break; }
      case 'dealt': if (e.won) sfx.pay(); else sfx.no(); break;
      case 'raised': sfx.soroban(); break;
      case 'paid': sfx.pay(); this.toast(t(e.clear ? 'paidAll' : 'paidOne'), 'good'); break;
      case 'pawned': sfx.soroban(); this.toast(`${t('pawnGot')}　${yen(e.yen)}`); break;
      case 'finished': { const i = itemOf(this.game!, e.item), r = i?.result; if (!i || !r || i.home) break; const o = orderOf(this.game!, i.order); jot({ k: 'work', day: this.game!.day, form: i.form, finish: r.finish, clean: r.clean, precise: r.precise, patina: r.patina, insight: r.insight, total: r.total, grade: r.grade, vow: o?.vow ?? null, rush: !!o?.rush }); break; }
      case 'bought': sfx.pay(); break;
      case 'delivered': { sfx.pay(); const o = this.game!.orders.find((x) => x.id === e.order)!; this.thanks = { client: o.client, line: e.line, fee: e.fee, rep: e.rep, bond: e.bond, way: e.way, secret: null, ...(e.grace ? { grace: e.grace } : {}) }; break; }
      case 'gift': sfx.peg(); this.toast(t('giftGot'), 'good'); break;
      case 'heired': if (e.as === 'buy') sfx.pay(); else if (e.as === 'keep') this.toast(t('heirKept'), 'good'); else if (e.as === 'show') { sfx.vault(); this.toast(t('heirShown'), 'good'); } break;
      case 'tested': this.sound(e.row); break;
      case 'stored': sfx.vault(); this.toast(t('vaultIn').replace('{n}', String(e.count)), 'good'); break;
      case 'rest': { const i = itemOf(this.game!, e.item); if (i) this.toast(t('dried').replace('{p}', say(FORMS[i.form].label)), 'good'); break; }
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
  private post() { const k = letterOf(this.game!); if (!k) { this.callHeir(); return; } this.letter = { keep: k, place: CASES[k.story].place }; this.view = 'letter'; this.modal = 'letter'; }
  readLetter() { const k = this.letter; if (!k) return; this.send({ c: 'told', story: k.keep.story }); this.letter = null; this.modal = null; this.view = 'shop'; sfx.page(); this.callHeir(); this.poke(); }
  private toYoiyama() { const g = this.game!; this.pages = yoiyama(g); this.page = 0; this.view = 'street'; this.modal = 'yoiyama'; this.air(); }
  turnPage() { sfx.page(); if (this.page < this.pages.length - 1) { this.page++; this.view = this.pages[this.page]!.scene === 'shop' ? 'counter' : 'street'; this.air(); this.poke(); } else { this.view = 'street'; this.modal = 'kura'; this.poke(); } }
  /** 七月を締めくくり、夜の勘定へ */
  closeJuly() { this.send({ c: 'openKura' }); this.next(); }
  /** 言い値に返事をする */
  answerBid(how: Deal) { const n = this.visit; if (!this.send({ c: 'bargain', visit: n, how })) return; const v = this.game!.visits[n]; if (v && (v.bought || v.left)) jot({ k: 'deal', day: this.game!.day, how, step: v.step, won: v.bought }); this.poke(); }
  private welcome() { sfx.guest(); if (this.game!.visits[this.visit]?.bought) window.setTimeout(() => { if (this.game?.phase === 'evening') sfx.pay(); }, 1900); }
  /** 次の客を呼ぶ。もう誰も来なければ、今夕のまとめへ */
  nextVisit() { const g = this.game!, was = g.visits.length, tier = (id: number) => itemOf(g, id)?.shelf?.tier; if (!this.send({ c: 'guest' })) return; const now = this.game!.visits; if (now.length > was) { this.visit = was; const v = now[was]!, k = tier(v.item); if (k) jot({ k: 'sale', day: this.game!.day, tier: k, sold: v.bought }); this.welcome(); } else { this.visit = was; sfx.page(); } this.poke(); }

  /* ---- 古物市 ---- */
  private tired = false;
  look(id: number | null) { this.offer = id; this.tired = false; this.loupe = false; if (id !== null) { sfx.pick(); this.teach('market'); } this.poke(); }
  toggleLoupe() { this.loupe = !this.loupe; sfx.pick(); this.poke(); }
  /** ルーペが跡を捉えた。市では目を一つ使う。目が尽きていたら、一度だけ断る */
  spot(what: Spot): boolean { if (this.offer !== null) { if (this.game && this.game.eyes <= 0) { if (!this.tired) { this.tired = true; sfx.no(); this.toast(t('eyesOut'), 'bad'); } return false; } return this.send({ c: 'find', offer: this.offer, what }); } if (this.item && this.mode === 'play') this.send({ c: 'discover', item: this.item.id, what }); else if (what !== 'mark') { if (this.item && !this.item.seen.includes(what)) { this.item = { ...this.item, seen: [...this.item.seen, what] }; this.react({ t: 'found', form: this.item.form, what }); this.poke(); } } else if (this.item && this.item.mark && !this.item.found) { this.item = { ...this.item, found: true }; this.react({ t: 'found', form: this.item.form, what: 'mark' }); this.poke(); } return true; }

  /** 手や耳や水で試す。市では、手に取るだけ */
  test(row: Row) { if (this.offer !== null) { this.send({ c: 'test', offer: this.offer, row }); return; } const i = this.item; if (!i) return; if (this.mode === 'play') this.send({ c: 'test', item: i.id, row }); else if (!i.tried.includes(row)) { this.item = { ...i, tried: [...i.tried, row] }; this.sound(row); } this.poke(); }
  /** 試した応えを、音で返す。鈍いか澄んでいるかは、帳面の文と揃える */
  private sound(row: Row) { const r = this.offer !== null ? this.lot : this.item; if (!r) return; const k = kindOf(r.form), how = proofOf(row, r.truth, r.seed).test; if (row === 'cause' && k !== 'scroll' && k !== 'screen') sfx.knock(k, how); else if (row === 'past' && (k === 'ceramic' || k === 'metal')) sfx.drop(); else if (row === 'past') sfx.mist(); else if (k === 'scroll' || k === 'screen') sfx.page(); else sfx.pick(); }
  /** 前の漆の継ぎを、残すか外すか */
  settle(as: 'keep' | 'redo') { const i = this.item; if (!i) return; if (this.mode === 'play') { if (!this.send({ c: 'old', item: i.id, as })) return; } else this.item = { ...i, old: as }; sfx.pick(); this.reroute(); this.poke(); }
  get deciding(): boolean { return !!this.session && this.session.now === 'fit' && this.item?.read.past === 'urushi' && !this.item.old && kindOf(this.item.form) === 'ceramic'; }
  /** 帳面が変わり、手順が変わったら、台の上の品にも伝える */
  private reroute() { const s = this.session, i = this.item; if (!s || !i || i.result) return; const was = s.now; s.retrace(readTrace(traceOf(i))); if (s.now !== was) this.enter(); else this.meter = { ...this.meter, p: s.progress() }; }
  /** 効くはずのない手を当てた。跡が残る */
  spoil() { const i = this.item, s = this.session?.now; if (!i || !s || i.vain) return; if (this.mode === 'play') this.send({ c: 'touch', item: i.id, step: s }); else this.item = { ...i, vain: true }; }
  /** 見立てを書く */
  read(row: Row, as: Truth[Row]) { const i = this.item; if (!i) return; if (this.mode === 'play') this.send({ c: 'read', item: i.id, row, as }); else this.item = { ...i, read: { ...i.read, [row]: as }, old: row === 'past' && as !== 'urushi' ? null : i.old }; sfx.page(); this.reroute(); this.poke(); }
  /** その客に、前に納めたことがあるか */
  knows(c: ClientId) { return !!this.game?.orders.some((o) => o.client === c && o.state === 'done'); }

  /* ---- 作業台 ---- */
  async work(it: Item) {
    if (this.opening) return;
    if (this.mode === 'play' && it.step === 0 && this.game!.hands <= 0) { sfx.no(); this.toast(t('noHands'), 'bad'); return; }
    if (it.dry !== null && this.early?.id !== it.id) { this.early = it; this.open('early'); return; }
    this.early = null; this.opening = true; this.item = it; this.session = null; this.modal = null; this.view = 'bench'; this.finish = it.finish; sfx.walk(); this.poke();
    const ses = await openSession(it.form, it.seed, it.step, it.mask, traceOf(it));
    this.opening = false; if (this.item?.id !== it.id) return;
    this.session = ses; this.enter(); this.poke();
  }
  /** 乾きを待たずに進める */
  hurry() { const i = this.early; if (i) void this.work(i); }
  try(form: FormId) { const seed = 1 + Math.floor(Math.random() * 9000); void this.work({ id: -seed, form, seed, name: seed % 3, mark: true, found: false, truth: { origin: (['true', 'copy', 'fake'] as const)[seed % 3]!, cause: (['blow', 'fire', 'time'] as const)[seed % 4 % 3]!, past: (['none', 'urushi', 'glue'] as const)[seed % 5 % 3]! }, seen: [], tried: [], rare: false, frail: 'plain', read: {}, did: [], old: null, dry: null, soft: false, vain: false, home: false, worn: null, cap: null, order: null, cost: 0, step: 0, marks: {}, finish: null, mask: null, result: null, shelf: null }); }
  private enter() { const s = this.session!; this.tool = this.kit[0] ?? 'loupe'; this.loupe = false; this.feel = null; this.meter = { p: s.progress(), spill: 0, worn: 0, ink: 1, thick: 0 };
    // 漆を引いてから断らない。始める前に、漆風呂の空きを伝える
    if (this.mode === 'play' && this.game && this.item && s.now && restAfter(s.now, this.finish) === 'urushi' && inFuro(this.game).filter((q) => q.id !== this.item!.id).length >= furoSize(this.game)) this.toast(t('furoFull'), 'bad');
  }
  /** いまの工程で使う道具 */
  get kit(): readonly ToolId[] { const s = this.session; return s?.now ? toolsOf(s.now, s.kind, s.trace) : []; }
  hold(tool: ToolId) {
    if (tool === 'loupe') { this.toggleLoupe(); return; }
    this.loupe = false;
    if (this.kit.includes(tool)) { this.tool = tool; this.feel = null; sfx.pick(); } else sfx.no(); this.poke();
  }
  /** 仕上げを選ぶ必要があるか */
  get choosing(): boolean { return !!this.session && !!this.item && this.session.now === FINISH_STEP[kindOf(this.item.form)] && !this.finish; }
  choose(f: FinishId) { this.finish = f; sfx.glint(); this.poke(); }
  get finishes() { return this.item ? FINISHES[kindOf(this.item.form)] : []; }
  measure() { const s = this.session; if (!s) return; const p = s.progress(), j = s.judge(), was = this.meter.p; if (p >= 0.985 && was < 0.985 && s.now !== 'fit' && s.now !== 'jiku') sfx.full(); this.meter = { ink: s.ink, p, thick: s.now === 'urushi' ? s.thick() : 0, spill: LINES.has(s.now!) ? s.spill() : 0, worn: LINES.has(s.now!) ? 0 : 100 - j.patina }; this.poke(); }
  private stash() { rubStop(); const s = this.session, i = this.item; if (this.mode === 'play' && s && i && !i.result && s.version > 0 && this.game?.phase === 'noon' && workable(this.game).some((w) => w.id === i.id)) this.send({ c: 'stash', item: i.id, mask: pack(s.mask) }); }
  /** 画面を離れるときの控え。作業は続けられる */
  hide() { this.stash(); }
  /** 次へ進むのに要る進み。組む工程は、すべて嵌まるまで進めない */
  get enough() { const n = this.session?.now; return n === 'fit' || n === 'jiku' ? 1 : 0.5; }
  advance() {
    const s = this.session, i = this.item; if (!s || !i || !s.now || this.resting || this.meter.p < this.enough) return;
    const step = s.now, marks = s.judge(), finish = this.finish ?? undefined;
    // 進められないときは、品に手を付ける前に断る。漆風呂がいっぱい、など
    if (this.mode === 'play') { const no = apply(this.game!, { c: 'work', item: i.id, step, marks, finish, mask: '' }).error; if (no) { sfx.no(); this.toast(say(no), 'bad'); return; } }
    const mask = s.close(bareLine(this.finish)); rubStop(); sfx.done(); this.burst++;
    if (this.mode === 'play') { if (!this.send({ c: 'work', item: i.id, step, marks, finish, mask })) return; }
    else {
      const n: Item = { ...i, marks: { ...i.marks, [step]: marks }, mask, step: s.step, did: EXTRAS.has(step) ? [...i.did, step] : i.did, finish: this.finish };
      if (n.step >= STEPS[kindOf(n.form)].length) n.result = appraise(n, this.finish!, { want: null, weigh: null, richGold: false });
      this.item = n;
    }
    if (this.item?.home) { const id = this.item.id; window.setTimeout(() => { if (this.item?.id === id && this.item.result) this.deliver(); }, 1500); }
    else if (this.item && this.item.dry !== null) this.lay(step === 'fit' && kindOf(i.form) === 'ceramic');
    else if (this.item?.result) { const g = this.item.result.grade; const id = this.item.id, show = () => { if (this.item?.id !== id || !this.item.result) return; this.modal = 'cert'; sfx.cert(g === 'S'); this.poke(); }, f = this.item.result.finish; window.setTimeout(() => { if (this.item?.id !== id) return; if (kindOf(this.item.form) !== 'ceramic') show(); else if (f === 'yobi') this.tell('yobi', show); else if (f === 'gold') this.tell('keshiki', show); else show(); }, 1500); } else { this.enter(); if (step === 'fit' && kindOf(i.form) === 'ceramic') this.tell('urushi', () => undefined); }
    this.poke();
  }
  /** 漆を引いた品は漆風呂へ、糊を引いた紙は仮張りへ。店へ戻って、乾くのを待つ */
  private lay(tale: boolean) {
    const i = this.item!, days = daysToDry(i, this.game!.day), go = () => { if (this.item?.id !== i.id) return; this.putAway('shop'); sfx.peg(); this.toast(tDays(restKind(i.form) === 'urushi' ? 'dryIn' : 'dryIn2', days), 'good'); };
    this.resting = true; window.setTimeout(() => { this.resting = false; if (this.item?.id !== i.id) return; if (tale) this.tell('urushi', go); else go(); }, 1500);
  }
  /** 乾かしに移すまでの間。手元の札を隠す */
  resting = false;
  /** 初めての節目なら話を挟み、終えてから続ける。聞いた話は、店を替えても繰り返さない */
  private told(): string[] { try { return JSON.parse(localStorage.getItem(TOLD) ?? '[]') as string[]; } catch { return []; /* 初めてとみなす */ } }
  /** まだ聞いていない話か */
  untold(id: TaleId) { return !this.told().includes(id); }
  private tell(id: TaleId, then: () => void) {
    const told = this.told(); if (told.includes(id)) { then(); return; } try { localStorage.setItem(TOLD, JSON.stringify([...told, id])); } catch { /* 覚えられなくても遊べる */ }
    this.tale = id; this.then = then; this.poke();
  }
  /** 表紙から、もう一度見る */
  retell() { this.tale = 'intro'; this.then = null; sfx.page(); this.poke(); }
  endTale() { const f = this.then; this.tale = null; this.then = null; f?.(); this.poke(); }
  /** 直した品を台から下ろす */
  private putAway(v: View) { this.modal = null; this.item = null; this.session = null; this.cut(v); this.poke(); }
  deliver(grace: Grace = 'full') { this.handOver({ c: 'deliver', order: this.order?.id ?? -1, grace }); }
  /** 蔵持が、先代の茶碗の話を持ってくる */
  heirAgain = false; private heirFrom = -1;
  private callHeir() { const g = this.game; if (!g || !heirAsks(g)) return; this.heirAgain = this.heirFrom === g.seed; this.heirFrom = g.seed; this.view = 'counter'; this.modal = 'heir'; sfx.guest(); this.poke(); }
  answerHeir(as: 'buy' | 'pass' | 'wait') { if (as !== 'wait' && !this.send({ c: 'heir', as })) return; this.modal = null; this.view = 'shop'; if (as !== 'buy') sfx.page(); this.poke(); }
  /** 上がり口に置いて見せる、先代の茶碗。話のときは割れたまま、売るときと宵山の夜は直した姿 */
  get bowl() { const h = this.game?.heir; if (this.modal === 'heir') return { form: HEIR.form, seed: HEIR.seed, step: 0, mask: null, finish: null, trace: traceOf({ form: HEIR.form, truth: HEIR_PAST, did: [], read: {}, old: null, step: 0 }) }; return h?.look && (this.thanks?.heir !== undefined || (this.modal === 'yoiyama' && this.pages[this.page]?.bowl)) ? h.look : null; }
  /** 直した茶碗の行き先 */
  settleHeir(as: 'sell' | 'keep' | 'show') {
    const r = this.item?.result; if (!r || !this.send({ c: 'heir', as })) return; this.putAway(as === 'sell' ? 'counter' : 'shop');
    if (as === 'sell') { sfx.pay(); const fine = r.grade === 'S' || r.grade === 'A'; this.thanks = { client: 'kuramochi', line: fine ? HEIR_SAYS.sold : HEIR_SAYS.poor, fee: 0, rep: 0, bond: fine ? 1 : 0, way: r.finish, secret: null, heir: r.value }; this.modal = 'thanks'; } this.poke();
  }
  /** 直さずに返す */
  giveBack() { this.stash(); this.handOver({ c: 'leave', order: this.order?.id ?? -1 }); }
  private handOver(c: Command) {
    const o = this.order, i = this.item; if (!o || !i) return;
    // 見立てが三つとも当たっていたら、客が続きを話す
    const secret = o.story && fullyRead(i) ? caseOf(this.game!.keeps, o.story).secret : null; if (!this.send(c)) return;
    this.putAway('counter'); if (this.thanks) this.thanks.secret = secret; this.modal = 'thanks'; this.poke();
  }
  endThanks() { this.thanks = null; this.modal = null; this.view = 'shop'; sfx.page(); this.poke(); }
  /** 帰ってきた品を、預かるか、そのまま返すか */
  greet(as: 'care' | 'leave') {
    const o = this.guest; if (!o || !this.send({ c: 'greet', order: o.id, as })) return; if (this.thanks) { this.modal = 'thanks'; this.view = 'counter'; } else { sfx.peg(); this.view = this.guest ? 'counter' : 'shop'; this.modal = this.guest ? 'guest' : null; } this.poke();
  }
  /** 売らずに、蔵へ */
  keepIn(id: number) { if (this.send({ c: 'store', item: id })) { this.chosen = null; this.poke(); } }
  toShelf() { this.putAway('shelf'); sfx.walk(); }
  putDown() { this.putAway('shop'); if (this.mode === 'sandbox') this.modal = 'sandbox'; sfx.page(); this.poke(); }

  /* ---- 撮影 ---- */
  shoot(p: Pick<Item, 'form' | 'seed' | 'step' | 'mask' | 'finish'> & { trace?: string | null } | null, compare = false, back: View | null = null) {
    const pick = p ?? (this.game ? onShelf(this.game)[0] ?? null : null) ?? SAMPLE('raku');
    this.photo = { form: pick.form, seed: pick.seed, step: pick.step, mask: pick.mask, finish: pick.finish, trace: p && 'truth' in p ? traceOf(p as Item) : p?.trace ?? (p ? null : this.game && onShelf(this.game)[0] ? traceOf(onShelf(this.game)[0]!) : null), from: this.mode }; this.backTo = back; this.view = 'photo'; this.modal = null; this.hud = true; this.shot = 'turn'; this.split = compare ? 0.5 : null; sfx.shutter(); this.poke();
  }
  /** 撮影台から戻る先 */
  private backTo: View | null = null;
  sample(form: FormId) { if (!this.photo) return; const s = SAMPLE(form); this.photo = { ...s, trace: null, from: this.photo.from }; sfx.tap(); this.poke(); }
  dress(f: FinishId) { if (this.photo) { this.photo = { ...this.photo, finish: f }; sfx.glint(); this.poke(); } }
  endShoot() { const from = this.photo?.from; this.photo = null; this.hud = true; this.view = this.session ? 'bench' : 'shop'; if (from === 'sandbox' && !this.session) this.modal = 'sandbox'; if (this.item?.result) this.modal = 'cert'; if (this.backTo) { this.view = this.backTo; this.modal = this.backTo === 'counter' && this.guest ? 'guest' : null; this.backTo = null; } sfx.page(); this.poke(); }
  compare() { this.split = this.split === null ? 0.5 : null; sfx.tap(); this.poke(); }
  slide(k: number) { if (this.split === null) return; const v = Math.min(0.94, Math.max(0.06, k)); if (Math.floor(v * 24) !== Math.floor(this.split * 24)) sfx.graze(); this.split = v; this.poke(); }
  toggleHud() { this.hud = !this.hud; this.poke(); }
}
/** 作業場から離れた、別の場所 */
const FAR_VIEWS: ReadonlySet<View> = new Set(['market', 'shelf', 'vault', 'walk']);
/** はみ出しを測る工程 */
const LINES = new Set<string>(['sabi', 'urushi', 'makie', 'lining', 'haku', 'tome', 'koku']);
/** 撮影用の、仕上がった見本。マスクの代わりに step で「完成」を知らせる */
export const SAMPLE = (form: FormId) => ({ form, seed: 42, step: STEPS[kindOf(form)].length, mask: null as string | null, finish: FORMS[form].suits });

export const store = new Store();
export function useStore() { useSyncExternalStore(store.subscribe, store.snapshot); return store; }
/** 必要な値だけを見張る。変わらなければ描き直さない（返す値は数・文字・同じ参照に限る） */
export const useSel = <T,>(f: (s: Store) => T): T => useSyncExternalStore(store.subscribe, () => f(store));
export const calm = () => !settings().motion;
