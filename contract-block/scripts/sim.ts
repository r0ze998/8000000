/** 使い方: npm run sim -- [回数] [方針] [開始シード]。釣り合いの確認用 */
import { ACTOR_IDS, BAL, RESIDENTS, plotsOf, worth, type GameState } from '../src/engine';
import { playRun, type Policy } from '../src/engine/bot';

// 数値を試すとき: BAL='{"rash":0.3}' npm run sim -- 30 sharp
Object.assign(BAL, JSON.parse(process.env.BAL ?? '{}'));
const args = process.argv.slice(2).filter((a) => a !== '--');
const n = Number(args[0] ?? 100), from = Number(args[2] ?? 1);
const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length));
for (const policy of (args[1] ? [args[1]] : ['sharp', 'pairs', 'honest', 'gambler', 'random', 'idle']) as Policy[]) {
  const ends: Record<string, number> = {}, champ: Record<string, number> = {}, rank: number[] = [], w: number[] = [], top: number[] = [], steps: number[] = [];
  const c = { insolvent: 0, rent: 0, taken: 0, patched: 0, claims: 0, sold: 0, lost: 0 };
  const curve = Array.from({ length: BAL.lastTurn + 1 }, () => ({ you: [] as number[], best: [] as number[], broke: 0, home: [] as number[], opp: 0 }));
  for (let i = 0; i < n; i++) {
    const { state: s, commands } = playRun(from + i, policy, (t: GameState, ev, cmd) => {
      for (const e of ev) {
        if (e.t === 'seized') { c[e.reason]++; curve[t.turn]!.broke++; }
        if (e.t === 'taken') c.taken++; if (e.t === 'patched') c.patched++; if (e.t === 'claim') c.claims++;
        if (e.t === 'sold') { if (e.to) c.sold++; else c.lost++; }
      }
      if (cmd.c === 'endTurn') { const k = curve[t.turn]!; k.you.push(worth(t, 'you')); k.best.push(Math.max(...ACTOR_IDS.slice(1).map((id) => worth(t, id)))); k.home.push(plotsOf(t, 'you').length); }
    });
    const e = s.ending!, at = e.ranking.findIndex((r) => r.id === 'you');
    ends[e.kind] = (ends[e.kind] ?? 0) + 1; rank.push(at + 1); w.push(e.ranking[at]!.worth); top.push(e.ranking.find((r) => r.id !== 'you')!.worth); steps.push(commands.length);
    const b = e.ranking[0]!.id; const k = b === 'you' ? 'あなた' : RESIDENTS[b].kind; champ[k] = (champ[k] ?? 0) + 1;
  }
  console.log(`\n■ ${policy} ×${n}`, ends, `平均順位 ${(rank.reduce((a, b) => a + b, 0) / n).toFixed(1)} 資産 ${avg(w)} / AI首位 ${avg(top)} 操作 ${avg(steps)}`);
  console.log('  優勝', champ, ' 1ゲームあたり', Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(v / n).toFixed(1)])));
  console.log('  日ごと 自分/首位/区画/破綻:', curve.slice(1).map((k, i) => `${i + 1}:${avg(k.you)}/${avg(k.best)}/${(k.home.reduce((a, b) => a + b, 0) / Math.max(1, k.home.length)).toFixed(1)}/${(k.broke / n).toFixed(1)}`).join('  '));
}
