/** 使い方: npm run sim -- [回数] [方針] [出自]。釣り合いの確認用 */
import { ACTOR_IDS, distinct, nameOf, type OriginId } from '../src/engine';
import { playRun, type Policy } from '../src/engine/bot';

const args = process.argv.slice(2).filter((a) => a !== '--');
const n = Number(args[0] ?? 300);
const policies = args[1] ? [args[1] as Policy] : (['steady', 'random', 'idle'] as Policy[]);
const origin = (args[2] ?? 'drifter') as OriginId;
for (const policy of policies) {
  const kinds: Record<string, number> = {};
  const by: Record<string, number> = {};
  const deaths: Record<string, number> = {};
  let days = 0, steps = 0, bindings = 0, broken = 0, alarmYou = 0, stolen = 0, robbed = 0, reach = 0;
  const raid = { n: 0, win: 0, rounds: 0, form: 0, plays: 0 };
  const pit = [0, 1, 2].map(() => ({ n: 0, win: 0 }));
  const used = Array.from({ length: 13 }, () => ({ n: 0, edge: 0 }));
  const avg = Object.fromEntries(ACTOR_IDS.map((i) => [i, 0]));
  const gone = Array(10).fill(0);
  const lack = Array(10).fill(0);
  let stock = 0, gold = 0, leadGold = 0;
  for (let i = 0; i < n; i++) {
    const { state: s, commands } = playRun(i + 1, {
      policy, origin,
      onEvents: (ev) => ev.forEach((e) => {
        if (e.t === 'battle' && e.raid) raid.n++;
        if (e.t !== 'clash') return;
        const c = e.battle.last!;
        used[c.you]!.n++;
        used[c.you]!.edge += c.hit === 'foe' ? c.damage : c.hit === 'you' ? -c.damage : 0;
        if (!e.over) return;
        if (e.battle.raid) { raid.rounds += e.battle.round; raid.plays++; if (e.over === 'win') raid.win++; }
        else { const p = pit[e.battle.tier!]!; p.n++; if (e.over === 'win') p.win++; }
      }),
    });
    const e = s.ending!;
    kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
    if (e.by) by[nameOf(e.by)] = (by[nameOf(e.by)] ?? 0) + 1;
    if (e.cause) deaths[e.cause] = (deaths[e.cause] ?? 0) + 1;
    days += e.day; steps += commands.length; stolen += s.stats.stolen; robbed += s.stats.robbed;
    bindings += s.log.filter((l) => l.text.includes('10種を揃えた')).length;
    broken += s.log.filter((l) => l.text.includes('製本が破れた')).length;
    if (s.alarmed.includes('you')) alarmYou++;
    stock += s.listings.length / n; gold += s.actors.you.gold / n;
    leadGold += [...ACTOR_IDS].map((id) => s.actors[id]).sort((a, b) => distinct(b) - distinct(a))[0]!.gold / n;
    s.actors.you.cards.forEach((c, i) => { if (!c) lack[i]++; });
    if (s.binding?.actor === 'you') reach++;
    for (const id of ACTOR_IDS) avg[id]! += distinct(s.actors[id]) / n;
    for (let c = 0; c < 10; c++) if (s.log.some((l) => l.text.startsWith('絶版') && l.text.includes(`No.${String(c + 1).padStart(3, '0')}`))) gone[c]++;
  }
  const pc = (v: number) => `${((v / n) * 100).toFixed(0)}%`;
  console.log(`\n== ${policy}/${origin} n=${n}`);
  console.log('結末', Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, pc(v)])), '先着', by, '死因', deaths);
  console.log(`平均日数 ${(days / n).toFixed(1)} 手数 ${(steps / n).toFixed(0)} 製本開始 ${(bindings / n).toFixed(2)}/回 破れ ${(broken / n).toFixed(2)} 自分8葉 ${pc(alarmYou)} 奪った ${(stolen / n).toFixed(1)} 奪われた ${(robbed / n).toFixed(1)}`);
  console.log('最終葉数', Object.fromEntries(Object.entries(avg).map(([k, v]) => [k, +v!.toFixed(1)])), '絶版率', gone.map(pc).join(' '));
  console.log(`夜襲 ${(raid.n / n).toFixed(1)}/回 最後まで戦った ${raid.plays} 勝ち ${(100 * raid.win / Math.max(1, raid.plays)).toFixed(0)}% 平均 ${(raid.rounds / Math.max(1, raid.plays)).toFixed(1)}手 闘技場`, pit.map((p) => `${p.n}戦${(100 * p.win / Math.max(1, p.n)).toFixed(0)}%`).join(' '));
  console.log('札ごとの平均の差し引き', used.map((u, i) => `${i + 1}:${(u.edge / Math.max(1, u.n)).toFixed(1)}(${u.n})`).join(' '));
  console.log(`市の在庫 ${stock.toFixed(1)} 自分の金 ${gold.toFixed(0)} 首位の金 ${leadGold.toFixed(0)} 自分の欠け ${lack.map(pc).join(' ')}`);
}
