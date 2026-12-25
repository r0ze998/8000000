import { GameState } from '../types';
import { markBackedUp, needsBackup, readBackup } from './backup';
import { createInitialState } from './shrineGame';

const visited = (count: number): GameState => ({
  ...createInitialState(),
  visits: Array.from({ length: count }, (_, i) => ({
    id: `v${i}`, shrineId: `s${i}`, shrineName: '神社', address: '', timestamp: 1
  }))
});
const setAgent = (value: string) => jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(value);

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

test('控えのない参拝が3回たまると勧め、書き出すと数え直す', () => {
  expect(needsBackup(visited(2))).toBe(false);
  expect(needsBackup(visited(3))).toBe(true);
  markBackedUp(visited(3));
  expect(needsBackup(visited(5))).toBe(false);
  expect(needsBackup(visited(6))).toBe(true);
});

test('記録が消えやすい iPhone のブラウザでは、1回の参拝で勧める', () => {
  setAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)');
  expect(needsBackup(visited(0))).toBe(false);
  expect(needsBackup(visited(1))).toBe(true);
});

test('記録の入っていないファイルは受け付けない', async () => {
  const file = (text: string) => ({ text: async () => text } as File);
  await expect(readBackup(file('{}'))).rejects.toThrow();
  await expect(readBackup(file('こわれた'))).rejects.toThrow();
  await expect(readBackup(file('{"game":{"version":1}}'))).resolves.toEqual({ game: { version: 1 } });
});
