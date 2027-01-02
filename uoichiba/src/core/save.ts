/** 保存。一手ごとに書き、閉じても同じ続きから始まる。中身を知ったあとで競りの前へ戻ることはできない */
import { newTrust } from './shops';
import { SUMMER } from './days';
import { DEFT, VERSION, from, type Week } from './week';

export const SAVE = 'uoichiba.save';
export interface Box { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
/** 七日だけだった版の保存。分かっている事と手元の金だけを引き継ぐ */
interface First { v: 1; seed: number; day: number; phase: string; cash: number; trust: Week['trust']; tricks: Week['tricks']; said: Week['said']; shadow: number; past: { day: number; yen: number; bought: boolean; trust: Week['trust']; account: { main: string | null } | null }[] }
/** 版 1 → 2：締めの済んだ日は翌朝から、途中の日はその日の朝から始め直す。七日を終えていれば八日目へ */
function second(w: First): Week {
  const shut = w.phase === 'why' || w.phase === 'end', last = w.past.at(-1), day = Math.min(8, w.day + (shut ? 1 : 0));
  return from(w.seed, day, { cash: w.cash, trust: shut ? w.trust : last?.trust ?? newTrust(), tricks: w.tricks, said: w.said, shadow: w.shadow, past: w.past.map((p) => ({ day: p.day, yen: p.yen, bought: p.bought, result: p.yen, main: p.account?.main ?? null })) });
}
/** 二十一日あった版。八日目から先は日の中身が変わったので、その日の朝から始め直す。十五日目より先は、夏を終えたところとする */
type Second = Omit<Week, 'visit' | 'neat'>;
/** 版 3・4 → 5：秋や冬が無かった版。足りない欄を、初めの値で埋めるだけ。一手の途中からでも、そのまま続く */
const fourth = (w: Week): Week => ({ ...from(w.seed, w.day, {}), ...w, v: VERSION, sore: { ...w.sore, big: 0 } });
function third(w: Second): Week {
  const shut = w.phase === 'why' || w.phase === 'shop' || w.phase === 'end', day = w.day + (shut ? 1 : 0), past = w.past.map((p) => ({ ...p, main: null })), keep = { cash: w.cash, trust: w.trust, tricks: w.tricks, said: w.said, shadow: w.shadow, past, ups: w.ups, owed: w.owed, tank: w.tank, sore: w.sore };
  return day > SUMMER || w.phase === 'end' ? { ...from(w.seed, SUMMER, keep), phase: 'end', past: past.slice(0, SUMMER) } : { ...from(w.seed, day, keep), neat: DEFT };
}
/** 読めない物や、知らない版の物は、無かったことにする。版が上がったら、ここで読み替える */
export function revive(raw: unknown): Week | null { const w = raw as Week | null; if (!w || typeof w !== 'object' || !Array.isArray(w.fish) || !Array.isArray(w.past) || typeof w.day !== 'number' || typeof w.cash !== 'number') return null; const v = w.v as number; if (v === 1) return second(raw as First); if (!Array.isArray(w.haul) || !Array.isArray(w.items)) return null; return v === 2 ? third(raw as Second) : v === 3 || v === 4 ? fourth(w) : v === VERSION ? w : null; }
export function load(b: Box | null): Week | null { try { return revive(JSON.parse(b?.getItem(SAVE) ?? 'null')); } catch { return null; } }
/** 書けたかどうかを返す */
export function store(b: Box | null, w: Week): boolean { try { if (!b) return false; b.setItem(SAVE, JSON.stringify(w)); return true; } catch { return false; } }
/** ブラウザの置き場。使えない所では無し */
export function shelf(): Box | null { try { const s = window.localStorage; s.setItem('uoichiba.try', '1'); s.removeItem('uoichiba.try'); return s; } catch { return null; } }
