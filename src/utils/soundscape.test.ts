import { LAND_STAGES } from '../constants/shrineParts';
import { Season, Sky } from '../types';
import { getSoundLayers } from './soundscape';

const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
const SKIES: Sky[] = ['dawn', 'day', 'dusk', 'night'];

test('土地が広がるごとに、音が1つずつ増える', () => {
  LAND_STAGES.forEach((_, stage) => expect(getSoundLayers(stage, 'spring', 'day')).toHaveLength(stage + 1));
});

test('どの季節と時刻にも、ちょうど1つの生きものの声がある', () => {
  SEASONS.forEach(season => SKIES.forEach(sky => expect(new Set(getSoundLayers(5, season, sky)).size).toBe(6)));
  expect(getSoundLayers(2, 'autumn', 'night')).toContain('cricket');
  expect(getSoundLayers(2, 'winter', 'night')).toContain('owl');
});

test('忌中は、鈴と楽の音を控える', () => {
  expect(getSoundLayers(5, 'winter', 'day', true)).toEqual(['wind', 'leaves', 'chirps', 'stream']);
});
