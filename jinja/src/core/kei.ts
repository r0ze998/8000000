/** 芯B「景を組む」。歩く人の目の高さで、先に何が現れるかを組む。美しさに点は付けず、三人それぞれの好みに合うかだけを見る */
import { W, cell, gap, land, lay, solid, walk, xOf, yOf, type Hand, type Land, type Put, type Trial } from './land';
import { dice } from './rng';
/** sapling 木。道も目も塞ぐ　hedge 生け垣。同じく塞ぐが低く、山は見える　gate 鳥居。くぐれて、先が見える　lamp 灯籠。道だけ塞ぐ */
export type Prop = 'sapling' | 'hedge' | 'gate' | 'lamp';
export const PROPS: readonly Prop[] = ['sapling', 'hedge', 'gate', 'lamp'];
/** hush 近づくまで社が見えない　clear 長く社が見えている　gate 鳥居の中に社がおさまる　hill 社の上に山が重なる　turn 三度は折れる　lamps 次の灯りがいつも見える */
export type Wish = 'hush' | 'clear' | 'gate' | 'hill' | 'turn' | 'lamps';
export const WISHES: readonly Wish[] = ['hush', 'clear', 'gate', 'hill', 'turn', 'lamps'];
export interface Visitor { come: number; wishes: readonly [Wish, Wish] }
export interface Kei { land: Land; /** 借りる山の方角。北から東回りの角 */ hill: number; folk: readonly Visitor[]; puts: readonly Put<Prop>[]; round: number }
export const CLOSE = 3.3, LONG = 7;
const blocks = (s: Pick<Kei, 'land' | 'puts'>, sky = false) => { const b = s.land.ground.map((g) => g === 'tree'); for (const p of s.puts) if (p.kind === 'sapling' || (p.kind === 'hedge' && !sky)) b[p.at] = true; return b; };
/** a から b まで、途中の升に遮る物が無いか */
export function sees(a: number, b: number, wall: readonly boolean[]): boolean { const n = Math.ceil(gap(a, b) * 3), ax = xOf(a), ay = yOf(a), dx = xOf(b) - ax, dy = yOf(b) - ay; for (let k = 1; k < n; k++) { const i = cell(Math.round(ax + (dx * k) / n), Math.round(ay + (dy * k) / n)); if (i !== a && i !== b && wall[i]) return false; } return true; }
/** そこから山が抜けて見えるか */
function open(a: number, hill: number, wall: readonly boolean[]): boolean { const sx = Math.sin(hill), sy = -Math.cos(hill); for (let k = 1; k < 14; k++) { const x = Math.round(xOf(a) + sx * k), y = Math.round(yOf(a) + sy * k); if (x < 0 || y < 0 || x >= W || y > 10) return true; if (wall[cell(x, y)]) return false; } return true; }
/** 歩いた一足ごとに、見えた物 */
export interface Sight { at: number; /** 進む向き */ face: number; shrine: boolean; gate: boolean; hill: boolean; lamp: boolean }
const turnOf = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export const toward = (a: number, b: number) => Math.atan2(xOf(b) - xOf(a), yOf(a) - yOf(b));
export function stroll(s: Pick<Kei, 'land' | 'puts' | 'hill'>, come: number): Sight[] {
  const l = s.land, shut = new Set(s.puts.filter((p) => p.kind !== 'gate').map((p) => p.at)), gates = s.puts.filter((p) => p.kind === 'gate').map((p) => p.at), lamps = s.puts.filter((p) => p.kind === 'lamp').map((p) => p.at), path = walk(come, l.front, (i) => (solid(l.ground[i]!) || i === l.shrine || shut.has(i) ? Infinity : gates.includes(i) ? 0.3 : 1)); if (!path) return [];
  const wall = blocks(s), sky = blocks(s, true); return path.map((at, k): Sight => { const face = k + 1 < path.length ? toward(at, path[k + 1]!) : toward(at, l.shrine), d = toward(at, l.shrine), shrine = turnOf(face, d) < 1.3 && sees(at, l.shrine, wall); return { at, face, shrine, gate: shrine && gates.some((g) => g !== at && gap(at, g) <= 4.5 && gap(at, g) < gap(at, l.shrine) && turnOf(toward(at, g), d) < 0.22), hill: shrine && turnOf(d, s.hill) < 0.3 && open(l.shrine, s.hill, sky), lamp: lamps.some((p) => gap(at, p) <= 4.2 && gap(at, p) > 0 && turnOf(face, toward(at, p)) < 1.3 && sees(at, p, wall)) }; });
}
export function likes(v: readonly Sight[], w: Wish, shrine: number): boolean {
  if (!v.length) return false; switch (w) { case 'hush': return v.every((q) => !q.shrine || gap(q.at, shrine) <= CLOSE); case 'clear': return v.filter((q) => q.shrine).length >= Math.min(LONG, v.length - 1); case 'gate': return v.some((q) => q.gate); case 'hill': return v.filter((q) => q.hill).length >= 2; case 'turn': return v.slice(1).filter((q, i) => turnOf(q.face, v[i]!.face) > 0.7).length >= 3; case 'lamps': return v.slice(0, -2).every((q) => q.lamp); }
}
export const pleased = (s: Kei): boolean[][] => s.folk.map((f) => { const v = stroll(s, f.come); return f.wishes.map((w) => likes(v, w, s.land.shrine)); });
const count = (s: Kei) => pleased(s).flat().filter(Boolean).length;
export const kei: Trial<Kei, Prop> = {
  kinds: PROPS, stock: { sapling: 2, hedge: 2, gate: 1, lamp: 2 }, rounds: 3, hands: 2, top: 6,
  begin(seed) { const l = land(seed), r = dice(seed * 37 + 9); for (let k = 0; k < 400; k++) { const hill = (r() - 0.5) * 1.5, folk = l.doors.map((come): Visitor => { const q = [...WISHES], a = q.splice(Math.floor(r() * q.length), 1)[0]!, no: Partial<Record<Wish, Wish>> = { hush: 'clear', clear: 'hush' }; const b = q.filter((w) => w !== no[a]); return { come, wishes: [a, b[Math.floor(r() * b.length)]!] }; }), s: Kei = { land: l, hill, folk, puts: [], round: 0 }, kinds = new Set(folk.flatMap((f) => f.wishes)); if (kinds.size >= 4 && count(s) <= 1) return s; } throw new Error(`客を選べない ${seed}`); },
  can: (s, h) => { if (s.land.ground[h.at] !== 'grass' || h.at === s.land.front || s.land.shrine === h.at || s.land.doors.includes(h.at) || s.puts.some((p, i) => p.at === h.at && i !== h.from)) return false; const full = new Set([...s.puts.filter((p, i) => i !== h.from && p.kind !== 'gate').map((p) => p.at), h.at]); return s.land.doors.every((d) => walk(d, s.land.front, (i) => (solid(s.land.ground[i]!) || i === s.land.shrine || full.has(i) ? Infinity : 1))); },
  put: (s, h: Hand<Prop>) => lay<Prop, Kei>(s, h), pass: (s) => ({ ...s, round: s.round + 1 }), now: count, score: count,
};
