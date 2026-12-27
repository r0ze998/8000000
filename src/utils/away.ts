// 留守の間に境内で起きたこと。画面にも保存にも触れない
// 来客は日時と境内の姿だけから決まるので、留守の間に誰が来ていたかも、帰ってから正しく求められる

import { getGuest } from '../constants/guests';
import { AwayPhoto, GameState, GuestId, PhotoPose, Trace } from '../types';
import { getPresentGuests, PresentGuest } from './guests';
import { hash } from './hash';
import { getLandStage } from './shrineGame';

/** 空が変わる時刻。この間は、来客の顔ぶれが変わらない */
const TURNS = [0, 5, 8, 16, 18];
/** これより前のことは、さかのぼらない */
const MAX_DAYS = 14;
/** これだけ空けて帰ると、写真が必ず1枚ある */
const LONG_AWAY = TURNS.length * 7;
/** 来客が写真に残る割合と、一度拾った跡がまた残る割合。何回に1回か */
const PHOTO_ODDS = 20;
const REPEAT_ODDS = 5;
/** 同時に残しておく跡 */
export const MAX_TRACES = 3;
/** 写真帖の上限。1回の帰宅で1枚までなので、何年分にもなる */
export const MAX_PHOTOS = 200;
/** 写真に写す、来客のまわりのマス */
const PHOTO_REACH = 3;

/** いまの顔ぶれが揃った時刻 */
export const turnStart = (time: number): number => {
  const date = new Date(time);
  const hour = [...TURNS].reverse().find(turn => date.getHours() >= turn) ?? 0;
  return date.setHours(hour, 0, 0, 0);
};

/** 次に顔ぶれが変わる時刻 */
export const nextTurn = (start: number): number => {
  const date = new Date(start);
  const hour = TURNS.find(turn => turn > date.getHours());
  if (hour !== undefined) return date.setHours(hour, 0, 0, 0);
  date.setDate(date.getDate() + 1);
  return date.setHours(0, 0, 0, 0);
};

/** 最後に見てから今までに、まるごと過ぎた時間帯の始まり。古い順 */
export const listMissedTurns = (seenAt: number, now: number): number[] => {
  const turns: number[] = [];
  const current = turnStart(now);
  const oldest = turnStart(now - MAX_DAYS * 86400000);
  for (let turn = nextTurn(turnStart(Math.max(seenAt, oldest))); turn < current; turn = nextTurn(turn)) turns.push(turn);
  return turns;
};

interface Sighting extends PresentGuest {
  at: number;
  /** 同じときに来ていた、ほかの来客 */
  mates: GuestId[];
}

const listSightings = (state: GameState, turns: number[]): Sighting[] =>
  turns.flatMap(at => {
    const guests = getPresentGuests(state, at);
    return guests.map(guest => ({ ...guest, at, mates: guests.filter(({ id }) => id !== guest.id).map(({ id }) => id) }));
  });

/** 飛ぶもの、枝にいるもの、泳ぐものは、跳ねた姿を写さない */
const STILL: GuestId[] = ['guest-owl', 'guest-mejiro', 'guest-butterfly', 'guest-firefly', 'guest-dragonfly', 'guest-duck', 'guest-turtle', 'guest-snake'];

/** その相手でまだ見ていない写り方を、先に選ぶ */
const pickPose = (state: GameState, { id, at }: Sighting, mate: GuestId | undefined): PhotoPose => {
  const poses: PhotoPose[] = ['near', 'back', 'family'];
  if (!STILL.includes(id)) poses.push('jump');
  if (mate) poses.unshift('meet');
  const known = new Set(state.photos.filter(photo => photo.guestId === id).map(photo => photo.pose));
  const fresh = poses.filter(pose => !known.has(pose));
  const from = fresh.length ? fresh : poses;
  if (fresh.includes('meet')) return 'meet';
  return from[hash(`${at}/${id}/pose`) % from.length] as PhotoPose;
};

