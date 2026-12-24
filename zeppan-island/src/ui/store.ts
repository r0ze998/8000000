/** 画面の状態。engine の結果を受け取り、出来事を1つずつ見せる順番を管理する。ルールは持たない */
import { useSyncExternalStore } from 'react';
import {
  CARDS, SPELLS, STATE_VERSION, apply, createGame, nameOf,
  type ActorId, type Battle, type Command, type GameEvent, type GameState, type LocId, type NpcId, type OriginId, type SpellId, type Tone,
} from '../engine';
import { settings } from './settings';
import { sfx } from './sound';

export type View = 'map' | 'book' | 'market' | 'people' | 'log';
export type Modal = { m: 'card'; card: number } | { m: 'spell'; spell: SpellId } | { m: 'help' } | { m: 'settings' } | { m: 'quit' } | null;

export type Fx =
  | { f: 'obtain'; card: number; how: string }
  | { f: 'cut'; glyph: string; title: string; text: string; tone: 'shu' | 'ai' | 'sumi'; face?: ActorId }
  | { f: 'deplete'; card: number }
  | { f: 'boom'; text: string }
  | { f: 'open' }
  | { f: 'clash'; battle: Battle; over: 'win' | 'lose' | null };
type Step = { line: string; tone: Tone } | { fx: Fx } | { hurt: true };
export interface Line { id: number; text: string; tone: Tone }

const SAVE = 'zeppan.save';
const DURATION: Record<Fx['f'], number> = { obtain: 2100, cut: 1350, deplete: 1300, boom: 1000, open: 700, clash: 1750 };
/** 札がぶつかる瞬間。CSS の衝突の動きと揃える */
const IMPACT = 460;

class Store {
  game: GameState | null = null;
  view: View = 'map';
  /** 地図で見ている拠点 */
  sel: LocId | null = null;
  modal: Modal = null;
  fx: Fx | null = null;
  toasts: Line[] = [];
  /** 夜のあいだに流れた知らせ。null なら夜の画面は出ていない */
  night: Line[] | null = null;
  shaking = false;
  /** 直前に収まった札。バインダーで光らせる */
  fresh: number | null = null;

  private steps: Step[] = [];
  private timer = 0;
  private hitTimer = 0;
  private busy = false;
  private n = 1;
  private version = 0;
  private subs = new Set<() => void>();

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.version;
  /** 舞台の準備が済んだことなど、局面以外の変化を画面に伝える */
  poke() { this.emit(); }
  look(l: LocId) { if (l !== this.sel) sfx.tap(); this.sel = l; this.emit(); }
  private emit() { this.version++; this.subs.forEach((f) => f()); }

  get playing() { return this.busy || this.steps.length > 0; }
  /** いま見せる勝負。ぶつかり合いの最中は、その瞬間の局面を返す */
  get fight(): { b: Battle; stage: 'open' | 'clash' | 'wait'; over: 'win' | 'lose' | null } | null {
    const fx = this.fx;
    if (fx?.f === 'clash') return { b: fx.battle, stage: 'clash', over: fx.over };
    const b = this.game?.battle;
    return b && (fx?.f === 'open' || !this.playing) ? { b, stage: fx ? 'open' : 'wait', over: null } : null;
  }

