import { Game } from './game';
import { Sound } from './sound';
import { places } from './places';
import { vram } from './measure';

const q = new URLSearchParams(location.search);
const canvas = document.querySelector<HTMLCanvasElement>('#view')!, root = document.querySelector<HTMLElement>('#hud')!;
const name = q.get('place') ?? 'mellifont', manual = q.has('manual'), bench = q.has('bench');

const gate = document.createElement('div');
gate.className = 'gate';
gate.innerHTML = `
  <h1>パース・フォト</h1>
  <p>シャッターを切ると、<b>見えたとおりの大きさ</b>が本物になる。<br>遠くの友達を手のひらに乗せて、撮ってみて。</p>
  <dl>
    <dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>歩く　<kbd>Shift</kbd>走る　<kbd>Space</kbd>跳ぶ　<kbd>C</kbd>しゃがむ</dd>
    <dt><kbd>右クリック</kbd></dt><dd>押しているあいだ構える（<kbd>F</kbd>で構えたまま）</dd>
    <dt><kbd>左クリック</kbd></dt><dd>撮る　手に何か持っていれば、投げる</dd>
    <dt><kbd>Q</kbd></dt><dd>手のひら → つまむ → 手なし</dd>
    <dt><kbd>X</kbd></dt><dd>写真を破って元に戻す　<kbd>T</kbd>友達に撮ってもらう</dd>
  </dl>
  <strong>読み込み中</strong>
  <small></small>`;
if (!manual) root.append(gate);
const start = gate.querySelector('strong')!;

async function main() {
  const { place, look, credit } = await places[name]!();
  gate.querySelector('small')!.innerHTML = credit;
  const game = await Game.create(canvas, root, place, look, q.get('quality') === 'high', (p) => { start.textContent = `読み込み中 ${Math.round(p * 100)}%`; });
  // 60fps に届かない機械では、描く細かさを自動で下げる（下限は縦横 0.6 倍）
  let fine = 1, top = 1;
  const size = () => {
    const w = Number(q.get('w')) || innerWidth, h = Number(q.get('h')) || innerHeight;
    game.stage.size(w, h, bench || manual ? fine : Math.min(devicePixelRatio, Math.max(1, 1080 / h)) * fine);
  };
  size();
  addEventListener('resize', size);
  Object.assign(window, { perse: game });

  const script = q.get('play');
  const play = script ? (await import('./demo')).demos[script]!(game) : null;
  const tick = () => !play || !play.next().done;
  if (manual) {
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
  let last = performance.now(), times: number[] = [], shown = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    times.push(now - last); last = now;
    if (play) for (let i = 0; i < Math.max(1, Math.round(dt * 60)); i++) if (!tick()) { if (bench && !shown) { shown = now; report(times); } break; }
    game.frame(dt);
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
  if (bench) { gate.remove(); last = performance.now(); requestAnimationFrame(loop); return; }
  start.textContent = 'クリックではじめる';
  gate.addEventListener('click', () => {
    if (!game.sound) { const ctx = new AudioContext(); game.sound = new Sound(ctx); game.sound.wind(); last = performance.now(); requestAnimationFrame(loop); }
    gate.hidden = true; gate.style.display = 'none';
    game.controls.start();
  });
  document.addEventListener('pointerlockchange', () => { if (!game.controls.locked && !play) { gate.style.display = ''; start.textContent = 'クリックでつづける'; } });
}
main().catch((e: unknown) => { start.textContent = `はじめられませんでした: ${e instanceof Error ? e.message : String(e)}`; console.error(e); });
