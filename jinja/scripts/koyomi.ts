/** 季節の暦を作る。頼みの割り振りを決め、「何もしないと会えず、手を打てば会える」刻と口を、機械に探させる。
 *  node koyomi.mjs 季節(0〜3) 種 出力 [前の季節までの暦 …]
 *  FROM=a.json,b.json … 前の季節の終わりの状態。上手・普通・下手をまぜる。強い境内だけを渡すと、その置き方だけを外す暦になる
 *  KEEP=17 … 出力にもう暦があれば、その初めの17日は変えずに残りだけ作る  */
import { readFileSync, writeFileSync } from 'node:fs';
import { greedy, moves, ready, tidy } from '../src/core/botT';
import { FRESH, PAIRS, RULES } from '../src/core/nen/hito';
import { LANDS } from '../src/core/nen/tochi';
import { dice } from '../src/core/rng';
import { act, begin, choose, evening, grade, key, pass, points, today, type Ask, type Book, type Call, type Day, type Need, type Sky, type Toshi } from '../src/core/toshi';
const [season, seed, out, ...before] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]!, ...process.argv.slice(5)], LEN = 18, KEEP = Number(process.env.KEEP ?? 0), /** 頼みは残し、口と刻だけ探し直す日 */ HUNT = (process.env.HUNT ?? '').split(',').filter(Boolean).map(Number), r = dice(seed * 131 + season * 17 + 3), pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!;
const old = before.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Day[]), SKY: Record<string, number[]>[] = [{ rain: [2, 9, 14], early: [12] }, { hot: [1, 2, 3, 5, 6, 7, 10, 11, 12, 13, 15, 16], shower: [4, 9, 14] }, { early: [0, 2, 3, 5, 6, 7, 8, 9, 11, 13, 14, 15, 16, 17], rain: [4, 10] }, { early: [0, 1, 2, 4, 6, 7, 10, 11], snow: [3, 5, 8, 9, 12, 15] }], FEAST: Record<number, string>[] = [{ 6: '小さな灯りの夕べ', 17: '春の灯りの夕べ' }, { 8: '子どもの水あそび', 17: '夕涼み' }, { 8: '月の夕べ', 17: '実りの夕べ' }, { 8: '年の夜', 17: '一年の夕べ' }], LEAF = [9, 5, 16, 4];
const sky = (d: number): Sky => (Object.entries(SKY[season]!).find(([, v]) => v.includes(d))?.[0] ?? 'fine') as Sky, mine = PAIRS[season]!, earlier = PAIRS.slice(0, season).flat(), cnt = new Map<string, number>(), last = new Map<string, number>();
/** 夏の暑い日は日陰、秋の早い日暮れは灯り、冬は毎日、火のそばでないと足が止まらない。二日めから */
const need = (d: number): Need | undefined => (season === 1 && sky(d) === 'hot' ? 'shade' : season === 2 && sky(d) === 'early' && d > 0 ? 'light' : season === 3 && d > 0 ? 'warm' : undefined), HOME = [0, 1, 2, 0][season]!;
/** 春の、夜ごとの頼みの数 */
const WANT = [1, 2, 2, 4, 2, 3, 4, 2, 3, 2, 4, 2, 2, 3, 2, 2, 2, 5];
/** 夏からの割り振り。二か所の夜は七つ、どちらの側も二組。一組あたり五回だが、片方しか開けないので、届くのは多くて三十六回。十組を三段まで結ぶには三十回要る */
const MOST = 5, TWO = [3, 5, 7, 10, 12, 14, 16], LOAD = [2, 2, 1, 2, 2, 2, 2, 2, 3, 1, 2, 2, 2, 2, 2, 1, 2, 4], from = (i: number) => (season ? Math.floor(i * 0.5) : [0, 1, 2, 3, 4, 5, 4, 5, 6, 7][i]!);
/** その夜の頼み。共に来る人を重ね、同じ夜に全部は叶えにくくする */
function asks(d: number, want: number, most: number, used: Set<string>): { asks: Ask[]; who: string[] } {
  const pool = mine.map((p, i) => ({ p, i })).filter(({ p, i }) => { const k = key(...p); return !used.has(k) && from(i) <= d && (cnt.get(k) ?? 0) < (season ? MOST : 4) && d - (last.get(k) ?? -9) >= 2; }).map((q) => ({ ...q, w: season ? from(q.i) + ((cnt.get(key(...q.p)) ?? 0) * (LEN - 1 - from(q.i))) / (MOST - 1) + r() * 1.2 : (cnt.get(key(...q.p)) ?? 0) * 0.6 + (last.get(key(...q.p)) ?? -9) * 0.15 + (r() - 0.5) * 1.3 })).sort((a, b) => a.w - b.w);
  const a: Ask[] = [], who = new Set<string>(), add = (p: readonly string[]) => { const k = key(p[0]!, p[1]!); a.push({ a: p[0]!, b: p[1]!, kind: 'meet' }); cnt.set(k, (cnt.get(k) ?? 0) + 1); last.set(k, d); used.add(k); p.forEach((x) => who.add(x)); }; for (const { p } of pool) { if (a.length >= want) break; if (new Set([...who, ...p]).size <= most) add(p); }
  /* 冬の終わりは、前の季節に結び残した組が一夜に一組だけ戻る */
  if (season === 3 && d >= LEN - 5) { const back = earlier.filter((p) => !cnt.has(key(...p)) && new Set([...who, ...p]).size <= most + 1); if (back.length) add(pick(back)); }
  const all = [...new Set(mine.flat())] as string[]; while (who.size < Math.min(4, season ? 4 : 2 + d)) who.add(pick(all));
  if ((d > 0 || season) && r() < 0.36) { const w = [...who]; for (let k = 0; k < 40; k++) { const x = pick(w), y = pick(w); if (x !== y && !a.some((q) => key(q.a, q.b) === key(x, y))) { a.push({ a: x, b: y, kind: 'apart' }); break; } } } return { asks: a, who: [...who] };
}
/** もう一つの区画の頼み。二組に満たなければ、その夜は一か所だけにする */
function second(d: number, used: Set<string>) { const c = new Map(cnt), l = new Map(last), q = asks(d, 2, 5, used); if (q.asks.filter((a) => a.kind === 'meet').length >= 2) return q; cnt.clear(); last.clear(); c.forEach((v, k) => cnt.set(k, v)); l.forEach((v, k) => last.set(k, v)); return null; }
const held: Day[] = KEEP ? (JSON.parse(readFileSync(out, 'utf8')) as Day[]).slice(0, KEEP) : []; held.forEach((q, d) => [...q.asks, ...(q.alt?.asks ?? [])].forEach((a) => { if (a.kind === 'meet') { const k = key(a.a, a.b); cnt.set(k, (cnt.get(k) ?? 0) + 1); last.set(k, d); } }));
const days: Day[] = Array.from({ length: LEN }, (_, d): Day => { if (held[d]) return held[d]!; const end = d === LEN - 1, used = new Set<string>(), feast = FEAST[season]![d], two = season > 0 && TWO.includes(d), m = asks(d, (season ? LOAD : WANT)[d]!, end ? 9 : feast ? 7 : 6, used), q = two ? second(d, used) : null, blank = (w: string[]): Call[] => w.sort(() => r() - 0.5).map((who) => ({ who, come: 0, go: 0, at: 0 }));
  return { sky: sky(d), ...(need(d) ? { need: need(d)! } : {}), ...(HOME ? { area: HOME } : {}), calls: blank(m.who), asks: m.asks, fresh: FRESH[season]![d] ?? [], leaf: LEAF[season]!, ...(feast ? { feast } : {}), ...(!season && d === 2 ? { build: 'shrine' as const } : {}), ...(q ? { alt: { area: season === 1 ? 0 : season === 2 ? (d % 4 === 1 ? 1 : 0) : 1 + (d % 2), calls: blank(q.who), asks: q.asks } } : {}) }; });
