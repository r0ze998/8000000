import { beforeEach, describe, expect, it } from 'vitest';
import { N } from '../src/core/land';
import { moves, play } from '../src/core/botT';
import { LETTERS } from '../src/core/nen/tegami';
import { NAME, THING, away, hope, pairsWritten, talk } from '../src/core/nen/hanashi';
import { PAIRS, THINGS, WHO } from '../src/core/nen/hito';
import { load, mend, save, wipe } from '../src/core/nen/hozon';
import { BOOK as b, LEN } from '../src/core/nen/koyomi';
import { act, bar, begin, built, covers, effort, evening, here, key, live, now, pass, place, shelf, sweep, total, undo, type Ask, type Toshi } from '../src/core/toshi';

const box = new Map<string, string>(); (globalThis as unknown as { jinjaShelf: unknown }).jinjaShelf = { get: (k: string) => box.get(k) ?? null, set: (k: string, v: string) => void box.set(k, v), drop: (k: string) => void box.delete(k) };
beforeEach(() => box.clear());
const asksOf = (d: (typeof b.days)[number]): Ask[] => [...d.asks, ...(d.alt?.asks ?? [])], seasons = Array.from({ length: b.days.length / LEN }, (_, i) => i);

describe('そろっているか', () => {
  it('人16、物36、便り72、縁は季節ごとに十組', () => { expect(WHO.length).toBe(16); expect(Object.keys(THINGS).length).toBe(36); expect(LETTERS.length).toBe(72); expect(PAIRS.map((p) => p.length)).toEqual([10, 10, 10, 10]); for (const k of Object.keys(THINGS)) expect(THING[k as keyof typeof THINGS][0]).toBeTruthy(); });
  it('どの二人にも、三段ぶんの話と頼みがある', () => { expect(pairsWritten().length).toBe(40); for (const [x, y] of PAIRS.flat()) for (const n of [1, 2, 3]) { const t = talk(x, y, n); expect(t.length, `${x}-${y} ${n}`).toBeGreaterThan(1); expect(t.every(([w]) => w in NAME)).toBe(true); expect(hope(x, y, n - 1)).toBeTruthy(); } expect(away('haru', 'gen', 3)).toBeTruthy(); });
  it('暦に出る人と組は、みな書いてある', () => { for (const d of b.days) { for (const a of asksOf(d)) if (a.kind === 'meet') expect(pairsWritten()).toContain(key(a.a, a.b)); for (const s of [d, ...(d.alt ? [d.alt] : [])]) { const who = s.calls.map((c) => c.who); expect(new Set(who).size).toBe(who.length); for (const a of s.asks) { expect(who).toContain(a.a); expect(who).toContain(a.b); } } } });
});
describe('規則', () => {
  it('同じ手なら、同じ結果になる', () => { const r = () => play(b, 'single', 4, undefined, undefined, undefined, 9); expect(r()).toEqual(r()); });
  it('元の状態は変わらない', () => { const s = begin(b), t = JSON.stringify(s); act(b, s, { t: 'put', kind: 'bench', at: 60 }); sweep(b, s, here(s).leaves[0]!); pass(b, s); expect(JSON.stringify(s)).toBe(t); });
  it('手は二つまで、借り物は一晩に一つで朝に消える', () => { let s: Toshi = { ...begin(b), zai: 10 }; const put = (kind: string) => { const o = moves(b, s).find((q) => q.t === 'put' && q.kind === kind); if (o) s = act(b, s, o); return !!o; }; expect(put('stones')).toBe(true); expect(put('stones')).toBe(true); expect(put('stones')).toBe(false); expect(put('sage')).toBe(true); expect(put('shogi')).toBe(false); expect(here(pass(b, s)).puts.map((p) => p.kind)).toEqual(['stones', 'stones']); });
  it('材は置き場を越えない', () => { for (const s of [play(b, 'near', 2, undefined, (q) => { expect(q.zai).toBeLessThanOrEqual(b.cap); expect(q.zai).toBeGreaterThanOrEqual(0); }, undefined, 8)]) expect(s.day).toBe(8); });
  it('普請は、材の要る朝だけ進み、終わるまで効かない', () => { let s: Toshi = { ...begin(b), day: 6, marks: b.days[6]!.asks.map(() => null), lean: 0, past: Array.from({ length: 6 }, (_, day) => ({ day, got: [], points: 0, hits: 0, gain: 0 })) }; const o = moves(b, s).find((q) => q.t === 'put' && q.kind === 'azuma')!; s = act(b, s, o); expect(now(b, s).puts.at(-1)!.left).toBe(3); const seen = []; for (let k = 0; k < 8; k++) { s = { ...pass(b, s) }; seen.push(here(s).puts[0]!.left); } expect(seen.at(-1)).toBe(0); expect(seen).toEqual([...seen].sort((x, y) => y - x)); });
  it('横に長い物は、はみ出さず重ならない', () => { const s: Toshi = { ...begin(b), zai: 10, day: 6 }; for (const o of moves(b, s)) if (o.t === 'put') { const c = covers(b, { kind: o.kind, at: o.at }); expect(new Set(c.map((i) => Math.floor(i / 9))).size).toBe(1); } });
  it('取り下げは、打つ前に戻る', () => { const s = begin(b), o = moves(b, s)[0]!; expect(undo(b, act(b, s, o))).toEqual(s); });
  it('三段まで結ぶと人手が一つ来て、そのあとの頼みは数えない', () => { const s = play(b, 'near', 2); expect(Object.values(s.bond).every((v) => v <= 3)).toBe(true); const a: Ask = { a: 'haru', b: 'gen', kind: 'meet' }; expect(live(b, { ...s, bond: { [key('haru', 'gen')]: 3 } }, a)).toBe(false); });
});
const later = seasons.filter((k) => k > 0);
describe('季節の始め直し', () => {
  it.each(later)('季節%i：どの進め方で来ても、土地・材・人手・棚は同じ所から始まる', (k) => { const a = play(b, 'idle', 1, undefined, undefined, undefined, k * LEN), c = play(b, 'random', 2, undefined, undefined, undefined, k * LEN), pick = (s: Toshi) => ({ area: s.area, here: here(s), zai: s.zai, te: s.te, ops: s.ops }); expect(pick(c)).toEqual(pick(a)); expect(here(a).puts).toEqual([]); expect(a.zai).toBe(b.start); expect(a.te).toBe(0); expect(shelf(b, a)).toEqual(Object.keys(b.things).filter((q) => b.days[k * LEN]!.fresh.includes(q))); });
  it.each(later)('季節%i：前の土地と、結んだ縁は消えない', (k) => { const was = play(b, 'single', 2, undefined, undefined, undefined, k * LEN), now2 = play(b, 'random', 2, undefined, undefined, was, k * LEN + 4); for (let i = 0; i < k; i++) expect(now2.areas[i]!.puts.map((p) => [p.kind, p.at])).toEqual(was.areas[i]!.puts.map((p) => [p.kind, p.at])); for (const [q, v] of Object.entries(was.bond)) expect(now2.bond[q]).toBeGreaterThanOrEqual(v); });
  it.runIf(later.length)('春だけの頃の記録（土地が三つ、材と人手を持ち越し）も、夏の初日から続けられる', () => { const s = play(b, 'single', 2, undefined, undefined, undefined, LEN), old = { ...s, area: 0, zai: 3, te: 4, marks: [], areas: [s.areas[0], ...[1, 2].map(() => ({ puts: [], worn: Array(N).fill(0), leaves: [] }))] }; expect(mend(b, old)).toEqual(s); });
});
describe('行き詰まらない', () => {
  it.each(seasons)('季節%i：どんな下手な進め方でも、二晩待てばまた打てて、三つの口から通れる', (k) => { for (let seed = 1; seed <= 4; seed++) { let bad = 0, s = play(b, 'random', seed, undefined, undefined, undefined, k * LEN); play(b, 'random', seed, undefined, (q) => { const l = place(b, q.area); expect(evening(b, q).traces.every((t) => t.spots.length > 0), `日${q.day}`).toBe(true); void l; bad = moves(b, { ...q, ops: [] }).length ? 0 : bad + 1; expect(bad).toBeLessThanOrEqual(2); }, s, (k + 1) * LEN); } });
});
describe('保存', () => {
  it('しまって戻すと、どの日でも同じ', () => { play(b, 'single', 3, undefined, (q) => { const s = { ...q, read: true }; /* 手を打つのは、便りを読んだあと */ save(s); expect(load(b)).toEqual(s); }); });
  it('終わりまで遊んだ記録も戻る', () => { const s = play(b, 'single', 3); save(s); expect(load(b)).toEqual(s); expect(total(load(b)!)).toBe(total(s)); });
  it('壊れた記録でも落ちない', () => { for (const v of [null, 1, 'x', [], {}, { v: 2 }, { v: 2, day: 999, past: [] }, { v: 2, day: 1, past: [{}] }, { v: 1, day: 0, past: [] }]) expect(mend(b, v)).toBeNull(); box.set('jinja.toshi', '{こわれ'); expect(load(b)).toBeNull(); });
  it('一部が壊れていれば、そこだけ直す', () => { const s = play(b, 'single', 3, undefined, undefined, undefined, 6), q = mend(b, { ...s, zai: -4, te: 'a', bond: { x: 99 }, areas: [{ puts: [{ kind: 'nai', at: 3 }, { kind: 'bench', at: 999 }], worn: 'a', leaves: [1, 1, 500] }] })!; expect(q.day).toBe(6); expect(q.zai).toBe(b.start); expect(here(q).puts).toEqual([]); expect(here(q).worn.length).toBe(N); expect(here(q).leaves).toEqual([1]); expect(() => pass(b, q)).not.toThrow(); });
  it('前の七日の記録には触れない', () => { box.set('jinja.nanoka', 'mae'); save(begin(b)); load(b); wipe(); expect(box.get('jinja.nanoka')).toBe('mae'); expect(box.has('jinja.toshi')).toBe(false); });
});
it('祠は建てる日のあと、置き場の数と掃く数は決まりどおり', () => { const s = begin(b); expect(built(s)).toBe(false); expect(effort(b, s)).toBe(6); expect(bar(b, s, { t: 'put', kind: 'bench', at: place(b, 0).front })).toBe('keep'); });
