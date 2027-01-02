/** 機械の一年を、日ごとの手として書き出す。playT.mjs が画面でなぞる。引数：始めの日 終わりの日 種。始めの日までは画面を使わずに進め、その状態を start に入れる */
import { dice } from '../src/core/rng';
import { N } from '../src/core/land';
import { BOOK as b } from '../src/core/nen/koyomi';
import { greedy, ready, tidy, worth } from '../src/core/botT';
import { act, bar, begin, choose, pass, shelf, spec, total, type Toshi } from '../src/core/toshi';
const from = Number(process.argv[2] ?? 0), to = Math.min(b.days.length, Number(process.argv[3] ?? b.days.length)), r = dice(Number(process.argv[4] ?? 3) * 31 + 7), WANT = ['gate', 'azuma', 'mizuya', 'haiden', 'butai'];
const days: unknown[] = []; let s: Toshi = begin(b), start: Toshi | null = null;
/** 鳥居と普請は、置けるなら一つずつ必ず建てる。手仕事の場面を通すため */
function day(s: Toshi) { let x = tidy(b, ready(b, s), r); const have = new Set(s.areas.flatMap((a) => a.puts.map((p) => p.kind))), k = WANT.find((w) => shelf(b, x).includes(w) && !have.has(w) && x.zai >= spec(b, w).cost); if (k) { let v = -1, best = x; for (let at = 0; at < N; at++) if (!bar(b, x, { t: 'put', kind: k, at })) { const q = act(b, x, { t: 'put', kind: k, at }), w = worth(b, q) + r() * 0.1; if (w > v) { v = w; best = q; } } x = best; } return greedy(b, x, r, 0.6); }
/** 画面では、手仕事を必ず終えてから昼になる。点には関わらない */
const craft = (s: Toshi): Toshi => ({ ...s, moss: s.moss ?? 1, craft: Object.fromEntries(['gate', 'mizuya', 'haiden', 'butai'].filter((k) => s.craft[k] !== undefined || s.areas.some((a) => a.puts.some((p) => p.kind === k && !p.left))).map((k) => [k, s.craft[k] ?? 0])) });
while (s.day < to) { if (s.day === from) { const gift = process.env.GIFT; /* 手仕事の場面だけを見る時。あと一日で建つ普請を、初めから置いておく */ if (gift) { const o = Array.from({ length: N }, (_, at) => at).filter((at) => !bar(b, { ...s, zai: 99, ops: [] }, { t: 'put', kind: gift, at }))[7]!; s = { ...s, zai: 10, areas: s.areas.map((q, i) => (i === s.area ? { ...q, puts: [...q.puts, { kind: gift, at: o, left: 1 }] } : q)) }; } start = s; } let x = day(s); if (b.days[s.day]!.alt) { const y = day(choose(b, s, 1)); if (worth(b, y) > worth(b, x) || (worth(b, y) === worth(b, x) && s.day % 4 === 3)) x = y; } if (s.day >= from) days.push({ day: s.day, side: x.side, swept: x.swept, ops: x.ops }); s = pass(b, craft(x)); }
console.log(JSON.stringify({ from, to, start, days, score: total(s), zai: s.zai, te: s.te, end: s }));
