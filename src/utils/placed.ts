// 置いたものの形を確かめる。保存した記録と、招かれたリンクの両方で使う

import { parseCharm } from '../constants/charms';
import { parseGoenPart } from '../constants/goen';
import { getGreatShrine } from '../constants/greatShrines';
import { LAND_STAGES, PARTS } from '../constants/shrineParts';
import { isTreeId } from '../constants/trees';
import { PartId, PlacedPart } from '../types';

const MAX_RADIUS = Math.max(...LAND_STAGES.map(stage => stage.radius));

export const isPartId = (value: unknown): value is PartId =>
  typeof value === 'string' &&
  (PARTS.some(part => part.id === value) || isTreeId(value) || getGreatShrine(value) !== undefined || parseGoenPart(value) !== null || parseCharm(value) !== null);

export const isPlaced = (value: unknown): value is PlacedPart =>
  typeof value === 'object' &&
  value !== null &&
  hasShape(value as Record<string, any>);

const hasShape = (value: Record<string, any>) =>
  isPartId(value.partId) &&
  [value.x, value.y].every(n => Number.isInteger(n) && Math.abs(n) <= MAX_RADIUS) &&
  !(value.x === 0 && value.y === 0) &&
  [0, 1, 2, 3].includes(value.rotation);

