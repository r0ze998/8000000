// 画面なしで撮り合いをさせ、「立ち止まると撮られ、走れば外れるか」「友達どうしで差がつきすぎないか」を見る
//   npx vite-node scripts/duel.ts [回数=4]
import fs from 'node:fs';
import { Duel, HANDS, WHO, World, type Input } from '../src/engine';
import { mellifont } from '../src/places/mellifont';

const b = fs.readFileSync(new URL('../public/places/mellifont.bin', import.meta.url)), rounds = Number(process.argv[2] ?? 4);
const place = mellifont(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
for (const how of ['立ち止まる', '狙われたら走る'] as const) {
  let aimed = 0, hit = 0; const score = Object.fromEntries(WHO.map((w) => [w, 0])), shots = { n: 0, hit: 0 };
  for (let r = 0; r < rounds; r++) {
    const w = await World.create(place, 100 + r, ['ki'], true), d = new Duel(90);
    let run = 0, yaw = 0, threat = 0;
    while (!d.tick(1 / 60)) {
      const me = w.people.ki, c = Math.atan2(me.at.x, me.at.z - 9);
      if (run > 0) run--; else yaw = c + 1.2; // 芝生の真ん中をまわるように走る
      const input: Input = { x: 0, z: how === '狙われたら走る' && run > 0 ? -1 : 0, yaw, pitch: 0, run: true, jump: !!me.grip, crouch: false, aim: false, pose: 'none', fov: HANDS.base };
      w.apply({ t: 'input', who: 'ki', ...input });
      for (const e of w.step()) {
        if (e.t === 'ready' && e.target === 'ki') { aimed++; threat = 120; run = 130; }
        if (e.t === 'photo') { const got = d.judge(e.photo); shots.n++; if (got.length) shots.hit++; if (got.includes('ki') && threat > 0) hit++; }
      }
      threat--;
    }
    for (const x of WHO) score[x]! += d.score[x];
  }
  console.log(`${how}: 狙われた ${aimed}回、小人にされた ${hit}回（${Math.round((hit / Math.max(1, aimed)) * 100)}%）　友達の写真 ${shots.n}枚のうち当たり ${shots.hit}枚　点 ${JSON.stringify(score)}`);
}
