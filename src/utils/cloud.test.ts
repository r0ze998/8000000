import { webcrypto } from 'crypto';
import { TextEncoder } from 'util';
import { readFileSync } from 'fs';
import { STORAGE_KEYS } from '../constants';
import { parseTree } from '../constants/trees';
import { GameState, TreeId } from '../types';
import { CloudHead, CloudMark, hasRecords, LOGIN_CALLBACK, loadMark, planSync, readCallback, readMethods, saveMark, toProgress } from './cloud';
import { parseGameState } from './gameStorage';
import { completeRitual, createInitialState, nameTree } from './shrineGame';
import { joinSnapshot, sanitizeGameState, SeedMasks } from './snapshot';

const START = new Date(2026, 3, 1, 8).getTime();
const DAY = 86400000;
const WORD = '母が元気でありますように';

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
  Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder, configurable: true });
});
beforeEach(() => localStorage.clear());

const pray = (state: GameState, day: number, word = ''): GameState =>
  (completeRitual(state, { prayerType: 'peace', startedAt: START + day * DAY, duration: 60, breaths: 3, question: '問い', word }) as { state: GameState }).state;
const reload = (state: GameState) => parseGameState(JSON.parse(JSON.stringify(state))) as GameState;
const seeds = (state: GameState) => state.prayers.map(({ treeId }) => parseTree(treeId as string)?.seed);

const HEAD: CloudHead = { id: 'b', savedAt: START, shrineName: 'マイ神社' };
const MARK: CloudMark = { userId: 'u', base: 'a', progress: 1, secret: 's', masks: {} };

test('次にすることを、控えと端末の記録から決める', () => {
  // はじめて預ける。何もない端末からは預けない
  expect(planSync(null, MARK, true, 1)).toBe('save');
  expect(planSync(null, MARK, false, 1)).toBe('rest');
  // 新しい端末や、記録を消した端末では、いつも戻す
  expect(planSync(HEAD, { ...MARK, base: null, progress: null }, false, 9)).toBe('take');
  expect(planSync({ ...HEAD, id: 'a' }, MARK, false, 9)).toBe('take');
  // この端末だけで使っている
  expect(planSync({ ...HEAD, id: 'a' }, MARK, true, 1)).toBe('rest');
  expect(planSync({ ...HEAD, id: 'a' }, MARK, true, 2)).toBe('save');
  // ほかの端末で進んだ。この端末でも進めていたら、選んでもらう
  expect(planSync(HEAD, MARK, true, 1)).toBe('take');
  expect(planSync(HEAD, MARK, true, 2)).toBe('choose');
  // 別々に育てた島にログインした
  expect(planSync(HEAD, { ...MARK, base: null, progress: null }, true, 2)).toBe('choose');
});

test('2台を行き来しても、言葉は送らず、元の端末では言葉も木の姿も残る', async () => {
  let first = pray(createInitialState(), 0, WORD);
  const tree = first.prayers[0]?.treeId as TreeId;
  first = { ...nameTree(first, tree, '母の桜'), avatar: { kind: 'cat' } as unknown as GameState['avatar'] };
  const masks: SeedMasks = {};
  const sent = await sanitizeGameState(first, 'secret-1', masks);
  expect(JSON.stringify(sent)).not.toContain(WORD);
  expect(JSON.stringify(sent)).not.toContain('母の桜');
  expect(seeds(sent)).not.toEqual(seeds(first));

  // 新しい端末。姿も戻り、もう1度預けても木の種は変わらない
  const others: SeedMasks = {};
  let second = joinSnapshot(reload(sent), createInitialState(), others);
  expect(second.prayers).toHaveLength(1);
  expect(sent.avatar).toEqual(first.avatar);
  second = pray(second, 1, '新しい端末の言葉');
  const back = await sanitizeGameState(second, 'secret-2', others);
  expect(JSON.stringify(back)).not.toContain('新しい端末の言葉');
  expect(seeds(back)[0]).toBe(seeds(sent)[0]);

  // 元の端末に戻る
  const joined = joinSnapshot(reload(back), first, masks);
  expect(joined.prayers).toHaveLength(2);
  expect(joined.prayers[0]?.word).toBe(WORD);
  expect(joined.prayers[1]?.word).toBeUndefined();
  expect(seeds(joined)[0]).toBe(seeds(first)[0]);
  expect(Object.values(joined.treeNames)).toEqual(['母の桜']);
  expect(reload(joined).prayers[0]?.word).toBe(WORD);
});

