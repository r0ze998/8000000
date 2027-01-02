/** 市場と作業場の一日。規則は core/week が持ち、ここは見せ方だけを受け持つ。どの場面からでも立ち上げ直せる */
import * as THREE from 'three';
import { wavers } from '../../core/auction';
import { LOOKS, type Fish, type Look } from '../../core/fish';
import { grade } from '../../core/hamo';
import { dayOf } from '../../core/days';
import { RIVALS, foes, type Nod, type Rival } from '../../core/rivals';
import { SHOPS, offer, type Shop } from '../../core/shops';
import { clamp } from '../../core/vec';
import { CUTS, ask, back, deal, loinOf, salt, serve, takeFeast, tender, type Pact, aged, bid, leave, sellAll, toRest, bone, buyHamo, canPay, close, cut, inspect, keep, loose, mindsOf, onward, quote, sell, setCap, take, toBid, toLook, toSell, visitRival, wonFish, type Item, type Phase, type Week } from '../../core/week';
import { person, type Person } from '../kit/people';
import { sfx } from '../kit/sound';
import { Stage, Tween, at, mesh, std, type Act, type Shot } from '../kit/stage';
import { crate, feastive, gujiBox, hall, hamoBody, hamoWide, knife, pallet } from './hall';
import { HEAD, PI, addEye, chip, disc, freshSkin, hide, loin, openGash, roundTex, spot, wet, wholeTuna, type Tuna } from './tuna';

