import { useEffect, useReducer, useRef, useState } from 'react';
import { TINTS, type Tint } from '../core/candy';
import { COLORS } from '../core/skin';
import { Game, type Tool } from './game';
import { Film, FILMS } from './film';

const JA = { title: '生き飴', sub: '引っぱって作った飴が、そのまま歩き出す', pull: '引く', pinch: '平たく', snip: '鋏', dye: '染める', eye: '目を入れる', warm: '温め直す', again: 'もう一つ作る', rec: '録る', stop: '止める', hPull: '飴をつまんで引く。何もない所を引くと、棒が回る', hPinch: '引いた所を押すと、ひれや羽になる', hSnip: '引いた所を切る。平たい先には切れ込みが入る', hDye: '色を選んで、塗る所を押す', hEye: '目を二つ入れると、命が宿る', cold: '冷えて固い。引くと折れる', heat: '飴の熱', wake: '……', run: '逃げた', none: '乳白', red: '赤', black: '黒', gold: '黄', blue: '青', green: '緑', lang: 'English' };
const EN: typeof JA = { title: 'IKI-AME', sub: 'Pull a candy into shape, and it walks away', pull: 'Pull', pinch: 'Flatten', snip: 'Snip', dye: 'Dye', eye: 'Dot the eyes', warm: 'Reheat', again: 'Make another', rec: 'Record', stop: 'Stop', hPull: 'Pinch the candy and pull. Drag empty space to turn the stick', hPinch: 'Press a pulled part to make a fin or a wing', hSnip: 'Cut a pulled part. A flat tip gets a notch', hDye: 'Pick a colour and press a part', hEye: 'Two eyes, and it comes alive', cold: 'Cold and hard. It will snap', heat: 'Warmth', wake: '...', run: 'It got away', none: 'Milk', red: 'Red', black: 'Black', gold: 'Yellow', blue: 'Blue', green: 'Green', lang: '日本語' };
const TOOLS: readonly Tool[] = ['pull', 'pinch', 'snip', 'dye', 'eye'], HINT = { pull: 'hPull', pinch: 'hPinch', snip: 'hSnip', dye: 'hDye', eye: 'hEye' } as const;
const css = (t: Tint) => `rgb(${COLORS[t].map((v) => Math.round(255 * v ** (1 / 2.2))).join(' ')})`;

/** 録った動画を渡す。claude.ai のページの中では、そこの保存の窓口を使う */
async function save(filename: string, data: Blob) {
  const host = (window as unknown as { claude?: { use?: (n: string) => Promise<{ save(f: { filename: string; data: Blob }): Promise<unknown> } | null> } }).claude; if (host?.use) { try { await (await host.use('downloads'))?.save({ filename, data }); } catch { /* 断られたら何もしない */ } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3);
}

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null), game = useRef<Game | null>(null), bar = useRef<HTMLElement>(null), [, tick] = useReducer((n: number) => n + 1, 0), [ja, setJa] = useState(() => !new URLSearchParams(location.search).has('en') && navigator.language.startsWith('ja') || new URLSearchParams(location.search).has('ja')), [rec, setRec] = useState<MediaRecorder | null>(null), T = ja ? JA : EN, film = new URLSearchParams(location.search).get('film');
  useEffect(() => { document.documentElement.lang = ja ? 'ja' : 'en'; document.title = T.title; }, [ja, T]);
  useEffect(() => {
    const el = canvas.current!, g = new Game(el, true); game.current = g; g.changed = tick; (window as unknown as { __ame: Game }).__ame = g; let id = 0, last = 0, slow = 0, level = 0, n = 0, was = false, low = new URLSearchParams(location.search).has('low'); const fit = () => { const w = el.clientWidth, h = el.clientHeight; g.size(w, h, film ? Number(new URLSearchParams(location.search).get('dpr') ?? 1) : low ? 0.6 : Math.min(devicePixelRatio, level > 1 ? 1 : 1.75)); }; fit();
    if (film) { const f = new Film(g, film as keyof typeof FILMS); (window as unknown as { __film: Film }).__film = f; return; }
    if (low) { level = 3; g.ease(3); } g.people(low ? 10 : 30); tick();
    const run = (now: number) => { id = requestAnimationFrame(run); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; g.step(dt); g.render(); if (bar.current) bar.current.style.transform = `scaleX(${g.candy.heat})`; if (was !== g.cold) { was = g.cold; tick(); }
      // 二秒ごとに速さを見て、追いつかなければ仕上げを外す
      slow += dt; if (++n >= 90) { if (slow / n > 0.0235 && level < 3) { level++; g.ease(level); fit(); } n = 0; slow = 0; } }; id = requestAnimationFrame(run); addEventListener('resize', fit); return () => { cancelAnimationFrame(id); removeEventListener('resize', fit); };
  }, [film]);
  if (film) return <canvas ref={canvas} className="stage" />;
  const g = game.current, stage = g?.stage ?? 'craft', at = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2] as const; };
  const record = () => { if (rec) { rec.stop(); return; } const type = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)); if (!type) return; const r = new MediaRecorder(canvas.current!.captureStream(60), { mimeType: type, videoBitsPerSecond: 16e6 }), parts: Blob[] = []; r.ondataavailable = (e) => parts.push(e.data); r.onstop = () => { void save(`ikiame.${type.includes('mp4') ? 'mp4' : 'webm'}`, new Blob(parts, { type })); setRec(null); }; r.start(); setRec(r); };
  return (
    <main>
      <canvas ref={canvas} className="stage" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); g?.down(...at(e)); }} onPointerMove={(e) => g?.move(...at(e))} onPointerUp={() => g?.up()} onPointerCancel={() => g?.up()} />
      <header><h1>{T.title}</h1><p>{T.sub}</p></header>
      <nav><button type="button" onClick={() => setJa(!ja)}>{T.lang}</button><button type="button" data-rec onClick={record}>{rec ? T.stop : T.rec}</button></nav>
      {stage === 'craft' && g && <footer>
        <p className="hint" data-hint>{g.cold && g.tool === 'pull' ? T.cold : T[HINT[g.tool]]}</p>
        {g.tool === 'dye' && <div className="tints">{TINTS.map((t) => <button type="button" key={t} data-tint={t} aria-label={T[t]} aria-pressed={g.tint === t} style={{ background: css(t) }} onClick={() => { g.tint = t; tick(); }} />)}</div>}
        <div className="tools">{TOOLS.map((t) => <button type="button" key={t} data-tool={t} aria-pressed={g.tool === t} onClick={() => { g.tool = t; tick(); }}>{T[t]}</button>)}</div>
        <div className="heat"><span>{T.heat}</span><i><b ref={bar} /></i><button type="button" data-warm onClick={() => g.warm()}>{T.warm}</button></div>
      </footer>}
      {stage === 'run' && <footer><p className="hint">{T.run}</p><button type="button" className="go" data-again onClick={() => g?.again()}>{T.again}</button></footer>}
    </main>
  );
}
