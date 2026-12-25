import { describe, expect, it } from 'vitest';
import { CASES, CASE_IDS, CLIENTS, FINISHES, FORMS, FORM_IDS, LAST_DAY, READS, ROWS, STEPS, apply, createGame, dayOf, insightOf, itemOf, kindOf, letterOf, signOf, titleOf, wantOf, yoiyama, type CaseId, type Command, type GameState, type Way } from '../src/engine';
import { playRun } from '../src/engine/bot';

const run = (s: GameState, ...cmds: Command[]) => { for (const c of cmds) { const r = apply(s, c); expect(r.error, JSON.stringify(c)).toBeUndefined(); s = r.state; } return s; };
const good = { clean: 98, precise: 96, patina: 97 };
/** 初日の依頼を、選んだ直し方で納める */
function first(way: Way, read = true): GameState {
  let s = run(createGame(2), { c: 'next' }); const o = s.orders[0]!; s = run(s, { c: 'answer', order: o.id, yes: true });
  for (const row of ROWS) { s = run(s, { c: 'discover', item: o.item, what: row }); if (read) s = run(s, { c: 'read', item: o.item, row, as: itemOf(s, o.item)!.truth[row] }); }
  if (way === 'leave') return run(s, { c: 'leave', order: o.id });
  for (const step of STEPS.ceramic) s = run(s, { c: 'work', item: o.item, step, marks: good, finish: way, mask: '' });
  return run(s, { c: 'deliver', order: o.id });
}

describe('暦', () => {
  it('市は21日と25日だけ。曜日は1964年の暦どおり', () => {
    expect([1, 2].map((d) => dayOf(d).fair)).toEqual(['kobo', 'tenjin']); expect(dayOf(1).week).toBe(0); expect(dayOf(LAST_DAY)).toMatchObject({ month: 7, date: 16, week: 4 });
    for (let d = 1; d < 120; d++) { const x = dayOf(d); expect(x.fair).toBe(x.date === 21 ? 'kobo' : x.date === 25 ? 'tenjin' : null); }
  });
  it('章のあとは一日ずつ進む', () => { expect(dayOf(LAST_DAY + 1)).toMatchObject({ month: 7, date: 18 }); expect(dayOf(LAST_DAY + 15)).toMatchObject({ month: 8, date: 1 }); });
});

describe('物語の札', () => {
  it('直し方は、その品で選べるものだけ。どの札にも三つの尋ねごとと、当てたときの話がある', () => {
    for (const id of CASE_IDS) { const c = CASES[id]; expect(c.asks).toHaveLength(3); expect(c.secret.ja).toBeTruthy(); expect(FORMS[c.form].names[c.name]).toBeDefined(); expect(c.from).toBeLessThanOrEqual(c.until);
      for (const w of Object.keys(c.ends) as Way[]) if (w !== 'leave') expect(FINISHES[kindOf(c.form)], `${id}/${w}`).toContain(w); }
  });
  it('頼む言葉と品が食い違わない。客は、言葉を持つ種類の品だけを持って来る', () => {
    for (let seed = 1; seed <= 40; seed++) for (const o of playRun(seed, 'plain').state.orders) if (!o.story) expect(CLIENTS[o.client].ask[kindOf(FORM_IDS.find((f) => wantOf(o.client, f) === o.want && CLIENTS[o.client].ask[kindOf(f)])!)]).toBeDefined();
    let s = createGame(9); s.rep = 50;
    for (let i = 0; i < 160; i++) { s = apply(s, { c: 'next' }).state; for (const o of s.orders) if (o.state === 'waiting' && !o.story) { const k = kindOf(itemOf(s, o.item)!.form); expect(CLIENTS[o.client].ask[k], `${o.client}/${k}`).toBeDefined(); } }
  });
  it('同じ品でも、直し方で客の言葉と縁が変わる', () => {
    const a = first('silver'), b = first('tomo'), c = first('leave');
    expect(a.bond.osumi!).toBeGreaterThan(b.bond.osumi!); expect(c.keeps[0]).toMatchObject({ story: 'osumi1', way: 'leave', grade: null });
  });
  it('見立てを当てると点と縁が増える', () => { expect(first('gold').bond.osumi).toBe(first('gold', false).bond.osumi! + 1); });
  it('便りは二日あとの朝から、一日に一通', () => {
    let s = first('gold'); expect(letterOf(s)).toBeUndefined(); while (s.day < 3) s = run(s, { c: 'next' });
    const k = letterOf(s)!; expect(k.story).toBe('osumi1'); expect(letterOf(run(s, { c: 'told', story: k.story }))).toBeUndefined();
  });
  it('一見の店には、屏風は来ない', () => {
    let s = createGame(4); for (let i = 0; i < 40; i++) s = apply(s, { c: 'next' }).state;
    expect(s.orders.some((o) => o.story === 'byobu')).toBe(false); expect(yoiyama(s).some((p) => p.scene === 'screen')).toBe(false);
  });
  it('宵山の夜は、屏風の直し方と、縁の数で変わる', () => {
    const at = (way: Way, bond: GameState['bond'], under: boolean) => yoiyama({ bond, under, keeps: [{ story: 'byobu' as CaseId, way }] }).map((p) => p.text.ja).join();
    const all = new Set([at('leaf', {}, true), at('scar', {}, true), at('toned', {}, true), at('leave', {}, true), at('leaf', {}, false), at('leaf', { osumi: 3 }, true), at('leaf', { osumi: 3, soan: 2, mio: 2 }, true)]); expect(all.size).toBe(7);
  });
});

