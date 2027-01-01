/** 途中の日から見るための控えを作る。npx vite-node scripts/hikae.ts 8 > shots/day8.json */
import { PLANS, playMonth } from '../src/core/bot';
import { pack } from '../src/core/save';
import { nextWeek, sleep } from '../src/core/shop';
const to = Number(process.argv.find((a) => /^([1-9]|1\d|2[0-8])$/.test(a)) ?? 8); let s = playMonth(3, PLANS.read, to - 1); if (s.phase === 'night') s = sleep(s); if (s.phase === 'week') s = nextWeek(s); s = { ...s, book: s.book.map((p) => ({ ...p, name: p.name })) }; console.log(pack(s, null));
