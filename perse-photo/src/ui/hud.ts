// 画面に重ねるもの。ファインダー、出てくる写真、操作の案内

import type { Photo, Quest, Round } from '../engine';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, html = '') => { const e = document.createElement(tag); e.className = name; e.innerHTML = html; return e; };
export const tall = (m: number) => (m < 1 ? `${m < 0.1 ? (m * 100).toFixed(1) : Math.round(m * 100)}cm` : `${m.toFixed(m < 10 ? 2 : 1)}m`);

const top0 = window.top;
/** 大きく変わった順 */
const top = (p: Photo) => p.changes.filter((c) => Math.abs(Math.log(c.to / c.from)) > 0.05).sort((a, b) => Math.abs(Math.log(b.to / b.from)) - Math.abs(Math.log(a.to / a.from)));

/** 人に見せるための1枚。写真の紙に、何が起きたかを添える */
function postcard(s: { picture: HTMLCanvasElement; text: string }) {
  const c = document.createElement('canvas'), { width: w, height: h } = s.picture, m = 36;
  c.width = w + m * 2; c.height = h + m * 2 + 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, c.width, c.height); g.drawImage(s.picture, m, m);
  g.fillStyle = '#23211d'; g.font = '800 34px "Hiragino Sans", "Noto Sans JP", sans-serif'; g.fillText(s.text, m, m + h + 62, w - 210);
  g.font = '700 20px "Hiragino Sans", "Noto Sans JP", sans-serif'; g.textAlign = 'right'; g.fillText('パース・フォト', c.width - m, m + h + 62);
  return c;
}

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
  private readonly boom = make('div', 'boom');
  private readonly board = make('div', 'board', '<ol></ol>');
  private readonly clock = make('div', 'clock', '<b></b><span></span>');
  private readonly shots: { picture: HTMLCanvasElement; text: string; points: number }[] = [];
  private result: HTMLElement | null = null;

  constructor(private readonly root: HTMLElement) {
    this.stat.hidden = true;
    root.append(this.finder, make('div', 'dot'), this.curtain, this.prints, this.keys, this.talk, this.boom, this.board, this.clock, this.stat);
    this.board.hidden = this.clock.hidden = true;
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
    c.width = 1280; c.height = Math.round((1280 * view.height) / view.width);
    c.getContext('2d')!.drawImage(view, 0, 0, c.width, c.height);
    return c;
  }

  /** 起きたことを、画面の真ん中の上に大きく出す */
  shout(photo: Photo, points: number) {
    const c = top(photo)[0];
    if (!c) return;
    this.boom.innerHTML = `<small></small><p>${tall(c.from)}<i>→</i><b>${tall(c.to)}</b></p>${points ? `<u>+${points}</u>` : ''}`;
    this.boom.querySelector('small')!.textContent = c.name + (photo.changes.length > 1 ? `、ほか${photo.changes.length - 1}つ` : '');
    this.boom.className = `boom ${c.to < c.from ? 'less' : 'more'}`; void this.boom.offsetWidth; this.boom.classList.add('go');
  }

  /** お題の札。かなったものは、判子を押してから次に替える */
  quests(round: Round, done: Quest[] = []) {
    this.board.hidden = this.clock.hidden = false;
    const list = this.board.querySelector('ol')!, draw = (qs: Quest[]) => { list.innerHTML = qs.map((q) => `<li class="${done.includes(q) ? 'done' : ''}"><b>${q.text}</b><span>${q.tip}</span></li>`).join(''); };
    if (!done.length) { this.old = [...round.open]; draw(this.old); return; }
    draw(this.old);
    this.swap = 1.7; this.old = [...round.open];
  }
  private old: Quest[] = []; private swap = 0;
  time(round: Round) {
    const s = Math.ceil(round.left), text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, [b, p] = [...this.clock.children] as [HTMLElement, HTMLElement];
    if (b.textContent !== text) b.textContent = text;
    if (p.textContent !== `${round.score}点`) p.textContent = `${round.score}点`;
    this.clock.classList.toggle('soon', s <= 10);
  }

  /** 結果。いちばんびっくりした1枚を大きく、残りを並べる */
  finish(round: Round, again: () => void) {
    const best = [...this.shots].sort((a, b) => b.points - a.points), node = make('div', 'result');
    node.innerHTML = `<div class="best"></div><div class="sum"><h2>${best.length ? '今日の1枚' : 'まだ1枚も変わっていない'}</h2><p class="score">${round.score}<small>点</small></p><p>お題 ${round.cleared.length}つ達成　写真 ${this.shots.length}枚</p><div class="rest"></div><button class="again">もう1回撮りに行く</button><button class="save">今日の1枚を保存</button></div>`;
    const card = (s: (typeof best)[number], name: string) => { const f = make('figure', name), t = make('figcaption', ''); t.textContent = s.text; f.append(s.picture, t); return f; };
    if (best[0]) node.querySelector('.best')!.append(card(best[0], 'big'));
    best.slice(1, 7).forEach((s) => node.querySelector('.rest')!.append(card(s, 'mini')));
    node.querySelector('.again')!.addEventListener('click', again);
    const save = node.querySelector<HTMLButtonElement>('.save')!;
    save.hidden = !best[0] || self !== top0;
    save.addEventListener('click', () => { const a = document.createElement('a'); a.download = 'perse-photo.png'; a.href = postcard(best[0]!).toDataURL('image/png'); a.click(); });
    this.root.classList.add('over'); this.root.append(node); this.result = node;
  }

  /** はじめの状態に戻す */
  reset() {
    this.result?.remove(); this.result = null; this.root.classList.remove('over');
    for (const p of this.list.splice(0)) p.node.remove();
    this.shots.length = 0; this.swap = 0; this.boom.className = 'boom';
  }

  print(photo: Photo, picture: HTMLCanvasElement, by: string, points = 0) {
    const node = make('div', 'print');
    const rows = top(photo);
    if (rows[0]) {
      const copy = document.createElement('canvas'); copy.width = picture.width; copy.height = picture.height; copy.getContext('2d')!.drawImage(picture, 0, 0);
      this.shots.push({ picture: copy, text: `${rows[0].name} ${tall(rows[0].from)} → ${tall(rows[0].to)}${by ? `（${by}が撮った）` : ''}`, points });
    }
    const text = make('p', '');
    text.innerHTML = rows.length ? rows.slice(0, by ? 2 : 3).map((c) => `${c.name}　${tall(c.from)} → <em>${tall(c.to)}</em>`).join('\n') : photo.cut ? '足もとが切れていて、変わらなかった' : 'ふつうの写真';
    if (by) text.prepend(`${by}が撮った\n`);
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

  update(dt: number) {
    if (this.swap > 0 && (this.swap -= dt) <= 0) this.board.querySelector('ol')!.innerHTML = this.old.map((q) => `<li><b>${q.text}</b><span>${q.tip}</span></li>`).join('');
    if (this.quiet > 0 && (this.quiet -= dt) <= 0) this.talk.classList.remove('on');
  }
}
