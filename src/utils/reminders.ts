// 端末の中だけで鳴らすお知らせ。外のサーバーは使わない

import { LocalNotifications } from '@capacitor/local-notifications';
import { STORAGE_KEYS } from '../constants';
import { GameState } from '../types';
import { loadFromLocalStorage, saveToLocalStorage } from './index';
import { listLetters, MAX_LETTERS } from './letters';
import { isMourning } from './mourning';
import { isNative, quietly } from './native';

const PRAYER_END_ID = 1;
const DAILY_ID = 2;
/** 便りは、ここから順に番号をつける */
const LETTER_ID = 100;
// 画面を開いたまま終えたときは、鳴る前に取り消せるよう少し遅らせる
const PRAYER_END_DELAY = 3000;

export const REMINDER_HOURS = [7, 12, 18, 21];

/** 境内が変わった日だけか、毎日の時刻。null は出さない */
export type Reminder = 'letters' | number | null;

export const loadReminder = (): Reminder => {
  const value = loadFromLocalStorage<Reminder>(STORAGE_KEYS.REMINDER, null);
  return value === 'letters' || (typeof value === 'number' && REMINDER_HOURS.includes(value)) ? value : null;
};

const isAllowed = async () => (await LocalNotifications.checkPermissions()).display === 'granted';

const cancel = (...ids: number[]) => LocalNotifications.cancel({ notifications: ids.map(id => ({ id })) });

const cancelReminders = () => cancel(DAILY_ID, ...Array.from({ length: MAX_LETTERS }, (_, i) => LETTER_ID + i));

const scheduleDaily = (hour: number) =>
  LocalNotifications.schedule({
    notifications: [
      {
        id: DAILY_ID,
        title: '今日の境内',
        body: '1分だけ、手を合わせてみませんか',
        // 正確さを求めると、端末の設定画面へ移らされることがある
        isExactNotification: false,
        schedule: { on: { hour, minute: 0 }, allowWhileIdle: true }
      }
    ]
  });

const scheduleLetters = async (state: GameState) => {
  const letters = listLetters(state, Date.now());
  if (!letters.length) return;
  await LocalNotifications.schedule({
    notifications: letters.map(({ at, title, body }, i) => ({
      id: LETTER_ID + i,
      title,
      body,
      isExactNotification: false,
      schedule: { at: new Date(at), allowWhileIdle: true }
    }))
  });
};

/** 予約し直す。忌中のあいだは、毎日のお知らせを休む。便りは、忌中の日だけを抜いて先まで決めておく */
const schedule = async (reminder: Reminder, state: GameState) => {
  await cancelReminders();
  if (reminder === 'letters') await scheduleLetters(state);
  else if (reminder !== null && !isMourning(state, Date.now())) await scheduleDaily(reminder);
};

/** 前の予約が終わってから次を始める。取り消しと予約が入れ違わないように */
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
  const next = last.then(task, task);
  last = next.catch(() => undefined);
  return next;
};

/** 知らせ方を決める。null でやめる。通知が許可されていなければ false */
export const setReminder = async (reminder: Reminder, state: GameState): Promise<boolean> => {
  const isAllowedNow = reminder === null || (await LocalNotifications.requestPermissions()).display === 'granted';
  const next = isAllowedNow ? reminder : null;
  await inTurn(() => schedule(next, state));
  saveToLocalStorage(STORAGE_KEYS.REMINDER, next);
  return isAllowedNow;
};

const SYNC_DELAY = 2500;

/** 境内が変わるたびに、先の便りを書き直す。アプリを離れるときは待たない。戻り値で取り消す */
export const syncReminder = (state: GameState): (() => void) => {
  if (!isNative() || loadReminder() === null) return () => undefined;
  let isDone = false;
  const sync = () => {
    if (isDone) return;
    isDone = true;
    const reminder = loadReminder();
    if (reminder !== null) quietly(inTurn(async () => ((await isAllowed()) ? schedule(reminder, state) : undefined)));
  };
  const timer = setTimeout(sync, SYNC_DELAY);
  const handleLeave = () => {
    if (document.hidden) sync();
  };
  document.addEventListener('visibilitychange', handleLeave);
  return () => {
    isDone = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', handleLeave);
  };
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
