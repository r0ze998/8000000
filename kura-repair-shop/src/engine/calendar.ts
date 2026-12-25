/** 暦。昭和三十九年（1964年）の京都。店の動く日だけを、実際の日付と曜日で並べる */
import type { L } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
export type Weather = 'rain' | 'clear' | 'cloud';
/** 弘法市は東寺で毎月21日、天神市は北野で毎月25日 */
export type Fair = 'kobo' | 'tenjin';
export interface Day { month: number; date: number; week: number; name: L; note: L; weather: Weather; fair: Fair | null }

/** 章の最後の日。七月十六日、宵山 */
export const LAST_DAY = 11;
export const FAIR_NAME: Record<Fair, L> = { kobo: l('東寺の弘法市', 'Kobo-ichi fair, Toji'), tenjin: l('北野の天神市', 'Tenjin-ichi fair, Kitano') };

/** 6月21日は日曜日 */
const weekOf = (month: number, date: number) => { let n = date - 21; for (let m = 6; m < month; m++) n += LONG[m - 1]!; return ((n % 7) + 7) % 7; };
const LONG = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const d = (month: number, date: number, name: L, weather: Weather, note: L): Day => ({ month, date, week: weekOf(month, date), name, note, weather, fair: date === 21 ? 'kobo' : date === 25 ? 'tenjin' : null });

const CHAPTER: readonly Day[] = [
  d(6, 21, l('弘法さん', 'Kobo-san'), 'clear', l('東寺さんの市の日。夜の明けきらんうちから、荷が並んでいる。', 'Market day at Toji. The stalls were out before sunrise.')),
  d(6, 25, l('天神さん', 'Tenjin-san'), 'rain', l('弘法さんが晴れやったら、天神さんは雨。よう言うたもんや。', 'Sun for Kobo-san, rain for Tenjin-san. So people say.')),
  d(6, 30, l('夏越の祓', 'Nagoshi, midsummer purification'), 'clear', l('半年の穢れを祓う日。水無月を食べて、建具を夏に替える。', 'The day to wash off half a year. Eat minazuki, and hang the summer screens.')),
  d(7, 1, l('吉符入', 'Kippu-iri, the festival opens'), 'rain', l('祇園さんの月が始まった。雨の向こうで、もう鉦の稽古をしている。', "Gion's month begins. Beyond the rain, someone is already practising the bells.")),
  d(7, 3, l('梅雨の底', 'The depth of the rains'), 'rain', l('降りこめられた日は、漆がよう乾く。', 'Shut in by rain. Lacquer sets well on days like this.')),
  d(7, 7, l('七夕', 'Tanabata'), 'clear', l('雨が上がった。路地の笹に、短冊が揺れている。', 'The rain has stopped. Paper wishes sway on the bamboo in the alley.')),
  d(7, 10, l('鉾建て', 'Raising the floats'), 'clear', l('四条の辻で、縄だけで鉾を組んでいる。夜には神輿洗。', 'At the Shijo crossings they are raising floats with nothing but rope. Tonight they wash the shrine.')),
  d(7, 12, l('曳初め', 'Hikizome, the first pull'), 'cloud', l('組み上がった鉾を、町内の子らが曳いている。', 'Children of the block are pulling the finished floats.')),
  d(7, 14, l('囃子の夜', 'Nights of the hayashi'), 'clear', l('日が落ちると、町じゅうがコンチキチンになる。', 'After dark, the whole town goes kon-chiki-chin.')),
  d(7, 15, l('宵々山', 'Yoi-yoiyama, two nights before'), 'cloud', l('旧家が格子を外し始めた。屏風を飾る家が、一軒、また一軒。', 'The old houses are taking down their lattices. One by one, the screens come out.')),
  d(7, 16, l('宵山', 'Yoiyama, the eve'), 'clear', l('駒形提灯に灯が入る。今夜、町ぜんたいが座敷になる。', 'The lanterns are lit. Tonight the whole town becomes one parlour.')),
];
const PLAIN = [l('油照り', 'Still heat'), l('夕立の気配', 'Smell of a shower'), l('打ち水の朝', 'Water on the stones')];
const ANY = l('祭のあとも、店の戸は開く。', 'The festival is over. The shop door still opens.');

/** 章のあとは、七月十八日から一日ずつ進む */
export function dayOf(day: number): Day {
  const c = CHAPTER[day - 1]; if (c) return c;
  let month = 7, date = 18 + (day - LAST_DAY - 1);
  while (date > LONG[(month - 1) % 12]!) { date -= LONG[(month - 1) % 12]!; month++; }
  const x = d(month, date, PLAIN[day % 3]!, day % 5 === 3 ? 'rain' : day % 3 ? 'clear' : 'cloud', ANY); x.month = ((month - 1) % 12) + 1;
  return x.fair ? { ...x, name: x.fair === 'kobo' ? CHAPTER[0]!.name : CHAPTER[1]!.name } : x;
}
/** 夏の建具に替わっているか */
export const summerRoom = (day: number) => day >= 3;
/** 囃子が聞こえる近さ（0〜1） */
export const hayashiOf = (day: number) => (day >= 4 && day <= LAST_DAY ? [0.12, 0.16, 0.24, 0.42, 0.5, 0.72, 0.86, 1][day - 4]! : 0);
