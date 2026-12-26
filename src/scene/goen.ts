import { Goen } from '../constants/goen';
import { findGreatShrine } from '../constants/greatShrines';
import { GoenLevel, GreatShrine } from '../types';
import { buildHondenStyle } from './honden';
import { ModelBuilder } from './modelBuilder';
import { drawFeatures, drawTorii, isAnimal } from './shrineFeatures';
import { drawYashiro } from './yashiro';

/** もとになった社が決まっていない縁の姿。村の鎮守をかたどる */
const VILLAGE: Omit<GreatShrine, 'features'> = {
  id: 'Q1', name: '', form: 'naga1', roof: 'M', paint: 'A', torii: 's', style: '', rank: '', deity: '', branches: [], prefecture: '', festival: ''
};

const SCENERY = ['mountain', 'snowmountain', 'gate'];

/** ご縁の社。もとになった社の造りと色にならい、祠、社、宮と大きくなる */
export const drawGoen = (b: ModelBuilder, goen: Goen, level: GoenLevel) => {
  const origin = (goen.origin && findGreatShrine(goen.origin.id)) || VILLAGE;
  if (level === 3) {
    drawYashiro(b, { ...origin, features: goen.features });
    return;
  }

  const animal = goen.features.find(isAnimal);
  if (level === 2) {
    drawYashiro(b, { ...origin, form: 'naga1', features: animal ? [animal] : goen.features }, 0.8);
    return;
  }

  // 石を積んだ上の小さな祠
  b.box(0.62, 0.05, 0.6, '#94958f', { at: [0, 0.025, -0.06] });
  b.box(0.5, 0.09, 0.44, '#c3c1b8', { at: [0, 0.09, -0.12] });
  b.box(0.4, 0.06, 0.34, '#d8d6cd', { at: [0, 0.165, -0.13] });
  b.box(0.2, 0.035, 0.12, '#d8d6cd', { at: [0, 0.065, 0.14] });
  const hokora = b.fresh();
  buildHondenStyle(hokora, 'naga1', { roof: origin.roof, paint: origin.paint });
  const box = hokora.bounds();
  const scale = 0.5 / Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
  b.graft(hokora, { at: [0, 0.195, -0.13 - ((box.max.z + box.min.z) / 2) * scale], scale });
  const torii = b.fresh();
  drawTorii(torii, origin.torii);
  b.graft(torii, { at: [0, 0.03, 0.34], scale: 0.26 });
  // 山のような大きな景色は、社に育ってから加える
  const mark = animal ?? goen.features.find(name => !SCENERY.includes(name));
  if (mark) drawFeatures(b, [mark], origin, 0, true);
  b.light(0, 0.36, 0.1);
};
