import { GreatShrine } from '../types';
import { buildHondenStyle } from './honden';
import { ModelBuilder } from './modelBuilder';
import { drawFeatures, drawTorii } from './shrineFeatures';

/** 実在の神社の写し。本殿の様式、葺き方、塗り、鳥居、土地の景色を1マスにまとめる。size で本殿だけを小さくする */
export const drawYashiro = (b: ModelBuilder, shrine: GreatShrine, size = 1) => {
  const { features } = shrine;
  const onWater = features.some(name => ['sea', 'lake', 'pond', 'cliff', 'meoto', 'torii-rock'].includes(name));
  if (!onWater) {
    b.box(0.98, 0.022, 0.98, '#a9a698', { at: [0, 0.011, 0], ground: true });
    b.box(0.94, 0.02, 0.94, shrine.paint === 'S' ? '#efeade' : '#ddd8c8', { at: [0, 0.024, 0], ground: true });
    b.box(0.2, 0.008, 0.36, '#c7c2b1', { at: [0, 0.036, 0.29], ground: true });
  }
  const { raise, hasFront } = drawFeatures(b, features, shrine, Number(shrine.id.slice(1)) % 97);
  const base = Math.max(0.034, raise);
  if (raise && onWater && !features.includes('cliff')) b.box(0.84, raise, 0.62, '#b9b5a4', { at: [0, raise / 2, -0.14] });

  // 様式で大きさが違うので、マスの奥側に収まるよう縮める
  const honden = b.fresh();
  buildHondenStyle(honden, shrine.form, {
    roof: shrine.roof,
    paint: shrine.paint,
    chidori: features.includes('chidori'),
    kara: features.includes('kara'),
  });
  const box = honden.bounds();
  const width = box.max.x - box.min.x;
  const depth = box.max.z - box.min.z;
  const hasPeak = features.some(name => ['fuji', 'miwa', 'mountain', 'snowmountain', 'cave', 'fall', 'castle'].includes(name));
  const hasFall = features.includes('fall');
  const isNarrow = hasFall || features.includes('castle');
  const crowded = features.includes('pagoda2') || features.includes('pagoda') || features.includes('pagoda13');
  const scale = Math.min((isNarrow ? 0.62 : crowded ? 0.68 : 0.86) / width, 0.66 / depth, (hasPeak ? 0.6 : 0.78) / box.max.y, 0.66) * size;
  const middle = (box.max.z + box.min.z) / 2;
  b.graft(honden, { at: [isNarrow ? 0.12 : crowded ? -0.09 : 0, base, (hasPeak ? -0.08 : -0.13) - middle * scale], scale });

  if (!hasFront) {
    const torii = b.fresh();
    drawTorii(torii, shrine.torii);
    b.graft(torii, { at: [0, 0.03, 0.4], scale: features.includes('bigtorii') ? 0.48 : 0.32 });
  }
  b.light(0, base + 0.2, 0.2);
};
