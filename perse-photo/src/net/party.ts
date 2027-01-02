// 部屋。主は世界を持って配り、客は操作を送る。席が空けば友達役が入り、だれかが来ればその席に座る。

import { PEOPLE, WHO, World, type GameEvent, type Input, type Place, type View, type Who } from '../engine';
import { Link } from './link';
import { Mirror } from './mirror';
import { RoomError, type Signal } from './signal';
import { VERSION, cleanAct, cleanName, isWho, packInputs, packView, readInputs, readView, type Act, type Down, type Seat, type Up } from './wire';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (v) => LETTERS[v % LETTERS.length]).join('');
/** 続けて切れる間隔（刻み）と、溜めておく操作の数 */
const PACE = 15, QUEUE = 8;

export interface Start { world: World | Mirror; seconds: number; score?: Record<Who, number>; lost?: Record<Who, number>; late: boolean }

interface Guest { link: Link; who: Who; queue: { seq: number; input: Input }[]; acts: { seq: number; c: Act }[]; ack: number; top: number; shot: number }

export abstract class Party {
  me: Who = 'ki';
  seats: Seat[] = WHO.map((who) => ({ who, name: PEOPLE[who].name, human: false, mic: false }));
  abstract readonly hosting: boolean;
  code = '';
  /** 席が変わった */
  onSeats: () => void = () => undefined;
  onStart: (s: Start) => void = () => undefined;
  onLobby: () => void = () => undefined;
  onEnd: (why: 'gone' | 'broker') => void = () => undefined;
  /** 声をつなぐための文面 */
  onRtc: (from: Who, data: unknown) => void = () => undefined;
  abstract rtc(to: Who, data: unknown): void;
  abstract mic(on: boolean): void;
  abstract leave(): void;
  seat(who: Who) { return this.seats.find((s) => s.who === who)!; }
}

export class Host extends Party {
  readonly hosting = true;
  private readonly guests = new Map<Who, Guest>();
  private world: World | null = null;
  private seconds = 0;
  /** いまの点。途中から来た人に渡す */
  tally: () => { score: Record<Who, number>; lost: Record<Who, number> } | null = () => null;
  private shut: () => void = () => undefined;

  private constructor(name: string) { super(); Object.assign(this.seat('ki'), { name, human: true }); }

  static async open(signal: Signal, name: string): Promise<Host> {
    const h = new Host(name);
    for (let i = 0; ; i++) {
      h.code = newCode();
      try { h.shut = await signal.host(h.code, (_, offer) => h.welcome(offer), () => h.onEnd('broker')); return h; } catch (e) { if (!(e instanceof RoomError && e.kind === 'taken') || i > 4) throw e; }
    }
  }

  private async welcome(offer: string) {
    const link = new Link(), sdp = await link.answer(offer);
    let guest: Guest | null = null;
    link.onSure = (raw) => {
      const m = (raw ?? {}) as Up;
      if (!guest) {
        if (m.t !== 'hi') return;
        const free = WHO.find((w) => !this.seat(w).human), why = m.v !== VERSION ? 'version' : free ? null : 'full';
        if (why || !free) { link.tell({ t: 'no', why: why ?? 'full' } satisfies Down); setTimeout(() => link.close(), 500); return; }
        guest = { link, who: free, queue: [], acts: [], ack: 0, top: 0, shot: -999 };
        this.guests.set(free, guest);
        Object.assign(this.seat(free), { name: cleanName(m.name, PEOPLE[free].name), human: true, mic: false });
        this.world?.seat(free, true);
        link.tell({ t: 'seat', who: free } satisfies Down);
        this.shareSeats();
        const now = this.world && this.tally();
        if (now) link.tell({ t: 'begin', seconds: this.seconds, ...now, late: true } satisfies Down);
      } else if (m.t === 'act') {
        const c = cleanAct(m.c, guest.who);
        if (c && guest.acts.length < 12 && Number.isFinite(m.seq)) guest.acts.push({ seq: m.seq, c });
      } else if (m.t === 'mic') { this.seat(guest.who).mic = m.on === true; this.shareSeats(); } else if (m.t === 'rtc' && isWho(m.to) && m.to !== guest.who) {
        if (m.to === this.me) this.onRtc(guest.who, m.data); else this.guests.get(m.to)?.link.tell({ t: 'rtc', from: guest.who, data: m.data } satisfies Down);
      }
    };
    link.onFast = (b) => {
      if (!guest) return;
      for (const x of readInputs(b)) if (x.seq > guest.top) { guest.top = x.seq; guest.queue.push(x); }
      // 溜まりすぎたら、遅れを取り戻すために古いほうから捨てる
      if (guest.queue.length > QUEUE) guest.queue.splice(0, guest.queue.length - 3);
    };
    link.onClose = () => {
      if (!guest || this.guests.get(guest.who) !== guest) return;
      this.guests.delete(guest.who);
      Object.assign(this.seat(guest.who), { name: PEOPLE[guest.who].name, human: false, mic: false });
      this.world?.seat(guest.who, false);
      this.shareSeats();
    };
    return sdp;
  }

  private all(m: Down) { for (const g of this.guests.values()) g.link.tell(m); }
  private shareSeats() { this.all({ t: 'seats', list: this.seats }); this.onSeats(); }

