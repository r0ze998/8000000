import { GameState, Shrine } from '../types';
import { parseGameState } from './gameStorage';
import {
  canDrawOmikuji,
  canPlaceAt,
  completePrayer,
  countPrayedDays,
  createInitialState,
  drawOmikuji,
  foundShrine,
  keepOmikuji,
  listSlips,
  tieOmikuji,
  getLandStage,
  grantMissingYashiro,
  placePart,
  recordVisit,
  rotatePart,
  startPrayer,
  storePart
} from './shrineGame';

const at = (month: number, day: number, hour = 12) => new Date(2026, month - 1, day, hour).getTime();
const shrine = (id: string): Shrine => ({
  id,
  name: `神社${id}`,
  location: { lat: 35, lng: 139, address: '東京都' }
});
const visit = (state: GameState, id: string, now: number) => {
  const result = recordVisit(state, shrine(id), now, () => 0);
  if (!result) throw new Error('参拝できませんでした');
  return result;
};

describe('境内', () => {
  test('本殿か、置いた物の隣にだけ置ける', () => {
    const state = createInitialState();
    expect(canPlaceAt(state, 0, 0)).toBe(false);
    expect(canPlaceAt(state, 1, 1)).toBe(false);
    expect(canPlaceAt(state, 0, 1)).toBe(true);

    const placed = placePart(state, 'path-1', 0, 1);
    expect(placed.inventory['path-1']).toBe(2);
    expect(canPlaceAt(placed, 0, 1)).toBe(false);
    expect(canPlaceAt(placed, 1, 1)).toBe(true);
  });

  test('土地の外と、持っていない部品は置けない', () => {
    const state: GameState = {
      ...createInitialState(),
      placed: [{ x: 0, y: 2, partId: 'path-1', rotation: 0 }]
    };
    expect(canPlaceAt(state, 0, 3)).toBe(false);
    expect(canPlaceAt({ ...state, culturalCapital: 100 }, 0, 3)).toBe(true);
    expect(placePart(state, 'fox-1', 0, 1)).toBe(state);
  });

  test('回して、しまうと手もとに戻る', () => {
    let state = placePart(createInitialState(), 'torii-1', 0, 1);
    for (let i = 0; i < 5; i += 1) state = rotatePart(state, 0, 1);
    expect(state.placed[0]?.rotation).toBe(1);
    state = storePart(state, 0, 1);
    expect(state.placed).toEqual([]);
    expect(state.inventory['torii-1']).toBe(1);
  });

  test('文化資本で広がる', () => {
    expect([0, 99, 100, 300, 700, 1500, 3999, 4000].map(n => getLandStage(n).radius)).toEqual([2, 2, 3, 4, 5, 6, 6, 7]);
  });
});

describe('祈り', () => {
  test('終わりの時刻までは授からず、二重には授からない', () => {
    const now = at(6, 10);
    const state = startPrayer(createInitialState(), 'gratitude', 600, now);
    expect(completePrayer(state, now + 599999)).toBeNull();

    const result = completePrayer(state, now + 600000);
    expect(result?.reward).toEqual({
      culturalCapital: 20,
      parts: [expect.stringMatching(/^tree-sakura1-07-/)],
      grownTo: null,
      prayedDays: { count: 1, gifts: [] },
      tree: { id: result?.reward.parts[0], isNew: true, isGrown: true, isPromoted: false }
    });
    expect(completePrayer(result!.state, now + 600001)).toBeNull();
  });

  test('季節と朝の加算は、その日の最初だけ', () => {
    const now = at(1, 5, 7);
    const first = completePrayer(startPrayer(createInitialState(), 'peace', 60, now), now + 60000)!;
    expect(first.reward.culturalCapital).toBe(2 + 20 + 15);
    const second = completePrayer(startPrayer(first.state, 'peace', 60, now + 1e6), now + 2e6)!;
    expect(second.reward.culturalCapital).toBe(2);
  });

  test('閉じている間に終わった祈りは、終わった日の記録になる', () => {
    const now = at(6, 10);
    const result = completePrayer(startPrayer(createInitialState(), 'wishes', 60, now), at(6, 12))!;
    expect(result.state.prayers[0]?.timestamp).toBe(now + 60000);
  });
});

