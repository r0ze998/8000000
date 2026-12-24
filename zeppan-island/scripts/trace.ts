/** 1ランの全記録を表示する。使い方: npx vite-node scripts/trace.ts 種 方針 */
import { playRun, type Policy } from '../src/engine/bot';
const { state } = playRun(Number(process.argv[2] ?? 1), { policy: (process.argv[3] ?? 'steady') as Policy });
for (const l of state.log) console.log(`${l.day}${l.secret ? ' *' : '  '} ${l.text}`);
console.log(state.ending, state.actors.you.gold);
