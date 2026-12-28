/** 使い方: npx vite-node scripts/trace.ts 種 [方針] [最終日]。1ゲームの全記事と、日ごとの金の総量を読む */
import { ACTOR_IDS, held, nameOf, ranking } from '../src/engine';
import { playRun, type Policy } from '../src/engine/bot';

const [seed = '1', policy = 'idle', until = '15'] = process.argv.slice(2).filter((a) => a !== '--');
playRun(Number(seed), policy as Policy, (s, ev, cmd) => {
  if (s.turn > Number(until) + 1) return;
  if (cmd.c !== 'endTurn' && cmd.c !== 'pass') console.log('  >', JSON.stringify(cmd).slice(0, 160));
  for (const e of ev) if (e.t === 'news') console.log(`${e.news.turn}日 ${e.news.text}`);
  if (cmd.c === 'endTurn') console.log(`── ${s.turn}日目 現金計 ${ACTOR_IDS.reduce((n, i) => n + s.actors[i].cash + held(s, i), 0)} ／ ${ranking(s).slice(0, 5).map((r) => `${nameOf(r.id)} ${r.worth}`).join(' ')} ／ あなた ${s.actors.you.cash}`);
});
