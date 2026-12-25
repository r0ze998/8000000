import { checkArrival, getDistance } from './geoUtils';

const meiji = { lat: 35.6764, lng: 139.6993 };
/** 北へ meters だけ離れた位置 */
const north = (meters: number, accuracy: number) => ({
  lat: meiji.lat + meters / 111195,
  lng: meiji.lng,
  accuracy
});

test('2点の距離を測る', () => {
  expect(getDistance(meiji, meiji)).toBe(0);
  expect(getDistance(meiji, north(1000, 0))).toBeCloseTo(1000, 0);
  // 明治神宮から伏見稲荷大社まで、およそ 367km
  const km = getDistance(meiji, { lat: 34.9671, lng: 135.7727 }) / 1000;
  expect(km).toBeGreaterThan(360);
  expect(km).toBeLessThan(375);
});

test('着いたかどうかは、位置の誤差を見込んで判断する', () => {
  expect(checkArrival(north(290, 10), meiji)).toBe('arrived');
  expect(checkArrival(north(350, 10), meiji)).toBe('far');
  expect(checkArrival(north(350, 100), meiji)).toBe('arrived');
  expect(checkArrival(north(550, 400), meiji)).toBe('far');
  expect(checkArrival(north(0, 501), meiji)).toBe('unclear');
});
