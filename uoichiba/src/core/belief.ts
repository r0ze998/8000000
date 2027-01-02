/** 当て推量。札から「ありそうな魚」をたくさん思い浮かべ、手がかりや人の動きに合うものほど重く見る。画面の目安も、試算の遊び手も、同じこれを使う */
import { dayOf } from './days';
import { BLUR, COST, KEYS, LOOKS, TRICK_OF, draw, shows, suspect, type Fish, type Trick, type Truth } from './fish';
import { dice } from './rng';
import { COMMON, PUSH, EYE, EDGE, faceOf, SOLO, talk, type Air, type Need, type Nod, type Rival } from './rivals';
import { bestYen, worth, type Order, type Trust } from './shops';

/** 眺めて知った、その魚への様子 */
export interface Sight { who: Rival; nod: Nod }
/** 組んだ相手が、そのまま教えてくれた見立て */
export interface Word { who: Rival; est: Truth }
export interface Dream { t: Truth; patchy: boolean; w: number; /** 丸のまま一キロ、もうけ無しで出せる値 */ v: number }
/** 手がかりのどれかが、条件どおり人を騙しているか。known に無い騙し方は、知らないので素直に受け取る */
export function dream(f: Fish, day: number, orders: readonly Order[], trust: Trust, known: readonly Trick[], n = 300, sights: readonly Sight[] = [], word: Word | null = null, half = false): Dream[] {
  const part = half ? 0.5 : 1, e = word && (word.who === 'rookie' && dayOf(day).solo ? SOLO : EYE[word.who]) as Partial<Record<'fat' | 'hue' | 'burn', number>> | null, d = dayOf(day), r = dice(f.kg * 31 + f.id * 7 + day * 101 + 9);
  return Array.from({ length: n }, () => {
    const { truth: t, patchy } = draw(f, d.heat, r, d.rich); let w = 1;
    for (const at of LOOKS) { const s = f.seen[at]; if (!s) continue; const k = TRICK_OF[at], aware = known.includes(k.trick); for (const key of KEYS) { const got = s[key]; if (got === undefined) continue; const want = k.key === key && suspect(f, k.trick) && !aware ? t[key] : shows(at, key, t, f, patchy), z = (got - want) / (BLUR[at][key]! * 0.41 + 0.015); w *= Math.exp(-0.5 * z * z) + 1e-5; } }
    for (const x of sights) if (x.who !== 'big') w *= nodFits(x.who, t, x.nod, d) + 0.02; if (word && e) for (const k of KEYS) { const s = e[k]; if (s) { const z = (word.est[k] - t[k]) / (s * 0.41 + 0.03); w *= Math.exp(-0.5 * z * z) + 1e-3; } }
    return { t, patchy, w, v: (bestYen(t, f.kg, orders, trust, 0.97, half ? 1 : 2) - COST * part) / (f.kg * part) };
  });
}
export const mean = (d: readonly Dream[]) => { let a = 0, b = 0; for (const x of d) { a += x.w * x.v; b += x.w; } return b ? a / b : 0; };
export const mid = (d: readonly Dream[]): Truth => { const o: Truth = { fat: 0, hue: 0, burn: 0 }; let b = 0; for (const x of d) { b += x.w; for (const k of KEYS) o[k] += x.w * x.t[k]; } for (const k of KEYS) o[k] /= b || 1; return o; };
/** 引き合う値の幅。八割がた、この中に収まる */
export function span(d: readonly Dream[], lo = 0.1, hi = 0.9): [number, number] { const s = [...d].sort((a, b) => a.v - b.v), all = s.reduce((a, x) => a + x.w, 0); let c = 0, x = s[0]!.v, y = s.at(-1)!.v, got = false; for (const e of s) { c += e.w; if (!got && c >= all * lo) { x = e.v; got = true; } if (c >= all * hi) { y = e.v; break; } } return [x, y]; }

/** 中身の一つについて、ありそうな幅 */
export function range(d: readonly Dream[], k: 'fat' | 'hue' | 'burn', lo = 0.12, hi = 0.88): [number, number] { const s = [...d].sort((a, b) => a.t[k] - b.t[k]), all = s.reduce((a, x) => a + x.w, 0); let c = 0, x = 0, y = 1, got = false; for (const e of s) { c += e.w; if (!got && c >= all * lo) { x = e.t[k]; got = true; } if (c >= all * hi) { y = e.t[k]; break; } } return [x, y]; }

