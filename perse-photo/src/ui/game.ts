// 世界を1刻みずつ進め、見た目と音と写真につなぐ

import * as THREE from 'three';
import { BODY, Duel, HANDS, HULLS, PEOPLE, PROPS, type PropKind, type Vec, Round, SMALL, TUNE, World, type Photo, type GameEvent, WHO, type Place, type View, type Who } from '../engine';
import type { Live } from '../net/mirror';
import { called, my, nameOf } from './me';
import { keep, prefs } from './prefs';
import { Actors } from './actors';
import { Controls, type Act } from './controls';
import { Hud } from './hud';
import { Sound } from './sound';
import { Stage, type Look } from './stage';

const DT = 1 / TUNE.hz;
/** 物の高さと、半分の幅 */
const SIZES = Object.fromEntries(Object.entries(HULLS).map(([k, ps]) => [k, { tall: Math.max(...ps.map((p) => p.y)), wide: Math.max(...ps.map((p) => Math.abs(p.x))) }])) as Record<PropKind, { tall: number; wide: number }>;
/** 始まる前の3秒 */
const COUNT = 3;
const WORDS = {
  held: ['えっ、手の上！？', 'ちょっと、揺らさないで！', 'きみ、でかっ！'], small: ['ちっちゃ！？', 'あれ、草が高い', 'まわりが大きい！'], big: ['うわ、高い！', 'みんな小さいなあ', '足もと、気をつけて！'], fall: ['ぐえっ', 'いたた…', 'うわあっ'],
};

export class Game {
  readonly controls: Controls;
  sound: Sound | null = null;
  /** 録画のとき、音を後から作るための控え */
  readonly log: { at: number; name: string; args: unknown[] }[] = [];
  private before: View; now: View;
  private left = 0; time = 0;
  private acts: Act[] = [];
  private sway = 9; private shake = 0;
  private stride = 0; private steps = 0;
  private learned = new Set<string>();
  /** 友達のひとこと */
  private readonly words = new Map<Who, { text: string; left: number }>();
  private talk = 0;

  /** お題つきの1回。自由に遊ぶときは null */
  round: Round | null = null;
  /** 撮り合いの1回 */
  duel: Duel | null = null;
  /** いま自分を狙っている友達と、切られるまでの秒 */
  private readonly threats = new Map<Who, number>();
  over = false;
  private rounds = 0;

  private constructor(private world: Live, readonly stage: Stage, readonly actors: Actors, readonly hud: Hud, private readonly canvas: HTMLCanvasElement) {
    this.before = this.now = world.view();
    this.controls = new Controls(canvas, (a) => this.acts.push(a), () => { hud.aim(this.controls.aim); this.play('aim', this.controls.aim); });
    this.controls.yaw = world.place.people[my.who].yaw;
  }

  static async create(canvas: HTMLCanvasElement, root: HTMLElement, place: Place, look: Look, fine: boolean, progress: (part: number) => void) {
    const stage = new Stage(canvas, place, look, fine), actors = new Actors(stage, look.splat ? 0xb9ae98 : 0xcfcac0);
    const world = await World.create(place);
    await actors.load(place.props.map((p) => p.kind), (p) => progress(p * 0.35));
    await stage.load((p) => progress(0.35 + p * 0.65));
    const game = new Game(world, stage, actors, new Hud(root), canvas);
    game.show(1, 0);
    await stage.warm();
    return game;
  }

  /** 世界をはじめに戻して、1回を始める。離れて遊ぶときは、部屋が用意した世界 live を受け取る */
  async begin({ seconds, versus = false, live, from, count = true }: { seconds: number; versus?: boolean; live?: Live; from?: { score: Record<Who, number>; lost: Record<Who, number> }; count?: boolean }) {
    this.world = live ?? await World.create(this.world.place, 7 + this.rounds, ['ki'], versus);
    this.threats.clear(); this.picture = null; this.lock = null; this.marked = -1;
    this.before = this.now = this.world.view();
    this.acts.length = 0; this.words.clear(); this.actors.stars.clear(); this.actors.seat(); this.hud.reset();
    this.controls.yaw = this.world.place.people[my.who].yaw; this.controls.pitch = 0; this.controls.setAim(false);
    this.over = false; this.sway = 9; this.shake = 0; this.left = 0;
    this.wait = count && seconds > 0 ? COUNT : 0;
    this.rounds++;
    this.duel = versus ? new Duel(seconds, from) : null;
    if (this.duel) { this.hud.ranks(this.duel, this.now); this.hud.time(this.duel.left, ''); }
    this.round = seconds > 0 && !versus ? new Round(seconds, 5 + this.rounds * 77) : null;
    if (this.round) { this.hud.quests(this.round); this.hud.time(this.round.left, `${this.round.score}点`); }
  }
  /** 部屋で遊ぶとき、世界を進める前と後に呼ぶ */
  net: { before(): void; after(v: View, e: GameEvent[]): void } | null = null;
  /** その席の人は、自分の声で話せるか */
  speaks: (w: Who) => boolean = () => false;
  /** 人が座っているか */
  human: (w: Who) => boolean = () => false;
  private wait = 0;
  /** 撮った瞬間の絵。結果が届くまで取っておく */
  private picture: HTMLCanvasElement | null = null;
  /** いま切れば変わるもの */
  private lock: string | null = null; private looked = 0;
  private marked = -1;
  /** 終わって結果が出たときに呼ぶ */
  ended: () => void = () => undefined;

