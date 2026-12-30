// 位置と距離

import { Geolocation } from '@capacitor/geolocation';
import { ArrivalReading } from '../types/ledger';
import { isNative } from './native';

export interface UserLocation {
  lat: number;
  lng: number;
  /** 誤差の半径 (m) */
  accuracy: number;
}

const EARTH_RADIUS = 6371000;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** 2点の距離 (m) */
export const getDistance = (
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number => {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h));
};

// 地図上の点は社殿の付近なので、広い境内と位置の誤差を見込む
const PRECINCT_RADIUS = 300;
const MAX_ALLOWANCE = 200;
/** これより誤差が大きいと、着いたかどうかを判断できない */
const MAX_ACCURACY = 500;

/** 大きな神社の境内にある社。1か所に立ったまま、いくつも記録できないようにする */
const INNER = { radius: 100, allowance: 50, accuracy: 200 };

export type ArrivalCheck = 'arrived' | 'far' | 'unclear';

export const checkArrival = (
  location: UserLocation,
  shrine: { lat: number; lng: number },
  isInner = false
): ArrivalCheck => {
  const { radius, allowance, accuracy } = isInner ? INNER : { radius: PRECINCT_RADIUS, allowance: MAX_ALLOWANCE, accuracy: MAX_ACCURACY };
  if (location.accuracy > accuracy) return 'unclear';
  const reach = radius + Math.min(location.accuracy, allowance);
  return getDistance(location, shrine) <= reach ? 'arrived' : 'far';
};

/** 台帳に残す分だけを取り出す。今の位置は、ここで捨てる */
export const readArrival = (location: UserLocation, shrine: { lat: number; lng: number }): ArrivalReading => ({
  distanceM: Math.round(getDistance(location, shrine)),
  accuracyM: Math.round(location.accuracy)
});

const OPTIONS = { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 };
/** 近くを探すときは、少し前の位置でも足りるので、早く返るほうを選ぶ */
const NEARBY_OPTIONS = { enableHighAccuracy: true, timeout: 10000, maximumAge: 5 * 60 * 1000 };
const NOT_FOUND = '現在地を取得できませんでした。空の見える場所でもう一度お試しください';

/** 端末の機能が返す、失敗の理由の番号 */
const NATIVE_ERRORS: Record<string, string> = {
  'OS-PLUG-GLOC-0003': '位置情報が許可されていません。端末の設定で、このアプリに許可すると使えます',
  'OS-PLUG-GLOC-0007': '端末の位置情報がオフになっています。設定でオンにすると使えます',
  'OS-PLUG-GLOC-0009': '端末の位置情報がオフになっています。設定でオンにすると使えます'
};

const requestNativeLocation = async (options: PositionOptions): Promise<UserLocation> => {
  try {
    const { coords } = await Geolocation.getCurrentPosition(options);
    return { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
  } catch (error) {
    throw new Error(NATIVE_ERRORS[(error as { code?: string }).code ?? ''] ?? NOT_FOUND);
  }
};

/** 今の位置を1度だけ調べる。失敗の理由は、そのまま画面に出せる文で返す */
export const requestLocation = (options: PositionOptions = OPTIONS): Promise<UserLocation> => {
  if (isNative()) return requestNativeLocation(options);
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('この端末では現在地を使えません'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      error =>
        reject(
          new Error(
            error.code === error.PERMISSION_DENIED
              ? '位置情報が許可されていません。ブラウザの設定で許可すると使えます'
              : NOT_FOUND
          )
        ),
      options
    );
  });
};

/** おおよその位置だけの許可は coarse。1度でも断られていたら denied */
type Permission = 'granted' | 'coarse' | 'prompt' | 'denied';

const toPermission = ({ location, coarseLocation }: { location: string; coarseLocation: string }): Permission => {
  if (location === 'granted') return 'granted';
  if (coarseLocation === 'granted') return 'coarse';
  return location === 'prompt' ? 'prompt' : 'denied';
};

/** 端末の位置情報がオフのときは、確かめるだけで失敗が返る */
const readPermission = async (): Promise<Permission> => {
  try {
    if (isNative()) return toPermission(await Geolocation.checkPermissions());
    return (await navigator.permissions.query({ name: 'geolocation' })).state;
  } catch {
    return 'denied';
  }
};

/**
 * 地図を開いたときに、今の位置を静かに調べる。分からなければ null。
 * まだ聞いていなければ許可を求めるが、1度断った人には、もう自分からは聞かない
 */
export const locateQuietly = async (canAsk: boolean): Promise<UserLocation | null> => {
  let permission = await readPermission();
  if (permission === 'prompt' && !canAsk) return null;
  try {
    if (permission === 'prompt' && isNative()) {
      permission = toPermission(await Geolocation.requestPermissions({ permissions: ['location'] }));
    }
    if (permission === 'denied') return null;
    // おおよその位置だけを許した人に精密な位置を求めると、開くたびに許可の画面が出てしまう
    return await requestLocation({ ...NEARBY_OPTIONS, enableHighAccuracy: permission !== 'coarse' });
  } catch {
    return null;
  }
};

/** 「近くの神社」を押したとき。断られたら、理由を返す */
export const locateNow = async (): Promise<UserLocation> =>
  requestLocation({ ...OPTIONS, enableHighAccuracy: (await readPermission()) !== 'coarse' });
