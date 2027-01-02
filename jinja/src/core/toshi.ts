/** 一年の規則。七日の規則（nanoka.ts）を、三段の縁・大普請・置き場の上限・一晩の借り物で深くしたもの。画面に触れない */
import { meetings, type Meeting } from './ashi';
import { BANK, N, W, cell, gap, land, near, solid, walk, xOf, yOf, type Land } from './land';
import { dice } from './rng';

/* ---- 人と物 ---- */
export type Habit = 'dark' | 'steps' | 'rest' | 'water' | 'trail' | 'short' | 'flower' | 'news' | 'warm';
export interface Stop { habit: Habit | null; way: 'in' | 'out'; see: number; sit: number; /** 雨や雪の夜、木の下でなければ使えない */ dry?: boolean }
/** cost 材　glow 灯りの届く升　open 踏める・くぐれる　wide 横に占める升　days 建てるのにかかる日（毎朝 cost ずつ要る） */
export interface Spec { cost: number; glow?: number; open?: boolean; wide?: number; days?: number; stop?: Stop; bank?: boolean; /** 祠の前から、これだけ近くでなければ据わらない */ fore?: number; /** 一晩だけの借り物。手にも材にも数えず、一晩に一つ、朝には返す */ loan?: boolean; /** 朝の手間を増やす */ broom?: number; /** 隣で雨や雪をしのげる */ roof?: boolean; /** 隣に日陰や涼しさをつくる */ shade?: boolean; /** 二升まで暖かい */ warm?: boolean }
/** その日、足を止めるのに要るもの。夏は日陰、秋の夕は灯り、冬は火 */
export type Need = 'shade' | 'light' | 'warm';
export type Sky = 'fine' | 'rain' | 'early' | 'hot' | 'shower' | 'snow';
export interface Ask { a: string; b: string; kind: 'meet' | 'apart' }
export interface Call { who: string; come: 0 | 1 | 2; go: 0 | 1 | 2; at: number }
export interface Day { sky: Sky; calls: readonly Call[]; asks: readonly Ask[]; fresh: readonly string[]; build?: 'shrine'; area?: number; /** 新しい季節の初日。土地も材も人手も、ここから始め直す */ start?: boolean; /** 同じ夜に、もう一つの区画で呼べる人。どちらか一方しか開けない */ alt?: { area: number; calls: readonly Call[]; asks: readonly Ask[] }; /** 大きな日の名 */ feast?: string; need?: Need; /** 朝に積もる葉の升。無ければ九つ */ leaf?: number }
/** 一つの遊びを決める表。人・物・暦・土地をここから受け取り、規則は中身を知らない */
export interface Book { habits: Readonly<Record<string, readonly Habit[]>>; things: Readonly<Record<string, Spec>>; days: readonly Day[]; lands: readonly number[]; start: number; cap: number; effort: number; stages: number; /** 一夜の稼ぎ。来た人 guest 人につき一つ、話せた組ごとに talk */ pay: { guest: number; talk: number }; /** 三段まで結び終えた時に足す点 */ prize: number; /** 人手が来るのは、何段めまで話せた時か */ hand: number; /** 溜めておける人手 */ helpers: number; /** 人手なしで一日に据えられる数 */ hands: number }

