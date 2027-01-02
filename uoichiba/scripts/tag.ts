/** 途中の朝から始める「続きの札」を作る。例: npx vite-node scripts/tag.ts 12 3 rich > tag.txt（十二日目、種3、店に全部足した所）。十五日目からは秋 */
import { PLANS, playAutumn, playWeek, playWinter } from '../src/core/bot';
import { UPS, type Week } from '../src/core/week';
const a = process.argv.slice(2).filter((x) => x !== '--'), day = Number(a[0] ?? 8), seed = Number(a[1] ?? 3), how = a[2]; let w: Week = day > 28 ? playWinter(seed, PLANS.mix, day - 29) : day > 14 ? playAutumn(seed, PLANS.mix, day - 15) : playWeek(seed, PLANS.thumb, day - 1);
if (how === 'rich') w = { ...w, cash: 2500000, owed: 0, ups: [...UPS] }; if (how === 'owe') w = { ...w, cash: 260000, owed: 480000, ups: [] };
process.stdout.write(btoa(encodeURIComponent(JSON.stringify(w))));
