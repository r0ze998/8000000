// 世界を1刻みずつ進め、見た目と音と写真につなぐ

import * as THREE from 'three';
import { BODY, Duel, PEOPLE, Round, TUNE, World, type Photo, type GameEvent, WHO, type Place, type View, type Who } from '../engine';
import { Actors } from './actors';
import { Controls, type Act } from './controls';
import { Hud } from './hud';
import { Sound } from './sound';
import { Stage, type Look } from './stage';

const DT = 1 / TUNE.hz;
const ME: Who = 'ki';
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

  private constructor(private world: World, readonly stage: Stage, readonly actors: Actors, readonly hud: Hud, private readonly canvas: HTMLCanvasElement) {
    this.before = this.now = world.view();
    this.controls = new Controls(canvas, (a) => this.acts.push(a), () => { hud.aim(this.controls.aim); this.play('aim', this.controls.aim); });
    this.controls.yaw = world.people[ME].input.yaw;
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

  /** 世界をはじめに戻して、1回を始める */
  async begin(seconds: number, versus = false) {
    this.world = await World.create(this.world.place, 7 + this.rounds, [ME], versus);
    this.threats.clear();
    this.before = this.now = this.world.view();
    this.acts.length = 0; this.words.clear(); this.actors.stars.clear(); this.hud.reset();
    this.controls.yaw = this.world.people[ME].input.yaw; this.controls.pitch = 0;
    this.over = false; this.sway = 9; this.shake = 0;
    this.duel = versus ? new Duel(seconds) : null;
    if (this.duel) { this.rounds++; this.hud.ranks(this.duel, this.now); this.hud.time(this.duel.left, ''); }
    this.round = seconds > 0 && !versus ? new Round(seconds, 5 + this.rounds++ * 77) : null;
    if (this.round) { this.hud.quests(this.round); this.hud.time(this.round.left, `${this.round.score}点`); }
  }
  /** 終わって結果が出たときに呼ぶ */
  ended: () => void = () => undefined;

  get hunted() { return this.threats.size > 0; }
  /** 自分の目から、その友達が見えるか */
  sees(w: Who) { return this.world.clear(this.now.people[ME].eye, this.now.people[w].eye); }

  press(a: Act) { this.acts.push(a); }

  private play(name: 'shutter' | 'aim' | 'change' | 'thud' | 'rip' | 'ready' | 'oof' | 'whoosh' | 'step' | 'voice' | 'fanfare' | 'tickTock' | 'finish', ...args: unknown[]) {
    this.log.push({ at: this.time, name, args });
    if (this.sound) (this.sound[name] as (...a: unknown[]) => void)(...args);
  }

  private tick() {
    const { world, controls } = this;
    this.before = this.now;
    world.apply({ t: 'input', who: ME, ...controls.input() });
    let picture: HTMLCanvasElement | null = null;
    for (const a of this.acts.splice(0)) {
      if (this.over) continue;
      if (a === 'shoot' && controls.aim) {
        picture = this.hud.copy(this.canvas);
        world.apply({ t: 'shoot', who: ME, aspect: this.stage.camera.aspect });
        this.hud.blink(); this.play('shutter'); this.learned.add('shoot');
        this.sway = 0;
      } else if (a === 'rip') world.apply({ t: 'rip', who: ME });
      else if (a === 'call' && !this.duel) { world.apply({ t: 'call', who: ME }); this.learned.add('call'); } else if (a === 'put' || a === 'throw') {
        if (!world.heldBy(ME).length) continue;
        world.apply({ t: 'drop', who: ME, throw: a === 'throw' }); this.play('whoosh'); this.learned.add('throw');
      } else if (a === 'pose') this.learned.add('pose');
    }
    for (const e of world.step()) this.hear(e, picture);
    this.now = world.view();
    this.time += DT;
    const me = this.now.people[ME];
    this.stride += me.grounded && !me.heldBy ? (me.speed * DT) / (0.75 * me.scale ** 0.6) : 0;
    if (this.stride > 1) { this.stride = 0; this.play('step', me.scale, this.steps++); }
    this.hint();
    const r = this.round ?? this.duel;
    for (const [w, t] of this.threats) if (t < DT || this.now.people[w].heldBy || this.now.people[w].parts) this.threats.delete(w); else this.threats.set(w, t - DT);
    if (r && !this.over) {
      const s = Math.ceil(r.left);
      if (r.tick(DT)) { this.over = true; this.controls.setAim(false); this.play('finish'); this.ended(); } else if (s <= 10 && Math.ceil(r.left) < s) this.play('tickTock', s <= 4);
      this.hud.time(r.left, this.round ? `${this.round.score}点` : '');
      if (this.duel) this.hud.ranks(this.duel, this.now);
    }
  }

  /** 変わったものを、星と大きな文字で知らせる */
  private cheer(photo: Photo) {
    let show = 0; // 絵としての見ばえ。大きく変わったものが、大きく写っているほどよい
    const view = this.world.view(), eye = view.people[photo.who].eye, { points, done } = this.round?.judge(photo, view) ?? { points: 0, done: [] };
    for (const c of photo.changes.slice(0, 5)) {
      const p = view.props.find((x) => x.id === c.id) ?? view.people[c.id as Who], color = c.id in PEOPLE ? Number(`0x${PEOPLE[c.id as Who].color.slice(1)}`) : 0xffffff;
      show += Math.min(5, Math.abs(Math.log2(c.to / c.from))) * Math.min(1, c.to / Math.max(0.01, Math.hypot(p.at.x - eye.x, p.at.y - eye.y, p.at.z - eye.z)) / 0.35) * (c.id in PEOPLE ? 2 : 1);
      // 手の上の小さなものでも見えるよう、写真の中の大きさに合わせて散らす
      if (c.id !== ME) this.actors.stars.burst(new THREE.Vector3(p.at.x, p.at.y + c.to / 2, p.at.z), Math.max(c.to * 0.55, 0.02), [color, 0xffe27a, 0xffffff]);
    }
    const hit = this.duel?.judge(photo) ?? [];
    if (this.duel) {
      this.threats.delete(photo.who);
      if (photo.who === ME) { if (photo.changes.length) this.hud.shout(photo, hit.length, '人撮った！'); if (hit.length) this.play('fanfare'); } else if (hit.includes(ME)) this.hud.shout(photo, 0);
      if (hit.length) this.hud.feed(photo.who, hit);
    } else if (photo.changes.length) this.hud.shout(photo, points);
    if (done.length && this.round) { this.hud.quests(this.round, done); this.play('fanfare'); }
    return show;
  }

  private hear(e: GameEvent, picture: HTMLCanvasElement | null) {
    const me = this.now.people[ME], far = (at: { x: number; y: number; z: number }) => Math.hypot(at.x - me.eye.x, at.y - me.eye.y, at.z - me.eye.z);
    if (e.t === 'photo') {
      const mine = e.photo.who === ME;
      if (!mine) { this.hud.blink(); this.play('shutter'); picture = this.shotBy(e.photo.who); }
      const show = this.cheer(e.photo);
      if (picture) this.hud.print(e.photo, picture, mine ? '' : PEOPLE[e.photo.who].name, show);
      e.photo.changes.slice(0, 5).forEach((c, i) => this.play('change', c.to / c.from, undefined, i));
      if (e.photo.changes.length) this.learned.add('made');
      for (const c of e.photo.changes) if (c.id !== ME && c.id in PEOPLE) this.speak(c.id as Who, c.held ? 'held' : c.to / c.from > 1.25 ? 'big' : c.to / c.from < 0.8 ? 'small' : null);
      if (!mine) this.sway = 0;
    } else if (e.t === 'rip') { this.hud.rip(e.id); this.play('rip'); this.learned.add('rip'); } else if (e.t === 'thud') {
      const d = far(e.at);
      this.play('thud', e.size, e.speed, d);
      if (e.size > 0.5) this.actors.dust.puff({ ...e.at, y: e.at.y }, Math.min(9, e.size), Math.min(1.6, e.speed / 5));
      if (e.size > 1.6) this.shake = Math.min(1, this.shake + (e.size * e.speed) / 50 / (1 + d * 0.12));
    } else if (e.t === 'fall') { this.play('oof', this.now.people[e.who].scale); if (e.who !== ME) this.speak(e.who, 'fall'); }
    else if (e.t === 'ready' && e.target === ME) { if (this.duel) this.threats.set(e.who, 1.75); else this.hud.say(`${PEOPLE[e.who].name}「はい、撮るよー」`, 1.9); this.play('ready'); } else if (e.t === 'back' && e.who === ME) { this.hud.say('元の大きさに戻った', 1.4); this.sway = 0; }
  }

  private speak(who: Who, kind: keyof typeof WORDS | null) {
    if (!kind) return;
    const text = WORDS[kind][this.talk++ % WORDS[kind].length]!;
    this.words.set(who, { text, left: 1.7 });
    this.play('voice', this.world.people[who].scale, text.length, WHO.indexOf(who));
  }

  /** 小さくなって見失いそうな友達には名札を、しゃべっている友達にはひとことを出す */
  private tags(dt: number) {
    const { camera } = this.stage, h = Math.tan((camera.fov * Math.PI) / 360);
    for (const w of WHO) {
      if (w === ME) continue;
      const p = this.now.people[w], word = this.words.get(w), q = new THREE.Vector3(p.at.x, p.at.y + 1.98 * p.scale, p.at.z).project(camera);
      if (word && (word.left -= dt) <= 0) this.words.delete(w);
      const away = Math.hypot(p.at.x - camera.position.x, p.at.y - camera.position.y, p.at.z - camera.position.z);
      const lost = p.scale < 0.5 && (BODY.height * p.scale) / away / h < 0.16 && !p.heldBy;
      const seen = q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && (lost || !!word) && !(this.controls.aim && !word);
      this.hud.tag(w, seen ? { x: q.x / 2 + 0.5, y: Math.max(word ? 0.31 : 0.1, 0.5 - q.y / 2) } : null, word?.text ?? PEOPLE[w].name, PEOPLE[w].color, !!word);
    }
  }

  /** 友達が撮った写真。その人の目から、もう一度描く */
  private shotBy(who: 'aka' | 'midori' | 'ao' | 'ki') {
    const p = this.now.people[who], { stage, hud } = this, { camera } = stage;
    camera.position.set(p.eye.x, p.eye.y, p.eye.z);
    camera.quaternion.setFromEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ'));
    camera.fov = (p.fov * 180) / Math.PI;
    camera.near = 0.47 * p.scale; // 撮る人の顔は写さず、差し出した手は写す
    let picture!: HTMLCanvasElement;
    this.actors.seenBy(who, () => { stage.render(); picture = hud.copy(this.canvas); });
    return picture;
  }

  private hint() {
    const c = this.controls, held = this.world.heldBy(ME).length > 0, rows: [string, string][] = [];
    if (!c.aim && !held) rows.push(['右クリック', 'カメラを構える']);
    if (c.aim) { rows.push(['左クリック', '撮る']); if (!this.learned.has('pose') || this.learned.size < 4) rows.push(['Q', '手の形を変える'], ['ホイール', 'ズーム']); }
    if (held && !c.aim) rows.push(['左クリック', '投げる'], ['E', 'そっと離す']);
    if (this.learned.has('made') && !this.learned.has('rip') && !this.duel) rows.push(['X', '写真を破って元に戻す']);
    if (this.learned.has('made') && !this.learned.has('call') && !c.aim && !this.duel) rows.push(['T', '友達に撮ってもらう']);
    this.hud.hints(rows);
    if (c.aim) this.hud.lens(c.fov, c.pose);
  }

  /** 描かずに1刻み進める */
  step() { this.tick(); }

  /** 画面1枚ぶん進めて描く */
  frame(dt: number) {
    this.left = Math.min(this.left + dt, DT * 5);
    while (this.left >= DT - 1e-9) { this.tick(); this.left -= DT; }
    this.show(Math.max(0, this.left / DT), dt);
  }

  /** 1つ前の刻みから t だけ進んだ所を描く。dt は、前に描いてからの時間 */
  show(t: number, dt: number) {
    const { stage, controls } = this, { camera } = stage;
    const a = this.before.people[ME], b = this.now.people[ME];
    this.sway += dt; this.shake = Math.max(0, this.shake - dt * 1.8);
    const face = new THREE.Quaternion().setFromEuler(new THREE.Euler(controls.pitch, controls.yaw, 0, 'YXZ'));
    const eye = new THREE.Vector3(a.eye.x, a.eye.y, a.eye.z).lerp(new THREE.Vector3(b.eye.x, b.eye.y, b.eye.z), t);
    // 切った直後に少しだけ横へ揺れる。絵が同じまま大きさだけ変わったことに、ここで気づく
    const s = this.sway - 0.1, lean = s > 0 && s < 0.95 ? Math.sin((s / 0.95) * Math.PI) ** 2 * 0.055 * b.scale : 0;
    camera.position.copy(eye).add(new THREE.Vector3(lean, 0, 0).applyQuaternion(face));
    const k = this.shake ** 2, w = this.time * 47;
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
