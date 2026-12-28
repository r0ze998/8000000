import { Capacitor, SystemBars } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { STORAGE_KEYS } from '../constants';
import { loadFromLocalStorage, saveToLocalStorage } from './index';
import { canVibrate, resetBars, restoreFromDevice, setBarsForSky, setHaptics, tapFirmly, touchSoftly } from './native';
import { loadReminder, notifyPrayerEnd, setReminder, syncReminder } from './reminders';
import { createInitialState } from './shrineGame';

const mockSetColor = jest.fn();
jest.mock('@capacitor/core', () => ({
  ...jest.requireActual('@capacitor/core'),
  registerPlugin: () => ({ setColor: (options: unknown) => mockSetColor(options) }),
  SystemBars: { setStyle: jest.fn() }
}));
jest.mock('@capacitor/preferences', () => ({ Preferences: { get: jest.fn(), set: jest.fn() } }));
jest.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: jest.fn(),
    requestPermissions: jest.fn(),
    schedule: jest.fn(),
    cancel: jest.fn(),
    removeDeliveredNotificationsById: jest.fn()
  }
}));

const preferences = Preferences as jest.Mocked<typeof Preferences>;
const notifications = LocalNotifications as jest.Mocked<typeof LocalNotifications>;

let device: Record<string, string>;
let isGranted: boolean;
const flush = async () => {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
};

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  device = {};
  isGranted = true;
  jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
  preferences.set.mockImplementation(async ({ key, value }) => {
    device[key] = value;
  });
  preferences.get.mockImplementation(async ({ key }) => ({ value: device[key] ?? null }));
  const permission = async () => ({ display: isGranted ? ('granted' as const) : ('denied' as const) });
  notifications.checkPermissions.mockImplementation(permission);
  notifications.requestPermissions.mockImplementation(permission);
  notifications.schedule.mockResolvedValue({ notifications: [] });
  notifications.cancel.mockResolvedValue(undefined);
  notifications.removeDeliveredNotificationsById.mockResolvedValue(undefined);
});

test('保存した記録は、画面側が消されても端末から戻る', async () => {
  saveToLocalStorage(STORAGE_KEYS.SHRINE_NAME, '杜');
  localStorage.clear();
  await restoreFromDevice();
  expect(loadFromLocalStorage(STORAGE_KEYS.SHRINE_NAME, '')).toBe('杜');
});

test('残っている記録は、端末の古い控えで上書きしない', async () => {
  localStorage.setItem(STORAGE_KEYS.SHRINE_NAME, '"新"');
  device[STORAGE_KEYS.SHRINE_NAME] = '"旧"';
  await restoreFromDevice();
  expect(localStorage.getItem(STORAGE_KEYS.SHRINE_NAME)).toBe('"新"');
  expect(device[STORAGE_KEYS.SHRINE_NAME]).toBe('"新"');
});

test('ブラウザでは端末の機能に触れない', async () => {
  jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
  saveToLocalStorage(STORAGE_KEYS.SHRINE_NAME, '杜');
  await restoreFromDevice();
  notifyPrayerEnd(Date.now() + 60000, '桜')();
  await flush();
  expect(Preferences.set).not.toHaveBeenCalled();
  expect(LocalNotifications.checkPermissions).not.toHaveBeenCalled();
});

const state = createInitialState();
const resting = { ...state, mourning: { since: Date.now(), days: 50 } as never };

test('毎日のお知らせは、許可されたときだけ予約して覚える', async () => {
  expect(await setReminder(7, state)).toBe(true);
  expect(loadReminder()).toBe(7);
  expect(LocalNotifications.schedule).toHaveBeenCalledTimes(1);

  isGranted = false;
  expect(await setReminder(18, state)).toBe(false);
  expect(loadReminder()).toBeNull();
  expect(LocalNotifications.schedule).toHaveBeenCalledTimes(1);
});

