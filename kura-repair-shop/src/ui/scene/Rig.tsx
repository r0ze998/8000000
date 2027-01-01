/** カメラ。店を見渡す・近づく・手元に寄る・撮る */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { settings } from '../settings';
import { store, useSel, type View } from '../store';
import { INDOOR, UNMIRRORED } from './Fuse';
import { stir } from './Beat';
import { hand } from './hand';
import { ROOM, STAGE, VAULT, VAULT_AT, VIEWS, type P3, GUEST, OFFERED } from './places';
import { furoSize, kindOf } from '../../engine';

interface Cam { eye: THREE.Vector3; at: THREE.Vector3; fov: number }
const cam = (): Cam => ({ eye: new THREE.Vector3(), at: new THREE.Vector3(), fov: 45 }), ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** 目がこの速さ（画面の高さに対する一秒あたりの割合）より速く動く間は、滑らかに描く */
const SWEEP = 0.03;
/** 撮影の動き。0〜1 をくり返す */
export const reel = { t: 0, spin: 0 };

/** 店の作業場から離れた、別の場所か */
const isAway = (v: View) => v === 'market' || v === 'shelf' || v === 'vault' || v === 'walk';
export function Rig() {
  const { camera, gl, size } = useThree(), view = useSel((s) => s.view), offer = useSel((s) => s.offer), title = useSel((s) => s.mode === 'title'), scene = useSel((s) => s.pages[s.page]?.scene ?? ''), bench = useSel((s) => s.session?.form ?? s.item?.form ?? ''), shot = useSel((s) => s.shot), form = useSel((s) => s.photo?.form ?? '');
  const from = useMemo(cam, []), now = useMemo(cam, []), to = useMemo(cam, []), k = useRef(1), lower = useRef(0.3), rise = useRef(0), look = useMemo(() => ({ x: 0, y: 0, tx: 0, ty: 0, px: 0, py: 0, on: false, mx: 0, my: 0 }), []), past = useMemo(() => ({ eye: new THREE.Vector3(), dir: new THREE.Vector3(), d: new THREE.Vector3() }), []);
  const near = view === 'bench' || (view === 'market' && offer !== null);
  // 蔵では、選んだ品の前まで寄る
  const kept = useSel((s) => (s.view === 'vault' && s.chosen !== null ? s.game?.vault.find((v) => v.id === s.chosen)?.form ?? null : null));
  const was = useRef(view);
  // 市や店の間への行き帰りは暗転のあいだに済ませる。目を飛ばさず、着いた所から始める
  useEffect(() => { from.eye.copy(now.eye); from.at.copy(now.at); from.fov = now.fov; k.current = was.current !== view && (isAway(view) || isAway(was.current)) ? 1 : 0; was.current = view; look.tx = look.ty = 0; }, [view, near, bench === '', title, scene, kept, from, now, look]); // eslint-disable-line
  useEffect(() => { if (view === 'photo') { reel.t = 0; k.current = 1; } }, [view, shot, form]);
  useEffect(() => {
    // 店を見回す。ドラッグで首を振る。手元にいる間は Hold が受け持つ
    const el = gl.domElement, down = (e: PointerEvent) => { if (near || store.view === 'photo') return; look.on = true; look.px = e.clientX; look.py = e.clientY; }, up = () => { look.on = false; };
    const move = (e: PointerEvent) => { look.mx = e.clientX / window.innerWidth - 0.5; look.my = e.clientY / window.innerHeight - 0.5; if (!look.on) return; look.tx += (e.clientX - look.px) * 0.0022; look.ty += (e.clientY - look.py) * 0.0018; look.px = e.clientX; look.py = e.clientY; };
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [gl, near, look]);

  useFrame(({ clock }, dt0) => {
    if (store.tale && store.lit) { k.current = 1; return; } // 語りの間は、舞台の側が目を運ぶ。幕が開いた時には、もう店の中に着いている
    if (view === 'walk') { k.current = 1; return; } // 北野では、歩く主に目が付いていく
    const dt = Math.min(0.05, dt0), t = clock.elapsedTime, c = camera as THREE.PerspectiveCamera, moving = settings().motion, tall = size.width / size.height;
    if (view === 'photo') {
      reel.t += dt; const g = reel.t, r = hand.reach * (tall < 1 ? 1 / Math.max(0.55, tall) : 1); lower.current += ((store.hud && !store.recording ? (tall < 1 ? 0.42 : 0.24) : 0.04) - lower.current) * Math.min(1, dt * 4);
      if (shot === 'turn') { now.eye.set(STAGE[0] + Math.sin(g * 0.11) * 0.35 * r, STAGE[1] + hand.pivot.y + r * (0.55 + 0.1 * Math.sin(g * 0.16)), STAGE[2] + r * 4.8); now.at.set(STAGE[0], STAGE[1] + hand.pivot.y - lower.current * r, STAGE[2]); now.fov = 31; }
      else if (shot === 'drift') { const f = 0.5 - 0.5 * Math.cos((g / 30) * Math.PI * 2), a = -0.55 + 1.1 * f; now.eye.set(STAGE[0] + Math.sin(a) * r * (5.2 - 0.9 * f), STAGE[1] + hand.pivot.y + r * (1.05 - 0.55 * f), STAGE[2] + Math.cos(a) * r * (5.2 - 0.9 * f)); now.at.set(STAGE[0], STAGE[1] + hand.pivot.y - lower.current * r * (1 - f * 0.4), STAGE[2]); now.fov = 30; }
      else { const a = Math.sin(g * 0.16) * 0.5, h = Math.sin(g * 0.23) * 0.3; now.eye.set(STAGE[0] + Math.sin(a) * r * 1.42, STAGE[1] + hand.pivot.y + r * (0.36 + h * 0.5), STAGE[2] + Math.cos(a) * r * 1.42); now.at.set(STAGE[0] + a * 0.2 * r, STAGE[1] + hand.pivot.y + r * (0.06 + h * 0.45), STAGE[2] + 0.2 * r); now.fov = 26; }
    } else {
      if (near) {
        // 縦長の画面では、横幅に収まるまで下がる
        const fov = 30, fit = Math.max(1, 0.98 / tall), d = (hand.reach / Math.tan((fov * Math.PI) / 360)) * 1.06 * hand.zoom * fit, up = view === 'bench' ? 0.5 : 0.22; to.at.copy(hand.pivot); to.eye.set(hand.pivot.x, hand.pivot.y + Math.sin(up) * d, hand.pivot.z + Math.cos(up) * d); to.fov = fov;
        const shift = tall > 1.2 && view === 'market' ? hand.reach * 0.62 * hand.zoom : 0; to.eye.x += shift; to.at.x += shift; to.at.y -= view === 'bench' ? hand.reach * 0.17 * hand.zoom : 0;
      } else {
        const v = VIEWS[title ? 'title' : view === 'shelf' && store.phase === 'evening' ? 'sale' : view === 'street' && scene === 'screen' ? 'screen' : view === 'street' && scene === 'letter' ? 'close' : view === 'street' && scene === 'hoko' ? 'hoko' : (view as Exclude<typeof view, 'bench' | 'walk'>)], w = title ? 0.35 : 1; to.eye.set(...(v.eye as P3)); to.at.set(...(v.at as P3)); to.fov = v.fov * (tall < 1 ? 1.32 : tall < 1.4 ? 1.12 : 1);
        // 縦長の画面では、会話の紙が下半分を占める。客の顔と胸元を、上の半分に収める
        if (view === 'counter' && tall < 1) { const d = 20.5, half = Math.min(0.72, 4.6 / d / tall); to.eye.set(GUEST[0] + 0.15, 6.4, GUEST[2] + d); to.at.set(GUEST[0] + 0.15, 9.4 - half * d, GUEST[2]); to.fov = (Math.atan(half) * 360) / Math.PI; }
        // 市の荷は横に並ぶ。縦長の画面では、両端の品が入るまで下がる
        if (view === 'market' && tall < 1) { to.eye.z += Math.min(9, 4.4 / tall); to.eye.y += 1.6; to.at.x = to.eye.x = 0; }
        // 夕方の客は、会話の紙の上に顔が出るように寄せる
        if (view === 'shelf' && tall < 1) { const eve = store.phase === 'evening'; to.eye.x = to.at.x = eve ? 5.4 : -3.4; to.eye.z += eve ? 6 : 3.4 / tall; to.at.y -= 5; }
        // 宵山の夜に出した茶碗は、文の上に大きく見せる
        if (view === 'counter' && store.modal === 'yoiyama' && store.bowl) { const far = tall < 1 ? 15 : 8.2; to.at.set(OFFERED[0], OFFERED[1] - (tall < 1 ? 0.9 : 0.75), OFFERED[2]); to.eye.set(OFFERED[0] - 1.2, OFFERED[1] + 3.6, OFFERED[2] + far); to.fov = 34; }
        if (view === 'counter' && store.guest?.back != null) { to.at.y -= 1.5; to.eye.y += 0.5; }
        if (view === 'vault' && tall < 1) { to.eye.x = to.at.x = 0; to.eye.z += 3.2 / tall; to.at.y -= 4; }
        if (view === 'vault' && kept) { const p = VAULT_AT.get(kept)!, hang = kindOf(kept) === 'scroll', d = (hang ? 15 : 9.2) * (tall < 1 ? 1.4 : 1), x = tall < 1 ? 0 : hang ? 4.2 : 2.1, y = hang ? 4 : 0.9; to.at.set(VAULT[0] + p[0] + x, VAULT[1] + p[1] + y - (tall < 1 ? d * 0.13 : 0), VAULT[2] + p[2]); to.eye.set(to.at.x - x * 0.35, VAULT[1] + p[1] + y + (hang ? 0.6 : 1.5) - (tall < 1 ? d * 0.13 : 0), to.at.z + d); to.fov = 40; }
        if (view === 'furo') { if (store.game && furoSize(store.game) > 3) { to.at.y += 1; to.eye.y += 1; to.eye.z += 3.4; to.eye.x += 1; } if (tall < 1) { to.eye.z += 3.6 / tall; to.eye.x += 1.2 / tall; to.at.y -= 1.6; to.eye.z = Math.min(21.5, to.eye.z); } else to.at.x += 0.9; }
        if (title && moving) { to.eye.x += Math.sin(t * 0.06) * 2.4; to.eye.y += Math.sin(t * 0.045) * 0.5; } if (view === 'street' && moving) to.eye.x += Math.sin(t * 0.08) * 0.8;
        // 鉾は足もとから提灯まで、ゆっくり見上げて、また戻る
        if (view === 'street' && scene === 'hoko') { rise.current += dt; to.at.y += moving ? 9 - 9 * Math.cos(Math.max(0, rise.current - 4) * 0.22) : 4; } else rise.current = 0;
        look.tx = Math.max(-v.turn, Math.min(v.turn, look.tx)); look.ty = Math.max(-0.22, Math.min(0.26, look.ty)); look.x += (look.tx + (moving ? -look.mx * 0.05 * w : 0) - look.x) * (1 - Math.exp(-dt * 7)); look.y += (look.ty + (moving ? -look.my * 0.03 * w : 0) - look.y) * (1 - Math.exp(-dt * 7));
        const dx = to.at.x - to.eye.x, dy = to.at.y - to.eye.y, dz = to.at.z - to.eye.z, cy = Math.cos(look.x), sy = Math.sin(look.x), flat = Math.hypot(dx, dz); to.at.set(to.eye.x + dx * cy + dz * sy, to.eye.y + dy + Math.tan(look.y) * flat, to.eye.z - dx * sy + dz * cy);
      }
      k.current = moving ? Math.min(1, k.current + dt / 1.15) : 1; const e = ease(k.current);
      now.eye.lerpVectors(from.eye, to.eye, e); now.at.lerpVectors(from.at, to.at, e); now.fov = from.fov + (to.fov - from.fov) * e; if (store.view === 'street' && now.eye.z < ROOM.front - 2) c.layers.disable(INDOOR); else c.layers.enable(INDOOR); c.layers.enable(UNMIRRORED); if (e < 1) now.eye.y += Math.sin(e * Math.PI) * 0.5;
    }
    c.position.copy(now.eye); c.up.set(0, 1, 0); c.lookAt(now.at); if (Math.abs(c.fov - now.fov) > 0.001) { c.fov = now.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
    // 目の動きの速さ。首を振った分と、横へ動いた分を合わせる
    c.getWorldDirection(past.d); const span = (c.fov * Math.PI) / 180, went = (past.d.distanceTo(past.dir) + past.eye.distanceTo(c.position) / Math.max(4, now.eye.distanceTo(now.at))) / span; past.dir.copy(past.d); past.eye.copy(c.position); if (view === 'photo' || went > SWEEP * Math.max(0.008, dt0)) stir(250);
  });
  return null;
}