export interface Put { kind: string; at: number; /** 建て終わるまでの日。0 なら使える */ left: number }
export type Op = { t: 'put'; kind: string; at: number } | { t: 'move'; i: number; at: number };
export interface Area { puts: readonly Put[]; worn: readonly number[]; leaves: readonly number[] }
export interface Past { day: number; got: number[]; points: number; hits: number; gain: number }
export interface Toshi { v: 2; day: number; /** 今夜開ける側。1 は alt */ side: 0 | 1; area: number; areas: readonly Area[]; zai: number; te: number; ops: readonly Op[]; /** 今朝掃いた升 */ swept: readonly number[]; marks: readonly (number | null)[]; /** 二人の段 */ bond: Readonly<Record<string, number>>; past: readonly Past[]; lean: number | null; moss: number | null; /** 手仕事の出来。0 がまっすぐ、1 が大きくずれ。点には入れない */ craft: Readonly<Record<string, number>>; read: boolean }
export const PRAY = 4, TALK = 5;
export const key = (a: string, b: string) => [a, b].sort().join('-');
const LANDS = new Map<number, Land>();
export const place = (b: Book, area: number): Land => { const s = b.lands[area]!; let l = LANDS.get(s); if (!l) LANDS.set(s, (l = land(s))); return l; };
const ALT = new WeakMap<Day, Day>(), other = (d: Day): Day => { let q = ALT.get(d); if (!q) ALT.set(d, (q = { ...d, ...d.alt })); return q; };
export const today = (b: Book, s: Pick<Toshi, 'day' | 'side'>): Day => { const d = b.days[Math.min(b.days.length - 1, s.day)]!; return s.side && d.alt ? other(d) : d; };
export const spec = (b: Book, k: string): Spec => b.things[k]!;
export const covers = (b: Book, p: { kind: string; at: number }): number[] => Array.from({ length: spec(b, p.kind).wide ?? 1 }, (_, i) => p.at + i);
export const wet = (s: Sky) => s === 'rain' || s === 'shower';

function fall(b: Book, day: number, area: number, puts: readonly Put[]): number[] { const d = b.days[day]; if (!d || wet(d.sky) || d.sky === 'snow') return []; const l = place(b, area), r = dice(day * 53 + area * 97 + 17), o: number[] = [], full = new Set(puts.flatMap((p) => covers(b, p))); for (let k = 0; k < 400 && o.length < (d.leaf ?? 9); k++) { const i = Math.floor(r() * N); if (l.ground[i] !== 'grass' || full.has(i) || o.includes(i) || i === l.shrine || i === l.front || l.doors.includes(i)) continue; if (l.ground.some((g, j) => g === 'tree' && near(i, j, 2))) o.push(i); } return o; }
export const begin = (b: Book): Toshi => ({ v: 2, day: 0, side: 0, area: b.days[0]!.area ?? 0, areas: b.lands.map((_, i) => ({ puts: [], worn: Array(N).fill(0) as number[], leaves: i === (b.days[0]!.area ?? 0) ? fall(b, 0, i, []) : [] })), zai: b.start, te: 0, ops: [], swept: [], marks: b.days[0]!.asks.map(() => null), bond: {}, past: [], lean: null, moss: null, craft: {}, read: false });

/* ---- 朝 ---- */
const setArea = (s: Toshi, a: Partial<Area>): Toshi => ({ ...s, areas: s.areas.map((q, i) => (i === s.area ? { ...q, ...a } : q)) });
export const here = (s: Toshi): Area => s.areas[s.area]!;
/** 掃ける数。籠があれば増え、雪の朝は軽いので倍 */
export const effort = (b: Book, s: Toshi) => (b.effort + here(s).puts.reduce((v, p) => v + (p.left ? 0 : (spec(b, p.kind).broom ?? 0)), 0)) * (today(b, s).sky === 'snow' ? 2 : 1);
/** 葉を掃く。雪の朝は、どの升の雪もかける。雨の朝は掃けない */
export const canSweep = (b: Book, s: Toshi, at: number): boolean => { const k = today(b, s).sky; if (wet(k) || s.swept.length >= effort(b, s) || s.swept.includes(at)) return false; if (k !== 'snow') return here(s).leaves.includes(at); const l = place(b, s.area); return !solid(l.ground[at]!) && at !== l.shrine && !here(s).puts.some((p) => !spec(b, p.kind).open && covers(b, p).includes(at)); };
export const sweep = (b: Book, s: Toshi, at: number): Toshi => (canSweep(b, s, at) ? { ...setArea(s, { leaves: here(s).leaves.filter((i) => i !== at) }), swept: [...s.swept, at] } : s);
/** 今夜開ける側を選ぶ。昼の手を打つ前か、打った手を取り下げて選び直す。掃いた後は変えられない */
export const choose = (b: Book, s: Toshi, side: 0 | 1): Toshi => { const d = b.days[s.day]; if (!d?.alt || s.side === side || s.swept.length) return s; return { ...s, side, area: side ? d.alt.area : (d.area ?? 0), ops: [], marks: (side ? d.alt.asks : d.asks).map(() => null) }; };

