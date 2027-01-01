/** 機械の遊び手。うまくなる余地があるかだけを見る。面白さは測れない */
import { N, left, type Hand, type Put, type Trial } from './land';
import { dice } from './rng';
export type Style = 'random' | 'single' | 'near' | 'ahead';
export const STYLES: readonly Style[] = ['random', 'single', 'near', 'ahead'];
type Any = { puts: readonly Put[]; round: number };
export function moves<S extends Any, K extends string>(t: Trial<S & { puts: readonly Put<K>[] }, K>, s: S & { puts: readonly Put<K>[] }): Hand<K>[] { const o: Hand<K>[] = [], kinds = t.kinds.filter((k) => left(t, s.puts, k) > 0); for (let at = 0; at < N; at++) { for (const kind of kinds) { if (!t.can(s, { kind, at })) break; o.push({ kind, at }); } } return o; }
/** でたらめ：置ける所へ何でも。目先(single)：朝の姿のまま一手ごとの得を見積もり、手どうしの兼ね合いを見ない。刻み(near)：一手置くたびに、今夜の結果を寸分違わず計算する。先読み(ahead)：その日の手を組で考え、残りの日まで見る */
export function play<S extends Any, K extends string>(t: Trial<S & { puts: readonly Put<K>[] }, K>, seed: number, how: Style, wide = 4): { score: number; first: Hand<K>; state: S } {
  type T = S & { puts: readonly Put<K>[] }; let s = t.begin(seed) as T, first: Hand<K> | null = null; const r = dice(seed * 101 + 7), any = <X,>(a: X[]) => a[Math.floor(r() * a.length)]!; const end = (x: T) => { let y = x; while (y.round < t.rounds) y = t.pass(y) as T; return t.score(y); };
  while (s.round < t.rounds) {
    if (how === 'ahead') { let line: { s: T; h: Hand<K>[]; v: number }[] = [{ s, h: [], v: 0 }]; for (let k = 0; k < t.hands; k++) { const next = line.flatMap((q) => moves(t, q.s).map((h) => { const n = t.put(q.s, h) as T; return { s: n, h: [...q.h, h], v: t.now(n) * 1.01 + end(n) + r() * 1e-3 }; })); next.sort((a, b) => b.v - a.v); line = next.slice(0, wide); } first ??= line[0]!.h[0]!; s = line[0]!.s; }
    else if (how === 'single') { const m = moves(t, s).map((h) => ({ h, v: t.now(t.put(s, h) as T) + r() * 1e-3 })).sort((a, b) => b.v - a.v); let k = 0; for (const { h } of m) { if (k >= t.hands) break; if (left(t, s.puts, h.kind) < 1 || !t.can(s, h)) continue; first ??= h; s = t.put(s, h) as T; k++; } }
    else for (let k = 0; k < t.hands; k++) { const m = moves(t, s); let h = any(m); if (how === 'near') { let b = -Infinity; for (const q of m) { const v = t.now(t.put(s, q) as T) + r() * 1e-3; if (v > b) { b = v; h = q; } } } first ??= h; s = t.put(s, h) as T; }
    s = t.pass(s) as T;
  } return { score: t.score(s), first: first!, state: s };
}
