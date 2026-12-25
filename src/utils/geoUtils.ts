// 位置と距離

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

export type ArrivalCheck = 'arrived' | 'far' | 'unclear';

export const checkArrival = (
  location: UserLocation,
  shrine: { lat: number; lng: number }
): ArrivalCheck => {
  if (location.accuracy > MAX_ACCURACY) return 'unclear';
  const reach = PRECINCT_RADIUS + Math.min(location.accuracy, MAX_ALLOWANCE);
  return getDistance(location, shrine) <= reach ? 'arrived' : 'far';
};

/** 今の位置を1度だけ調べる。失敗の理由は、そのまま画面に出せる文で返す */
export const requestLocation = (): Promise<UserLocation> =>
  new Promise((resolve, reject) => {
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
              : '現在地を取得できませんでした。空の見える場所でもう一度お試しください'
          )
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