/* ---- 昼の手 ---- */
export interface Now { puts: Put[]; zai: number; te: number; laid: number; moved: number; lent: number }
export function now(b: Book, s: Toshi): Now { const n: Now = { puts: here(s).puts.map((p) => ({ ...p })), zai: s.zai, te: s.te, laid: 0, moved: 0, lent: 0 }; for (const o of s.ops) if (o.t === 'put') { const c = spec(b, o.kind); n.puts.push({ kind: o.kind, at: o.at, left: c.days ?? 0 }); n.zai -= c.cost; if (c.loan) n.lent++; else if (++n.laid > b.hands) n.te--; } else { n.puts[o.i]!.at = o.at; n.te--; n.moved++; } return n; }
/** いまの季節の棚。季節の初日から、きょうまでに並んだ物 */
export const shelf = (b: Book, s: Toshi) => { let from = Math.min(s.day, b.days.length - 1); while (from > 0 && !b.days[from]!.start) from--; const on = new Set(b.days.slice(from, s.day + 1).flatMap((d) => d.fresh)); return Object.keys(b.things).filter((k) => on.has(k)); };
export type No = 'tree' | 'ground' | 'keep' | 'taken' | 'shut' | 'zai' | 'te' | 'bank' | 'fore' | 'edge' | 'heavy' | 'once';
export function bar(b: Book, s: Toshi, o: Op, n = now(b, s)): No | null {
  const l = place(b, s.area), kind = o.t === 'put' ? o.kind : n.puts[o.i]!.kind, c = spec(b, kind); if (o.t === 'put') { if (n.zai < c.cost) return 'zai'; if (c.loan) { if (n.lent) return 'once'; } else if (n.laid >= b.hands && n.te < 1) return 'te'; } else if (c.days) return 'heavy'; else if (n.te < 1) return 'te'; const own = covers(b, { kind, at: o.at }); if (xOf(o.at) + own.length > W) return 'edge';
  const taken = new Set(n.puts.flatMap((p, i) => (o.t === 'move' && i === o.i ? [] : covers(b, p)))); for (const i of own) { const g = l.ground[i]!; if (taken.has(i)) return 'taken'; if (c.bank) { if (g !== 'bank') return 'bank'; } else if (g === 'tree') return 'tree'; else if (g !== 'grass') return 'ground'; if (i === l.shrine || i === l.front || l.doors.includes(i)) return 'keep'; if (c.fore && !near(i, l.front, c.fore)) return 'fore'; }
  if (c.open) return null; const shut = new Set(n.puts.flatMap((p, i) => (spec(b, p.kind).open || (o.t === 'move' && i === o.i) ? [] : covers(b, p)))), ways = new Set(n.puts.flatMap((p) => (spec(b, p.kind).bank ? [p.at] : []))); for (const i of own) shut.add(i); const free = (i: number) => (i === l.shrine || shut.has(i) || (solid(l.ground[i]!) && !ways.has(i)) ? Infinity : 1); return l.doors.every((d) => walk(d, l.front, free)) ? null : 'shut';
}
export const act = (b: Book, s: Toshi, o: Op): Toshi => (bar(b, s, o) ? s : { ...s, ops: [...s.ops, o] });
export const undo = (b: Book, s: Toshi, k = s.ops.length - 1): Toshi => s.ops.filter((_, i) => i !== k).reduce((a, o) => act(b, a, o), { ...s, ops: [] as readonly Op[] });

