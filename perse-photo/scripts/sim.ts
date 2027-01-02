// 画面なしで何百枚も撮らせ、「撮ると何が起きるか」の偏りを見る
//   npx vite-node scripts/sim.ts [枚数=300] [種=1]

import fs from 'node:fs';
import { HANDS, WHO, World, clamp, type Input } from '../src/engine';
import { mellifont } from '../src/places/mellifont';

const shots = Number(process.argv[2] ?? 300), b = fs.readFileSync(new URL('../public/places/mellifont.bin', import.meta.url));
let s = Number(process.argv[3] ?? 1);
const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const place = mellifont(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
const tally = { none: 0, one: 0, more: 0, small: 0, big: 0, huge: 0, held: 0, extra: 0 };
let world = await World.create(place, s);
for (let n = 0; n < shots; n++) {
  if (n % 25 === 0) world = await World.create(place, s);
  const me = world.people.ki, pose = rand() < 0.55 ? 'palm' : 'pinch';
  let input: Input = { x: 0, z: 0, yaw: me.input.yaw, pitch: 0, run: true, jump: false, crouch: false, aim: false, pose: 'none', fov: HANDS.base };
  const step = (ticks: number) => { for (let i = 0; i < ticks; i++) { world.apply({ t: 'input', who: 'ki', ...input }); world.step(); } };
  // 少し歩き、だれか（何か）に向けて、だいたいの見当で構えて撮る。狙いは少しずれる
  input = { ...input, yaw: rand() * 6.28, z: -1 }; step(50);
  const held = world.heldBy('ki').length > 0 && rand() < 0.5, things = [...WHO.slice(1), ...world.props.keys()], id = things[Math.floor(rand() * things.length)]!;
  const v = world.view(), t = v.props.find((p) => p.id === id)?.at ?? v.people[id as 'aka'].at, e = world.eyeOf(me);
  const yaw = Math.atan2(e.x - t.x, e.z - t.z), pitch = Math.atan2(t.y - e.y, Math.hypot(t.x - e.x, t.z - e.z));
  input = { ...input, z: 0, run: false, aim: true, pose: held ? 'pinch' : pose, yaw: yaw + (rand() - 0.5) * 0.05, pitch: clamp(held ? 0.1 + rand() * 0.3 : pitch + (pose === 'palm' ? 0.25 : 0.03) + (rand() - 0.5) * 0.05, -1.4, 1.4) };
  if (!held && world.heldBy('ki').length) world.apply({ t: 'drop', who: 'ki', throw: true });
  step(40);
  world.apply({ t: 'shoot', who: 'ki', aspect: 16 / 9 });
  const got = world.step().flatMap((x) => (x.t === 'photo' && x.photo.who === 'ki' ? x.photo.changes : []));
  tally[got.length === 0 ? 'none' : got.length === 1 ? 'one' : 'more']++;
  if (got.some((c) => c.id !== id && !(held && c.held))) tally.extra++;
  for (const c of got) { const k = c.to / c.from; if (k < 0.5) tally.small++; if (k > 2) tally.big++; if (c.to > 2.5) tally.huge++; if (c.held) tally.held++; }
  step(60);
}
const pct = (n: number) => `${Math.round((n / shots) * 100)}%`;
console.log(`${shots}枚: 何も起きない ${pct(tally.none)}　1つ変わる ${pct(tally.one)}　2つ以上変わる ${pct(tally.more)}\n狙っていない物まで変わった ${pct(tally.extra)}\n半分以下に縮んだ ${tally.small}回　2倍以上に膨らんだ ${tally.big}回　2.5mを超えた ${tally.huge}回　手に収まった ${tally.held}回`);
