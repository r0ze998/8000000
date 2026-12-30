import { Geolocation } from '@capacitor/geolocation';
import { checkArrival, getDistance, locateNow, locateQuietly, requestLocation } from './geoUtils';
import { isNative } from './native';

jest.mock('./native', () => ({ isNative: jest.fn() }));
jest.mock('@capacitor/geolocation', () => ({
  Geolocation: { checkPermissions: jest.fn(), requestPermissions: jest.fn(), getCurrentPosition: jest.fn() }
}));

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

describe('地図を開いたときに、今の位置を調べる', () => {
  const { checkPermissions, requestPermissions, getCurrentPosition } = jest.mocked(Geolocation);
  const allow = (location: string, coarseLocation = location) => ({ location, coarseLocation } as never);

  beforeEach(() => {
    jest.mocked(isNative).mockReturnValue(true);
    getCurrentPosition.mockResolvedValue({ coords: { latitude: 35, longitude: 135, accuracy: 20 } } as never);
  });

  test('許可済みなら、聞かずに調べる', async () => {
    checkPermissions.mockResolvedValue(allow('granted'));
    expect(await locateQuietly(true)).toEqual({ lat: 35, lng: 135, accuracy: 20 });
    expect(requestPermissions).not.toHaveBeenCalled();
  });

  test('まだ聞いていなければ許可を求め、断られたら調べない', async () => {
    checkPermissions.mockResolvedValue(allow('prompt'));
    requestPermissions.mockResolvedValue(allow('granted'));
    expect(await locateQuietly(true)).not.toBeNull();
    requestPermissions.mockResolvedValue(allow('denied'));
    expect(await locateQuietly(true)).toBeNull();
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
  });

  test('聞かないと決めた開き方では、許可を求めない', async () => {
    checkPermissions.mockResolvedValue(allow('prompt'));
    expect(await locateQuietly(false)).toBeNull();
    expect(requestPermissions).not.toHaveBeenCalled();
  });

  test.each(['prompt-with-rationale', 'denied'])('1度断った人には、もう自分からは聞かない（%s）', async state => {
    checkPermissions.mockResolvedValue(allow(state));
    expect(await locateQuietly(true)).toBeNull();
    expect(requestPermissions).not.toHaveBeenCalled();
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  test('おおよその位置だけを許した人には、精密な位置を求めない', async () => {
    checkPermissions.mockResolvedValue(allow('prompt-with-rationale', 'granted'));
    await locateQuietly(true);
    await locateNow();
    expect(getCurrentPosition.mock.calls.map(([options]) => options?.enableHighAccuracy)).toEqual([false, false]);
  });

  test('端末の位置情報がオフでも、位置が取れなくても、静かに諦める', async () => {
    checkPermissions.mockRejectedValue({ code: 'OS-PLUG-GLOC-0007' });
    expect(await locateQuietly(true)).toBeNull();
    checkPermissions.mockResolvedValue(allow('granted'));
    getCurrentPosition.mockRejectedValue({ code: 'OS-PLUG-GLOC-0002' });
    expect(await locateQuietly(true)).toBeNull();
  });

  test('着いたかを確かめるときは、前の位置を使わず、精密に測り直す', async () => {
    await requestLocation();
    expect(getCurrentPosition).toHaveBeenCalledWith(expect.objectContaining({ maximumAge: 0, enableHighAccuracy: true }));
  });
});
