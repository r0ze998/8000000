/** 箱庭。材も手の数も要らない。季節と空と来る人を選び、好きに据えて、夕べを眺める */
import { dice } from '../rng';
import { begin, type Ask, type Book, type Call, type Day, type Sky, type Toshi } from '../toshi';
import type { Game, Season } from './asobi';
import { RULES, THINGS, WHO, type Who } from './hito';
import { HAKO, pull, push } from './hozon';
import { need } from './kadai';
import { AREA, LANDS } from './tochi';
export interface Set { season: Season; sky: Sky; area: number; who: readonly Who[]; seed: number }
export const SKIES: readonly (readonly Sky[])[] = [['fine', 'rain', 'early'], ['fine', 'hot', 'shower'], ['fine', 'early', 'rain'], ['fine', 'early', 'snow']], MOST = 8;
export const FIRST: Set = { season: 0, sky: 'fine', area: 0, who: ['haru', 'gen', 'mio', 'shu'], seed: 1 };
/** 歩く口と刻は、種で決まる。「歩き方を変える」は種を一つ進める */
export function dayOf(s: Set): Day { const r = dice(s.seed * 41 + 7), d3 = () => Math.floor(r() * 3) as 0 | 1 | 2, calls = s.who.map((who, i): Call => ({ who, come: d3(), go: d3(), at: 2 + i * 5 + Math.floor(r() * 7) })), asks: Ask[] = s.who.flatMap((a, i) => s.who.slice(i + 1).map((b): Ask => ({ a, b, kind: 'meet' }))), n = need(s.season, s.sky); return { sky: s.sky, area: s.area, calls, asks, fresh: [], leaf: 0, ...(n ? { need: n } : {}) }; }
const free = Object.fromEntries(Object.entries(THINGS).map(([k, c]) => [k, { ...c, cost: 0 }]));
export const bookFor = (s: Set): Book => ({ ...RULES, things: free, lands: LANDS, days: [{ ...dayOf(s), fresh: Object.keys(THINGS) }], start: 99, cap: 99, helpers: 99, hands: 99 });
export const garden = (s: Set): Game => { const book = bookFor(s); return { id: 'hako', book, store: HAKO, season: () => s.season, label: () => `箱庭　${AREA[s.area]}`, look: (a) => a, letters: [], begin: () => fresh(s) }; };
export const fresh = (s: Set): Toshi => ({ ...begin(bookFor(s)), te: 99, lean: 0, moss: 1, read: true });
/** 一年の終わりの境内を、そのまま持ってくる。普請の途中の物は、建ったことにする */
export const bring = (y: Toshi): Toshi => ({ ...fresh(FIRST), areas: y.areas.map((a) => ({ ...a, puts: a.puts.map((p) => ({ ...p, left: 0 })), leaves: [] })), lean: y.lean ?? 0, moss: y.moss ?? 1, craft: y.craft });
const KEY = `${HAKO}.set`;
export function setting(): Set { const v = pull(KEY) as Partial<Set> | null; if (!v || typeof v !== 'object') return FIRST; const season = ([0, 1, 2, 3] as const).find((q) => q === v.season) ?? 0, who = Array.isArray(v.who) ? WHO.filter((w) => v.who!.includes(w)).slice(0, MOST) : FIRST.who; return { season, sky: SKIES[season]!.find((q) => q === v.sky) ?? 'fine', area: Number.isInteger(v.area) && (v.area as number) >= 0 && (v.area as number) < LANDS.length ? (v.area as number) : 0, who: who.length > 1 ? who : FIRST.who, seed: Number.isInteger(v.seed) ? (v.seed as number) : 1 }; }
export const remember = (s: Set) => push(KEY, s);
