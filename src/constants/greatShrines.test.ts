import fs from 'fs';
import path from 'path';
import { PAINTS, ROOFINGS } from '../scene/honden';
import { buildPart } from '../scene/models';
import { isKnownFeature, isKnownTorii } from '../scene/shrineFeatures';
import { findGreatShrine, getGreatShrine, GREAT_SHRINES, REGIONS, toYashiroId } from './greatShrines';
import { isMemorialShrine } from './memorialShrines';
import { getPart } from './shrineParts';

const directory: Array<[string, string]> = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../../public/data/shrines.json'), 'utf8')
).shrines;

test('番号が重ならず、地図の一覧から必ずたどれる', () => {
  const ids = GREAT_SHRINES.flatMap(shrine => [shrine.id, ...shrine.branches]);
  expect(new Set(ids).size).toBe(ids.length);
  const listed = new Set(directory.map(([id]) => id));
  const lost = GREAT_SHRINES.filter(shrine => ![shrine.id, ...shrine.branches].some(id => listed.has(id)));
  expect(lost.map(shrine => shrine.name)).toEqual([]);
});

test('屋根、塗り、鳥居、景色、県に知らない値がない', () => {
  const prefectures = REGIONS.flatMap(region => region.prefectures);
  const isWrong = GREAT_SHRINES.filter(
    ({ roof, paint, torii, features, prefecture }) =>
      !(roof in ROOFINGS && paint in PAINTS && isKnownTorii(torii) && features.every(isKnownFeature) && prefectures.includes(prefecture))
  );
  expect(isWrong.map(shrine => `${shrine.name} ${shrine.torii} ${shrine.features}`)).toEqual([]);
});

test('すべての写しが、1マスに収まる形になる', () => {
  const isTooBig = GREAT_SHRINES.filter(shrine => {
    const { min, max } = buildPart(toYashiroId(shrine), 'winter').bounds();
    const reach = Math.max(-min.x, max.x, -min.z, max.z);
    return !(reach < 0.68 && max.y < 1.4 && min.y > -0.1);
  });
  expect(isTooBig.map(shrine => `${shrine.name} ${shrine.features}`)).toEqual([]);
}, 60000);

test('慰霊の神社は写しの対象にせず、地図には残す', () => {
  expect(GREAT_SHRINES.filter(shrine => isMemorialShrine(shrine.name))).toEqual([]);
  const memorials = directory.map(([, name]) => name).filter(isMemorialShrine);
  expect(memorials).toEqual(expect.arrayContaining(['靖国神社', '広島護国神社', '札幌護国神社', '信濃招魂社']));
  expect(memorials).not.toContain('越中護国八幡宮');
});

test('別の社の番号からも、もとの神社が見つかる', () => {
  const suwa = findGreatShrine('Q135194082');
  expect(suwa?.name).toBe('諏訪大社');
  expect(getGreatShrine('yashiro-Q135194082')).toBeUndefined();
  expect(getPart('yashiro-Q218813').name).toBe('諏訪大社');
});