describe('参拝', () => {
  test('同じ神社は1日1度。別の日の再訪は節目に数えない', () => {
    const first = visit(createInitialState(), 'a', at(6, 10));
    expect(first.reward).toMatchObject({ culturalCapital: 100, parts: ['goen-local-1', 'temizu-1', 'lantern-stone'] });
    expect(first.reward.grownTo?.name).toBe('村の社');
    expect(recordVisit(first.state, shrine('a'), at(6, 10, 20))).toBeNull();

    const again = visit(first.state, 'a', at(6, 11));
    expect(again.isFirstVisit).toBe(false);
    expect(again.reward).toMatchObject({ culturalCapital: 50, parts: ['lantern-stone', 'path-1', 'path-1', 'fence-1'] });
    expect(visit(again.state, 'b', at(6, 11)).reward.parts).toEqual(['komainu-1', 'komainu-1', 'lantern-stone']);
  });

  test('節目でない社では鳥居を授かる', () => {
    let state = createInitialState();
    ['a', 'b', 'c'].forEach(id => {
      state = visit(state, id, at(6, 10)).state;
    });
    expect(visit(state, 'd', at(6, 10)).reward.parts).toEqual(['torii-1', 'lantern-stone']);
  });

  test('前の版で過ぎていた節目の品も、次のはじめての参拝で授かる', () => {
    let state = createInitialState();
    for (let i = 0; i < 9; i += 1) state = visit(state, `s${i}`, at(6, 10)).state;
    const { 'pillar-1': owned, ...inventory } = state.inventory;
    expect(owned).toBe(1);
    const tenth = visit({ ...state, inventory }, 's9', at(6, 10));
    expect(tenth.reward.parts.filter(id => !id.startsWith('lantern'))).toEqual(['pillar-1', ...Array(4).fill('senbon-1')]);
    expect(visit(tenth.state, 's10', at(6, 10)).reward.parts).not.toContain('pillar-1');
  });

  test('天神さまへの参拝で、撫で牛を一度だけ授かる', () => {
    const go = (state: GameState, id: string) => recordVisit(state, { ...shrine(id), name: '天満宮' }, at(6, 10), () => 0)!;
    const first = go(createInitialState(), 'a');
    expect(first.reward.parts).toContain('ox-1');
    expect(go(first.state, 'b').reward.parts).not.toContain('ox-1');
  });

  test('手を合わせた日は通算で数え、同じ日は1日、休んでも減らない', () => {
    let state = createInitialState();
    expect(countPrayedDays(state)).toBe(0);
    [10, 11, 20].forEach(day => {
      state = visit(state, 'a', at(6, day)).state;
      state = visit(state, 'b', at(6, day)).state;
    });
    expect(countPrayedDays(state)).toBe(3);
  });
});

describe('おみくじ', () => {
  test('祈るか参拝した日に、一度だけ引ける', () => {
    const now = at(6, 10);
    expect(canDrawOmikuji(createInitialState(), now)).toBe(false);
    const { state } = visit(createInitialState(), 'a', now);
    const drawn = drawOmikuji(state, now, () => 0)!;
    expect(drawn.result.rank).toBe('大吉');
    expect(canDrawOmikuji(drawn.state, now)).toBe(false);
    expect(canDrawOmikuji(drawn.state, at(6, 11))).toBe(false);
  });

  test('どの運勢でも、付いてくる縁起物は1つ。はじめて結ぶときだけ、結び所を授かる', () => {
    const { state } = visit(createInitialState(), 'a', at(6, 10));
    [0, 0.5, 0.999].forEach(luck => {
      const drawn = drawOmikuji(state, at(6, 10), () => luck)!;
      expect(drawn.state.inventory).toEqual({ ...state.inventory, [drawn.result.charm!]: 1 });
      const tied = tieOmikuji(drawn.state)!;
      expect(tied.parts).toEqual(['musubi-1']);
      expect(tied.state).toMatchObject({ tiedSlips: 1, slips: [], omikuji: { fate: 'tied' } });
      // 1枚は1度しか結べない
      expect(tieOmikuji(tied.state)).toBeNull();
      expect(keepOmikuji(tied.state)).toBe(tied.state);
    });
  });

  test('持ち帰った紙も、決めずに閉じた紙も、次を引いたあとに残る', () => {
    const { state } = visit(visit(createInitialState(), 'a', at(6, 10)).state, 'a', at(6, 11));
    const first = drawOmikuji(state, at(6, 10), () => 0)!.state;
    const kept = keepOmikuji(first);
    expect(listSlips(first)).toHaveLength(1);
    expect(listSlips(kept)).toHaveLength(1);
    expect(listSlips(drawOmikuji(first, at(6, 11), () => 0)!.state)).toHaveLength(2);
    expect(listSlips(drawOmikuji(kept, at(6, 11), () => 0)!.state)).toHaveLength(2);
  });
});

