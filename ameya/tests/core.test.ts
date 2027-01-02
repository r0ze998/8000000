import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PLANS, playMonth, tug } from '../src/core/bot';
import { CORE_DAY, DAY, DAYS, MIX, closing, dateOf, dayOf, titleOf, weekOf, youbi } from '../src/core/calendar';
import { CELLS, PIECES, STIFF, THIN, bagsOf, bent, blank, done, flat, from, goodOf, inkAt, nearest, placeOf, rodOf, sameDesign, share, six, thick, twin, under, warm, type Design } from '../src/core/kumi';
import { drag, fingers, gain, grab, loose, stroke } from '../src/core/pull';
import { pack, unpack } from '../src/core/save';
import { RENT, YEN, again, askOf, billsOf, bulkOf, callers, canHand, choices, cook, coreOf, expected, hand, keepCore, nextWeek, odds, openShop, orderOf, owed, place, potsOf, price, pull as draw, rewind, serve, settle, sleep, slotsOf, staple, start, type State } from '../src/core/shop';
import { KINDS, liking, traitsOf } from '../src/core/taste';
import { PART_IDS, TEHON, TEHON_IDS, chance, cover, dye, mirror, own } from '../src/core/tehon';
import { ASKS, DEAR, EMPTY, GLAD, HUM, LIKE, NAMES, ORDERS, ROUGH, TIRED, WANT, WHO, hiOf, say } from '../src/core/words';

/** 飴をつかんで、左右に代わるがわる引く。sec は一回にかける秒 */
function pull(sec: number, seed: number, o: NonNullable<Parameters<typeof tug>[4]> = {}) {
  const c = rodOf(seed), f = fingers(), thin = o.thin ?? 0.3; let t = 0, k = 0; while (thick(c) > thin && !done(c) && t < 60) { t += tug(f, c, k++ % 2 ? 1 : -1, sec, { ...o, thin }); if (c.heat < STIFF + 0.02) warm(c); } return { c, t, k, good: goodOf(c) };
}
const mean = (f: (seed: number) => number, n = 12) => Array.from({ length: n }, (_, i) => f(i + 1)).reduce((a, b) => a + b, 0) / n, rod = (seed = 1) => pull(1, seed).c;
const day = (s: State) => { while (s.pots) s = cook(s, TEHON[TEHON_IDS[s.book.length % 6]!], rod(), '').s; s = openShop(settle(s)); while (s.phase === 'open') s = serve(s)!.s; return s; }, next = (s: State) => { const t = sleep(s); return t.phase === 'week' ? nextWeek(t) : t; }, reach = (d: number, seed = 1) => { let s = start(seed); while (s.day < d) s = next({ ...day(s), cash: 9000 }); return s; };
const withCore = (bg: 'white' | 'yellow', at: readonly number[], r: 1 | 2, d = TEHON.face): Design => { const b = blank(); b.cells.fill(bg); return { ...b, inlays: at.map((i) => ({ at: i, r, d })) }; };