  async start(place: Place, seconds: number) {
    const humans = this.seats.filter((s) => s.human).map((s) => s.who);
    this.world = await World.create(place, (crypto.getRandomValues(new Uint32Array(1))[0]! % 1e6) + 1, humans, true);
    for (const s of this.seats) this.world.seat(s.who, s.human); // 作っているあいだの出入り
    for (const g of this.guests.values()) { g.queue = []; g.acts = []; }
    this.seconds = seconds;
    const zero = () => Object.fromEntries(WHO.map((w) => [w, 0])) as Record<Who, number>;
    this.all({ t: 'begin', seconds, score: zero(), lost: zero(), late: false });
    this.onStart({ world: this.world, seconds, late: false });
  }
  lobby() { this.world = null; this.all({ t: 'lobby' }); this.onLobby(); }

  /** 世界を進める前に、客の操作を1刻みぶんずつ渡す */
  before() {
    const w = this.world;
    if (!w) return;
    for (const g of this.guests.values()) {
      const x = g.queue.shift();
      if (x) { g.ack = x.seq; w.apply({ t: 'input', who: g.who, ...x.input }); }
      while (g.acts[0] && (g.acts[0].seq <= g.ack || !g.queue.length)) {
        const { c } = g.acts.shift()!;
        if (c.t === 'shoot') { if (w.tick - g.shot < PACE) continue; g.shot = w.tick; }
        w.apply(c);
      }
    }
  }
  after(view: View, events: GameEvent[]) {
    if (events.length) this.all({ t: 'events', tick: view.tick, list: events });
    if (view.tick % 2 === 0) for (const g of this.guests.values()) g.link.flash(packView(view, g.ack));
  }

  rtc(to: Who, data: unknown) { this.guests.get(to)?.link.tell({ t: 'rtc', from: this.me, data } satisfies Down); }
  mic(on: boolean) { this.seat(this.me).mic = on; this.shareSeats(); }
  leave() { this.shut(); for (const g of [...this.guests.values()]) g.link.close(); this.guests.clear(); this.world = null; }
}

export class Guested extends Party {
  readonly hosting = false;
  private mirror: Mirror | null = null;
  private left = false;
  private constructor(private readonly link: Link, readonly place: Place) { super(); }

  static async enter(signal: Signal, code: string, name: string, place: Place): Promise<Guested> {
    const link = new Link(), p = new Guested(link, place);
    p.code = code.toUpperCase();
    let close = () => {};
    try {
      const got = await signal.join(p.code, await link.offer());
      close = got.close;
      await link.accept(got.answer);
      await Promise.race([link.ready, new Promise((_, no) => setTimeout(() => no(new RoomError('nolink')), 12000))]);
      await new Promise<void>((ok, no) => {
        link.onSure = (raw) => {
          const m = raw as Down;
          if (m?.t === 'seat' && isWho(m.who)) { p.me = m.who; ok(); } else if (m?.t === 'no') no(new RoomError(m.why === 'version' ? 'version' : 'full'));
        };
        link.onClose = () => no(new RoomError('nolink'));
        setTimeout(() => no(new RoomError('nolink')), 8000);
        link.tell({ t: 'hi', v: VERSION, name } satisfies Up);
      });
    } catch (e) { link.close(); throw e; } finally { close(); }
    link.onSure = (m) => void p.hear(m as Down);
    link.onFast = (b) => { const w = p.mirror, v = w && readView(b, w.names); if (v) w.receive(v.view, v.ack); };
    link.onClose = () => { if (!p.left) p.onEnd('gone'); };
    return p;
  }

  private async hear(m: Down) {
    if (m?.t === 'seats' && Array.isArray(m.list)) {
      for (const s of m.list) if (isWho(s?.who)) Object.assign(this.seat(s.who), { name: cleanName(s.name, PEOPLE[s.who].name), human: s.human === true, mic: s.mic === true });
      this.onSeats();
    } else if (m?.t === 'begin') {
      const early: [number, GameEvent[]][] = []; this.early = early;
      const w = await Mirror.create(this.place, this.me, { inputs: (l) => this.link.flash(packInputs(l)), act: (seq, c) => this.link.tell({ t: 'act', seq, c } satisfies Up) });
      for (const [t, l] of early) w.events(t, l);
      this.early = null; this.mirror = w;
      this.onStart({ world: w, seconds: Number(m.seconds) || 0, score: m.score, lost: m.lost, late: m.late });
    } else if (m?.t === 'events' && Array.isArray(m.list)) { if (this.early) this.early.push([m.tick, m.list]); else this.mirror?.events(m.tick, m.list); } else if (m?.t === 'lobby') { this.mirror = null; this.onLobby(); } else if (m?.t === 'rtc' && isWho(m.from)) this.onRtc(m.from, m.data);
  }
  private early: [number, GameEvent[]][] | null = null;

  rtc(to: Who, data: unknown) { this.link.tell({ t: 'rtc', to, data } satisfies Up); }
  mic(on: boolean) { this.link.tell({ t: 'mic', on } satisfies Up); }
  leave() { this.left = true; this.link.close(); }
}
