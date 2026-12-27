import { findGoen, getGoenPartName, GOEN, GOEN_LEVELS, toGoenPart } from '../constants/goen';
import { getQuestion, QUESTIONS, TREE_NAME_LENGTH, WORD_LENGTH } from '../constants/questions';
import { PRAYER_TYPES } from '../constants/prayerTypes';
import { getPart, listDayGifts, STOCK_LIMITS } from '../constants/shrineParts';
import { getPartKind, getTreeName, growLook, isTreeId, parseTree, toTreeId, TREE_SPECIES, TREE_STAGES } from '../constants/trees';
import { isKnownFeature } from '../scene/shrineFeatures';
import { DayGiftId, GameState, PrayerRecord, Ritual, Season, Shrine, TreeId } from '../types';
import { getChronicle } from './chronicle';
import { parseGameState } from './gameStorage';
import {
  BREATHS,
  completePrayer,
  completeRitual,
  createInitialState,
  findMemory,
  findTreePrayers,
  noteMemory,
  hasGrownOn,
  listTrees,
  getQuietTree,
  getUsualAim,
  isFull,
  listTodaysGifts,
  getRitualTree,
  nameTree,
  placePart,
  rotatePart,
  recordVisit,
  startPrayer,
  toggleBookmark,
  writeWord
} from './shrineGame';

const at = (month: number, day: number, hour = 12, year = 2026) => new Date(year, month - 1, day, hour).getTime();
const ritual: Omit<Ritual, 'startedAt'> = { prayerType: 'gratitude', question: '問い', word: ' ありがとう ', duration: 80, breaths: BREATHS.usual };
const pray = (state: GameState, startedAt: number, other: Partial<typeof ritual> = {}) => {
  const result = completeRitual(state, { ...ritual, ...other, startedAt });
  if (!result) throw new Error('祈れませんでした');
  return { ...result, treeId: result.reward.tree?.id as TreeId };
};
const shrine = (id: string, name: string): Shrine => ({ id, name, location: { lat: 35, lng: 139, address: '東京都' } });
const visit = (state: GameState, id: string, name: string, now: number) => {
  const result = recordVisit(state, shrine(id, name), now, () => 0);
  if (!result) throw new Error('参拝できませんでした');
  return result;
};
const reload = (state: GameState) => parseGameState(JSON.parse(JSON.stringify(state))) as GameState;

describe('木の番号', () => {
  test('番号から同じ姿を読み戻す', () => {
    TREE_SPECIES.forEach(species => {
      [1, 4, 5, 6, 14, 15, 16, 100, 9999].forEach(growth => {
        const look = { species, variety: 3, height: 9, seed: 4294967295, growth };
        expect(parseTree(toTreeId(look))).toEqual(look);
        expect(getPartKind(toTreeId(look))).toBe(`${species}-${growth < 15 ? 1 : 2}`);
      });
    });
  });

  test('前の版の木は、番号も姿もそのまま成木と大木になる', () => {
    expect(parseTree('tree-sakura1-04-a')?.growth).toBe(5);
    expect(parseTree('tree-sakura2-04-a')?.growth).toBe(15);
    expect(getTreeName(parseTree('tree-bamboo2-04-a')!)).toMatch(/の竹林$/);
  });

  test('形の違う番号は木とみなさない', () => {
    ['sakura-1', 'tree-', 'tree-sakura1-40-a', 'tree-palm1-04-a', 'tree-sakura3-04-a', 'tree-sakura1-04-a-5', 'tree-sakura1-04-a-15', 'tree-sakura2-04-a-3', 'tree-sakura1-04-a-0', 'path-1'].forEach(id => expect(isTreeId(id)).toBe(false));
  });
});