  saved(): GameState | null {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as GameState | null;
      return s && s.version === STATE_VERSION && s.phase !== 'over' ? s : null;
    } catch { return null; }
  }
  private save() {
    try { if (this.game) localStorage.setItem(SAVE, JSON.stringify(this.game)); } catch { /* 保存できなくても遊べる */ }
  }
  private reset() {
    clearTimeout(this.timer); clearTimeout(this.hitTimer);
    this.steps = []; this.busy = false; this.fx = null; this.toasts = []; this.night = null; this.modal = null; this.view = 'map'; this.fresh = null;
  }
  start(origin: OriginId, seed: number) { this.reset(); this.game = createGame(seed, origin); this.sel = this.game.actors.you.loc; this.save(); sfx.page(); this.emit(); }
  resume() {
    this.reset(); this.game = this.saved(); this.sel = this.game?.visit?.loc ?? this.game?.actors.you.loc ?? null;
    if (this.game?.phase === 'night') this.night = [];
    sfx.page(); this.emit();
  }
  toTitle() { this.reset(); this.game = null; this.emit(); }

  go(view: View) { if (view !== this.view) sfx.page(); this.view = view; this.emit(); }
  open(modal: Modal) { this.modal = modal; if (modal) sfx.tap(); this.emit(); }
  toast(text: string, tone: Tone = 'plain') {
    const id = this.n++;
    this.toasts = [...this.toasts.slice(-3), { id, text, tone }];
    window.setTimeout(() => { this.toasts = this.toasts.filter((t) => t.id !== id); this.emit(); }, 4200);
  }

  send = (cmd: Command): boolean => {
    if (!this.game) return false;
    const r = apply(this.game, cmd);
    if (r.error) { sfx.no(); this.toast(r.error, 'bad'); this.emit(); return false; }
    this.game = r.state;
    this.save();
    if (cmd.c === 'endDay') { this.night = []; this.modal = null; sfx.dusk(); }
    if (['buy', 'sell', 'buySpell', 'hiloCash'].includes(cmd.c)) sfx.coin(); else if (cmd.c === 'visit') sfx.walk(); else if (cmd.c !== 'play') sfx.tap();
    if (cmd.c === 'visit') this.view = cmd.loc === 'market' ? 'market' : 'map';
    if (cmd.c === 'cast' && cmd.spell === 'MAGNET') this.view = 'map';
    if (cmd.c === 'visit' || cmd.c === 'cast') this.sel = r.state.visit?.loc ?? this.sel;
    this.steps.push(...r.events.flatMap(toSteps));
    this.emit();
    this.pump();
    return true;
  };

  /** 夜明けの頁を閉じる */
  wake() { this.night = null; this.view = 'map'; this.sel = this.game?.actors.you.loc ?? null; sfx.page(); this.emit(); }
  /** 演出を1つ送る */
  skip = () => { if (!this.busy) return; clearTimeout(this.timer); clearTimeout(this.hitTimer); this.finishStep(); };
  /** 残りの演出をすべて送る */
  skipAll = () => {
    clearTimeout(this.timer); clearTimeout(this.hitTimer);
    this.fx = null; this.busy = false; this.shaking = false;
    for (const s of this.steps) if ('line' in s) this.addLine(s);
    this.steps = [];
    this.emit();
  };

  private addLine(s: { line: string; tone: Tone }) {
    if (this.night) this.night = [...this.night, { id: this.n++, text: s.line, tone: s.tone }];
    else this.toast(s.line, s.tone);
  }
  private finishStep() { this.fx = null; this.shaking = false; this.busy = false; this.emit(); this.pump(); }
  private pump() {
    if (this.busy) return;
    const s = this.steps.shift();
    if (!s) { this.emit(); return; }
    this.busy = true;
    const calm = !settings().motion;
    let ms = 0;
    if ('line' in s) { this.addLine(s); ms = this.night ? 620 : 0; }
    else if ('hurt' in s) { this.shaking = !calm; sfx.hit(); ms = 260; }
    else {
      this.fx = s.fx;
      ms = DURATION[s.fx.f];
      if (s.fx.f === 'obtain') { sfx.get(); this.fresh = s.fx.card; }
      if (s.fx.f === 'deplete') sfx.deplete();
      if (s.fx.f === 'open') sfx.challenge();
      if (s.fx.f === 'clash') {
        const { battle: { last }, over } = s.fx, c = last!;
        if (over) ms += 900;
        sfx.draw();
        this.hitTimer = window.setTimeout(() => {
          sfx.clash(c.damage, c.hit === 'you');
          if (c.hit && c.damage) this.shaking = !calm;
          if (over) this.hitTimer = window.setTimeout(() => (over === 'win' ? sfx.win() : sfx.deplete()), 620);
          this.emit();
        }, calm ? 0 : IMPACT);
      }
      if (s.fx.f === 'boom') { sfx.boom(); this.shaking = !calm; }
      if (s.fx.f === 'cut') ({ 聖: sfx.ward, 反: sfx.ward, 鐘: sfx.bell, 綴: sfx.bell, 火: sfx.fuse } as Record<string, () => void>)[s.fx.glyph]?.() ?? sfx.slash();
    }
    this.emit();
    this.timer = window.setTimeout(() => this.finishStep(), ms);
  }
}

