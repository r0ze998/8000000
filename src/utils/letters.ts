// 境内が変わる日にだけ届く便り。先に起きることは日時と境内の姿から決まるので、端末の中で先に書いておける

import { GameState } from '../types';
import { returnHome } from './away';
import { getPresentGuests } from './guests';
import { getFestival, getKou } from './koyomi';
import { getOwnMatsuri } from './matsuri';
import { isMourning } from './mourning';

export interface Letter {
  /** 届く時刻 */
  at: number;
  title: string;
  body: string;
}

const LETTER_HOUR = 8;
/** 開かれないまま続けて届く数。これより先は、行事の日だけにする */
const LETTERS_IN_A_ROW = 3;
/** 先に決めておく日数と通数。iPhone で予約できるのは、ほかのお知らせも合わせて64件まで */
const DAYS_AHEAD = 366;
export const MAX_LETTERS = 20;

const dayAt = (now: number, days: number): number => {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, LETTER_HOUR).getTime();
};

/** 行事の日。誕生日は、鍵のかかった画面にも出るので知らせない */
const writeFestival = (state: GameState, at: number): Omit<Letter, 'at'> | null => {
  const festival = getFestival(at);
  if (festival) return { title: `今日は${festival.name}`, body: festival.lead.replace('清めの代わりに、', '') };
  return getOwnMatsuri(state, at) ? { title: '今日は、あなたの神社の例祭', body: '境内に、来客が集まっています' } : null;
};

/** 開いていない間に起きたこと。同じことは、二度知らせない */
const writeNews = (state: GameState, at: number, told: Set<string>): Omit<Letter, 'at'> | null => {
  const photos = returnHome(state, at).photos.length;
  if (!told.has('photo') && photos > state.photos.length) {
    told.add('photo');
    return { title: '留守の間に、写真が1枚', body: 'だれかが、境内に来ていたようです' };
  }
  const fresh = getPresentGuests(state, at).find(({ id }) => !state.guests[id] && !told.has(id));
  if (!fresh) return null;
  told.add(fresh.id);
  // 会ったことのない相手の姿は、先に明かさない
  return { title: 'はじめての来客', body: '境内に、まだ会ったことのないだれかが来ています' };
};

/** 次に開くまでに届く便り。古い順 */
export const listLetters = (state: GameState, now: number): Letter[] => {
  const letters: Letter[] = [];
  const told = new Set<string>();
  for (let day = 1; day <= DAYS_AHEAD && letters.length < MAX_LETTERS; day += 1) {
    const at = dayAt(now, day);
    if (isMourning(state, at)) continue;
    const festival = writeFestival(state, at);
    if (festival) {
      letters.push({ at, ...festival });
      continue;
    }
    if (letters.length >= LETTERS_IN_A_ROW || getKou(at).day !== 1) continue;
    // 行事のすぐそばでは、行事だけにする
    if ([-1, 1].some(gap => writeFestival(state, dayAt(now, day + gap)))) continue;
    const { name, reading, meaning } = getKou(at);
    letters.push({ at, ...(writeNews(state, at, told) ?? { title: `${name}（${reading}）`, body: `${meaning}ころ。境内の景色も替わりました` }) });
  }
  return letters;
};