describe('所作の祈り', () => {
  test('言葉と問いが、その木に残る', () => {
    const { state, treeId } = pray(createInitialState(), at(4, 1));
    expect(state.inventory[treeId]).toBe(1);
    expect(findTreePrayers(state, treeId)).toEqual([
      expect.objectContaining({ question: '問い', word: 'ありがとう', timestamp: at(4, 1), duration: 80 })
    ]);
    expect(reload(state)).toEqual(state);
  });

  test('祈っている間に見せた木を受け取る', () => {
    const before = createInitialState();
    [BREATHS.least, BREATHS.usual, BREATHS.most].forEach(breaths => {
      const shown = getRitualTree(before, { ...ritual, breaths, startedAt: at(4, 1) });
      expect(pray(before, at(4, 1), { breaths }).treeId).toBe(shown);
    });
    const quiet = startPrayer(before, 'gratitude', 600, at(4, 1));
    expect(completePrayer(quiet, at(4, 2))?.reward.tree?.id).toBe(getQuietTree(quiet, quiet.activePrayer!));
  });

  test('息の数で変わるのは高さだけ。言葉が違えば枝ぶりも違う', () => {
    const state = createInitialState();
    const [low, high] = [BREATHS.least, BREATHS.most].map(breaths => parseTree(pray(state, at(4, 1), { breaths }).treeId)!);
    expect(high).toEqual({ ...low, height: 9 });
    expect(low!.height).toBe(0);
    const other = parseTree(pray(state, at(4, 1), { word: '別の言葉' }).treeId)!;
    expect(other.seed).not.toBe(low!.seed);
  });

  test('祈る時刻で品種が変わる', () => {
    const varieties = [6, 12, 17, 22].map(hour => parseTree(pray(createInitialState(), at(4, 1, hour)).treeId)!.variety);
    expect(new Set(varieties).size).toBe(4);
  });

  test('その日の1回目は短くても3分に数え、2回目からは長さのまま', () => {
    const first = pray(createInitialState(), at(6, 10, 15));
    expect(first.reward.parts).toEqual([first.treeId]);
    const second = pray(first.state, at(6, 10, 16));
    // その日の1本はもう決まっているので、植えず、その木に祈る
    expect(second.treeId).toBe(first.treeId);
    expect(second.reward.tree).toEqual({ id: first.treeId, isNew: false, isGrown: false, isPromoted: false });
    expect(second.reward.parts).toEqual([]);
    expect(second.reward).not.toHaveProperty('prayedDays');
    expect(second.reward.culturalCapital).toBeLessThan(first.reward.culturalCapital);
  });

  test('長すぎる言葉は切り、書かなければ残さない', () => {
    expect(pray(createInitialState(), at(4, 1), { word: 'あ'.repeat(99) }).state.prayers[0]?.word).toHaveLength(WORD_LENGTH);
    expect(pray(createInitialState(), at(4, 1), { word: '  ' }).state.prayers[0]).not.toHaveProperty('word');
  });
});

describe('問い', () => {
  test('どの祈りにも、どの季節にも、日替わりの問いがある', () => {
    PRAYER_TYPES.forEach(({ id }) =>
      (['spring', 'summer', 'autumn', 'winter'] as Season[]).forEach(season => {
        const asked = new Set(Array.from({ length: 28 }, (_, i) => getQuestion(id, season, at(4, i + 1)).text));
        expect(asked.size).toBeGreaterThan(4);
        expect(getQuestion(id, season, at(4, 1, 1))).toBe(getQuestion(id, season, at(4, 1, 23)));
      })
    );
    Object.values(QUESTIONS).flat().forEach(({ words }) => expect(words.length).toBe(3));
  });
});

