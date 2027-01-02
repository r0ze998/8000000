// 1回の遊び。お題と点数だけを決める。画面にも世界にも触れない

import { BODY, PEOPLE, WHO, type Who } from './data';
import { next } from './rng';
import type { Photo, PhotoChange, View } from './types';

export interface Quest { id: string; text: string; tip: string; done(photo: Photo, view: View): boolean }

const isPerson = (c: PhotoChange) => c.id in PEOPLE;
const some = (f: (c: PhotoChange) => boolean) => (p: Photo) => p.who === 'ki' && p.changes.some(f);

export const QUESTS: Quest[] = [
  { id: 'palm', text: '友達を手のひらに乗せる', tip: '足もとを手のひらに重ねて撮る', done: some((c) => isPerson(c) && c.held) },
  { id: 'pebble', text: '大岩を小石にする', tip: 'Q でつまむ手に。岩を指のあいだへ', done: some((c) => c.id.startsWith('boulder') && c.to < 0.3) },
  { id: 'huge', text: '何かを3mより大きくする', tip: 'すぐそばでつまみ、空に重ねてもう一度撮る', done: some((c) => c.to > 3 && c.to > c.from * 1.3) },
  { id: 'three', text: '1枚で3つ変える', tip: '手のひらの上に、奥のものまで重ねる', done: (p) => p.who === 'ki' && p.changes.length >= 3 },
  { id: 'me', text: '自分が小人になる', tip: 'T で友達に撮ってもらう', done: (p) => p.who !== 'ki' && p.changes.some((c) => c.id === 'ki' && c.to < 0.9) },
  { id: 'animal', text: '動物を手に乗せる', tip: '牛と犬とカモがいる', done: some((c) => c.held && /^(cow|dog|duck)/.test(c.id)) },
  { id: 'giant', text: '友達を巨人にする', tip: 'そばの友達をつまんで、遠くに重ねる', done: some((c) => isPerson(c) && c.to > 2.6 && c.to > c.from) },
  { id: 'nest', text: '小人のまま、友達を手に乗せる', tip: '小さくなってから、手のひらに重ねる', done: (p, v) => v.people.ki.scale < 0.5 && p.who === 'ki' && p.changes.some((c) => isPerson(c) && c.held) },
  { id: 'tiny', text: '友達を7cmより小さくする', tip: '遠くにいるほど小さくなる', done: some((c) => isPerson(c) && c.to < 0.07) },
  { id: 'duck', text: 'アヒルを2mにする', tip: 'しゃがんで近くでつまみ、空に重ねる', done: some((c) => c.id.startsWith('rubberduck') && c.to > 2) },
];

/** 写真1枚のびっくり度。大きさが大きく変わるほど、いくつも変わるほど高い */
export const wow = (p: Photo) => Math.round(p.changes.reduce((n, c) => n + Math.min(6, Math.abs(Math.log2(c.to / c.from))) * (isPerson(c) ? 30 : 20), 0) * (1 + 0.5 * Math.max(0, p.changes.length - 1)) / 10) * 10;

export const QUEST_POINTS = 300;
const SHOWN = 3;

export class Round {
  score = 0;
  left: number;
  readonly cleared: Quest[] = [];
  open: Quest[];
  private readonly rest: Quest[];

  constructor(seconds: number, seed: number) {
    this.left = seconds;
    // 最初の3つは、規則を順に覚えるための決まった並び。残りは毎回ちがう
    const rng = { seed }, rest = QUESTS.slice(SHOWN);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(next(rng) * (i + 1)); [rest[i], rest[j]] = [rest[j]!, rest[i]!]; }
    this.open = QUESTS.slice(0, SHOWN);
    this.rest = rest;
  }

  /** 写真を採点し、かなったお題を返す。空いた所には次のお題が入る */
  judge(photo: Photo, view: View): { points: number; done: Quest[] } {
    if (this.left <= 0) return { points: 0, done: [] };
    const done = this.open.filter((q) => q.done(photo, view)), points = (photo.who === 'ki' ? wow(photo) : 0) + done.length * QUEST_POINTS;
    this.open = this.open.flatMap((q) => { if (!done.includes(q)) return [q]; const n = this.rest.shift(); return n ? [n] : []; });
    this.cleared.push(...done);
    this.score += points;
    return { points, done };
  }

  /** 終わった瞬間だけ true */
  tick(dt: number): boolean { const was = this.left; this.left = Math.max(0, was - dt); return was > 0 && this.left === 0; }
}

/** これより小さければ、もう小人 */
export const SMALL = 0.6;

/** 撮り合い。ふつうの大きさの友達を小人にした数を競う */
export class Duel {
  readonly score = Object.fromEntries(WHO.map((w) => [w, 0])) as Record<Who, number>;
  /** 撮られて小人になった回数 */
  readonly lost = Object.fromEntries(WHO.map((w) => [w, 0])) as Record<Who, number>;
  constructor(public left: number, from?: { score: Record<Who, number>; lost: Record<Who, number> }) { if (from) for (const w of WHO) { this.score[w] = Number(from.score?.[w]) || 0; this.lost[w] = Number(from.lost?.[w]) || 0; } }

  /** この写真で小人にした人たち */
  judge(photo: Photo): Who[] {
    if (this.left <= 0) return [];
    const hit = photo.changes.filter((c) => c.id in PEOPLE && c.id !== photo.who && c.from >= BODY.height * SMALL && c.to < BODY.height * SMALL).map((c) => c.id as Who);
    this.score[photo.who] += hit.length;
    for (const w of hit) this.lost[w]++;
    return hit;
  }
  /** 多い順。同じ数なら、やられた回数の少ない順 */
  get ranks(): Who[] { return [...WHO].sort((a, b) => this.score[b] - this.score[a] || this.lost[a] - this.lost[b]); }
  tick(dt: number): boolean { const was = this.left; this.left = Math.max(0, was - dt); return was > 0 && this.left === 0; }
}
