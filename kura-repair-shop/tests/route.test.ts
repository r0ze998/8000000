/** 見立てが手順を変える・漆の乾き・帰ってくる品・蔵 */
import { describe, expect, it } from 'vitest';
import { CLIENTS, DRY_NEED, FINISHES, FORMS, FORM_IDS, GOODS, HOME, READS, ROWS, STATE_VERSION, STEPS, VAULT_STEPS, apply, createGame, daysToDry, dayOf, feeOf, flawsOf, furoSize, inFuro, itemOf, kindOf, needOf, nowOf, planned, proofOf, readTrace, revive, stepsOf, traceOf, vaultRank, wantsBright, wornOf, type Cause, type ClientId, type FormId, type GameState, type Item, type Kind, type Past, type Truth } from '../src/engine';
import { PROOF } from '../src/engine/clues';
import { mend, nextNoon, run } from './play';

const KINDS: Kind[] = ['ceramic', 'scroll', 'lacquer', 'metal', 'screen'];
const formOf = (k: Kind) => FORM_IDS.find((f) => kindOf(f) === k)!;
/** 店の品を一つ持って、昼から始める */
function shop(form: FormId, truth: Partial<Truth> = {}, more: Partial<Item> = {}): GameState {
  const s = run(createGame(3), { c: 'next' }), t = structuredClone(s); t.items = [{ ...t.items[0]!, id: 700, form, seed: 9, order: null, cost: 100, step: 0, did: [], read: {}, seen: [], tried: [], marks: {}, truth: { origin: 'true', cause: 'blow', past: 'none', ...truth }, old: null, dry: null, soft: false, vain: false, home: false, worn: null, finish: null, result: null, shelf: null, ...more }]; return t;
}

describe('二つの手がかりの突き合わせ', () => {
  it('一つでは決まらず、二つ合わせると一つの読みだけが残る', () => {
    for (const k of KINDS) for (const row of ROWS) for (const v of READS[row]) for (let seed = 0; seed < 12; seed++) {
      const at = (w: string, sd: number) => proofOf(row, { origin: 'true', cause: 'blow', past: 'none', [row]: w } as Truth, sd), p = at(v, seed);
      // 同じ文を出しうる読みを、種を変えて集める
      const may = (what: 'eye' | 'test') => READS[row].filter((w) => Array.from({ length: 24 }, (_, n) => at(w, n)).some((q) => q[what] === p[what]));
      const eye = may('eye'), test = may('test'); expect(eye.length, `${k}/${row}/${v}`).toBe(2); expect(test.length).toBe(2); expect(eye.filter((w) => (test as readonly string[]).includes(w))).toEqual([v]);
      expect(PROOF[k][row].eye[p.eye]!.en).toBeTruthy(); expect(PROOF[k][row].test[p.test]!.ja).toBeTruthy();
    }
  });
});

describe('見立てと手順', () => {
  it('読みを書くと工程が加わり、書き直すと消える。答えではなく、読みに従う', () => {
    for (const k of KINDS) for (const [row, v] of [['cause', 'blow'], ['cause', 'fire'], ['cause', 'time'], ['past', 'glue']] as const) {
      const step = needOf(k, v); let s = shop(formOf(k)); s = run(s, { c: 'test', item: 700, row }, { c: 'read', item: 700, row, as: v }); const i = itemOf(s, 700)!;
      if (step) expect(planned(i), `${k}/${v}`).toContain(step); expect(stepsOf(i).length).toBe(STEPS[k].length + (step ? 1 : 0));
      const back = v === 'blow' ? 'time' : row === 'past' ? 'none' : 'blow', j = itemOf(run(s, { c: 'read', item: 700, row, as: back }), 700)!; if (step) expect(planned(j)).not.toContain(step);
    }
  });
  it('正しく読めば手抜かりは無く、読まなければ品ごとの手抜かりが残る', () => {
    for (const k of KINDS) for (const cause of READS.cause as readonly Cause[]) for (const past of READS.past as readonly Past[]) {
      const s = shop(formOf(k), { cause, past }), right = itemOf(mend(s, 700), 700)!, blind = itemOf(mend(s, 700, { read: false }), 700)!;
      expect(right.result!.flaws, `${k}/${cause}/${past}`).toEqual([]); const gap = [needOf(k, cause), past === 'urushi' ? undefined : needOf(k, past)].filter(Boolean).length; expect(blind.result!.flaws.length).toBeGreaterThanOrEqual(gap); if (gap) expect(right.result!.total).toBeGreaterThan(blind.result!.total);
    }
  }, 20000);
  it('要らない手を当てると、跡が残る', () => {
    let s = shop('raku', { cause: 'blow', past: 'none' }); s = run(s, { c: 'test', item: 700, row: 'cause' }, { c: 'read', item: 700, row: 'cause', as: 'fire' }); s = mend(s, 700, { read: false, until: 'katame' }); s = run(s, { c: 'touch', item: 700, step: 'katame' }); expect(flawsOf(itemOf(s, 700)!)).toContain('dent');
  });
  it('古い漆は、残すか外すかを決めるまで組めない。どちらでも手抜かりにはならない', () => {
    let s = shop('raku', { cause: 'fire', past: 'urushi' }); s = run(s, { c: 'test', item: 700, row: 'past' }, { c: 'read', item: 700, row: 'past', as: 'urushi' }); s = mend(s, 700, { read: false, until: 'fit' }); expect(apply(s, { c: 'work', item: 700, step: 'fit', marks: { clean: 90, precise: 90, patina: 90 }, mask: '' }).error).toBeDefined();
    for (const old of ['keep', 'redo'] as const) { const i = itemOf(mend(shop('raku', { cause: 'fire', past: 'urushi' }), 700, { old }), 700)!; expect(i.did.includes('hagi')).toBe(old === 'redo'); expect(i.result!.flaws).toEqual([]); }
  });
  it('跡の控えは、書いて読み戻しても変わらない', () => { const i = itemOf(mend(shop('raku', { cause: 'time', past: 'glue' }), 700), 700)!, t = readTrace(traceOf(i)); expect(t).toMatchObject({ cause: 'time', past: 'glue', did: i.did, old: null, worn: null }); });
});