/* ---- 夕 ---- */
export const built = (s: Pick<Toshi, 'lean'>) => s.lean !== null;
export function lit(b: Book, s: Toshi, puts: readonly Put[]): boolean[] { const l = place(b, s.area), q = puts.flatMap((p) => { const r = spec(b, p.kind).glow; return r && p.left === 0 ? covers(b, p).map((c) => [c, r] as const) : []; }); return Array.from({ length: N }, (_, i) => (built(s) && s.area === 0 && gap(i, l.shrine) <= 1.5) || l.doors.some((d) => gap(i, d) <= 1.1) || q.some(([p, r]) => gap(i, p) <= r)); }
const high = (i: number) => yOf(i) < BANK;
function weigh(b: Book, s: Toshi, puts: readonly Put[], light: readonly boolean[], who: string): Float64Array {
  const l = place(b, s.area), h = b.habits[who]!, has = (k: Habit) => h.includes(k), { worn, leaves } = here(s), { sky } = today(b, s), steps = has('steps'), short = has('short'), dark = has('dark'), trail = has('trail'), c = new Float64Array(N), plank = new Set<number>();
  for (const p of puts) if (spec(b, p.kind).bank) plank.add(p.at); for (let i = 0; i < N; i++) { const g = l.ground[i]!; if (i === l.shrine || (solid(g) && !plank.has(i))) { c[i] = Infinity; continue; } const w = worn[i]!; let v = w >= 2 ? 1 : w >= 1 ? 1.2 : short ? 1 : trail ? 2.4 : 1.5; if (wet(sky) && w < 2 && !short) v += 0.8; if (sky === 'snow') v = s.swept.includes(i) ? 0.9 : v + (short ? 1 : 2.2); if (sky === 'hot' && !l.ground.some((q, j) => q === 'tree' && near(i, j))) v += 0.7; if (g === 'stairs') v += steps ? 40 : 0; if (plank.has(i)) v += steps ? 1 : 0.4; if (g === 'slope') v += 0.5; if (!light[i]) v += dark ? 3 : sky === 'early' ? 1.2 : 0; c[i] = v; }
  for (const i of leaves) c[i]! += short ? 0.4 : 1.6; for (const p of puts) { const q = spec(b, p.kind); if (q.bank) continue; if (q.open) c[p.at] = p.kind === 'gate' ? 0.4 : 0.7; else for (const i of covers(b, p)) c[i] = Infinity; } return c;
}
export interface Halt { kind: string; at: number; from: number; to: number }
export interface Walked { spots: readonly number[]; path: readonly number[]; stops: readonly Halt[] }
const roofed = (l: Land, puts: readonly Put[], at: number, roof: (k: string) => boolean) => l.ground.some((g, i) => g === 'tree' && near(i, at)) || puts.some((p) => (p.kind === 'sapling' || roof(p.kind)) && near(p.at, at));
/** その日の暑さ、暗さ、寒さの中で、そこに足を止めていられるか */
export function comfy(b: Book, l: Land, puts: readonly Put[], light: readonly boolean[], need: Need | undefined, at: number): boolean { if (!need) return true; if (need === 'light') return light[at]!; if (need === 'warm') return puts.some((p) => p.left === 0 && !!spec(b, p.kind).warm && covers(b, p).some((c) => near(c, at, 2))); return l.ground.some((g, i) => g === 'tree' && near(i, at)) || puts.some((p) => { const c = spec(b, p.kind); return p.left === 0 && !!(c.shade || c.roof) && covers(b, p).some((i) => near(i, at)); }); }
export function trace(b: Book, s: Toshi, puts: readonly Put[], c: Call, light = lit(b, s, puts)): Walked {
  const l = place(b, s.area), w = weigh(b, s, puts, light, c.who), cost = (i: number) => w[i]!, h = b.habits[c.who]!, v = h.includes('steps') ? 3 : 2, { sky, need } = today(b, s), bad = wet(sky) || sky === 'snow', spots: number[] = Array(c.at).fill(-1), path: number[] = [], stops: Halt[] = [];
  const go = (p: readonly number[]) => { for (const q of p) { if (path.at(-1) === q) continue; path.push(q); for (let k = 0; k < v; k++) spots.push(q); } }, stay = (kind: string, at: number, n: number) => { stops.push({ kind, at, from: spots.length, to: spots.length + n }); for (let k = 0; k < n; k++) spots.push(path.at(-1)!); };
  const leg = (a: number, z: number, way: 'in' | 'out') => { const p = walk(a, z, cost); if (!p) return false; let q: { at: number; k: number; kind: string; sit: number; d: number } | null = null; for (const t of puts) { const st = spec(b, t.kind).stop; if (!st || st.way !== way || (st.habit && !h.includes(st.habit)) || t.left > 0 || (st.dry && bad && !roofed(l, puts, t.at, (k) => !!spec(b, k).roof))) continue; for (const at of covers(b, t)) if (comfy(b, l, puts, light, need, at)) for (let k = 0; k < p.length; k++) { const i = p[k]!, d = gap(i, at); if (near(i, at, st.see) && high(i) === high(at) && (!q || d < q.d - 1e-9)) q = { at, k, kind: t.kind, sit: st.sit, d }; } }
    if (!q) { go(p); return true; } let t = -1, m = Infinity; for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) { const x = xOf(q.at) + dx, y = yOf(q.at) + dy; if (x < 0 || y < 0 || x >= W || y > 10) continue; const i = cell(x, y); if (high(i) === high(q.at) && w[i]! < Infinity && gap(i, p[q.k]!) < m - 1e-9) { m = gap(i, p[q.k]!); t = i; } } const u = t >= 0 ? walk(p[q.k]!, t, cost) : null, r = u && walk(t, z, cost); if (!u || !r) { go(p); return true; } go(p.slice(0, q.k + 1)); go(u); stay(q.kind, q.at, q.sit); go(r); return true; };
  if (!leg(l.doors[c.come]!, l.front, 'in')) return { spots: [], path: [], stops: [] }; stay('pray', l.shrine, PRAY + (puts.some((p) => p.kind === 'bell' && p.left === 0) ? 4 : 0)); leg(l.front, l.doors[c.go]!, 'out'); return { spots, path, stops };
}
export interface Eve { traces: Walked[]; meets: Meeting[] }
export const indexOf = (d: Day, a: Ask): [number, number] => [d.calls.findIndex((c) => c.who === a.a), d.calls.findIndex((c) => c.who === a.b)];
export function evening(b: Book, s: Toshi, puts: readonly Put[] = now(b, s).puts): Eve { const d = today(b, s), light = lit(b, s, puts), traces = d.calls.map((c) => trace(b, s, puts, c, light)); return { traces, meets: meetings(traces, d.asks.map((a) => indexOf(d, a))) }; }
/** もう三段まで結んだ二人の頼みは、数えない */
export const live = (b: Book, s: Toshi, a: Ask) => a.kind === 'apart' || (s.bond[key(a.a, a.b)] ?? 0) < b.stages;
/** 頼みの出来。2 話せた・そっとできた、1 会釈、0 だめ */
export const grade = (d: Day, ms: readonly Meeting[]): number[] => d.asks.map((a, i) => { const q = ms.filter((m) => m.pair === i); return a.kind === 'apart' ? (q.length ? 0 : 2) : Math.max(0, ...q.map((m) => m.bond)); });
/** その夜の点。話せば 2、そっとできれば 2、三段を結び終えれば さらに prize。会釈は点にならない */
export const points = (b: Book, s: Toshi, g: readonly number[]) => today(b, s).asks.reduce((v, a, i) => (live(b, s, a) ? v + (g[i] === 2 ? 2 : 0) + (a.kind === 'meet' && g[i] === 2 && (s.bond[key(a.a, a.b)] ?? 0) === b.stages - 1 ? b.prize : 0) : v), 0);
export const income = (b: Book, d: Day, g: readonly number[], hits: number) => Math.ceil(d.calls.length / b.pay.guest) + d.asks.filter((a, i) => a.kind === 'meet' && g[i] === 2).length * b.pay.talk + hits;
/** 新しい季節の初日。土地も材も人手も始め直す。前の土地と、結んだ縁は残る */
export const opening = (b: Book, s: Toshi): Toshi => { const at = b.days[s.day]!.area ?? 0, blank: Area = { puts: [], worn: Array(N).fill(0) as number[], leaves: fall(b, s.day, at, []) }; return { ...s, area: at, side: 0, zai: b.start, te: 0, ops: [], swept: [], areas: b.lands.map((_, i) => (i === at ? blank : { ...(s.areas[i] ?? blank), leaves: [] })) }; };
export function pass(b: Book, s: Toshi): Toshi {
  const d = today(b, s), n = now(b, s), e = evening(b, s, n.puts), g = grade(d, e.meets), hits = s.marks.filter((m, i) => m !== null && e.meets.some((q) => q.pair === i && near(q.at, m))).length, pts = points(b, s, g), bond = { ...s.bond }; let te = n.te; d.asks.forEach((a, i) => { if (a.kind !== 'meet' || g[i] !== 2) return; const k = key(a.a, a.b), v = bond[k] ?? 0; if (v < b.stages) { bond[k] = v + 1; if (v + 1 === b.hand) te++; } }); te = Math.min(b.helpers, te);
  const worn = [...here(s).worn]; for (const t of e.traces) for (const c of new Set(t.path)) worn[c] = Math.min(3, worn[c]! + 1); const gain = income(b, d, g, hits), day = s.day + 1, next = b.days[day]; let zai = Math.min(b.cap, n.zai + gain + (next?.build ? 4 : 0));
  /* 朝：歳を一つ取り、普請は材があれば一日進む */
  const areas = s.areas.map((q, i): Area => { const puts = (i === s.area ? n.puts.filter((p) => !spec(b, p.kind).loan) : q.puts).map((p): Put => { const c = spec(b, p.kind); if (p.left > 0) { if (p.left === 1) return { ...p, left: 0 }; if (zai >= c.cost) { zai -= c.cost; return { ...p, left: p.left - 1 }; } } return { ...p }; }), full = new Set(puts.flatMap((p) => covers(b, p))); return { puts, worn: i === s.area ? worn : q.worn, leaves: next && i === (next.area ?? 0) ? [...new Set([...q.leaves.filter((j) => !full.has(j)).slice(-8), ...fall(b, day, i, puts)])].slice(0, 16) : [] }; });
  const s1: Toshi = { ...s, day, side: 0, area: next?.area ?? 0, areas, zai, te, ops: [], swept: [], marks: next?.asks.map(() => null) ?? [], bond, read: false, past: [...s.past, { day: s.day, got: g, points: pts, hits, gain }] }; return next?.start ? opening(b, s1) : s1;
}
export const total = (s: Toshi) => s.past.reduce((a, p) => a + p.points, 0);
/** 暦ぜんぶを叶えた時の点。会わせる組は三段まで、避ける組は一度ずつ */
export const top = (b: Book, days = b.days) => { const c: Record<string, number> = {}; let v = 0; for (const d of days) for (const a of d.asks) { if (a.kind === 'apart') v += 2; else { const k = key(a.a, a.b); c[k] = (c[k] ?? 0) + 1; } } for (const n of Object.values(c)) v += Math.min(n, b.stages) * 2 + (n >= b.stages ? b.prize : 0); return v; };