const TABLE: [number, number, number] = [0, 6.7, 34], girthOf = (f: Fish) => 0.82 + f.plump * 0.24;
/** 声の速さ。秒 */
export const PACE = { slow: 1.2, usual: 0.78, fast: 0.42 } as const;
export type Pace = keyof typeof PACE;
/** 骨切りで、包丁が端から端まで滑る秒 */
export const BONING = 8;
export const fineOf = (at: readonly number[]) => grade(at);
export class Uo implements Act {
  changed = () => {}; /** 場面が追いついた所。画面の言葉はこれに合わせる */ shown: Phase; sel = -1; near: Look | null = null; /** そばへ行って見ている相手 */ close: Rival | null = null; pace: Pace = 'usual'; /** 骨切りの最中。at は包丁の入った所 */ bones: { n: number; at: number[]; u: number; going: boolean } | null = null; hand = false; /** 一声の間の秒 */ beat = 1; /** 誰も降りず、値もここまでなら、声は早い。自分の見立ての下の端で決まる */ brisk = 0; along = 0; note = ''; busy = false;
  private clock = 0; private tunas: Tuna[] = []; private racks: THREE.Group[] = []; private folk: Record<Rival, Person>; private boss: Person; private shops: Record<Shop, Person>; private tw = new Tween(); private extra = new Map<string, THREE.Object3D>(); private body: { root: THREE.Group; head: THREE.Group; loins: THREE.Group[] } | null = null; private knife = knife(); private path: THREE.Vector3[] = []; private guide: THREE.Mesh | null = null; private slit: THREE.Mesh | null = null; private holding = false; private dev = 0; private torch = new THREE.SpotLight('#fff3d8', 0, 20, 0.35, 0.6, 1.2); private t = 0; private lastTick = 0; private gesture: { p: Person; list: Nod[]; t: number } | null = null; private things = new Map<number, THREE.Object3D>(); private fillet: THREE.Group | null = null; private shownClues = new Set<string>(); /** 振り返りに添える写し */ readonly pics: { clue?: string; flesh?: string } = {}; private quiet = false; private box = gujiBox();
  constructor(readonly s: Stage, public w: Week, private keep: (w: Week) => void) {
    this.shown = w.phase; freshSkin(); const S = s.scene; S.fog = new THREE.Fog('#2b2f40', 45, 190); S.add(hall(), new THREE.HemisphereLight('#cfd6e4', '#4a4038', 0.62), this.torch, this.torch.target); s.light('#fff0d6', 2.3, [7, 24, 14], 19); s.reflect('#1c2434', [['#ffe2b0', 9, [0, 9, 0], 5, 2], ['#ffe2b0', 7, [-9, 8, 5], 4, 2], ['#ffe2b0', 7, [9, 8, 5], 4, 2], ['#8fa0c8', 0.9, [0, 3, -12], 20, 4]], 0.75); for (const [x, z] of [[-8, 2], [8, 2], [0, 33]] as const) S.add(at(new THREE.PointLight('#ffcf94', 90, 34, 1.7), x, 11.5, z));
    w.fish.forEach((f, i) => { const g = new THREE.Group(), t = wholeTuna(girthOf(f)), k = 0.9 + ((f.kg - 95) / 125) * 0.16; t.root.rotation.y = -PI / 2; t.root.position.y = 0.75 + 1.13 * girthOf(f) * k; t.root.scale.setScalar(k); g.add(pallet(i), t.root); at(g, this.x(i), 0, 0); S.add(g); this.tunas.push(t); this.racks.push(g); g.userData.i = i; });
    const mk = (seed2: number, base: string, cap: [string, string], x: number, hair: 'short' | 'grey' = 'short', girth = 1) => { const p = person({ seed: seed2, wear: 'work', base, ink: '#fff', belt: '#333', cap, hair, girth }); at(p.root, x, 1.1, -9.5); S.add(p.root, mesh(new THREE.BoxGeometry(4, 1.1, 3), std({ color: '#68727a', roughness: 0.8 }), x, 0.55, -9.5)); return p; };
    this.folk = { old: mk(1, '#3b4a5c', ['#7a2a24', '老'], -5.4, 'grey', 1.08), sushi: mk(2, '#e7e3d8', ['#1f3a6a', '鮨'], 0, 'short', 0.96), rookie: mk(3, '#4d6b58', ['#4b8a5c', '新'], 5.4), big: mk(5, '#2c2a33', ['#16151a', '大'], 10.8, 'short', 1.12) }; if (!foes(w.day).includes('big')) { this.folk.big.root.visible = false; S.children.at(-1)!.visible = false; } this.box.visible = false; S.add(at(this.box, 0, 2.6, 12)); if (dayOf(w.day).hatsu) S.add(feastive()); this.boss = mk(4, '#23304a', ['#c9a227', '競'], -10.6); this.boss.root.rotation.y = 0.75; this.boss.root.position.z = -5; S.children.at(-1)!.position.z = -5;
    const sh = (i: number, base: string, belt: string, apron: [string, string], hair: 'short' | 'bun' | 'grey' | 'bob', x: number) => { const p = person({ seed: i, wear: i >= 13 ? 'yukata' : 'work', base, ink: '#e9dcc2', belt, hair, apron, tall: 8.2 }); at(p.root, x, 0, 28.2); p.root.visible = false; S.add(p.root); return p; }; this.shops = { sushi: sh(11, '#f4f2ea', '#eee', ['#20345e', '鮨'], 'short', -6.3), kappo: sh(12, '#6a5a4a', '#333', ['#5a1f26', '割烹'], 'grey', -2.1), shokudo: sh(13, '#7d9a8a', '#c87a3a', ['#c8622e', '食堂'], 'bun', 2.1), shidashi: sh(14, '#4a5f8a', '#b23a3a', ['#6a4a7a', '仕出'], 'bob', 6.3) };
    this.knife.visible = false; S.add(this.knife); this.overview(true); this.resume();
  }
  private x(i: number) { return (i - (this.w.fish.length - 1) / 2) * 5.6; }
  private overview(cut = false) { const n = this.w.fish.length, far = n > 3 ? 4 : 0, v = { eye: [0, 8.2, 22 + far] as [number, number, number], at: [0, 4.6, -3] as [number, number, number], fov: 42, tall: [0, 11 + far, 36 + far * 2.5] as [number, number, number], lookTall: [0, 2.2, -3] as [number, number, number] }; if (cut) this.s.cut(v); else this.s.shot = v; }
  private set(w: Week) { if (w === this.w) return; this.w = w; if (!this.quiet) this.keep(w); }
  private show(p: Phase) { this.shown = p; this.busy = false; this.changed(); }
  /** 保存した所から立ち上げ直す。動きは早送りして、形だけ合わせる */
  private resume() {
    const w = this.w, rush = () => { for (let i = 0; i < 40 && this.tw.busy; i++) this.tw.step(9); }; this.quiet = true; sfx.mute(true); if (w.phase === 'order' || w.phase === 'look') for (const f of w.fish) for (const l of LOOKS) if (f.seen[l]) { this.reveal(f.id, l); rush(); } for (const [, o] of this.extra) o.visible = false;
    if (w.phase === 'bid') { if (w.lot?.over) { const n = onward(w); this.quiet = false; this.set(n); this.quiet = true; } if (this.w.phase === 'bid') this.stand(); }
    const p = this.w.phase, at = p === 'cut' || p === 'open' ? this.w.cur : this.w.haul.length - 1, h = this.w.haul[at]; if (p === 'cut' || p === 'open' || p === 'sell' || p === 'why') {
      if (h) { this.table(at); for (let k = 0; k < h.off.length; k++) { this.part(k); rush(); } if (at === 0 && h.off.length === CUTS) this.portrait(); } else this.bare(); if (p === 'cut') this.stroke(h!.off.length); else { rush(); this.note = 'seen'; if (p !== 'open') { this.callShops(); rush(); this.lay(); } } }
    if (this.w.phase === 'why') this.develop(); if (dayOf(this.w.day).shut) for (const p of [...RIVALS.map((r) => this.folk[r]), this.boss]) p.root.visible = false;
    this.shown = this.w.phase; this.quiet = false; sfx.mute(false);
  }
  /* ---- 朝の支度 ---- */
  take(i: number, on: boolean) { sfx.tap(); this.set(take(this.w, i, on)); this.changed(); }
  open() { this.set(toLook(this.w)); this.show('look'); }
  rest() { const n = toRest(this.w); this.set(n); return n; }
  feast(on: boolean) { sfx.tap(); this.set(takeFeast(this.w, on)); this.changed(); }
  /* ---- 秋。人との話と、グジの紙 ---- */
  pact(k: Pact, who: Rival, fish: number) { const n = deal(this.w, k, who, fish); if (n === this.w) return; this.set(n); const p = this.folk[who], ok = n.deal!.ok; p.mood(ok ? 'glad' : 'sad'); (ok ? sfx.lamp : sfx.drop)(); this.gesture = null; this.tw.add(0.9, (u) => { p.head.rotation.x = Math.sin(u * PI) * (ok ? 0.5 : 0.15); }); this.changed(); }
  /** 初競りの朝の頼みごと */
  ask(k: 'call' | 'pair' | 'back', who: Rival) { const n = k === 'back' ? back(this.w, who) : ask(this.w, k, who); if (n === this.w) return; this.set(n); const p = this.folk[who]; p.mood('glad'); sfx.lamp(); this.gesture = null; this.tw.add(0.9, (u) => { p.head.rotation.x = Math.sin(u * PI) * 0.5; }); this.changed(); }
  /** グジの箱に目を寄せる */
  crate() { if (this.shown !== 'look') return; this.box.visible = true; this.s.shot = { eye: [0, 8.6, 18.4], at: [0, 2.2, 11.9], fov: 34, tall: [0, 14, 21], lookTall: [0, -0.6, 12.8] }; sfx.tap(); this.changed(); }
  tender(yen: number) { const n = tender(this.w, yen); if (n === this.w) return; this.set(n); const s = n.slips.at(-1)!; (s.who === 'me' ? sfx.win : sfx.lose)(); this.changed(); }
  hamo(n: 1 | -1) { const w = buyHamo(this.w, n); if (w !== this.w) sfx.water(); this.set(w); this.changed(); }
  /* ---- 下見 ---- */
  private tip(i: number, t: number, a: number, r = 1) { return this.tunas[i]!.root.localToWorld(new THREE.Vector3(...spot(t, a, girthOf(this.w.fish[i]!), r))); }
  pick(i: number) { if (this.shown !== 'look') return; this.sel = i; this.box.visible = false; this.near = null; this.close = null; this.gesture = null; this.torch.intensity = 0; for (const [, o] of this.extra) o.visible = false; const x = this.x(i); this.s.shot = { eye: [x - 4.4, 6.4, 11], at: [x, 2.1, 1.4], fov: 32, tall: [x - 4.6, 8.5, 14], lookTall: [x, 0.6, 1] }; sfx.tap(); this.changed(); }
  back() { if (this.shown !== 'look') return; this.sel = -1; this.box.visible = false; this.near = null; this.close = null; this.gesture = null; this.torch.intensity = 0; for (const [, o] of this.extra) o.visible = false; this.overview(); this.changed(); }
  inspect(how: Look) {
    const i = this.sel, f = this.w.fish[i]; if (!f || this.shown !== 'look') return; if (!f.seen[how]) { const n = inspect(this.w, i, how); if (n === this.w) return; this.set(n); this.reveal(i, how); } this.near = how; this.close = null; const g = this.s; this.torch.intensity = 0;
    g.shot = this.seeing(i, how); if (how === 'belly') { const p = this.tip(i, 0.5, PI); this.torch.position.set(p.x - 3, p.y + 2.6, p.z + 1.5); this.torch.target.position.copy(p); this.torch.intensity = 60; }
    for (const [k, o] of this.extra) o.visible = k === `${i}dig` && how === 'dig'; this.changed();
  }
  /** 手がかりの一か所を見る目 */
  private seeing(i: number, how: Look): Shot {
    if (how === 'tail') { const p = this.tip(i, 1, 0, 0); return { eye: [p.x - 0.5, p.y + 0.5, p.z + 2.6], at: [p.x, p.y, p.z], fov: 30, tall: [p.x - 0.5, p.y + 1, p.z + 3.6], lookTall: [p.x, p.y + 0.15, p.z] }; }
    if (how === 'belly') { const p = this.tip(i, 0.5, PI); return { eye: [p.x - 2.6, p.y + 2.6, p.z + 2.6], at: [p.x + 0.2, p.y, p.z], fov: 38, tall: [p.x - 3, p.y + 3.2, p.z + 3.8], lookTall: [p.x + 0.2, p.y + 0.2, p.z] }; }
    const p = this.tip(i, 0.94, PI / 2); return { eye: [p.x - 0.7, p.y + 2, p.z + 3], at: [p.x, p.y + 0.75, p.z], fov: 30, tall: [p.x - 0.7, p.y + 2.6, p.z + 4.2], lookTall: [p.x, p.y + 1, p.z] };
  }
  /** 振り返りに添える写し。見誤った手がかりを、買った魚を並べ直して撮る */
  private develop() {
    const h = this.w.haul[0], a = h?.account; if (!h || !a || this.pics.clue) return; const i = h.id, S = this.s; if (a.verdict !== 'tricked' || !a.at) return;
    const R = this.racks[i]!, was = { v: R.visible, x: R.position.clone() }; R.visible = true; R.position.set(this.x(i), 0, 0); R.updateMatrixWorld(true); if (!this.shownClues.has(`${i}${a.at}`)) { this.reveal(i, a.at); } this.tw.step(9); for (const [k, o] of this.extra) o.visible = k === `${i}dig` && a.at === 'dig';
    S.light('#fff0d6', 2.3, [7, 24, 14], 19); S.key.target.position.set(0, 0, 0); S.key.target.updateMatrixWorld(); const eye = this.seeing(i, a.at); delete eye.tall; delete eye.lookTall; this.pics.clue = S.photo(eye); for (const [, o] of this.extra) o.visible = false; R.visible = was.v; R.position.copy(was.x); S.light('#fff0d6', 2.5, [6, 22, 44], 11); S.key.target.position.set(0, 5, 34); S.key.target.updateMatrixWorld();
  }
  private reveal(i: number, how: Look) {
    this.shownClues.add(`${i}${how}`);
    const f = this.w.fish[i]!, g = girthOf(f), T = this.tunas[i]!; if (how === 'tail') { const s = f.seen.tail!, m = wet(roundTex(1, { fat: s.fat!, hue: s.hue!, burn: 0 })), d = disc(1, g, m); d.position.x = 0.012; d.scale.set(1, 0.01, 0.01); T.root.add(d); sfx.wet(); this.tw.add(0.7, (u) => d.scale.set(1, Math.max(0.01, u), Math.max(0.01, u))); }
    else if (how === 'belly') { const m = openGash(g, { fat: f.seen.belly!.fat!, hue: 0.7, burn: 0 }), c = new THREE.Vector3(...spot(0.495, PI, g)); m.geometry.translate(-c.x, -c.y, -c.z); m.position.copy(c); m.scale.set(1, 0.02, 1); T.root.add(m); sfx.wet(); this.tw.add(0.8, (u) => m.scale.set(1, Math.max(0.02, u), 1)); }
    else { T.root.updateWorldMatrix(true, false); const o = new THREE.Group(), m = chip({ fat: 0.25, hue: 0.72, burn: f.seen.dig!.burn! }), pin = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8), std({ color: '#dfe5e8', metalness: 1, roughness: 0.2 }), 0.62, 0.25, -0.1); pin.rotation.z = -1.25; m.rotation.x = 0.55; o.add(m, pin); const p = this.tip(i, 0.94, PI / 2); o.position.copy(p); this.s.scene.add(o); this.extra.set(`${i}dig`, o); sfx.slice(); this.tw.add(0.7, (u) => { o.position.y = p.y + 0.8 * u; o.rotation.y = (1 - u) * 2; }); }
  }
  /** 相手のそばへ行く。まだなら一刻を使う */
  face(who: Rival) {
    if (this.shown !== 'look') return; const had = this.w.watched.includes(who), n = visitRival(this.w, who); if (n === this.w && !had) return; this.set(n); this.close = who; this.near = null; this.sel = -1; this.torch.intensity = 0; for (const [, o] of this.extra) o.visible = false;
    const p = this.folk[who], x = p.root.position.x; this.s.shot = { eye: [x + 1.8, 8.4, -0.4], at: [x + 0.2, 7.1, -9.5], fov: 34, tall: [x + 1, 8.2, 2.4], lookTall: [x, 5.6, -9.5] }; p.mood(this.w.sore[who] ? 'sad' : 'think'); sfx.tap(); this.gesture = { p, list: mindsOf(this.w)[who].nods, t: -0.7 }; this.changed();
  }
  cap(i: number, yen: number) { this.set(setCap(this.w, i, yen)); this.changed(); }
  /* ---- 競り ---- */
  start() { if (this.shown !== 'look') return; this.box.visible = false; this.near = null; this.close = null; this.gesture = null; this.torch.intensity = 0; for (const [, o] of this.extra) o.visible = false; for (const r of RIVALS) this.folk[r].head.rotation.set(0, 0, 0); sfx.bell(); this.boss.mood('glad'); this.set(toBid(this.w)); this.stand(); this.show('bid'); }
  private stand() { const i = this.w.at; this.sel = i; this.hand = false; this.clock = -1; const x = this.x(i); this.s.shot = { eye: [x * 0.35, 7.6, 14.5], at: [x * 0.3, 4.1, -6], fov: 40, tall: [x * 0.3, 9.4, 20], lookTall: [x * 0.15, 2.9, -6] }; this.racks.forEach((g, k) => { const y = g.position.y; this.tw.add(0.5, (u) => { g.position.y = y + ((k === i ? 0.35 : 0) - y) * u; }); }); this.pose(); }
  raise(on: boolean) { const l = this.w.lot; if (this.shown !== 'bid' || !l || l.over || this.hand === on || (on && !canPay(this.w, l.price, this.w.fish[this.w.at]!))) return; this.hand = on; sfx.tap(); this.changed(); }
  /** この魚は見送る。残りの声を一息に聞いて、誰にいくらで落ちたかだけ見る */
  skip() { if (this.shown !== 'bid' || !this.w.lot || this.w.lot.over || this.hand) return; this.clock = 0; let n = this.w; while (!n.lot!.over) n = bid(n, false); this.after(this.w, n); }
  private pose() { const l = this.w.lot; if (!l) return; const d = Number(String(l.price)[0]); for (const r of foes(this.w.day)) { const p = this.folk[r], up = l.up.includes(r), w = wavers(l, r), a = up ? (w ? 0.72 : 1) : 0, from = (p.root.userData.a as number | undefined) ?? 0; p.root.userData.a = a; p.mood(up ? (w ? 'think' : 'calm') : 'sad'); p.fingers('r', up ? ((d - 1) % 5) + 1 : 5); this.tw.add(0.28, (u) => p.arm('r', from + (a - from) * u)); } }
  private after(was: Week, n: Week) {
    const before = was.lot!, l = n.lot!; this.set(n); this.pose(); if (this.hand && !canPay(n, l.price, n.fish[n.at]!)) this.hand = false; if (!l.over) { sfx.call(); this.boss.arm('r', 0.55 + 0.35 * (l.calls % 2)); before.up.filter((r) => !l.up.includes(r)).forEach(() => { sfx.drop(); this.clock -= 0.25; }); this.changed(); return; }
    this.busy = true; if (l.over === 'me') { sfx.win(); this.changed(); this.tw.add(1.2, () => {}, () => this.go()); }
    else { if (l.over !== 'none') this.folk[l.over].mood('glad'); sfx.lose(); this.changed(); const g = this.racks[n.at]!; this.tw.add(0.9, (u) => { g.position.z = -u * 1.2; }, undefined, 0.3); this.tw.add(0.1, () => {}, () => this.go(), 1.1); }
  }
  /** 競り終えた魚の次へ。次の魚か、作業場か、締めか */
  private go() { this.set(onward(this.w)); const p = this.w.phase; if (p === 'bid') this.stand(); else if (p === 'cut') { this.table(this.w.cur); this.stroke(0); } else if (p === 'sell') { this.bare(); this.callShops(); this.lay(); } else this.overview(); this.show(p); }
  /* ---- 四つ割り ---- */
  private bare() { this.s.light('#fff0d6', 2.5, [6, 22, 44], 11); this.s.key.target.position.set(0, 5, 34); for (const r of this.racks) { r.visible = true; r.position.set(r.position.x, 0, 0); } }
  private table(i: number) {
    if (this.body) { this.s.scene.remove(this.body.root); this.body = null; }
    const f = this.w.fish[this.w.haul[i]!.id]!, g = girthOf(f), mine = this.w.haul.map((h) => h.id); this.racks.forEach((r, k) => { r.visible = !mine.includes(k); r.position.y = 0; }); const root = at(new THREE.Group(), ...TABLE), head = new THREE.Group(); root.position.y = 5.52 + 1.14 * g; head.add(hide(0, HEAD, 0, 2 * PI, g), disc(HEAD, g, wet(roundTex(HEAD, { ...f.truth, burn: f.truth.burn * 0.4 })))); addEye(head, g);
    const loins = [0, PI / 2, PI, PI * 1.5].map((a) => loin(a, g, f.truth)); root.add(head, ...loins); this.s.scene.add(root); root.updateMatrixWorld(true); this.body = { root, head, loins }; this.s.light('#fff0d6', 2.5, [6, 22, 44], 11); this.s.key.target.position.set(0, 5, 34); this.knife.visible = true; this.s.cut({ eye: [0, 15, 43.5], at: [0, 6.2, 34], fov: 36, tall: [0.7, 27.5, 40], lookTall: [0.7, 5, 34.4], upTall: [-1, 0, 0], fovTall: 40 });
  }
  private stroke(i: number) {
    this.along = 0; this.dev = 0; this.holding = false; const g = girthOf(wonFish(this.w)!), R = this.body!.root, n = 64, P = (u: number) => (i === 0 ? spot(HEAD, 0.12 + u * (PI - 0.3), g, 1.012) : i === 1 ? spot(HEAD + 0.008 + u * 0.742, PI / 2, g, 1.012) : spot(HEAD + 0.008 + u * 0.742, PI - 0.42, g, 1.012)); this.path = Array.from({ length: n + 1 }, (_, k) => R.localToWorld(new THREE.Vector3(...P(k / n)))); this.clear();
    const c = new THREE.CatmullRomCurve3(this.path); this.guide = new THREE.Mesh(new THREE.TubeGeometry(c, n, 0.06, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb52e').multiplyScalar(1.5), transparent: true })); this.slit = new THREE.Mesh(new THREE.TubeGeometry(c, n, 0.07, 6), std({ color: '#7d0c18', roughness: 0.25 })); this.slit.geometry.setDrawRange(0, 0); this.s.scene.add(this.guide, this.slit); this.hold(0, i); this.changed();
  }
  private clear() { for (const m of [this.guide, this.slit]) if (m) { this.s.scene.remove(m); m.geometry.dispose(); } this.guide = this.slit = null; }
  private hold(k: number, i = this.w.haul[this.w.cur]?.off.length ?? 0) { const p = this.path[Math.min(k, this.path.length - 1)]!; this.knife.position.copy(p); this.knife.position.y -= 0.35; if (i === 0) this.knife.rotation.set(0, -PI / 2, 0.6, 'ZYX'); else this.knife.rotation.set(0.62, 0, -0.1); }
  /** 次に指を置く所と、行き先。確かめに使う */
  marks(): [number, number][] { return this.shown === 'cut' ? this.path.filter((_, i) => i % 4 === 0 && i >= this.along).map((p) => this.s.screen(p)) : []; }
  down(x: number, y: number) { if (this.bones) { this.chop(); return; } if (this.shown === 'look') { const h = this.s.hit(x, y, this.racks); if (h && this.sel < 0) { let o: THREE.Object3D | null = h.object; while (o && o.userData.i === undefined) o = o.parent; if (o) this.pick(o.userData.i as number); } return; } if (this.shown !== 'cut' || this.busy || !this.path.length) return; const [px, py] = this.s.screen(this.path[this.along]!), a = this.s.camera.aspect; if (Math.hypot((x - px) * a, y - py) < 0.3) { this.holding = true; this.move(x, y); } }
  move(x: number, y: number) {
    if (!this.holding || this.shown !== 'cut') return; const a = this.s.camera.aspect; let b = this.along, d = 9; for (let k = this.along; k <= Math.min(this.path.length - 1, this.along + 12); k++) { const [px, py] = this.s.screen(this.path[k]!), e = Math.hypot((x - px) * a, y - py); if (e < d) { d = e; b = k; } } if (d > 0.34) return; if (b > this.along) { this.dev += (b - this.along) * clamp((d - 0.02) / 0.16); this.along = b; if (this.t - this.lastTick > 0.13) { this.lastTick = this.t; sfx.slice(); } const q = this.slit!.geometry.index!.count / 64; this.slit!.geometry.setDrawRange(0, Math.round(q * b)); this.guide!.geometry.setDrawRange(Math.round(q * b), Infinity); this.hold(b); this.changed(); } if (b >= this.path.length - 2) this.finish();
  }
  up() { if (this.holding && this.along > 2 && this.shown === 'cut') this.dev += 1.5; this.holding = false; }
  /** 包丁を任せる。切り分けるところは早送りで見る */
  leave() { if (this.shown !== 'cut' || this.busy || this.along > 0) return; const n = leave(this.w); if (n === this.w) return; this.busy = true; this.set(n); this.holding = false; sfx.chop(); this.part(0); this.tw.add(0.5, () => {}, () => { sfx.chop(); this.part(1); this.tw.add(0.5, () => {}, () => { sfx.chop(); this.part(2); this.show('open'); }); }); }
  private finish() { this.holding = false; this.busy = true; const k = this.w.haul[this.w.cur]!.off.length; this.set(cut(this.w, this.dev / 64)); this.s.bump(0.5); sfx.chop(); this.part(k); this.tw.add(0.62, () => {}, () => { if (k + 1 < CUTS) { this.stroke(k + 1); this.show('cut'); } else this.show('open'); }); }
  /** k 度目の包丁で、身が分かれる動き */
  private part(k: number) {
    const B = this.body!, gap = (i: number, dy: number, dz: number, wait = 0) => { const L = B.loins[i]!, y = L.position.y, z = L.position.z; this.tw.add(0.5, (u) => { L.position.y = y + dy * u; L.position.z = z + dz * u; }, undefined, wait); };
    if (k === 0) this.tw.add(0.6, (u) => { B.head.position.x = -1.5 * u; B.head.rotation.y = 0.25 * u; }); else if (k === 1) { gap(0, 0.06, -0.12); gap(1, 0.06, 0.12); }
    else { this.knife.visible = false; this.clear(); this.path = []; this.s.soft = 1.5; this.s.shot = { eye: [0.6, 15.5, 41.5], at: [0.6, 5.6, 34.2], fov: 38, tall: [0.6, 31, 37.6], lookTall: [0.6, 4, 34.4], upTall: [-1, 0, 0], fovTall: 40 }; sfx.reveal(); const turn = (i: number, y: number, z: number, wait: number) => { const L = B.loins[i]!, y0 = L.position.y, z0 = L.position.z; this.tw.add(1.5, (u) => { L.rotation.x = -PI * 0.76 * u; L.position.y = y0 + (y - y0) * u + Math.sin(u * PI) * 2; L.position.z = z0 + (z - z0) * u; }, undefined, wait); }; turn(1, -0.3, 3.7, 0.25); turn(0, 0.25, -2.5, 0.6); this.tw.add(1, (u) => { B.loins[2]!.position.z = 0.12 * u; B.loins[3]!.position.z = -0.12 * u; B.head.position.x = -1.5 - 2.6 * u; }, undefined, 0.4); this.tw.add(0.1, () => {}, () => { this.note = 'seen'; this.changed(); }, 2.5); }
  }
  /* ---- 売る ---- */
  private callShops(stay = false) { for (const s of SHOPS) { const p = this.shops[s]; p.root.visible = true; if (stay) continue; const x = p.root.position.x; this.tw.add(1, (u) => { p.root.position.x = x + (1 - u) * 7; p.walk(u * 2, 1 - u); }); } this.s.soft = 2.2; const v: Shot = { eye: [0, 11.5, 50], at: [0, 6, 32], fov: 35, tall: [0, 16, 70], lookTall: [0, 0.6, 32], fovTall: 40 }; if (stay || this.s.tall) this.s.cut(v); else this.s.shot = v; }
  /** 切って開いた身の写し */
  private portrait() { this.pics.flesh = this.s.photo({ eye: [0.6, 14.5, 40.5], at: [0.6, 5.6, 34.2], fov: 34 }); }
  toSell() { if (this.shown !== 'open' || this.note !== 'seen') return; if (this.w.cur === 0) this.portrait(); this.set(toSell(this.w)); this.note = ''; if (this.w.phase === 'cut') { this.table(this.w.cur); this.stroke(0); this.show('cut'); return; } this.callShops(); this.lay(); this.show('sell'); }
  /** 売り物と、絵の物を結ぶ。いま台にある魚の四丁は身そのもの、ほかは箱 */
  private lay() {
    const last = this.w.haul.at(-1)?.id, L = this.body?.loins, spots = { back: [L?.[0], L?.[3]], belly: [L?.[1], L?.[2]] }; if (L) for (const o of L) o.visible = false; const first = last === undefined ? [] : this.w.items.filter((x) => x.fish === last); for (const q of ['back', 'belly'] as const) { const mine = first.filter((x) => x.part === q); mine.forEach((x, k) => { const o = spots[q][2 - mine.length + k]; if (o) { o.visible = !this.w.kept.some((z) => z.no === x.no); this.things.set(x.no, o); } }); }
    let n = 0; for (const x of this.w.items) { if (this.things.has(x.no)) continue; const o = crate(x.part === 'hamo' ? '鱧' : x.part === 'guji' ? 'ぐじ' : x.age ? '冷' : '身'); at(o, -6.2 + (n % 7) * 2.05, 5.9 + Math.floor(n / 7) * 0.9, 30.9); n++; o.visible = !this.w.kept.some((z) => z.no === x.no); this.s.scene.add(o); this.things.set(x.no, o); }
  }
  private fly(no: number, x: number, y: number, z: number) { const o = this.things.get(no); if (!o) return; const a = o.position.clone(), b = this.body && o.parent === this.body.root ? new THREE.Vector3(x, y - this.body.root.position.y, z - TABLE[2]) : new THREE.Vector3(x, y, z); this.tw.add(0.6, (u) => { o.position.lerpVectors(a, b, u); o.position.y += Math.sin(u * PI) * 1.2; o.scale.setScalar(1 - 0.5 * u); }, () => { o.visible = false; }); }
  private ended() { if (this.w.phase !== 'why') { this.changed(); return; } this.busy = true; this.changed(); this.tw.add(0.95, () => {}, () => { (this.w.past.at(-1)!.yen > 0 ? sfx.win : sfx.lose)(); this.develop(); this.show('why'); }); }
  sell(x: Item, s: Shop, hide: boolean) {
    if (this.shown !== 'sell' || this.busy || this.bones || !loose(this.w).some((k) => k.no === x.no)) return; const each = SHOPS.map((k) => quote(this.w, x, k)), good = quote(this.w, x, s) / Math.max(...each); this.set(sell(this.w, x.no, s, hide)); const k = this.w.sales.at(-1)!, c = this.shops[s]; c.mood(k.kept || good >= 0.9 ? 'glad' : good > 0.65 ? 'calm' : 'think'); sfx.coin(); this.fly(x.no, c.root.position.x, 6.6, 29); this.tw.add(0.5, (u) => c.arm('r', Math.sin(u * PI) * 0.8)); this.ended(); void aged; void offer; void loinOf;
  }
  /** 残りを一つずつ、いちばん高い店へ */
  sellRest() { if (this.shown !== 'sell' || this.busy || this.bones) return; const was = this.w.sales.length, left = loose(this.w), n = sellAll(this.w); if (n === this.w) return; this.set(n); sfx.coin(); const now = n.sales.slice(was); left.forEach((x, i) => this.fly(x.no, this.shops[((k) => (k && k !== 'ryotei' ? k : 'shokudo'))(now[i]?.shop)].root.position.x, 6.6, 29)); for (const s of SHOPS) if (now.some((k) => k.shop === s)) this.shops[s].mood('glad'); this.ended(); }
  /** 塩をして、一晩おく */
  salt(x: Item) { if (this.shown !== 'sell' || this.busy || this.bones) return; const n = salt(this.w, x.no); if (n === this.w) return; this.set(n); sfx.tap(); this.fly(x.no, -12, 4, 33); this.ended(); }
  serve(x: Item) { if (this.shown !== 'sell' || this.busy || this.bones) return; const n = serve(this.w, x.no); if (n === this.w) return; this.set(n); sfx.win(); this.fly(x.no, 13, 7, 30); this.ended(); }
  store(x: Item) { if (this.shown !== 'sell' || this.busy || this.bones) return; const n = keep(this.w, x.no); if (n === this.w) return; this.set(n); sfx.tap(); this.fly(x.no, -12, 4, 33); this.ended(); }
  shut() { if (this.shown !== 'sell' || this.busy || this.bones) return; const n = close(this.w); if (n === this.w) return; this.set(n); this.ended(); }
  /* ---- 骨切り ---- */
  startBone(n: number) {
    if (this.shown !== 'sell' || this.busy || this.bones || n < 1 || n > this.w.tank) return; this.bones = { n, at: [], u: 0, going: false }; for (const o of this.things.values()) o.userData.was = o.visible; for (const o of this.things.values()) o.visible = false; if (this.body) this.body.head.visible = false; for (const s of SHOPS) this.shops[s].root.visible = false;
    this.fillet = hamoBody(); at(this.fillet, 0, 5.6, 34); this.s.scene.add(this.fillet); this.knife.visible = true; this.knife.rotation.set(0.5, 0, 0); this.slide(0); this.s.cut({ eye: [0, 13.5, 41], at: [0, 5.6, 34], fov: 36, tall: [0.7, 27.5, 40], lookTall: [0.7, 5, 34.4], upTall: [-1, 0, 0], fovTall: 40 }); this.changed();
  }
  private slide(u: number) { this.knife.position.set(-5 + u * 10, 5.9, 34.2); }
  /** 包丁を入れる。初めの一太刀で、身の上を滑りはじめる */
  chop() {
    const b = this.bones, F = this.fillet; if (!b || !F || b.u >= 1) return; if (!b.going) b.going = true; b.at.push(b.u); sfx.slice(); const k = mesh(new THREE.BoxGeometry(0.07, 0.05, hamoWide(b.u) * 1.9), std({ color: '#b9868a', roughness: 0.5 }), -5 + b.u * 10, 0.19, 0); k.rotation.z = 0.2; F.add(k); this.tw.add(0.12, (u) => { this.knife.position.y = 5.9 - Math.sin(u * PI) * 0.35; }); this.changed();
  }
  /** 手伝いに任せたり、切り終えたりしたとき */
  endBone(fine: number) { const b = this.bones; if (!b) return; this.bones = null; if (this.fillet) { this.s.scene.remove(this.fillet); this.fillet = null; } this.knife.visible = false; for (const o of this.things.values()) o.visible = !!o.userData.was; if (this.body) this.body.head.visible = true; for (const s of SHOPS) this.shops[s].root.visible = true; this.set(bone(this.w, b.n, fine)); this.callShops(true); this.lay(); this.changed(); }
  step(dt: number) {
    this.t += dt; this.tw.step(dt); const l = this.w.lot; if (this.shown === 'bid' && l && !l.over && !this.busy) { this.beat = l.price < this.brisk ? 0.26 : PACE[this.pace]; this.clock += dt; if (this.clock >= this.beat) { this.clock = 0; this.after(this.w, bid(this.w, this.hand)); } }
    const w = Math.sin(this.t * 1.7) * 0.03, g = this.gesture; for (const r of RIVALS) { const h = this.folk[r].head; if (g?.p !== this.folk[r]) h.rotation.set(0, w * (r === 'rookie' ? 4 : 1.5), 0); } this.boss.head.rotation.y = Math.sin(this.t * 0.9) * 0.3; if (g) { g.t += dt; const k = Math.floor(g.t / 1.5), u = (g.t % 1.5) / 1.5, H = g.p.head; if (g.t < 0 || k >= g.list.length) H.rotation.set(0.1, 0, 0); else { const s = Math.sin(clamp(u * 1.3) * PI), y = (this.x(k) - g.p.root.position.x) * 0.05; if (g.list[k] === 2) H.rotation.set(0.12 + Math.abs(Math.sin(u * PI * 2)) * 0.34 * s, y, 0); else if (g.list[k] === 1) H.rotation.set(0.1, y, 0.34 * s); else H.rotation.set(0.16, y + Math.sin(u * PI * 4) * 0.3 * s, 0); } }
    const b = this.bones; if (b?.going && b.u < 1) { b.u = Math.min(1, b.u + dt / BONING); this.slide(b.u); if (b.u >= 1) { sfx.reveal(); this.changed(); } }
    { } if (this.guide) (this.guide.material as THREE.MeshBasicMaterial).opacity = 0.65 + 0.35 * Math.sin(this.t * 5);
  }
}
