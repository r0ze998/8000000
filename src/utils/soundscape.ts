// 島を眺めている間の音。土地が広がるほど、音の種類が1つずつ増える。
// 何が鳴るかだけを決め、鳴らすのは useSoundscape が受け持つ

import { Season, Sky } from '../types';

export type SoundLayer = 'wind' | 'leaves' | 'chirps' | 'warbler' | 'cicada' | 'cricket' | 'frogs' | 'owl' | 'stream' | 'bell' | 'sho';

/** その季節と時刻に聞こえる、生きものの声 */
const findVoice = (season: Season, sky: Sky): SoundLayer => {
  if (sky === 'night') return season === 'summer' ? 'frogs' : season === 'autumn' ? 'cricket' : 'owl';
  if (season === 'spring') return 'warbler';
  if (sky === 'dusk') return season === 'summer' ? 'cicada' : season === 'autumn' ? 'cricket' : 'chirps';
  return 'chirps';
};

/** 土地の段階 (0〜5) で重なる音。忌中は、鈴と楽の音を控える */
export const getSoundLayers = (stage: number, season: Season, sky: Sky, isResting = false): SoundLayer[] => {
  const layers: SoundLayer[] = ['wind', 'leaves', findVoice(season, sky), 'stream', 'bell', 'sho'];
  return layers.slice(0, Math.max(0, stage) + 1).filter(layer => !(isResting && (layer === 'bell' || layer === 'sho')));
};
