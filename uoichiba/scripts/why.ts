/** 振り返りが嘘をつかないかの確かめ。言われたとおりに直して同じ朝をやり直し、本当に良くなるかを見る。直し方は、その朝に使えた刻の数を超えない */
import { PLANS, auctions, evening, market, playDay, scout, type Plan } from '../src/core/bot';
import { SUMMER, dayOf } from '../src/core/days';
import { TRICKS } from '../src/core/fish';
import { begin, beginAutumn, beginWinter, cut, takeFeast, inspect, take, toLook, toSell, type Week } from '../src/core/week';
import type { Verdict } from '../src/core/why';

const finish = (w: Week, p: Plan) => { while (w.phase === 'cut' || w.phase === 'open') w = w.phase === 'cut' ? cut(w, 0.2) : toSell(w); return market(w, p); };
export interface Tally { 朝: number; 前の万円: number; 直した後: number }
export function truthTest(from: number, n: number, p: Plan = PLANS.band, fall: boolean | 'winter' = false) {
  const sum: Record<string, { n: number; a: number; b: number }> = {}, risk = Array.from({ length: 11 }, () => [0, 0, 0, 0] as [number, number, number, number]); let lost = 0, blamed = 0;
  const add = (k: string, a: number, b: number) => { const o = (sum[k] ??= { n: 0, a: 0, b: 0 }); o.n++; o.a += a; o.b += b; };
  for (let s = from; s < from + n; s++) { let w = fall === 'winter' ? beginWinter(s) : fall ? beginAutumn(s) : begin(s); for (let d = 0; d < SUMMER; d++) {
    if (dayOf(w.day).hatsu) break; if (dayOf(w.day).shut) { w = evening(playDay(w, p), p); continue; }
    let a = w; a.orders.forEach((_, i) => { a = take(a, i, true); }); a = scout(toLook(takeFeast(a, true)), p); const done = finish(auctions(a, p), p), h = done.haul[0], c = h?.account;
    if (h && c && done.haul.length === 1) {
      const k = Math.round(c.peril * 10), sly = c.trick !== null; risk[k]![2]++; if (c.real < 0) risk[k]![3]++; if (!sly) { risk[k]![0]++; if (c.real < 0) risk[k]![1]++; } const yen = (x: Week) => x.past.at(-1)!.yen;
      if (c.real < 0) { lost++; if ((['tricked', 'people', 'unseen', 'chase'] as Verdict[]).includes(c.verdict)) blamed++;
        if (c.verdict === 'tricked') add('騙された→騙し方を知って競る', yen(done), yen(finish(auctions({ ...a, tricks: [...TRICKS] }, p), p)));
        if (c.verdict === 'people') add('人の動き→降りた時に手を下ろす', yen(done), -12000);
        if (c.verdict === 'chase') add('追いすぎ→5割の手前で下ろす', yen(done), yen(finish(auctions(a, { ...PLANS.band, dare: 0.4 }), p)));
        if (c.swap) { const t = c.swap, b: Week = { ...a, time: 1, fish: a.fish.map((f) => { if (f.id !== t.fish) return f; const seen = { ...f.seen }; delete seen[t.at]; return { ...f, seen }; }) }; add('賭けの後の一言→一刻を回す', yen(done), yen(finish(auctions(inspect(b, h.id, t.to), p), p))); } } }
    w = evening(done, p); } }
  const r = (x: number) => +(x / 1e4).toFixed(1); return { 直して: Object.fromEntries(Object.entries(sum).map(([k, o]) => [k, { 朝: o.n, 前の万円: r(o.a / o.n), 直した後: r(o.b / o.n) } satisfies Tally])), 見込み: risk.map(([m, l, M, L], i) => ({ 出した数: i / 10, 朝: m, 損: m ? +(l / m).toFixed(2) : 0, 騙しも込みの朝: M, 騙しも込みの損: M ? +(L / M).toFixed(2) : 0 })), 損のうち責めた割合: +(blamed / lost).toFixed(2), 損の朝: lost };
}
if (!process.env.VITEST && !process.env.QUIET) { const t = truthTest(Number(process.argv.at(-1)) || 1, 150, PLANS.odds); console.table(t.直して); console.table(t.見込み); console.log('損の朝', t.損の朝, '責めた割合', t.損のうち責めた割合); }
