import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLIENTS, FINISHES, FINISH_COST, FORMS, FORM_IDS, LAST_DAY, apply, createGame, itemOf, kindOf, kuraReady, nowOf, onShelf, canTag, priceOf, stirOf, willOf, wantOf, workable, type FinishId, type Origin } from '../src/engine';
import { playRun } from '../src/engine/bot';
import { bought, good, mend, run } from './play';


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
    const id = bought(s).id; s = mend(s, id);
    const it = itemOf(s, id)!; expect(it.result!.grade).toBe('S'); expect(it.result!.value).toBeGreaterThan(FORMS[it.form].value * 1.4);
    s = run(s, { c: 'shelve', item: id, tier: 'fair' }); const price = priceOf(itemOf(s, id)!, 'fair'), before = s.yen;
    expect(onShelf(s)).toHaveLength(1);
    for (let d = 0; d < 12 && !s.stats.sold; d++) s = run(s, { c: 'next' });
    expect(s.stats.sold).toBe(1); expect(s.stats.best).toBe(price); expect(s.yen).toBeGreaterThan(before);
  });
  it('初日の依頼を直して納めると、修理代と評判が入る', () => {
    let s = run(createGame(2), { c: 'next' }); const o = s.orders[0]!;
    expect(o.client).toBe('osumi'); expect(workable(s)).toHaveLength(1);
    s = run(s, { c: 'answer', order: o.id, yes: true }); expect(workable(s)).toHaveLength(2);
    s = mend(s, o.item); expect(itemOf(s, o.item)!.result!.grade).toBe('S'); const yen = s.yen; s = run(s, { c: 'deliver', order: o.id });
    expect(s.yen).toBeGreaterThan(yen); expect(s.rep).toBe(6); expect(itemOf(s, o.item)).toBeUndefined();
  });
  it('期日を過ぎた依頼は失われ、評判が下がる', () => {
    let s = run(createGame(2), { c: 'next' }); s.rep = 20; s.debt = []; s = run(s, { c: 'answer', order: s.orders[0]!.id, yes: true });
    for (let i = 0; i < 18; i++) s = run(s, { c: 'next' });
    expect(s.orders[0]!.state).toBe('failed'); expect(s.rep).toBe(12);
  });
  it('修理の手が尽きたら、新しい品には取りかかれない', () => {
    let s = createGame(2); s.yen = 500000; for (const f of s.offers) s = run(s, { c: 'buy', offer: f.id }); s = run(s, { c: 'next' });
    const [a, b, c] = workable(s).filter((i) => i.cost > 0); for (const i of [a!, b!]) s = run(s, { c: 'work', item: i.id, step: nowOf(i)!, marks: good, mask: '' });
    expect(apply(s, { c: 'work', item: c!.id, step: nowOf(c!)!, marks: good, mask: '' }).error).toBeDefined();
    // 手を付けた品の続きと、先代の継ぎかけは、手が尽きても進められる
    const old = workable(s).find((i) => !i.cost && i.order === null)!; expect(old.step).toBeGreaterThan(0); run(s, { c: 'work', item: old.id, step: nowOf(old)!, marks: good, finish: 'gold', mask: '' });
  });
  it('工程は飛ばせず、依頼品は棚に並べられない', () => {
    let s = run(createGame(2), { c: 'next' }); const o = s.orders[0]!; s = run(s, { c: 'answer', order: o.id, yes: true });
    expect(apply(s, { c: 'work', item: o.item, step: 'maki', marks: good, finish: 'gold', mask: '' }).error).toBeDefined();
    s = mend(s, o.item); expect(apply(s, { c: 'shelve', item: o.item, tier: 'fair' }).error).toBeDefined();
  });
  it('望みと違う仕上げは、好みの点が下がる', () => {
    const at = (f: 'gold' | 'yobi') => { let s = run(createGame(2), { c: 'next' }); const o = s.orders[0]!; s = run(s, { c: 'answer', order: o.id, yes: true }); s = mend(s, o.item, { finish: f }); return itemOf(s, o.item)!.result!; };
    expect(at('gold').taste).toBeGreaterThan(at('yobi').taste + 20);
  });
  it('高い値札ほど売れにくく、評判と出来で通りやすくなる', () => {
    let s = createGame(5); s.yen = 20000; s = run(s, { c: 'buy', offer: s.offers[0]!.id }, { c: 'next' }); s = mend(s, bought(s).id);
    const it = bought(s);
    const g = { client: 'okami', mood: 'idle' } as const, rank = (t: 'fair' | 'bold' | 'collector') => ['buy', 'torn', 'far'].indexOf(stirOf(willOf(s.rep, g, it), t));
    expect(rank('fair')).toBeLessThanOrEqual(rank('bold')); expect(rank('bold')).toBeLessThanOrEqual(rank('collector')); expect(rank('fair')).toBeLessThan(rank('collector'));
    it.found = true; it.result!.grade = 'S'; const low = willOf(s.rep, g, it); s.rep = 80; expect(willOf(s.rep, g, it)).toBeGreaterThan(low);
    // 銘も名もない品、最上に届かない品に、コレクターの札は通らない
    it.found = false; it.rare = false; expect(canTag(it, 'collector')).toBe(false); it.found = true; expect(canTag(it, 'collector')).toBe(true); it.result!.grade = 'A'; expect(canTag(it, 'collector')).toBe(false); it.result!.grade = 'B'; expect(canTag(it, 'bold')).toBe(false); expect(canTag(it, 'fair')).toBe(true);
  });
  it('直し方は、材料代・値打ち・元の姿のどれかを手放す', () => {
    let s = createGame(5); s.yen = 20000; s = run(s, { c: 'buy', offer: s.offers[0]!.id }, { c: 'next' }); const id = bought(s).id; const at = (finish: FinishId, origin: Origin = 'true') => { const q = structuredClone(s); itemOf(q, id)!.truth.origin = origin; const d = mend(q, id, { finish }); return { value: itemOf(d, id)!.result!.value, yen: d.yen }; };
    expect(at('gold').value).toBeGreaterThan(at('red').value); expect(at('red').yen - at('gold').yen).toBe(FINISH_COST.gold); expect(at('tomo').value).toBeLessThan(at('red').value); expect(at('yobi').value).toBeLessThan(at('red').value); expect(at('yobi', 'fake').value).toBeGreaterThan(at('gold', 'fake').value);
    // どの種類の品にも、銭がなくても選べる仕上げがある
    for (const k of Object.keys(FINISHES) as (keyof typeof FINISHES)[]) expect(FINISHES[k].some((f) => FINISH_COST[f] === 0), k).toBe(true);
    const q = mend(s, id, { until: 'urushi' }); q.yen = 100; expect(apply(q, { c: 'work', item: id, step: 'urushi', marks: good, finish: 'gold', mask: '' }).error).toBeDefined(); expect(apply(q, { c: 'work', item: id, step: 'urushi', marks: good, finish: 'red', mask: '' }).error).toBeUndefined();
  });
  it('乾く前に継いだ店の品は、値を引かれる', () => {
    let s = createGame(5); s.yen = 20000; s = run(s, { c: 'buy', offer: s.offers[0]!.id }, { c: 'next' }); const id = bought(s).id, v = (wait: boolean) => itemOf(mend(s, id, { wait }), id)!.result!.value; expect(v(false)).toBeLessThan(v(true) * 0.75);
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
