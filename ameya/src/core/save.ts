/** 保存の形。場面の区切りごとに丸ごと書き、読む時に形を確かめる */
import { CELLS, INKS, PIECES, SEG, type Design, type Ink, type Rod } from './kumi';
import { DAYS, TOOLS, VERSION, type State } from './shop';

/** 組みかけ、または切りかけの飴 */
export interface Bench { design: Design; step: 'build' | 'chop' | 'name'; rod: Rod | null; cuts: number }
export interface Save { app: 'ameya'; version: number; state: State; bench: Bench | null }
export const pack = (state: State, bench: Bench | null): string => JSON.stringify({ app: 'ameya', version: VERSION, state, bench } satisfies Save);
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x), row = (x: unknown, n: number) => Array.isArray(x) && x.length === n && x.every(num);
const isDesign = (d: unknown): d is Design => { const x = d as Design | null; return !!x && Array.isArray(x.cells) && x.cells.length === CELLS.length && [...x.cells, x.rim].every((k) => INKS.includes(k as Ink)); };
const isRod = (c: unknown): c is Rod => { const x = c as Rod | null; return !!x && [x.r, x.sag, x.side, x.twist, x.soft].every((a) => row(a, SEG)) && [x.heat, x.turn, x.idle, x.cracks, x.sec].every(num); };
const isState = (v: unknown): v is State => { const s = v as State | null; return !!s && s.version === VERSION && num(s.seed) && num(s.day) && s.day >= 1 && s.day <= DAYS && ['morning', 'open', 'night', 'end', 'shut'].includes(s.phase) && [s.cash, s.pots, s.tab, s.next, s.fame, s.at, s.taste, s.crowd, s.tries].every(num) && Array.isArray(s.book) && s.book.every((p) => num(p.id) && typeof p.name === 'string' && isDesign(p.design) && [p.well, p.skill, p.bags, p.tired, p.sold].every(num)) && Array.isArray(s.stock) && s.stock.every((b) => num(b.id) && num(b.bags) && num(b.q) && s.book.some((p) => p.id === b.pat)) && Array.isArray(s.shelf) && s.shelf.length === 6 && s.shelf.every((x) => x === null || (s.stock.some((b) => b.id === x.batch) && [0, 1, 2].includes(x.tier))) && Array.isArray(s.tools) && s.tools.every((t) => t in TOOLS) && Array.isArray(s.bills) && Array.isArray(s.sales) && Array.isArray(s.log) && Array.isArray(s.paid) && !!s.order && !!s.love && !!s.known; };
/** 読めなければ null。壊れた組みかけだけなら、それを捨てて店は続ける */
export function unpack(text: string | null): Save | null { if (!text) return null; try { const x = JSON.parse(text) as Save; if (x?.app !== 'ameya' || !isState(x.state)) return null; const b = x.bench, ok = b && isDesign(b.design) && ['build', 'chop', 'name'].includes(b.step) && num(b.cuts) && b.cuts >= 0 && b.cuts <= PIECES && (b.step === 'build' || isRod(b.rod)); return { app: 'ameya', version: VERSION, state: x.state, bench: ok ? b : null }; } catch { return null; } }