describe('乾き', () => {
  it('漆は雨の日ほど、紙は晴れた日ほど早い。どの日に入れても、三日のうちに乾く', () => {
    const days = Array.from({ length: 14 }, (_, k) => k + 1), at = (form: FormId, w: string) => { const l = days.filter((d) => dayOf(d).weather === w).map((d) => daysToDry({ form, dry: 0 }, d)); return l.reduce((a, b) => a + b, 0) / l.length; };
    expect(at('raku', 'rain')).toBeLessThan(at('raku', 'clear')); expect(at('sansui', 'clear')).toBeLessThan(at('sansui', 'rain')); for (const f of ['raku', 'sansui'] as const) for (const d of days) { const n = daysToDry({ form: f, dry: 0 }, d); expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(DRY_NEED); }
  });
  it('漆のあとは漆風呂で乾く。待てば手抜かり無し、待たずに続けると継ぎが甘い', () => {
    const s = mend(shop('raku'), 700, { until: 'togi', wait: false }), wait = itemOf(mend(shop('raku'), 700), 700)!, rush = itemOf(mend(shop('raku'), 700, { wait: false }), 700)!; expect(s).toBeDefined(); expect(wait.result!.flaws).toEqual([]); expect(rush.result!.flaws).toContain('soft'); expect(wait.result!.total).toBeGreaterThan(rush.result!.total);
  });
  it('漆風呂がふさがると、次の漆は塗れない。買い足すと増える', () => {
    let s = shop('raku'); const one = s.items[0]!; s.hands = 9; s.items = [0, 1, 2, 3].map((k) => ({ ...structuredClone(one), id: 700 + k }));
    const lay = (q: GameState, id: number) => { for (let n = 0; n < 9; n++) { const i = itemOf(q, id)!; if (i.dry !== null) return q; const o = apply(q, { c: 'work', item: id, step: nowOf(i)!, marks: { clean: 90, precise: 90, patina: 90 }, finish: 'gold', mask: '' }); if (o.error) return null; q = o.state; } return q; };
    s = lay(lay(lay(s, 700)!, 701)!, 702)!; expect(inFuro(s)).toHaveLength(furoSize(s)); expect(lay(s, 703)).toBeNull(); s.yen = 99999; s = run(s, { c: 'upgrade', id: 'furo' }); expect(lay(s, 703)).not.toBeNull();
  });
  it('麦漆と粉のあとに乾かす。漆の線は、乾く前に粉を蒔く。朱漆だけは、線のまま乾かす', () => {
    const go = (finish: 'gold' | 'red') => { let q = shop('raku'); const wet: string[] = [], seen: string[] = []; for (let n = 0; n < 40 && !itemOf(q, 700)!.result; n++) { const i = itemOf(q, 700)!; if (i.dry !== null) { q = nextNoon(q); continue; } const step = nowOf(i)!; seen.push(step); q = run(q, { c: 'work', item: 700, step, marks: { clean: 90, precise: 90, patina: 90 }, finish, mask: '' }); if (itemOf(q, 700)!.dry !== null) wet.push(step); } return { wet, seen }; };
    expect(go('gold')).toEqual({ wet: ['fit', 'maki'], seen: ['dust', 'fit', 'sabi', 'togi', 'urushi', 'maki', 'migaki'] }); expect(go('red')).toEqual({ wet: ['fit', 'urushi'], seen: ['dust', 'fit', 'sabi', 'togi', 'urushi', 'migaki'] });
  });
  it('前の版の控えは、同じ手から続けられる', () => {
    const s = shop('raku'), one = itemOf(s, 700)!, old = [0, 1, 2, 3, 4, 5].map((step, k) => ({ ...structuredClone(one), id: 700 + k, step })), back = revive({ ...structuredClone(s), version: 3, items: old }, STATE_VERSION)!;
    expect(back.items.map((i) => STEPS.ceramic[i.step] ?? '済み')).toEqual(['dust', 'fit', 'sabi', 'togi', 'urushi', '済み']); expect(back.version).toBe(STATE_VERSION); expect(revive({ version: 2 }, STATE_VERSION)).toBeNull(); expect(revive(null, STATE_VERSION)).toBeNull();
  });
});

