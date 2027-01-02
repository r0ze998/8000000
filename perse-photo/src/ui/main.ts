import { Duel } from '../engine';
import { Guested, Host, type Party } from '../net/party';
import { RoomError, claudeRoom, peerServer, type ClaudeRoom, type Signal } from '../net/signal';
import { Voice } from '../net/voice';
import { Game } from './game';
import { my, resetNames } from './me';
import { Menu } from './menu';
import { vram } from './measure';
import { places } from './places';
import { keep, prefs } from './prefs';
import { Sound } from './sound';

const q = new URLSearchParams(location.search);
const canvas = document.querySelector<HTMLCanvasElement>('#view')!, root = document.querySelector<HTMLElement>('#hud')!;
const name = q.get('place') ?? 'mellifont', manual = q.has('manual'), bench = q.has('bench');
const SECONDS = Number(q.get('round') ?? 180);
const WRONG: Record<RoomError['kind'], string> = {
  missing: 'その番号の部屋が見つからない。番号と、友達が部屋を開いているかを確かめて', offline: '部屋を探す所につながらない。回線を確かめて、もう一度', nolink: '部屋は見つかったが、相手の機械とつながらない。会社や学校の回線では、つながらないことがある',
  full: 'その部屋は4人でいっぱい', version: '友達と版がちがう。2人ともページを開き直して', taken: '部屋番号を取れなかった。もう一度',
};
const wrong = (e: unknown) => (e instanceof RoomError ? WRONG[e.kind] : `うまくいかなかった: ${e instanceof Error ? e.message : String(e)}`);

/** claude.ai の上なら、そのページを開いている人どうしでつなぐ。ほかでは PeerServer を使う */
const claude = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude, rooms = claude?.use('room').catch(() => null);
async function signal(): Promise<Signal> {
  if (rooms) { const room = await Promise.race([rooms, new Promise<null>((ok) => setTimeout(() => ok(null), 8000))]); if (room) return claudeRoom(room as ClaudeRoom); }
  return peerServer(q.get('broker') ?? undefined);
}

