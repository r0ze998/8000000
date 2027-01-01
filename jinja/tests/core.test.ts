import { describe, expect, it } from 'vitest';
import { APART, THINGS, WHO, ashi, evening, guessed, lit, miss, pace, trace } from '../src/core/ashi';
import { moves } from '../src/core/bot';
import { kei, likes, pleased, stroll } from '../src/core/kei';
import { N, land, solid, walk, yOf, type Put } from '../src/core/land';
import { happy, lack, sun, thrive, tsuchi, water } from '../src/core/tsuchi';

const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
describe('土地', () => {
  it('同じ種なら同じ土地。どの口からも、石段だけ・坂だけでも祠へ行ける', () => { for (const s of seeds) { const l = land(s); expect(land(s)).toEqual(l); for (const d of l.doors) for (const shut of ['stairs', 'slope']) expect(walk(d, l.front, (i) => (solid(l.ground[i]!) || l.ground[i] === shut || i === l.shrine ? Infinity : 1))).not.toBeNull(); } });
});
describe('人の足', () => {
  it('何も置かない夜は、会わせたい二人は話せず、避けたい二人は出会う', () => { for (const s of seeds) { const x = ashi.begin(s); for (let round = 0; round < 3; round++) { const e = evening({ ...x, round }); expect(e.meets.some((m) => m.pair !== APART && m.bond === 2)).toBe(false); expect(e.meets.some((m) => m.pair === APART)).toBe(true); } } });
  it('暗がりを避ける人は、灯りを足すと、暗い升を踏む数が増えない', () => { let less = 0; for (const s of seeds) { const x = ashi.begin(s), g = x.nights[0]!.guests.find((q) => q.who === 'haru' || q.who === 'shizu'); if (!g) continue; const dark = (puts: Put<'lamp'>[]) => { const L = lit(x.land, puts); return trace({ ...x, puts }, g, L).path.filter((i) => !L[i]).length; }, base = trace(x, g).path, mid = base[Math.floor(base.length / 2)]!, at = [mid - 1, mid + 1].find((i) => ashi.can(x, { kind: 'lamp', at: i })); if (at === undefined) continue; expect(dark([{ kind: 'lamp', at }])).toBeLessThanOrEqual(dark([])); if (dark([{ kind: 'lamp', at }]) < dark([])) less++; } expect(less).toBeGreaterThan(5); });
  it('足のつらい人は、坂があれば石段を使わない', () => { for (const s of seeds) { const x = ashi.begin(s), g = { who: 'gen' as const, come: x.land.doors[0], go: x.land.doors[0], at: 0 }; expect(trace(x, g).path.some((i) => x.land.ground[i] === 'stairs')).toBe(false); } expect(pace('gen')).toBeGreaterThan(pace('haru')); });
  it('帰り道の二歩以内に縁台があれば座り、その分だけ帰りが遅れる', () => { let n = 0; for (const s of seeds) { const x = ashi.begin(s), g = { who: 'shu' as const, come: x.land.doors[1], go: x.land.doors[2], at: 3 }, a = trace(x, g), i = a.path.find((c, k) => k > 6 && ashi.can(x, { kind: 'bench', at: c + 1 }) && yOf(c) === yOf(c + 1)); if (i === undefined) continue; const b = trace({ ...x, puts: [{ kind: 'bench', at: i + 1 }] }, g); if (!b.stops.some((q) => q.kind === 'bench')) continue; n++; expect(b.spots.length).toBeGreaterThan(a.spots.length); } expect(n).toBeGreaterThan(5); });
  it('会えなかったわけは、会えなかった時だけ出て、中身が合っている', () => { for (const s of seeds) { const x = ashi.begin(s), e = evening(x), n = x.nights[0]!; n.pairs.forEach(([a, b], i) => { if (i === APART) return; const met = e.meets.filter((m) => m.pair === i).reduce<number>((v, m) => Math.max(v, m.bond), 0) as 0 | 1, w = miss(e.traces[a]!, e.traces[b]!, met); expect(w).not.toBeNull(); expect(w!.why === 'brief').toBe(met === 1); if (w!.why === 'late') expect(w!.by).toBeGreaterThan(0); }); expect(miss(e.traces[0]!, e.traces[1]!, 2)).toBeNull(); } });
  it('見立ては、会った所の一間の外れまで当たり', () => { const m = [{ pair: 0, at: 40, from: 3, to: 9, bond: 2 as const }]; expect(guessed(m, 0, 41)).toBe(true); expect(guessed(m, 0, 43)).toBe(false); expect(guessed(m, 1, 40)).toBe(false); });
  it('踏まれた草は残り、誰でもどれかの癖を持つ', () => { const x = ashi.pass(ashi.begin(4)); expect(x.worn.some((v) => v > 0)).toBe(true); expect(WHO.length).toBe(6); expect(THINGS.length).toBe(4); });
});
describe('景', () => {
  it('目を塞ぐ木を立てると、見えていた社が隠れる所がある', () => { let hid = 0; for (const s of seeds) { const x = kei.begin(s), v = stroll(x, x.land.doors[0]), i = v.find((q, k) => k > 1 && q.shrine); if (!i) continue; for (const h of moves(kei, x).filter((q) => q.kind === 'hedge')) if (stroll({ ...x, puts: [h] }, x.land.doors[0]).filter((q) => q.shrine).length < v.filter((q) => q.shrine).length) { hid++; break; } } expect(hid).toBeGreaterThan(20); });
  it('「見えない方がよい」と「見えていたい」は同じ人に頼まれず、両方は同じ道で満たせない', () => { for (const s of seeds) { const x = kei.begin(s); for (const f of x.folk) expect(f.wishes.includes('hush') && f.wishes.includes('clear')).toBe(false); expect(pleased(x).flat().filter(Boolean).length).toBeLessThanOrEqual(1); const v = stroll(x, x.land.doors[0]); if (v.length > 7) expect(likes(v, 'hush', x.land.shrine) && likes(v, 'clear', x.land.shrine)).toBe(false); } });
});
describe('土', () => {
  it('石を置くと水の道が変わる。楓が育つと影が増える', () => { let moved = 0; for (const s of seeds) { const x = tsuchi.begin(s), w = water(x), i = w.findIndex((v, k) => v === 2 && tsuchi.can(x, { kind: 'stone', at: k })); if (i < 0) continue; if (water(tsuchi.put(x, { kind: 'stone', at: i })).join() !== w.join()) moved++; const t = { ...x, puts: [{ kind: 'maple' as const, at: 40 }], size: [0] }, shade = (size: number) => sun({ ...t, size: [size] }).reduce((a, v) => a + v, 0); expect(shade(3)).toBeLessThanOrEqual(shade(1)); expect(shade(1)).toBeLessThanOrEqual(shade(0)); } expect(moved).toBeGreaterThan(30); });
  it('苔は、乾いても、水に浸かっても、踏まれても、日ざらしでも根づかない', () => { expect(happy('moss', 1, 2, false)).toBe(true); for (const [w, d, t] of [[0, 2, false], [2, 2, false], [1, 3, false], [1, 2, true]] as const) expect(happy('moss', w, d, t)).toBe(false); });
  it('頼みは三つ。初めの土地では、その場所に根づかない', () => { for (const s of seeds) { const x = tsuchi.begin(s); expect(x.asks.length).toBe(3); for (const q of x.asks) { const y = { ...x, puts: [{ kind: q.kind, at: q.at }], size: [0] }; expect(thrive(y)[0]).toBe(false); expect(lack(y, 0)).not.toBeNull(); } } expect(N).toBe(99); });
});
