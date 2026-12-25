/** 使い方: npx vite-node scripts/chain.ts -- [回数] [開始シード]。連鎖の長さごとの使われ方と伸びを測る */
import { opportunities } from '../src/engine';
import { playRun } from '../src/engine/bot';

const [n = 20, from = 1] = process.argv.slice(2).filter((a) => a !== '--').map(Number);
const used = [0, 0, 0, 0, 0], days = Array.from({ length: 16 }, () => ({ two: 0, four: 0, n: 0 })), calls = { fired: 0, skipped: 0, both: 0 };
let shops = 0, linked = 0, prev = -1;
for (let i = 0; i < n; i++) playRun(from + i, 'sharp', (s, ev, cmd) => {
  if (cmd.c === 'use') used[cmd.steps.length]!++;
  for (const e of ev) { if (e.t === 'call') { if (e.why) calls.skipped++; else calls.fired++; } if (e.t === 'news' && e.news.text.startsWith('【共倒れ】')) calls.both++; }
  if (s.phase !== 'day' || s.turn === prev || s.ap < 3) return;
  prev = s.turn;
  const two = opportunities(s, 'you', { pairs: true })[0]?.ev ?? 0, four = opportunities(s, 'you', { pairs: true, depth: 4 })[0]?.ev ?? 0, d = days[s.turn]!;
  d.two += Math.max(0, two); d.four += Math.max(0, four); d.n++;
  for (const p of s.plots) if (p.contract) { shops++; if (p.contract.call) linked++; }
});
console.log(JSON.stringify({ used: used.slice(1), callsPerGame: Object.fromEntries(Object.entries(calls).map(([k, v]) => [k, +(v / n).toFixed(1)])), linked: +(linked / shops).toFixed(2) }));
console.log(days.slice(1).map((d, i) => `${i + 1}:${Math.round(d.two / d.n)}→${Math.round(d.four / d.n)}`).join('  '));
