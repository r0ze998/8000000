import { describe, expect, it } from 'vitest';
import { EXAMPLES, invalid, normalize, parseContract, type Reading } from '../src/engine';

const read = (t: string) => { const r = parseContract(t); if (typeof r === 'string') throw new Error(r); return r as Reading; };

describe('自然文から7ブロックへ', () => {
  it('他の店の組み込みを読む', () => {
    const r = parseContract('勝率40%で2倍。賭け金は50から200まで。C-4の保険に客を自動で入れる。'), o = parseContract('勝率35%で2.6倍。D-1の保険を自動で使う。');
    expect(r).toMatchObject({ kind: 'casino', ignored: [], contract: { condition: { p: 0.4 }, entry: { min: 50, max: 200 }, call: { plot: 11, holder: 'guest' } } });
    expect(o).toMatchObject({ kind: 'casino', contract: { call: { plot: 12, holder: 'owner' } } });
  });
  it('漢数字・全角・割・万をそろえる', () => {
    expect(normalize('千五百CRを三割で')).toBe('1500CRを30%で');
    expect(normalize('５，０００円')).toBe('5000円'); expect(normalize('1.5万')).toBe('15000');
  });
  it('例文はどれも残さず読める', () => {
    for (const t of EXAMPLES) { const r = read(t); expect(r.ignored, t).toEqual([]); expect(invalid(r.contract), t).toBeNull(); expect(r.read.length, t).toBeGreaterThan(2); }
  });
  it('賭博場', () => { expect(read('「激アツ」勝率三割で3.5倍、最大三百').contract).toMatchObject({ sign: '激アツ', condition: { t: 'chance', p: 0.3 }, payout: { mult: 3.5 }, entry: { max: 300 } }); });
  it('闇金', () => {
    expect(read('500を3日、金利4割で貸す。返せなければ土地をもらう').contract).toMatchObject({ debt: { principal: 500, interest: 0.4, term: 3 }, collateral: { take: 'plot' } });
    expect(read('500貸す。無担保').contract.collateral).toBeNull();
    expect(read('300を貸す。返せなければ売上から天引き').contract.collateral).toMatchObject({ take: 'sales' });
  });
  it('保険：上限と除外条項', () => {
    expect(read('掛金50、負けた分の120%を補償、上限なし').contract).toMatchObject({ entry: { min: 50, max: 50 }, payout: { mult: 1.2, cap: null, basis: 'loss' }, crossPlot: { on: 'loss', excludeOwn: false } });
    expect(read('損失の8割を補償。最大300。自作自演は対象外').contract).toMatchObject({ payout: { mult: 0.8, cap: 300 }, crossPlot: { excludeOwn: true } });
  });
  it('特定の区画の破綻を参照する', () => { expect(read('B-2が破綻したら5倍払う').contract.crossPlot).toMatchObject({ on: 'broke', plot: 5 }); });
  it('読めなかった部分は黙って捨てずに返す', () => {
    expect(read('勝率50%で3倍、満月の夜だけ営業').ignored).toEqual(['満月の夜だけ営業']);
    expect(typeof parseContract('猫が好き')).toBe('string'); expect(typeof parseContract('')).toBe('string');
  });
});
