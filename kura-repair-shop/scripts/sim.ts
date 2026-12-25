/** 釣り合いの確認。例: npm run sim -- 300 */
import { CASE_IDS, UPGRADES } from '../src/engine';
import { playRun, type Hand } from '../src/engine/bot';

const n = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 200);
for (const how of ['careful', 'plain', 'rough', 'idle'] as Hand[]) {
  const runs = Array.from({ length: n }, (_, i) => playRun(i + 1, how).state), avg = (f: (s: (typeof runs)[number]) => number) => runs.reduce((a, s) => a + f(s), 0) / n;
  const worth = avg((s) => s.yen + s.upgrades.reduce((a, u) => a + UPGRADES[u].price, 0));
  console.log(how.padEnd(8), `手持ち ¥${Math.round(avg((s) => s.yen)).toLocaleString()}`, `設備込み ¥${Math.round(worth).toLocaleString()}`, `評判 ${avg((s) => s.rep).toFixed(1)}`, `屏風が宵山に間に合う ${Math.round(avg((s) => (s.keeps.some((k) => k.story === 'byobu') ? 100 : 0)))}%`, `物語 ${avg((s) => s.keeps.length).toFixed(1)}/${CASE_IDS.length}`, `深い縁 ${avg((s) => Object.values(s.bond).filter((b) => b >= 2).length).toFixed(1)}人`, `底値 ¥${Math.round(avg((s) => Math.min(...s.history.map((h) => h.yen))))}`, `納品 ${avg((s) => s.stats.delivered).toFixed(1)}`, `売上 ${avg((s) => s.stats.sold).toFixed(1)}点`, `設備 ${avg((s) => s.upgrades.length).toFixed(1)}`);
}