describe('伸ばす', () => {
  it('ふつうに引けば、よく出来る。一本は、三、四回、八秒まで', () => { for (const sec of [0.7, 1, 1.4, 2]) { expect(mean((s) => pull(sec, s, { roll: 0 }).good), `${sec}秒`).toBeGreaterThanOrEqual(13); expect(mean((s) => pull(sec, s).t)).toBeLessThanOrEqual(8); expect(mean((s) => pull(sec, s).k)).toBeLessThanOrEqual(4); } });
  it('急ぎすぎる、長く放っておく、では崩れる', () => { expect(mean((s) => pull(0.25, s).good)).toBeLessThanOrEqual(7); expect(mean((s) => pull(1, s, { roll: 0, rest: 4 }).good)).toBeLessThanOrEqual(7); });
  it('ねじれは、転がせば直る', () => { const c = rodOf(3), f = fingers(); tug(f, c, 1, 0.2); tug(f, c, -1, 0.2); const a = Math.max(...c.twist.map(Math.abs)); for (let i = 0; i < 8; i++) tug(f, c, 1, 0.3, { more: 0, roll: 5, rest: 0 }); expect(a).toBeGreaterThan(0.2); expect(Math.max(...c.twist.map(Math.abs))).toBeLessThan(a * 0.6); });
  it('画面が遅くても、出来は変わらない', () => { for (const sec of [0.6, 1]) expect(Math.abs(mean((s) => pull(sec, s, { fps: 8 }).good) - mean((s) => pull(sec, s).good))).toBeLessThanOrEqual(2); });
  it('離した直後にまとめて届いた引きも、消えない', () => { const c = rodOf(1), f = fingers(); grab(f, 0.7); drag(f, 0.5, 0); loose(f); let s = 0; for (let i = 0; i < 4; i++) s += stroke(f, c, 0.3); expect(s).toBeGreaterThan(0.45); });
  it('手を添えてもらえば、急いでもよい', () => expect(mean((s) => pull(0.3, s, { roll: 0, helped: true }).good)).toBeGreaterThanOrEqual(12));
  it('外へ引いた時だけ伸び、画面の大きさには寄らない', () => { expect(gain(2, 1, 2)).toBeCloseTo(0.25); expect(gain(-2, -1, 2)).toBeCloseTo(0.25); expect(gain(1, 0.5, 1)).toBeCloseTo(0.25); expect(gain(2, -1, 2)).toBe(0); });
  it('細く伸ばすほど、袋は増える', () => { const a = pull(1, 2, { thin: 0.39 }).c, b = pull(1, 2, { thin: THIN * 1.02 }).c; expect(bagsOf(b)).toBeGreaterThan(bagsOf(a) + 3); });
  it('狂いのない棒は、組んだままの断面になる', () => { const c = rodOf(1); expect(from(c, 0.5, 0.3, -0.2)).toEqual([0.3, -0.2]); for (let k = 0; k < PIECES; k++) expect(bent(c, placeOf(k))).toBe(0); });
});
describe('柄', () => {
  it('左右の対は行って戻り、六方は六つか一つ', () => CELLS.forEach((_, i) => { expect(twin(twin(i))).toBe(i); expect([1, 6]).toContain(six(i).length); expect(six(i)).toContain(i); }));
  it('手本はそのまま、色替えは一段、描けば自分の柄', () => { for (const k of TEHON_IDS) { expect(own(TEHON[k]), k).toBe(0); expect(own(dye(TEHON[k], 2)), k).toBe(1); } const d = blank(); mirror('six', cover('petal', 20)).forEach((i) => (d.cells[i] = 'blue')); expect(own(d)).toBe(2); expect(own(blank())).toBe(0); });
  it('部品は、どこに置いても何かが入る', () => { for (const p of PART_IDS) CELLS.forEach((_, i) => { const n = cover(p, i).length; expect(n).toBeGreaterThan(0); expect(n, `${p} ${i}`).toBeLessThan(40); }); });
  it('どの客にも、よろこぶ柄がある', () => { const all = [...TEHON_IDS.flatMap((k) => [0, 1, 2, 3, 4].map((n) => dye(TEHON[k], n))), ...Array.from({ length: 80 }, (_, i) => chance(i))]; for (const k of KINDS) expect(Math.max(...all.map((d) => liking(k, d))), k).toBeGreaterThan(0.7); });
  it('一つの柄で、みんなは満足しない', () => { for (const k of TEHON_IDS) expect(Math.min(...KINDS.map((x) => liking(x, TEHON[k]))), k).toBeLessThan(0.55); });
  it('注文の三つの言葉は同時に満たせて、手本のままでは足りない', () => {
    const cores = [TEHON.face, TEHON.hana, TEHON.ume, TEHON.mari], rims = ['blue', 'green', 'red'] as const, face = { cells: [...TEHON.face.cells], rim: 'red' as const }; mirror('pair', cover('dot', 3)).forEach((i) => (face.cells[i] = 'blue'));
    const mono = blank(); mirror('six', cover('petal', nearest(0, 0.5))).forEach((i) => (mono.cells[i] = 'red')); mono.cells[nearest(0, 0)] = 'red';
    const plain = [face, mono, ...Array.from({ length: 2500 }, (_, i) => chance(i)), ...TEHON_IDS.flatMap((k) => [1, 2, 3, 4].map((n) => dye(TEHON[k], n)))], more = plain.slice(0, 300).flatMap((d, i) => [{ ...d, rim: rims[i % 3]!, inlays: mirror('six', [nearest(0, 0.55)]).map((at) => ({ at, r: 1 as const, d: cores[i % 4]! })) }, { ...d, rim: rims[i % 3]! }]);
    for (const a of ASKS) { expect(Math.max(...[...plain, ...more].map((d) => a.test(d).filter(Boolean).length)), String(a.id)).toBe(3); for (const k of TEHON_IDS) expect(a.test(TEHON[k]).every(Boolean), `${a.id} ${k}`).toBe(false); expect(a.test(blank()).filter(Boolean).length, String(a.id)).toBeLessThan(3); }
  });
});
describe('合わせ組み', () => {
  const c = nearest(0, 0);
  it('芯の中は小さな柄、外は元のまま', () => { const d = withCore('yellow', [c], 2); expect(inkAt(d, 0.9, 0)).toBe('yellow'); const inks = new Set(Array.from({ length: 900 }, (_, i) => inkAt(d, ((i % 30) / 30 - 0.5) * 0.8, (Math.floor(i / 30) / 30 - 0.5) * 0.8))); for (const k of ['black', 'red', 'pink', 'white'] as const) expect(inks.has(k), k).toBe(true); });
  it('色の割合も顔つきも、芯の中まで数える', () => { const d = withCore('yellow', [c], 2, TEHON.sun); expect(share(d, 'red')).toBeGreaterThan(0.03); expect(flat(d)).toHaveLength(CELLS.length); expect(traitsOf(d).fine).toBeGreaterThan(0.5); expect(traitsOf(withCore('white', [c], 2)).face).toBeGreaterThan(0.5); expect(traitsOf(TEHON.sun).fine).toBe(0); expect(own(d)).toBe(2); });
  it('伸ばした歪みは、芯の中にも同じだけ出る', () => { const d = withCore('white', [c], 2), bad = rodOf(1); bad.twist.fill(1.2); let off = 0; for (let i = 0; i < 400; i++) { const x = ((i % 20) / 20 - 0.5) * 0.8, y = (Math.floor(i / 20) / 20 - 0.5) * 0.8, [u, v] = from(bad, 0.5, x, y); if (inkAt(d, u, v) !== inkAt(d, x, y)) off++; } expect(off).toBeGreaterThan(20); });
  it('同じ柄かどうかは、芯の場所と中身まで見る', () => { const a = withCore('white', [c], 2); expect(sameDesign(a, withCore('white', [c], 2))).toBe(true); expect(sameDesign(a, withCore('white', [c], 1))).toBe(false); expect(sameDesign(a, withCore('white', [c], 2, TEHON.sun))).toBe(false); expect(sameDesign(a, blank())).toBe(false); });
  it('芯は二袋と引き換えに六本。足りないまま組むと、その鍋の袋が減る', () => { let s: State = { ...reach(CORE_DAY), pots: 5, stock: [], shelf: Array(6).fill(null) }; const x = cook(s, TEHON.ume, rod(), ''); s = keepCore(x.s, x.pat.id, x.s.stock[0]!.id); expect(s.stock[0]!.bags).toBe(x.bags - YEN.core); expect(coreOf(s, TEHON.ume)!.n).toBe(6); const d = withCore('white', mirror('six', [nearest(0, 0.55)]), 1, TEHON.ume), a = cook(s, d, rod(), ''); expect(coreOf(a.s, TEHON.ume)).toBeUndefined(); const b = cook(a.s, d, rod(), ''); expect(b.bags).toBe(a.bags - YEN.core); expect(b.pat.id).toBe(a.pat.id); });
  it('芯が覆う棒は、大きいほど多い', () => { expect(under(c, 1).length).toBe(7); expect(under(c, 2).length).toBe(19); });
});
describe('暦', () => {
  it('二十八日。曜日と日付は、昭和三十九年の暦と合う', () => { expect(DAYS).toBe(28); for (let d = 1; d <= DAYS; d++) { const t = new Date(Date.UTC(1964, 3, 14 + d)); expect(youbi(d)).toBe('日月火水木金土'[t.getUTCDay()]); } expect([titleOf(1), titleOf(7), titleOf(11), titleOf(16), titleOf(17), titleOf(21), titleOf(28)]).toEqual(['四月十五日', '四月二十一日', '四月二十五日', '四月三十日', '五月一日', '五月五日', '五月十二日']); expect(dateOf(26).date).toBe('十日'); });
  it('家賃は週の終わり、市の日は鍋を使わない', () => { for (let d = 1; d <= DAYS; d++) { expect(closing(d)).toBe(d % 7 === 0); if (dayOf(d).fair) expect(potsOf(d)).toBe(0); expect(MIX[dayOf(d).mix].length).toBeGreaterThan(3); } });
  it('名のある客は、毎週だれかが来て、月に四度より多く来る', () => { for (const w of NAMES) { const v = WHO[w].visits.map((x) => x.d); expect(v.length, w).toBeGreaterThanOrEqual(4); expect(new Set(v).size).toBe(v.length); expect(new Set(v.map(weekOf)).size, w).toBeGreaterThanOrEqual(2); } for (let k = 1; k <= 4; k++) expect(NAMES.filter((w) => WHO[w].visits.some((x) => weekOf(x.d) === k)).length).toBeGreaterThanOrEqual(4); });
  it('前に買ってもらった柄の名が、話に出る', () => { expect(hiOf('mitsu', 12, '川風')).toContain('「川風」'); expect(hiOf('mitsu', 12)).not.toContain('{'); for (const w of NAMES) for (const v of WHO[w].visits) { expect(hiOf(w, v.d)).not.toContain('{'); expect(hiOf(w, v.d, 'あ')).not.toContain('{'); } });
  it('ふつうの客の言葉は、続く日に同じ物が出ない', () => { for (const a of [DEAR, EMPTY, HUM, ROUGH, TIRED, ...Object.values(GLAD), ...Object.values(LIKE), ...Object.values(WANT)]) for (let d = 1; d < 28; d++) { const on = (x: number) => new Set([0, 0.2, 0.4, 0.6, 0.8, 0.99].map((u) => say(a, u, x))); for (const w of on(d)) expect(on(d + 1).has(w), w).toBe(false); } });
});
describe('店', () => {
  it('同じ種と同じ手なら、同じ十二日', () => expect(playMonth(5, PLANS.dye, 12)).toEqual(playMonth(5, PLANS.dye, 12)));
  it('二度よく出来た柄は定番になり、手を動かさずに作れる', () => { let s = start(1); s = { ...s, pots: 3 }; s = cook(s, TEHON.sun, rod(), 'ひ').s; expect(staple(s.book[0]!)).toBe(false); expect(again(s, s.book[0]!.id).pots).toBe(2); s = cook(s, TEHON.sun, rod(), '').s; expect(s.book).toHaveLength(1); expect(staple(s.book[0]!)).toBe(true); const n = s.stock[0]!.bags; s = again(s, s.book[0]!.id); expect(s.pots).toBe(0); expect(s.stock[0]!.bags).toBeGreaterThan(n); });
  it('高い値は買われにくく、安い値は買われやすい', () => { let s = cook(start(2), TEHON.hana, rod(), '').s; const p = ([0, 1, 2] as const).map((t) => { s = price(s, 0, t); return callers(s).reduce((a, c) => a + odds(s, c, 0).p, 0); }); expect(p[0]).toBeGreaterThan(p[1]!); expect(p[1]).toBeGreaterThan(p[2]!); });
  it('棚の瓶は入れ替わり、同じ飴が二つの瓶に入らない', () => { let s: State = { ...start(3), pots: 2 }; s = cook(s, TEHON.sun, rod(), '').s; s = cook(s, TEHON.sea, rod(), '').s; const [a, b] = s.shelf.map((x) => x?.batch); s = place(s, 0, b!); expect(s.shelf.slice(0, 2).map((x) => x?.batch)).toEqual([b, a]); });
  it('来る人の数は、昼の途中で変わらない', () => { let s = openShop(cook(start(4), TEHON.face, rod(), '').s); const n = callers(s).length; s = { ...s, fame: 40 }; expect(callers(s)).toHaveLength(n); });
  it('飴が無くても一日は終わる', () => { const s = day({ ...start(6), pots: 0 }); expect(s.phase).toBe('night'); expect(s.sales.every((x) => x.why === 'empty')).toBe(true); });
  it('払いは週に一度だけ待ってもらえ、続けば店じまい。その週の初めへ戻り、柄帳は残る', () => {
    let s = start(7); const broke = (x: State) => ({ ...day(x), cash: 0, stock: [], shelf: Array(6).fill(null) }); for (let d = 1; d <= 7; d++) { const t = day(s); s = d === 7 ? sleep({ ...t, cash: 0, stock: [], shelf: Array(6).fill(null) }) : sleep({ ...t, cash: 5000 }); } expect(s.phase).toBe('week'); expect(s.grace).toBe(false); expect(s.bills[0]!.day).toBe(14); s = nextWeek(s); expect(s.day).toBe(8); expect(s.grace).toBe(false); const back = s; while (s.day < 14) s = sleep(broke(s)); s = sleep(broke(s)); expect(s.phase).toBe('shut');
    const t = rewind(back, s); expect(t.day).toBe(8); expect(t.tries).toBe(1); expect(t.cash).toBe(back.cash); for (const p of s.book) expect(t.book.some((q) => sameDesign(q.design, p.design))).toBe(true); expect(new Set(t.book.map((p) => p.id)).size).toBe(t.book.length);
  });
  it('払い終えれば、次の週はまた待ってもらえる', () => { let s = start(7); for (let d = 1; d <= 3; d++) s = sleep({ ...day(s), cash: 0, stock: [], shelf: Array(6).fill(null) }); expect(s.grace).toBe(false); while (s.phase !== 'week') s = sleep({ ...day(s), cash: 9000 }); expect(nextWeek(s).grace).toBe(true); });
  it('足りない夜は、売れ残りを足りる分だけ譲る', () => { let s = reach(7); s = { ...day(s), cash: 1900 }; const n = bulkOf(s), left = s.stock.reduce((a, b) => a + b.bags, 0); expect(n).toBeGreaterThan(0); const t = sleep(s); expect(t.stock.reduce((a, b) => a + b.bags, 0)).toBe(left - n); expect(t.cash).toBeLessThan(YEN.bulk); expect(bulkOf({ ...s, cash: 9000 })).toBe(0); });
  it('払いは、家賃と材料のつけ', () => { const s = { ...reach(14), phase: 'night' as const }; expect(billsOf(s).map((b) => b.what).sort()).toEqual(['rent', 'supply']); expect(owed(s)).toBe(RENT[1]! + s.tab); });
  it('注文は週に一つ。約束の数を渡し、渡さなければ約束の朝に流れる', () => {
    for (const o of ORDERS) { let s = reach(o.from); expect(s.order.state).toBe('open'); expect(o.pool).toContain(s.order.ask); s = { ...s, pots: 6 }; for (let k = 0; k < o.parts; k++) { s = cook(s, dye(TEHON.sea, k), rod(), '').s; const p = s.book.at(-1)!, b = s.stock.find((x) => x.pat === p.id) ?? s.stock.at(-1)!, n = b.bags, c = s.cash; expect(canHand(s, b)).toBe(n >= o.need); s = hand(s, b.id); expect(s.stock.find((x) => x.id === b.id)?.bags ?? 0).toBe(n - o.need); expect(s.cash).toBeGreaterThan(c); if (k + 1 < o.parts) expect(canHand(s, { ...b, bags: 99 })).toBe(false); } expect(s.order.state).toBe('done'); }
    let t = reach(6); t = { ...t, day: 7 }; expect(settle(t).order.state).toBe('missed'); expect(askOf(t).who).toBe('sono'); expect(orderOf(t).until).toBe(7);
  });
  it('段の上の二つで、足を止める人が変わる', () => { let s: State = { ...start(4), pots: 4 }; const none = expected(s); s = cook(s, TEHON.hana, rod(), '').s; s = cook(s, dye(TEHON.sun, 2), rod(), '').s; s = cook(s, TEHON.ume, rod(), '').s; expect(expected(s)).toBeGreaterThan(none); const worn = { ...s, book: s.book.map((p) => ({ ...p, tired: 0.9 })) }; expect(draw(worn)).toBeLessThan(draw(s)); });
  it('市の日は棚が増え、ひと月で終わる', () => { expect(slotsOf({ ...start(1), day: 7 })).toBe(4); expect(slotsOf({ ...start(1), day: 8 })).toBe(3); const s = playMonth(3, PLANS.read); expect(s).toMatchObject({ phase: 'end', day: DAYS }); const c = choices(s); expect(c).toHaveLength(NAMES.length); expect(new Set(c.map((x) => x.pat.id)).size).toBe(Math.min(NAMES.length, s.book.length)); expect(DAY).toHaveLength(DAYS); });
});
describe('保存', () => {
  it('どの区切りで閉じても、同じ続きになる', () => { let s = cook(start(9), TEHON.sun, rod(), 'あ').s; const check = () => expect(unpack(pack(s, null))!.state).toEqual(s); check(); s = openShop(s); check(); s = serve(s)!.s; check(); const a = serve(s)!.s, b = serve(unpack(pack(s, null))!.state)!.s; expect(b).toEqual(a); while (s.phase === 'open') s = serve(s)!.s; check(); s = sleep(s); check(); });
  it('組みかけと切りかけも残る', () => { const c = rod(), s = start(1); expect(unpack(pack(s, { design: TEHON.ume, step: 'build', rod: null, cuts: 0 }))!.bench!.design).toEqual(TEHON.ume); expect(unpack(pack(s, { design: TEHON.ume, step: 'chop', rod: c, cuts: 4 }))!.bench!.rod).toEqual(c); });
  it('芯の入った柄も、取っておいた芯も残る', () => { let s: State = { ...reach(CORE_DAY), pots: 3, stock: [], shelf: Array(6).fill(null) }; const x = cook(s, TEHON.ume, rod(), ''); s = keepCore(x.s, x.pat.id, x.s.stock[0]!.id); const d = withCore('white', [nearest(0, 0)], 2, TEHON.ume); s = cook(s, d, rod(), '').s; expect(unpack(pack(s, { design: d, step: 'build', rod: null, cuts: 0 }))).toMatchObject({ state: s, bench: { design: d } }); expect(unpack(pack({ ...s, cores: [{ id: 1, name: 'x', d: { cells: [], rim: 'red' }, n: 1 }] }, null))).toBeNull(); });
  it('七日間だけだった頃の保存を、ひと月の店へ読み替える', () => { const old = JSON.parse(readFileSync('tests/old/v1.json', 'utf8')) as Record<string, string>, mid = unpack(old.mid!)!, end = unpack(old.end!)!, late = unpack(old.late!)!; expect(mid.state).toMatchObject({ version: 2, day: 5, phase: 'morning' }); expect(mid.bench!.design).toEqual(TEHON.ume); expect(mid.state.book.length).toBeGreaterThan(3); expect(end.state.phase).toBe('week'); for (const x of [end, late]) { const s = nextWeek(x.state); expect(s.day).toBe(8); expect(s.phase).toBe('morning'); let t = s; while (t.day < 12) t = next(day(t)); expect(unpack(pack(t, null))!.state).toEqual(t); } let t = mid.state; while (t.day < 9) t = next({ ...day(t), cash: 5000 }); expect(t.day).toBe(9); });
  it('壊れた保存は読まない', () => { for (const t of [null, '', '{', '{}', '{"app":"ameya","state":{}}', pack({ ...start(1), day: 99 }, null), pack({ ...start(1), cash: NaN }, null)]) expect(unpack(t)).toBeNull(); expect(unpack(pack(start(1), { design: TEHON.sun, step: 'chop', rod: null, cuts: 0 }))!.bench).toBeNull(); });
});
describe('釣り合い', () => {
  const run = (k: keyof typeof PLANS, n = 50, q: object = {}) => { const a = Array.from({ length: n }, (_, i) => playMonth(i + 1, { ...PLANS[k], ...q })), yen = (s: State, from = 1) => s.log.reduce((y, l) => y + (l.day >= from ? l.yen : 0), 0); return { end: a.filter((s) => s.phase === 'end').length / n, yen: a.reduce((x, s) => x + yen(s), 0) / n, later: a.reduce((x, s) => x + yen(s, 8), 0) / n }; }, read = run('read');
  it('手本の色替えだけで、八割は二十八日を払い切る', () => expect(run('dye').end).toBeGreaterThanOrEqual(0.8));
  it('考えないと、六割から八割はつぶれる', () => { const e = 1 - run('careless', 80).end; expect(e).toBeGreaterThanOrEqual(0.55); expect(e).toBeLessThanOrEqual(0.85); });
  it('合わせ組みは、二週目からの売り上げを一割前後から二割押し上げる', () => { const k = read.later / run('read', 50, { cores: false }).later; expect(k).toBeGreaterThan(1.07); expect(k).toBeLessThan(1.25); });
  it('棚を触らない、値を決めきる、道具を買わない、は損', () => { for (const [q, k] of [[{ shelf: 'leave' }, 0.94], [{ tier: 0 }, 0.9], [{ tier: 1 }, 0.95], [{ tier: 2 }, 0.98], [{ tools: false }, 0.95]] as const) expect(run('read', 50, q).yen / read.yen, JSON.stringify(q)).toBeLessThan(k); });
});
