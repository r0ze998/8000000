import Protobuf from 'pbf';
import { GameState, Shrine } from '../types';
import { parseGameState } from './gameStorage';
import { fetchMarks, judgePlace, listTiles, Place, readMarks } from './marks';
import { checkShrine, countGoen, countRewardedShrines, createInitialState, getLandStage, recordVisit, settleVisits } from './shrineGame';
import { listGrantedWear } from './wear';

const HERE: Place = { lat: 35.001, lng: 139.001 };
/** 北へ meters だけ離れた場所 */
const north = (meters: number, from: Place = HERE): Place => ({ lat: from.lat + meters / 111195, lng: from.lng });
const known = (id: string, location: Place): Shrine => ({ id, name: `神社${id}`, location: { ...location, address: '東京都' } });
const own = (id: string, location: Place, check?: Shrine['check']): Shrine => ({ ...known(id, location), isCustom: true, ...(check && { check }) });

const write = (pbf: Protobuf, tag: number, fill: (inner: Protobuf) => void) =>
  pbf.writeMessage(tag, (_: null, inner?: Protobuf) => inner && fill(inner), null);

/** 点が1つずつの、小さな地図を作る */
const toTile = (points: Array<{ code: number; x: number; y: number }>): Uint8Array => {
  const zigzag = (value: number) => (value << 1) ^ (value >> 31);
  const pbf = new Protobuf();
  write(pbf, 3, layer => {
    layer.writeVarintField(15, 2);
    layer.writeStringField(1, 'symbol');
    points.forEach(({ x, y }, i) =>
      write(layer, 2, feature => {
        feature.writePackedVarint(2, [0, i]);
        feature.writeVarintField(3, 1);
        feature.writePackedVarint(4, [9, zigzag(x), zigzag(y)]);
      })
    );
    layer.writeStringField(3, 'ftCode');
    points.forEach(({ code }) => write(layer, 4, value => value.writeVarintField(4, code)));
    layer.writeVarintField(5, 4096);
  });
  return pbf.finish();
};

describe('神社の印を読む', () => {
  test('神社の印だけを取り出し、寺は数えない', () => {
    const { x, y } = listTiles(HERE)[0] as { x: number; y: number };
    const marks = readMarks(toTile([{ code: 3231, x: 2048, y: 2048 }, { code: 3232, x: 100, y: 100 }]), x, y);
    expect(marks).toHaveLength(1);
    expect(Math.abs((marks[0] as Place).lat - HERE.lat)).toBeLessThan(0.02);
  });

  test('まわりを覆う地図は、多くて4枚', () => {
    for (let i = 0; i < 40; i += 1) {
      const count = listTiles({ lat: 26 + i * 0.4917, lng: 128 + i * 0.4391 }).length;
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThanOrEqual(4);
    }
  });

  test('つながらなければ null、地図の無い海の上は印が無いことにする', async () => {
    const { fetch } = global;
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    expect(await fetchMarks(HERE)).toBeNull();
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 });
    expect(await fetchMarks(HERE)).toBeNull();
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404 });
    expect(await fetchMarks(HERE)).toEqual([]);
    global.fetch = fetch;
    quiet.mockRestore();
  });
});

describe('神社があるかを見分ける', () => {
  test('100m以内の印だけを認める', () => {
    expect(judgePlace(HERE, [north(90)], [])).toEqual({ kind: 'found', mark: north(90) });
    expect(judgePlace(HERE, [north(110)], [])).toEqual({ kind: 'none' });
    expect(judgePlace(HERE, null, [])).toEqual({ kind: 'waiting' });
  });

  test('地図に載っている神社の印なら、その神社へ案内する', () => {
    const shrine = known('a', north(-60));
    expect(judgePlace(HERE, [north(50)], [shrine])).toEqual({ kind: 'known', shrine });
    // 印が無くても、電波が無くても、すぐそばにあれば案内する
    expect(judgePlace(HERE, [], [shrine])).toEqual({ kind: 'known', shrine });
    expect(judgePlace(HERE, null, [shrine])).toEqual({ kind: 'known', shrine });
  });

  test('隣り合う社の印は、取り違えない', () => {
    const neighbor = known('a', north(120));
    const marks = [north(5), north(118)];
    expect(judgePlace(HERE, marks, [neighbor])).toEqual({ kind: 'found', mark: north(5) });
  });

  test('同じ印で、2つ目の神社は作れない', () => {
    const mine = own('custom_1', north(50), 'found');
    expect(judgePlace(HERE, [north(50)], [mine])).toEqual({ kind: 'known', shrine: mine });
    const old = own('custom_2', north(-30));
    expect(judgePlace(HERE, [north(50)], [old])).toEqual({ kind: 'known', shrine: old });
  });
});

