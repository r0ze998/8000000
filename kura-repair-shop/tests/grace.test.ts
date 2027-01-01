import { describe, expect, it } from 'vitest';
import { CASE_IDS, DEBTS, GRACES, HEIR, HEIR_SAYS, PLIGHTS, STATE_VERSION, adviceOf, apply, createGame, handsOf, heirAsks, heirPages, heirWorth, isHeir, letterOf, nowOf, payOf, revive, titleOf, yoiyama, type CaseId, type Command, type GameState, type Grace, type Item, type Result } from '../src/engine';
import { PLANS, playRun } from '../src/engine/bot';

const run = (s: GameState, ...cs: Command[]) => cs.reduce((q, c) => { const o = apply(q, c); if (o.error) throw new Error(`${c.c}: ${o.error.ja}`); return o.state; }, s);
const result = (grade: Result['grade'], total = 84): Result => ({ clean: total, precise: total, patina: total, insight: 80, taste: 90, total, grade, finish: 'gold', value: 4000, flaws: [] });
/** その話の品を直し終え、納めるだけの店 */
const ready = (story: CaseId): { s: GameState; order: number } => {
  let s = createGame(5); s = run(s, { c: 'next' }); const o = s.orders[0]!, i = s.items.find((q) => q.id === o.item)!;
  Object.assign(o, { story, client: story === 'byobu' ? 'matsui' : o.client, state: 'open', vow: 'safe', fee: 2000 }); i.result = result('A'); i.finish = 'gold'; i.step = 7; return { s, order: o.id };
};
const give = (story: CaseId, grace?: Grace) => { const { s, order } = ready(story), o = apply(s, { c: 'deliver', order, grace }); return { was: s, now: o.state, ev: o.events.find((e) => e.t === 'delivered')! }; };

describe('お代をどうするか', () => {
  it('事情のある五話だけで選べて、どの返事にも日英がある', () => {
    expect(Object.keys(PLIGHTS).sort()).toEqual(['byobu', 'mio1', 'mio2', 'osumi1', 'osumi2']);
    for (const p of Object.values(PLIGHTS)) for (const x of [p!.why, p!.half.line, p!.free.line, p!.half.night, p!.free.night, p!.free.post]) if (x) { expect(x.ja).toBeTruthy(); expect(x.en).toBeTruthy(); expect(x.ja).not.toMatch(/得|損/); }
    for (const story of CASE_IDS.filter((c) => !PLIGHTS[c])) expect(give(story, 'free').now.yen).toBe(give(story).now.yen);
  });
  it('半分なら半額、頂かなければ零。物語はどれでも続く', () => {
    for (const story of Object.keys(PLIGHTS) as CaseId[]) { const [f, h, z] = GRACES.map((g) => give(story, g)), fee = payOf(f!.was, f!.was.orders[0]!, f!.was.items.find((i) => i.id === f!.was.orders[0]!.item)!);
      expect(f!.now.yen - f!.was.yen).toBe(fee); expect(h!.now.yen - h!.was.yen).toBe(Math.round(fee / 2 / 50) * 50); expect(z!.now.yen).toBe(z!.was.yen); for (const q of [f!, h!, z!]) expect(q.now.keeps.map((k) => k.story)).toContain(story); expect(z!.now.keeps[0]!.grace).toBe('free'); expect(f!.ev).not.toHaveProperty('grace'); expect(z!.ev).toHaveProperty('grace'); }
  });
  it('返り方は話ごとに違う。深まる縁も、遠のく縁もある', () => {
    const bond = (s: CaseId, g: Grace) => { const q = give(s, g), c = q.was.orders[0]!.client; return (q.now.bond[c] ?? 0) - (give(s).now.bond[c] ?? 0); };
    expect(bond('osumi1', 'free')).toBe(2); expect(bond('osumi2', 'free')).toBe(-1); expect(bond('osumi2', 'half')).toBe(2); expect(bond('mio2', 'free')).toBe(0);
    const last = (g: Grace) => give('byobu', g).now.debt.at(-1)!.yen; expect(last('full')).toBe(DEBTS.at(-1)!.yen); expect(last('half')).toBe(DEBTS.at(-1)!.yen); expect(last('free')).toBeLessThan(DEBTS.at(-1)!.yen);
  });
  it('澪の現物は、便りを読んだ朝に一度だけ届く', () => {
    const s = give('mio1', 'free').now; s.day = 4; s.phase = 'morning'; expect(letterOf(s)?.story).toBe('mio1'); const a = apply(s, { c: 'told', story: 'mio1' }); expect(a.events.some((e) => e.t === 'gift')).toBe(true); expect(a.state.items.length).toBe(s.items.length + 1); expect(run(a.state, { c: 'told', story: 'mio1' }).items.length).toBe(a.state.items.length);
    const t = give('mio1').now; t.day = 4; t.phase = 'morning'; expect(run(t, { c: 'told', story: 'mio1' }).items.length).toBe(t.items.length);
  });
  it('宵山の夜に、頂かなかった人の一場面が足される', () => {
    const base = { bond: { osumi: 3 }, under: false }, k = (grace: Grace) => [{ story: 'osumi1' as const, way: 'gold' as const, grace }, { story: 'byobu' as const, way: 'toned' as const, grace }]; expect(yoiyama({ ...base, keeps: k('free') }).length).toBe(yoiyama({ ...base, keeps: k('full') }).length + 2);
  });
  it('すべて頂かなくても、宵山まで進めて十話そろう', () => { for (const seed of [1, 2, 3, 4]) { const s = playRun(seed, { ...PLANS.careful, skill: 80, grace: 'free' }).state; expect(s.yen).toBeGreaterThanOrEqual(0); expect(s.keeps.length).toBe(10); } });
});

