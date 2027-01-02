// 実写の場所でも、物が床を抜けず、歩く道がつながっているか

import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WHO, World } from '../src/engine';
import { mellifont } from '../src/places/mellifont';
import { groundAt, readMesh } from '../src/places/mesh';

const file = fs.readFileSync(new URL('../public/places/mellifont.bin', import.meta.url));
const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer;

describe('メリフォント修道院跡', () => {
  it('当たり判定は1万面台に収まる', () => { expect(readMesh(data).faces.length / 3).toBeLessThan(15000); });

  it('置いた物が、3秒たっても地面に乗っている', async () => {
    const world = await World.create(mellifont(data)), mesh = readMesh(data);
    for (let i = 0; i < 180; i++) world.step();
    for (const p of world.view().props) expect(p.at.y, p.id).toBeGreaterThan((groundAt(mesh, p.at.x, p.at.z, 2) ?? -1) - 0.25);
  });

  it('友達は40秒歩き回っても、世界の外へ出ず、動けなくもならない', async () => {
    const world = await World.create(mellifont(data)), walked = Object.fromEntries(WHO.map((w) => [w, 0]));
    for (let i = 0; i < 2400; i++) { world.step(); for (const w of WHO) walked[w]! += world.people[w].speed / 60; }
    for (const w of WHO.slice(1)) { expect(walked[w], w).toBeGreaterThan(8); expect(world.people[w].at.y, w).toBeGreaterThan(-1); }
  });
});
