import {
  CHARM_CHOICE_AT, CHARM_IDS, CHARM_LIMIT, CHARM_PACKS, CHARMS, DAY_CHARMS, getCharmName, getGrade, parseCharm, toCharmId, USUAL_CHARM_IDS
} from '../constants/charms';
import { PRODUCTS } from '../constants/products';
import { CharmId, CharmRecord, GameState } from '../types';
import { EntitlementSnapshot } from '../types/billing';
import { canChooseCharm, chooseCharm, countCharm, countCharmDraws, getDayCharmKind, pickCharm, receiveCharmPacks, toCharmPackKey } from './charms';
import { parseGameState } from './gameStorage';
import { createRandom } from '../scene/noise';
import { createInitialState, drawOmikuji } from './shrineGame';

const DAY = 86400000;
const on = (year: number, month: number, date: number) => new Date(year, month - 1, date, 10).getTime();
/** 行事の無い日 */
const PLAIN = on(2027, 8, 20);
const gradeOf = (id: CharmId) => { const { charm, look } = parseCharm(id)!; return getGrade(charm.kind, look); };
const kindOf = (id: CharmId) => parseCharm(id)!.charm.kind;

const prayed = (state: GameState, now: number): GameState => ({
  ...state,
  prayers: [{ id: `prayer_${now}`, prayerType: 'gratitude', duration: 60, timestamp: now }]
});
const draw = (state: GameState, now: number, random: () => number) => drawOmikuji(prayed(state, now), now, random)!;
const own = (ids: CharmId[], from: CharmRecord['from'] = 'omikuji'): GameState => ({
  ...createInitialState(),
  inventory: Object.fromEntries(ids.map(id => [id, 1])),
  charms: ids.map((id, i) => ({ id, at: i + 1, from }))
});
const bought = (...ids: Array<(typeof CHARM_PACKS)[number]['id']>): EntitlementSnapshot => ({
  version: 1, checkedAt: 1,
  items: ids.map(id => ({ key: toCharmPackKey(id), productKey: null, expiresAt: null, graceUntil: null, willRenew: false }))
});

/** 行事の日を飛ばして、続けて引く */
const drawMany = (count: number, seed: number, start = createInitialState()) => {
  const random = createRandom(seed);
  let state = start;
  let now = PLAIN;
  const ids: CharmId[] = [];
  while (ids.length < count) {
    if (!getDayCharmKind(now)) {
      const result = draw(state, now, random);
      state = result.state;
      if (!result.result.charm) break;
      ids.push(result.result.charm);
    }
    now += DAY;
  }
  return { state, ids, now };
};

test('30種に4つずつ、名前がすべて違う', () => {
  expect(CHARMS).toHaveLength(30);
  expect(DAY_CHARMS).toHaveLength(10);
  expect(new Set(CHARM_IDS).size).toBe(120);
  const names = CHARM_IDS.map(id => { const { charm, look } = parseCharm(id)!; return getCharmName(charm, look); });
  expect(new Set(names).size).toBe(120);
  expect(USUAL_CHARM_IDS.filter(id => gradeOf(id) === 'finest')).toHaveLength(20);
});

test('ふだんの80個は一度も重ならず、7回と20回の決まりを守る', () => {
  for (let seed = 1; seed <= 40; seed += 1) {
    const { ids } = drawMany(80, seed);
    expect(new Set(ids).size).toBe(80);
    const grades = ids.map(gradeOf);
    // とっておきとめずらしいが残っているうちだけの決まり
    const lastFinest = grades.lastIndexOf('finest');
    const lastRare = Math.max(lastFinest, grades.lastIndexOf('rare'));
    let [plain, waiting] = [0, 0];
    grades.forEach((grade, i) => {
      plain = grade === 'usual' ? plain + 1 : 0;
      waiting = grade === 'finest' ? 0 : waiting + 1;
      expect(i <= lastRare && plain >= 7).toBe(false);
      expect(i <= lastFinest && waiting >= 20).toBe(false);
    });
  }
});

