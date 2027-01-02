// 画面に重ねるもの。ファインダー、出てくる写真、操作の案内

import { called, esc, my, nameOf } from './me';
import { PEOPLE, WHO, type Duel, type Photo, type Quest, type Round, type View, type Who } from '../engine';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, html = '') => { const e = document.createElement(tag); e.className = name; e.innerHTML = html; return e; };
export const tall = (m: number) => (m < 1 ? `${m < 0.1 ? (m * 100).toFixed(1) : Math.round(m * 100)}cm` : `${m.toFixed(m < 10 ? 2 : 1)}m`);

const top0 = window.top;
/** 大きく変わった順 */
const top = (p: Photo) => p.changes.filter((c) => Math.abs(Math.log(c.to / c.from)) > 0.05).sort((a, b) => Math.abs(Math.log(b.to / b.from)) - Math.abs(Math.log(a.to / a.from)));

const verdict = (d: Duel) => { const [a, b] = d.ranks as [Who, Who]; return d.score[a] === d.score[b] && d.lost[a] === d.lost[b] ? '引き分け！' : a === my.who ? 'あなたの勝ち！' : `${nameOf(a)}の勝ち！`; };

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
  private readonly shots: { picture: HTMLCanvasElement; text: string; show: number }[] = [];
  private result: HTMLElement | null = null;

  constructor(private readonly root: HTMLElement) {
    this.stat.hidden = true;
    root.append(this.finder, make('div', 'dot'), this.curtain, this.prints, this.keys, this.talk, this.boom, this.news, this.alarm, this.lesson, this.tiny, this.ready, this.mike, this.board, this.clock, this.stat);
    this.board.hidden = this.clock.hidden = this.lesson.hidden = this.tiny.hidden = this.mike.hidden = true;
  }

  aim(on: boolean) { this.root.classList.toggle('aim', on); }
  /** lock は、いま切れば乗る（つまめる）ものの名前 */
  lens(fov: number, pose: string, lock: string | null) {
    const mm = Math.round(12 / Math.tan(fov / 2)), text = lock ? `${lock}${pose === 'pinch' ? 'をつまめる' : 'が乗る'}` : `${mm}mm　${pose === 'palm' ? '手のひら' : pose === 'pinch' ? 'つまむ' : '手なし'}`, b = this.finder.querySelector('b')!;
    if (b.textContent !== text) b.textContent = text;
    this.finder.classList.toggle('lock', !!lock);
  }
  /** はじめの1枚までの案内。1つずつ出す */
  teach(html: string | null) { this.lesson.hidden = !html; if (html && this.lesson.innerHTML !== html) this.lesson.innerHTML = html; }
  private readonly lesson = make('div', 'lesson');
  /** 小人でいる残り */
  small(left: number, whole: number) {
    this.tiny.hidden = left <= 0;
    if (left <= 0) return;
    const text = `元の大きさまで ${Math.ceil(left)}`, b = this.tiny.querySelector('b')!;
    if (b.textContent !== text) b.textContent = text;
    this.tiny.querySelector('i')!.style.scale = `${left / whole} 1`;
  }
  private readonly tiny = make('div', 'tiny', '<b></b><span>小さいままでも撮り返せる</span><u><i></i></u>');
  /** 3、2、1 */
  count(text: string) { this.ready.textContent = text; this.ready.className = 'ready'; if (text) { void this.ready.offsetWidth; this.ready.classList.add('go'); } }
  private readonly ready = make('div', 'ready');
  /** マイクの様子。null なら隠す */
  mic(on: boolean | null, level: number) { this.mike.hidden = on === null; this.mike.classList.toggle('on', !!on); this.mike.style.setProperty('--l', level.toFixed(2)); const t = on ? 'マイク入' : 'マイク切', b = this.mike.querySelector('b')!; if (b.textContent !== t) b.textContent = t; }
  private readonly mike = make('div', 'mike', '<i></i><b></b><kbd>M</kbd>');
  talking(level: Record<Who, number>) { for (const e of this.board.querySelectorAll<HTMLElement>('[data-who]')) e.style.setProperty('--l', level[e.dataset.who as Who].toFixed(2)); }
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
  shout(photo: Photo, points: number, unit = '', by = '') {
    const c = by ? photo.changes.find((x) => x.id === my.who) : top(photo)[0];
    if (!c) return;
    this.quiet = 0; this.talk.classList.remove('on'); // 同じ所に出る知らせは、結果に譲る
    this.boom.innerHTML = `<small></small><p>${tall(c.from)}<i>→</i><b>${tall(c.to)}</b></p>${points ? `<u>${unit ? points + unit : `+${points}`}</u>` : ''}`;
    this.boom.querySelector('small')!.textContent = by ? `${by}に撮られた！` : called(c) + (photo.changes.length > 1 ? `、ほか${photo.changes.length - 1}つ` : '');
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
  time(left: number, note: string) {
    const s = Math.ceil(left), text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, [b, p] = [...this.clock.children] as [HTMLElement, HTMLElement];
    if (b.textContent !== text) b.textContent = text;
    if (p.textContent !== note) p.textContent = note;
    this.clock.classList.toggle('soon', s <= 10);
  }

  /** 撮り合いの順位。だれがいま小人かも、ひと目で分かるように */
  ranks(duel: Duel, view: View) {
    this.board.hidden = this.clock.hidden = false;
    const html = duel.ranks.map((w) => `<li class="rank ${w === my.who ? 'me' : ''} ${view.people[w].scale < 0.6 ? 'small' : ''}" data-who="${w}" style="--c:${PEOPLE[w].color}"><b>${esc(nameOf(w))}</b><i>${duel.score[w]}</i></li>`).join('');
    if (this.ranked !== html) { this.ranked = html; this.board.querySelector('ol')!.innerHTML = html; }
  }
  private ranked = '';
  /** だれがだれを撮ったか */
  feed(who: Who, hit: Who[]) {
    for (const w of hit) {
      const e = make('div', '', `<b style="--c:${PEOPLE[who].color}">${esc(nameOf(who))}</b>が<b style="--c:${PEOPLE[w].color}">${esc(nameOf(w))}</b>を小人にした`);
      this.news.append(e); setTimeout(() => e.remove(), 4200);
      if (this.news.children.length > 3) this.news.firstElementChild!.remove();
    }
  }
  private readonly news = make('div', 'news');
  private readonly alarm = make('div', 'alarm', `${WHO.map((w) => `<i data-who="${w}" style="--c:${PEOPLE[w].color}"></i>`).join('')}<p></p>`);
  warn(list: { who: Who; left: number; turn: number }[]) {
    this.alarm.classList.toggle('on', list.length > 0);
    for (const e of this.alarm.querySelectorAll<HTMLElement>('i')) {
      const t = list.find((x) => x.who === e.dataset.who);
      e.hidden = !t;
      if (t) e.style.transform = `rotate(${t.turn}rad) translateY(calc(var(--u) * -${(24 + t.left * 5).toFixed(2)}))`;
    }
    const text = list.length ? `${list.map((x) => nameOf(x.who)).join('と')}が狙ってる！ 走れ、足もとを隠せ` : '', p = this.alarm.querySelector('p')!;
    if (p.textContent !== text) p.textContent = text;
  }

  /** 結果。いちばん見ばえのする1枚を大きく、残りを並べる */
  finish(round: Round | Duel, go: { again: (() => void) | null; leave: () => void; back: string }) {
    const versus = 'ranks' in round;
    this.warn([]);
    const best = [...this.shots].sort((a, b) => b.show - a.show), node = make('div', 'result');
    node.innerHTML = `<div class="best"></div><div class="sum"><h2>${versus ? verdict(round) : best.length ? '今日の1枚' : 'まだ1枚も変わっていない'}</h2>${versus ? this.podium(round) : `<p class="score">${round.score}<small>点</small></p><p>お題 ${round.cleared.length}つ達成　写真 ${this.shots.length}枚</p>`}${versus ? '' : '<div class="rest"></div>'}<div class="acts"><button class="again">${go.again ? 'もう1回' : '部屋の主を待っています'}</button><button class="save">写真を保存</button><button class="leave">${go.back}</button></div></div>`;
    const card = (s: (typeof best)[number], name: string) => { const f = make('figure', name), t = make('figcaption', ''); t.textContent = s.text; f.append(s.picture, t); return f; };
    if (best[0]) node.querySelector('.best')!.append(card(best[0], 'big'));
    if (!versus) best.slice(1, 7).forEach((s) => node.querySelector('.rest')!.append(card(s, 'mini')));
    const again = node.querySelector<HTMLButtonElement>('.again')!;
    again.disabled = !go.again; if (go.again) again.addEventListener('click', go.again);
    node.querySelector('.leave')!.addEventListener('click', go.leave);
    const save = node.querySelector<HTMLButtonElement>('.save')!;
    save.hidden = !best[0] || self !== top0;
    save.addEventListener('click', () => { const a = document.createElement('a'); a.download = 'perse-photo.png'; a.href = postcard(best[0]!).toDataURL('image/png'); a.click(); });
    this.root.classList.add('over'); this.root.append(node); this.result = node;
  }

  private podium(d: Duel) { return `<ol class="podium">${d.ranks.map((w, i) => `<li style="--c:${PEOPLE[w].color}"><i>${i + 1}</i><b>${esc(nameOf(w))}</b><span>撮った ${d.score[w]}　撮られた ${d.lost[w]}</span></li>`).join('')}</ol>`; }

  /** はじめの状態に戻す */
  reset() {
    this.result?.remove(); this.result = null; this.root.classList.remove('over');
    for (const p of this.list.splice(0)) p.node.remove();
    this.shots.length = 0; this.swap = 0; this.ranked = ''; this.news.innerHTML = ''; this.warn([]); this.boom.className = 'boom'; this.count(''); this.teach(null); this.small(0, 1); this.board.hidden = this.clock.hidden = true;
    for (const t of this.tags.values()) t.hidden = true;
  }

  print(photo: Photo, picture: HTMLCanvasElement, by: string, show = 0) {
    const node = make('div', 'print');
    const rows = top(photo);
    if (rows[0]) {
      const copy = document.createElement('canvas'); copy.width = picture.width; copy.height = picture.height; copy.getContext('2d')!.drawImage(picture, 0, 0);
      this.shots.push({ picture: copy, text: `${called(rows[0])} ${tall(rows[0].from)} → ${tall(rows[0].to)}${by ? `（${by}が撮った）` : ''}`, show });
    }
    const text = make('p', '');
    text.innerHTML = rows.length ? rows.slice(0, by ? 2 : 3).map((c) => `${esc(called(c))}　${tall(c.from)} → <em>${tall(c.to)}</em>`).join('\n') : photo.cut ? '足もとが切れていて、変わらなかった' : 'ふつうの写真';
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