describe('印で確かめた神社だけが授かる', () => {
  const NOW = new Date(2026, 5, 10, 12).getTime();
  const DAY = 86400000;
  const inari = (check?: Shrine['check']): Shrine => ({ ...own('custom_1', HERE, check), name: '丘の稲荷神社' });
  const start = (shrine: Shrine): GameState => ({ ...createInitialState(), customShrines: [shrine] });
  const visit = (state: GameState, now = NOW) => {
    const result = recordVisit(state, state.customShrines[0] as Shrine, now, () => 0);
    if (!result) throw new Error('参拝できませんでした');
    return result;
  };

  test('印が無い神社は、帳面に残るだけ', () => {
    const before = start(inari('none'));
    let { state, reward } = visit(before);
    ({ state } = visit(state, NOW + DAY));
    expect(state.visits).toHaveLength(2);
    expect(state.visits[0]?.isRecordOnly).toBe(true);
    expect(reward.parts).toEqual([]);
    expect(state.culturalCapital).toBe(before.culturalCapital);
    expect(state.inventory).toEqual(before.inventory);
    expect(countRewardedShrines(state)).toBe(0);
    expect(countGoen(state.visits).size).toBe(0);
    expect(listGrantedWear(state.visits).size).toBe(0);
  });

  test('たくさん作っても、境内は広がらない', () => {
    let state = createInitialState();
    for (let i = 0; i < 30; i += 1) {
      const shrine = { ...own(`custom_${i}`, HERE, 'none') };
      state = { ...state, customShrines: [...state.customShrines, shrine] };
      state = recordVisit(state, shrine, NOW + i, () => 0)?.state ?? state;
    }
    expect(state.visits).toHaveLength(30);
    expect(getLandStage(state.culturalCapital)).toBe(getLandStage(0));
  });

  test('印がある神社は、ほかの神社と同じように授かる', () => {
    const { state, reward } = visit(start(inari('found')));
    expect(reward.culturalCapital).toBeGreaterThan(0);
    expect(reward.goen?.id).toBe('inari');
    expect(countRewardedShrines(state)).toBe(1);
  });

  test('確かめる仕組みの前に加えた神社は、そのまま認める', () => {
    const { state, reward } = visit(start(inari()));
    expect(reward.parts.length).toBeGreaterThan(0);
    expect(state.visits[0]?.isRecordOnly).toBeUndefined();
  });

  test('電波が無いときの参拝は、確かめられたときに1度だけ授かる', () => {
    const waited = visit(start(inari('waiting'))).state;
    const mark = north(40);
    const checked = checkShrine(waited, 'custom_1', mark);
    expect(checked.customShrines[0]).toMatchObject({ check: 'found', location: mark });
    const settled = settleVisits(checked, 'custom_1', () => 0);
    const direct = visit(start(inari('found')));
    expect(settled?.reward).toEqual(direct.reward);
    expect(settled?.state.culturalCapital).toBe(direct.state.culturalCapital);
    expect(settled?.state.inventory).toEqual(direct.state.inventory);
    expect(settleVisits(settled?.state as GameState, 'custom_1')).toBeNull();
    // 次からは、2度目の参拝になる
    expect(visit(settled?.state as GameState, NOW + DAY).isFirstVisit).toBe(false);
  });

  test('印があとから地図に載ったら、次の参拝がはじめての扱いになる', () => {
    const before = visit(start(inari('none'))).state;
    const next = visit(checkShrine(before, 'custom_1', HERE), NOW + DAY);
    expect(next.isFirstVisit).toBe(true);
    expect(next.reward.goen?.isGrown).toBe(true);
    expect(countRewardedShrines(next.state)).toBe(1);
  });

  test('控えに書き出して戻しても、記録だけの参拝は授かりものに変わらない', () => {
    const { state } = visit(start(inari('none')));
    const restored = parseGameState(JSON.parse(JSON.stringify(state)));
    expect(restored?.visits[0]?.isRecordOnly).toBe(true);
    expect(restored?.customShrines[0]?.check).toBe('none');
    const odd = parseGameState({ ...state, customShrines: [{ ...inari(), check: 'yes' }] });
    expect(odd?.customShrines[0]?.check).toBe('waiting');
  });
});
