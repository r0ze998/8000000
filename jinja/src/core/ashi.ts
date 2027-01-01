/** 芯A「人の足を読む」。癖のある人が歩き、置いた物で道と時がずれ、人と人が会う */
import { BANK, N, cell, gap, land, lay, near, solid, walk, xOf, yOf, type Hand, type Land, type Put, type Trial } from './land';
import { dice } from './rng';
export type Thing = 'lamp' | 'bench' | 'basin' | 'sapling';
export const THINGS: readonly Thing[] = ['lamp', 'bench', 'basin', 'sapling'];
/** dark 暗がりを避ける　steps 段がつらく、ゆっくり　rest 帰りに縁台があれば座る　water 来しなに手水があれば寄る　trail 人の踏んだ跡をたどる　short 草でも構わず近道 */
export type Habit = 'dark' | 'steps' | 'rest' | 'water' | 'trail' | 'short';
export type Who = 'haru' | 'gen' | 'mio' | 'tatsu' | 'shizu' | 'shu';
export const HABITS: Record<Who, readonly Habit[]> = { haru: ['dark', 'water'], gen: ['steps', 'rest'], mio: ['trail', 'rest'], tatsu: ['water', 'short'], shizu: ['dark', 'rest'], shu: ['short', 'rest'] };
export const WHO = Object.keys(HABITS) as Who[];
/** その夜の一人。come から入り、go へ帰る。at は来る刻（拍） */
export interface Guest { who: Who; come: number; go: number; at: number }
export type Bond = 0 | 1 | 2;
/** 一晩に来る四人と、三つの頼み（guests の番）。初めの二つは会わせたい二人、終わりの一つは、今夜だけは顔を合わせたくない二人 */
export interface Night { guests: readonly Guest[]; pairs: readonly (readonly [number, number])[] }
export const APART = 2;
export interface Ashi { land: Land; nights: readonly Night[]; puts: readonly Put<Thing>[]; worn: readonly number[]; /** 夜ごとの、三つの頼みの出来 */ bond: readonly (readonly Bond[])[]; round: number }
export const ROUNDS = 3, HANDS = 2, PRAY = 4, SIT = 10, WASH = 5, SEE = 2, TALK = 5, LAMP = 2.3;
export const pace = (w: Who) => (HABITS[w].includes('steps') ? 3 : 2);
/** 灯りの届く升 */
export function lit(l: Land, puts: readonly Put<Thing>[]): boolean[] { const s = puts.filter((p) => p.kind === 'lamp').map((p) => p.at); return Array.from({ length: N }, (_, i) => gap(i, l.shrine) <= 1.5 || l.doors.some((d) => gap(i, d) <= 1.1) || s.some((p) => gap(i, p) <= LAMP)); }
/** その人にとっての升の重さ。踏まれた所は誰でも歩きやすい */
export const weigh = (l: Land, puts: readonly Put<Thing>[], worn: readonly number[], light: readonly boolean[], who: Who) => { const h = HABITS[who], full = new Set(puts.map((p) => p.at)); return (i: number): number => { const g = l.ground[i]!; if (solid(g) || i === l.shrine || full.has(i)) return Infinity; let c = worn[i]! >= 2 ? 1 : worn[i]! >= 1 ? 1.2 : h.includes('short') ? 1 : h.includes('trail') ? 2.4 : 1.5; if (g === 'stairs') c += h.includes('steps') ? 40 : 0; if (g === 'slope') c += 0.5; if (!light[i] && h.includes('dark')) c += 3; return c; }; };
/** 一人の一夜。拍ごとに居る升（居なければ -1）と、足を止めた所 */
export interface Trace { spots: readonly number[]; path: readonly number[]; stops: readonly { kind: 'bench' | 'basin' | 'pray'; at: number; from: number; to: number }[] }
/** 道から二歩以内にある、いちばん近い物。道のどこで寄るかも返す */
function aside(path: readonly number[], puts: readonly Put<Thing>[], kind: Thing): { at: number; k: number } | null { let b: { at: number; k: number; d: number } | null = null; for (const p of puts) if (p.kind === kind) path.forEach((c, k) => { const d = gap(c, p.at); if (near(c, p.at, SEE) && Math.abs(yOf(c) - BANK) * Math.abs(yOf(p.at) - BANK) >= 0 && (yOf(c) < BANK) === (yOf(p.at) < BANK) && (!b || d < b.d - 1e-9)) b = { at: p.at, k, d }; }); return b; }
function beside(t: number, from: number, cost: (i: number) => number): number { let b = -1, m = Infinity; for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) { const x = xOf(t) + dx, y = yOf(t) + dy; if (x < 0 || y < 0 || x > 8 || y > 10) continue; const i = cell(x, y); if (cost(i) < Infinity && gap(i, from) < m - 1e-9) { m = gap(i, from); b = i; } } return b; }
export function trace(s: Pick<Ashi, 'land' | 'puts' | 'worn'>, g: Guest, light = lit(s.land, s.puts)): Trace {
  const l = s.land, cost = weigh(l, s.puts, s.worn, light, g.who), h = HABITS[g.who], v = pace(g.who), spots: number[] = Array(g.at).fill(-1), path: number[] = [], stops: { kind: 'bench' | 'basin' | 'pray'; at: number; from: number; to: number }[] = [];
  const go = (p: readonly number[]) => { for (const c of p) { if (path.at(-1) === c) continue; path.push(c); for (let k = 0; k < v; k++) spots.push(c); } }, stay = (kind: 'bench' | 'basin' | 'pray', at: number, n: number) => { stops.push({ kind, at, from: spots.length, to: spots.length + n }); for (let k = 0; k < n; k++) spots.push(path.at(-1)!); };
  const leg = (a: number, b: number, kind: 'basin' | 'bench' | null, n: number) => { const p = walk(a, b, cost); if (!p) return false; const q = kind && aside(p, s.puts, kind), t = q ? beside(q.at, p[q.k]!, cost) : -1, u = t >= 0 ? walk(p[q!.k]!, t, cost) : null, w = u && walk(t, b, cost); if (!q || !u || !w) { go(p); return true; } go(p.slice(0, q.k + 1)); go(u); stay(kind, q.at, n); go(w); return true; };
  if (!leg(g.come, l.front, h.includes('water') ? 'basin' : null, WASH)) return { spots: [], path: [], stops: [] }; stay('pray', l.shrine, PRAY); leg(l.front, g.go, h.includes('rest') ? 'bench' : null, SIT); return { spots, path, stops };
}
export interface Meeting { pair: number; at: number; from: number; to: number; bond: Bond }
/** 二人が隣り合った所。五拍続けば話ができ、すれ違うだけなら会釈 */
export function meetings(ts: readonly Pick<Trace, 'spots'>[], pairs: Night['pairs']): Meeting[] { return pairs.flatMap(([a, b], pair) => { const A = ts[a]!.spots, B = ts[b]!.spots, out: Meeting[] = []; let from = -1; for (let t = 0; t <= Math.min(A.length, B.length); t++) { const on = A[t] !== undefined && B[t] !== undefined && A[t]! >= 0 && B[t]! >= 0 && near(A[t]!, B[t]!) && (yOf(A[t]!) < BANK) === (yOf(B[t]!) < BANK); if (on && from < 0) from = t; if (!on && from >= 0) { out.push({ pair, from, to: t, at: A[Math.floor((from + t - 1) / 2)]!, bond: t - from >= TALK ? 2 : 1 }); from = -1; } } return out; }); }
export const evening = (s: Pick<Ashi, 'land' | 'puts' | 'worn' | 'nights' | 'round'>) => { const n = s.nights[s.round]!, light = lit(s.land, s.puts), ts = n.guests.map((g) => trace(s, g, light)); return { traces: ts, meets: meetings(ts, n.pairs) }; };
/** その夜の三つの頼みの出来。0〜2 */
export const bonds = (n: Night, ms: readonly Meeting[]) => n.pairs.map((_, i): Bond => { const q = ms.filter((m) => m.pair === i); return i === APART ? (q.length ? 0 : 2) : (Math.max(0, ...q.map((m) => m.bond)) as Bond); });
export const sum = (b: readonly number[]) => b.reduce((a, x) => a + x, 0);
export const ashi: Trial<Ashi, Thing> = {
  kinds: THINGS, stock: { lamp: 3, bench: 2, basin: 1, sapling: 2 }, rounds: ROUNDS, hands: HANDS, top: 18,
  /** 何も置かない夜には、会わせたい二人は話せず、避けたい二人は出会ってしまう組だけを選ぶ */
  begin(seed) {
    const l = land(seed), r = dice(seed * 31 + 5), bare = { land: l, puts: [], worn: Array(N).fill(0) as number[] }, nights: Night[] = []; for (let k = 0; k < 4000 && nights.length < ROUNDS; k++) {
      const pool = [...WHO], guests = Array.from({ length: 4 }, (_, i): Guest => ({ who: pool.splice(Math.floor(r() * pool.length), 1)[0]!, come: l.doors[Math.floor(r() * 3)]!, go: l.doors[Math.floor(r() * 3)]!, at: i * 10 + Math.floor(r() * 9) })), b = 1 + Math.floor(r() * 3), rest = [1, 2, 3].filter((x) => x !== b), n: Night = { guests, pairs: [[0, b], [rest[0]!, rest[1]!], [r() < 0.5 ? 0 : b, rest[r() < 0.5 ? 0 : 1]!]] };
      const e = evening({ ...bare, nights: [n], round: 0 }); if (new Set(guests.map((g) => g.come)).size > 1 && !e.meets.some((m) => m.pair !== APART && m.bond === 2) && e.meets.some((m) => m.pair === APART)) nights.push(n); } if (nights.length < ROUNDS) throw new Error(`人を選べない ${seed}`); return { ...bare, nights, bond: [], round: 0 }; },
  can: (s, h) => { const g = s.land.ground[h.at]; if (g !== 'grass' || h.at === s.land.front || h.at === s.land.shrine || s.land.doors.includes(h.at) || s.puts.some((p, i) => p.at === h.at && i !== h.from)) return false; const full = new Set([...s.puts.filter((_, i) => i !== h.from).map((p) => p.at), h.at]), free = (i: number) => (solid(s.land.ground[i]!) || i === s.land.shrine || full.has(i) ? Infinity : 1); return s.land.doors.every((d) => walk(d, s.land.front, free)); },
  put: (s, h: Hand<Thing>) => lay<Thing, Ashi>(s, h),
  pass: (s) => { const e = evening(s), worn = [...s.worn]; for (const t of e.traces) for (const c of new Set(t.path)) worn[c] = Math.min(3, worn[c]! + 1); return { ...s, worn, bond: [...s.bond, bonds(s.nights[s.round]!, e.meets)], round: s.round + 1 }; },
  now: (s) => sum(bonds(s.nights[s.round]!, evening(s).meets)), score: (s) => sum(s.bond.flat()),
};
/** 見立て：この二人は、ここで会う。一間の外れまでは当たり */
export const guessed = (ms: readonly Meeting[], pair: number, at: number) => ms.some((m) => m.pair === pair && near(m.at, at));
/** 会えなかったわけ。late 同じ所を通ったが n 拍ずれた（first が先）　far 道が n 間はなれていた　brief すれ違うだけで足が止まらなかった */
export type Miss = { why: 'late'; by: number; first: 0 | 1; at: number } | { why: 'far'; by: number } | { why: 'brief'; at: number };
export function miss(a: Pick<Trace, 'spots'>, b: Pick<Trace, 'spots'>, met: Bond): Miss | null {
  if (met === 2) return null; const A = a.spots, B = b.spots, side = (i: number) => yOf(i) < BANK; let d = Infinity, late = Infinity, first: 0 | 1 = 0, at = -1; for (let t = 0; t < A.length; t++) if (A[t]! >= 0 && (t === 0 || A[t] !== A[t - 1])) for (let u = 0; u < B.length; u++) if (B[u]! >= 0) { const g = gap(A[t]!, B[u]!); if (near(A[t]!, B[u]!) && side(A[t]!) === side(B[u]!)) { if (Math.abs(t - u) < late) { late = Math.abs(t - u); first = t < u ? 0 : 1; at = A[t]!; } } d = Math.min(d, g); }
  if (met === 1) return { why: 'brief', at }; return late < Infinity ? { why: 'late', by: late, first, at } : { why: 'far', by: Math.round(d) };
}
