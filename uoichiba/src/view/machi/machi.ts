/** 夕方の町。自分の店の前。店に足した物が、そのまま軒先に並ぶ */
import * as THREE from 'three';
import { autumn, dayOf, winter } from '../../core/days';
import type { Shop } from '../../core/shops';
import { buy, call_on, pledge, repay, type Phase, type Up, type Week } from '../../core/week';
import { person, type Person } from '../kit/people';
import { sfx } from '../kit/sound';
import { dice } from '../../core/rng';
import { Stage, Tween, at, box, mesh, phy, std, type Act } from '../kit/stage';
import { hills, lantern, machiya, pagoda, sky, tree, wood } from '../kit/town';

const UPS_AT: Record<Up, [number, number, number]> = { helper: [4.6, 0, 3.4], cold: [8.6, 0, 1.6], tank: [-7.6, 0, 2], second: [12.6, 0, 4] };
export class Machi implements Act {
  changed = () => {}; readonly shown: Phase = 'shop'; private tw = new Tween(); private t = 0; private me: Person; private lamps: THREE.Group[] = []; private put = new Map<Up, THREE.Object3D>(); private foes: Person | null = null; private flakes: THREE.Points | null = null;
  constructor(readonly s: Stage, public w: Week, private keep: (w: Week) => void) {
    const S = s.scene, fair = dayOf(w.day).hamo[1] > 1.2 || w.day === 7 || w.day === 14 || w.day === 22 || w.day === 23 || w.day === 25 || w.day === 32 || w.day === 41, fall = autumn(w.day), cold = winter(w.day), road = std({ map: wood('#5b5a60', '#3a393f', 8, [6, 6]), roughness: 0.75 }); S.fog = new THREE.Fog('#4a3350', 60, 240);
    S.add(sky([[0, '#1a1c44'], [0.3, '#4b3a72'], [0.43, '#b8607a'], [0.5, '#ffb070'], [0.56, '#5a3a50'], [1, '#1a1420']]), hills(cold ? ['#8d8fa8', '#5f6384', '#3a3d5c'] : fall ? ['#7a4250', '#5a2f48', '#35213c'] : ['#54406a', '#3e3058', '#2a2342']), at(pagoda(), -46, 0, -120), new THREE.HemisphereLight('#c8a8d0', '#4a3038', 0.75)); s.light('#ffb98a', 1.5, [-22, 20, 26], 30); s.reflect('#3a2a48', [['#ffb070', 5, [0, 3, 12], 14, 4], ['#ffd9a0', 4, [-8, 6, -4], 4, 2]], 0.6);
    const floor = mesh(new THREE.PlaneGeometry(200, 70), road); floor.rotation.x = -Math.PI / 2; at(floor, 0, 0, 22); S.add(floor); S.add(at(machiya(5, '仲卸', 1.1), 0, 0, 0)); for (const [i, x] of [[2, -17], [3, -33], [1, 17], [4, 33], [6, 49]] as const) S.add(at(machiya(i), x, 0, 0));
    for (let i = 0; i < 9; i++) { const l = lantern(fair ? '祭' : i % 2 ? '魚' : '仲', fair, 1.15); at(l, -24 + i * 6, 11.2, 3.2); S.add(l); this.lamps.push(l); } if (cold) this.snow(); if (fall) for (const [i, x, z] of [[1, -13.5, 7], [2, 17, 6]] as const) S.add(at(tree(i, ['#d9482a', '#e8862c', '#b8301f', '#f0b43c'], 13, 700), x, 0, z)); for (const x of [-9, 9]) S.add(at(new THREE.PointLight('#ffb35e', 120, 30, 1.7), x, 9, 7));
    S.add(box(6, 0.35, 1.8, std({ map: wood('#8a6038', '#3d2413', 4), roughness: 0.8 }), -2.2, 1.9, 3.2)); for (const x of [-4.8, 0.4]) S.add(box(0.3, 1.8, 1.4, std({ color: '#3d2413' }), x, 0.9, 3.2));
    this.me = person({ seed: 21, wear: 'work', base: '#27406e', ink: '#fff', belt: '#333', apron: ['#1b2f55', '仲'], hair: 'short' }); at(this.me.root, 1.6, 0, 6.2); this.me.root.rotation.y = -0.25; S.add(this.me.root); if (w.owed > 0) { this.foes = person({ seed: 1, wear: 'work', base: '#3b4a5c', ink: '#fff', belt: '#333', cap: ['#7a2a24', '老'], hair: 'grey', girth: 1.08 }); at(this.foes.root, -2.6, 0, 7.6); this.foes.root.rotation.y = 0.6; S.add(this.foes.root); }
    this.me.mood(w.past.at(-1)!.yen > 0 ? 'glad' : w.owed > 0 ? 'sad' : 'calm'); for (const u of w.ups) this.place(u, false); s.cut({ eye: [-9, 7.5, 31], at: [7, 6.3, 0], fov: 38, tall: [0, 9, 44], lookTall: [0, -6, 0] });
  }
  /** 雪。道の端に積もり、静かに降る */
  private snow() {
    const r = dice(9), n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (r() - 0.5) * 60; p[i * 3 + 1] = r() * 26; p[i * 3 + 2] = r() * 26; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.flakes = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 0.17, transparent: true, opacity: 0.85, depthWrite: false })); this.s.scene.add(this.flakes);
    const white = std({ color: '#eef2f8', roughness: 0.95 }); for (let i = 0; i < 26; i++) { const m = mesh(new THREE.SphereGeometry(1, 16, 10), white, -34 + i * 2.7 + r(), 0, 2.2 + r() * 0.8); m.scale.set(1.5 + r(), 0.25 + r() * 0.3, 0.6 + r() * 0.5); this.s.scene.add(m); }
  }
  pledge(s: Shop) { if (this.set(pledge(this.w, s))) { sfx.win(); this.me.mood('glad'); } }
  /** 足した物を、軒先に置く */
  private place(u: Up, show: boolean) {
    const g = new THREE.Group(), steel = std({ color: '#dfe6ea', roughness: 0.35, metalness: 0.4 }); if (this.put.has(u)) return;
    if (u === 'cold') g.add(box(3.4, 7, 2.8, steel, 0, 3.5, 0), box(0.12, 5.4, 0.1, std({ color: '#7d8990' }), 0, 3.7, 1.42), box(0.12, 1.2, 0.3, std({ color: '#4a5258', metalness: 0.8, roughness: 0.3 }), 0.4, 3.9, 1.5));
    else if (u === 'tank') { g.add(box(5, 0.5, 2.6, std({ color: '#35637f' }), 0, 0.5, 0), mesh(new THREE.BoxGeometry(4.8, 2.3, 2.4), phy({ color: '#8fd0e6', roughness: 0.08, transmission: 0, transparent: true, opacity: 0.45 }), 0, 1.9, 0)); for (let i = 0; i < 4; i++) { const f = mesh(new THREE.TorusGeometry(0.8, 0.14, 8, 20, 2.6), std({ color: '#7d765c', roughness: 0.4 }), -1.5 + i, 1.5 + (i % 2) * 0.5, 0.1); f.name = 'hamo'; g.add(f); } }
    else if (u === 'second') { g.add(box(5.4, 0.5, 3, std({ map: wood('#c79a66', '#7a5028', 12), roughness: 0.72 }), 0, 3.2, 0)); for (const x of [-2.3, 2.3]) for (const z of [-1.1, 1.1]) g.add(box(0.35, 3, 0.35, steel, x, 1.5, z)); }
    else { const p = person({ seed: 33, wear: 'work', base: '#8a5a3a', ink: '#fff', belt: '#333', cap: ['#d9c27a', '見'], hair: 'short', tall: 7.4 }); p.mood('glad'); g.add(p.root); }
    at(g, ...UPS_AT[u]); this.s.scene.add(g); this.put.set(u, g); if (show) { const y = g.position.y; this.tw.add(0.5, (k) => { g.position.y = y + (1 - k) * 5; g.scale.setScalar(0.6 + 0.4 * k); }); this.s.bump(0.3); sfx.win(); }
  }
  private set(w: Week) { if (w === this.w) return false; this.w = w; this.keep(w); this.changed(); return true; }
  buy(u: Up) { if (this.set(buy(this.w, u))) { this.place(u, true); this.me.mood('glad'); } }
  repay() { if (this.set(repay(this.w))) { sfx.coin(); if (this.w.owed <= 0 && this.foes) { const p = this.foes, x = p.root.position.x; p.mood('glad'); this.tw.add(2.4, (u) => { p.root.position.x = x - u * 20; p.root.rotation.y = -1.5; p.walk(u * 4, 1 - u * 0.2); }, () => { p.root.visible = false; }, 0.6); } } }
  visit(s: Shop) { if (this.set(call_on(this.w, s))) { sfx.lamp(); const p = this.me; this.tw.add(0.9, (u) => { p.head.rotation.x = Math.sin(u * Math.PI) * 0.5; }); } }
  down() {} move() {} up() {}
  step(dt: number) { this.t += dt; if (this.flakes) { const a = this.flakes.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (0.9 + (i % 5) * 0.16); if (y < 0) y += 26; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(this.t * 0.7 + i) * dt * 0.25); } a.needsUpdate = true; } this.tw.step(dt); this.lamps.forEach((l, i) => { l.rotation.z = Math.sin(this.t * 1.1 + i) * 0.04; }); this.put.get('tank')?.children.forEach((o, i) => { if (o.name === 'hamo') { o.rotation.z = Math.sin(this.t * 0.8 + i) * 0.5; } }); }
}