describe('木を育てる', () => {
  const grow = (days: number) => {
    let result = pray(createInitialState(), at(4, 1), { word: '0' });
    for (let i = 1; i < days; i += 1) result = pray(result.state, at(4, i + 1), { word: `${i}`, treeId: result.treeId });
    return result;
  };

  test('同じ木に祈ると、1本のまま育ち、枝ぶりは変わらない', () => {
    const planted = grow(1);
    const { state, treeId, reward } = grow(15);
    expect(listTrees(state)).toEqual([treeId]);
    expect(parseTree(treeId)).toEqual({ ...parseTree(planted.treeId), growth: 15 });
    expect(findTreePrayers(state, treeId)).toHaveLength(15);
    expect(getPartKind(treeId)).toBe('sakura-2');
    expect(reward.tree).toEqual({ id: treeId, isNew: false, isGrown: true, isPromoted: true });
    expect(reward.parts).toEqual([]);
    expect(reload(state)).toEqual(state);
  });

  test('置いた場所と向きと名前を保ったまま育つ', () => {
    const { state, treeId } = grow(1);
    const placed = nameTree(rotatePart(placePart(state, treeId, 0, 1), 0, 1), treeId, ` ${'は'.repeat(20)} `);
    const next = pray(placed, at(4, 2), { treeId });
    expect(next.state.placed).toEqual([{ x: 0, y: 1, partId: next.treeId, rotation: 1 }]);
    expect(next.state.treeNames).toEqual({ [next.treeId]: 'は'.repeat(TREE_NAME_LENGTH) });
    expect(Object.keys(next.state.inventory).filter(isTreeId)).toEqual([]);
  });

  test('育つのは1日に1度。2度目の祈りも、その木に残る', () => {
    const { state, treeId } = grow(2);
    const again = pray(state, at(4, 2, 18), { treeId });
    expect(hasGrownOn(state, treeId, at(4, 2, 23))).toBe(true);
    expect(again.reward.tree).toEqual({ id: treeId, isNew: false, isGrown: false, isPromoted: false });
    expect(findTreePrayers(again.state, treeId)).toHaveLength(3);
  });

  test('祈っている間に見せた木に育つ。長い息や時間では、背も伸びる', () => {
    const { state, treeId } = grow(1);
    const input = { ...ritual, treeId, breaths: BREATHS.most, startedAt: at(4, 2) };
    const { treeId: grown } = pray(state, at(4, 2), input);
    expect(grown).toBe(getRitualTree(state, input));
    expect(parseTree(grown)).toEqual(growLook(parseTree(treeId)!, 2));
    const quiet = reload(startPrayer(state, 'peace', 900, at(4, 2), { treeId }));
    const shown = getQuietTree(quiet, quiet.activePrayer!);
    expect(completePrayer(quiet, at(4, 3))?.reward.tree?.id).toBe(shown);
    expect(parseTree(shown!)?.species).toBe('sakura');
  });

  test('選んだ木が無くなっていれば、新しく植える', () => {
    const { reward } = pray(createInitialState(), at(4, 1), { treeId: 'tree-sakura1-04-a' });
    expect(reward.tree).toMatchObject({ isNew: true, isGrown: true });
  });

  test('植えるのも育てるのも、合わせて1日に1本', () => {
    const first = grow(2);
    const planted = pray(first.state, at(4, 3), { word: '2本目' });
    expect(listTrees(planted.state)).toHaveLength(2);
    // ほかの木を選んで祈ると、祈りはその木に残り、姿は変わらない
    const other = pray(planted.state, at(4, 3, 18), { treeId: first.treeId });
    expect(other.reward.tree).toEqual({ id: first.treeId, isNew: false, isGrown: false, isPromoted: false });
    expect(findTreePrayers(other.state, first.treeId)).toHaveLength(3);
    expect(hasGrownOn(other.state, first.treeId, at(4, 3))).toBe(false);
    expect(hasGrownOn(other.state, planted.treeId, at(4, 3))).toBe(true);
    // 静かな祈りも同じ
    const quiet = startPrayer(other.state, 'peace', 300, at(4, 3, 20));
    expect(completePrayer(quiet, at(4, 3, 21))?.reward.tree).toEqual({ id: planted.treeId, isNew: false, isGrown: false, isPromoted: false });
    // 次の日は、また育つ
    expect(parseTree(pray(other.state, at(4, 4), { treeId: first.treeId }).treeId)?.growth).toBe(3);
    expect(reload(other.state)).toEqual(other.state);
  });

  test('木を育てなかった日の祈りは、段階の進んだ日をずらさない', () => {
    let { state, treeId } = grow(4);
    ({ state } = pray(state, at(4, 5), { word: '別の木' }));
    ({ state } = pray(state, at(4, 5, 20), { treeId }));
    ({ state, treeId } = pray(state, at(4, 6), { treeId }));
    expect(getChronicle(state).flatMap(entry => (entry.kind === 'growth' ? [entry.timestamp] : []))).toEqual([at(4, 6)]);
  });

  test('社記には、植えた日と祈った日と、段階が進んだ日が残る', () => {
    const entries = getChronicle(grow(16).state);
    expect(entries.flatMap(entry => (entry.kind === 'growth' ? [[entry.stage.growth, entry.timestamp]] : []))).toEqual([
      [TREE_STAGES[2].growth, at(4, 15)],
      [TREE_STAGES[1].growth, at(4, 5)]
    ]);
    expect(entries.filter(entry => entry.kind === 'prayer' && entry.isNew)).toHaveLength(1);
    expect(new Set(entries.map(entry => entry.id)).size).toBe(entries.length);
  });
});

