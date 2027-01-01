/** 機械の先読みの手を書き出す。画面でなぞり、規則と同じ点になるか確かめるため。play.mjs の PLAN に渡す */
import { ashi } from '../src/core/ashi';
import { play } from '../src/core/bot';
import { kei } from '../src/core/kei';
import { tsuchi } from '../src/core/tsuchi';
const [name = 'ashi', seed = '1'] = process.argv.slice(2), t = ({ ashi, kei, tsuchi } as unknown as Record<string, typeof ashi>)[name]!, p = play(t, Number(seed), 'ahead', name === 'ashi' ? 6 : 12); console.log(JSON.stringify({ score: p.score, hands: t.hands, puts: p.state.puts }));
