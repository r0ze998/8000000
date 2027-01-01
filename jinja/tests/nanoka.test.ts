import { describe, expect, it } from 'vitest';
import { moves, play7 } from '../src/core/bot7';
import { talk, hope, AVOID, LETTER } from '../src/core/hanashi';
import { HABITS, THINGS, WHO } from '../src/core/hito';
import { mend } from '../src/core/hozon';
import { DAYS } from '../src/core/koyomi';
import { N } from '../src/core/land';
import { BROOM, HANDS, TOP, act, bar, begin, evening, grade, now, pairKey, pass, place, score, shelf, sweep, today, trace, undo, type Nanoka } from '../src/core/nanoka';

const to = (day: number, s = begin()): Nanoka => { while (s.day < day) s = pass(s.day === 2 ? { ...s, lean: 0 } : s); return s; }, rich = (s: Nanoka): Nanoka => ({ ...s, zai: 99, te: 9 });
describe('七日の暦', () => {
  it('七日あり、来る人・頼み・便り・話の文が、そろっている', () => { expect(DAYS.length).toBe(7); expect(LETTER.length).toBe(7); for (const d of DAYS) { expect(new Set(d.calls.map((c) => c.who)).size).toBe(d.calls.length); for (const a of d.asks) { expect(d.calls.some((c) => c.who === a.a) && d.calls.some((c) => c.who === a.b)).toBe(true); if (a.kind === 'meet') { expect(talk(a.a, a.b, 1).length).toBeGreaterThan(0); expect(hope(a.a, a.b, 0)).not.toBe(''); } else expect(AVOID[pairKey(a.a, a.b)]).toBeTruthy(); } } expect(new Set(DAYS.flatMap((d) => d.calls.map((c) => c.who))).size).toBe(WHO.length); for (const w of WHO) expect(new Set(HABITS[w]).size).toBe(2); });
  it('物は十四。日が進むと、すべて棚に並ぶ', () => { expect(THINGS.length).toBe(14); expect(shelf(to(6)).length).toBe(14); expect(shelf(begin()).length).toBe(4); });
  it('何も置かずに過ごすと、ほとんど叶わない', () => { const s = to(7); expect(s.day).toBe(7); expect(score(s)).toBeLessThanOrEqual(3); });
  it('正確に読む機械は、九割近くまで届く。でたらめでは二割に届かない', () => { const a = score(play7('near', 3)), b = [1, 2, 3, 4].reduce((v, k) => v + score(play7('random', k)), 0) / 4; expect(a).toBeGreaterThan(TOP * 0.85); expect(b).toBeLessThan(TOP * 0.25); });
});
describe('昼の手', () => {
  it('二つまでは据えられ、三つめから人手が要る。材が足りなければ据えられない', () => { let s: Nanoka = { ...begin(), zai: 99 }; for (let k = 0; k < HANDS; k++) s = act(s, moves(s).find((o) => o.t === 'put')!); expect(moves(s).length).toBe(0); s = { ...s, te: 1 }; s = act(s, moves(s).find((o) => o.t === 'put')!); expect(now(s).te).toBe(0); expect(s.ops.length).toBe(3); const poor = { ...begin(), zai: 0 }; expect(moves(poor).length).toBe(0); });
  it('祠の日には、町から材が四つ届く。どんな二日を過ごしても、打てる手がある', () => { const s = to(1), a = pass(s); expect(a.day).toBe(2); expect(a.zai - s.zai - a.past.at(-1)!.zai).toBe(4); for (const k of [1, 2, 3, 4]) play7('random', k, 3, (q) => { if (q.day === 2) expect(moves({ ...q, ops: [] }).length).toBeGreaterThan(100); }); });
  it('据わった物は、人手が無ければ動かせない', () => { let s = act(begin(), { t: 'put', kind: 'stones', at: 67 }); s = { ...pass(s), te: 0 }; expect(bar(s, { t: 'move', i: 0, at: 68 })).toBe('te'); s = { ...s, te: 1 }; const m = act(s, moves(s).find((o) => o.t === 'move')!); expect(now(m).te).toBe(0); expect(now(m).puts.length).toBe(1); });
  it('取り消すと、材も人手も元に戻る', () => { const s = rich(to(4)), a = act(s, moves(s)[3]!), b = act(a, moves(a)[9]!); expect(now(undo(b))).toEqual(now(a)); expect(now(undo(undo(b)))).toEqual(now(s)); });
  it('何を据えても、三つの口から祠への道は残る。渡り段は土手だけに据わる', () => { let s = rich({ ...to(5), lean: 0 }); for (let k = 0; k < 9; k++) { const m = moves(s).filter((o) => o.t === 'put'); if (!m.length) break; s = act(s, m[(k * 37) % m.length]!); } for (const c of today(s).calls) expect(trace(s, now(s).puts, c).path.length).toBeGreaterThan(3); const l = place(), t = rich(to(3, begin())); for (let i = 0; i < N; i++) if (!bar(t, { t: 'put', kind: 'plank', at: i })) expect(l.ground[i]).toBe('bank'); });
  it('掃けるのは一朝に決まった数まで。雨の朝は掃けない', () => { let s = begin(); for (const i of [...s.leaves]) s = sweep(s, i); expect(s.swept.length).toBe(BROOM); const r = { ...to(2), leaves: [60] }; expect(sweep(r, 60)).toBe(r); });
});
describe('夕', () => {
  it('雨の夜、屋根の無い縁台は木の下でなければ使われず、傘の縁台は使われる', () => { const s = { ...to(2), lean: 0 }, l = place(), c = { who: 'gen' as const, come: 0 as const, go: 0 as const, at: 0 }, base = trace(s, [], c).path; let n = 0; for (const at of base.flatMap((i) => [i + 1, i - 1])) { if (l.ground[at] !== 'grass' || base.includes(at) || l.ground.some((g, i) => g === 'tree' && Math.abs((i % 9) - (at % 9)) <= 1 && Math.abs(Math.floor(i / 9) - Math.floor(at / 9)) <= 1)) continue; const sit = (kind: 'bench' | 'kasa') => trace(s, [{ kind, at }], c).stops.some((q) => q.kind === kind); expect(sit('bench')).toBe(false); if (sit('kasa')) n++; } expect(n).toBeGreaterThan(0); });
  it('話せた組から人手が来るのは、初めての時だけ', () => { const s0 = play7('near', 3), firsts = Object.keys(s0.talks).length; expect(firsts).toBeGreaterThan(4); let s = { ...begin(), talks: { [pairKey('haru', 'gen')]: 1 } } as Nanoka; for (const o of moves(s)) { const q = act(s, o); if (grade(today(q), evening(q).meets)[0] === 2) { s = q; break; } } expect(pass(s).te).toBe(0); expect(pass(s).talks[pairKey('haru', 'gen')]).toBe(2); });
});
describe('保存', () => {
  const json = (s: unknown) => JSON.parse(JSON.stringify(s)) as unknown;
  it('どの日でも、しまって戻すと同じになり、続きも同じになる', () => { play7('near', 2, 3, (s) => { expect(mend(json(s))).toEqual(s); expect(pass(mend(json(s))!)).toEqual(pass(s)); }); const e = play7('near', 2); expect(mend(json(e))).toEqual(e); });
  it('読めない物や、別の形の物は捨てる', () => { for (const v of [null, 3, 'x', [], {}, { v: 2 }, { ...begin(), day: 9 }, { ...begin(), day: 3 }, { ...to(2), past: [1, 2] }]) expect(mend(json(v))).toBeNull(); });
  it('一部が壊れていても、遊べる姿に直す', () => { const s = { ...to(4), puts: [{ kind: 'lamp', at: 60 }, { kind: 'なぞ', at: 3 }, { kind: 'bench', at: 999 }, { kind: 'bench', at: 60 }], zai: -5, te: 'x', worn: [1, 2], lean: 7, moss: null, ops: [{ t: 'put', kind: 'bench', at: 61 }, { t: 'put', kind: 'lamp', at: 4000 }, { t: 'move', i: 99, at: 3 }, 5], marks: ['a', 12] }, m = mend(json(s))!; expect(m.puts).toEqual([{ kind: 'lamp', at: 60 }]); expect(m.zai).toBeGreaterThanOrEqual(0); expect(m.lean).toBe(1); expect(m.worn.length).toBe(N); expect(m.ops.length).toBeLessThanOrEqual(1); expect(m.marks.length).toBe(today(m).asks.length); expect(pass(m).day).toBe(5); });
});
