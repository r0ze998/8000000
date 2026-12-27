// クラウドに置く控えのうち、暗号にしなくてよい形。書いた言葉と、その人だけが分かることを取り除く。いまはどこにも送っていない

import { isMemorialShrine } from '../constants/memorialShrines';
import { toPublicPrayerType } from '../constants/prayerTypes';
import { parseTree, toTreeId } from '../constants/trees';
import { GameState } from '../types';
import { sha256 } from './canonical';
import { isCustomShrine } from './ledger';

const TREE_ID = /tree-[a-z]+[12]-[0-9]{2}-[0-9a-z]{1,7}(?:-[0-9]{1,4})?/g;

/**
 * そのまま parseGameState で読める。
 * 木の種は言葉から決まるので、別の種に替える。戻した木は、種類と育ち具合は同じで、枝ぶりだけが変わる。
 * すべてを元どおりに戻す控えは、端末で暗号にしたもの（game_snapshots の encrypted）に限る
 */
export const sanitizeGameState = async (state: GameState, secret: string): Promise<GameState> => {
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
    prayers: state.prayers.map(({ id, prayerType, duration, timestamp, treeId }) => ({
      id,
      prayerType: toPublicPrayerType(prayerType),
      duration,
      timestamp,
      ...(treeId && { treeId })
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
    arrival: null,
    // 願いの言葉と、不幸があったことは、どんな形でも送らない
    vows: [],
    mourning: null,
    festivalDay: state.festivalDay,
    renewedAt: state.renewedAt,
    memory: state.memory,
    ujigami: state.ujigami && !isCustomShrine(state, state.ujigami.shrineId) ? state.ujigami : null,
    birth: null,
    // 肌や髪の色は、その人の見た目を表すことがある
    avatar: null,
    customShrines: [],
    activePrayer: null,
    settings: state.settings
  };

  const text = JSON.stringify(picked);
  const masked = new Map<string, string>();
  for (const id of Array.from(new Set(text.match(TREE_ID)))) {
    const look = parseTree(id);
    if (!look) continue;
    const digest = await sha256(`${secret}/snapshot/${look.species}/${look.seed}`);
    masked.set(id, toTreeId({ ...look, seed: parseInt(digest.slice(0, 8), 16) }));
  }
  return JSON.parse(text.replace(TREE_ID, id => masked.get(id) ?? id));
};
