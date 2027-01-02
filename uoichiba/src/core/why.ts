/** なぜ外れたか。答えるのは「次に何をすればよいか」だけ。承知の上の賭けに負けた朝は、叱らない。一つの朝に、言うことは一つだけ */
import { mid, range } from './belief';
import { BLUR, KEYS, LOOKS, TRICK_OF, suspect, type Fish, type Key, type Look, type Trick, type Truth } from './fish';
import type { Need, Nod, Rival } from './rivals';
import { bestSale } from './shops';
import { costOf, mindsOf, perilOf, readOf, result, sightsOf, type Week } from './week';

/** 勝った、賭けに負けた、手がかりを読み違えた、人の動きを見落とした、刻を余らせて見なかった、値を追いすぎた、売り方 */
export type Verdict = 'won' | 'bet' | 'tricked' | 'people' | 'unseen' | 'chase' | 'hand';
export interface Line { /** 中身の三つか、売り方 */ key: Key | 'hand'; yen: number }
export interface Account {
  guess: Truth; /** 読みの幅。競る前の札に出ていた帯と同じ */ band: Record<Key, [number, number]>; /** 落ちた値での、損の見込み 0〜1。競りの画面に出ていた数 */ peril: number; each: number; /** 読みどおりなら、いくらの儲けだったか */ hoped: number; real: number; lines: Line[];
  verdict: Verdict; /** 一番響いた中身 */ key: Key | null; /** 騙した手がかり */ at: Look | null; trick: Trick | null; /** 見落とした人の動き */ drop: { who: Rival; price: number; says: Need } | null; /** そこが分かっていれば、出せた値 */ could: number | null; /** この魚に回せた一刻。買わなかった魚に使った分か、余らせた分 */ swap: { fish: number; at: Look; to: Look } | null; hid: boolean; /** その中身に詳しい人の、見ていた顔。そばへ行っていなければ無し */ face: Nod | null;
}
const r100 = (x: number) => Math.round(x / 100) * 100;
export const LOOK_FOR: Record<Key, Look> = { fat: 'belly', hue: 'tail', burn: 'dig' };
function fooled(f: Fish, at: Look): boolean { const k = TRICK_OF[at], s = f.seen[at]?.[k.key]; return s !== undefined && suspect(f, k.trick) && Math.abs(s - f.truth[k.key]) > BLUR[at][k.key]! * 0.6 + 0.04 && (k.key === 'burn' ? s < f.truth.burn : s > f.truth[k.key]); }
/** 「要る」と口にした人が、早く降りていた。競りの間に見えていて、しかも悪い知らせだったもの */
function dropped(w: Week, f: Fish, key: Key): Account['drop'] {
  if (key === 'hue') return null; const m = mindsOf(w), who: 'old' | 'sushi' = key === 'burn' ? 'old' : 'sushi', d = w.taken[f.id]!.drops[who], e = m[who].est[f.id]!, says = m[who].says; return d !== undefined && w.deal?.who !== who && w.heard.includes(who) && says > 0 && m[who].need > 0 && d < w.taken[f.id]!.price * 0.88 && (key === 'burn' ? e.burn > 0.3 : e.fat < 0.45) ? { who, price: d, says } : null;
}
export function account(w: Week, i: number): Account {
  const h = w.haul[i]!, f = w.fish[h.id]!, orders = w.orders.map((o) => ({ ...o, done: false })), then: Week = { ...w, orders }, D = readOf(then, f), guess = mid(D), each = h.paid / (f.kg * (h.half ? 0.5 : 1)), left = h.half ? (['back', 'belly'] as const) : (['back', 'back', 'belly', 'belly'] as const), kg = f.kg * (h.half ? 0.5 : 1), sale = (t: Truth) => bestSale(t, f.kg, orders, w.trust, 1, left).yen, hoped = r100(sale(guess) - costOf(w, i) - h.paid), real = result(w, i), peril = perilOf(then, f, each, D), band = { fat: range(D, 'fat'), hue: range(D, 'hue'), burn: range(D, 'burn') };
  // 三つの中身を、本当の中身へ一つずつ直していく。直す順で偏らないよう、六通りの平均を取る。足すと、必ず実際の儲けになる
  const ways: Key[][] = [['fat', 'hue', 'burn'], ['fat', 'burn', 'hue'], ['hue', 'fat', 'burn'], ['hue', 'burn', 'fat'], ['burn', 'fat', 'hue'], ['burn', 'hue', 'fat']], gap: Truth = { fat: 0, hue: 0, burn: 0 };
  for (const o of ways) { const t = { ...guess }; let v = sale(t); for (const k of o) { t[k] = f.truth[k]; const n = sale(t); gap[k] += (n - v) / ways.length; v = n; } }
  const lines: Line[] = KEYS.map((key) => ({ key, yen: r100(gap[key]) })), hand = real - hoped - lines.reduce((a, l) => a + l.yen, 0); lines.push({ key: 'hand', yen: hand });
  const worst = [...KEYS].sort((a, b) => gap[a] - gap[b])[0]!, could = gap[worst] < 0 ? Math.max(0, Math.round((sale({ ...guess, [worst]: f.truth[worst] }) - costOf(w, i)) / kg / 50) * 50) : null, told = could !== null && could < each, out = f.truth[worst] < band[worst][0] - 0.04 || f.truth[worst] > band[worst][1] + 0.04;
  const sly = KEYS.map((k) => LOOKS.find((l) => TRICK_OF[l].key === k && fooled(f, l))).filter((x): x is Look => !!x).sort((a, b) => gap[TRICK_OF[a].key] - gap[TRICK_OF[b].key])[0] ?? null, learn = sly && gap[TRICK_OF[sly].key] < -3000 ? TRICK_OF[sly].trick : null, mine = sly && TRICK_OF[sly].key === worst ? sly : null, drop = told ? dropped(w, f, worst) : null;
  const to = LOOK_FOR[worst], need = told && !f.seen[to], other = need ? w.fish.find((x) => !w.haul.some((k) => k.id === x.id) && Object.keys(x.seen).length > 0) : undefined, swap = other ? { fish: other.id, at: LOOKS.find((l) => other.seen[l])!, to } : null;
  const verdict: Verdict = real >= 0 ? 'won' : hand < 0 && real - hand >= 0 ? 'hand' : mine && told && out ? 'tricked' : peril >= 0.5 ? 'chase' : drop ? 'people' : need && w.time > 0 ? 'unseen' : 'bet';
  return { guess, band, peril, each, hoped, real, lines, verdict, key: gap[worst] < 0 ? worst : null, at: verdict === 'tricked' ? mine : null, trick: learn, drop: verdict === 'people' ? drop : null, could: told ? could : null, swap: verdict === 'bet' ? swap : null, hid: w.sales.some((s) => s.hid && s.fish === f.id), face: sightsOf(w, f).find((x) => x.who === (worst === 'burn' ? 'old' : 'sushi') && worst !== 'hue')?.nod ?? null };
}
