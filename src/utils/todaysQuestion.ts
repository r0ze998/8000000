// 今日の問いを選ぶ。行事の日と、新しい候に入ってはじめての祈りでは、暦の問いが先に来る

import { REMEMBRANCE } from '../constants/prayerTypes';
import { getQuestion, Question } from '../constants/questions';
import { GameState, Season } from '../types';
import { getOwnFestival } from './birth';
import { getKou } from './koyomi';
import { dayKey } from './shrineGame';

export interface TodaysQuestion {
  question: Question;
  /** 暦の問いなら、候か行事の名 */
  source?: string;
}

/** 一度答えたら、いつもの問いに戻る。同じ問いは、次の年にまた来る */
export const getTodaysQuestion = (state: GameState, prayerType: string, season: Season, now: number): TodaysQuestion => {
  if (prayerType === REMEMBRANCE.id) return { question: getQuestion(prayerType, season, now) };
  const { prayers } = state;
  const festival = getOwnFestival(state, now);
  if (festival && !prayers.some(prayer => prayer.question === festival.question.text && dayKey(prayer.timestamp) === dayKey(now))) {
    return { question: festival.question, source: festival.name };
  }
  const kou = getKou(now);
  if (!prayers.some(prayer => prayer.question === kou.question.text && prayer.timestamp >= kou.from)) {
    return { question: kou.question, source: kou.name };
  }
  return { question: getQuestion(prayerType, season, now) };
};