const GLYPH: Record<SpellId, string> = { LIST: '覧', PEEK: '視', MAGNET: '磁', STEAL: '奪', FAKE: '偽', DUMP: '放', WARD: '聖', COUNTER: '反' };
function toSteps(e: GameEvent): Step[] {
  switch (e.t) {
    case 'log': return [{ line: e.text, tone: e.tone }];
    case 'obtain': return [{ fx: { f: 'obtain', card: e.card, how: e.how } }];
    case 'spell': return [{ fx: { f: 'cut', glyph: GLYPH[e.spell], title: SPELLS[e.spell].name, text: e.text, tone: e.by === 'you' ? 'ai' : 'shu', face: e.by === 'you' ? e.target : e.by } }];
    case 'battle': return [{ fx: { f: 'open' } }];
    case 'clash': return [{ fx: { f: 'clash', battle: e.battle, over: e.over } }];
    case 'useCard': return [{ fx: { f: 'cut', glyph: '還', title: CARDS[e.card]!.name, text: e.text, tone: 'ai' } }];
    case 'depleted': return [{ fx: { f: 'deplete', card: e.card } }];
    case 'alarm': return [{ fx: { f: 'cut', glyph: '鐘', title: '警鐘', text: e.actor === 'you' ? 'あなたが8種に達した。もう誰もが敵だ。' : `${nameOf(e.actor)}が8種に達した。止めなければ終わる。`, tone: 'shu', face: e.actor } }];
    case 'binding': return [{ fx: { f: 'cut', glyph: '綴', title: '製本の夜', text: e.actor === 'you' ? '10種が揃った。夜を越えろ。' : `${nameOf(e.actor)}が10種を揃えた。次の夜が最後になる。`, tone: 'shu', face: e.actor } }];
    case 'bindingBroken': return [{ fx: { f: 'cut', glyph: '破', title: '製本、破れる', text: `${nameOf(e.actor)}の10種が欠けた。`, tone: e.actor === 'you' ? 'shu' : 'ai', face: e.actor } }];
    case 'bomb': return [{ fx: { f: 'cut', glyph: '火', title: `導火、残り${e.fuse}日`, text: `要求は${CARDS[e.demand]!.name}。渡すか、消すか、討つか。`, tone: 'shu', face: e.by } }];
    case 'explode': return [{ fx: { f: 'boom', text: e.actor === 'you' ? 'あなたの導火が尽きた' : `${nameOf(e.actor)}の導火が尽きた` } }];
    case 'betray': return [{ fx: { f: 'cut', glyph: '裏', title: '裏切り', text: `${nameOf(e.by)}が盟約を破った。`, tone: 'shu', face: e.by } }];
    case 'death': return e.actor === 'you' ? [] : [{ fx: { f: 'cut', glyph: '落', title: '脱落', text: `${nameOf(e.actor)}が島から消えた。札は版に還る。`, tone: 'sumi', face: e.actor } }];
    case 'damage': return [{ hurt: true }];
    default: return [];
  }
}

export const store = new Store();
export function useStore() { useSyncExternalStore(store.subscribe, store.snapshot); return store; }
export type { NpcId };
