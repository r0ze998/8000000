import { STORAGE_KEYS } from '../constants';
import { loadGame, parseGameState } from './gameStorage';
import { countInventory, createInitialState, placePart, startPrayer } from './shrineGame';

beforeEach(() => localStorage.clear());

test('保存した状態をそのまま読み戻す', () => {
  const state = startPrayer(placePart(createInitialState(), 'torii-1', 0, 1), 'wishes', 60, Date.now(), '出雲大社');
  const restored = parseGameState(JSON.parse(JSON.stringify(state)));
  expect(restored).toEqual({ ...state, inventory: { 'path-1': 3 } });
});

test('壊れた項目だけを落とす', () => {
  const restored = parseGameState({
    ...createInitialState(),
    inventory: { 'path-1': 2, 'sakura-1': -1, unknown: 3 },
    placed: [
      { x: 0, y: 1, partId: 'path-1', rotation: 0 },
      { x: 0, y: 1, partId: 'torii-1', rotation: 0 },
      { x: 0, y: 0, partId: 'torii-1', rotation: 0 },
      { x: 99, y: 0, partId: 'torii-1', rotation: 0 },
      null
    ],
    visits: 'こわれた',
    settings: null
  });
  expect(restored?.inventory).toEqual({ 'path-1': 2 });
  expect(restored?.placed).toHaveLength(1);
  expect(restored?.visits).toEqual([]);
  expect(restored?.settings).toEqual({ sound: true, sky: 'auto' });
});

test.each([null, 1, [], {}, { version: 2 }, { version: 1, culturalCapital: -1, inventory: {} }])(
  '形の違うデータ %j は読まない',
  value => expect(parseGameState(value)).toBeNull()
);

test('読めない保存データは退避して、新しく始める', () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  localStorage.setItem(STORAGE_KEYS.GAME, '{こわれた');
  const { state, wasBroken } = loadGame();
  expect(wasBroken).toBe(true);
  expect(state).toEqual(createInitialState());
  expect(localStorage.getItem(STORAGE_KEYS.GAME_BROKEN)).toBe('{こわれた');
  consoleError.mockRestore();
});

test('v2 で受け取った数だけ小物を引き継ぐ', () => {
  localStorage.setItem(STORAGE_KEYS.LEGACY_DROPS, JSON.stringify([{}, {}, {}]));
  expect(countInventory(loadGame().state)).toBe(countInventory(createInitialState()) + 3);
});
