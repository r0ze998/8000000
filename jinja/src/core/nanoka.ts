/** 七日の規則。画面に触れない。状態はすべて JSON になり、同じ手なら、いつも同じ結果になる */
import { meetings, type Bond, type Meeting, type Trace } from './ashi';
import { COST, GLOW, HABITS, OPEN, STOPS, THINGS, type Habit, type Stop, type Thing, type Who } from './hito';
import { DAYS, LAND, type Ask, type Call, type Day } from './koyomi';
import { BANK, N, W, cell, gap, land, near, solid, walk, xOf, yOf, type Land } from './land';
import { dice } from './rng';

export interface Set { kind: Thing; at: number }
/** その日の一手。put は据える（三手めからは人手が一つ要る）、move は据わった物を動かす（人手が一つ要る） */
export type Op = { t: 'put'; kind: Thing; at: number } | { t: 'move'; i: number; at: number };
export interface Past { day: number; bonds: Bond[]; hits: number; guests: number; zai: number }
export interface Nanoka { v: 1; /** 0〜6。7 は終わり */ day: number; /** 朝の姿 */ puts: readonly Set[]; zai: number; te: number; ops: readonly Op[]; worn: readonly number[]; leaves: readonly number[]; /** 今朝掃いた升 */ swept: readonly number[]; marks: readonly (number | null)[]; /** 二人が話した回数 */ talks: Readonly<Record<string, number>>; past: readonly Past[]; /** 柱の傾き。建てるまで null */ lean: number | null; /** 石の苔をどれだけ残したか。触るまで null */ moss: number | null; /** その日、便りを読み終えたか */ read: boolean }
export const HANDS = 2, BROOM = 6, ZAI = 6, /** 祠の日に、町から分けてもらう余りの木 */ SPARE = 4, PRAY = 4, RING = 4, TALK = 5;
export const place = (() => { let l: Land | null = null; return () => (l ??= land(LAND)); })();
export const pairKey = (a: Who, b: Who) => [a, b].sort().join('-');
export const today = (s: Nanoka): Day => DAYS[Math.min(DAYS.length - 1, s.day)]!;
/** 祠が建っているか。柱を立て終えた時から */
export const built = (s: Pick<Nanoka, 'lean'>) => s.lean !== null;
/** 葉の積もる升。木のそばに、日ごとに違う所へ */
function fall(day: number, puts: readonly Set[]): number[] { const l = place(), r = dice(day * 53 + 17), o: number[] = [], full = new Set(puts.map((p) => p.at)); if (DAYS[day]?.sky === 'rain') return o; for (let k = 0; k < 400 && o.length < 15; k++) { const i = Math.floor(r() * N); if (l.ground[i] !== 'grass' || full.has(i) || o.includes(i) || i === l.shrine || i === l.front || l.doors.includes(i)) continue; if (l.ground.some((g, j) => g === 'tree' && near(i, j, 2))) o.push(i); } return o; }
export const begin = (): Nanoka => ({ v: 1, day: 0, puts: [], zai: ZAI, te: 0, ops: [], worn: Array(N).fill(0) as number[], leaves: fall(0, []), swept: [], marks: DAYS[0]!.asks.map(() => null), talks: {}, past: [], lean: null, moss: null, read: false });

