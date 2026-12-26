// 端末の中だけで鳴らすお知らせ。外のサーバーは使わない

import { LocalNotifications } from '@capacitor/local-notifications';
import { STORAGE_KEYS } from '../constants';
import { loadFromLocalStorage, saveToLocalStorage } from './index';
import { isNative, quietly } from './native';

const PRAYER_END_ID = 1;
const DAILY_ID = 2;
// 画面を開いたまま終えたときは、鳴る前に取り消せるよう少し遅らせる
const PRAYER_END_DELAY = 3000;

export const REMINDER_HOURS = [7, 12, 18, 21];

export const loadReminderHour = (): number | null => {
  const hour = loadFromLocalStorage<number | null>(STORAGE_KEYS.REMINDER, null);
  return hour !== null && REMINDER_HOURS.includes(hour) ? hour : null;
};

const isAllowed = async () => (await LocalNotifications.checkPermissions()).display === 'granted';

const cancel = (id: number) => LocalNotifications.cancel({ notifications: [{ id }] });

const scheduleDaily = (hour: number) =>
  LocalNotifications.schedule({
    notifications: [
      {
        id: DAILY_ID,
        title: '祈りの時間です',
        body: '1分だけ、手を合わせてみませんか',
        // 正確さを求めると、端末の設定画面へ移らされることがある
        isExactNotification: false,
        schedule: { on: { hour, minute: 0 }, allowWhileIdle: true }
      }
    ]
  });

/** 毎日の時刻を決める。null でやめる。通知が許可されていなければ false。isResting なら覚えるだけで、まだ鳴らさない */
export const setReminderHour = async (hour: number | null, isResting: boolean): Promise<boolean> => {
  await cancel(DAILY_ID);
  if (hour !== null) {
    if ((await LocalNotifications.requestPermissions()).display !== 'granted') {
      saveToLocalStorage(STORAGE_KEYS.REMINDER, null);
      return false;
    }
    if (!isResting) await scheduleDaily(hour);
  }
  saveToLocalStorage(STORAGE_KEYS.REMINDER, hour);
  return true;
};

/** 端末を替えたあとなど、設定だけが残っているときに予約し直す。忌中のあいだは止める */
export const syncReminder = (isResting: boolean): void => {
  const hour = loadReminderHour();
  if (!isNative() || hour === null) return;
  if (isResting) {
    quietly(cancel(DAILY_ID));
    return;
  }
  quietly(isAllowed().then(allowed => (allowed ? scheduleDaily(hour) : undefined)));
};

/** 祈りの途中で画面を離れても、終わりが分かるようにする。許可されているときだけ */
export const notifyPrayerEnd = (endsAt: number, partName: string): (() => void) => {
  if (!isNative()) return () => undefined;
  let isOver = false;
  const task = isAllowed().then(async allowed => {
    if (!allowed || isOver || endsAt <= Date.now()) return;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: PRAYER_END_ID,
          title: '祈りを終えました',
          body: `${partName}が育っています。開いて受け取ってください`,
          isExactNotification: false,
          schedule: { at: new Date(endsAt + PRAYER_END_DELAY), allowWhileIdle: true }
        }
      ]
    });
  });
  quietly(task);
  return () => {
    isOver = true;
    quietly(
      task.then(async () => {
        await cancel(PRAYER_END_ID);
        await LocalNotifications.removeDeliveredNotificationsById({ ids: [PRAYER_END_ID] });
      })
    );
  };
};
