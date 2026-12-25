import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLIENTS, FINISHES, FORMS, FORM_IDS, LAST_DAY, STEPS, apply, createGame, itemOf, kindOf, kuraReady, onShelf, priceOf, saleOdds, wantOf, workable, type Command, type GameState } from '../src/engine';
import { playRun } from '../src/engine/bot';

const run = (s: GameState, ...cmds: Command[]) => { for (const c of cmds) { const r = apply(s, c); expect(r.error, JSON.stringify(c)).toBeUndefined(); s = r.state; } return s; };
const good = { clean: 98, precise: 95, patina: 97 };
const mend = (s: GameState, id: number, marks = good) => {
  const it = itemOf(s, id)!, k = kindOf(it.form), want = s.orders.find((o) => o.id === it.order)?.want ?? FORMS[it.form].suits;
  for (const step of STEPS[k]) s = run(s, { c: 'work', item: id, step, marks, finish: want, mask: '' });
  return s;
};

describe('再現性と分離', () => {
  it('同じ種と同じ操作列なら、状態が完全に一致する', () => {
    const { state, commands } = playRun(11, 'careful');
    let s = createGame(11);
    for (const c of commands) s = JSON.parse(JSON.stringify(apply(s, c).state));
    expect(s).toEqual(JSON.parse(JSON.stringify(state)));
  });
  it('apply は渡された状態を書き換えない', () => {
    const s = createGame(3), before = JSON.stringify(s);
    apply(s, { c: 'buy', offer: s.offers[0]!.id }); apply(s, { c: 'next' });
    expect(JSON.stringify(s)).toBe(before);
  });
  it('engine と craft は React・DOM・時刻・Math.random に触れない', () => {
    for (const d of ['src/engine', 'src/craft']) for (const f of readdirSync(d)) {
      const src = readFileSync(`${d}/${f}`, 'utf8');
      expect(src, f).not.toMatch(/Math\.random|Date\.|new Date|from 'react|from 'three|window\.|document\.|localStorage|fetch\(/);
      expect(src, f).not.toMatch(/from '\.\.\/ui/);
    }
  });
});

describe('一日の流れ', () => {
  it('朝→昼→夕→夜→翌朝と進み、夜に店の掛かりが引かれる', () => {
    let s = createGame(1); const seen = [s.phase], yen = s.yen;
    for (let i = 0; i < 4; i++) { s = run(s, { c: 'next' }); seen.push(s.phase); }
    expect(seen).toEqual(['morning', 'noon', 'evening', 'night', 'morning']); expect(s.day).toBe(2); expect(s.yen).toBeLessThan(yen);
  });
  it('仕入れ→修理→棚→売却。銘を見つけた品は高く売れる', () => {
    let s = createGame(5); s.yen = 20000; const o = s.offers.find((f) => f.mark && f.truth.origin === 'true')!;
    s = run(s, { c: 'find', offer: o.id, what: 'mark' }, { c: 'buy', offer: o.id }, { c: 'next' });
    const id = s.items.find((i) => i.order === null)!.id; s = mend(s, id);
    const it = itemOf(s, id)!; expect(it.result!.grade).toBe('S'); expect(it.result!.value).toBeGreaterThan(FORMS[it.form].value * 1.4);
    s = run(s, { c: 'shelve', item: id, tier: 'fair' }); const price = priceOf(itemOf(s, id)!, 'fair'), before = s.yen;
    expect(onShelf(s)).toHaveLength(1);
    for (let d = 0; d < 12 && !s.stats.sold; d++) s = run(s, { c: 'next' });
    expect(s.stats.sold).toBe(1); expect(s.stats.best).toBe(price); expect(s.yen).toBeGreaterThan(before);
  });
  it('初日の依頼を直して納めると、修理代と評判が入る', () => {
    let s = run(createGame(2), { c: 'next' }); const o = s.orders[0]!;
    expect(o.client).toBe('osumi'); expect(workable(s)).toHaveLength(0);
    s = run(s, { c: 'answer', order: o.id, yes: true }); expect(workable(s)).toHaveLength(1);
    s = mend(s, o.item); const yen = s.yen; s = run(s, { c: 'deliver', order: o.id });
    expect(s.yen).toBeGreaterThan(yen); expect(s.rep).toBe(4); expect(itemOf(s, o.item)).toBeUndefined();
  });
  it('期日を過ぎた依頼は失われ、評判が下がる', () => {
    let s = run(createGame(2), { c: 'next' }); s.rep = 20; s = run(s, { c: 'answer', order: s.orders[0]!.id, yes: true });
    for (let i = 0; i < 10; i++) s = run(s, { c: 'next' });
    expect(s.orders[0]!.state).toBe('failed'); expect(s.rep).toBe(12);
  });
  it('修理の手が尽きたら、新しい品には取りかかれない', () => {
    let s = createGame(2); s.yen = 500000; for (const f of s.offers) s = run(s, { c: 'buy', offer: f.id }); s = run(s, { c: 'next' });
    const [a, b, c] = workable(s); s = mend(mend(s, a!.id), b!.id);
    expect(apply(s, { c: 'work', item: c!.id, step: STEPS[kindOf(c!.form)][0]!, marks: good, mask: '' }).error).toBeDefined();
  });
  it('工程は飛ばせず、依頼品は棚に並べられない', () => {
    let s = run(createGame(2), { c: 'next' }); const o = s.orders[0]!; s = run(s, { c: 'answer', order: o.id, yes: true });
    expect(apply(s, { c: 'work', item: o.item, step: 'maki', marks: good, finish: 'gold', mask: '' }).error).toBeDefined();
    s = mend(s, o.item); expect(apply(s, { c: 'shelve', item: o.item, tier: 'fair' }).error).toBeDefined();
  });
  it('望みと違う仕上げは、好みの点が下がる', () => {
    const at = (f: 'gold' | 'yobi') => { let s = run(createGame(2), { c: 'next' }); const o = s.orders[0]!; s = run(s, { c: 'answer', order: o.id, yes: true }); for (const step of STEPS.ceramic) s = run(s, { c: 'work', item: o.item, step, marks: good, finish: f, mask: '' }); return itemOf(s, o.item)!.result!; };
    expect(at('gold').taste).toBeGreaterThan(at('yobi').taste + 20);
  });
  it('高い値札ほど売れにくく、評判と出来で通りやすくなる', () => {
    let s = createGame(5); s.yen = 20000; s = run(s, { c: 'buy', offer: s.offers[0]!.id }, { c: 'next' }); s = mend(s, s.items.find((i) => i.order === null)!.id);
    const it = s.items.find((i) => i.order === null)!;
    expect(saleOdds(s, it, 'fair')).toBeGreaterThan(saleOdds(s, it, 'bold')); expect(saleOdds(s, it, 'bold')).toBeGreaterThan(saleOdds(s, it, 'collector'));
    const low = saleOdds(s, it, 'collector'); s.rep = 80; expect(saleOdds(s, it, 'collector')).toBeGreaterThan(low);
  });
  it('客の望みは、その品で選べる仕上げのどれかになる', () => { for (const c of Object.keys(CLIENTS) as (keyof typeof CLIENTS)[]) for (const f of FORM_IDS) expect(FINISHES[kindOf(f)]).toContain(wantOf(c, f)); });
});

describe('釣り合い（各80回）', () => {
  const stats = (how: 'careful' | 'plain' | 'rough' | 'idle') => { const r = Array.from({ length: 80 }, (_, i) => playRun(i + 1, how).state); return { yen: r.reduce((s, x) => s + x.yen, 0) / 80, rep: r.reduce((s, x) => s + x.rep, 0) / 80, all: r }; };
  it('腕がよいほど儲かり、評判も上がる。何もしなければ痩せていく', () => {
    const [c, p, r, i] = [stats('careful'), stats('plain'), stats('rough'), stats('idle')];
    expect(c.rep).toBeGreaterThan(p.rep); expect(p.rep).toBeGreaterThan(r.rep); expect(c.yen + 0).toBeGreaterThan(p.yen); expect(p.yen).toBeGreaterThan(r.yen); expect(i.yen).toBeLessThan(1000);
    for (const s of [...c.all, ...r.all]) { expect(s.day).toBe(LAST_DAY); expect(kuraReady(s)).toBe(true); expect(s.yen).toBeGreaterThanOrEqual(0); expect(s.rep).toBeGreaterThanOrEqual(0); }
  });
});
