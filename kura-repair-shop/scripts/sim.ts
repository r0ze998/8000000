/** 釣り合いの確認。例: npm run sim -- 300 ／ 方針の比べ: npm run sim -- 60 tier（tier・deal・vow・finish・look・debt・up・skill・level・rush） */
import { CASE_IDS, UPGRADES, type UpgradeId } from '../src/engine';
import { PLANS, netOf, playRun, type Hand, type Plan } from '../src/engine/bot';

const args = process.argv.slice(2), n = Number(args.find((a) => /^\d+$/.test(a)) ?? 200), sets = args.filter((a) => /^[a-z]+$/.test(a));
const base = PLANS.careful, level = (k: 'easy' | 'usual' | 'hard') => ({ hand: k, eye: k, till: k });
/** 手の出来ごとに、方針を一つだけ替えて比べる */
const COMPARE: Record<string, [string, Partial<Plan>][]> = {
  tier: [['場に応じて', {}], ['適正だけ', { tier: 'fair' }], ['強気だけ', { tier: 'bold' }], ['付く最高の札', { tier: 'top' }]],
  deal: [['読んで返す', {}], ['いつも譲る', { deal: 'take' }], ['いつも一段だけ', { deal: 'once' }], ['いつも値札まで', { deal: 'ask' }], ['相手にしない', { deal: 'none' }]],
  vow: [['場に応じて', {}], ['堅く', { vow: 'safe' }], ['いつもきれいに', { vow: 'neat' }], ['いつも最上に', { vow: 'vow' }]],
  finish: [['場に応じて', {}], ['品に合うもの', { finish: 'suits' }], ['金だけ', { finish: 'gold' }], ['朱だけ', { finish: 'red' }], ['銀だけ', { finish: 'silver' }], ['共直しだけ', { finish: 'tomo' }]],
  look: [['要る所だけ', {}], ['一目ずつ', { look: 'one' }], ['端から全部', { look: 'both' }], ['見ない', { look: 'none' }]],
  debt: [['早めに払う', {}], ['期日に払う', { debt: 'pay' }], ['いつも待たせる', { debt: 'wait' }]],
  up: [['設備を買う', {}], ['買わない', { up: false }], ...(Object.keys(UPGRADES) as UpgradeId[]).map((u): [string, Partial<Plan>] => [UPGRADES[u].name.ja, { up: [u] }])], rush: [['間に合うなら急ぐ', {}], ['急がない', { rush: false }], ['いつも急ぐ', { rush: true }]],
  grace: [['いつもどおり', {}], ['半分', { grace: 'half' }], ['四話は頂かない', { grace: 'four' }], ['すべて頂かない', { grace: 'free' }]], heir: [['見込みで決める', {}], ['必ず買い戻す', { heir: 'always' }], ['見送る', { heir: 'never' }]],
  level: [['穏やか', { temper: level('easy') }], ['一人前', {}], ['名工', { temper: level('hard') }]],
};
function show(name: string, how: Hand | Plan) {
  const runs = Array.from({ length: n }, (_, i) => playRun(i + 1, how)), avg = (f: (x: (typeof runs)[number]) => number) => runs.reduce((a, x) => a + f(x), 0) / n, w = runs.map((x) => netOf(x.state)).sort((a, b) => a - b), at = (q: number) => Math.round(w[Math.floor(n * q)]! / 100) / 10;
  console.log(name.padEnd(12, '　'), `身代 ${(avg((x) => netOf(x.state)) / 1000).toFixed(1)}千 [${at(0.1)}〜${at(0.9)}]`, `評判 ${avg((x) => x.state.rep).toFixed(0)}`, `出来 ${['S', 'A', 'B', 'C'].map((g) => avg((x) => x.log.grade[g]!).toFixed(1)).join('/')}`, `払い切る ${Math.round(avg((x) => (x.log.late || x.log.pawn || x.state.debt.length ? 0 : 100)))}%`, `待ち ${avg((x) => x.log.late).toFixed(2)} 質 ${avg((x) => x.log.pawn).toFixed(2)}`, `粘り ${avg((x) => x.log.won).toFixed(1)}/${avg((x) => x.log.deals).toFixed(1)}`, `約束 ${(['safe', 'neat', 'vow'] as const).map((v) => avg((x) => x.log.vows[v]).toFixed(1)).join('/')}`, `売上 ${avg((x) => x.state.stats.sold).toFixed(1)}点 納品 ${avg((x) => x.state.stats.delivered).toFixed(1)}`, `屏風 ${Math.round(avg((x) => (x.state.keeps.some((k) => k.story === 'byobu') ? 100 : 0)))}% 物語 ${avg((x) => x.state.keeps.length).toFixed(1)}/${CASE_IDS.length}`, `茶碗 ${(['S', 'A', 'B', 'C', 'bought'] as const).map((k) => runs.filter((x) => x.log.heir === k).length).join('/')} 話 ${runs.filter((x) => x.state.heir.state !== 'none').length} 済 ${avg((x) => x.log.clear || 12).toFixed(1)}`, `日ごと ${[1, 3, 5, 7, 10].map((d) => (avg((x) => x.state.history[d - 1]?.yen ?? 0) / 1000).toFixed(1)).join(' ')}`);
}
if (!sets.length) for (const how of ['careful', 'plain', 'rough', 'idle'] as Hand[]) show({ careful: '丁寧', plain: 'ふつう', rough: '雑', idle: '何もしない' }[how], how);
for (const k of sets) { if (k === 'skill') { console.log('\n— skill'); for (const skill of [60, 68, 74, 80, 86, 92, 97]) show(`出来${skill}`, { ...base, skill }); continue; } for (const skill of [74, 80, 92]) { console.log(`\n— ${k}（手の出来 ${skill}）`); for (const [name, p] of COMPARE[k] ?? []) show(name, { ...base, skill, ...p }); } }