const takePhoto = (state: GameState, sightings: Sighting[], isLong: boolean): AwayPhoto | null => {
  if (state.photos.length >= MAX_PHOTOS) return null;
  // 会ったことのない相手は、写真で先に姿を明かさない
  const met = sightings.filter(({ id }) => state.guests[id]);
  const lucky = met.filter(({ id, at }) => hash(`${at}/${id}/photo`) % PHOTO_ODDS === 0);
  const isSure = isLong || state.photos.length === 0;
  const from = lucky.length || !isSure ? lucky : met;
  if (!from.length) return null;

  const count = (id: GuestId) => state.photos.filter(photo => photo.guestId === id).length;
  const sighting = [...from].sort((a, b) => count(a.id) - count(b.id) || b.at - a.at)[0] as Sighting;
  const { id, x, y, at } = sighting;
  const mate = sighting.mates.find(other => state.guests[other]);
  const pose = pickPose(state, sighting, mate);
  return {
    id: `photo_${at}`,
    guestId: id,
    ...(pose === 'meet' && mate && { mateId: mate }),
    pose,
    at,
    radius: getLandStage(state.culturalCapital).radius,
    x,
    y,
    parts: state.placed.filter(item => Math.max(Math.abs(item.x - x), Math.abs(item.y - y)) <= PHOTO_REACH),
    isOpened: false
  };
};

const leaveTraces = (state: GameState, sightings: Sighting[]): Trace[] => {
  const latest = new Map<GuestId, Sighting>();
  sightings.forEach(sighting => latest.set(sighting.id, sighting));
  const rank = ({ id }: Sighting) => (state.guests[id] ? 1 : 0);
  return Array.from(latest.values())
    .filter(({ id }) => !state.away.traces.some(trace => trace.guestId === id))
    .filter(({ id, at }) => !state.finds[id] || hash(`${at}/${id}/trace`) % REPEAT_ODDS === 0)
    .sort((a, b) => rank(a) - rank(b) || b.at - a.at)
    .slice(0, Math.max(0, MAX_TRACES - state.away.traces.length))
    .map(({ id, at, x, y }) => {
      const partId = state.placed.find(item => item.x === x && item.y === y)?.partId;
      return { guestId: id, at, x, y, ...(partId && { partId }) };
    });
};

/** 境内を開いたときに呼ぶ。留守の間に来た相手の、跡と写真を残す */
export const returnHome = (state: GameState, now: number): GameState => {
  const { seenAt } = state.away;
  if (seenAt !== null && turnStart(seenAt) === turnStart(now)) return state;
  // 端末の時計が戻されていても、数え直すだけにする
  const turns = seenAt === null || seenAt > now ? [] : listMissedTurns(seenAt, now);
  const sightings = listSightings(state, turns);
  const photo = takePhoto(state, sightings, turns.length >= LONG_AWAY);
  return {
    ...state,
    away: { seenAt: now, traces: [...state.away.traces, ...leaveTraces(state, sightings)] },
    photos: photo && !state.photos.some(({ id }) => id === photo.id) ? [...state.photos, photo] : state.photos
  };
};

/** 跡を拾う。置ける部品ではなく、来客帳に残る */
export const pickTrace = (state: GameState, id: GuestId, now: number): GameState => {
  const { traces } = state.away;
  if (!traces.some(trace => trace.guestId === id)) return state;
  return {
    ...state,
    away: { ...state.away, traces: traces.filter(trace => trace.guestId !== id) },
    finds: { ...state.finds, [id]: state.finds[id] ?? now }
  };
};

export const openPhoto = (state: GameState, id: string): GameState =>
  state.photos.some(photo => photo.id === id && !photo.isOpened)
    ? { ...state, photos: state.photos.map(photo => (photo.id === id ? { ...photo, isOpened: true } : photo)) }
    : state;

/** 写真の題 */
export const getPhotoTitle = ({ guestId, mateId, pose }: AwayPhoto): string => {
  const { name } = getGuest(guestId);
  switch (pose) {
    case 'near':
      return `${name}が、こちらに気づいた`;
    case 'back':
      return `${name}が、遠くを見ていた`;
    case 'jump':
      return `${name}が、跳ねたところ`;
    case 'family':
      return `${name}が、小さいのを連れてきた`;
    default:
      return mateId ? `${name}と${getGuest(mateId).name}が、顔を合わせた` : `${name}が来ていた`;
  }
};
