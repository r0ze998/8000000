import { describe, expect, it } from 'vitest';
import { CASES, FINISHES, TURNS, apply, beforeOf, caseOf, createGame, endOf, itemOf, kindOf, turnOf, yoiyama, type CaseId, type Way } from '../src/engine';
import { run } from './play';

const ids = Object.keys(TURNS) as CaseId[];
const kept = (story: CaseId, way: Way) => [{ story, way }];
const best = (keeps: { story: CaseId; way: Way }[], id: CaseId) => Object.entries(caseOf(keeps, id).ends).sort((a, b) => b[1].taste - a[1].taste)[0]![0];

describe('直し方が、次の依頼を変える', () => {
  it('続きの依頼を持つ四人とも、一度目のどの直し方にも行き先がある', () => {
    expect(ids).toHaveLength(4);
    for (const id of ids) {
      const first = CASES[id].needs!.done!, ways: Way[] = [...FINISHES[kindOf(CASES[first].form)], 'leave'], seen = TURNS[id]!.flatMap((t) => [...t.when]);
      expect(new Set(seen).size, `${id} の札が重なる`).toBe(seen.length); for (const w of seen) expect(ways, `${id}/${w}`).toContain(w);
      expect(ways.some((w) => !seen.includes(w)), `${id} に元の札へ進む道`).toBe(true);
    }
  });
  it('頼みごとも、いちばん心に近い直し方も、話も変わる', () => {
    for (const id of ids) {
      const first = CASES[id].needs!.done!, ways = [null, ...TURNS[id]!.map((t) => t.when[0]!)], all = ways.map((w) => (w ? kept(first, w) : []));
      expect(new Set(all.map((k) => caseOf(k, id).open[0]!.ja)).size).toBe(ways.length); expect(new Set(all.map((k) => best(k, id))).size, id).toBe(ways.length);
    }
  });
  it('札の直し方は選べるものだけで、近さに開きがあり、日英が揃う', () => {
    for (const id of ids) for (const t of TURNS[id]!) {
      const c = CASES[id], ways = Object.keys(t.ends) as Way[]; expect(ways.sort()).toEqual([...FINISHES[kindOf(c.form)], 'leave'].sort());
      for (const e of Object.values(t.ends)) { expect(e.taste).toBeGreaterThanOrEqual(0); expect(e.taste).toBeLessThanOrEqual(100); expect(e.line.ja && e.line.en && e.after.ja && e.after.en).toBeTruthy(); }
      if (t.asks) expect(t.asks).toHaveLength(3); for (const l of [...t.open, t.night, ...(t.asks ?? []).flatMap((q) => [q.q, q.a])]) expect(l.ja && l.en).toBeTruthy();
    }
  });
  it('宵山の夜、二度目まで付き合った人は、成り行きを話す', () => {
    const at = (way: Way) => yoiyama({ bond: { osumi: 4 }, under: true, keeps: [{ story: 'osumi1', way }, { story: 'osumi2', way: 'red' }] }).find((p) => p.who === 'osumi')!.text.ja;
    expect(new Set(['gold', 'tomo', 'yobi', 'leave'].map((w) => at(w as Way))).size).toBe(4);
    expect(yoiyama({ bond: { osumi: 4 }, under: true, keeps: kept('osumi1', 'tomo') }).find((p) => p.who === 'osumi')!.text.ja).not.toBe(at('tomo'));
  });
  it('店を動かしても、同じ依頼が違う点になる', () => {
    const at = (way: Way) => { const s = createGame(7); s.day = 6; s.phase = 'morning'; s.keeps = [{ story: 'osumi1', way, grade: 'A', day: 1, told: true, form: 'raku', seed: 42, step: 5, mask: null, finish: null, trace: '' }]; const t = run(s, { c: 'next' }), o = t.orders.find((q) => q.story === 'osumi2')!; expect(itemOf(t, o.item)).toBeDefined(); const u = run(t, { c: 'answer', order: o.id, yes: true }, { c: 'test', item: o.item, row: 'origin' }), d = apply(u, { c: 'leave', order: o.id }); return d.state.bond.osumi ?? 0; };
    expect(at('tomo')).toBeGreaterThan(at('leave')); expect(turnOf(kept('osumi1', 'gold'), 'osumi2')).toBeNull(); expect(endOf(kept('osumi1', 'tomo'), 'osumi2', 'leave').taste).toBeGreaterThan(90); expect(beforeOf(kept('osumi1', 'tomo'), 'osumi2')?.way).toBe('tomo'); expect(beforeOf([], 'osumi1')).toBeNull();
  });
});