describe('帰ってくる品', () => {
  /** 預かって納め、その品がもう一度戸口に来るまで */
  const again = (h: Parameters<typeof mend>[2], client: ClientId = 'okami') => {
    let s = shop('raku'); const o = { ...structuredClone(s.orders[0] ?? { id: 0 }), id: 900, item: 700, client, want: 'silver', story: null, back: null, asked: [], fee: 2000, due: 99, state: 'open' } as GameState['orders'][number]; s.orders = [o]; s.items[0]!.order = 900; s.items[0]!.cost = 0;
    s = run(mend(s, 700, h), { c: 'deliver', order: 900 }); for (let n = 0; n < 40; n++) { const b = s.orders.find((q) => q.back !== null && q.state === 'waiting'); if (b) return { s, b }; s = run(s, { c: 'next' }); } throw new Error('帰ってこない');
  };
  it('銀は燻み、金はよう使われ、待たずに塗った継ぎは浮く', () => {
    const worn = (h: Parameters<typeof mend>[2]) => { const { s, b } = again(h); return itemOf(s, b.item)!.worn; };
    expect(worn({ finish: 'silver' })).toBe('tarnish'); expect(worn({ finish: 'gold' })).toBe('use'); expect(worn({ finish: 'gold', wait: false })).toBe('open'); expect(wornOf({ flaws: [], finish: 'gold', grade: 'C' })).toBe('open');
  });
  it('浮いた継ぎは、手入れすれば取り戻せ、返せば評判を落とす。手入れに、その日の手は要らない', () => {
    const { s, b } = again({ finish: 'gold', wait: false }), rep = s.rep; let c = run(s, { c: 'greet', order: b.id, as: 'care' }); c.hands = 0; c = run(mend(c, b.item), { c: 'deliver', order: b.id }); expect(c.rep).toBeGreaterThan(rep); expect(c.stats.back).toBe(1); expect(run(s, { c: 'greet', order: b.id, as: 'leave' }).rep).toBeLessThan(Math.max(rep, 1));
  });
  it('燻みは、好みの違う客で答えが逆になる', () => {
    for (const client of ['okami', 'soan'] as ClientId[]) { const { s, b } = again({ finish: 'silver' }, client), left = run(s, { c: 'greet', order: b.id, as: 'leave' }), care = run(mend(run(s, { c: 'greet', order: b.id, as: 'care' }), b.item), { c: 'deliver', order: b.id }); expect(left.rep > care.rep).toBe(!wantsBright(client)); }
  });
  it('どの客にも、三通りの様子と、二通りの返事がある', () => { for (const c of Object.keys(CLIENTS) as ClientId[]) for (const k of ['open', 'tarnish', 'use', 'glad', 'sorry'] as const) { expect(HOME[c][k].ja, c).toBeTruthy(); expect(HOME[c][k].en).toBeTruthy(); } });
});

describe('蔵', () => {
  it('形ごとに一点。より良い品だけが入れ替わり、前の品は譲られる', () => {
    let s = mend(shop('raku'), 700); s = run(s, { c: 'store', item: 700 }); expect(s.vault).toHaveLength(1); expect(itemOf(s, 700)).toBeUndefined();
    const low = structuredClone(mend(shop('raku', {}, { id: 701 }), 701, { marks: { clean: 60, precise: 60, patina: 60 } })); low.vault = s.vault; expect(apply(low, { c: 'store', item: 701 }).error).toBeDefined();
    const high = structuredClone(low); itemOf(high, 701)!.result!.value = 999999; const yen = high.yen, r = run(high, { c: 'store', item: 701 }); expect(r.vault).toHaveLength(1); expect(r.vault[0]!.value).toBe(999999); expect(r.yen).toBeGreaterThan(yen);
  });
  it('並ぶほど格が上がり、修理代が増える。最後の段は、全部の形で届く', () => {
    expect(vaultRank(0)).toBe(0); expect(vaultRank(GOODS.length)).toBe(VAULT_STEPS.length); expect(VAULT_STEPS.at(-1)!.at).toBe(GOODS.length); const o = { fee: 2000, vow: 'usual', story: null, back: null } as never; expect(feeOf(o, 'S', GOODS.length)).toBeGreaterThan(feeOf(o, 'S', 0));
  });
  it('仕上げは、どの種類にも二つ以上ある', () => { for (const f of FORM_IDS) { expect(FINISHES[kindOf(f)].length).toBeGreaterThan(1); expect(FORMS[f].value).toBeGreaterThan(0); } });
  it('夜をまたいでも、昼まで日が送れる', () => { const s = nextNoon(shop('raku')); expect(s.phase).toBe('noon'); expect(s.day).toBe(2); });
});