describe('祈った日の授かり物', () => {
  const prayDays = (days: number, start = createInitialState(), from = 1) => {
    let state = start;
    const parts: string[][] = [];
    for (let i = 0; i < days; i += 1) {
      const { state: next, reward, treeId } = pray(state, at(4, from + i), { treeId: listTrees(state)[0], word: `${i}` });
      parts.push(reward.parts.filter(id => id !== treeId));
      state = next;
    }
    return { state, parts };
  };

  test('木か品の、選んだ1つだけを授かる。木は育たず、枯れもしない', () => {
    const planted = pray(createInitialState(), at(4, 1));
    const { state, reward } = pray(planted.state, at(4, 2), { giftId: 'path-1', treeId: planted.treeId });
    expect(reward.parts).toEqual(['path-1']);
    expect(reward.gift).toEqual({ id: 'path-1', isNew: true });
    expect(reward).not.toHaveProperty('tree');
    expect(state.prayers[1]).toMatchObject({ giftId: 'path-1', word: 'ありがとう' });
    expect(state.prayers[1]).not.toHaveProperty('treeId');
    expect(listTrees(state)).toEqual([planted.treeId]);
    expect(reload(state)).toEqual(state);
    // 静かな祈りでも同じ
    const quiet = startPrayer(planted.state, 'peace', 180, at(4, 2), { giftId: 'moss-1' });
    expect(completePrayer(reload(quiet), at(4, 2, 13))?.reward.parts).toEqual(['moss-1']);
  });

  test('その日の2度目からは、何を選んでも増えない', () => {
    const first = pray(createInitialState(), at(4, 1), { giftId: 'gravel-1' });
    // 木がまだ無ければ、その日の品に込める。新しくは植えない
    const second = pray(first.state, at(4, 1, 13), { giftId: 'moss-1' });
    expect(second.reward).toMatchObject({ parts: [], gift: { id: 'gravel-1' } });
    expect(pray(second.state, at(4, 1, 14)).reward.parts).toEqual([]);
    const planted = pray(second.state, at(4, 2));
    const third = pray(pray(planted.state, at(4, 3), { giftId: 'gravel-1' }).state, at(4, 3, 13), { giftId: 'gravel-1' });
    expect(third.reward.parts).toEqual([]);
    expect(third.reward.tree).toEqual({ id: planted.treeId, isNew: false, isGrown: false, isPromoted: false });
  });

  test('十分に持っている品は選べず、木を育てる', () => {
    const planted = pray(createInitialState(), at(4, 1));
    const state = { ...planted.state, inventory: { ...planted.state.inventory, 'gravel-1': STOCK_LIMITS['gravel-1'] as number } };
    expect(isFull(state, 'gravel-1')).toBe(true);
    expect(pray(state, at(4, 2), { giftId: 'gravel-1', treeId: planted.treeId }).reward.tree?.isGrown).toBe(true);
  });

  test('選べる品は日替わりの2つ。3日でひと巡りし、開き直しても変わらない', () => {
    const { state } = pray(createInitialState(), at(4, 1));
    const start = Array.from({ length: 3 }, (_, i) => i + 1).find(day => Math.floor(Date.UTC(2026, 3, day) / 86400000) % 3 === 0) as number;
    for (let day = start; day < 28; day += 3) {
      const round = [0, 1, 2].map(i => listTodaysGifts(state, at(4, day + i)));
      round.forEach(gifts => expect(gifts).toHaveLength(2));
      expect(new Set(round.flat())).toEqual(new Set(listDayGifts('spring')));
    }
    expect(listTodaysGifts(state, at(4, 9, 0))).toEqual(listTodaysGifts(state, at(4, 9, 23)));
    // 十分に持っている品は、ほかの品に替わる
    const [first] = listTodaysGifts(state, at(4, 9)) as [DayGiftId];
    const full = { ...state, inventory: { ...state.inventory, [first]: STOCK_LIMITS[first] } };
    expect(listTodaysGifts(full, at(4, 9))).toHaveLength(2);
    expect(listTodaysGifts(full, at(4, 9))).not.toContain(first);
  });

  test('はじめに選んでおくのは、続けて育てている木。前の日の品が今日もあれば、その品', () => {
    const planted = pray(createInitialState(), at(4, 1));
    expect(getUsualAim(planted.state, at(4, 2))).toEqual({ treeId: planted.treeId });
    const days = Array.from({ length: 20 }, (_, i) => i + 3);
    days.forEach(day => {
      const [giftId] = listTodaysGifts(planted.state, at(4, day - 1)) as [DayGiftId];
      const { state } = pray(planted.state, at(4, day - 1), { giftId });
      const isOffered = listTodaysGifts(state, at(4, day)).includes(giftId);
      expect(getUsualAim(state, at(4, day))).toEqual(isOffered ? { giftId } : { treeId: planted.treeId });
      expect(getUsualAim(state, at(4, day - 1, 20))).toEqual({ treeId: planted.treeId });
    });
  });

  test('特別な品は、手を合わせた日の通算で必ず1つだけ届く。間が空いてもよい', () => {
    const { state } = prayDays(6);
    const seventh = pray(state, at(9, 1));
    expect(seventh.reward.prayedDays).toEqual({ count: 7, gifts: ['tsukubai-1'] });
    expect(pray(seventh.state, at(9, 2)).reward.prayedDays).toEqual({ count: 8, gifts: [] });
  });

  test('前の版で過ぎていた分も、次の祈りで届く', () => {
    const { state } = prayDays(40);
    const { 'tsukubai-1': _, 'taiko-1': __, 'steps-1': ___, ...inventory } = state.inventory;
    expect(pray({ ...state, inventory }, at(8, 1)).reward.prayedDays).toEqual({ count: 41, gifts: ['tsukubai-1', 'steps-1', 'taiko-1'] });
  });
});

