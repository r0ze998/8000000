/** 一年の保存。前の七日の記録（jinja.nanoka）には触れない */
import { N } from '../land';
import { act, begin, now, opening, place, type Area, type Book, type Op, type Past, type Put, type Toshi } from '../toshi';
const int = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi, obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v), list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []), cells = (v: unknown) => [...new Set(list(v).filter((i): i is number => int(i, 0, N - 1)))], share = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null), nums = (v: unknown, lo: number, hi: number, f: (n: unknown) => n is number = (n): n is number => int(n, lo, hi)) => (obj(v) ? Object.fromEntries(Object.entries(v).filter((q): q is [string, number] => f(q[1]))) : {});
/** 記録を読み直す。直せる所は直し、どうにもならなければ null */
export function mend(b: Book, v: unknown): Toshi | null {
  if (!obj(v) || v.v !== 2 || !int(v.day, 0, b.days.length) || list(v.past).length !== v.day) return null; const fresh = begin(b), day = v.day, d = b.days[day], side = v.side === 1 && d?.alt ? 1 : 0, asks = d ? (side ? d.alt!.asks : d.asks) : [];
  const past = list(v.past).map((p, i): Past | null => (obj(p) && list(p.got).every((q) => int(q, 0, 2)) && int(p.points, 0, 99) ? { day: i, got: list(p.got) as number[], points: p.points, hits: int(p.hits, 0, 9) ? p.hits : 0, gain: int(p.gain, 0, 99) ? p.gain : 0 } : null)); if (past.some((p) => !p)) return null;
  const areas = b.lands.map((_, k): Area => { const a = list(v.areas)[k], l = place(b, k), seen = new Set<number>(); if (!obj(a)) return fresh.areas[k]!; const puts = list(a.puts).flatMap((p): Put[] => { if (!obj(p) || typeof p.kind !== 'string' || !b.things[p.kind] || !int(p.at, 0, N - 1)) return []; const c = b.things[p.kind]!, own = Array.from({ length: c.wide ?? 1 }, (_, i) => (p.at as number) + i); if (own.some((i) => i >= N || seen.has(i) || i === l.shrine || i === l.front || l.ground[i] !== (c.bank ? 'bank' : 'grass'))) return []; own.forEach((i) => seen.add(i)); return [{ kind: p.kind, at: p.at, left: int(p.left, 0, c.days ?? 0) ? p.left : 0 }]; }), worn = list(a.worn); return { puts, worn: worn.length === N && worn.every((w) => int(w, 0, 3)) ? (worn as number[]) : fresh.areas[k]!.worn, leaves: cells(a.leaves) }; });
  const due = b.days.findIndex((q) => q.build === 'shrine'), lean = share(v.lean), s: Toshi = { ...fresh, day, side, area: d ? (side ? d.alt!.area : (d.area ?? 0)) : 0, areas, zai: int(v.zai, 0, b.cap) ? v.zai : b.start, te: int(v.te, 0, b.helpers) ? v.te : 0, swept: cells(v.swept), marks: asks.map((_, i) => { const m = list(v.marks)[i]; return int(m, 0, N - 1) ? m : null; }), bond: nums(v.bond, 1, b.stages), past: past as Past[], lean: due < 0 || day === due ? lean : day > due ? (lean ?? 0.5) : null, moss: share(v.moss), craft: nums(v.craft, 0, 1, (n): n is number => share(n) !== null), read: v.read === true, ops: [] };
  /* 春だけの頃に終えた記録も、次の季節の初日から続けられる */ if (d?.start && !s.read) return opening(b, s);
  return list(v.ops).reduce<Toshi>((a, o) => { if (!obj(o) || !int(o.at, 0, N - 1)) return a; if (o.t === 'put' && typeof o.kind === 'string' && b.things[o.kind]) return act(b, a, { t: 'put', kind: o.kind, at: o.at }); if (o.t === 'move' && int(o.i, 0, now(b, a).puts.length - 1)) return act(b, a, { t: 'move', i: o.i, at: o.at } satisfies Op); return a; }, s);
}
/** 保存の置き場。Steam 版では、ここだけを差し替える */
export interface Shelf { get(k: string): string | null; set(k: string, v: string): void; drop(k: string): void }
export const web: Shelf = { get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v), drop: (k) => localStorage.removeItem(k) };
const shelf = (): Shelf => (globalThis as { jinjaShelf?: Shelf }).jinjaShelf ?? web;
/** 保存の鍵。一年は YEAR、課題は面ごと、箱庭は一つ */
export const YEAR = 'jinja.toshi', HAKO = 'jinja.hako', KADAI = 'jinja.kadai';
export const pull = (key: string): unknown => { try { const t = shelf().get(key); return t ? (JSON.parse(t) as unknown) : null; } catch { return null; } };
export const push = (key: string, v: unknown): boolean => { try { shelf().set(key, JSON.stringify(v)); return true; } catch { return false; } };
export const load = (b: Book, key = YEAR): Toshi | null => { try { return mend(b, pull(key)); } catch { return null; } };
export const save = (s: Toshi, key = YEAR) => push(key, s);
export const wipe = (key = YEAR) => { try { shelf().drop(key); } catch { /* 無くてもよい */ } };
