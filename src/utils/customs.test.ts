import { webcrypto } from 'crypto';
import { REMEMBRANCE } from '../constants/prayerTypes';
import { GameState, Shrine } from '../types';
import { arrive, getArrival, leaveArrival } from './arrival';
import { getOwnFestival } from './birth';
import { parseGameState } from './gameStorage';
import { createLedger, recordState } from './ledger';
import { getMourningEnd, getOwnGestures, isMourning } from './mourning';
import { completeRitual, createInitialState, recordVisit } from './shrineGame';
import { sanitizeGameState } from './snapshot';
import { getTodaysQuestion } from './todaysQuestion';
import { closeVow, makeVow, releaseVow, reopenVow, thankVow } from './vows';
import { getWidgetLines } from './widget';

const at = (month: number, date: number, hour = 12, minute = 0) => new Date(2026, month - 1, date, hour, minute).getTime();
const SHRINE: Shrine = { id: 'Q287165', name: '明治神宮', location: { lat: 35.67, lng: 139.69, address: '東京都' } };
const READING = { distanceM: 40, accuracyM: 12 };
const reload = (state: GameState) => parseGameState(JSON.parse(JSON.stringify(state))) as GameState;

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
});

describe('着いてから、お参りを終えるまで', () => {
  const arrived = arrive(createInitialState(), SHRINE, READING, at(6, 10, 9));

  test('緯度と経度は残さず、開き直しても待っている', () => {
    expect(JSON.stringify(arrived)).not.toMatch(/35\.67|139\.69/);
    expect(getArrival(reload(arrived), at(6, 10, 22))?.shrineName).toBe('明治神宮');
    expect(getArrival(leaveArrival(arrived), at(6, 10, 10))).toBeNull();
  });

  test('日が替わると消える。ただし、二年参りの途中では消えない', () => {
    expect(getArrival(arrived, at(6, 11, 9))).toBeNull();
    const eve = arrive(createInitialState(), SHRINE, READING, at(12, 31, 23, 40));
    expect(getArrival(eve, new Date(2027, 0, 1, 1).getTime())).not.toBeNull();
    expect(getArrival(eve, new Date(2027, 0, 1, 12).getTime())).toBeNull();
  });

  test('その日もう参拝した社は、待たない', () => {
    const visited = recordVisit(createInitialState(), SHRINE, at(6, 10, 8))!.state;
    expect(getArrival({ ...visited, arrival: arrived.arrival }, at(6, 10, 10))).toBeNull();
  });
});

describe('絵馬', () => {
  test('はじめの1枚と一緒に絵馬掛けを授かり、2枚目からは増えない', () => {
    const first = makeVow(createInitialState(), '  合格しますように ', at(6, 1))!;
    expect(first.parts).toEqual(['ema-1']);
    expect(first.state.vows[0]?.word).toBe('合格しますように');
    expect(makeVow(first.state, 'また', at(6, 2))?.parts).toEqual([]);
    expect(makeVow(first.state, '  ', at(6, 2))).toBeNull();
  });

  test('その社で願い、実ったあとの参拝だけが、お礼参りになる', () => {
    const made = makeVow(createInitialState(), '合格', at(6, 1), { shrineId: SHRINE.id, shrineName: SHRINE.name })!.state;
    const id = made.vows[0]!.id;
    expect(recordVisit(made, SHRINE, at(6, 2))!.state.vows[0]?.returnedAt).toBeUndefined();
    const closed = closeVow(made, id, 'granted', at(6, 3));
    expect(recordVisit(closed, { ...SHRINE, id: 'other' }, at(6, 4))!.state.vows[0]?.returnedAt).toBeUndefined();
    const returned = recordVisit(closed, SHRINE, at(6, 5))!.state;
    expect(returned.vows[0]?.returnedAt).toBe(at(6, 5));
    expect(recordVisit(returned, SHRINE, at(6, 6))!.state.vows[0]?.returnedAt).toBe(at(6, 5));
  });

  test('お礼を伝える、途中に戻す、手放す', () => {
    const made = makeVow(createInitialState(), '合格', at(6, 1))!.state;
    const id = made.vows[0]!.id;
    expect(thankVow(made, id, at(6, 2))).toEqual(made);
    const thanked = thankVow(closeVow(made, id, 'changed', at(6, 2)), id, at(6, 3));
    expect(thanked.vows[0]).toMatchObject({ outcome: 'changed', thankedAt: at(6, 3) });
    expect(reload(thanked).vows).toEqual(thanked.vows);
    expect(reopenVow(thanked, id).vows).toEqual(made.vows);
    expect(releaseVow(thanked, id).vows).toEqual([]);
  });
});