async function main() {
  let game!: Game, ctx: AudioContext | null = null, party: Party | null = null, voice: Voice | null = null;
  /** 題名や部屋の後ろで、景色だけを見せている */
  let idle = true, paused = false, kind: 'quest' | 'bots' | 'free' = 'quest', face = 0;

  const wake = () => {
    if (!ctx) { ctx = new AudioContext(); game.sound = new Sound(ctx); game.sound.wind(); tune(); }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  };
  const tune = () => { if (game.sound) game.sound.volume = prefs.volume; if (voice) voice.volume = prefs.voice; };
  const enter = () => { idle = false; paused = false; menu.show('none'); root.classList.remove('title'); game.controls.start(); };

  const backdrop = async () => { idle = true; paused = false; root.classList.add('title'); my.who = 'ki'; await game.begin({ seconds: 0 }); face = game.controls.yaw; };
  const home = async (note = '') => {
    const p = party; party = null; p?.leave(); voice?.close(); voice = null;
    game.net = null; game.speaks = game.human = () => false; game.mic = () => undefined; menu.party = false; resetNames();
    document.exitPointerLock(); menu.show(note ? 'door' : 'title', note); await backdrop();
  };
  const solo = async (k: typeof kind) => { kind = k; wake(); enter(); await game.begin({ seconds: k === 'free' ? 0 : SECONDS, versus: k === 'bots' }); };

  const seats = () => { if (!party) return; for (const s of party.seats) my.names[s.who] = s.name; voice?.sync(); if (menu.now === 'lobby') lobby(); };
  const lobby = (note = '') => menu.lobby(party!.code, party!.seats, party!.me, party!.hosting, note);
  const mic = async () => { const ok = await voice!.toggle(); if (party && ok && !party.hosting) { party.seat(party.me).mic = voice!.on; seats(); } return ok; };
  /** マイクの許しは、部屋に入る前に取る。claude.ai では、はじめて許すとページが読み直されるため */
  const ask = async () => { if (!prefs.talk) return false; try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop()); return true; } catch { return false; } };
  const settle = (p: Party, talk: boolean) => {
    party = p; menu.party = true; voice = new Voice(wake(), p); tune();
    p.onSeats = seats;
    p.onEnd = (why) => { if (why === 'gone') void home('部屋が閉じたか、回線が切れた'); else if (menu.now === 'lobby') lobby('番号を案内する所との回線が切れた。いまいる人とは遊べるが、新しくは入れない'); };
    p.onLobby = () => { game.net = null; document.exitPointerLock(); void backdrop().then(() => { if (party === p) lobby(); }); };
    p.onStart = (s) => {
      my.who = p.me;
      game.net = p instanceof Host ? p : null;
      if (p instanceof Host) p.tally = () => (game.duel && !game.over ? { score: game.duel.score, lost: game.duel.lost } : null);
      void game.begin({ seconds: s.seconds, versus: true, live: s.world, from: s.score && s.lost ? { score: s.score, lost: s.lost } : undefined, count: !s.late });
      enter();
      if (!game.controls.locked) setTimeout(() => { if (!game.controls.locked && !idle) menu.show('pause'); }, 400); // ブラウザは、自分で押さないと視点を渡してくれないことがある
    };
    game.speaks = (w) => p.seat(w).mic; game.human = (w) => p.seat(w).human; game.mic = () => void mic();
    seats(); lobby(prefs.talk && !talk ? 'マイクを使えないので、声なしで入った' : '');
    if (talk) void mic();
  };

  const menu = new Menu(root, {
    play: (k) => void solo(k),
    host: async (n) => { wake(); const talk = await ask(); try { settle(await Host.open(await signal(), n || 'キイロ'), talk); } catch (e) { menu.show('door', wrong(e)); } },
    join: async (code, n) => { wake(); const talk = await ask(); try { settle(await Guested.enter(await signal(), code, n, place), talk); } catch (e) { menu.show('door', wrong(e)); } },
    start: () => { if (party instanceof Host) void party.start(place, SECONDS); },
    leave: () => void home(), quit: () => void home(), mic, resume: () => { wake(); enter(); }, tuned: tune,
    touch: (k) => { if (k === 'press') { wake(); game.sound![k](); } else game.sound?.[k](); },
  });
  root.classList.add('title');
  if (manual || bench) menu.show('none'); else menu.load(0);

  let place!: Parameters<typeof Game.create>[2];
  try {
    const got = await places[name]!(); place = got.place; menu.credit = got.credit;
    void document.fonts?.load('900 20px "MPR"', 'パース');
    game = await Game.create(canvas, root, got.place, got.look, q.get('quality') === 'high', (p) => menu.load(p));
  } catch (e) { menu.fail(`はじめられなかった: ${e instanceof Error ? e.message : String(e)}`); console.error(e); return; }

  // 60fps に届かない機械では、描く細かさを自動で下げる（下限は縦横 0.6 倍）
  let fine = 1, top = 1;
  const size = () => {
    const w = Number(q.get('w')) || innerWidth, h = Number(q.get('h')) || innerHeight;
    game.stage.size(w, h, bench || manual ? fine : Math.min(devicePixelRatio, Math.max(1, 1080 / h)) * fine);
  };
  size();
  if (!manual) game.show(1, 0);
  addEventListener('resize', size);
  Object.assign(window, { perse: game, party: () => party, voice: () => voice });

  const script = q.get('play');
  game.ended = () => {
    document.exitPointerLock();
    const round = (game.round ?? game.duel)!;
    if (round instanceof Duel && party) { const p = party; game.hud.finish(round, { again: p instanceof Host ? () => void p.start(place, SECONDS) : null, leave: () => { if (p instanceof Host) p.lobby(); else void home(); }, back: p instanceof Host ? '部屋にもどる' : '部屋から出る' }); } else game.hud.finish(round, { again: () => void solo(kind), leave: () => void home(), back: '題名にもどる' });
  };
  // 台本で遊ばせるときは、?round=秒 を付けたときだけお題を出す
  if (script) { root.classList.remove('title'); idle = false; menu.show('none'); keep({ taught: true }); await game.begin({ seconds: q.has('round') ? SECONDS : 0, versus: q.has('duel'), count: false }); }
  const play = script ? (await import('./demo')).demos[script]!(game) : null;
  const tick = () => !play || !play.next().done;
  if (manual) {
    root.classList.remove('title');
    // 録画用。呼ばれたぶんだけ、きっちり進む
    const advance = (ticks: number) => {
      let more = true;
      for (let i = 0; i < ticks; i++) { more = tick(); game.step(); }
      game.show(1, ticks / 60);
      // CSS の動きも、同じだけ進める
      for (const a of document.getAnimations()) { a.pause(); a.currentTime = Number(a.currentTime ?? 0) + (ticks * 1000) / 60; if (Number(a.currentTime) >= Number(a.effect!.getComputedTiming().endTime)) a.finish(); }
      return more;
    };
    const { wav } = await import('./wav');
    Object.assign(window, { advance, wav });
    document.title = 'ready';
    return;
  }
  const { hud } = game;
  hud.stat.hidden = !q.has('stat') && !bench;
  face = game.controls.yaw;
  let last = performance.now(), times: number[] = [], shown = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    times.push(now - last); last = now;
    if (times.length > 7200 && !bench) times = times.slice(-200);
    if (idle) { game.controls.yaw = face + 0.72 + Math.sin(now / 5200) * 0.12; game.controls.pitch = -0.02; }
    if (play) for (let i = 0; i < Math.max(1, Math.round(dt * 60)); i++) if (!tick()) { if (bench && !shown) { shown = now; report(times); } break; }
    if (paused && !party) game.show(1, 0); else game.frame(dt);
    if (voice) { voice.update(idle ? null : game.now, game.controls.yaw); if (idle) menu.levels(voice.level); else { hud.talking(voice.level); hud.mic(game.over ? null : voice.on, voice.level[my.who]); } }
    if ((!bench || q.has('auto')) && times.length % 45 === 0 && times.length > 120) adapt();
    if (!hud.stat.hidden && !shown && times.length % 30 === 0) hud.stat.textContent = line(times.slice(-60));
  };
  const adapt = () => {
    const mean = times.slice(-45).reduce((a, b) => a + b, 0) / 45;
    if (mean > 19 && fine > 0.6) { if (fine > top - 0.06) top = Math.max(0.6, fine - 0.05); fine = Math.max(0.6, fine * 0.88); } else if (mean < 17.3 && fine < top) fine = Math.min(top, fine + 0.05); else return;
    size();
  };
  const line = (ms: number[]) => {
    const s = [...ms].sort((a, b) => a - b), mean = s.reduce((a, b) => a + b, 0) / s.length;
    return `${(1000 / mean).toFixed(1)} fps  平均 ${mean.toFixed(1)}ms  遅い1% ${s[Math.floor(s.length * 0.99)]!.toFixed(1)}ms\nVRAM 見積もり ${Math.round(vram(game.stage) / 1048576)} MB  ${canvas.width}x${canvas.height}`;
  };
  const report = (ms: number[]) => {
    const gl = game.stage.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    hud.stat.textContent = `計測おわり\n${line(ms.slice(60))}\n${info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''}`;
    document.title = 'done';
  };
  // 部屋で遊んでいる人が別のタブへ移っても、主の世界は止めない。描かずに進める
  try {
    const beat = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' })));
    beat.onmessage = () => { if (!document.hidden || !party || idle) return; const now = performance.now(), n = Math.min(12, Math.round((now - last) * 0.06)); if (n) { last = now; game.skip(n); } };
  } catch { /* 使えない所では、主のタブを開いたままにしてもらう */ }
  if (!bench && !script) { menu.show('title'); void game.begin({ seconds: 0 }); }
  requestAnimationFrame((t) => { last = t; loop(t); });
  document.addEventListener('pointerlockchange', () => {
    if (game.controls.locked) { if (menu.now === 'pause') menu.show('none'); } else if (!play && !game.over && !idle) { paused = true; menu.show('pause'); }
  });
}
void main();
