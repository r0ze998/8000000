/** 当て推量。札から「ありそうな魚」をたくさん思い浮かべ、手がかりや人の動きに合うものほど重く見る。画面の目安も、試算の遊び手も、同じこれを使う */
import { dayOf } from './days';
import { BLUR, COST, KEYS, LOOKS, TRICK_OF, draw, shows, suspect, type Fish, type Trick, type Truth } from './fish';
import { dice } from './rng';
import { COMMON, PUSH, TALK, EYE, nods, type Need, type Rival } from './rivals';
import { bestYen, worth, type Order, type Trust } from './shops';

export interface Dream { t: Truth; patchy: boolean; w: number; /** 丸のまま一キロ、もうけ無しで出せる値 */ v: number }
/** 手がかりのどれかが、条件どおり人を騙しているか。known に無い騙し方は、知らないので素直に受け取る */
export function dream(f: Fish, day: number, orders: readonly Order[], trust: Trust, known: readonly Trick[], n = 300): Dream[] {
  const d = dayOf(day), r = dice(f.kg * 31 + f.id * 7 + day * 101 + 9);
  return Array.from({ length: n }, () => {
    const { truth: t, patchy } = draw(f, d.heat, r); let w = 1;
    for (const at of LOOKS) { const s = f.seen[at]; if (!s) continue; const k = TRICK_OF[at], aware = known.includes(k.trick); for (const key of KEYS) { const got = s[key]; if (got === undefined) continue; const want = k.key === key && suspect(f, k.trick) && !aware ? t[key] : shows(at, key, t, f, patchy), z = (got - want) / (BLUR[at][key]! * 0.41 + 0.015); w *= Math.exp(-0.5 * z * z) + 1e-5; } }
    return { t, patchy, w, v: (bestYen(t, f.kg, orders, trust, 0.97) - COST) / f.kg };
  });
}
export const mean = (d: readonly Dream[]) => { let a = 0, b = 0; for (const x of d) { a += x.w * x.v; b += x.w; } return b ? a / b : 0; };
export const mid = (d: readonly Dream[]): Truth => { const o: Truth = { fat: 0, hue: 0, burn: 0 }; let b = 0; for (const x of d) { b += x.w; for (const k of KEYS) o[k] += x.w * x.t[k]; } for (const k of KEYS) o[k] /= b || 1; return o; };
/** 引き合う値の幅。八割がた、この中に収まる */
export function span(d: readonly Dream[], lo = 0.1, hi = 0.9): [number, number] { const s = [...d].sort((a, b) => a.v - b.v), all = s.reduce((a, x) => a + x.w, 0); let c = 0, x = s[0]!.v, y = s.at(-1)!.v, got = false; for (const e of s) { c += e.w; if (!got && c >= all * lo) { x = e.v; got = true; } if (c >= all * hi) { y = e.v; break; } } return [x, y]; }

/* ---- 人を読む。ここから下は、試算の遊び手だけが使う ---- */
const SD: Record<Rival, number> = { old: 0.15, sushi: 0.12, rookie: 0.17 };
/** その人の目には、この中身がどう映るか */
export const through = (r: Rival, t: Truth): Truth => { const e = EYE[r]; return { fat: e.fat === undefined ? COMMON.fat : t.fat, hue: e.hue === undefined ? COMMON.hue : t.hue, burn: r === 'rookie' ? t.burn * 0.5 + COMMON.burn * 0.5 : e.burn === undefined ? COMMON.burn : t.burn }; };
const tail = (z: number) => 1 / (1 + Math.exp(1.7 * z));
export type Odds = Record<Need, number>;
export const odds = (r: Rival, says: Need | null, storm: boolean): Odds => { const p = storm ? [0, 0.3, 0.7] : [0.34, 0.38, 0.28], o = p.map((x, i) => x * (says === null ? 1 : TALK[r][i]![says]!)), s = o[0]! + o[1]! + o[2]!; return { 0: o[0]! / s, 1: o[1]! / s, 2: o[2]! / s }; };
/** 降りた値、またはまだ上げている値が、その中身とその都合ならどれだけありそうか */
export function fits(r: Rival, lw: number, need: Need, at: number, gone: boolean, bought = false): number { const z = (Math.log(at) - lw - Math.log(bought ? PUSH[0] * 0.8 : PUSH[need])) / SD[r]; return gone ? Math.exp(-0.5 * z * z) + 0.004 : tail(z) + 0.004; }
export const logWorth = (r: Rival, t: Truth) => Math.log(worth(through(r, t)));
export const nodFits = (r: Rival, t: Truth, nod: boolean) => { const e = EYE[r], k = r === 'old' ? 'burn' : 'fat', s = (e[k] ?? 0.3) * 0.41 + 0.02, at = r === 'old' ? 0.25 : 0.5, p = r === 'old' ? tail((t.burn - at) / s) : tail((at - t.fat) / s); void nods; return nod ? p : 1 - p; };