describe('忌中のあいだ', () => {
  const resting: GameState = { ...createInitialState(), mourning: { since: at(6, 1), days: 50 } };

  test('その日を1日目に数え、50日目まで', () => {
    expect(isMourning(resting, at(6, 1, 0))).toBe(true);
    expect(isMourning(resting, at(7, 20, 23))).toBe(true);
    expect(isMourning(resting, at(7, 21, 0))).toBe(false);
    expect(new Date(getMourningEnd(resting.mourning!)).getDate()).toBe(21);
    expect(isMourning(resting, at(5, 31))).toBe(false);
  });

  test('行事を休み、偲ぶ問いになり、音を立てずに納める', () => {
    const now = at(7, 7);
    expect(getOwnFestival(resting, now)).toBeNull();
    expect(getOwnFestival({ ...resting, mourning: null }, now)?.id).toBe('tanabata');
    expect(getTodaysQuestion(resting, REMEMBRANCE.id, 'summer', now).source).toBeUndefined();
    expect(getOwnGestures(resting, { shrineName: '出雲大社' }, now)).toEqual(['bow', 'bow', 'hush', 'hush', 'bow']);
    const palms = { ...resting, settings: { ...resting.settings, manner: 'palms' as const } };
    expect(getOwnGestures(palms, null, now)).toEqual(['palms', 'bow']);
  });

  test('ウィジェットも誘わず、終わると元に戻る', () => {
    const lines = getWidgetLines(resting, at(7, 6));
    const find = (time: number) => lines.find(line => !line.until || line.until > time);
    expect(find(at(7, 7))).toMatchObject({ title: '静かに過ごす日' });
    expect(find(at(7, 7))?.note).not.toBe('七夕');
    expect(find(at(7, 22))?.title).toBe('手を合わせる');
  });

  test('木はこれまでどおり育つ', () => {
    const ritual = { prayerType: REMEMBRANCE.id, startedAt: at(6, 3), duration: 90, breaths: 6, question: '', word: 'ありがとう' };
    const { state, reward } = completeRitual(resting, ritual)!;
    expect(reward.tree?.isNew).toBe(true);
    expect(reload(state).prayers).toHaveLength(1);
  });
});

test('願い、忌中、着いた社は、送れる形の控えにも台帳にも出ない', async () => {
  const wished = makeVow(createInitialState(), '母の手術がうまくいきますように', at(6, 1), { shrineId: SHRINE.id, shrineName: SHRINE.name })!.state;
  const ritual = { prayerType: REMEMBRANCE.id, startedAt: at(6, 3), duration: 90, breaths: 6, question: '', word: 'さみしい' };
  const state = arrive(completeRitual({ ...wished, mourning: { since: at(6, 1), days: 50 } }, ritual)!.state, SHRINE, READING, at(6, 3));
  const secret = 'a'.repeat(64);
  const sent = await sanitizeGameState(state, secret);
  expect(sent).toMatchObject({ vows: [], mourning: null, arrival: null });
  const ledger = await recordState(createLedger(secret), state, { now: at(6, 3) });
  const text = JSON.stringify([sent, { ...ledger, secret: '', refs: {}, growths: {} }]);
  expect(text).not.toMatch(/手術|さみしい|remembrance|2026-06-01/);
  expect(text).toContain('peace');
});

test('前の版の記録には、新しい欄が空で足される', () => {
  const { arrival, vows, mourning, slips, tiedSlips, ...old } = createInitialState();
  expect(parseGameState(old)).toMatchObject({ arrival: null, vows: [], mourning: null, slips: [], tiedSlips: 0 });
  expect(parseGameState({ ...old, arrival: { shrineId: 1 }, vows: [{ word: '' }, 3], mourning: { since: at(6, 1), days: 9999 }, tiedSlips: -1 })).toMatchObject({
    arrival: null, vows: [], mourning: null, tiedSlips: 0
  });
});
