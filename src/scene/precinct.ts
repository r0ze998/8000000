import * as THREE from 'three';
import { PartId, PlacedPart, Season } from '../types';
import { buildHonden, buildPart } from './models';
import { Stage } from './stage';
import { buildLand } from './terrain';

/** 土地と社殿。地面は、上に置いた物に合わせて変わる */
export const createLand = (stage: Stage, radius: number, season: Season, ground: Map<string, PartId>, flowers?: string[]): THREE.Group => {
  const land = stage.createObject(buildLand(radius, season, ground, flowers), false);
  const honden = stage.createObject(buildHonden(radius, season));
  land.userData.honden = honden;
  land.add(honden);
  return land;
};

export const createPlaced = (stage: Stage, item: PlacedPart, season: Season, hung?: number): THREE.Group => {
  const object = stage.createObject(buildPart(item.partId, season, hung));
  object.position.set(item.x, 0, item.y);
  object.rotation.y = -item.rotation * (Math.PI / 2);
  return object;
};
