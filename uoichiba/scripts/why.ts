/** 振り返りが嘘をつかないかの確かめ。損した朝の、名指しした訳だけを正して同じ朝をやり直し、もうけの変わり方を見る。比べのため、名指ししなかった方を正したときも出す */
import { PLANS, auctions, evening, market, scout } from '../src/core/bot';
import { LOOKS, TRICKS, type Fish, type Key } from '../src/core/fish';
import { begin, cut, take, toLook, toSell, type Week } from '../src/core/week';

export function truthTest(from: number, n: number, days = 7) {
  const out: Record<string, { n: number; before: number; after: number; other: number; m: number }> = {}, p = PLANS.eyes, finish = (w: Week) => { while (w.phase === 'cut' || w.phase === 'open') w = w.phase === 'cut' ? cut(w, 0.2) : toSell(w); return market(w, p); };
  for (let s = from; s < from + n; s++) { let w = begin(s); for (let d = 0; d < days; d++) {
    let a = w; a.orders.forEach((_, i) => { a = take(a, i, true); }); a = scout(toLook(a), p); const done = finish(auctions(a, p)), h = done.haul[0], acc = h?.account, line = acc?.lines[0];
    if (h && acc && acc.real < 0 && line?.key && acc.main !== 'over') {
      const again = (k: Key) => { const fix = (x: Fish): Fish => { if (x.id !== h.id) return x; const seen: Fish['seen'] = { ...x.seen }; for (const l of LOOKS) if (seen[l]?.[k] !== undefined) seen[l] = { ...seen[l], [k]: x.truth[k] }; if (k === 'burn') seen.dig = { burn: x.truth.burn }; else if (k === 'fat') seen.belly = { fat: x.truth.fat }; else seen.tail = { ...(seen.tail ?? {}), hue: x.truth.hue }; return { ...x, ...(k === 'burn' ? { gear: x.gear === 'purse' ? ('trap' as const) : x.gear } : k === 'hue' ? { iced: false } : { days: 2 as const }), seen }; }; return finish(auctions({ ...a, fish: a.fish.map(fix), tricks: [...TRICKS] }, p)).past.at(-1)!.yen; };
      const o = (out[line.cause] ??= { n: 0, before: 0, after: 0, other: 0, m: 0 }), least = acc.lines.filter((l) => l.key).at(-1)!; o.n++; o.before += done.past.at(-1)!.yen; o.after += again(line.key); if (least.key !== line.key) { o.m++; o.other += again(least.key!); }
    } w = evening(done, p); } }
  return Object.fromEntries(Object.entries(out).map(([k, o]) => [k, { 朝: o.n, 前の万円: +(o.before / o.n / 1e4).toFixed(1), 正した後: +(o.after / o.n / 1e4).toFixed(1), 別を正した後: +(o.other / Math.max(1, o.m) / 1e4).toFixed(1) }]));
}
if (process.argv.some((a) => a.endsWith('why.ts'))) console.table(truthTest(Number(process.argv.at(-1)) || 1, 150));