/* ---- 昼の手 ---- */
export interface Now { puts: Set[]; zai: number; te: number; laid: number; moved: number }
/** 朝の姿に、今日の手を重ねた姿 */
export function now(s: Nanoka): Now { const n: Now = { puts: s.puts.map((p) => ({ ...p })), zai: s.zai, te: s.te, laid: 0, moved: 0 }; for (const o of s.ops) if (o.t === 'put') { n.puts.push({ kind: o.kind, at: o.at }); n.zai -= COST[o.kind]; n.laid++; if (n.laid > HANDS) n.te--; } else { n.puts[o.i]!.at = o.at; n.te--; n.moved++; } return n; }
/** もう棚に並んでいる物 */
export const shelf = (s: Nanoka): Thing[] => THINGS.filter((k) => DAYS.some((d, i) => i <= s.day && d.fresh.includes(k)));
export type No = 'tree' | 'ground' | 'keep' | 'taken' | 'shut' | 'zai' | 'te' | 'bank' | 'bell';
const gate = (puts: readonly Set[], at: number) => puts.some((p) => p.at === at && !OPEN.includes(p.kind));
/** その一手を打てないわけ。打てるなら null */
export function bar(s: Nanoka, o: Op): No | null {
  const l = place(), n = now(s), kind = o.t === 'put' ? o.kind : n.puts[o.i]!.kind, g = l.ground[o.at]!; if (o.t === 'put') { if (n.zai < COST[kind]) return 'zai'; if (n.laid >= HANDS && n.te < 1) return 'te'; } else if (n.te < 1) return 'te';
  if (n.puts.some((p, i) => p.at === o.at && !(o.t === 'move' && i === o.i))) return 'taken'; if (kind === 'plank') { if (g !== 'bank') return 'bank'; } else if (g === 'tree') return 'tree'; else if (g !== 'grass') return 'ground';
  if (o.at === l.shrine || o.at === l.front || l.doors.includes(o.at)) return 'keep'; if (kind === 'bell' && !near(o.at, l.front)) return 'bell';
  const puts = o.t === 'put' ? [...n.puts, { kind, at: o.at }] : n.puts.map((p, i) => (i === o.i ? { kind, at: o.at } : p)), free = (i: number) => (i === l.shrine || gate(puts, i) || (solid(l.ground[i]!) && !puts.some((p) => p.at === i && p.kind === 'plank')) ? Infinity : 1); return l.doors.every((d) => walk(d, l.front, free)) ? null : 'shut';
}
export const act = (s: Nanoka, o: Op): Nanoka => (bar(s, o) ? s : { ...s, ops: [...s.ops, o] });
/** 今日の k 番目の手を取り消す。後の手が成り立たなくなれば、それも落とす */
export const undo = (s: Nanoka, k = s.ops.length - 1): Nanoka => { const rest = s.ops.filter((_, i) => i !== k); return rest.reduce((a, o) => act(a, o), { ...s, ops: [] as readonly Op[] }); };
/** 葉を掃く。一朝に BROOM 升まで。どこを掃くかで道が変わる。雨の朝は、濡れて掃けない */
export const sweep = (s: Nanoka, at: number): Nanoka => (s.leaves.includes(at) && today(s).sky !== 'rain' && s.swept.length < BROOM ? { ...s, leaves: s.leaves.filter((i) => i !== at), swept: [...s.swept, at] } : s);

