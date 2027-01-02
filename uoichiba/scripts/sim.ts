/** 釣り合いの確かめ。核の数だけ分けて同時に走らせる。例: npm run sim -- 300 ／ 始めの種と遊び方を変える: npm run sim -- 2000 100001 both,eyes */
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { PLANS, playWeek, type Plan } from '../src/core/bot';
import type { Past } from '../src/core/week';
import { PURSE } from '../src/core/week';
import { LAST } from '../src/core/days';

const args = process.argv.slice(2).filter((a) => a !== '--'), n = Number(args[0] ?? 300), from = Number(args[1] ?? 1), only = args[2] && args[2] !== '-' ? args[2].split(',') : null, part = args[3] === undefined ? null : Number(args[3]), P = cpus().length, span = Number(process.env.DAYS ?? 7);
interface Row { cash: number; owed: number; lent: boolean; ups: number; trust: number; past: Pick<Past, 'day' | 'yen' | 'bought' | 'result'>[]; main: (string | null)[] }
const sets: [string, Plan][] = (Object.entries(PLANS) as [string, Plan][]).filter(([k]) => !only || only.includes(k)).flatMap(([k, p]): [string, Plan][] => (k === 'both' && span === 7 ? [0, 1, 2, 3].map((s) => [`${k} 人${s}`, { ...p, spend: s }]) : k === 'shadow' ? [1, 1.1, 1.25].map((s) => [`${k} x${s}`, { ...p, shadow: s }]) : process.env.DARE && p.dare !== undefined ? process.env.DARE.split(',').map((x) => [`${k} ${x}`, { ...p, dare: Number(x) }]) : [[k, p]]));
if (part !== null) { const out = sets.map(([, p]) => { const a: Row[] = []; for (let i = part; i < n; i += P) { const w = playWeek(from + i, p, span); a.push({ cash: w.past.reduce((x, d) => x + d.yen, 0), owed: w.owed, lent: w.cash - w.owed < PURSE, ups: w.ups.length, trust: Object.values(w.trust).reduce((x, y) => x + y, 0) / 4, past: w.past.map(({ day, yen, bought, result }) => ({ day, yen, bought, result })), main: w.past.map((d) => d.main) }); } return a; }); process.stdout.write(JSON.stringify(out)); }
else {
  const all = await Promise.all(Array.from({ length: P }, (_, k) => new Promise<Row[][]>((ok, no) => { const c = spawn('npx', ['vite-node', 'scripts/sim.ts', '--', String(n), String(from), only?.join(',') ?? '-', String(k)], { stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; c.stdout.on('data', (d: Buffer) => { s += d.toString(); }); c.on('close', () => { try { ok(JSON.parse(s) as Row[][]); } catch (e) { no(e as Error); } }); })));
  const rows: Record<string, unknown> = {}; sets.forEach(([k], i) => { const ws = all.flatMap((a) => a[i]!), days = ws.flatMap((w) => w.past.map((d, j) => ({ ...d, main: w.main[j] }))), buy = days.filter((d) => d.bought), lose = buy.filter((d) => d.result < 0), of = (c: string) => +(lose.filter((d) => d.main === c).length / Math.max(1, lose.length)).toFixed(2);
    rows[k] = { 合計万円: Math.round(ws.reduce((a, w) => a + w.cash, 0) / ws.length / 1000) / 10, 買う: +(buy.length / days.length).toFixed(2), 損: +(lose.length / Math.max(1, buy.length)).toFixed(3), 賭: of('bet'), 騙: of('tricked'), 人: of('people'), 余: of('unseen'), 手: of('hand'), 追: of('chase'), 終わりに借り: +(ws.filter((w) => w.owed > 0).length / ws.length).toFixed(2), 品: +(ws.reduce((a, w) => a + w.ups, 0) / ws.length).toFixed(1), 付合: +(ws.reduce((a, w) => a + w.trust, 0) / ws.length).toFixed(2), 日ごと: Array.from({ length: LAST }, (_, i) => i + 1).filter((d) => d <= span).map((d) => Math.round(days.filter((x) => x.day === d).reduce((a, x) => a + x.yen, 0) / ws.length / 1000) / 10).join(' ') }; }); console.table(rows);
}