test('別の島の控えには、この端末の言葉や願いを混ぜない', async () => {
  const cloud = await sanitizeGameState(pray(createInitialState(), 5), 's');
  const local = { ...pray(createInitialState(), 0, WORD), birth: { year: 1990, month: 1, date: 1, seenYear: 2026 } as GameState['birth'] };
  const joined = joinSnapshot(cloud, local, {});
  expect(joined.birth).toBeNull();
  expect(JSON.stringify(joined)).not.toContain(WORD);
});

test('開いただけでは預け直さず、祈ると預け直す', () => {
  const state = pray(createInitialState(), 0);
  const before = toProgress(state, 'マイ神社');
  expect(toProgress({ ...state, away: { seenAt: 5, traces: [] } }, 'マイ神社')).toBe(before);
  expect(toProgress(reload(state), 'マイ神社')).toBe(toProgress(reload(reload(state)), 'マイ神社'));
  expect(toProgress(pray(state, 1), 'マイ神社')).not.toBe(before);
  expect(toProgress(state, '別の名')).not.toBe(before);
  expect(hasRecords(createInitialState())).toBe(false);
});

test('覚えは人ごとに分ける。木の置きかえは引き継ぐ', () => {
  const mark = loadMark('a');
  expect(mark.secret).toHaveLength(32);
  saveMark({ ...mark, base: 'x', progress: 3, masks: { 'sakura/1': 2 } });
  expect(loadMark('a')).toEqual({ ...mark, base: 'x', progress: 3, masks: { 'sakura/1': 2 } });
  expect(loadMark('b')).toEqual({ ...mark, userId: 'b', masks: { 'sakura/1': 2 } });
  localStorage.setItem(STORAGE_KEYS.CLOUD, '{"secret":1}');
  expect(loadMark('a').base).toBeNull();
});

test('用意のできたログインだけを出す', () => {
  expect(readMethods('google', 'ios')).toEqual(['google']);
  expect(readMethods(' mail, google ,ayashii', 'ios')).toEqual(['google', 'mail']);
  expect(readMethods(undefined, 'ios')).toEqual(['google', 'apple', 'mail']);
  expect(readMethods('', 'ios')).toEqual(['google', 'apple', 'mail']);
  // Apple は iPhone だけ
  expect(readMethods('google,apple', 'android')).toEqual(['google']);
  expect(readMethods(undefined, 'web')).toEqual(['google', 'mail']);
});

test('ログインから戻る先だけを読み、端末の設定とそろっている', () => {
  expect(readCallback(`${LOGIN_CALLBACK}?code=abc`)).toEqual({ code: 'abc' });
  expect(readCallback(`${LOGIN_CALLBACK}?error=access_denied#error=x`)).toEqual({ code: null });
  // Supabase が実際に返した形
  expect(readCallback(`${LOGIN_CALLBACK}/?code=abc`)).toEqual({ code: 'abc' });
  expect(readCallback(`${LOGIN_CALLBACK}/?error=access_denied&error_description=cancel#error=access_denied&sb=`)).toEqual({ code: null });
  expect(readCallback(`${LOGIN_CALLBACK}/other?code=abc`)).toBeNull();
  expect(readCallback('yaoyorozu://pray')).toBeNull();
  expect(readCallback(`${LOGIN_CALLBACK}.evil?code=abc`)).toBeNull();
  const scheme = LOGIN_CALLBACK.split(':')[0];
  expect(readFileSync('ios/App/App/Info.plist', 'utf8')).toContain(`<string>${scheme}</string>`);
  expect(readFileSync('android/app/src/main/res/values/strings.xml', 'utf8')).toContain(`"custom_url_scheme">${scheme}<`);
});
