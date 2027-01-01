/** なぜ外れたか。競ったときの自分の読みと、切って分かった中身の差を、訳ごとの金額に分ける */
import { BLUR, KEYS, LOOKS, TRICK_OF, suspect, type Key, type Look, type Trick, type Truth } from './fish';
import { dream, mean, mid, span } from './belief';
import type { Rival } from './rivals';
import { bestSale } from './shops';
import { income, mindsOf, power, skill, wonFish, type Week } from './week';

/** 見なかった、手がかりに騙された、人を読み違えた、切り方と売り先、読みの幅の内 */
export type Cause = 'blind' | 'tricked' | 'people' | 'hand' | 'luck';
export interface Line { cause: Cause; /** マイナスは損 */ yen: number; key?: Key; at?: Look; who?: Rival; /** 焼けを黙って売った分 */ hid?: boolean }
export interface Account { lines: Line[]; /** 競ったときの読み */ guess: Truth; /** その読みで見込んでいた儲け */ hoped: number; /** 競ったときに分かっていた事だけで見て、買ってよい値だったか */ sound: boolean; trick: Trick | null; /** 一番大きい損の訳 */ main: Cause | null }
/** 手がかりが、いつもの狂いを越えて外れ、しかも騙される条件がそろっていたか */
function fooled(w: Week, at: Look): boolean { const f = wonFish(w)!, k = TRICK_OF[at], s = f.seen[at]?.[k.key]; return s !== undefined && suspect(f, k.trick) && Math.abs(s - f.truth[k.key]) > BLUR[at][k.key]! * 0.6 && (k.key === 'burn' ? s < f.truth.burn : s > f.truth[k.key]); }
/** 焼けや脂の薄さを、相手の降り方が教えていたか。要る朝だったのに早く降りた人がいれば、その人 */
function warned(w: Week, key: Key): Rival | null { const f = wonFish(w)!, t = w.taken[f.id]!, m = mindsOf(w), r: Rival = key === 'burn' ? 'old' : 'sushi', d = t.drops[r]; if (d === undefined || m[r].need === 0 || key === 'hue') return null; const e = m[r].est[f.id]!; return d < t.price * 0.88 && (key === 'burn' ? e.burn > 0.3 : e.fat < 0.45) ? r : null; }

export function account(w: Week): Account {
  const f = wonFish(w)!, D = dream(f, w.day, w.orders.map((o) => ({ ...o, done: false })), w.trust, w.tricks), guess = mid(D), each = w.paid / f.kg, orders = w.orders.map((o) => ({ ...o, done: false })), sale = (t: Truth) => bestSale(t, f.kg, orders, w.trust).yen, lines: Line[] = [], hoped = Math.round(mean(D) * f.kg - w.paid), sound = mean(D) >= each * 0.995 && w.paid <= power(w);
  // 読みの三つの中身を、本当の中身へ一つずつ直していく。直す順で偏らないよう、六通りの平均を取る
  const ways: Key[][] = [['fat', 'hue', 'burn'], ['fat', 'burn', 'hue'], ['hue', 'fat', 'burn'], ['hue', 'burn', 'fat'], ['burn', 'fat', 'hue'], ['burn', 'hue', 'fat']], gap: Truth = { fat: 0, hue: 0, burn: 0 };
  for (const o of ways) { const t = { ...guess }; let v = sale(t); for (const k of o) { t[k] = f.truth[k]; const n = sale(t); gap[k] += (n - v) / ways.length; v = n; } }
  let trick: Trick | null = null;
  for (const k of KEYS) {
    const yen = Math.round(gap[k] / 100) * 100; if (Math.abs(yen) < 2000) continue; const seers = LOOKS.filter((l) => f.seen[l]?.[k] !== undefined), bad = seers.find((l) => TRICK_OF[l].key === k && fooled(w, l)), by = yen < 0 ? warned(w, k) : null;
    if (bad && yen < 0) { lines.push({ cause: 'tricked', yen, key: k, at: bad }); trick = TRICK_OF[bad].trick; } else if (by) lines.push({ cause: 'people', yen, key: k, who: by }); else lines.push({ cause: seers.length ? 'luck' : 'blind', yen, key: k });
  }
  // 自分の読みより高くまで追った分
  const over = Math.round((mean(D) * f.kg - w.paid) / 100) * 100; if (over < -2000) lines.push({ cause: 'people', yen: over });
  const hand = Math.round((income(w) - bestSale(f.truth, f.kg, orders, w.trust, 1).yen) / 100) * 100; if (Math.abs(hand) >= 2000) lines.push({ cause: 'hand', yen: hand, hid: w.sales.some((s) => s.hid) }); void skill; void span;
  lines.sort((a, b) => a.yen - b.yen); return { lines, guess, hoped, sound, trick, main: lines[0] && lines[0].yen < 0 ? lines[0].cause : null };
}
