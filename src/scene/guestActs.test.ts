import { GUESTS } from '../constants/guests';
import { chooseAct, getActSeconds, getHabit, POSE_KEYS, poseAt } from './guestActs';

test('どのしぐさも、いつもの姿から始まり、途切れずに動いて、いつもの姿へ戻る', () => {
  const acts = new Set(GUESTS.flatMap(({ id }) => {
    const { sign, others, fond } = getHabit(id);
    return [sign, fond, ...others];
  }));
  acts.forEach(act => {
    const seconds = getActSeconds(act);
    const [first, last] = [poseAt(act, 0.001), poseAt(act, seconds - 0.001)];
    POSE_KEYS.forEach(key => {
      expect(Math.abs(first[key])).toBeLessThan(0.02);
      expect(Math.abs(last[key])).toBeLessThan(0.02);
    });
  });
});

test('好きなもののそばでは、とっておきが順番に入る', () => {
  const seen = (isFond: boolean) => new Set(Array.from({ length: 8 }, (_, i) => chooseAct('guest-crane', i * 9 + 3, isFond).act));
  expect(seen(false).has('dance')).toBe(false);
  expect(seen(true).has('dance')).toBe(true);
});
