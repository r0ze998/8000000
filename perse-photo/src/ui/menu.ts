// 題名、部屋、設定。遊んでいないときに出る画面は、ぜんぶここ

import { PEOPLE, type Who } from '../engine';
import type { Seat } from '../net/wire';
import { esc } from './me';
import { keep, prefs } from './prefs';

export type Pick = 'party' | 'quest' | 'bots' | 'free';
export interface Hands {
  play(p: Exclude<Pick, 'party'>): void;
  host(name: string): Promise<void>; join(code: string, name: string): Promise<void>;
  start(): void; leave(): void; mic(): Promise<boolean>; resume(): void; quit(): void;
  /** 音の設定が変わった、ボタンに触れた */
  tuned(): void; touch(kind: 'press' | 'hover'): void;
}
type Screen = 'load' | 'title' | 'door' | 'lobby' | 'pause' | 'setup' | 'none';

const KEYS: [string, string][] = [
  ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>', '歩く'], ['<kbd>Shift</kbd>', '走る'], ['<kbd>Space</kbd>', '跳ぶ、手から降りる'], ['<kbd>C</kbd>', 'しゃがむ'],
  ['<kbd>右クリック</kbd>', '押しているあいだ構える（<kbd>F</kbd>で構えたまま）'], ['<kbd>左クリック</kbd>', '撮る、持っていれば投げる'], ['<kbd>Q</kbd>', '手のひら、つまむ、手なし'], ['<kbd>ホイール</kbd>', 'ズーム'],
  ['<kbd>E</kbd>', 'そっと離す'], ['<kbd>X</kbd>', '写真を破って元に戻す（1人のとき）'], ['<kbd>T</kbd>', '友達に撮ってもらう（1人のとき）'], ['<kbd>M</kbd>', 'マイクの入り切り'],
];
const slider = (id: string, text: string, low: number, high: number, v: number) => `<label>${text}<input type="range" data-set="${id}" min="${low}" max="${high}" step="0.05" value="${v}"><output>${Math.round(v * 100)}%</output></label>`;
const check = (id: string, text: string, v: boolean) => `<label class="check"><input type="checkbox" data-set="${id}"${v ? ' checked' : ''}><i></i>${text}</label>`;
const setup = () => `<div class="sets">${slider('look', '視点の速さ', 0.3, 2.5, prefs.look)}${slider('volume', '効果音', 0, 1, prefs.volume)}${slider('voice', '友達の声', 0, 1.5, prefs.voice)}${check('flip', '上下の視点を逆にする', prefs.flip)}${check('shake', '大きなものが落ちたとき、画面を揺らす', prefs.shake)}</div><dl class="keylist">${KEYS.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl>`;

export class Menu {
  readonly root = document.createElement('div');
  private screen: Screen = 'load';
  private from: Screen = 'title';
  credit = '';
  /** 部屋で遊んでいる最中か。休憩の画面の言い方が変わる */
  party = false;

