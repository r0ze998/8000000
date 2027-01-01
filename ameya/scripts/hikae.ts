/** 途中の日から見るための控えを作る。npx vite-node scripts/hikae.ts 5 > shots/day5.json */
import { pulled } from '../src/core/bot';
import { blank, type Design } from '../src/core/kumi';
import { pack } from '../src/core/save';
import { buy, cook, openShop, serve, settle, sleep, start, type State } from '../src/core/shop';
import { TEHON, cover, dye, mirror } from '../src/core/tehon';
const to = Number(process.argv.find((a) => /^[1-7]$/.test(a)) ?? 5), draw = (...p: [Parameters<typeof cover>[0], number, Design['rim'], 'six' | 'pair' | 'none'][]) => { const d = blank(); p.forEach(([k, i, c, m]) => mirror(m, cover(k, i)).forEach((j) => (d.cells[j] = c))); d.rim = p[0]![2]; return d; };
const ds: [Design, string][] = [[dye(TEHON.sun, 1), '祭の朝'], [TEHON.hana, '桃の輪'], [draw(['petal', 66, 'pink', 'six'], ['dot', 45, 'yellow', 'none'], ['dot', 88, 'green', 'six']), '手まり唄'], [TEHON.face, 'にこにこ'], [draw(['wave', 30, 'blue', 'pair'], ['wave', 60, 'blue', 'pair'], ['dot', 75, 'pink', 'pair']), '川風'], [dye(TEHON.mari, 2), '千代紙'], [draw(['star', 45, 'red', 'none'], ['dot', 88, 'yellow', 'six']), '一番星']];
let s: State = start(3), n = 0; while (s.day < to) { while (s.pots) { const [d, w] = ds[n++ % ds.length]!; s = cook(s, d, pulled(0.8, n), w).s; } s = openShop(settle(s)); while (s.phase === 'open') s = serve(s)!.s; if (s.day === 3) s = buy(s, 'shelf'); s = sleep(s); } console.log(pack(s, null));