describe('大社の写し', () => {
  const MEIJI = 'Q287165';
  const SUWA_SITES = ['Q135194082', 'Q135194091'] as const;

  test('はじめての参拝で、節目の品に加えて1つだけ授かる', () => {
    const first = visit(createInitialState(), MEIJI, at(5, 1));
    expect(first.reward.parts[0]).toBe(`yashiro-${MEIJI}`);
    expect(first.reward.parts.length).toBeGreaterThan(2);

    const placed = placePart(first.state, `yashiro-${MEIJI}`, 0, 1);
    expect(placed.placed).toHaveLength(1);
    const again = visit(placed, MEIJI, at(5, 2));
    expect(again.reward.parts).not.toContain(`yashiro-${MEIJI}`);
  });

  test('同じ神社の別の社に参拝しても、2つ目は授からない', () => {
    const first = visit(createInitialState(), SUWA_SITES[0], at(5, 1));
    expect(first.reward.parts[0]).toBe('yashiro-Q218813');
    const second = visit(first.state, SUWA_SITES[1], at(5, 1, 14));
    expect(second.reward.parts).not.toContain('yashiro-Q218813');
  });

  test('写しができる前の参拝にも、1度だけさかのぼって授ける', () => {
    const past: GameState = {
      ...createInitialState(),
      visits: [1, 2].map(day => ({ id: `visit_${day}`, shrineId: MEIJI, shrineName: '明治神宮', address: '東京都', timestamp: at(5, day) }))
    };
    const granted = grantMissingYashiro(past);
    expect(granted.inventory[`yashiro-${MEIJI}`]).toBe(1);
    expect(grantMissingYashiro(granted)).toBe(granted);

    const placed = placePart(granted, `yashiro-${MEIJI}`, 0, 1);
    expect(grantMissingYashiro(placed)).toBe(placed);
    expect(parseGameState(JSON.parse(JSON.stringify(placed)))?.placed).toEqual(placed.placed);
  });

  test('ふつうの神社では授からない', () => {
    expect(visit(createInitialState(), 'a', at(5, 1)).reward.parts[0]).not.toMatch(/^yashiro-/);
  });
});

describe('慰霊の神社', () => {
  const memorial: Shrine = { ...shrine('memorial'), name: '広島護国神社' };

  test('参拝は記録するが、何も授からず、おみくじも引けない', () => {
    const result = recordVisit(createInitialState(), memorial, at(5, 1), () => 0);
    expect(result?.reward).toEqual({ culturalCapital: 0, parts: [], grownTo: null });
    expect(result?.state.visits).toHaveLength(1);
    expect(result?.state.inventory).toEqual(createInitialState().inventory);
    expect(canDrawOmikuji(result!.state, at(5, 1))).toBe(false);
    expect(recordVisit(result!.state, memorial, at(5, 1), () => 0)).toBeNull();
  });

  test('間に参拝しても、節目の建物を飛ばさない', () => {
    const direct = visit(visit(createInitialState(), 'a', at(5, 1)).state, 'b', at(5, 2));
    const first = visit(createInitialState(), 'a', at(5, 1)).state;
    const between = recordVisit(first, memorial, at(5, 1), () => 0)!.state;
    expect(visit(between, 'b', at(5, 2)).reward.parts).toEqual(direct.reward.parts);
  });
});

describe('神社をひらく', () => {
  test('はじめのひと呼吸で、鳥居と1本目の木が立ち、最初の祈りとして残る', () => {
    const now = at(5, 10);
    const founded = foundShrine(createInitialState(), now, 8);
    if (!founded) throw new Error('ひらけませんでした');
    const { state, treeId } = founded;
    expect(state.placed.map(({ partId, x, y }) => [partId, x, y])).toEqual([['path-1', 0, 1], ['torii-1', 0, 2], [treeId, 1, 0]]);
    expect(state.prayers).toHaveLength(1);
    expect(state.prayers[0]).toMatchObject({ treeId, timestamp: now });
    expect(state.prayers[0]).not.toHaveProperty('word');
    expect(countPrayedDays(state)).toBe(1);
    expect(canDrawOmikuji(state, now)).toBe(true);
    // 見せた木と、記録する木は同じ
    expect(foundShrine(createInitialState(), now, 8)?.treeId).toBe(treeId);
    expect(parseGameState(JSON.parse(JSON.stringify(state)))?.placed).toEqual(state.placed);
  });
});
