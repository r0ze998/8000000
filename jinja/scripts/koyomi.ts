/** 季節の暦を作る。頼みの割り振りを決め、「何もしないと会えず、手を打てば会える」刻と口を、機械に探させる。
 *  どの季節も同じ始まりなので、季節は一つずつ別に作れる。node koyomi.mjs 季節(0〜3) 種 出力 */
import { writeFileSync } from 'node:fs';
import { greedy, moves, ready, tidy } from '../src/core/botT';
import { FRESH, PAIRS, RULES } from '../src/core/nen/hito';
import { LANDS } from '../src/core/nen/tochi';
import { dice } from '../src/core/rng';
import { act, begin, evening, grade, key, pass, today, type Ask, type Book, type Call, type Day, type Need, type Sky, type Toshi } from '../src/core/toshi';
const season = Number(process.argv[2]), seed = Number(process.argv[3]), out = process.argv[4]!, LEN = 18, r = dice(seed * 131 + season * 17 + 3), pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!, mine = PAIRS[season]!, cnt = new Map<string, number>(), last = new Map<string, number>();
const SKY: Record<string, number[]>[] = [{ rain: [2, 9, 14], early: [12] }, { hot: [1, 2, 3, 5, 6, 7, 10, 11, 12, 13, 15, 16], shower: [4, 9, 14] }, { early: [0, 2, 3, 5, 6, 7, 8, 9, 11, 13, 14, 15, 16, 17], rain: [4, 10] }, { early: [0, 1, 2, 4, 6, 7, 10, 11], snow: [3, 5, 8, 9, 12, 15] }], FEAST: Record<number, string>[] = [{ 6: '小さな灯りの夕べ', 17: '春の灯りの夕べ' }, { 8: '子どもの水あそび', 17: '夕涼み' }, { 8: '月の夕べ', 17: '実りの夕べ' }, { 8: '年の夜', 17: '一年の夕べ' }], LEAF = [9, 5, 14, 4];
const sky = (d: number): Sky => (Object.entries(SKY[season]!).find(([, v]) => v.includes(d))?.[0] ?? 'fine') as Sky;
/** 夏の暑い日は日陰、秋の早い日暮れは灯り、冬は火のそばでないと足が止まらない。どれも二日めから */
const need = (d: number): Need | undefined => (d === 0 ? undefined : season === 1 && sky(d) === 'hot' ? 'shade' : season === 2 && sky(d) === 'early' ? 'light' : season === 3 ? 'warm' : undefined);
/** 夜ごとの頼みの数と、組が出はじめる日。一組あたり四回、三段まで結ぶには三回要る。易しくなりすぎた秋だけは、後から出る五組を三回に締めた */
const WANT = [1, 2, 2, 4, 2, 3, 4, 2, 3, 2, 4, 2, 2, 3, 2, 2, 2, 5], FROM = [0, 1, 2, 3, 4, 5, 4, 5, 6, 7], chance = (i: number) => (season === 2 && i >= 5 ? 3 : 4);
/** その夜の頼み。共に来る人を重ね、同じ夜に全部は叶えにくくする */
function asks(d: number): { asks: Ask[]; who: string[] } {
  const most = d === LEN - 1 ? 9 : FEAST[season]![d] ? 7 : 6, pool = mine.map((p, i) => ({ p, i })).filter(({ p, i }) => { const k = key(...p); return FROM[i]! <= d && (cnt.get(k) ?? 0) < chance(i) && d - (last.get(k) ?? -9) >= 2; }).map((q) => ({ ...q, w: (cnt.get(key(...q.p)) ?? 0) * 0.6 + (last.get(key(...q.p)) ?? -9) * 0.15 + (r() - 0.5) * 1.3 })).sort((a, b) => a.w - b.w);
  const a: Ask[] = [], who = new Set<string>(); for (const { p } of pool) { if (a.length >= WANT[d]!) break; if (new Set([...who, ...p]).size > most) continue; const k = key(...p); a.push({ a: p[0], b: p[1], kind: 'meet' }); cnt.set(k, (cnt.get(k) ?? 0) + 1); last.set(k, d); p.forEach((x) => who.add(x)); } const all = [...new Set(mine.flat())] as string[]; while (who.size < Math.min(4, 2 + d)) who.add(pick(all));
  if (d > 0 && r() < 0.36) { const w = [...who]; for (let k = 0; k < 40; k++) { const x = pick(w), y = pick(w); if (x !== y && !a.some((q) => key(q.a, q.b) === key(x, y))) { a.push({ a: x, b: y, kind: 'apart' }); break; } } } return { asks: a, who: [...who] };
}
const days: Day[] = Array.from({ length: LEN }, (_, d): Day => { const m = asks(d), n = need(d), feast = FEAST[season]![d]; return { sky: sky(d), ...(n ? { need: n } : {}), ...(season ? { area: season } : {}), ...(season && !d ? { start: true } : {}), calls: m.who.sort(() => r() - 0.5).map((who) => ({ who, come: 0, go: 0, at: 0 })), asks: m.asks, fresh: FRESH[season]![d] ?? [], leaf: LEAF[season]!, ...(feast ? { feast } : {}), ...(!season && d === 2 ? { build: 'shrine' as const } : {}) }; });
/* 初日は二人だけ。一つの頼みで、手の打ち方を思い出してもらう */
const [p0, p1] = mine[0]!, one = days[0] as unknown as { asks: Ask[]; calls: Call[] }; one.asks = [{ a: p0, b: p1, kind: 'meet' }]; one.calls = [p0, p1].map((who) => ({ who, come: 0, go: 0, at: 0 }));
const b: Book = { ...RULES, lands: LANDS, days }, raw = (s: Toshi) => grade(today(b, s), evening(b, s).meets).reduce((a, x) => a + x, 0);
/** 試し役。手を打つ者と、粗く打つ者をまぜる */
let states: Toshi[] = [begin(b)];
for (let d = 0; d < LEN; d++) { const set = (calls: Call[]) => { days[d] = { ...days[d]!, calls }; }, base = days[d]!.calls, gapT = base.length > 7 ? 5 : base.length > 5 ? 7 : 9, list: { calls: Call[]; v: number }[] = []; states = states.map((s) => ready(b, s));
  for (let k = 0; k < 110; k++) { const calls = base.map((q, i): Call => ({ who: q.who, come: Math.floor(r() * 3) as 0, go: Math.floor(r() * 3) as 0, at: 2 + i * gapT + Math.floor(r() * 10) })); set(calls); const v = states.slice(0, 4); list.push({ calls, v: v.reduce((a, s) => a + raw(s), 0) / v.length }); }
  list.sort((x, y) => x.v - y.v); let best: { f: number; calls: Call[] } | null = null; for (const q of list.slice(0, 5)) { set(q.calls); const g = states.slice(0, 3).map((s) => raw(greedy(b, s, r, 0.3, 3))), f = g.reduce((a, x) => a + x, 0) / g.length - q.v * 1.3; if (!best || f > best.f) best = { f, calls: q.calls }; } set(best!.calls);
  const next: Toshi[] = []; for (const s of states.slice(0, 4)) { next.push(pass(b, greedy(b, tidy(b, s, r), r, 0.25, 2))); const m = moves(b, s); let x = s; for (let k = 0; k < 1 + (r() < 0.5 ? 1 : 0) && m.length; k++) x = act(b, x, pick(m)); next.push(pass(b, x)); } states = next.sort(() => r() - 0.5).slice(0, 5); }
/* 締めくくりの夜は、八人になるまで顔をそろえる。頼みの無い人は、ほかの人の歩きに影響しない */
const end = days[LEN - 1]!, more = ([...new Set(mine.flat())] as string[]).filter((w) => !end.calls.some((c) => c.who === w)).slice(0, Math.max(0, 8 - end.calls.length)).map((who, i): Call => ({ who, come: (i % 3) as 0, go: ((i + 1) % 3) as 0, at: [1, 9, 27, 42, 48][i]! })); days[LEN - 1] = { ...end, calls: [...end.calls, ...more].sort((x, y) => x.at - y.at) };
writeFileSync(out, JSON.stringify(days));