if (!season) { (days[0] as unknown as { asks: Ask[] }).asks = [{ a: 'haru', b: 'gen', kind: 'meet' }]; (days[0] as unknown as { calls: Call[] }).calls = ['haru', 'gen'].map((who) => ({ who, come: 0, go: 0, at: 0 })); }
const b: Book = { ...RULES, lands: LANDS, days: [...old, ...days] }, lite = (s: Toshi) => pass(b, greedy(b, tidy(b, ready(b, s), r), r, 0.2, 2)), raw = (s: Toshi) => grade(today(b, s), evening(b, s).meets).reduce((a, x) => a + x, 0);
/** 試し役。前の季節の終わり（上手・普通・下手をまぜて FROM に渡す）から、続けて打つ者、打たずに見ている者、粗く打つ者 */
const ends = (process.env.FROM ?? '').split(',').filter(Boolean).map((f) => JSON.parse(readFileSync(f, 'utf8')) as Toshi), idle = (s: Toshi) => points(b, s, grade(today(b, s), evening(b, s).meets));
/** その場の手だけで叶う割合の目当て。高いと、先を読まなくても解けてしまう */
const AIM = Number(process.env.AIM ?? 0.5);
/** 材と人手が十分にあれば、どの頼みも一つずつは叶うか */
function can(s0: Toshi): boolean { const s: Toshi = { ...s0, zai: 90, te: 3 }, d = today(b, s), ok = d.asks.map(() => false), see = (x: Toshi) => grade(d, evening(b, x).meets).forEach((v, i) => { if (v === 2) ok[i] = true; }); see(s); for (const o of moves(b, s)) { if (ok.every(Boolean)) return true; see(act(b, s, o)); } for (let n = 0; n < 300 && !ok.every(Boolean); n++) { let x = s; for (let j = 0; j < 3; j++) { const m = moves(b, x, 0.03, r); if (m.length) x = act(b, x, pick(m)); } see(x); } return ok.every(Boolean); }
interface Pilot { s: Toshi; how: 'play' | 'watch' | 'rough' } let pilots: Pilot[] = ends.length ? ends.flatMap((s, i): Pilot[] => [{ s, how: i % 3 === 2 ? 'rough' : 'play' }, ...(i % 2 ? [{ s, how: 'watch' as const }] : [])]) : Array.from({ length: season ? 4 : 5 }, (_, i): Pilot => { let s = begin(b); while (s.day < old.length) s = lite(s); return { s, how: i % 2 ? 'rough' : 'play' }; });
for (let d = 0; d < LEN; d++) { const n = old.length + d, D = b.days as Day[], set = (side: 0 | 1, calls: Call[]) => { D[n] = side ? { ...D[n]!, alt: { ...D[n]!.alt!, calls } } : { ...D[n]!, calls }; }; for (const p of pilots) p.s = ready(b, p.s);
  if (!held[d] || HUNT.includes(d)) for (const side of D[n]!.alt ? ([0, 1] as const) : ([0] as const)) { const base = side ? D[n]!.alt!.calls : D[n]!.calls, st = pilots.map((p) => choose(b, p.s, side)), list: { calls: Call[]; v: number }[] = [], gapT = base.length > 7 ? 5 : base.length > 5 ? 7 : 9;
    for (let k = 0; k < (ends.length ? 260 : 110); k++) { const calls = base.map((q, i): Call => ({ who: q.who, come: Math.floor(r() * 3) as 0, go: Math.floor(r() * 3) as 0, at: 2 + i * gapT + Math.floor(r() * 10) })); set(side, calls); const v = st.map((s) => (ends.length ? idle(s) + raw(s) * 0.15 : raw(s))); list.push({ calls, v: v.reduce((a, x) => a + x, 0) / v.length }); }
    list.sort((x, y) => x.v - y.v); let best: { f: number; calls: Call[] } | null = null; const rows: { f: number; calls: Call[] }[] = []; for (const q of list.slice(0, ends.length ? 14 : 5)) { set(side, q.calls); const g = st.filter((_, i) => pilots[i]!.how !== 'watch').slice(0, 3).map((s) => raw(greedy(b, s, r, 0.3, 3))), m = g.reduce((a, x) => a + x, 0) / g.length, full = 2 * today(b, st[0]!).asks.length; rows.push({ f: ends.length ? -Math.abs(m / full - AIM) - q.v * 0.25 : m - q.v * 1.3, calls: q.calls }); } rows.sort((x, y) => y.f - x.f); for (const q of rows) { set(side, q.calls); if (!ends.length || can(st[0]!)) { best = q; break; } } best ??= rows[0]!; set(side, best!.calls); }
  for (const p of pilots) { const q = D[n]!.alt && r() < 0.5 ? choose(b, p.s, 1) : p.s; if (p.how === 'play') p.s = pass(b, greedy(b, tidy(b, q, r), r, 0.3, 2)); else if (p.how === 'watch') p.s = pass(b, q); else { const m = moves(b, q); p.s = pass(b, m.length ? act(b, q, m[Math.floor(r() * m.length)]!) : q); } } }
writeFileSync(out, JSON.stringify(b.days.slice(old.length)));
