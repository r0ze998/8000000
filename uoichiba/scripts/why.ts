/** 振り返りが嘘をつかないかの確かめ。損した朝の、名指しした訳だけを正して同じ朝をやり直し、もうけの変わり方を見る */
import { PLANS, auctions, playDay, scout } from '../src/core/bot';
import { LAST } from '../src/core/days';
import { LOOKS, TRICKS, type Fish } from '../src/core/fish';
import { begin, cut, profit, sell, take, toLook, toSell, tomorrow, wonFish, quote, left, type Week } from '../src/core/week';
import { SHOPS } from '../src/core/shops';

export function truthTest(from: number, n: number) {
  const out: Record<string, { n: number; before: number; after: number }> = {}; const p = PLANS.eyes, finish = (w: Week) => { while (w.phase === 'cut') w = cut(w, 0.2); w = toSell(w); while (w.phase === 'sell') { let b = -1, g = w; for (const q of new Set(left(w))) for (const s of SHOPS) { const y = quote(w, q, s, false); if (y > b) { b = y; g = sell(w, q, s); } } w = g; } return w; };
  for (let s = from; s < from + n; s++) { let w = begin(s); for (let d = 0; d < LAST; d++) {
    let a = w; if (a.phase === 'order') { a.orders.forEach((_, i) => { a = take(a, i, true); }); a = toLook(a); } a = scout(a, p); const done = finish(auctions(a, p)), acc = done.past.at(-1)!.account, line = acc?.lines[0], f = wonFish(done);
    if (f && profit(done) < 0 && line?.key) { const k = line.key, fix = (x: Fish): Fish => { if (x.id !== f.id) return x; const seen = { ...x.seen }; for (const l of LOOKS) if (seen[l]?.[k] !== undefined) seen[l] = { ...seen[l], [k]: f.truth[k] }; if (k === 'burn') seen.dig = { burn: f.truth.burn }; else if (k === 'fat') seen.belly = { fat: f.truth.fat }; else seen.tail = { ...(seen.tail ?? {}), hue: f.truth.hue }; return { ...x, ...(k === 'burn' ? { gear: x.gear === 'purse' ? 'trap' as const : x.gear } : k === 'hue' ? { iced: false } : { days: 2 as const }), seen }; };
      const re = finish(auctions({ ...a, fish: a.fish.map(fix), tricks: [...TRICKS] }, p)), o = (out[line.cause] ??= { n: 0, before: 0, after: 0 }); o.n++; o.before += profit(done); o.after += profit(re); }
    w = tomorrow(done); } } return Object.fromEntries(Object.entries(out).map(([k, o]) => [k, { 朝: o.n, 前の万円: +(o.before / o.n / 1e4).toFixed(1), 正した後: +(o.after / o.n / 1e4).toFixed(1) }])); void playDay;
}
if (process.argv[1]?.includes('vite-node') || process.argv.some((a) => a.endsWith('why.ts'))) console.table(truthTest(Number(process.argv.at(-1)) || 1, 150));