describe('見立てと値切り', () => {
  it('手がかりを見つけるまでは、書けず、言い出せない', () => {
    const s = createGame(2), o = s.offers[3]!; expect(o.truth.origin).toBe('fake'); expect(apply(s, { c: 'haggle', offer: o.id, claim: 'fake' }).error).toBeDefined();
    const t = run(s, { c: 'find', offer: o.id, what: 'origin' }); expect(run(t, { c: 'haggle', offer: o.id, claim: 'fake' }).offers[3]!.price).toBeLessThan(o.price * 0.25);
    const wrong = run(t, { c: 'haggle', offer: o.id, claim: 'copy' }); expect(wrong.offers[3]!.price).toBeGreaterThan(o.price); expect(apply(wrong, { c: 'haggle', offer: o.id, claim: 'fake' }).error).toBeDefined();
  });
  it('偽物は、どれだけ上手に直しても値にならない', () => {
    const v = (i: number) => { let s = createGame(2); s.yen = 99999; const o = s.offers[i]!; s = run(s, { c: 'buy', offer: o.id }, { c: 'next' }); const it = s.items.find((x) => x.order === null)!; for (const step of STEPS[kindOf(it.form)]) s = run(s, { c: 'work', item: it.id, step, marks: good, finish: FORMS[it.form].suits, mask: '' }); return itemOf(s, it.id)!.result!.value / FORMS[it.form].value; };
    expect(v(3)).toBeLessThan(0.25); expect(v(0)).toBeGreaterThan(0.8);
  });
  it('見立ての点は、白紙・当たり・外れで分かれる', () => { const truth = { origin: 'true', cause: 'blow', past: 'none' } as const; expect(insightOf({ truth, seen: [], read: {} })).toBe(40); expect(insightOf({ truth, seen: [], read: truth })).toBe(100); expect(insightOf({ truth, seen: [], read: { origin: 'fake' } })).toBeLessThan(40); });
  it('手がかりの文は、答えの名を口にしない', () => { for (const k of ['ceramic', 'scroll', 'lacquer', 'metal', 'screen'] as const) for (const row of ROWS) for (const v of READS[row]) { const t = signOf(k, row, { origin: 'true', cause: 'blow', past: 'none', [row]: v } as never).ja; expect(t).toBeTruthy(); expect(t).not.toMatch(/偽物|写し|時代の品|接着剤|落とした/); } });
  it('手の届く客の言い値を呑むと、その値で売れる', () => {
    for (let seed = 1; seed < 200; seed++) { let s = createGame(seed); s.yen = 99999; s = run(s, { c: 'buy', offer: s.offers[0]!.id }, { c: 'next' }); const it = s.items.find((x) => x.order === null)!; for (const step of STEPS[kindOf(it.form)]) s = run(s, { c: 'work', item: it.id, step, marks: good, finish: FORMS[it.form].suits, mask: '' }); s = run(s, { c: 'shelve', item: it.id, tier: 'collector' }, { c: 'next' });
      const n = s.visits.findIndex((v) => v.bid); if (n < 0) continue; const yen = s.yen, bid = s.visits[n]!.bid!; s = run(s, { c: 'bargain', visit: n }); expect(s.yen).toBe(yen + bid); expect(s.stats.sold).toBe(1); return; }
    throw new Error('言い値を出す客が現れない');
  });
  it('日英どちらの文も揃っている', () => { for (const f of FORM_IDS) expect(titleOf({ form: f, name: 0 }).en).toBeTruthy(); const walk = (o: unknown): void => { if (!o || typeof o !== 'object') return; const r = o as Record<string, unknown>; if ('ja' in r && 'en' in r) expect(!!r.ja).toBe(!!r.en); else Object.values(r).forEach(walk); }; walk(CASES); walk(CLIENTS); walk(FORMS); });
});
