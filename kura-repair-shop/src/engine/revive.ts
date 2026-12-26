/** 前の版で保存した店を、いまの手順に読み替える。陶磁の工程が五つから七つになった（版 3 → 4）。北野の足あとが加わった（4 → 5） */
import { kindOf } from './data';
import type { GameState } from './types';

/** 埃・組む・漆・研ぎ・粉（済み 5）→ 埃・組む・錆・研ぎ・漆・粉・磨き（済み 7）。途中の品は、同じ手から続けられる */
const MOVED = [0, 1, 2, 3, 4, 7];
export function revive(raw: unknown, now: number): GameState | null {
  const s = raw as GameState | null; if (!s || typeof s !== 'object') return null; if (s.version === now) return s; if ((s.version !== 3 && s.version !== 4) || now !== 5) return null;
  const g = structuredClone(s); g.walked ??= []; if (s.version === 3) for (const i of [...g.items, ...g.sent, ...g.keeps, ...g.vault]) if (kindOf(i.form) === 'ceramic') i.step = MOVED[i.step] ?? 7;
  g.version = now; return g;
}
