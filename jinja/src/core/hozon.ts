/** 保存。読めない物は捨て、おかしな所のある物は直せる分だけ直す。遊べなくなるより、少し戻る方がよい */
import { THINGS, type Thing } from './hito';
import { DAYS } from './koyomi';
import { N } from './land';
import { act, begin, now, type Nanoka, type Op, type Past, type Set } from './nanoka';
const int = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi, obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v), list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []), cells = (v: unknown) => [...new Set_(list(v).filter((i): i is number => int(i, 0, N - 1)))];
const Set_ = globalThis.Set, thing = (v: unknown): v is Thing => THINGS.includes(v as Thing), share = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null);
/** 一つの記録を読み直す。どうにもならなければ null */
export function mend(v: unknown): Nanoka | null {
  if (!obj(v) || v.v !== 1 || !int(v.day, 0, DAYS.length)) return null; const b = begin(), day = v.day, d = DAYS[day]; if (list(v.past).length !== day) return null;
  const past = list(v.past).map((p, i): Past | null => (obj(p) && Array.isArray(p.bonds) && p.bonds.length === DAYS[i]!.asks.length && p.bonds.every((q) => int(q, 0, 2)) ? { day: i, bonds: p.bonds as Past['bonds'], hits: int(p.hits, 0, 9) ? p.hits : 0, guests: DAYS[i]!.calls.length, zai: int(p.zai, 0, 99) ? p.zai : 0 } : null)); if (past.some((p) => !p)) return null;
  const seen = new Set_<number>(), puts = list(v.puts).filter((p): p is Set & Record<string, unknown> => obj(p) && thing(p.kind) && int(p.at, 0, N - 1) && !seen.has(p.at) && !!seen.add(p.at)).map((p) => ({ kind: p.kind, at: p.at }));
  const worn = list(v.worn), lean = share(v.lean), s: Nanoka = { ...b, day, puts, zai: int(v.zai, 0, 999) ? v.zai : b.zai, te: int(v.te, 0, 99) ? v.te : 0, worn: worn.length === N && worn.every((w) => int(w, 0, 3)) ? (worn as number[]) : b.worn, leaves: cells(v.leaves), swept: cells(v.swept), talks: obj(v.talks) ? Object.fromEntries(Object.entries(v.talks).filter((q): q is [string, number] => int(q[1], 1, 7))) : {}, past: past as Past[], lean: day > 2 ? (lean ?? 0.5) : day === 2 ? lean : null, moss: share(v.moss), read: v.read === true, marks: d ? d.asks.map((_, i) => { const m = list(v.marks)[i]; return int(m, 0, N - 1) ? m : null; }) : [], ops: [] };
  /* 今日の手は、規則どおりに打てる物だけ打ち直す */
  return list(v.ops).reduce<Nanoka>((a, o) => { if (!obj(o) || !int(o.at, 0, N - 1)) return a; if (o.t === 'put' && thing(o.kind)) return act(a, { t: 'put', kind: o.kind, at: o.at }); if (o.t === 'move' && int(o.i, 0, now(a).puts.length - 1)) return act(a, { t: 'move', i: o.i, at: o.at } satisfies Op); return a; }, s);
}
const KEY = 'jinja.nanoka';
export function load(): Nanoka | null { try { const t = localStorage.getItem(KEY); return t ? mend(JSON.parse(t)) : null; } catch { return null; } }
export function save(s: Nanoka): boolean { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; /* 残せなくても遊べる */ } }
export const wipe = () => { try { localStorage.removeItem(KEY); } catch { /* 無くてもよい */ } };
