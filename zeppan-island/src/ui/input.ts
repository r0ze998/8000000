/** 矢印キーとゲームパッドで、画面上のボタンを方向で選べるようにする */
import { store } from './store';

const pickable = () => {
  const layers = [...document.querySelectorAll<HTMLElement>('[data-layer]')];
  const top = layers[layers.length - 1] ?? document.body;
  return [...top.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; });
};
export function move(dx: number, dy: number) {
  const all = pickable();
  const now = document.activeElement as HTMLElement | null;
  if (!now || !all.includes(now)) { (all.find((e) => e.matches('.btn-main')) ?? all[0])?.focus({ focusVisible: true } as FocusOptions); return; }
  if (dx && now instanceof HTMLInputElement && now.type === 'range') { // パッドの左右はつまみを動かす
    if (dx > 0) now.stepUp(); else now.stepDown();
    now.dispatchEvent(new Event('input', { bubbles: true })); return;
  }
  const a = now.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null, score = Infinity;
  for (const e of all) {
    if (e === now) continue;
    const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay;
    const along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx);
    if (along < 6) continue;
    const s = along + off * 2.4;
    if (s < score) { score = s; best = e; }
  }
  if (best) { best.focus({ focusVisible: true } as FocusOptions); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}

export const mark = (kind: 'mouse' | 'key' | 'pad') => { if (document.documentElement.dataset.input !== kind) document.documentElement.dataset.input = kind; };

/** パッドのボタンを、キー操作と同じ入口へ流す */
const PAD: Record<number, string> = { 1: 'Escape', 2: ' ', 3: 'e', 4: 'PageUp', 5: 'PageDown', 9: 'Escape' };
export function startPad() {
  const held = new Set<string>(); let next = 0;
  const id = window.setInterval(() => {
    const p = navigator.getGamepads?.().find((g) => g?.connected);
    if (!p) return;
    const now = performance.now();
    const press = (k: string, on: boolean, f: () => void) => { if (!on) held.delete(k); else if (!held.has(k)) { held.add(k); mark('pad'); f(); } };
    press('a', !!p.buttons[0]?.pressed, () => { if (store.playing) store.skip(); else if (document.activeElement instanceof HTMLButtonElement) document.activeElement.click(); else move(0, 1); });
    for (const [b, key] of Object.entries(PAD)) press(`b${b}`, !!p.buttons[+b]?.pressed, () => dispatchEvent(new KeyboardEvent('keydown', { key })));
    const x = (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0) || (Math.abs(p.axes[0] ?? 0) > 0.55 ? Math.sign(p.axes[0]!) : 0);
    const y = (p.buttons[13]?.pressed ? 1 : 0) - (p.buttons[12]?.pressed ? 1 : 0) || (Math.abs(p.axes[1] ?? 0) > 0.55 ? Math.sign(p.axes[1]!) : 0);
    if (!x && !y) next = 0;
    else if (now > next) { next = now + (next ? 130 : 300); mark('pad'); if (Math.abs(x) >= Math.abs(y)) move(x, 0); else move(0, y); }
  }, 16);
  return () => clearInterval(id);
}
