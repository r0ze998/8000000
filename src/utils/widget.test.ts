import { Capacitor } from '@capacitor/core';
import { GameState } from '../types';
import { createInitialState } from './shrineGame';
import { getPresentGuests } from './guests';
import { getWidgetLines, getWidgetSkies, listWidgetVisits, syncWidget } from './widget';

const mockSaved: Array<{ data: string; files: Record<string, string> }> = [];
let mockArt: string | undefined;
const mockRender = jest.fn();

jest.mock('@capacitor/core', () => ({
  ...jest.requireActual('@capacitor/core'),
  registerPlugin: () => ({
    // iPhone は、まだ何もないとき入れ物ごと無い
    getArt: async () => (mockArt === undefined ? undefined : { art: mockArt }),
    save: async (options: { data: string; files: Record<string, string> }) => {
      mockSaved.push(options);
      mockArt = JSON.parse(options.data).art;
    }
  })
}));
jest.mock('../scene/widgetArt', () => ({ renderWidgetArt: (...args: unknown[]) => mockRender(...args) }));

const at = (day: number, hour = 9) => new Date(2026, 11, day, hour).getTime();
const withPrayers = (...days: number[]): GameState => ({
  ...createInitialState(),
  prayers: days.map(day => ({ id: `p${day}`, prayerType: 'gratitude', duration: 60, timestamp: at(day) }))
});
/** その時刻にウィジェットが選ぶ言葉。端末側と同じ選び方 */
const shownAt = (state: GameState, savedAt: number, now: number) =>
  getWidgetLines(state, savedAt).find(line => now < (line.until ?? Infinity));

beforeEach(() => {
  mockSaved.length = 0;
  mockArt = undefined;
  mockRender.mockResolvedValue({ day: 'data:image/png;base64,AAAA' });
});

test('祈った日は労い、日が変わると誘う。続いた日数は告げない', () => {
  const state = withPrayers(23, 24, 25);
  expect(shownAt(state, at(25, 20), at(25, 23))).toMatchObject({ title: '手を合わせました', note: '乃東生' });
  expect(shownAt(state, at(25, 20), at(26, 0))).toMatchObject({ title: '手を合わせる', note: '乃東生' });
  expect(shownAt(state, at(25, 20), at(27, 0))).toMatchObject({ title: '手を合わせる', note: '麋角解' });
  expect(JSON.stringify(getWidgetLines(state, at(25)))).not.toMatch(/つづ|続/);
});

test('開かなくても、暦と行事の日が移っていき、先の分がなくなれば元の言葉に戻る', () => {
  const lines = getWidgetLines(createInitialState(), at(25));
  expect(lines.slice(0, 5).map(line => line.note)).toEqual(['乃東生', '麋角解', '大晦日', '元日', '雪下出麦']);
  expect(shownAt(createInitialState(), at(25), new Date(2027, 1, 2, 12).getTime())?.note).toBe('鶏始乳');
  expect(shownAt(createInitialState(), at(25), new Date(2027, 1, 20).getTime())).toEqual({ title: '手を合わせる', note: '祈ると、境内が育ちます' });
});

test('空は時刻で変わり、設定で固定できる', () => {
  const state = createInitialState();
  const skies = getWidgetSkies(state);
  expect([skies[4], skies[5], skies[8], skies[16], skies[18]]).toEqual(['night', 'dawn', 'day', 'dusk', 'night']);
  expect(new Set(getWidgetSkies({ ...state, settings: { ...state.settings, sky: 'night' } }))).toEqual(new Set(['night']));
});

test('来客の絵は、これからの1日ほどの、実際に来ている間だけ出す', () => {
  const state = withPrayers(23, 24);
  const now = at(25, 9);
  const { visits, scenes } = listWidgetVisits(state, now);
  expect(visits.length).toBeGreaterThan(0);
  expect(scenes.length).toBeLessThanOrEqual(6);
  visits.forEach(({ from, until, image }) => {
    const scene = scenes.find(item => item.image === image);
    expect(getPresentGuests(state, from)).toEqual(scene?.guests);
    expect(getPresentGuests(state, until - 1)).toEqual(scene?.guests);
  });
  expect(Math.max(...visits.map(({ until }) => until))).toBeLessThan(now + 2 * 86400000);
  expect(listWidgetVisits(createInitialState(), now)).toEqual({ visits: [], scenes: [] });
});

describe('端末へ渡す', () => {
  const flush = async () => {
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
  };
  const wait = async () => {
    jest.runAllTimers();
    await flush();
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('境内が変わったときだけ絵を描き直す', async () => {
    const state = withPrayers(23);
    syncWidget(state, '杜', 'winter');
    await wait();
    expect(mockSaved[0]?.files).toEqual({ day: 'AAAA' });

    syncWidget(state, '社', 'winter');
    await wait();
    expect(mockSaved[1]?.files).toEqual({});
    expect(mockRender).toHaveBeenCalledTimes(1);

    syncWidget({ ...state, placed: [{ x: 1, y: 0, partId: 'pine-1', rotation: 0 }] }, '杜', 'winter');
    await wait();
    expect(mockRender).toHaveBeenCalledTimes(2);
  });

  test('待つ間にアプリを離れると、言葉だけ先に渡し、絵は戻ってから描く', async () => {
    mockArt = '前の絵';
    const stop = syncWidget(withPrayers(25), '杜', 'winter');
    jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(mockSaved).toHaveLength(1);
    expect(mockSaved[0]?.files).toEqual({});
    expect(JSON.parse(mockSaved[0]?.data ?? '{}').art).toBe('前の絵');

    await wait();
    expect(mockSaved[1]?.files).toEqual({ day: 'AAAA' });
    stop();
  });

  test('取り消すと渡さない', async () => {
    syncWidget(createInitialState(), '杜', 'winter')();
    await wait();
    expect(mockSaved).toHaveLength(0);
  });
});
