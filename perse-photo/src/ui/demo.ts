// 台本どおりに遊ばせる。人と同じ Controls を動かすだけで、世界には触らない。
// 録画と、毎回同じ条件での速さの計測に使う

import { HANDS, clamp, len, sub, type Vec } from '../engine';
import type { Game } from './game';

type Play = Generator<void, void>;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function* wait(seconds: number): Play { for (let i = 0; i < seconds * 60; i++) yield; }
function* face(g: Game, to: () => [number, number], seconds: number): Play {
  const c = g.controls, n = Math.round(seconds * 60), y0 = c.yaw, p0 = c.pitch;
  for (let i = 1; i <= n; i++) { const t = i / n, e = t * t * (3 - 2 * t), [y, p] = to(); c.yaw = y0 + wrap(y - y0) * e; c.pitch = p0 + (p - p0) * e; yield; }
}
const at = (g: Game, p: Vec): [number, number] => { const d = sub(p, g.now.people.ki.eye); return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))]; };
export const look = (g: Game, p: Vec, seconds = 0.8) => face(g, () => at(g, p), seconds);
export const where = (g: Game, id: string): Vec => g.now.props.find((p) => p.id.startsWith(id))?.at ?? g.now.people[id as 'aka'].at;
export function* go(g: Game, x: number, z: number, run = false, near = 0.25): Play {
  for (let i = 0; i < 600; i++) {
    const me = g.now.people.ki.at, dx = x - me.x, dz = z - me.z;
    if (Math.hypot(dx, dz) < near) break;
    const c = g.controls;
    c.yaw += clamp(wrap(Math.atan2(-dx, -dz) - c.yaw), -0.06, 0.06); c.pitch *= 0.94;
    c.force = { z: -1, x: 0, run };
    yield;
  }
  g.controls.force = {};
}
/** 手のひらに、足もとが乗って見えるように向ける */
export const onPalm = (g: Game, id: string, seconds = 1.1, side = 0) => face(g, () => {
  const [y, p] = at(g, where(g, id)), s = Math.tan(g.controls.fov / 2) / Math.tan(HANDS.base / 2);
  return [y + side, p + Math.atan2(-HANDS.palm.y * s - HANDS.size.y * 0.8, -HANDS.palm.z)];
}, seconds);
/** 指のあいだに、真ん中が入って見えるように向ける */
export const inPinch = (g: Game, id: string, up: number, seconds = 1.1) => face(g, () => {
  const p = where(g, id), s = Math.tan(g.controls.fov / 2) / Math.tan(HANDS.base / 2), [y, v] = at(g, { ...p, y: p.y + up });
  return [y, v - Math.atan2(HANDS.pinch.y * s, -HANDS.pinch.z)];
}, seconds);
export function* aim(g: Game, pose: 'palm' | 'pinch' | 'none', zoom = HANDS.base): Play { g.controls.pose = pose; g.controls.zoom = zoom; g.controls.setAim(true); yield* wait(0.4); }
export function* snap(g: Game, hold = 1.6): Play { g.press('shoot'); yield* wait(hold); }
export function* lower(g: Game): Play { g.controls.setAim(false); yield* wait(0.35); }
export const far = (g: Game, id: string) => len(sub(where(g, id), g.now.people.ki.at));
/** 友達が下を向けたまま止まって見えるあいだ待つ */
export function* follow(g: Game, id: string, seconds: number): Play { for (let i = 0; i < seconds * 6; i++) yield* onPalm(g, id, 1 / 6); }

