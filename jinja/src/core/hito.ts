/** 人と物。癖は一人に二つまで。足を止める物は STOPS の一つの表で決まる */
export type Who = 'haru' | 'gen' | 'mio' | 'tatsu' | 'shizu' | 'shu' | 'kiku' | 'rin';
export const WHO: readonly Who[] = ['haru', 'gen', 'mio', 'tatsu', 'shizu', 'shu', 'kiku', 'rin'];
/** dark 暗がりを避ける　steps 段がつらく、ゆっくり　rest 帰りに座る　water 来しなに手水　trail 踏み跡をたどる　short 草でも近道　flower 花に寄る　news 貼り紙を読む */
export type Habit = 'dark' | 'steps' | 'rest' | 'water' | 'trail' | 'short' | 'flower' | 'news';
export const HABITS: Record<Who, readonly [Habit, Habit]> = { haru: ['dark', 'water'], gen: ['steps', 'rest'], mio: ['trail', 'news'], tatsu: ['short', 'water'], shizu: ['dark', 'rest'], shu: ['short', 'news'], kiku: ['steps', 'flower'], rin: ['trail', 'flower'] };
export type Thing = 'lamp' | 'andon' | 'bench' | 'kasa' | 'basin' | 'flowers' | 'board' | 'kettle' | 'bell' | 'sapling' | 'hedge' | 'stones' | 'gate' | 'plank';
export const THINGS: readonly Thing[] = ['lamp', 'andon', 'bench', 'kasa', 'basin', 'flowers', 'board', 'kettle', 'bell', 'sapling', 'hedge', 'stones', 'gate', 'plank'];
/** 要る材。数は遊びのために作ったもの */
export const COST: Record<Thing, number> = { lamp: 4, andon: 2, bench: 3, kasa: 4, basin: 3, flowers: 2, board: 3, kettle: 5, bell: 3, sapling: 2, hedge: 2, stones: 1, gate: 5, plank: 4 };
/** 灯りの届く升 */
export const GLOW: Partial<Record<Thing, number>> = { lamp: 2.3, andon: 1.5 };
/** くぐれる、踏める物。ほかは道をふさぐ */
export const OPEN: readonly Thing[] = ['stones', 'gate', 'plank'];
/** 足を止める物。habit が無ければ誰でも。way は来しなか帰りか。see は道からの近さ、sit は拍。dry は雨の夜に使えない物 */
export interface Stop { kind: Thing; habit: Habit | null; way: 'in' | 'out'; see: number; sit: number; dry?: boolean }
export const STOPS: readonly Stop[] = [{ kind: 'basin', habit: 'water', way: 'in', see: 2, sit: 5 }, { kind: 'board', habit: 'news', way: 'in', see: 2, sit: 7 }, { kind: 'flowers', habit: 'flower', way: 'in', see: 2, sit: 7 }, { kind: 'bench', habit: 'rest', way: 'out', see: 2, sit: 9, dry: true }, { kind: 'kasa', habit: 'rest', way: 'out', see: 2, sit: 7 }, { kind: 'kettle', habit: null, way: 'out', see: 1, sit: 4 }];
