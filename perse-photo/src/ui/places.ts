// 場所ごとの、当たる形と見え方

import { vec, type Place } from '../engine';
import { mellifont } from '../places/mellifont';
import { whitebox } from '../places/whitebox';
import type { Look } from './stage';

export const places: Record<string, () => Promise<{ place: Place; look: Look; credit: string }>> = {
  whitebox: async () => ({ place: whitebox, credit: '', look: { sun: vec(0.5, 0.75, 0.35), sunColor: 0xfff1dd, sunPower: 2.6, air: 1, shade: [0.5, 0.52, 0.58], probe: vec(0, 2, 0), sky: 0xbfd3e6 } }),
  mellifont: async () => ({
    place: mellifont(await (await fetch('places/mellifont.bin')).arrayBuffer()),
    credit: '背景: HEAT Gaussian Splatting Dataset（Haslbauer ほか）<a href="https://doi.org/10.5281/zenodo.23235204">doi:10.5281/zenodo.23235204</a>、CC BY 4.0、切り出して軽量化。The captures at Mellifont Abbey were done with permission by, in co-operation with, and with assistance from the Office of Public Works, Ireland and the Dept. of Housing Local Government and Heritage, Ireland.　動きと動物: Microsoft Rocketbox（MIT）　小道具: Poly Haven（CC0）',
    look: { sun: vec(-0.43, 1, -0.57), sunColor: 0xfff0d8, sunPower: 3.2, air: 1.7, shade: [0.5, 0.53, 0.6], splat: 'places/mellifont.spz', probe: vec(0, 1.7, 9), sky: 0xa9c0d8 },
  }),
};
