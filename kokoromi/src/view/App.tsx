/** 入口。三つの試みを選ぶ画面と、場面を動かす枠 */
import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { hush, wake } from './kit/sound';
import { Stage, type Act } from './kit/stage';

const UoPage = lazy(() => import('./uo/Page')), AmePage = lazy(() => import('./ame/Page')), YashiroPage = lazy(() => import('./yashiro/Page'));
export type Which = 'uo' | 'ame' | 'yashiro';
const LIST: readonly { id: Which; name: string; line: string; does: string }[] = [
  { id: 'uo', name: '魚市場の仲卸', line: '切るまで、分からない。', does: 'マグロを見立て、競り落とし、四つに割って売る' },
  { id: 'ame', name: '路地の飴屋', line: '切ると、自分の柄が出る。', does: '色の棒で柄を組み、伸ばし、とんとん切る' },
  { id: 'yashiro', name: '神社の再興', line: '荒れた社に、灯りが戻る。', does: '掃いて、磨いて、直す所を選び、夕を待つ' },
];
declare global { interface Window { __k?: { act: Act; stage: Stage; ms: number[] } } }

/** 場面を動かす枠。make は一度だけ呼ぶ */
export function Scene<T extends Act>({ make, hud }: { make: (s: Stage) => T; hud: (a: T) => ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null), [act, setAct] = useState<T | null>(null), [, tick] = useState(0), [bad, setBad] = useState(false);
  useEffect(() => {
    const c = ref.current!, q = new URLSearchParams(location.search), low = q.has('low'), every = Number(q.get('every')) || 1; let s: Stage, a: T; try { s = new Stage(c); a = make(s); } catch (e) { console.error(e); setBad(true); return; } a.changed = () => tick((n) => n + 1); setAct(a); const ms: number[] = []; window.__k = { act: a, stage: s, ms };
    let level = low ? 3 : 0, slow = 0, last = performance.now(), id = 0, nth = 0; const fit = () => { const w = c.clientWidth, h = c.clientHeight; s.size(w, h, low ? 0.6 : Math.min(devicePixelRatio, [2, 1.5, 1, 0.75][level]!)); s.ease(level); }; fit(); addEventListener('resize', fit);
    const loop = (t: number) => { id = requestAnimationFrame(loop); const raw = (t - last) / 1000, n = Math.min(12, Math.max(1, Math.ceil(raw / 0.05))), dt = Math.min(0.05, raw / n); last = t; const b = performance.now(); for (let i = 0; i < n; i++) a.step(dt); s.step(Math.min(0.6, raw)); ms.push((performance.now() - b) / n); if (ms.length > 240) ms.shift(); if (nth++ % every === 0) s.render(); slow = raw > 0.028 && raw < 0.5 ? slow + 1 : Math.max(0, slow - 2); if (slow > 50 && level < 3) { level++; slow = 0; fit(); } }; id = requestAnimationFrame(loop);
    const at = (e: PointerEvent): [number, number] => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; }; let on = -1; const down = (e: PointerEvent) => { wake(); if (on >= 0) return; on = e.pointerId; c.setPointerCapture(on); a.down(...at(e)); }, move = (e: PointerEvent) => { if (on === -1 || on === e.pointerId) a.move(...at(e)); }, up = (e: PointerEvent) => { if (on === e.pointerId) { on = -1; a.up(); } };
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); return () => { cancelAnimationFrame(id); removeEventListener('resize', fit); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); s.dispose(); delete window.__k; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <><canvas ref={ref} className="stage" />{bad ? <p className="sorry">この端末では立体の絵を出せませんでした。別のブラウザでお試しください。</p> : act && hud(act)}</>;
}
export const yen = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`;

export function App() {
  const [on, setOn] = useState<Which | null>(() => { const h = location.hash.slice(1); return LIST.some((l) => l.id === h) ? (h as Which) : null; }), [seed, setSeed] = useState(() => Number(new URLSearchParams(location.search).get('seed')) || 1 + Math.floor(Math.random() * 9000)), [mute, setMute] = useState(false);
  useEffect(() => hush(mute), [mute]); const Page = on === 'uo' ? UoPage : on === 'ame' ? AmePage : YashiroPage, one = LIST.find((l) => l.id === on);
  if (!on) return (<main className="menu"><div className="intro"><h1>三つの試み</h1><p>京の町の仕事を三つ。どれも五分ほどの一場面です。触ってみて、もう一度やりたくなったものを教えてください。</p></div><ul>{LIST.map((l) => (<li key={l.id}><button data-go={l.id} className={`card ${l.id}`} onClick={() => { wake(); setOn(l.id); }}><span className="pic" /><strong>{l.name}</strong><em>{l.line}</em><small>{l.does}</small></button></li>))}</ul></main>);
  return (<main><Suspense fallback={<p className="sorry">支度をしています</p>}><Page key={`${on}${seed}`} seed={seed} again={() => setSeed((s) => s + 1)} leave={() => setOn(null)} /></Suspense><header><h1>{one!.name}</h1></header><nav><button onClick={() => setMute(!mute)} aria-pressed={mute}>{mute ? '音を出す' : '音を消す'}</button><button data-go="menu" onClick={() => setOn(null)}>三つの入口へ</button></nav></main>);
}
export interface PageProps { seed: number; again: () => void; leave: () => void }
