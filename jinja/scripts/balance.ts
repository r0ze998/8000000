/** 三人の機械に遊ばせる一切れ。まとめ役は balance.sh */
import { STYLES, play } from '../src/core/bot';
import { ashi } from '../src/core/ashi';
import { kei } from '../src/core/kei';
import { tsuchi } from '../src/core/tsuchi';
const all = { ashi, kei, tsuchi } as unknown as Record<string, typeof ashi>, [name = 'ashi', n = '60', part = '0', of = '1'] = process.argv.slice(2), out: string[] = [];
for (let s = 1 + Number(part); s <= Number(n); s += Number(of)) for (const how of STYLES) { const p = play(all[name]!, s, how, name === 'ashi' ? 6 : 12); out.push(JSON.stringify({ s, how, v: p.score, k: p.first.kind, at: p.first.at })); } console.log(out.join('\n'));
