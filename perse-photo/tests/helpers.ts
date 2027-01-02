import { HANDS, TUNE, World, vec, type Input, type Place, type Who } from '../src/engine';

/** だれも勝手に動かない、平らな場所 */
export const field = (o: Partial<Place> = {}): Place => ({
  name: '試し', boxes: [{ at: vec(0, -0.5, 0), half: vec(60, 0.5, 60) }, ...(o.boxes ?? [])],
  people: { ki: { at: vec(0, 0, 0), yaw: 0 }, aka: { at: vec(0, 0, -10), yaw: Math.PI }, midori: { at: vec(30, 0, 20), yaw: 0 }, ao: { at: vec(-30, 0, 20), yaw: 0 }, ...o.people },
  props: o.props ?? [], ways: [], low: vec(-58, -5, -58), high: vec(58, 60, 58),
});
export const open = (place: Place) => World.create(place, 7, ['ki', 'aka', 'midori', 'ao']);
export const still: Input = { x: 0, z: 0, yaw: 0, pitch: 0, run: false, jump: false, crouch: false, aim: false, pose: 'none', fov: HANDS.base };
export const hold = (w: World, who: Who, input: Partial<Input>, seconds = 1) => {
  for (let i = 0; i < seconds * TUNE.hz; i++) { w.apply({ t: 'input', who, ...still, ...input }); w.step(); }
};
/** 構えた手のひらのすぐ上に、相手の足もとが見える向き */
export const over = (w: World, who: Who, foot: { x: number; y: number; z: number }) => {
  const eye = w.eyeOf(w.people[who]), d = vec(foot.x - eye.x, foot.y - eye.y, foot.z - eye.z);
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) + Math.atan2(-HANDS.palm.y - HANDS.size.y - 0.004, -HANDS.palm.z) };
};
export const shoot = (w: World, who: Who = 'ki') => {
  w.apply({ t: 'shoot', who, aspect: 16 / 9 });
  return w.album.at(-1)?.photo.changes ?? [];
};