export const demos: Record<string, (g: Game) => Play> = {
  // 白箱でひととおり
  *basic(g) {
    yield* wait(0.5);
    yield* aim(g, 'palm'); yield* onPalm(g, 'aka'); yield* follow(g, 'aka', 0.6); yield* snap(g, 2);
    yield* lower(g); yield* wait(1);
    yield* look(g, where(g, 'barrel'), 0.8); g.press('throw'); yield* wait(3);
    yield* aim(g, 'pinch'); yield* inPinch(g, 'barrel', 0.4); yield* wait(0.3); yield* snap(g, 2);
    yield* lower(g); g.press('throw'); yield* wait(2);
  },
  // 実写の場所で、小さくする、投げる、大きくする、撮ってもらう
  *tour(g) {
    yield* wait(0.6);
    yield* aim(g, 'palm'); yield* onPalm(g, 'midori'); yield* follow(g, 'midori', 0.5); yield* snap(g, 1.8);
    yield* lower(g); yield* wait(0.8); g.press('put'); yield* wait(2.2);
    yield* go(g, 1, 11.5);
    yield* look(g, where(g, 'boulder'));
    yield* aim(g, 'pinch'); yield* inPinch(g, 'boulder', 0.7); yield* wait(0.3); yield* snap(g, 1.6);
    yield* lower(g); yield* wait(0.6);
    yield* face(g, () => [0.9, 0.05], 1);
    yield* aim(g, 'pinch'); yield* wait(0.3); yield* snap(g, 4);
    yield* lower(g); yield* wait(1);
    g.press('call'); yield* wait(5);
    g.controls.force = { jump: true }; yield; g.controls.force = {}; yield* wait(3);
  },
  // 近くでアヒルをつまみ、空に重ねて撮る。近くでつまむほど、大きくなる
  *duck(g) {
    yield* wait(0.3);
    const d = where(g, 'rubberduck'), me = g.now.people.ki.at, k = 1.15 / Math.hypot(d.x - me.x, d.z - me.z);
    yield* go(g, d.x + (me.x - d.x) * k, d.z + (me.z - d.z) * k);
    g.controls.force = { crouch: true }; yield* look(g, d, 0.7);
    yield* aim(g, 'pinch'); yield* inPinch(g, 'rubberduck', 0.12); yield* wait(0.3); yield* snap(g, 1.5);
    yield* lower(g); g.controls.force = {};
    yield* face(g, () => [0.5, 0.1], 1.1);
    yield* aim(g, 'pinch'); yield* face(g, () => [0.62, 0.3], 0.8); yield* wait(0.4); yield* snap(g, 1.3);
    yield* lower(g); yield* look(g, where(g, 'rubberduck'), 0.5); yield* wait(4);
  },
  // すぐそばの友達をつまみ、塔の横に重ねて撮ると、巨人になる
  *giant(g) {
    yield* wait(0.3);
    const d = where(g, 'aka'), me = g.now.people.ki.at, k = 2.9 / Math.hypot(d.x - me.x, d.z - me.z);
    yield* go(g, d.x + (me.x - d.x) * k, d.z + (me.z - d.z) * k);
    yield* aim(g, 'pinch'); yield* inPinch(g, 'aka', 0.95); yield* wait(0.3); yield* snap(g, 1.4);
    yield* lower(g); yield* face(g, () => [-0.9, 0.05], 0.8);
    yield* aim(g, 'pinch'); yield* face(g, () => [-1.0, 0.22], 0.6); yield* wait(0.3); yield* snap(g, 1.8);
    yield* lower(g);
    for (let i = 0; i < 10; i++) { const a = where(g, 'aka'); yield* look(g, { ...a, y: a.y + 2 }, 0.7); }
  },
  // 自分が小さくなって、歩き回る
  *tiny(g) {
    yield* wait(0.3); yield* look(g, where(g, 'aka'), 0.6);
    g.press('call'); yield* wait(4);
    yield* look(g, { ...where(g, 'aka'), y: where(g, 'aka').y + 1.2 }, 0.7); yield* wait(1.2);
    g.controls.force = { jump: true }; yield; g.controls.force = {}; yield* wait(2.5);
    yield* look(g, { ...where(g, 'aka'), y: where(g, 'aka').y + 1.2 }, 0.9); yield* wait(1.2);
    yield* look(g, where(g, 'rubberduck'), 0.9); yield* go(g, where(g, 'rubberduck').x, where(g, 'rubberduck').z, true, 0.5); yield* wait(1);
    const pal = (['aka', 'midori', 'ao'] as const).filter((w) => far(g, w) > 1.2).sort((a, b) => far(g, a) - far(g, b))[0] ?? 'aka';
    yield* aim(g, 'palm'); yield* onPalm(g, pal, 0.6); yield* follow(g, pal, 0.8); yield* snap(g, 2.5); yield* lower(g); yield* wait(3);
  },
  // 決まった筋なしに、75秒遊ぶ。近くの友達や物を、順に撮っていく
  *wild(g) {
    const list = ['aka', 'cow', 'midori', 'gnome', 'ao', 'boulder', 'dog', 'aka', 'barrel', 'midori', 'duck1', 'ao'];
    for (let i = 0; i < list.length; i++) {
      if (!g.now.props.some((p) => p.id.startsWith(list[i]!)) && !(list[i]! in g.now.people)) continue; // 場所によって、無い物もある
      const id = list[i]!, pinch = i % 3 === 1, p = where(g, id), d = far(g, id);
      if (g.now.people.ki.heldBy) { g.controls.force = { jump: true }; yield; g.controls.force = {}; yield* wait(1); }
      if (d < 2.2 && !pinch) continue; // 近すぎて足もとが写らない
      if (d > 11) yield* go(g, p.x + ((g.now.people.ki.at.x - p.x) * 7) / d, p.z + ((g.now.people.ki.at.z - p.z) * 7) / d, true, 0.6);
      yield* look(g, where(g, id), 0.5);
      yield* aim(g, pinch ? 'pinch' : 'palm');
      if (pinch) { yield* inPinch(g, id, 0.6, 0.7); yield* inPinch(g, id, 0.6, 0.2); } else { yield* onPalm(g, id, 0.7); yield* onPalm(g, id, 0.2); }
      yield* snap(g, 1.3); yield* lower(g); yield* wait(0.5);
      if (i % 2) {
        yield* aim(g, 'pinch'); yield* face(g, () => [g.controls.yaw + 0.02, 0.16], 0.5); yield* snap(g, 1.6); yield* lower(g); yield* wait(0.8);
      } else { g.press('throw'); yield* wait(1.2); }
    }
  },
  // 撮り合い。近くの友達を狙い、狙われたら横へ走る
  *duel(g) {
    const turnOf = (yaw: number): [number, number] => [yaw, 0];
    for (let i = 0; i < 400 && !g.over; i++) {
      const me = g.now.people.ki;
      if (me.heldBy) { yield* wait(1.6); g.controls.force = { jump: true }; yield; g.controls.force = {}; yield* wait(0.6); continue; }
      if (g.hunted) { const a = Math.atan2(me.at.x + 1, me.at.z - 9) + 1.3; yield* face(g, () => turnOf(a), 0.25); g.controls.force = { z: -1, run: true }; yield* wait(1.7); g.controls.force = {}; continue; }
      const seen = (['aka', 'midori', 'ao'] as const).filter((w) => g.now.people[w].scale > 0.6 && !g.now.people[w].heldBy && !g.now.people[w].parts && far(g, w) > 2.4 && g.sees(w)).sort((a, b) => far(g, a) - far(g, b))[0];
      if (!seen) { const a = g.controls.yaw + 1.1; yield* go(g, -1 + Math.sin(i) * 3, 10 + Math.cos(i) * 2, true, 1.5); yield* face(g, () => turnOf(a), 0.5); continue; }
      yield* look(g, where(g, seen), 0.25);
      yield* aim(g, 'palm'); yield* onPalm(g, seen, 0.35); yield* wait(0.45); yield* snap(g, 1.1); yield* lower(g); // 人なみに、切るのが少し遅れる
      if (i % 2) g.press('throw');
      yield* wait(0.5);
    }
    yield* wait(5);
  },
};