test('出る割合は、書いてある割合に近い', () => {
  const random = createRandom(99);
  const counts = { usual: 0, rare: 0, finest: 0 };
  for (let i = 0; i < 6000; i += 1) counts[gradeOf(pickCharm(createInitialState(), PLAIN, random)!)!] += 1;
  expect(counts.usual / 6000).toBeCloseTo(0.7, 1);
  expect(counts.rare / 6000).toBeCloseTo(0.24, 1);
  expect(counts.finest / 6000).toBeCloseTo(0.06, 1);
});

test('同じ種類は、段に残りがあるうちは5回のあいだ続かない', () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const { ids } = drawMany(30, seed);
    ids.forEach((id, i) => expect(ids.slice(Math.max(0, i - 5), i).map(kindOf)).not.toContain(kindOf(id)));
  }
});

test('運勢は、出る縁起物に関わらない', () => {
  const pickWith = (luck: number) => {
    // はじめの2つの乱数が運勢と紙を決め、残りが縁起物を決める
    const values = [luck, 0, 0.5, 0.3];
    return draw(createInitialState(), PLAIN, () => values.shift() ?? 0).result;
  };
  const [good, bad] = [pickWith(0), pickWith(0.999)];
  expect(good.rank).not.toBe(bad.rank);
  expect(good.charm).toBe(bad.charm);
});

test('引いた時に手もとへ入り、由来が残る。同じ日には引けない', () => {
  const { state, result } = draw(createInitialState(), PLAIN, createRandom(3));
  expect(countCharm(state, result.charm!)).toBe(1);
  expect(state.charms).toEqual([{ id: result.charm, at: PLAIN, from: 'omikuji', rank: result.rank, number: result.number }]);
  expect(drawOmikuji(state, PLAIN + 1000)).toBeNull();
});

test('その日だけの縁起物が、暦のとおりに決まる', () => {
  expect(getDayCharmKind(on(2027, 1, 1))).toBe('hagoita');
  [9, 10, 11].forEach(date => expect(getDayCharmKind(on(2027, 1, date))).toBe('fukuzasa'));
  expect(getDayCharmKind(on(2027, 1, 12))).toBeNull();
  expect(getDayCharmKind(on(2027, 2, 3))).toBe('oni');
  expect(getDayCharmKind(on(2025, 2, 2))).toBe('oni');
  expect(getDayCharmKind(on(2027, 3, 3))).toBe('hina');
  expect(getDayCharmKind(on(2027, 5, 5))).toBe('koi');
  expect(getDayCharmKind(on(2027, 6, 30))).toBe('chinowa');
  expect(getDayCharmKind(on(2027, 7, 7))).toBe('sasa');
  expect(getDayCharmKind(on(2026, 9, 25))).toBe('usagi');
  expect(getDayCharmKind(on(2027, 12, 31))).toBe('kane');
  // 2024年の酉の市は 5、17、29日、2025年は 12、24日
  const roosters = (year: number) => Array.from({ length: 30 }, (_, i) => i + 1).filter(date => getDayCharmKind(on(year, 11, date)) === 'kumade');
  expect(roosters(2024)).toEqual([5, 17, 29]);
  expect(roosters(2025)).toEqual([12, 24]);
});

test('その日の品は必ず出て、4年で4つそろう。そろったあとは、ふだんの品が出る', () => {
  let state = createInitialState();
  const random = createRandom(8);
  for (let year = 2027; year < 2031; year += 1) state = draw(state, on(year, 1, 1), random).state;
  expect(new Set(state.charms.map(({ id }) => id)).size).toBe(4);
  expect(state.charms.every(({ id }) => kindOf(id) === 'hagoita')).toBe(true);
  // 選べるようになるまでの回数と、段の決まりには数えない
  expect(countCharmDraws(state)).toBe(0);
  expect(kindOf(draw(state, on(2031, 1, 1), random).result.charm!)).not.toBe('hagoita');
});

