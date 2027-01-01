/** 土地。九間×十一間の升目。北に祠、南に町。画面にも three.js にも触れない */
import { dice } from './rng';
export const W = 9, H = 11, N = W * H, BANK = 5;
/** bank は登れない土手。stairs は石段、slope は緩い坂。どちらも土手の切れ目 */
export type Ground = 'grass' | 'tree' | 'bank' | 'stairs' | 'slope';
/** 三つの口。南の鳥居口、西の路地口、東の川端口 */
export interface Land { seed: number; ground: readonly Ground[]; shrine: number; front: number; doors: readonly [number, number, number] }
export const DOORS = ['鳥居口', '路地口', '川端口'] as const;
export const cell = (x: number, y: number) => y * W + x, xOf = (i: number) => i % W, yOf = (i: number) => Math.floor(i / W), inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
const GAP = Float64Array.from({ length: N * N }, (_, k) => { const a = Math.floor(k / N), b = k % N; return Math.hypot(xOf(a) - xOf(b), yOf(a) - yOf(b)); });
export const gap = (a: number, b: number) => GAP[a * N + b]!;
/** 縦横斜めのどれかで隣（同じ升も含む） */
export const near = (a: number, b: number, r = 1) => Math.max(Math.abs(xOf(a) - xOf(b)), Math.abs(yOf(a) - yOf(b))) <= r;
const STEP: readonly [number, number, number][] = [[0, -1, 1], [0, 1, 1], [-1, 0, 1], [1, 0, 1], [-1, -1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [1, 1, 1.414]];
const NEXT: readonly (readonly [to: number, len: number, a: number, b: number])[][] = Array.from({ length: N }, (_, i) => STEP.flatMap(([dx, dy, l]): [number, number, number, number][] => { const x = xOf(i) + dx, y = yOf(i) + dy; return inside(x, y) ? [[cell(x, y), l, cell(xOf(i), y), cell(x, yOf(i))]] : []; }));
const D = new Float64Array(N), C = new Float64Array(N), VIA = new Int16Array(N);
/** 一番らくな道。cost は升に入る重さで、Infinity なら通れない。同じ重さなら、いつも同じ道を返す */
export function walk(from: number, to: number, cost: (i: number) => number): number[] | null {
  D.fill(Infinity); VIA.fill(-1); for (let i = 0; i < N; i++) C[i] = cost(i); C[from] = Math.min(C[from]!, 9); C[to] = Math.min(C[to]!, 9); D[from] = 0; const open = [from];
  for (;;) { let k = -1, u = -1, m = Infinity; for (let j = 0; j < open.length; j++) { const i = open[j]!; if (D[i]! < m || (D[i]! === m && i < u)) { m = D[i]!; u = i; k = j; } } if (u < 0) return null; if (u === to) break; open[k] = open.at(-1)!; open.pop(); for (const [v, l, a, b] of NEXT[u]!) { const c = C[v]!; if (c === Infinity || (l > 1 && (C[a] === Infinity || C[b] === Infinity))) continue; const n = m + l * c; if (n < D[v]! - 1e-9) { if (D[v] === Infinity) open.push(v); D[v] = n; VIA[v] = u; } } }
  const p = [to]; while (p[0] !== from) p.unshift(VIA[p[0]!]!); return p;
}
export const solid = (g: Ground) => g === 'tree' || g === 'bank';
function draw(seed: number, r: () => number): Land {
  const pick = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)), g: Ground[] = Array(N).fill('grass'); for (let x = 0; x < W; x++) g[cell(x, BANK)] = 'bank';
  const a = pick(1, 3), b = pick(5, 7), flip = r() < 0.5; g[cell(a, BANK)] = flip ? 'stairs' : 'slope'; g[cell(b, BANK)] = flip ? 'slope' : 'stairs';
  const shrine = cell(pick(3, 5), 1), front = shrine + W, high = r(), doors: [number, number, number] = [cell(pick(2, 6), H - 1), cell(0, high < 0.35 ? pick(2, 3) : pick(7, 8)), cell(W - 1, high > 0.65 ? pick(2, 3) : pick(7, 8))], keep = [shrine, front, ...doors];
  for (let k = 0, n = 0; n < 11 && k < 300; k++) { const i = pick(0, N - 1); if (g[i] !== 'grass' || keep.some((q) => near(q, i)) || Math.abs(yOf(i) - BANK) < 2 && (Math.abs(xOf(i) - a) < 2 || Math.abs(xOf(i) - b) < 2)) continue; g[i] = 'tree'; n++; }
  return { seed, ground: g, shrine, front, doors };
}
/** 種から土地を起こす。どの口からも、石段・坂のどちらか一方だけで祠まで行ける */
export function land(seed: number): Land {
  const r = dice(seed * 7919 + 11); for (let k = 0; k < 200; k++) { const l = draw(seed, r), ok = (['stairs', 'slope'] as const).every((shut) => l.doors.every((d) => walk(d, l.front, (i) => (solid(l.ground[i]!) || l.ground[i] === shut || i === l.shrine ? Infinity : 1)))); if (ok) return l; } throw new Error(`土地を起こせない ${seed}`);
}
/** 置いた物。kind の意味は、それぞれの遊びが決める */
export interface Put<K extends string = string> { kind: K; at: number }
/** 一手。from があれば、その日に置いた物を置き直す。日をまたいで据わった物は動かない */
export interface Hand<K extends string = string> { kind: K; at: number; from?: number }
/** 三つの芯が守る形。機械も画面も、この形だけを見る */
export interface Trial<S extends { puts: readonly Put<K>[]; round: number }, K extends string> { kinds: readonly K[]; /** 手元にある数 */ stock: Readonly<Record<K, number>>; rounds: number; hands: number; begin(seed: number): S; /** 置ける所か */ can(s: S, h: Hand<K>): boolean; /** 一手を置く。元は変えない */ put(s: S, h: Hand<K>): S; /** 夕を迎え、次の日へ */ pass(s: S): S; /** 今の置き方で夕を迎えたら、終わりの点に何点足されるか（目先の見込み） */ now(s: S): number; score(s: S): number; top: number }
export const lay = <K extends string, S extends { puts: readonly Put<K>[] }>(s: S, h: Hand<K>): S => ({ ...s, puts: h.from === undefined ? [...s.puts, { kind: h.kind, at: h.at }] : s.puts.map((p, i) => (i === h.from ? { kind: p.kind, at: h.at } : p)) });
export const left = <K extends string>(t: { stock: Readonly<Record<K, number>> }, puts: readonly Put<K>[], k: K) => t.stock[k] - puts.filter((p) => p.kind === k).length;