  get hunted() { return this.threats.size > 0; }
  /** 自分の目から、その友達が見えるか */
  sees(w: Who) { return this.world.clear(this.now.people[my.who].eye, this.now.people[w].eye); }

  /** マイクの入り切り。部屋に入ったときに差し替える */
  mic: () => void = () => undefined;
  private holding() { return [...this.now.props, ...Object.values(this.now.people)].some((x) => x.heldBy === my.who); }

  press(a: Act) { this.acts.push(a); }

  private play(name: 'shutter' | 'aim' | 'change' | 'thud' | 'rip' | 'ready' | 'oof' | 'whoosh' | 'step' | 'voice' | 'fanfare' | 'tickTock' | 'finish' | 'lock' | 'caught', ...args: unknown[]) {
    this.log.push({ at: this.time, name, args });
    if (this.sound) (this.sound[name] as (...a: unknown[]) => void)(...args);
  }

  private tick() {
    const { world, controls } = this;
    this.before = this.now;
    world.apply({ t: 'input', who: my.who, ...controls.input() });
    for (const a of this.acts.splice(0)) {
      if (this.over) continue;
      if (a === 'shoot' && controls.aim) {
        this.picture = this.hud.copy(this.canvas);
        world.apply({ t: 'shoot', who: my.who, aspect: this.stage.camera.aspect });
        this.hud.blink(); this.play('shutter'); this.learned.add('shoot');
        this.sway = 0;
      } else if (a === 'mic') this.mic(); else if (a === 'rip') world.apply({ t: 'rip', who: my.who });
      else if (a === 'call' && !this.duel) { world.apply({ t: 'call', who: my.who }); this.learned.add('call'); } else if (a === 'put' || a === 'throw') {
        if (!this.holding()) continue;
        world.apply({ t: 'drop', who: my.who, throw: a === 'throw' }); this.play('whoosh'); this.learned.add('throw');
      } else if (a === 'pose') this.learned.add('pose');
    }
    this.net?.before();
    const events = world.step();
    this.now = world.view();
    this.net?.after(this.now, events);
    for (const e of events) this.hear(e);
    this.time += DT;
    const me = this.now.people[my.who];
    this.stride += me.grounded && !me.heldBy ? (me.speed * DT) / (0.75 * me.scale ** 0.6) : 0;
    if (this.stride > 1) { this.stride = 0; this.play('step', me.scale, this.steps++); }
    this.hint();
    const r = this.round ?? this.duel;
    for (const [w, t] of this.threats) if (t < DT || this.now.people[w].heldBy || this.now.people[w].parts) this.threats.delete(w); else this.threats.set(w, t - DT);
    if (r && !this.over) {
      // 時計は世界の刻みで数える。離れていても、同じ時に終わる
      const s = Math.ceil(r.left), past = this.marked < 0 ? (this.duel ? this.now.tick / TUNE.hz : DT) : (this.now.tick - this.marked) / TUNE.hz;
      this.marked = this.now.tick;
      if (r.tick(Math.max(0, past))) { this.over = true; this.controls.setAim(false); this.play('finish'); this.ended(); } else if (s <= 10 && Math.ceil(r.left) < s) this.play('tickTock', s <= 4);
      this.hud.time(r.left, this.round ? `${this.round.score}点` : '');
      if (this.duel) this.hud.ranks(this.duel, this.now);
    }
  }