/* ---- 人を読む。眺めた様子は画面の見立てにも入る。競りの降り方を読むのは、遊ぶ人と、試算の遊び手だけ ---- */
const SD: Record<Rival, number> = { old: 0.28, sushi: 0.28, rookie: 0.28, big: 9 };
/** その人の目には、この中身がどう映るか */
export const through = (r: Rival, t: Truth, solo = false): Truth => { const e = EYE[r]; return { fat: e.fat === undefined ? COMMON.fat : t.fat, hue: e.hue === undefined ? COMMON.hue : t.hue, burn: r === 'rookie' && !solo ? t.burn * 0.5 + COMMON.burn * 0.5 : e.burn === undefined ? COMMON.burn : t.burn }; };
const tail = (z: number) => 1 / (1 + Math.exp(1.7 * z));
export type Odds = Record<Need, number>;
export const odds = (r: Rival, says: Need | null, sky: { storm: boolean; lull: boolean; solo: boolean }): Odds => { const p = sky.storm ? [0, 0.3, 0.7] : sky.lull ? [0.6, 0.32, 0.08] : [0.34, 0.38, 0.28], o = p.map((x, i) => x * (says === null ? 1 : talk(r, sky.solo)[i]![says]!)), s = o[0]! + o[1]! + o[2]!; return { 0: o[0]! / s, 1: o[1]! / s, 2: o[2]! / s }; };
/** 降りた値、またはまだ上げている値が、その中身とその都合ならどれだけありそうか */
export function fits(r: Rival, lw: number, need: Need, at: number, gone: boolean, bought = false): number { const z = (Math.log(at) - lw - Math.log(bought ? PUSH[0] * 0.8 : PUSH[need])) / SD[r]; return gone ? Math.exp(-0.5 * z * z) + 0.004 : tail(z) + 0.004; }
export const logWorth = (r: Rival, t: Truth, solo = false) => Math.log(worth(through(r, t, solo)));
/** その中身なら、その様子になる見込み */
export function nodFits(r: Rival, t: Truth, nod: Nod, air: Air = { solo: false, soft: false }): number { const old = r === 'old', x = old ? t.burn : t.fat, s = faceOf(r, air) * 0.41 + 0.02, [a, b] = EDGE[r], low = old ? tail((a - x) / s) : tail((x - a) / s), high = old ? tail((x - b) / s) : tail((b - x) / s); return nod === 0 ? low : nod === 2 ? high : Math.max(0.01, 1 - low - high); }
/** 三人の手の下ろし方を、どれだけ重く見るか。新米は老舗を見て動くので、三人分そのままでは数えすぎになる。試算で、出した数と実際の損が合う値にした */
export const HEED = 0.3, /** 冬は相手が強気なので、手を下ろした訳を、もっと重く見る */ HEED_COLD = 0.55;
/** この値で自分に落ちたとき、損をする見込み 0〜1。自分に落ちるのは、ほかの三人がそこまでに手を下ろしたとき。つまり、皆が「そこまでの魚」と見た分だけ、悪い方へ寄る。誰がいくらで降りたかは入れない。それを読むのは、遊ぶ人 */
export function peril(d: readonly Dream[], day: number, price: number, says: Partial<Record<Rival, Need>> = {}, heed = dayOf(day).soft ? HEED_COLD : HEED): number {
  const sky = dayOf(day), who = ['old', 'sushi', 'rookie'] as const, o = who.map((r) => odds(r, says[r] ?? null, sky)); let a = 0, b = 0;
  for (const x of d) { let k = x.w; if (k < 1e-9) continue; who.forEach((r, i) => { const lw = logWorth(r, x.t, sky.solo); k *= 1 - Math.min(0.99, ([0, 1, 2] as const).reduce<number>((q, n) => q + o[i]![n] * fits(r, lw, n, price, false), 0)); }); k = x.w * (k / x.w) ** heed; b += k; if (x.v < price) a += k; } return b ? a / b : 0;
}
