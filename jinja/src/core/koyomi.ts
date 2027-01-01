/** 七日の暦。誰がいつ、どの口から来て、誰と会わせたいか。刻は十八時からの分 */
import type { Thing, Who } from './hito';
export type Sky = 'fine' | 'rain' | 'early';
/** meet 会わせたい　apart 今夜だけは、そっと */
export interface Ask { a: Who; b: Who; kind: 'meet' | 'apart' }
export interface Call { who: Who; come: 0 | 1 | 2; go: 0 | 1 | 2; at: number }
export interface Day { sky: Sky; calls: readonly Call[]; asks: readonly Ask[]; /** この朝から棚に並ぶ物 */ fresh: readonly Thing[]; /** この日に建つ物 */ build?: 'shrine' }
const meet = (a: Who, b: Who): Ask => ({ a, b, kind: 'meet' }), apart = (a: Who, b: Who): Ask => ({ a, b, kind: 'apart' }), call = (who: Who, come: 0 | 1 | 2, go: 0 | 1 | 2, at: number): Call => ({ who, come, go, at });
/** 土地の種。画で見て、機械で七日を通して選んだ */
export const LAND = 1;
export const DAYS: readonly Day[] = [
  { sky: 'fine', fresh: ['bench', 'basin', 'sapling', 'stones'], asks: [meet('haru', 'gen')], calls: [call('haru', 2, 0, 6), call('gen', 0, 2, 15)] },
  { sky: 'fine', fresh: ['andon', 'board', 'hedge'], asks: [meet('mio', 'tatsu'), apart('gen', 'tatsu')], calls: [call('gen', 1, 1, 2), call('tatsu', 1, 2, 17), call('mio', 0, 0, 29)] },
  { sky: 'rain', fresh: ['lamp', 'kasa'], build: 'shrine', asks: [meet('haru', 'shizu'), meet('haru', 'gen')], calls: [call('haru', 2, 2, 8), call('shizu', 1, 1, 14), call('gen', 0, 1, 20), call('mio', 1, 0, 34)] },
  { sky: 'fine', fresh: ['gate', 'bell', 'plank'], asks: [meet('tatsu', 'shu'), meet('mio', 'tatsu'), apart('gen', 'shu')], calls: [call('gen', 0, 0, 6), call('shu', 2, 1, 17), call('tatsu', 0, 2, 21), call('mio', 0, 1, 36)] },
  { sky: 'early', fresh: ['flowers', 'kettle'], asks: [meet('kiku', 'rin'), meet('haru', 'shizu'), apart('haru', 'kiku')], calls: [call('kiku', 2, 1, 8), call('haru', 1, 2, 13), call('rin', 1, 2, 29), call('shizu', 1, 1, 29)] },
  { sky: 'fine', fresh: [], asks: [meet('tatsu', 'shu'), meet('kiku', 'rin'), meet('gen', 'tatsu')], calls: [call('shu', 0, 2, 4), call('kiku', 2, 2, 20), call('tatsu', 1, 2, 25), call('rin', 0, 0, 35), call('gen', 0, 0, 46)] },
  { sky: 'fine', fresh: [], asks: [meet('haru', 'gen'), meet('mio', 'tatsu'), meet('shizu', 'shu'), meet('kiku', 'rin')], calls: [call('gen', 2, 2, 3), call('kiku', 2, 2, 16), call('shu', 2, 1, 18), call('haru', 0, 0, 21), call('mio', 2, 2, 32), call('rin', 0, 1, 33), call('tatsu', 1, 0, 40), call('shizu', 1, 2, 50)] },
];
