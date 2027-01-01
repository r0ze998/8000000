/** なぜ外れたか。競ったときの読みから見込んだ儲けと、実際の儲けの差を、訳ごとの金額に分ける。分けた額を全部足すと、必ず実際の儲けになる */
import { mean, mid, range } from './belief';
import { BLUR, KEYS, LOOKS, TRICK_OF, suspect, type Fish, type Key, type Look, type Trick, type Truth } from './fish';
import { RIVALS, type Need, type Nod, type Rival } from './rivals';
import { bestSale } from './shops';
import { costOf, mindsOf, readOf, result, sightsOf, type Week } from './week';

/** 読みより高く追った、見なかった、手がかりに騙された、人の様子を見落とした、切り方と売り先、読みの幅の内 */
export type Cause = 'over' | 'blind' | 'tricked' | 'people' | 'hand' | 'luck';
/** その読みの根になった事、または、外れを教えていた事 */
export type Proof = { kind: 'clue'; at: Look; seen: number; trick: Trick | null } | { kind: 'none' } | { kind: 'nod'; who: Rival; nod: Nod } | { kind: 'drop'; who: Rival; price: number; need: Need };
export interface Line { cause: Cause; /** マイナスは損 */ yen: number; key?: Key; /** なぜそう読んだか */ from?: Proof; /** 何が教えていたか */ sign?: Proof; /** そこだけ正しく分かっていれば、出せた値。丸のまま一キロ */ could?: number; hid?: boolean }
export interface Account { guess: Truth; /** 読みの幅。競る前の札に出ていた帯と同じ */ band: Record<Key, [number, number]>; /** 読みどおりなら、いくらの儲けだったか */ hoped: number; real: number; lines: Line[]; /** 競ったときに分かっていた事だけで見て、買ってよい値だったか */ sound: boolean; trick: Trick | null; main: Cause | null; each: number }
const r100 = (x: number) => Math.round(x / 100) * 100;
function fooled(f: Fish, at: Look): boolean { const k = TRICK_OF[at], s = f.seen[at]?.[k.key]; return s !== undefined && suspect(f, k.trick) && Math.abs(s - f.truth[k.key]) > BLUR[at][k.key]! * 0.6 + 0.04 && (k.key === 'burn' ? s < f.truth.burn : s > f.truth[k.key]); }
/** 悪い知らせを、人の様子や降り方が教えていたか。眺めた様子が先、次に降り方 */
function sign(w: Week, f: Fish, key: Key): Proof | null {
  if (key === 'hue') return null; const m = mindsOf(w), who: Rival = key === 'burn' ? 'old' : 'sushi', nod = sightsOf(w, f).find((x) => x.who === who && x.nod === 0); if (nod) return { kind: 'nod', who, nod: 0 };
  const t = w.taken[f.id]!, d = t.drops[who], e = m[who].est[f.id]!; return d !== undefined && m[who].need > 0 && d < t.price * 0.88 && (key === 'burn' ? e.burn > 0.3 : e.fat < 0.45) ? { kind: 'drop', who, price: d, need: m[who].need } : null;
}
export function account(w: Week, i: number): Account {
  const h = w.haul[i]!, f = w.fish[h.id]!, orders = w.orders.map((o) => ({ ...o, done: false })), D = readOf({ ...w, orders }, f), guess = mid(D), each = h.paid / f.kg, sale = (t: Truth) => bestSale(t, f.kg, orders, w.trust).yen, hoped = r100(sale(guess) - costOf(i) - h.paid), real = result(w, i), lines: Line[] = []; let trick: Trick | null = null;
  // 三つの中身を、本当の中身へ一つずつ直していく。直す順で偏らないよう、六通りの平均を取る
  const ways: Key[][] = [['fat', 'hue', 'burn'], ['fat', 'burn', 'hue'], ['hue', 'fat', 'burn'], ['hue', 'burn', 'fat'], ['burn', 'fat', 'hue'], ['burn', 'hue', 'fat']], gap: Truth = { fat: 0, hue: 0, burn: 0 };
  for (const o of ways) { const t = { ...guess }; let v = sale(t); for (const k of o) { t[k] = f.truth[k]; const n = sale(t); gap[k] += (n - v) / ways.length; v = n; } }
  for (const k of KEYS) {
    const yen = r100(gap[k]), seers = LOOKS.filter((l) => f.seen[l]?.[k] !== undefined), bad = yen < 0 ? seers.find((l) => TRICK_OF[l].key === k && fooled(f, l)) : undefined, hint = yen < 0 ? sign(w, f, k) : null, at = bad ?? (k === 'fat' && f.seen.belly ? 'belly' : seers[0]), known = Math.max(0, Math.round((sale({ ...guess, [k]: f.truth[k] }) - costOf(i)) / f.kg / 50) * 50);
    const line: Line = { cause: bad ? 'tricked' : hint ? 'people' : seers.length ? 'luck' : 'blind', yen, key: k, from: at ? { kind: 'clue', at, seen: f.seen[at]![k]!, trick: bad ? TRICK_OF[bad].trick : null } : { kind: 'none' }, could: known }; if (hint) line.sign = hint; if (bad && yen < -3000) trick = TRICK_OF[bad].trick; lines.push(line);
  }
  const rest = real - hoped - lines.reduce((a, l) => a + l.yen, 0); lines.push({ cause: 'hand', yen: rest, hid: w.sales.some((s) => s.hid && s.fish === f.id) }); lines.sort((a, b) => a.yen - b.yen);
  const worst = lines[0]!; return { guess, band: { fat: range(D, 'fat'), hue: range(D, 'hue'), burn: range(D, 'burn') }, hoped, real, lines, sound: mean(D) >= each * 0.985, trick, main: hoped < 0 && hoped < worst.yen ? 'over' : worst.yen < 0 ? worst.cause : null, each };
}
void RIVALS;
