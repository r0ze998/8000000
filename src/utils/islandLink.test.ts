import { TextEncoder } from 'util';
import { deflateSync, strToU8 } from 'fflate';
import { toStarter } from '../constants/avatar';
import { GameState, PartId, PlacedPart } from '../types';
import { decodeIsland, encodeIsland, pickIsland, toIslandUrl } from './islandLink';
import { createInitialState } from './shrineGame';

const COPY = 'yashiro-Q218813' as PartId;
const at = (x: number, y: number, partId: PartId): PlacedPart => ({ x, y, partId, rotation: ((x + y + 20) % 4) as PlacedPart['rotation'] });
const state: GameState = {
  ...createInitialState(),
  culturalCapital: 9999,
  placed: [at(1, 0, 'pine-1'), at(-7, 7, 'path-1'), at(0, 1, 'path-1'), at(3, -2, COPY)],
  avatar: toStarter('fox'),
  prayers: [{ id: 'p', prayerType: 'gratitude', duration: 60, timestamp: 1e12, word: 'ひみつの言葉' } as never],
  treeNames: { 'pine-1': 'ひみつの木' } as never
};
const hidden = { withCopies: false, withName: false };
const pack = (value: unknown) =>
  `1.${Buffer.from(deflateSync(strToU8(JSON.stringify(value)))).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;

beforeAll(() => {
  global.TextEncoder = global.TextEncoder ?? TextEncoder;
});

test('書いて読むと、同じ島に戻る', () => {
  const island = pickIsland(state, '杉並の杜', { withCopies: true, withName: true });
  const read = decodeIsland(`#${encodeIsland(island)}`);
  const sort = (items: PlacedPart[] = []) => [...items].sort((a, b) => a.x - b.x || a.y - b.y);
  expect({ ...read, placed: sort(read?.placed) }).toEqual({ ...island, placed: sort(island.placed) });
});

test('はじめは、名前も、行った神社の写しも入らない。記録と言葉は、選んでも入らない', () => {
  const plain = pickIsland(state, '杉並の杜', hidden);
  expect(plain.name).toBeNull();
  expect(plain.placed.map(({ partId }) => partId)).not.toContain(COPY);
  const full = pickIsland(state, '杉並の杜', { withCopies: true, withName: true });
  expect(Object.keys(full).sort()).toEqual(['avatar', 'name', 'placed', 'radius']);
  expect(JSON.stringify(full)).not.toMatch(/ひみつ|1000000000000/);
});

test('いちばん広い境内を埋めても、送れる長さに収まる', () => {
  const placed: PlacedPart[] = [];
  const kinds: PartId[] = ['path-1', 'pine-1', 'maple-1', 'lantern-stone', 'gravel-1', 'flower-1', 'rock-1', 'cedar-1'];
  for (let x = -7; x <= 7; x += 1) for (let y = -7; y <= 7; y += 1) if (x || y) placed.push(at(x, y, kinds[(x * 5 + y * 3 + 90) % 8] as PartId));
  expect(toIslandUrl(pickIsland({ ...state, placed }, '', hidden)).length).toBeLessThan(2000);
});

test('壊れたリンク、作られた形、大きすぎるリンクは開かない', () => {
  const good = [2, { 'path-1': '230' }, null, null];
  expect(decodeIsland(pack(good))).not.toBeNull();
  const bad: unknown[] = [
    [99, {}, null, null],
    [2, null, null, null],
    [2, { 'path-1': '990' }, null, null],
    [2, { 'path-1': '220' }, null, null],
    [2, { 'path-1': '239' }, null, null],
    [2, { 'path-1': '23' }, null, null],
    [2, { 'path-1': '230230' }, null, null],
    [2, { nothing: '230' }, null, null],
    [2, {}, 'avatar-body-x', null],
    [2, {}, null, 'あ'.repeat(21)],
    [2, {}, null, { html: '<b>' }],
    [2, {}, null, 'x'.repeat(200000)]
  ];
  bad.forEach(value => expect(decodeIsland(pack(value))).toBeNull());
  const link = encodeIsland(pickIsland(state, '', hidden));
  ['', '#', '2.abc', '1.', '1.%%%', link.slice(0, link.length - 12), `1.${'A'.repeat(9000)}`].forEach(text => expect(decodeIsland(text)).toBeNull());
});
