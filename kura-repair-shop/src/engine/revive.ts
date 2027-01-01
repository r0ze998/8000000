/** 前の版で保存した店を、いまの手順に読み替える。陶磁の工程が五つから七つになった（版 3 → 4）。北野の足あとが加わった（4 → 5）。見積もり・夕方の客・先代の掛けが加わった（5 → 6）。粘りの段と、品の丈夫さが加わった（6 → 7）。お代の負け方と、先代の茶碗が加わった（7 → 8） */
import { dayOf } from './calendar';
import { kindOf } from './data';
import { DEBTS } from './debt';
import type { GameState } from './types';

/** 埃・組む・漆・研ぎ・粉（済み 5）→ 埃・組む・錆・研ぎ・漆・粉・磨き（済み 7）。途中の品は、同じ手から続けられる */
const MOVED = [0, 1, 2, 3, 4, 7];
export function revive(raw: unknown, now: number): GameState | null {
  const s = raw as GameState | null; if (!s || typeof s !== 'object') return null; if (s.version === now) return s; if (![3, 4, 5, 6, 7].includes(s.version) || now !== 8) return null;
  const g = structuredClone(s); g.walked ??= []; g.heir ??= { state: 'none', grade: null, old: null }; g.advised ??= g.day > 3; if (s.version === 3) for (const i of [...g.items, ...g.sent, ...g.keeps, ...g.vault]) if (kindOf(i.form) === 'ceramic') i.step = MOVED[i.step] ?? 7;
  for (const i of g.items) { i.cap ??= null; i.frail ??= 'plain'; } for (const o of g.orders) { o.vow ??= 'usual'; o.rush ??= false; }
  for (const v of g.visits) { v.mood ??= 'idle'; v.manner ??= v.bid === null ? null : 'count'; v.say ??= 0; v.left ??= false; v.step ??= 0; v.top ??= v.bid === null ? 0 : 2; v.signs ??= v.manner ? [v.manner, 'count', 'door'] : []; }
  // もう過ぎた払いは、済んだものとする
  g.temper ??= { hand: 'usual', eye: 'usual', till: 'usual' }; g.debt ??= DEBTS.filter((d) => d.day > g.day).map((d) => ({ ...d })); g.pawned ??= []; g.coming ??= []; g.spurned ??= [];
  g.eyes ??= g.phase === 'morning' ? (dayOf(g.day).fair ? 5 : 3) + (g.upgrades.includes('loupe') ? 2 : 0) : 0; g.version = now; return g;
}
