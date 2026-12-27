// ログインした人から預かる控え。書いた言葉と、その人だけが分かることを取り除いて送り、戻すときに端末の分とつなぎ直す

import { isMemorialShrine } from '../constants/memorialShrines';
import { toPublicPrayerType } from '../constants/prayerTypes';
import { parseTree, toTreeId } from '../constants/trees';
import { GameState } from '../types';
import { sha256 } from './canonical';
import { isCustomShrine } from './ledger';

/** もとの「樹種/種」から、送るときの種へ */
export type SeedMasks = Record<string, number>;

const TREE_ID = /tree-[a-z]+[12]-[0-9]{2}-[0-9a-z]{1,7}(?:-[0-9]{1,4})?/g;

/**
 * そのまま parseGameState で読める。
 * 木の種は言葉から決まるので、別の種に替える。戻した木は、種類と育ち具合は同じで、枝ぶりだけが変わる。
 * 替えた種は masks に書き足す。戻した木の種はもう言葉と関わりが無いので、同じ種のまま送れる
 */
export const sanitizeGameState = async (state: GameState, secret: string, masks: SeedMasks = {}): Promise<GameState> => {
  const nameOf = (shrineId: string, shrineName: string) =>
    !isCustomShrine(state, shrineId) ? shrineName : isMemorialShrine(shrineName) ? '護国神社（地図にない神社）' : '地図にない神社';

  // 知らない項目が黙って混ざらないよう、送ってよいものを1つずつ選ぶ
  const picked: GameState = {
    version: state.version,
    culturalCapital: state.culturalCapital,
    inventory: state.inventory,
    placed: state.placed,
    // 島に付けた名は、木の名と同じく送らない
    islands: { shrines: state.islands.shrines, names: {} },
    room: state.room,
    tailored: state.tailored,
    visits: state.visits.map(({ id, shrineId, shrineName, address, timestamp, wishedAt, isRecordOnly, isInner }) => ({
      id,
      shrineId,
      shrineName: nameOf(shrineId, shrineName),
      address: isCustomShrine(state, shrineId) ? '' : address,
      timestamp,
      ...(wishedAt && { wishedAt }),
      ...(isRecordOnly && { isRecordOnly }),
      ...(isInner && { isInner })
    })),
    // 問いも除く。誕生日の問いから、生まれた日が分かるため
    prayers: state.prayers.map(({ id, prayerType, duration, timestamp, treeId, giftId, isExtra }) => ({
      id,
      prayerType: toPublicPrayerType(prayerType),
      duration,
      timestamp,
      ...(treeId && { treeId }),
      ...(giftId && { giftId }),
      ...(isExtra && { isExtra })
    })),
    treeNames: {},
    bookmarks: state.bookmarks.filter(({ shrineId }) => !isCustomShrine(state, shrineId)),
    guests: state.guests,
    away: state.away,
    finds: state.finds,
    photos: state.photos,
    omikuji: state.omikuji,
    slips: state.slips,
    tiedSlips: state.tiedSlips,
    charms: state.charms,
    charmChoices: state.charmChoices,
    arrival: null,
    // 願いの言葉と、不幸があったことは、どんな形でも送らない
    vows: [],
    mourning: null,
    festivalDay: state.festivalDay,
    renewedAt: state.renewedAt,
    memory: state.memory,
    ujigami: state.ujigami && !isCustomShrine(state, state.ujigami.shrineId) ? state.ujigami : null,
    birth: null,
    avatar: state.avatar,
    customShrines: [],
    activePrayer: null,
    settings: state.settings
  };

  const text = JSON.stringify(picked);
  const masked = new Map<string, string>();
  for (const id of Array.from(new Set(text.match(TREE_ID)))) {
    const look = parseTree(id);
    if (!look) continue;
    const key = `${look.species}/${look.seed}`;
    const seed = masks[key] ?? parseInt((await sha256(`${secret}/snapshot/${key}`)).slice(0, 8), 16);
    masks[key] = seed;
    masked.set(id, toTreeId({ ...look, seed }));
  }
  return JSON.parse(text.replace(TREE_ID, id => masked.get(id) ?? id));
};

/**
 * 預けた控えを、この端末の記録につなぐ。同じ島なら、送らなかった言葉や願いを端末の分から戻す。
 * 別の島なら混ぜない。masks には、はじめて見る木を書き足す
 */
export const joinSnapshot = (content: GameState, local: GameState, masks: SeedMasks): GameState => {
  const originals = new Map(Object.entries(masks).map(([key, seed]) => [`${key.split('/')[0]}/${seed}`, Number(key.split('/')[1])]));
  const text = JSON.stringify(content).replace(TREE_ID, id => {
    const look = parseTree(id);
    if (!look) return id;
    const seed = originals.get(`${look.species}/${look.seed}`);
    if (seed !== undefined) return toTreeId({ ...look, seed });
    masks[`${look.species}/${look.seed}`] = look.seed;
    return id;
  });
  const cloud = JSON.parse(text) as GameState;

  const prayers = new Map(local.prayers.map(prayer => [prayer.id, prayer]));
  const visits = new Map(local.visits.map(visit => [visit.id, visit]));
  if (!cloud.prayers.some(({ id }) => prayers.has(id)) && !cloud.visits.some(({ id }) => visits.has(id))) return cloud;

  const seedOf = (id: string) => {
    const look = parseTree(id);
    return look ? `${look.species}/${look.seed}` : id;
  };
  const names = new Map(Object.entries(local.treeNames).map(([id, name]) => [seedOf(id), name]));
  const trees = Object.keys(cloud.inventory).filter(id => parseTree(id) && names.has(seedOf(id)));
  return {
    ...cloud,
    prayers: cloud.prayers.map(prayer => {
      const { prayerType, question, word } = prayers.get(prayer.id) ?? prayer;
      return { ...prayer, prayerType, ...(question && { question }), ...(word && { word }) };
    }),
    visits: cloud.visits.map(visit => {
      const known = visits.get(visit.id);
      if (!known) return visit;
      const { shrineName, address, question, word } = known;
      return { ...visit, shrineName, address, ...(question && { question }), ...(word && { word }) };
    }),
    treeNames: Object.fromEntries(trees.map(id => [id, names.get(seedOf(id)) as string])),
    islands: { ...cloud.islands, names: local.islands.names },
    bookmarks: [...cloud.bookmarks, ...local.bookmarks.filter(({ shrineId }) => isCustomShrine(local, shrineId))],
    customShrines: local.customShrines,
    ujigami: cloud.ujigami ?? (local.ujigami && isCustomShrine(local, local.ujigami.shrineId) ? local.ujigami : null),
    vows: local.vows,
    mourning: local.mourning,
    birth: local.birth
  };
};