  constructor(parent: HTMLElement, private readonly hands: Hands) {
    this.root.className = 'menu'; parent.append(this.root);
    this.root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]'); if (b && !(b as HTMLButtonElement).disabled) { hands.touch('press'); void this.act(b.dataset.do!, b); } });
    this.root.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest('button'), was = (e.relatedTarget as HTMLElement | null)?.closest?.('button'); if (b && b !== was && !b.disabled) hands.touch('hover'); });
    this.root.addEventListener('input', (e) => {
      const i = e.target as HTMLInputElement, k = i.dataset.set;
      if (i.name === 'code') i.value = i.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (!k) return;
      keep({ [k]: i.type === 'checkbox' ? i.checked : Number(i.value) });
      const o = i.parentElement!.querySelector('output'); if (o) o.textContent = `${Math.round(Number(i.value) * 100)}%`;
      hands.tuned();
    });
    this.root.addEventListener('submit', (e) => { e.preventDefault(); void this.enter(); });
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && (this.screen === 'setup' || this.screen === 'door')) this.show(this.screen === 'setup' ? this.from : 'title'); });
  }
  get now() { return this.screen; }

  private logo(text = 'シャッターを切ると、<br><b>見えたとおりの大きさ</b>が本物になる。') { return `<h1><span>パース</span><span>フォト</span></h1><p class="tag-line">${text}</p>`; }
  load(part: number) { if (this.screen === 'load') { if (!this.root.innerHTML) this.root.innerHTML = `<section class="title-page">${this.logo()}<div class="bar"><i></i></div></section>`; this.root.querySelector<HTMLElement>('.bar i')!.style.scale = `${part} 1`; } }
  fail(text: string) { this.root.innerHTML = `<section class="title-page">${this.logo()}<p class="oops"></p></section>`; this.root.querySelector('.oops')!.textContent = text; }

  show(s: Screen, note = '') {
    if (s === 'setup') this.from = this.screen;
    this.screen = s;
    this.root.hidden = s === 'none'; this.root.dataset.screen = s;
    const say = note ? `<p class="oops" role="alert">${esc(note)}</p>` : '';
    if (s === 'title') this.root.innerHTML = `<section class="title-page">${this.logo()}${say}
      <nav>
        <button class="big" data-do="party"><b>友達と撮り合う</b><span>2〜4人。部屋番号で集まる</span></button>
        <button data-do="quest"><b>お題を撮る</b><span>1人、3分</span></button>
        <button data-do="bots"><b>機械の友達と撮り合う</b><span>1人、3分</span></button>
        <button data-do="free"><b>自由に撮る</b><span>時間もお題もなし</span></button>
        <button class="plain" data-do="setup">操作と設定</button>
      </nav><small>${this.credit}</small></section>`;
    else if (s === 'door') this.root.innerHTML = `<section class="card door"><header><h2>友達と撮り合う</h2><button class="plain" data-do="title">もどる</button></header>${say}
      <form><label class="name">名前<input name="name" maxlength="8" autocomplete="off" spellcheck="false" placeholder="8文字まで" value="${esc(prefs.name)}"></label><div class="sets">${check('talk', '声で話す（部屋に入るとマイクが入る）', prefs.talk)}</div>
      <div class="ways"><div><h3>部屋を作る</h3><p>番号が出るので、友達に伝える。</p><button type="button" class="red" data-do="host">部屋を作る</button></div>
      <div><h3>部屋に入る</h3><input name="code" maxlength="4" autocomplete="off" spellcheck="false" aria-label="部屋番号" placeholder="番号"><button class="red" type="submit" data-do="join">入る</button></div></div></form>
      <p class="fine">つないだ相手には、あなたのIPアドレスが伝わります。番号は、知っている人にだけ教えてください。</p></section>`;
    else if (s === 'pause') this.root.innerHTML = `<section class="card pause"><header><h2>${this.party ? '設定（遊びは続いている）' : 'ひと休み'}</h2></header><div class="row"><button class="red" data-do="resume">つづける</button><button data-do="quit">${this.party ? '部屋から出る' : '題名にもどる'}</button></div>${setup()}</section>`;
    else if (s === 'setup') this.root.innerHTML = `<section class="card pause"><header><h2>操作と設定</h2><button class="plain" data-do="back">もどる</button></header>${setup()}</section>`;
    if (s === 'door') this.root.querySelector<HTMLInputElement>(prefs.name ? '[name=code]' : '[name=name]')!.focus();
  }

  /** 部屋。席が変わるたびに描き直す */
  lobby(code: string, seats: Seat[], me: Who, hosting: boolean, note = '') {
    const fresh = this.screen !== 'lobby';
    this.screen = 'lobby'; this.root.hidden = false; this.root.dataset.screen = 'lobby';
    const host = seats.find((s) => s.who === 'ki')!, n = seats.filter((s) => s.human).length;
    const html = `<header><div class="code"><span>部屋番号</span><b>${[...code].map((c) => `<i>${esc(c)}</i>`).join('')}</b><button data-do="copy">番号をコピー</button></div><button class="plain" data-do="leave">部屋から出る</button></header>${note ? `<p class="oops" role="alert">${esc(note)}</p>` : ''}
      <ol class="seats">${seats.map((s) => `<li data-who="${s.who}" class="${s.human ? 'here' : 'free'} ${s.who === me ? 'me' : ''}" style="--c:${PEOPLE[s.who].color}"><span class="doll" aria-hidden="true"><svg viewBox="0 0 100 100">${DOLLS[s.who]}</svg></span><b>${esc(s.human ? s.name : '空席')}</b><small>${s.who === me ? 'あなた' : s.human ? (s.mic ? 'マイク入' : 'マイク切') : '機械の友達が入る'}</small></li>`).join('')}</ol>
      <div class="row"><button class="micro" data-do="mic" aria-pressed="${seats.find((s) => s.who === me)!.mic}"><i></i>${seats.find((s) => s.who === me)!.mic ? 'マイクを切る' : 'マイクを入れる'}</button>${hosting ? `<button class="red" data-do="start">${n > 1 ? `${n}人ではじめる` : 'はじめる'}</button>` : `<p class="wait">${esc(host.name)}が始めるのを待っている</p>`}</div>
      <p class="fine">ふつうの大きさの友達を、いちばん多く小人にした人の勝ち。3分。体の大きさで、声の高さも変わる。</p>`;
    if (fresh) this.root.innerHTML = '<section class="card lobby"></section>';
    this.root.querySelector('section')!.innerHTML = html;
  }
  levels(l: Record<string, number>) { if (this.screen === 'lobby') for (const e of this.root.querySelectorAll<HTMLElement>('.seats li')) e.style.setProperty('--l', (l[e.dataset.who!] ?? 0).toFixed(2)); }

  private name() { const v = this.root.querySelector<HTMLInputElement>('[name=name]')?.value.trim() ?? ''; keep({ name: v }); return v; }
  private busy(b: HTMLElement | null, text: string) { for (const x of this.root.querySelectorAll('button')) x.disabled = true; if (b) b.textContent = text; }
  private async enter() {
    const code = this.root.querySelector<HTMLInputElement>('[name=code]')!;
    if (code.value.length !== 4) { code.focus(); code.classList.remove('shake'); void code.offsetWidth; code.classList.add('shake'); return; }
    const c = code.value, n = this.name(); this.busy(this.root.querySelector('[data-do=join]'), '探している');
    await this.hands.join(c, n);
  }
  private async act(what: string, b: HTMLElement) {
    const h = this.hands;
    if (what === 'party') this.show('door'); else if (what === 'title') this.show('title'); else if (what === 'setup') this.show('setup'); else if (what === 'back') this.show(this.from);
    else if (what === 'quest' || what === 'bots' || what === 'free') h.play(what);
    else if (what === 'host') { const n = this.name(); this.busy(b, '用意している'); await h.host(n); } else if (what === 'start') { (b as HTMLButtonElement).disabled = true; h.start(); } else if (what === 'leave') h.leave(); else if (what === 'resume') h.resume(); else if (what === 'quit') h.quit();
    else if (what === 'copy') { const t = this.root.querySelector('.code b')!.textContent!; try { await navigator.clipboard.writeText(t); b.textContent = 'コピーした'; } catch { getSelection()?.selectAllChildren(this.root.querySelector('.code b')!); b.textContent = '選んだので Ctrl+C'; } } else if (what === 'mic') { if (!await h.mic()) { b.textContent = 'マイクを使えない'; (b as HTMLButtonElement).disabled = true; } }
  }
}

