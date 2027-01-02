// 画面に重ねるもの。ファインダー、出てくる写真、操作の案内

import type { Photo } from '../engine';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, html = '') => { const e = document.createElement(tag); e.className = name; e.innerHTML = html; return e; };
export const tall = (m: number) => (m < 1 ? `${m < 0.1 ? (m * 100).toFixed(1) : Math.round(m * 100)}cm` : `${m.toFixed(m < 10 ? 2 : 1)}m`);

export class Hud {
  private readonly curtain = make('div', 'curtain');
  private readonly finder = make('div', 'finder', '<i></i><i></i><i></i><i></i><b></b>');
  private readonly prints = make('div', 'prints');
  private readonly keys = make('div', 'keys');
  private readonly talk = make('div', 'say');
  readonly stat = make('div', 'stat');
  private readonly list: { id: number; node: HTMLElement }[] = [];
  private quiet = 0;
  private readonly tags = new Map<string, HTMLElement>();

  constructor(private readonly root: HTMLElement) {
    this.stat.hidden = true;
    root.append(this.finder, make('div', 'dot'), this.curtain, this.prints, this.keys, this.talk, this.stat);
  }

  aim(on: boolean) { this.root.classList.toggle('aim', on); }
  lens(fov: number, pose: string) {
    const mm = Math.round(12 / Math.tan(fov / 2));
    this.finder.querySelector('b')!.textContent = `${mm}mm　${pose === 'palm' ? '手のひら' : pose === 'pinch' ? 'つまむ' : '手なし'}`;
  }
  hints(rows: [string, string][]) {
    const html = rows.map(([k, v]) => `<div><kbd>${k}</kbd>${v}</div>`).join('');
    if (this.keys.innerHTML !== html) this.keys.innerHTML = html;
  }
  say(text: string, seconds = 2) { this.talk.textContent = text; this.talk.classList.add('on'); this.quiet = seconds; }

  blink() { this.curtain.classList.remove('go'); void this.curtain.offsetWidth; this.curtain.classList.add('go'); }

  /** 切る直前の画面を、写真の紙に写す */
  copy(view: HTMLCanvasElement) {
    const c = document.createElement('canvas');
    c.width = 640; c.height = Math.round((640 * view.height) / view.width);
    c.getContext('2d')!.drawImage(view, 0, 0, c.width, c.height);
    return c;
  }

  print(photo: Photo, picture: HTMLCanvasElement, by: string) {
    const node = make('div', 'print');
    const rows = photo.changes.filter((c) => Math.abs(Math.log(c.to / c.from)) > 0.05).sort((a, b) => Math.abs(Math.log(b.to / b.from)) - Math.abs(Math.log(a.to / a.from)));
    const text = make('p', '');
    text.innerHTML = rows.length ? rows.slice(0, 3).map((c) => `${c.name}　${tall(c.from)} → <em>${tall(c.to)}</em>`).join('\n') : photo.cut ? '足もとが切れていて、変わらなかった' : 'ふつうの写真';
    if (by) text.prepend(`${by}が撮った　`);
    node.append(picture, text);
    this.prints.append(node);
    this.list.push({ id: photo.id, node });
    if (this.list.length > 24) this.list.shift()!.node.remove();
    this.arrange();
  }

  private arrange() {
    const n = this.list.length;
    this.list.forEach(({ node }, i) => {
      const back = n - 1 - i, lean = ((i * 37) % 7) - 3;
      node.style.transform = back ? `translate(${-back * 5}%, ${-back * 2}%) rotate(${lean * 1.4}deg) scale(.86)` : `rotate(${lean * 0.5}deg)`;
      node.style.opacity = back > 2 ? '0' : '1';
    });
  }

  rip(id: number) {
    const i = this.list.findIndex((p) => p.id === id);
    if (i < 0) return;
    const { node } = this.list.splice(i, 1)[0]!;
    const cuts = ['polygon(0 0, 48% 0, 53% 18%, 46% 37%, 54% 58%, 47% 78%, 52% 100%, 0 100%)', 'polygon(48% 0, 100% 0, 100% 100%, 52% 100%, 47% 78%, 54% 58%, 46% 37%, 53% 18%)'];
    cuts.forEach((clip, k) => {
      const half = node.cloneNode(true) as HTMLElement;
      half.querySelector('canvas')!.getContext('2d')!.drawImage(node.querySelector('canvas')!, 0, 0);
      half.classList.add('half', k ? 'b' : 'a'); half.style.clipPath = clip; half.style.inset = 'auto 0 0 auto';
      this.prints.append(half);
      half.addEventListener('animationend', () => half.remove());
    });
    node.remove();
    this.arrange();
  }

  /** 友達の名札とひとこと。x, y は画面に対する割合。null なら隠す */
  tag(id: string, at: { x: number; y: number } | null, text: string, color: string, loud: boolean) {
    let e = this.tags.get(id);
    if (!e) { e = make('div', 'tag'); this.tags.set(id, e); this.root.prepend(e); }
    e.hidden = !at;
    if (!at) return;
    if (e.textContent !== text) e.textContent = text;
    e.classList.toggle('loud', loud);
    e.style.setProperty('--c', color);
    e.style.left = `${at.x * 100}%`; e.style.top = `${at.y * 100}%`;
  }

  update(dt: number) { if (this.quiet > 0 && (this.quiet -= dt) <= 0) this.talk.classList.remove('on'); }
}