describe('先代が手放した茶碗', () => {
  const offered = (yen = 40000, day = 7): GameState => { let s = createGame(9); s.day = day - 1; s.phase = 'night'; s.debt = []; s.yen = yen; s = run(s, { c: 'next' }); return s; };
  const mended = (grade: Result['grade'], yen = 40000): GameState => { const s = run(offered(yen), { c: 'heir', as: 'buy' }), i = s.items.find(isHeir)!; i.result = { ...result(grade), value: heirWorth(grade, 84) }; s.heir.grade = grade; return s; };
  it('掛けを払い終えた店にだけ来て、日が過ぎれば流れる', () => {
    expect(heirAsks(offered())).toBe(true); const owing = createGame(9); owing.day = 5; owing.phase = 'night'; owing.yen = 99999; expect(heirAsks(run(owing, { c: 'next' }))).toBe(false); expect(heirAsks(offered(40000, 4))).toBe(false); expect(heirAsks(offered(40000, 9))).toBe(false);
    let s = offered(40000, 8); s = run({ ...s, phase: 'night' }, { c: 'next' }); expect(s.heir.state).toBe('passed'); expect(apply(s, { c: 'heir', as: 'buy' }).error).toBeTruthy(); const no = run(offered(), { c: 'heir', as: 'pass' }); expect(heirAsks(run({ ...no, phase: 'night' }, { c: 'next' }))).toBe(false);
  });
  it('手付を打てば店に来る。手持ちが足りなければ打てない', () => {
    expect(apply(offered(HEIR.down - 50), { c: 'heir', as: 'buy' }).error).toBeTruthy(); const a = offered(), s = run(a, { c: 'heir', as: 'buy' }), i = s.items.find(isHeir)!; expect(s.yen).toBe(a.yen - HEIR.down); expect(titleOf(i).ja).toContain('宵待'); expect(i.frail).toBe('frail'); expect(i.truth.past).toBe('urushi');
  });
  it('手を付ける日は、一日の手をまるごと使う', () => {
    const s = run(offered(), { c: 'heir', as: 'buy' }, { c: 'next' }), i = s.items.find(isHeir)!, w: Command = { c: 'work', item: i.id, step: nowOf(i)!, marks: { clean: 90, precise: 90, patina: 90 }, mask: '' }; expect(run(s, w).hands).toBe(0); expect(apply({ ...s, hands: handsOf(s) - 1 }, w).error).toBeTruthy();
  });
  it('売る・納める・飾る。出来が悪ければ足が出る。棚には並べられない', () => {
    const s = mended('S'), id = s.items.find(isHeir)!.id, sold = run(s, { c: 'heir', as: 'sell' }); expect(sold.yen).toBe(s.yen + heirWorth('S', 84) - HEIR.rest); expect(run(mended('B'), { c: 'heir', as: 'sell' }).yen).toBeLessThan(s.yen); expect(apply(s, { c: 'shelve', item: id, tier: 'fair' }).error).toBeTruthy();
    const kept = run(s, { c: 'heir', as: 'keep' }); expect(kept.yen).toBe(s.yen - HEIR.rest); expect(kept.vault.some(isHeir)).toBe(true); expect(run(s, { c: 'store', item: id }).heir.state).toBe('kept'); const shown = run(s, { c: 'heir', as: 'show' }); expect(shown.rep).toBeGreaterThan(s.rep); expect(shown.heir.state).toBe('shown');
    const poor = { ...s, yen: HEIR.rest - 50 }; for (const as of ['keep', 'show'] as const) expect(apply(poor, { c: 'heir', as }).error).toBeTruthy(); expect(run(poor, { c: 'heir', as: 'sell' }).heir.state).toBe('sold');
    for (const t of [sold, kept, shown]) expect(t.items.some(isHeir)).toBe(false);
  });
  it('宵山の夜は、行き先と出来と古い継ぎで変わる', () => {
    const at = (state: 'sold' | 'kept' | 'shown', old: 'keep' | 'redo' | null = 'keep', grade: 'S' | 'B' = 'S') => heirPages({ state, grade, old }); expect(at('sold')).toEqual([]); expect(at('kept')).toHaveLength(1); expect(at('shown')).toHaveLength(3); expect(at('shown', 'redo')[1]).not.toEqual(at('shown')[1]); expect(at('shown', 'keep', 'B')[0]).not.toEqual(at('shown')[0]); for (const l of Object.values(HEIR_SAYS)) expect(l.en).toBeTruthy();
  });
});

