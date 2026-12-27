// 自分で地図に加えた神社が本当にあるかを、国土地理院の地図にある神社の印（⛩）で確かめる

import { VectorTile } from '@mapbox/vector-tile';
import Protobuf from 'pbf';
import { Shrine } from '../types';
import { getDistance } from './geoUtils';

export interface Place {
  lat: number;
  lng: number;
}

// 国土地理院ベクトルタイル提供実験。印だけを読む
const TILE_URL = 'https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap';
/** 1枚が1km四方ほど。神社の印は、これより細かい段と同じだけ載っている */
const ZOOM = 15;
const SHRINE_CODE = 3231;
const TIMEOUT_MS = 12000;

/** これより近い印を、その神社のものとみなす (m) */
export const MARK_REACH = 100;
/** 地図に載っている神社の位置と、印とのずれ (m) */
const OWNER_REACH = 150;
/** 前に確かめた印と同じとみなす近さ (m) */
const SAME_MARK = 20;
/** 持ち主を見分けるために、少し広く読む (m) */
const READ_RADIUS = MARK_REACH + OWNER_REACH;

const toTile = ({ lat, lng }: Place) => {
  const count = 2 ** ZOOM;
  const angle = (lat * Math.PI) / 180;
  return {
    x: Math.floor(((lng + 180) / 360) * count),
    y: Math.floor(((1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2) * count)
  };
};

/** その場所のまわりを覆う地図の番号。多くて4枚 */
export const listTiles = ({ lat, lng }: Place): Array<{ x: number; y: number }> => {
  const dLat = READ_RADIUS / 111000;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  const from = toTile({ lat: lat + dLat, lng: lng - dLng });
  const to = toTile({ lat: lat - dLat, lng: lng + dLng });
  const tiles = [];
  for (let x = from.x; x <= to.x; x += 1) for (let y = from.y; y <= to.y; y += 1) tiles.push({ x, y });
  return tiles;
};

export const readMarks = (data: ArrayBuffer | Uint8Array, x: number, y: number): Place[] => {
  const layer = new VectorTile(new Protobuf(data)).layers.symbol;
  const marks: Place[] = [];
  for (let i = 0; layer && i < layer.length; i += 1) {
    const feature = layer.feature(i);
    if (Number(feature.properties.ftCode) !== SHRINE_CODE) continue;
    const { geometry } = feature.toGeoJSON(x, y, ZOOM);
    if (geometry.type !== 'Point') continue;
    const [lng, lat] = geometry.coordinates as [number, number];
    marks.push({ lat, lng });
  }
  return marks;
};

/** まわりの神社の印。通信できないか、読めなければ null */
export const fetchMarks = async (place: Place): Promise<Place[] | null> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const found = await Promise.all(
      listTiles(place).map(async ({ x, y }) => {
        const response = await fetch(`${TILE_URL}/${ZOOM}/${x}/${y}.pbf`, { signal: controller.signal, referrerPolicy: 'no-referrer' });
        // 海の上など、地図の無いところ
        if (response.status === 404) return [];
        if (!response.ok) throw new Error(`神社の印: ${response.status}`);
        return readMarks(await response.arrayBuffer(), x, y);
      })
    );
    return found.flat();
  } catch (error) {
    console.error('神社の印を確かめられませんでした:', error);
    return null;
  } finally {
    clearTimeout(timer);
  }
};

export type Verdict =
  /** もう地図にある神社の場所だった */
  | { kind: 'known'; shrine: Shrine }
  /** まだ誰のものでもない印があった */
  | { kind: 'found'; mark: Place }
  | { kind: 'none' }
  /** いまは確かめられない */
  | { kind: 'waiting' };

const findNearest = <T>(items: T[], from: Place, toPlace: (item: T) => Place, reach: number): T | undefined => {
  let nearest: T | undefined;
  let best = reach;
  items.forEach(item => {
    const distance = getDistance(from, toPlace(item));
    if (distance > best) return;
    best = distance;
    nearest = item;
  });
  return nearest;
};

/** 地図に載っている神社と、自分で加えた神社のうち、その印の持ち主 */
const findOwner = (mark: Place, marks: Place[], shrines: Shrine[]): Shrine | undefined =>
  shrines.find(({ isCustom, check, location }) => {
    if (isCustom) return check !== 'none' && check !== 'waiting' && getDistance(mark, location) <= (check === 'found' ? SAME_MARK : MARK_REACH);
    // 隣り合う社を取り違えないよう、いちばん近い印だけをその神社のものにする
    return findNearest(marks, location, item => item, OWNER_REACH) === mark;
  });

/** marks が null なら、印を読めなかった */
export const judgePlace = (place: Place, marks: Place[] | null, shrines: Shrine[]): Verdict => {
  const near = shrines.filter(({ location }) => Math.abs(location.lat - place.lat) < 0.01 && Math.abs(location.lng - place.lng) < 0.02);
  const mark = marks && findNearest(marks, place, item => item, MARK_REACH);
  if (mark) {
    const owner = findOwner(mark, marks, near);
    return owner ? { kind: 'known', shrine: owner } : { kind: 'found', mark };
  }
  const shrine = findNearest(near, place, item => item.location, MARK_REACH);
  if (shrine) return { kind: 'known', shrine };
  return { kind: marks ? 'none' : 'waiting' };
};

/** もう加えた神社を、あらためて確かめる。自分自身は比べる相手に入れない */
export const recheckShrine = async (shrine: Shrine, shrines: Shrine[]): Promise<Verdict> =>
  judgePlace(shrine.location, await fetchMarks(shrine.location), shrines.filter(({ id }) => id !== shrine.id));