  /** 変わったものを、星と大きな文字で知らせる */
  private cheer(photo: Photo) {
    let show = 0; // 絵としての見ばえ。大きく変わったものが、大きく写っているほどよい
    const view = this.now, eye = view.people[photo.who].eye, { points, done } = this.round?.judge(photo, view) ?? { points: 0, done: [] };
    for (const c of photo.changes.slice(0, 5)) {
      const p = view.props.find((x) => x.id === c.id) ?? view.people[c.id as Who], color = c.id in PEOPLE ? Number(`0x${PEOPLE[c.id as Who].color.slice(1)}`) : 0xffffff;
      show += Math.min(5, Math.abs(Math.log2(c.to / c.from))) * Math.min(1, c.to / Math.max(0.01, Math.hypot(p.at.x - eye.x, p.at.y - eye.y, p.at.z - eye.z)) / 0.35) * (c.id in PEOPLE ? 2 : 1);
      // 手の上の小さなものでも見えるよう、写真の中の大きさに合わせて散らす
      if (c.id !== my.who) this.actors.stars.burst(new THREE.Vector3(p.at.x, p.at.y + c.to / 2, p.at.z), Math.max(c.to * 0.55, 0.02), [color, 0xffe27a, 0xffffff]);
    }
    const hit = this.duel?.judge(photo) ?? [];
    if (this.duel) {
      this.threats.delete(photo.who);
      if (photo.who === my.who) { if (photo.changes.length) this.hud.shout(photo, hit.length, '人撮った！'); if (hit.length) this.play('fanfare'); } else if (hit.includes(my.who)) { this.hud.shout(photo, 0, '', nameOf(photo.who)); this.play('caught'); }
      if (hit.length) this.hud.feed(photo.who, hit);
    } else if (photo.changes.length) this.hud.shout(photo, points);
    if (done.length && this.round) { this.hud.quests(this.round, done); this.play('fanfare'); }
    return show;
  }

  private hear(e: GameEvent) {
    const me = this.now.people[my.who], far = (at: { x: number; y: number; z: number }) => Math.hypot(at.x - me.eye.x, at.y - me.eye.y, at.z - me.eye.z);
    if (e.t === 'photo') {
      const mine = e.photo.who === my.who;
      let picture = mine ? this.picture : null;
      if (mine) this.picture = null;
      // 離れて遊ぶときは、自分が写っていない写真まで撮り直して見せると忙しい
      if (!mine && this.net && !e.photo.changes.some((c) => c.id === my.who)) this.cheer(e.photo); else {
      if (!mine) { this.hud.blink(); this.play('shutter'); picture = this.shotBy(e.photo.who); }
      const show = this.cheer(e.photo);
      if (picture) this.hud.print(e.photo, picture, mine ? '' : nameOf(e.photo.who), show);
      e.photo.changes.slice(0, 5).forEach((c, i) => this.play('change', c.to / c.from, undefined, i));
      if (mine && e.photo.changes.length && !this.learned.has('made')) { this.learned.add('made'); if (!prefs.taught) keep({ taught: true }); }
      for (const c of e.photo.changes) if (c.id !== my.who && c.id in PEOPLE) this.speak(c.id as Who, c.held ? 'held' : c.to / c.from > 1.25 ? 'big' : c.to / c.from < 0.8 ? 'small' : null);
      if (!mine) this.sway = 0;
      }
    } else if (e.t === 'rip') { this.hud.rip(e.id); this.play('rip'); this.learned.add('rip'); } else if (e.t === 'thud') {
      const d = far(e.at);
      this.play('thud', e.size, e.speed, d);
      if (e.size > 0.5) this.actors.dust.puff({ ...e.at, y: e.at.y }, Math.min(9, e.size), Math.min(1.6, e.speed / 5));
      if (e.size > 1.6) this.shake = Math.min(1, this.shake + (e.size * e.speed) / 50 / (1 + d * 0.12));
    } else if (e.t === 'fall') { this.play('oof', this.now.people[e.who].scale); if (e.who !== my.who) this.speak(e.who, 'fall'); }
    else if (e.t === 'ready' && e.target === my.who) { if (this.duel) this.threats.set(e.who, 1.75); else this.hud.say(`${nameOf(e.who)}「はい、撮るよー」`, 1.9); this.play('ready'); } else if (e.t === 'back' && e.who === my.who) { this.hud.say('元の大きさに戻った', 1.4); this.sway = 0; }
  }

