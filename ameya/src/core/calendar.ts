/** 昭和三十九年四月十五日から五月十二日まで。空・財布・鍋・来る人・山場を、日ごとにここへまとめる。空と人出は創作 */
import type { Kind } from './taste';

export type Fair = 'kobo' | 'tenjin';
export type Sky = '晴れ' | '曇り' | '雨';
export interface Day { /** 朝の一言 */ word: string; sky: Sky; /** 財布。-1 かたい、1 ゆるい */ purse: -1 | 0 | 1; pots: number; crowd: number; mix: keyof typeof MIX; fair?: Fair; /** 材料屋だけが集金に来る */ collect?: true; /** 端午の飾り */ koi?: true }
export const MIX = {
  town: ['child', 'girl', 'worker', 'child', 'elder', 'student', 'girl', 'traveler'],
  rain: ['student', 'elder', 'worker', 'girl', 'child'],
  market: ['traveler', 'child', 'elder', 'traveler', 'girl', 'child', 'worker', 'student', 'traveler'],
  tenjin: ['student', 'elder', 'student', 'girl', 'traveler', 'child', 'elder', 'worker', 'student'],
  kids: ['child', 'child', 'child', 'girl', 'elder', 'child', 'worker', 'traveler'],
  trip: ['traveler', 'traveler', 'girl', 'traveler', 'child', 'elder', 'student', 'traveler'],
  work: ['worker', 'worker', 'student', 'worker', 'girl', 'elder', 'child'],
} satisfies Record<string, readonly Kind[]>;
const d = (word: string, sky: Sky, purse: -1 | 0 | 1, pots: number, crowd: number, mix: keyof typeof MIX = sky === '雨' ? 'rain' : 'town', more: Partial<Day> = {}): Day => ({ word, sky, purse, pots, crowd, mix, ...more });
export const DAY: readonly Day[] = [
  d('路地の小さな店を借りた。まずは一鍋、飴を作ろう。', '晴れ', 0, 1, 9),
  d('月の半ばで、みな財布がかたい。瓶に触れて、値を下げるのも手。', '晴れ', -1, 1, 10),
  d('今日から一日に二鍋。夜には、材料屋が集金に来る。', '曇り', 0, 2, 12, 'town', { collect: true }),
  d('雨。客は少ないが、わざわざ来る人は財布がゆるい。', '雨', 1, 2, 8),
  d('日曜で、みな財布がゆるい。お園さんから文も届いた。', '晴れ', 1, 2, 13),
  d('明日は弘法さんの市。みな財布をしめている。今日は三鍋、作りためよう。', '曇り', -1, 3, 13),
  d('弘法さん。屋台に荷を並べた。今夜は家賃の日。', '晴れ', 0, 0, 30, 'market', { fair: 'kobo' }),

  d('源さんが、飴の中に飴を入れる手を教えてくれた。伸ばした一本を、芯に取っておこう。', '晴れ', 0, 2, 12),
  d('新学期の学生が、下宿の荷を解いている。天神さんの市まで、あと二日。', '晴れ', -1, 2, 13, 'work'),
  d('明日は天神さん。学問の神さまで、学生がよう来る。今日は三鍋。', '曇り', 0, 3, 13),
  d('天神さんの市。古道具と植木の間に、屋台を出した。', '晴れ', 1, 0, 30, 'tenjin', { fair: 'tenjin' }),
  d('市のあくる日。弘法さんや天神さんで見た、という人が路地まで来る。', '晴れ', 1, 2, 16, 'trip'),
  d('朝から冷たい雨。軒先で、雨宿りの人が棚を見ている。', '雨', 0, 2, 9),
  d('月末が近い。みな財布をしめている。今夜は家賃の日。', '曇り', -1, 2, 14),

  d('端午まで、あと六日。子供の客が増えてくる。', '晴れ', 1, 2, 16, 'kids', { koi: true }),
  d('路地に鯉のぼりが上がった。兜と鯉の形を、飴に置ける。今日は三鍋。', '晴れ', 0, 3, 14, 'kids', { koi: true }),
  d('五月。職人たちは仕事のかき入れ時。昼に一袋、という人が多い。', '晴れ', 0, 2, 14, 'work', { koi: true }),
  d('しとしと雨。菖蒲売りが、傘をさして通る。', '雨', 1, 2, 10, 'rain', { koi: true }),
  d('憲法記念日で日曜。旅の人が路地に迷いこむ。', '晴れ', 1, 2, 17, 'trip', { koi: true }),
  d('明日は端午。親たちは支度で物入り。今日は三鍋、作りためよう。', '曇り', -1, 3, 14, 'kids', { koi: true }),
  d('端午の節句。路地じゅうの子が来る。今夜は家賃の日。', '晴れ', 1, 2, 27, 'kids', { koi: true }),

  d('節句が済んで、路地は静か。葵祭へ納める、大きな注文の文が来た。', '晴れ', -1, 2, 13),
  d('青葉の風。お園さんが、葵祭の桟敷の話をしていった。', '晴れ', 0, 2, 14),
  d('遠足の子らが、列になって通る。', '晴れ', 0, 3, 16, 'kids'),
  d('五月の雨。遠くで、早い雷が鳴った。', '雨', 1, 2, 11),
  d('日曜。弘法さんで買った、という旅の人がまた来た。', '晴れ', 1, 2, 17, 'trip'),
  d('葵祭まで、あと四日。町が少しずつ浮き立ってくる。', '曇り', -1, 3, 14),
  d('葵祭の飴を納める日。今夜は、ひと月の締めくくり。', '晴れ', 1, 2, 20),
];
export const DAYS = DAY.length, WEEK = 7;
export const dayOf = (day: number): Day => DAY[Math.min(DAYS, Math.max(1, day)) - 1]!;
export const weekOf = (day: number) => Math.ceil(day / WEEK);
/** 家賃を払う、週の終わり */
export const closing = (day: number) => day % WEEK === 0;
const NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'], kan = (n: number) => (n < 10 ? NUM[n]! : `${n >= 20 ? NUM[Math.floor(n / 10)] : ''}十${NUM[n % 10]}`);
/** 四月十五日から数えた日付。四月は三十日まで */
export const dateOf = (day: number): { month: string; date: string } => { const n = 14 + day; return n <= 30 ? { month: '四月', date: `${kan(n)}日` } : { month: '五月', date: `${kan(n - 30)}日` }; };
export const titleOf = (day: number) => { const t = dateOf(day); return t.month + t.date; };
/** 四月十五日は水曜 */
export const youbi = (day: number) => '水木金土日月火'[(day - 1) % 7]!;
/** 次の山場 */
export const PEAK: readonly { day: number; name: string }[] = [{ day: 7, name: '弘法さん' }, { day: 11, name: '天神さん' }, { day: 21, name: '端午' }, { day: 28, name: '葵祭の納め' }];
export const peakOf = (day: number) => PEAK.find((p) => p.day >= day);
/** 合わせ組みを覚える日、端午の形が使える日 */
export const CORE_DAY = 8, KOI_DAY = 16;