describe('前の版の記録', () => {
  test('数だけで持っていた木を1本ずつに分け、古い祈りと結びつける', () => {
    const prayers = Array.from({ length: 8 }, (_, i): PrayerRecord => ({
      id: `p${i}`, prayerType: 'gratitude', duration: 300, timestamp: at(4, i + 1), ...(i === 0 && { shrineName: '出雲大社' })
    }));
    const old = {
      ...createInitialState(),
      inventory: { 'sakura-1': 2, 'sakura-2': 1, 'path-1': 3 },
      placed: [{ x: 0, y: 1, partId: 'sakura-1', rotation: 2 }],
      prayers
    };
    const state = reload(old as GameState);
    const trees = Object.keys(state.inventory).filter(isTreeId);
    expect(trees).toHaveLength(3);
    expect(state.inventory['path-1']).toBe(3);
    expect(state.placed).toEqual([{ x: 0, y: 1, partId: expect.stringMatching(/^tree-sakura1-/), rotation: 2 }]);
    const great = trees.find(id => getPartKind(id) === 'sakura-2') as TreeId;
    expect(findTreePrayers(state, great)).toHaveLength(5);
    expect(state.prayers.every(prayer => prayer.treeId)).toBe(true);
    expect(state.prayers[0]?.shrineName).toBe('出雲大社');
    // 読み直しても、木は増えも変わりもしない
    expect(reload(state)).toEqual(state);
  });

  test('壊れた名前や言葉や印だけを落とす', () => {
    const { state, treeId } = pray(createInitialState(), at(4, 1));
    const broken = JSON.parse(JSON.stringify(state));
    broken.treeNames = { [treeId]: 'はな', 'path-1': 'みち', x: 3 };
    broken.bookmarks = [{ shrineId: 'a', shrineName: '社', timestamp: 1 }, null, { shrineId: 3 }];
    broken.prayers[0].word = 5;
    const read = reload(broken);
    expect(read.treeNames).toEqual({ [treeId]: 'はな' });
    expect(read.bookmarks).toHaveLength(1);
    expect(read.prayers[0]).not.toHaveProperty('word');
  });
});

describe('言葉を思い出す', () => {
  test('年を最も優先し、書いた日にちょうど合う日だけ返す', () => {
    let state = pray(createInitialState(), at(5, 1, 12, 2025), { word: '去年' }).state;
    state = pray(state, at(4, 24), { word: '7日前' }).state;
    expect(findMemory(state, at(5, 1))).toEqual({ label: '1年前の今日', prayer: state.prayers[0] });
    expect(findMemory(writeWord(state, state.prayers[0]!.id, ''), at(5, 1))?.label).toBe('7日前の今日');
    expect(findMemory(state, at(5, 2))).toBeNull();
    expect(findMemory(createInitialState(), at(5, 2))).toBeNull();
  });

  test('見せた日は読むまで残り、そのあと1週間は休む', () => {
    let state = createInitialState();
    for (let day = 1; day <= 10; day += 1) state = pray(state, at(4, day), { word: `${day}` }).state;
    const shown = reload(noteMemory(state, at(4, 8), false));
    expect(findMemory(shown, at(4, 8, 20))?.prayer.word).toBe('1');
    const opened = noteMemory(shown, at(4, 8, 20), true);
    expect(findMemory(opened, at(4, 8, 21))).toBeNull();
    expect(noteMemory(opened, at(4, 8, 22), false)).toBe(opened);
    expect(findMemory(opened, at(4, 14))).toBeNull();
    expect(findMemory(opened, at(4, 15))?.prayer.word).toBe('8');
  });
});