test('80回授かったあとは好きなものを選べる。決めずに閉じても残り、6つを超えない', () => {
  const { state, now } = drawMany(80, 5);
  let day = now;
  while (getDayCharmKind(day)) day += DAY;
  const { state: next, result } = draw(state, day, createRandom(1));
  expect(result.charm).toBeUndefined();
  expect(next.charmChoices).toBe(1);
  const id = toCharmId('maneki', 3);
  const chosen = chooseCharm(next, id, day);
  expect(countCharm(chosen, id)).toBe(2);
  expect(chosen).toMatchObject({ charmChoices: 0 });
  expect(chooseCharm(chosen, id, day)).toBe(chosen);
  // 行事の品は選べない
  expect(canChooseCharm(next, toCharmId('hina', 0))).toBe(false);
  expect(canChooseCharm({ ...next, inventory: { [id]: CHARM_LIMIT } }, id)).toBe(false);
});

test('買った組は一度だけ届き、おみくじの候補から外れ、80回には数えない', () => {
  const snapshot = bought('akinai');
  const state = receiveCharmPacks(createInitialState(), snapshot, PLAIN);
  const { items } = CHARM_PACKS[0]!;
  items.forEach(id => expect(countCharm(state, id)).toBe(1));
  expect(receiveCharmPacks(state, snapshot, PLAIN + 1)).toBe(state);
  expect(receiveCharmPacks(state, null, PLAIN)).toBe(state);
  expect(countCharmDraws(state)).toBe(0);
  const { ids } = drawMany(76, 4, state);
  expect(new Set([...ids, ...items]).size).toBe(80);
});

test('買って先に尽きても、80回までは持っている品が届き、選べるのは80回のあと', () => {
  const state = receiveCharmPacks(createInitialState(), bought('akinai', 'gangu', 'kazari'), PLAIN);
  const { state: full, ids } = drawMany(200, 6, state);
  expect(ids).toHaveLength(CHARM_CHOICE_AT);
  expect(new Set(ids.slice(0, 68)).size).toBe(68);
  expect(full.charmChoices).toBe(1);
});

test('組は、とっておき1、めずらしい1、ふだん2の4つ。行事の品は売らず、定期購入にも入れない', () => {
  CHARM_PACKS.forEach(({ id, items }) => {
    expect(items.map(gradeOf).sort()).toEqual(['finest', 'rare', 'usual', 'usual']);
    const product = PRODUCTS.find(({ productKey }) => productKey === `charm_${id}`)!;
    items.forEach(item => expect(product.description).toContain(getCharmName(parseCharm(item)!.charm, parseCharm(item)!.look)));
    expect(PRODUCTS.filter(({ entitlementKeys }) => entitlementKeys.includes(toCharmPackKey(id)))).toEqual([product]);
  });
});

test('保存して読み戻しても同じ。前の版の記録と、壊れた由来も読める', () => {
  const { state } = drawMany(3, 2);
  expect(parseGameState(JSON.parse(JSON.stringify(state)))).toMatchObject({ charms: state.charms, charmChoices: 0, omikuji: state.omikuji });
  const { charms, charmChoices, ...old } = createInitialState();
  expect(parseGameState(old)).toMatchObject({ charms, charmChoices });
  const broken = { ...own([]), charms: [{ id: 'charm-x-0', at: 1, from: 'omikuji' }, { id: 'charm-maneki-0', at: 1, from: 'x' }, { id: 'charm-maneki-0', at: 5, from: 'pack', pack: 'zz', word: 'ひみつ' }], charmChoices: -2 };
  expect(parseGameState(broken)).toMatchObject({ charms: [{ id: 'charm-maneki-0', at: 5, from: 'pack' }], charmChoices: 0 });
  expect(JSON.stringify(parseGameState(broken))).not.toContain('ひみつ');
});
