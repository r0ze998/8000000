import { Shrine, Ujigami, VisitRecord } from '../types';
import { findHomeShrine, getNearbyArea } from './nearby';

const here = { lat: 35, lng: 135 };
/** 北へ km だけ離れた社 */
const north = (km: number): Shrine => ({
  id: `n${km}`,
  name: `北${km}`,
  location: { lat: here.lat + km / 111.195, lng: here.lng, address: '' }
});
const spanKm = (shrines: Shrine[]) => {
  const area = getNearbyArea(here, shrines);
  return area && Math.round(area.latSpan * 111.195 * 10) / 10;
};
const visit = (shrineId: string, timestamp: number) => ({ shrineId, timestamp } as VisitRecord);

test('近い5社が入る広さにする', () => {
  expect(spanKm([3, 0.2, 0.5, 9, 1, 0.8, 2].map(north))).toBe(2);
});

test('社の少ない土地では、いちばん近い社までは広げる', () => {
  expect(spanKm([4, 30, 50].map(north))).toBe(4);
  expect(spanKm([30, 50, 60].map(north))).toBe(30);
});

test('近くに神社が無ければ、寄らない', () => {
  expect(spanKm([101, 300].map(north))).toBeNull();
  expect(getNearbyArea(here, [])).toBeNull();
});

test('中心は、今いる場所のまま', () => {
  expect(getNearbyArea(here, [north(1)])).toMatchObject(here);
});

test('位置が分からなければ、最後に参拝した社、氏神さまの順に選ぶ', () => {
  const list = [1, 2, 3].map(north);
  const ujigami = { shrineId: 'n3' } as Ujigami;
  expect(findHomeShrine([visit('n2', 20), visit('n1', 10)], ujigami, list)?.id).toBe('n2');
  expect(findHomeShrine([visit('gone', 30), visit('n1', 10)], ujigami, list)?.id).toBe('n1');
  expect(findHomeShrine([], ujigami, list)?.id).toBe('n3');
  expect(findHomeShrine([], null, list)).toBeNull();
});
