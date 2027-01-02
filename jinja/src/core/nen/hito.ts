/** 一年の人と物。効き目の数字は、すべて遊びのために作ったもの */
import type { Book, Habit, Spec, Stop } from '../toshi';
export const WHO = ['haru', 'gen', 'mio', 'tatsu', 'shizu', 'shu', 'kiku', 'rin', 'chiyo', 'ren', 'toru', 'kiri', 'kiyo', 'sara', 'toma', 'fumi'] as const;
export type Who = (typeof WHO)[number];
export const HABITS: Record<Who, readonly Habit[]> = { haru: ['dark', 'water'], gen: ['steps', 'rest'], mio: ['trail', 'news'], tatsu: ['short', 'water'], shizu: ['dark', 'rest'], shu: ['short', 'news'], kiku: ['steps', 'flower'], rin: ['trail', 'flower'], chiyo: ['water', 'rest'], ren: ['short', 'flower'], toru: ['news', 'rest'], kiri: ['dark', 'news'], kiyo: ['steps', 'water'], sara: ['dark', 'flower'], toma: ['short', 'warm'], fumi: ['trail', 'warm'] };
const stop = (habit: Habit | null, way: 'in' | 'out', see: number, sit: number, dry = false): Stop => ({ habit, way, see, sit, dry });
export const THINGS = {
  /* 一晩の借り物 */
  sage: { cost: 2, loan: true, glow: 1.5 }, shogi: { cost: 2, loan: true, stop: stop('rest', 'out', 2, 6, true) }, tsuitate: { cost: 2, loan: true },
  /* 春 */
  stones: { cost: 3, open: true }, sapling: { cost: 5, shade: true }, hedge: { cost: 5 }, andon: { cost: 5, glow: 1.5 }, lamp: { cost: 9, glow: 2.3 }, bench: { cost: 7, stop: stop('rest', 'out', 2, 9, true) }, kasa: { cost: 9, shade: true, stop: stop('rest', 'out', 2, 7) }, basin: { cost: 7, stop: stop('water', 'in', 2, 5) }, board: { cost: 7, stop: stop('news', 'in', 2, 7) }, flowers: { cost: 5, stop: stop('flower', 'in', 2, 7) }, kettle: { cost: 10, stop: stop(null, 'out', 1, 4) }, bell: { cost: 7, fore: 1 }, gate: { cost: 9, open: true }, plank: { cost: 9, open: true, bank: true }, azuma: { cost: 6, days: 3, wide: 2, glow: 1.5, roof: true, stop: stop(null, 'out', 2, 7) },
  /* 夏 */
  furin: { cost: 6, shade: true, stop: stop(null, 'in', 1, 3) }, suiren: { cost: 7, shade: true, stop: stop('flower', 'in', 3, 6) }, tsuri: { cost: 10, glow: 3 }, yoshizu: { cost: 7, shade: true, wide: 2 }, ayumi: { cost: 7, wide: 3, open: true }, mizuya: { cost: 6, days: 3, wide: 2, roof: true, stop: stop('water', 'in', 3, 9) },
  /* 秋 */
  momiji: { cost: 8, shade: true, stop: stop(null, 'in', 1, 4) }, michi: { cost: 5, stop: stop('news', 'in', 3, 4) }, naga: { cost: 10, wide: 2, stop: stop('rest', 'out', 3, 9, true) }, retsu: { cost: 10, wide: 3, glow: 1.5, open: true }, kago: { cost: 6, broom: 3 }, haiden: { cost: 9, days: 3, wide: 3, glow: 2.3, roof: true, stop: stop(null, 'out', 2, 10) },
  /* 冬 */
  hibachi: { cost: 7, warm: true, stop: stop('warm', 'in', 2, 7) }, takibi: { cost: 10, warm: true, glow: 2, stop: stop('warm', 'in', 3, 9) }, amazake: { cost: 9, warm: true, stop: stop(null, 'out', 2, 5) }, yukiakari: { cost: 6, glow: 2 }, yane: { cost: 7, roof: true }, butai: { cost: 10, days: 3, wide: 3, glow: 2.3, stop: stop(null, 'out', 3, 10) },
} satisfies Record<string, Spec>;
export type Thing = keyof typeof THINGS;
/** 二人の縁。季節ごとに十組、どれも三段で結ぶ */
export const PAIRS: readonly (readonly (readonly [Who, Who])[])[] = [
  [['haru', 'gen'], ['mio', 'tatsu'], ['haru', 'shizu'], ['tatsu', 'shu'], ['kiku', 'rin'], ['gen', 'tatsu'], ['shizu', 'shu'], ['mio', 'kiku'], ['haru', 'kiku'], ['gen', 'shu']],
  [['chiyo', 'mio'], ['ren', 'shu'], ['toru', 'shizu'], ['gen', 'ren'], ['chiyo', 'rin'], ['toru', 'kiku'], ['haru', 'ren'], ['chiyo', 'tatsu'], ['gen', 'toru'], ['mio', 'rin']],
  [['sara', 'tatsu'], ['kiri', 'gen'], ['kiyo', 'kiku'], ['sara', 'mio'], ['kiri', 'haru'], ['kiyo', 'chiyo'], ['sara', 'toru'], ['kiri', 'ren'], ['kiyo', 'shizu'], ['rin', 'shu']],
  [['fumi', 'haru'], ['toma', 'mio'], ['fumi', 'gen'], ['toma', 'sara'], ['shizu', 'kiku'], ['fumi', 'shu'], ['toma', 'ren'], ['fumi', 'rin'], ['toma', 'kiri'], ['kiyo', 'toru']],
];
/** 朝に棚へ並ぶ日（季節の頭から数える）。季節ごとに棚は入れ替わる */
export const FRESH: readonly Readonly<Record<number, readonly Thing[]>>[] = [
  { 0: ['sage', 'shogi', 'tsuitate', 'stones', 'sapling', 'bench', 'basin'], 1: ['andon', 'board', 'hedge'], 2: ['lamp', 'kasa'], 3: ['gate', 'bell', 'plank'], 4: ['flowers', 'kettle'], 6: ['azuma'] },
  { 0: ['sage', 'shogi', 'tsuitate', 'stones', 'sapling', 'bench', 'basin'], 1: ['andon', 'board', 'furin'], 2: ['yoshizu', 'suiren'], 3: ['tsuri', 'plank'], 4: ['flowers', 'ayumi'], 6: ['mizuya'] },
  { 0: ['sage', 'shogi', 'tsuitate', 'stones', 'andon', 'bench', 'basin'], 1: ['hedge', 'board'], 2: ['lamp', 'naga'], 3: ['kago', 'gate'], 4: ['retsu', 'flowers'], 5: ['michi', 'momiji'], 6: ['haiden'] },
  { 0: ['sage', 'shogi', 'tsuitate', 'stones', 'sapling', 'bench', 'hibachi'], 1: ['andon', 'board', 'yukiakari'], 2: ['basin', 'amazake'], 3: ['yane', 'lamp'], 4: ['takibi', 'flowers'], 6: ['butai'] },
];
export const RULES: Omit<Book, 'days' | 'lands'> = { habits: HABITS, things: THINGS, start: 10, cap: 10, effort: 6, stages: 3, pay: { guest: 9, talk: 1 }, prize: 4, hand: 3, helpers: 3, hands: 2 };