  private speak(who: Who, kind: keyof typeof WORDS | null) {
    if (!kind || this.speaks(who)) return;
    const text = WORDS[kind][this.talk++ % WORDS[kind].length]!;
    this.words.set(who, { text, left: 1.7 });
    this.play('voice', this.now.people[who].scale, text.length, WHO.indexOf(who));
  }

  /** 小さくなって見失いそうな友達には名札を、しゃべっている友達にはひとことを出す */
  private tags(dt: number) {
    const { camera } = this.stage, h = Math.tan((camera.fov * Math.PI) / 360);
    for (const w of WHO) {
      if (w === my.who) continue;
      const p = this.now.people[w], word = this.words.get(w), q = new THREE.Vector3(p.at.x, p.at.y + 1.98 * p.scale, p.at.z).project(camera);
      if (word && (word.left -= dt) <= 0) this.words.delete(w);
      const away = Math.hypot(p.at.x - camera.position.x, p.at.y - camera.position.y, p.at.z - camera.position.z);
      const lost = p.scale < 0.5 && (BODY.height * p.scale) / away / h < 0.16 && !p.heldBy;
      const seen = q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && (lost || !!word || (this.human(w) && !p.heldBy && away < 18)) && !(this.controls.aim && !word);
      this.hud.tag(w, seen ? { x: q.x / 2 + 0.5, y: Math.max(word ? 0.38 : 0.1, 0.5 - q.y / 2) } : null, word?.text ?? my.names[w], PEOPLE[w].color, !!word);
    }
  }

  /** 友達が撮った写真。その人の目から、もう一度描く */
  private shotBy(who: Who) {
    const p = this.now.people[who], { stage, hud } = this, { camera } = stage;
    camera.position.set(p.eye.x, p.eye.y, p.eye.z);
    camera.quaternion.setFromEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ'));
    camera.fov = (p.fov * 180) / Math.PI;
    camera.near = 0.47 * p.scale; // 撮る人の顔は写さず、差し出した手は写す
    let picture!: HTMLCanvasElement;
    this.actors.seenBy(who, () => { stage.render(); picture = hud.copy(this.canvas); });
    return picture;
  }

  /** いま切れば手に乗る（つまめる）もの。足もとの見える位置と、手の見える位置だけで見当をつける */
  private aimed(): string | null {
    const c = this.controls;
    if (!c.aim || c.pose === 'none') return null;
    const { camera } = this.stage, me = this.now.people[my.who], s = Math.tan(c.fov / 2) / Math.tan(HANDS.base / 2), h = c.pose === 'palm' ? HANDS.palm : HANDS.pinch, back = -h.z, hx = (h.x * s) / back, hy = (h.y * s) / back;
    let best: { far: number; name: string } | null = null;
    const turn = camera.quaternion.clone().invert();
    const see = (id: string, name: string, at: Vec, tall: number, wide: number) => {
      const q = new THREE.Vector3(at.x, at.y, at.z).sub(camera.position).applyQuaternion(turn), far = -q.z;
      if (far < back * me.scale * 1.2 || (best && best.far < far)) return;
      const x = q.x / far, y = q.y / far;
      const on = c.pose === 'palm' ? Math.abs(x - hx) < (HANDS.size.x * 0.95) / back && y > hy - HANDS.size.y / back - 0.01 && y < hy + HANDS.size.y / back + (0.14 * tall) / far
        : Math.abs(x - hx) < Math.max(wide / far, 0.02) && hy > y - 0.01 && hy < y + tall / far + 0.01 && tall / far < 1.5 * Math.tan(c.fov / 2);
      if (on && this.world.clear(me.eye, { x: at.x, y: at.y + tall * 0.6, z: at.z })) best = { far, name: called({ id, name }) };
    };
    for (const p of Object.values(this.now.people)) if (p.id !== my.who && p.heldBy !== my.who) see(p.id, '', p.at, BODY.height * p.scale, BODY.radius * p.scale);
    for (const p of this.now.props) if (p.heldBy !== my.who) see(p.id, PROPS[p.kind].name, p.at, SIZES[p.kind].tall * p.scale, SIZES[p.kind].wide * p.scale);
    return (best as { name: string } | null)?.name ?? null;
  }