/* ---- 夕 ---- */
export function lit(s: Pick<Nanoka, 'lean'>, puts: readonly Set[]): boolean[] { const l = place(), q = puts.flatMap((p) => (GLOW[p.kind] ? [[p.at, GLOW[p.kind]!] as const] : [])); return Array.from({ length: N }, (_, i) => (built(s) && gap(i, l.shrine) <= 1.5) || l.doors.some((d) => gap(i, d) <= 1.1) || q.some(([p, r]) => gap(i, p) <= r)); }
/** その人にとっての升の重さ */
function weigh(s: Nanoka, puts: readonly Set[], light: readonly boolean[], who: Who) {
  const l = place(), h = HABITS[who], has = (k: Habit) => h.includes(k), on = new Map(puts.map((p) => [p.at, p.kind])), fallen = new Set(s.leaves), { sky } = today(s); return (i: number): number => { const g = l.ground[i]!, k = on.get(i); if (i === l.shrine || (k && !OPEN.includes(k)) || (solid(g) && k !== 'plank')) return Infinity;
    let c = s.worn[i]! >= 2 ? 1 : s.worn[i]! >= 1 ? 1.2 : has('short') ? 1 : has('trail') ? 2.4 : 1.5; if (sky === 'rain' && s.worn[i]! < 2 && !has('short')) c += 0.8; if (fallen.has(i)) c += has('short') ? 0.4 : 1.6; if (k === 'stones') c = 0.7; if (k === 'gate') c = 0.4; if (g === 'stairs' || k === 'plank') c += has('steps') ? (g === 'stairs' ? 40 : 1) : k === 'plank' ? 0.4 : 0; if (g === 'slope') c += 0.5; if (!light[i]) c += has('dark') ? 3 : sky === 'early' ? 1.2 : 0; return c; };
}
const pace = (w: Who) => (HABITS[w].includes('steps') ? 3 : 2), high = (i: number) => yOf(i) < BANK;
/** 道から寄れる、いちばん近い物 */
function aside(path: readonly number[], puts: readonly Set[], stops: readonly Stop[]): { at: number; k: number; stop: Stop } | null { let b: { at: number; k: number; stop: Stop; d: number } | null = null; for (const stop of stops) for (const p of puts) if (p.kind === stop.kind) path.forEach((c, k) => { const d = gap(c, p.at); if (near(c, p.at, stop.see) && high(c) === high(p.at) && (!b || d < b.d - 1e-9)) b = { at: p.at, k, stop, d }; }); return b; }
function beside(t: number, from: number, cost: (i: number) => number): number { let b = -1, m = Infinity; for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) { const x = xOf(t) + dx, y = yOf(t) + dy; if (x < 0 || y < 0 || x >= W || y > 10) continue; const i = cell(x, y); if (high(i) === high(t) && cost(i) < Infinity && gap(i, from) < m - 1e-9) { m = gap(i, from); b = i; } } return b; }
export type Halt = { kind: Thing | 'pray'; at: number; from: number; to: number };
export interface Walked extends Omit<Trace, 'stops'> { stops: readonly Halt[] }
export function trace(s: Nanoka, puts: readonly Set[], c: Call, light = lit(s, puts)): Walked {
  const l = place(), cost = weigh(s, puts, light, c.who), h = HABITS[c.who], v = pace(c.who), rain = today(s).sky === 'rain', spots: number[] = Array(c.at).fill(-1), path: number[] = [], stops: Halt[] = [];
  /* 雨の夜、屋根の無い縁台は、木の下でなければ座らない */
  const dry = (at: number) => !rain || l.ground.some((g, i) => g === 'tree' && near(i, at)) || puts.some((p) => p.kind === 'sapling' && near(p.at, at)), use = puts.filter((p) => !STOPS.find((q) => q.kind === p.kind)?.dry || dry(p.at));
  const go = (p: readonly number[]) => { for (const q of p) { if (path.at(-1) === q) continue; path.push(q); for (let k = 0; k < v; k++) spots.push(q); } }, stay = (kind: Thing | 'pray', at: number, n: number) => { stops.push({ kind, at, from: spots.length, to: spots.length + n }); for (let k = 0; k < n; k++) spots.push(path.at(-1)!); };
  const leg = (a: number, b: number, way: 'in' | 'out') => { const p = walk(a, b, cost); if (!p) return false; const q = aside(p, use, STOPS.filter((x) => x.way === way && (!x.habit || h.includes(x.habit)))), t = q ? beside(q.at, p[q.k]!, cost) : -1, u = t >= 0 ? walk(p[q!.k]!, t, cost) : null, w = u && walk(t, b, cost); if (!q || !u || !w) { go(p); return true; } go(p.slice(0, q.k + 1)); go(u); stay(q.stop.kind, q.at, q.stop.sit); go(w); return true; };
  if (!leg(l.doors[c.come]!, l.front, 'in')) return { spots: [], path: [], stops: [] }; stay('pray', l.shrine, PRAY + (puts.some((p) => p.kind === 'bell') ? RING : 0)); leg(l.front, l.doors[c.go]!, 'out'); return { spots, path, stops };
}
export interface Eve { traces: Walked[]; meets: Meeting[] }
export const indexOf = (d: Day, a: Ask): [number, number] => [d.calls.findIndex((c) => c.who === a.a), d.calls.findIndex((c) => c.who === a.b)];
export function evening(s: Nanoka, puts: readonly Set[] = now(s).puts): Eve { const d = today(s), light = lit(s, puts), traces = d.calls.map((c) => trace(s, puts, c, light)); return { traces, meets: meetings(traces, d.asks.map((a) => indexOf(d, a))) }; }
/** 頼みの出来。0〜2。避けたい二人は、出会わなければ 2 */
export const grade = (d: Day, ms: readonly Meeting[]): Bond[] => d.asks.map((a, i): Bond => { const q = ms.filter((m) => m.pair === i); return a.kind === 'apart' ? (q.length ? 0 : 2) : (Math.max(0, ...q.map((m) => m.bond)) as Bond); });
export const hitsOf = (s: Nanoka, ms: readonly Meeting[]) => s.marks.filter((m, i) => m !== null && ms.some((q) => q.pair === i && near(q.at, m))).length;
/** 一夜で入る材。来た人の数の半分と、話せた組、見立ての当たり */
export const income = (d: Day, b: readonly Bond[], hits: number) => Math.ceil(d.calls.length / 2) + d.asks.filter((a, i) => a.kind === 'meet' && b[i] === 2).length * 2 + hits;
/** 夕を終え、次の朝へ。初めて話せた組から、手伝いの人手が一つ来る */
export function pass(s: Nanoka): Nanoka {
  const d = today(s), n = now(s), e = evening(s, n.puts), b = grade(d, e.meets), hits = hitsOf(s, e.meets), talks = { ...s.talks }; let te = n.te; d.asks.forEach((a, i) => { if (a.kind !== 'meet' || b[i] !== 2) return; const k = pairKey(a.a, a.b); if (!talks[k]) te++; talks[k] = (talks[k] ?? 0) + 1; });
  const worn = [...s.worn]; for (const t of e.traces) for (const c of new Set(t.path)) worn[c] = Math.min(3, worn[c]! + 1); const zai = income(d, b, hits), day = s.day + 1;
  return { ...s, day, puts: n.puts, zai: n.zai + zai + (DAYS[day]?.build ? SPARE : 0), te, ops: [], worn, talks, leaves: day < DAYS.length ? [...new Set([...s.leaves.filter((i) => !n.puts.some((p) => p.at === i)).slice(0, 5), ...fall(day, n.puts)])].slice(0, 18) : [], swept: [], marks: DAYS[day]?.asks.map(() => null) ?? [], read: false, past: [...s.past, { day: s.day, bonds: b, hits, guests: d.calls.length, zai }] };
}
export const TOP = DAYS.reduce((a, d) => a + d.asks.length * 2, 0), score = (s: Nanoka) => s.past.reduce((a, p) => a + p.bonds.reduce<number>((x, y) => x + y, 0), 0);
