/** 初競りと、借りからの這い上がりの確かめ。核の数だけ分けて走らせる。例: npx vite-node scripts/hatsu.ts -- 200 1 mix,purse,purse+300 ／ +300 は元手を300万円多く。借りから秋を始めるなら: DEBT=1 … mix,greedy ／ 初競りでいくらまで損をしてよいか: PRIDE=90000000 */
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { PLANS, evening, playDay, playWinter, type Plan } from '../src/core/bot';
import { AUTUMN, LAST, SUMMER } from '../src/core/days';
import { START3, begin, toAutumn, type Week } from '../src/core/week';

const a = process.argv.slice(2).filter((x) => x !== '--'), n = Number(a[0] ?? 200), from = Number(a[1] ?? 1), keys = (a[2] ?? 'mix,purse').split(','), part = a[3] === undefined ? null : Number(a[3]), P = cpus().length, DEBT = !!process.env.DEBT;
interface Row { yen: number; got: string; price: number; last: number; net: number; owed: boolean; asks: number; vows: number }
/** 手元20万・借り40万で、夏を終えた人 */
const debt = (s: number, p: Plan, clean = false): Week => { let w = toAutumn({ ...begin(s), day: SUMMER, phase: 'end', cash: clean ? 1100000 : 200000, owed: clean ? 0 : 400000, ups: ['cold'], tricks: ['patch'], trust: { sushi: 1, kappo: 1, shokudo: 1, shidashi: 1 } }); while (w.phase !== 'end') w = evening(playDay(w, p), p); return w; };
const row = (k: string, s: number): Row => { const [name, more] = k.split('+') as [keyof typeof PLANS, string?], p: Plan = process.env.PRIDE ? { ...PLANS[name], pride: Number(process.env.PRIDE) } : PLANS[name], w = DEBT ? debt(s, p, more === 'clean') : playWinter(s, p, LAST - AUTUMN, more ? { cash: START3.cash + Number(more) * 10000 } : {}), d = w.past.at(-1)!; return { yen: w.past.reduce((x, q) => x + q.yen, 0) - (DEBT ? 0 : d.yen), got: w.close ?? '', price: DEBT ? 0 : w.taken[0]!.price * w.fish[0]!.kg, last: d.yen, net: w.cash - w.owed, owed: w.owed > 0, asks: w.ring.calls.length + w.ring.mates.length, vows: w.pledges.length }; };
if (part !== null) process.stdout.write(JSON.stringify(keys.map((k) => { const o: Row[] = []; for (let i = part; i < n; i += P) o.push(row(k, from + i)); return o; })));
else {
  const all = await Promise.all(Array.from({ length: P }, (_, i) => new Promise<Row[][]>((ok) => { const c = spawn('npx', ['vite-node', 'scripts/hatsu.ts', '--', String(n), String(from), keys.join(','), String(i)], { stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; c.stdout.on('data', (d: Buffer) => { s += d.toString(); }); c.on('close', () => ok(JSON.parse(s) as Row[][])); })));
  const m = (x: number[]) => x.reduce((p, q) => p + q, 0) / Math.max(1, x.length), man = (x: number) => +(x / 1e4).toFixed(1); console.table(Object.fromEntries(keys.map((k, i) => { const r = all.flatMap((x) => x[i]!), w = r.filter((x) => x.got === 'solo' || x.got === 'ring'), no = r.filter((x) => !w.includes(x)); return [k, { ふだんのもうけ: man(m(r.map((x) => x.yen))), 終わりの手元: man(m(r.map((x) => x.net))), 借り残り: +m(r.map((x) => +x.owed)).toFixed(3), ...(DEBT ? {} : { 落とす: +(w.length / r.length).toFixed(3), うち組む: +(r.filter((x) => x.got === 'ring').length / r.length).toFixed(3), 落ちた額: man(m(r.map((x) => x.price))), 落とした人の当日: man(m(w.map((x) => x.last))), 落とした人の手元: man(m(w.map((x) => x.net))), 落とさない人の手元: man(m(no.map((x) => x.net))), 得で落とした: +(w.filter((x) => x.last >= 0).length / Math.max(1, w.length)).toFixed(2), 頼み: +m(r.map((x) => x.asks)).toFixed(2), 約束: +m(r.map((x) => x.vows)).toFixed(2) }) }]; })));
}
