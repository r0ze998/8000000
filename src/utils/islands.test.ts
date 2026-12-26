import { ISLANDS } from '../constants/islands';
import { GameState, Shrine } from '../types';
import { getChronicle } from './chronicle';
import { parseGameState } from './gameStorage';
import { getIslandGuests } from './guests';
import { enshrine, findOpenSlot, getIslandName, getNextIsland, isIslandOpen, listOpenIslands, nameIsland, removeShrine } from './islands';
import { countOwned, createInitialState, recordVisit } from './shrineGame';
import { sanitizeGameState } from './snapshot';

const NOW = new Date(2026, 4, 10, 12).getTime();
const DAY = 86400000;
const shrine = (id: string, name = `${id}神社`): Shrine =>
  ({ id, name, location: { lat: 35, lng: 139, address: '東京都' } }) as Shrine;

/** 名前の違う n 社に、1日1社ずつ参拝する */
const visitMany = (n: number, state: GameState = createInitialState()): GameState => {
  let next = state;
  for (let i = 0; i < n; i += 1) next = recordVisit(next, shrine(`s${i}`), NOW + i * DAY, () => 0)?.state as GameState;
  return next;
};

describe('小島', () => {
  test('参拝した神社の数で渡れるようになり、その参拝で知らせる', () => {
    const two = visitMany(2);
    expect(listOpenIslands(two)).toEqual([]);
    expect(getNextIsland(two)?.id).toBe('hana');
    const third = recordVisit(two, shrine('third'), NOW + 5 * DAY, () => 0);
    expect(third?.reward.island).toBe('hana');
    expect(isIslandOpen(third?.state as GameState, 'hana')).toBe(true);
    // 同じ社への2度目では、開いた知らせを繰り返さない
    const again = recordVisit(third?.state as GameState, shrine('third'), NOW + 6 * DAY, () => 0);
    expect(again?.reward.island).toBeUndefined();
    expect(getChronicle(third?.state as GameState).filter(({ kind }) => kind === 'island')).toHaveLength(1);
  });

  test('慰霊の神社は数えない', () => {
    const state = recordVisit(visitMany(2), shrine('g', '靖国神社'), NOW + 9 * DAY)?.state as GameState;
    expect(isIslandOpen(state, 'hana')).toBe(false);
    expect(getChronicle(state).some(({ kind }) => kind === 'island')).toBe(false);
  });

  test('社だけを、空いている所に1つずつ祀り、手もとに戻せる', () => {
    const base = visitMany(3);
    const id = 'goen-local-2';
    expect(base.inventory[id]).toBe(1);
    expect(enshrine(base, 'hana', 0, 'torii-1')).toBe(base);
    expect(enshrine(base, 'momiji', 0, id)).toBe(base);
    expect(enshrine(base, 'hana', 9, id)).toBe(base);
    const placed = enshrine(base, 'hana', 0, id);
    expect(placed.inventory[id]).toBeUndefined();
    expect(countOwned(placed, id)).toBe(1);
    expect(findOpenSlot(placed, 'hana')).toBe(1);
    const other = { ...placed, inventory: { ...placed.inventory, 'goen-inari-1': 1 } } as GameState;
    expect(enshrine(other, 'hana', 0, 'goen-inari-1')).toBe(other);
    expect(removeShrine(placed, 'hana', 0).inventory[id]).toBe(1);
  });

  test('祀った社も、参拝を重ねるとその場で育ち、2つには増えない', () => {
    const placed = enshrine(visitMany(3), 'hana', 1, 'goen-local-2');
    let next = placed;
    for (let i = 10; i < 14; i += 1) next = recordVisit(next, shrine(`t${i}`), NOW + i * DAY, () => 0)?.state as GameState;
    expect(next.islands.shrines).toEqual([{ islandId: 'hana', slot: 1, partId: 'goen-local-3' }]);
    expect(countOwned(next, 'goen-local-3')).toBe(1);
    expect(countOwned(next, 'goen-local-2')).toBe(0);
  });

  test('写しは、小島に祀ってあれば、また授かることはない', () => {
    const itsukushima = shrine('Q191763', '厳島神社');
    const first = recordVisit(visitMany(3), itsukushima, NOW + 20 * DAY, () => 0)?.state as GameState;
    const placed = enshrine(first, 'hana', 0, 'yashiro-Q191763');
    const again = recordVisit(placed, itsukushima, NOW + 21 * DAY, () => 0)?.state as GameState;
    expect(countOwned(again, 'yashiro-Q191763')).toBe(1);
  });

  test('名を付け替えられ、空にすると戻る', () => {
    const named = nameIsland(visitMany(3), 'hana', ' 母の島 ');
    expect(getIslandName(named, 'hana')).toBe('母の島');
    expect(getIslandName(nameIsland(named, 'hana', ' '), 'hana')).toBe('花の小島');
  });

  test('保存して読み直せ、壊れた分だけを落とす。前の版の記録も読める', () => {
    const placed = nameIsland(enshrine(visitMany(3), 'hana', 0, 'goen-local-2'), 'hana', '母の島');
    expect(parseGameState(JSON.parse(JSON.stringify(placed)))?.islands).toEqual(placed.islands);
    const { islands: _, ...old } = placed;
    expect(parseGameState(old)?.islands).toEqual({ shrines: [], names: {} });
    const [good] = placed.islands.shrines;
    const broken = {
      ...placed,
      islands: {
        shrines: [good, good, { islandId: 'hana', slot: 7, partId: 'goen-inari-1' }, { islandId: 'x', slot: 0, partId: 'goen-inari-1' }, { islandId: 'hana', slot: 2, partId: 'torii-1' }, null],
        names: { hana: 'とても長い名前の小島です', x: 'あ' }
      }
    };
    expect(parseGameState(broken)?.islands).toEqual({ shrines: [good], names: {} });
  });

  test('控えの送れる形には、島に付けた名を入れない', async () => {
    const named = nameIsland(visitMany(3), 'hana', '母の島');
    expect(JSON.stringify(await sanitizeGameState(named, 'secret'))).not.toContain('母の島');
  });

  test('社を祀った島にだけ来客があり、開き直しても変わらない', () => {
    const base = { ...visitMany(3), inventory: { 'yashiro-Q191763': 1 } } as GameState;
    expect(getIslandGuests(base, NOW)).toEqual([]);
    const placed = enshrine(base, 'hana', 2, 'yashiro-Q191763');
    const guests = getIslandGuests(placed, NOW);
    expect(guests).toHaveLength(1);
    expect(guests[0]?.islandId).toBe('hana');
    expect(getIslandGuests(placed, NOW)).toEqual(guests);
  });

  test('置き場所は、島の中に収まり、たがいに重ならない', () => {
    const needs = ISLANDS.map(({ shrines }) => shrines);
    expect(needs).toEqual([...needs].sort((a, b) => a - b));
    ISLANDS.forEach(({ slots, size }) => {
      slots.forEach((a, k) => {
        expect(Math.hypot(a.x, a.z) + 0.5).toBeLessThan(size * 1.36);
        slots.slice(k + 1).forEach(b => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1));
      });
    });
  });
});
