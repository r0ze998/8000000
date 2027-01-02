// キーとマウスを、1刻みぶんの Input にする

import { prefs } from './prefs';
import { HANDS, clamp, type Input, type Pose } from '../engine';

const KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'KeyC']);
export const WIDE = (64 * Math.PI) / 180;
export type Act = 'shoot' | 'rip' | 'put' | 'throw' | 'call' | 'again' | 'pose' | 'mic';

export class Controls {
  yaw = 0; pitch = 0; fov = WIDE; zoom = HANDS.base; pose: Exclude<Pose, 'none'> | 'none' = 'palm';
  aim = false; locked = false;
  /** 自動で遊ばせるときに、移動のキーの代わりに入れる */
  force: Partial<Input> = {};
  private readonly down = new Set<string>();
  private latch = false;

  constructor(private readonly canvas: HTMLElement, act: (a: Act) => void, private readonly changed: () => void) {
    const on = <K extends keyof DocumentEventMap>(k: K, f: (e: DocumentEventMap[K]) => void, o?: AddEventListenerOptions) => document.addEventListener(k, f, o);
    on('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (!this.locked) { this.down.clear(); this.setAim(false); } changed(); });
    on('mousemove', (e) => {
      if (!this.locked) return;
      // 画角が狭いほど、ゆっくり振る
      const k = 0.0021 * prefs.look * Math.tan(this.fov / 2) / Math.tan(WIDE / 2);
      this.yaw -= e.movementX * k; this.pitch = clamp(this.pitch - e.movementY * k * (prefs.flip ? -1 : 1), -1.5, 1.5);
    });
    on('mousedown', (e) => {
      if (!this.locked) return;
      if (e.button === 2) this.setAim(true);
      if (e.button === 0) act(this.aim ? 'shoot' : 'throw');
    });
    on('mouseup', (e) => { if (e.button === 2 && !this.latch) this.setAim(false); });
    on('contextmenu', (e) => e.preventDefault());
    on('wheel', (e) => { if (this.aim) this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.0011), 0.3, 1.3); }, { passive: true });
    on('keydown', (e) => {
      if (!this.locked) return;
      if (KEYS.has(e.code)) { this.down.add(e.code); e.preventDefault(); return; }
      if (e.repeat) return;
      if (e.code === 'KeyF') { this.latch = !this.aim; this.setAim(this.latch); }
      if (e.code === 'Enter' && this.aim) act('shoot');
      if (e.code === 'KeyQ') { this.pose = this.pose === 'palm' ? 'pinch' : this.pose === 'pinch' ? 'none' : 'palm'; act('pose'); }
      if (e.code === 'KeyX') act('rip');
      if (e.code === 'KeyE') act('put');
      if (e.code === 'KeyT') act('call');
      if (e.code === 'KeyM') act('mic');
    });
    on('keyup', (e) => this.down.delete(e.code));
  }

  setAim(on: boolean) { if (on !== this.aim) { this.aim = on; if (!on) this.latch = false; this.changed(); } }
  start() { void (this.canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined); }

  input(): Input {
    const k = (...c: string[]) => (c.some((x) => this.down.has(x)) ? 1 : 0);
    this.fov += ((this.aim ? this.zoom : WIDE) - this.fov) * 0.24;
    return {
      x: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), z: k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'), yaw: this.yaw, pitch: this.pitch,
      run: !!k('ShiftLeft'), jump: !!k('Space'), crouch: !!k('KeyC'), aim: this.aim, pose: this.aim ? this.pose : 'none', fov: this.fov, ...this.force,
    };
  }
}
