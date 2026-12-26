// 納めるときの作法。神社、土地、宗派で違うので、設定で選べる

import { GameSettings, MannerSetting, OwnManner, Ujigami } from '../types';
import { toKanjiNumber } from '../utils/formatUtils';

/** hush は音を立てない拍手（しのび手）、palms は合掌 */
export type Gesture = 'bow' | 'clap' | 'hush' | 'palms';

export const MANNER_OPTIONS: Array<{ value: MannerSetting; label: string; note: string }> = [
  { value: 'auto', label: '氏神さまに合わせる', note: '出雲大社、宇佐神宮、彌彦神社では四拍手、ほかの社では二拍手になります' },
  { value: 'two', label: '二拝二拍手一拝', note: '多くの神社で案内されている作法' },
  { value: 'four', label: '二拝四拍手一拝', note: '出雲大社、宇佐神宮、彌彦神社などの作法' },
  { value: 'hush', label: 'しのび手', note: '音を立てない二拝二拍手一拝。神道の葬儀や霊祭で使われます' },
  { value: 'palms', label: '合掌と一礼', note: '手を打たずに合わせる、お寺での作法' },
  { value: 'own', label: '自分で決める', note: '土地や家に伝わる回数に合わせられます' }
];

/** 選べる回数の上限 */
export const OWN_LIMITS = { bows: 3, claps: 8, lastBows: 2 } as const;
export const DEFAULT_OWN: OwnManner = { bows: 2, claps: 2, lastBows: 1, isHushed: false };

/** 四拍手で知られる社。出雲大社は、各地の分院や教会も名前で含める */
const FOUR_CLAPS = /^出雲大社|^宇佐神宮$|^[弥彌]彦神社$/;

export const isFourClaps = (shrineName: string): boolean => FOUR_CLAPS.test(shrineName);

const build = ({ bows, claps, lastBows, isHushed }: OwnManner): Gesture[] => [
  ...Array<Gesture>(bows).fill('bow'),
  // 手を打たないなら、合掌する
  ...(claps ? Array<Gesture>(claps).fill(isHushed ? 'hush' : 'clap') : (['palms'] as Gesture[])),
  ...Array<Gesture>(lastBows).fill('bow')
];

/** 設定と氏神さまから、行う順を決める */
export const getGestures = ({ manner, ownManner }: GameSettings, ujigami: Pick<Ujigami, 'shrineName'> | null): Gesture[] => {
  switch (manner) {
    case 'own':
      return build(ownManner);
    case 'palms':
      return ['palms', 'bow'];
    case 'hush':
      return build({ ...DEFAULT_OWN, isHushed: true });
    case 'four':
      return build({ ...DEFAULT_OWN, claps: 4 });
    case 'two':
      return build(DEFAULT_OWN);
    default:
      return build({ ...DEFAULT_OWN, claps: ujigami && isFourClaps(ujigami.shrineName) ? 4 : 2 });
  }
};

/** 「二拝四拍手一拝」のような呼び名 */
export const nameGestures = (gestures: Gesture[]): string => {
  const hand = gestures.findIndex(gesture => gesture !== 'bow');
  const last = gestures.length - 1 - [...gestures].reverse().findIndex(gesture => gesture !== 'bow');
  const count = (value: number, unit: string) => (value ? `${toKanjiNumber(value)}${unit}` : '');
  return [
    count(hand, '拝'),
    gestures[hand] === 'palms' ? '合掌' : count(last - hand + 1, '拍手'),
    count(gestures.length - 1 - last, '拝')
  ].join('');
};
