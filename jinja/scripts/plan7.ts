/** 機械の七日を、日ごとの手として書き出す。play7.mjs が画面でなぞる。node で束ねて使う */
import { play7, type Style } from '../src/core/bot7';
import { score } from '../src/core/nanoka';
const days: { swept: readonly number[]; ops: readonly unknown[] }[] = [], s = play7((process.argv[2] ?? 'near') as Style, Number(process.argv[3] ?? 3), 3, (q) => days.push({ swept: q.swept, ops: q.ops })); console.log(JSON.stringify({ score: score(s), zai: s.zai, te: s.te, puts: s.puts.length, days, end: s }));
