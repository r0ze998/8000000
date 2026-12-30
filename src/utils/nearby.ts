// 地図をどこから開くか。画面にも端末にも依存しない

import { Shrine, Ujigami, VisitRecord } from '../types';
import { getDistance } from './geoUtils';

/** 地図に収める範囲。中心と、そこから端までの幅（度） */
export interface MapArea {
  lat: number;
  lng: number;
  latSpan: number;
  lngSpan: number;
}

interface Point {
  lat: number;
  lng: number;
}

const COUNT = 5;
/** これより遠い社は、いちばん近い1社でないかぎり、入れるために地図を広げない (m) */
const REACH = 12000;
/** いちばん近い社がこれより遠ければ、近くに神社は無いとみなす (m) */
const LIMIT = 100000;

/** 近い社がいくつか入る範囲。近くに1社も無ければ null */
export const getNearbyArea = (from: Point, shrines: Shrine[]): MapArea | null => {
  const near = shrines
    .map(({ location }) => ({ location, distance: getDistance(from, location) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, COUNT)
    .filter(({ distance }, index) => distance <= (index === 0 ? LIMIT : REACH));
  if (!near.length) return null;
  return {
    lat: from.lat,
    lng: from.lng,
    latSpan: Math.max(...near.map(({ location }) => Math.abs(location.lat - from.lat))),
    lngSpan: Math.max(...near.map(({ location }) => Math.abs(location.lng - from.lng)))
  };
};

/** 今いる場所が分からないときに開く社。最後に参拝した社、無ければ氏神さま */
export const findHomeShrine = (visits: VisitRecord[], ujigami: Ujigami | null, shrines: Shrine[]): Shrine | null => {
  const byId = new Map(shrines.map(shrine => [shrine.id, shrine]));
  // いまの一覧から外れた社は、飛ばして前の参拝を見る
  const ids = [...visits].sort((a, b) => b.timestamp - a.timestamp).map(({ shrineId }) => shrineId);
  if (ujigami) ids.push(ujigami.shrineId);
  const id = ids.find(item => byId.has(item));
  return id === undefined ? null : byId.get(id) ?? null;
};