describe('店の構えを勧める', () => {
  const at = (total: number, n = 4, day = 3) => { const s = createGame(3); s.day = day; s.phase = 'night'; s.items = Array.from({ length: n }, (_, k) => ({ ...({ order: null, home: false } as Item), id: k, result: result('A', total) })); return s; };
  it('苦しい人と余る人に、一度だけ。断れば二度と言わない', () => {
    expect(adviceOf(at(60))).toBe('easy'); expect(adviceOf(at(93))).toBe('hard'); expect(adviceOf(at(80))).toBeNull(); expect(adviceOf(at(60, 1))).toBeNull(); expect(adviceOf(at(60, 4, 2))).toBeNull(); expect(adviceOf(at(60, 4, 6))).toBeNull();
    const no = run(at(60), { c: 'advised', take: false }); expect(no.temper.till).toBe('usual'); expect(adviceOf(no)).toBeNull(); expect(run(at(93), { c: 'advised', take: true }).temper).toEqual({ hand: 'hard', eye: 'hard', till: 'hard' });
  });
  it('前の版の店にも、無理なく足される', () => { const s = createGame(4) as unknown as Record<string, unknown>; delete s.heir; delete s.advised; s.version = 7; s.day = 6; const b = revive(s, STATE_VERSION)!; expect(b.heir.state).toBe('none'); expect(b.advised).toBe(true); expect(apply(b, { c: 'next' }).error).toBeUndefined(); });
});