/** 席の顔。ぬいぐるみと同じ、耳と毛の形 */
const face = '<circle cx="36" cy="58" r="6" fill="#1b1a17"/><circle cx="64" cy="58" r="6" fill="#1b1a17"/><circle cx="38" cy="56" r="2" fill="#fff"/><circle cx="66" cy="56" r="2" fill="#fff"/><ellipse cx="50" cy="69" rx="17" ry="12" fill="#f4ead6"/><ellipse cx="50" cy="64" rx="5" ry="3.6" fill="#1b1a17"/><path d="M42 71q4 5 8 0q4 5 8 0" fill="none" stroke="#1b1a17" stroke-width="2.4" stroke-linecap="round"/>';
const DOLLS = {
  ki: `<path d="M50 30q-8-16-2-22q3 8 6 10q-1-7 5-12q0 12-4 24z" fill="var(--c)"/><circle cx="50" cy="58" r="34" fill="var(--c)"/>${face}`,
  aka: `<circle cx="24" cy="31" r="12" fill="var(--c)"/><circle cx="76" cy="31" r="12" fill="var(--c)"/><circle cx="50" cy="58" r="34" fill="var(--c)"/>${face}`,
  midori: `<ellipse cx="36" cy="22" rx="8" ry="21" fill="var(--c)"/><ellipse cx="64" cy="22" rx="8" ry="21" fill="var(--c)"/><circle cx="50" cy="60" r="34" fill="var(--c)"/>${face}`,
  ao: `<path d="M20 50L22 14L48 32zM80 50L78 14L52 32z" fill="var(--c)"/><circle cx="50" cy="58" r="34" fill="var(--c)"/>${face}`,
};