describe('ご縁', () => {
  test('名前から系統を見分け、慰霊の社は数えない', () => {
    expect(findGoen('伏見稲荷大社')?.id).toBe('inari');
    expect(findGoen('鶴岡八幡宮')?.id).toBe('hachiman');
    expect(findGoen('名もない社')?.id).toBe('local');
    expect(findGoen('靖國神社')).toBeNull();
  });

  test('決まった数の社で、置いた場所のまま育つ', () => {
    let state = visit(createInitialState(), 'i0', '一の稲荷神社', at(5, 1));
    expect(state.reward.goen).toEqual({ id: 'inari', shrines: 1, level: 1, isGrown: true });
    expect(state.reward.parts[0]).toBe('goen-inari-1');
    let current = placePart(state.state, 'goen-inari-1', 0, 1);
    for (let i = 1; i < 7; i += 1) {
      state = visit(current, `i${i}`, `${i}の稲荷神社`, at(5, i + 1));
      current = state.state;
      expect(state.reward.goen?.isGrown).toBe(GOEN_LEVELS.some(level => level.shrines === i + 1));
    }
    expect(current.placed).toEqual([{ x: 0, y: 1, partId: 'goen-inari-3', rotation: 0 }]);
    expect(Object.keys(current.inventory).some(id => id.startsWith('goen-inari'))).toBe(false);
    expect(reload(current)).toEqual(current);
  });

  test('前からの参拝にも、1度だけさかのぼって建てる', () => {
    const { state } = visit(createInitialState(), 'a', '春日神社', at(5, 1));
    const { 'goen-kasuga-1': _, ...inventory } = state.inventory as Record<string, number>;
    const old = reload({ ...state, inventory });
    expect(old.inventory['goen-kasuga-1']).toBe(1);
    expect(reload(old)).toEqual(old);
  });

  test('すべての社に名前と説明があり、飾りの形も用意してある', () => {
    GOEN.forEach(goen => {
      goen.features.forEach(feature => expect([feature, isKnownFeature(feature)]).toEqual([feature, true]));
      GOEN_LEVELS.forEach(({ level }) => {
        const part = getPart(toGoenPart(goen.id, level));
        expect(part.name).toBe(getGoenPartName(goen, level));
        expect(part.description).toBeTruthy();
      });
    });
  });
});

describe('心に留める', () => {
  test('参拝すると外れ、留めた日が記録に残る', () => {
    const wished = toggleBookmark(createInitialState(), shrine('a', '社'), at(5, 1));
    expect(reload(wished).bookmarks).toEqual([{ shrineId: 'a', shrineName: '社', timestamp: at(5, 1) }]);
    expect(toggleBookmark(wished, shrine('a', '社'), at(5, 2)).bookmarks).toEqual([]);
    const { state } = visit(wished, 'a', '社', at(5, 9));
    expect(state.bookmarks).toEqual([]);
    expect(state.visits[0]?.wishedAt).toBe(at(5, 1));
  });
});

test('社記は新しい順で、社が建ったことを参拝のすぐ上に綴る', () => {
  let { state } = pray(createInitialState(), at(4, 1));
  state = visit(state, 'a', '稲荷神社', at(4, 2)).state;
  state = visit(state, 'a', '稲荷神社', at(4, 3)).state;
  state = { ...state, guests: { 'guest-cat': { first: at(4, 4), last: at(4, 4), days: 1 } } };
  const entries = getChronicle(state);
  expect(entries.map(entry => entry.kind)).toEqual(['guest', 'visit', 'goen', 'visit', 'prayer']);
  expect(entries.flatMap(entry => (entry.kind === 'visit' ? [entry.count] : []))).toEqual([0, 1]);
  expect(new Set(entries.map(entry => entry.id)).size).toBe(entries.length);
});