test('忌中のあいだは、時刻だけ覚えて鳴らさず、明けたら予約し直す', async () => {
  jest.useFakeTimers();
  const sync = async (next: typeof state) => {
    const stop = syncReminder(next);
    jest.runAllTimers();
    await flush();
    stop();
  };
  expect(await setReminder(7, resting)).toBe(true);
  expect(loadReminder()).toBe(7);
  await sync(resting);
  expect(LocalNotifications.schedule).not.toHaveBeenCalled();
  await sync(state);
  expect(LocalNotifications.schedule).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});

test('便りは、古い予約をすべて取り消してから、まとめて予約する。やめると残らない', async () => {
  expect(await setReminder('letters', state)).toBe(true);
  expect(loadReminder()).toBe('letters');
  const [{ notifications: letters }] = notifications.schedule.mock.calls[0] as [{ notifications: Array<{ id: number }> }];
  const canceled = (notifications.cancel.mock.calls[0]?.[0].notifications ?? []).map(({ id }) => id);
  expect(letters.length).toBeGreaterThan(3);
  expect(letters.every(({ id }) => canceled.includes(id))).toBe(true);
  expect(canceled).toContain(2);

  await setReminder(null, state);
  expect(notifications.cancel).toHaveBeenCalledTimes(2);
  expect(notifications.schedule).toHaveBeenCalledTimes(1);
  expect(loadReminder()).toBeNull();
});

test('祈りの途中でやめたら、終わりのお知らせを取り消す', async () => {
  const stop = notifyPrayerEnd(Date.now() + 60000, '桜');
  await flush();
  expect(LocalNotifications.schedule).toHaveBeenCalledTimes(1);
  stop();
  await flush();
  expect(LocalNotifications.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1 }] });
});

describe('上下の帯', () => {
  const setStyle = SystemBars.setStyle as jest.Mock;
  const use = (version: number) =>
    jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(`Mozilla/5.0 (Linux; Android 15) Chrome/${version}.0.0.0`);
  beforeEach(() => {
    setStyle.mockResolvedValue(undefined);
    mockSetColor.mockResolvedValue(undefined);
  });

  test('古い WebView では、字を白くしてから帯を夜の色に塗り、ページを移るときに戻す', async () => {
    use(133);
    setBarsForSky('night', '#0c1533');
    await flush();
    expect(mockSetColor).toHaveBeenLastCalledWith({ color: '#0c1533' });
    expect(setStyle).toHaveBeenLastCalledWith({ style: 'DARK' });
    // 字を替えると帯が元の色に戻るので、塗るのはあと
    expect(setStyle.mock.invocationCallOrder[0]).toBeLessThan(mockSetColor.mock.invocationCallOrder[0] ?? 0);
    resetBars();
    await flush();
    expect(mockSetColor).toHaveBeenLastCalledWith({ color: '#c6e8ee' });
    expect(setStyle).toHaveBeenLastCalledWith({ style: 'LIGHT' });
  });

  test('新しい WebView では、画面が帯の下まで広がるので塗らない', async () => {
    use(140);
    setBarsForSky('night', '#0c1533');
    await flush();
    expect(mockSetColor).not.toHaveBeenCalled();
    expect(setStyle).toHaveBeenLastCalledWith({ style: 'DARK' });
  });

  test('塗れなかったときは、明るい帯の上で読めるように字を濃くする', async () => {
    use(133);
    mockSetColor.mockRejectedValue(new Error('使えない'));
    setBarsForSky('night', '#0c1533');
    await flush();
    expect(setStyle).toHaveBeenLastCalledWith({ style: 'LIGHT' });
  });
});

describe('振動', () => {
  const vibrate = jest.fn();
  beforeEach(() => {
    vibrate.mockClear();
    jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    window.matchMedia = jest.fn().mockReturnValue({ matches: true });
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: true }, configurable: true });
    setHaptics(true);
  });

  test('できるブラウザでは軽く震え、設定で切れる', () => {
    expect(canVibrate()).toBe(true);
    tapFirmly();
    expect(vibrate).toHaveBeenCalledTimes(1);
    setHaptics(false);
    tapFirmly();
    touchSoftly();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  test('まだ画面に触れていないときは震えない', () => {
    Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: false }, configurable: true });
    touchSoftly();
    expect(vibrate).not.toHaveBeenCalled();
  });
});
