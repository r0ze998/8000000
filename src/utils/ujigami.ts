// 氏神さま。1社だけ決めて、通うほど縁が深まる。替えても、社ごとの参拝の記録は残る

import { findEnshrined, getKami, Kami } from '../constants/kami';
import { WORD_LENGTH } from '../constants/questions';
import { TIE_STAGES } from '../constants/ujigami';
import { isMemorialShrine } from '../constants/memorialShrines';
import { GameState, KamiId, Ujigami, VisitRecord } from '../types';
import { dayKey } from './shrineGame';

/** 慰霊の神社では、神さまを姿にしない。氏神さまにも選べない */
export const canBeUjigami = (shrineName: string): boolean => !isMemorialShrine(shrineName);

type Place = Pick<Ujigami, 'shrineId' | 'shrineName'>;

type Chosen = Pick<Ujigami, 'kamiId' | 'kamiName'>;

/** 決めるか、替える。kami が無ければ、おもな祭神をお迎えする */
export const chooseUjigami = (state: GameState, { shrineId, shrineName }: Place, now: number, kami?: Chosen): GameState => {
  if (!canBeUjigami(shrineName)) return state;
  const [main] = findEnshrined(shrineId, shrineName);
  const chosen = kami ?? (main && { kamiId: main.id, kamiName: main.name });
  if (!chosen) return state;
  const isSame = state.ujigami?.shrineId === shrineId;
  const festival = isSame ? state.ujigami?.festival : undefined;
  return {
    ...state,
    ujigami: {
      shrineId,
      shrineName,
      kamiId: chosen.kamiId,
      kamiName: chosen.kamiName,
      since: isSame ? (state.ujigami as Ujigami).since : now,
      ...(festival && { festival })
    }
  };
};

/** その社への参拝。古い順。決める前の参拝も数える */
export const listVisitsTo = (visits: VisitRecord[], shrineId: string): VisitRecord[] =>
  visits.filter(visit => visit.shrineId === shrineId).sort((a, b) => a.timestamp - b.timestamp);

/** 参拝した日の数 */
export const countVisitDays = (visits: VisitRecord[], shrineId: string): number =>
  new Set(listVisitsTo(visits, shrineId).map(visit => dayKey(visit.timestamp))).size;

/** 段階の番号と、次の段階 */
export const getTie = (days: number) => {
  const next = TIE_STAGES.findIndex(stage => stage.days > days);
  const index = next < 0 ? TIE_STAGES.length - 1 : next - 1;
  return { index, stage: TIE_STAGES[index] as typeof TIE_STAGES[number], next: next < 0 ? null : (TIE_STAGES[next] as typeof TIE_STAGES[number]) };
};

/** 呼び名に添える読み。社での呼び名が神さまの名と違えば、だれの読みかも書く */
export const describeReading = (name: string, id: KamiId): string => {
  const kami = getKami(id);
  if (id === 'hikari') return '';
  return name === kami.name ? kami.reading : `${kami.name}（${kami.reading}）`;
};

/** 祈るたびに、次の話へ進む。order は、それまでの祈りの数 */
export const getTale = (kami: Kami, order: number): string => kami.tales[order % kami.tales.length] as string;

/** その社に、前に残した言葉。新しい順 */
export const listVisitWords = (visits: VisitRecord[], shrineId: string): VisitRecord[] =>
  listVisitsTo(visits, shrineId).filter(visit => visit.word).reverse();

/** 参拝に残した言葉を書く。空にすると消す */
export const writeVisitWord = (state: GameState, visitId: string, word: string, question: string): GameState => ({
  ...state,
  visits: state.visits.map(visit => {
    if (visit.id !== visitId) return visit;
    const { word: _, question: __, ...rest } = visit;
    const next = word.trim().slice(0, WORD_LENGTH);
    return next ? { ...rest, question, word: next } : rest;
  })
});
