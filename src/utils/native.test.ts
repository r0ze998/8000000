import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { STORAGE_KEYS } from '../constants';
import { loadFromLocalStorage, saveToLocalStorage } from './index';
import { canVibrate, restoreFromDevice, setHaptics, tapFirmly, touchSoftly } from './native';
import { loadReminderHour, notifyPrayerEnd, setReminderHour, syncReminder } from './reminders';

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

test('毎日のお知らせは、許可されたときだけ予約して覚える', async () => {
  expect(await setReminderHour(7, false)).toBe(true);
  expect(loadReminderHour()).toBe(7);
  expect(LocalNotifications.schedule).toHaveBeenCalledTimes(1);

  isGranted = false;
  expect(await setReminderHour(18, false)).toBe(false);
  expect(loadReminderHour()).toBeNull();
  expect(LocalNotifications.schedule).toHaveBeenCalledTimes(1);
});

test('忌中のあいだは、時刻だけ覚えて鳴らさず、明けたら予約し直す', async () => {
  expect(await setReminderHour(7, true)).toBe(true);
  expect(loadReminderHour()).toBe(7);
  expect(LocalNotifications.schedule).not.toHaveBeenCalled();
  syncReminder(true);
  await flush();
  expect(LocalNotifications.schedule).not.toHaveBeenCalled();
  syncReminder(false);
  await flush();
  expect(LocalNotifications.schedule).toHaveBeenCalledTimes(1);
});

test('祈りの途中でやめたら、終わりのお知らせを取り消す', async () => {
  const stop = notifyPrayerEnd(Date.now() + 60000, '桜');
  await flush();
  expect(LocalNotifications.schedule).toHaveBeenCalledTimes(1);
  stop();
  await flush();
  expect(LocalNotifications.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1 }] });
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