  private hint() {
    const c = this.controls, held = this.holding(), rows: [string, string][] = [];
    if (++this.looked % 6 === 0) { const was = this.lock; this.lock = this.aimed(); if (this.lock && this.lock !== was) this.play('lock'); }
    if (!c.aim) this.lock = null;
    const first = !this.learned.has('made') && !prefs.taught && !this.over;
    this.hud.teach(!first || this.wait > 0 ? null : !c.aim ? '<kbd>右クリック</kbd>を押したまま、カメラを構える' : c.pose === 'none' ? '<kbd>Q</kbd>で手を出す' : this.lock ? '<em>いま！</em><kbd>左クリック</kbd>' : c.pose === 'palm' ? '友達の<b>足もと</b>を、手のひらの上に重ねる' : '友達を、指先に重ねる');
    if (!first) {
      if (!c.aim && !held) rows.push(['右クリック', 'カメラを構える']);
      if (c.aim) { rows.push(['左クリック', '撮る']); if (!this.learned.has('pose') || this.learned.size < 4) rows.push(['Q', '手の形を変える'], ['ホイール', 'ズーム']); }
      if (held && !c.aim) rows.push(['左クリック', '投げる'], ['E', 'そっと離す']);
      if (this.learned.has('made') && !this.learned.has('rip') && !this.duel) rows.push(['X', '写真を破って元に戻す']);
      if (this.learned.has('made') && !this.learned.has('call') && !c.aim && !this.duel) rows.push(['T', '友達に撮ってもらう']);
      if (this.now.people[my.who].heldBy) rows.unshift(['Space', '手から跳び降りる']);
    }
    this.hud.hints(rows);
    const me = this.now.people[my.who]; this.hud.small(this.duel && me.scale < SMALL ? me.back : 0, 7);
    if (c.aim) this.hud.lens(c.fov, c.pose, this.lock);
  }

  /** 描かずに1刻み進める */
  step() { this.tick(); }
  /** 裏に回っているあいだ、描かずに進める */
  skip(n: number) { const w = Math.min(this.wait, n / TUNE.hz); this.wait -= w; for (let i = Math.round(w * TUNE.hz); i < n; i++) this.tick(); }

  /** 画面1枚ぶん進めて描く */
  frame(dt: number) {
    if (this.wait > 0) {
      const was = Math.ceil(this.wait);
      if (this.wait === COUNT) { this.hud.count('3'); this.play('tickTock', false); }
      this.wait -= dt;
      const now = Math.ceil(Math.max(0, this.wait));
      if (now !== was) { this.hud.count(now ? String(now) : 'スタート！'); this.play('tickTock', !now); }
      this.hint(); this.show(1, dt);
      return;
    }
    this.left = Math.min(this.left + dt, DT * 5);
    while (this.left >= DT - 1e-9) { this.tick(); this.left -= DT; }
    this.show(Math.max(0, this.left / DT), dt);
  }

  /** 1つ前の刻みから t だけ進んだ所を描く。dt は、前に描いてからの時間 */
  show(t: number, dt: number) {
    const { stage, controls } = this, { camera } = stage;
    const a = this.before.people[my.who], b = this.now.people[my.who];
    this.sway += dt; this.shake = Math.max(0, this.shake - dt * 1.8);
    const face = new THREE.Quaternion().setFromEuler(new THREE.Euler(controls.pitch, controls.yaw, 0, 'YXZ'));
    const eye = new THREE.Vector3(a.eye.x, a.eye.y, a.eye.z).lerp(new THREE.Vector3(b.eye.x, b.eye.y, b.eye.z), t);
    // 切った直後に少しだけ横へ揺れる。絵が同じまま大きさだけ変わったことに、ここで気づく
    const s = this.sway - 0.1, lean = s > 0 && s < 0.95 ? Math.sin((s / 0.95) * Math.PI) ** 2 * 0.055 * b.scale : 0;
    camera.position.copy(eye).add(new THREE.Vector3(lean, 0, 0).applyQuaternion(face));
    const k = prefs.shake ? this.shake ** 2 : 0, w = this.time * 47;
    camera.quaternion.copy(face).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(w) * k * 0.022, Math.sin(w * 1.31) * k * 0.016, Math.sin(w * 0.77) * k * 0.02)));
    camera.fov = (controls.fov * 180) / Math.PI;
    camera.near = 0.04 * Math.min(1.5, b.scale);
    camera.updateMatrixWorld();
    this.actors.update(this.before, this.now, t, dt, eye, face, controls.yaw);
    stage.render();
    this.tags(dt);
    // 狙っている友達のいる向きを、画面の輪の上に矢印で出す
    this.hud.warn([...this.threats].map(([w, left]) => { const p = this.now.people[w].at; return { who: w, left, turn: controls.yaw - Math.atan2(eye.x - p.x, eye.z - p.z) }; }));
    this.hud.update(dt);
  }
}
