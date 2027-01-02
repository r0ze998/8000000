/** 表紙と、場面を動かす枠。保存の出し入れもここで行う */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { begin, beginAutumn, beginWinter, type Week } from '../core/week';
import { load, revive, shelf, store } from '../core/save';
import { SAMPLES, play } from '../core/sample';
import { Page } from './uo/Page';
import { DAWN, date } from './words';
import { hush, wake } from './kit/sound';
import { Stage, type Act } from './kit/stage';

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
/** 続きの札。保存が消える場所でも、文字として控えておける */
const pack = (w: Week) => btoa(encodeURIComponent(JSON.stringify(w))), unpack = (s: string): Week | null => { try { return revive(JSON.parse(decodeURIComponent(atob(s.trim())))); } catch { return null; } };

const seedOf = () => Number(new URLSearchParams(location.search).get('seed')) || 1 + Math.floor(Math.random() * 90000);
export function App() {
  const [box] = useState(shelf), [kept, setKept] = useState(() => load(box)), [week, setWeek] = useState<Week | null>(null), [mute, setMute] = useState(false), [tag, setTag] = useState(false), [text, setText] = useState(''), [msg, setMsg] = useState(''), [sure, setSure] = useState<false | 'summer' | 'autumn' | 'winter'>(false), live = useRef<Week | null>(null), [demo, setDemo] = useState<{ n: number; w: Week } | null>(null), see = (n: number) => { wake(); const x = SAMPLES[n]; setDemo(x ? { n, w: play(x) } : null); };
  useEffect(() => hush(mute), [mute]); const keep = (w: Week) => { live.current = w; store(box, w); }, go = (w: Week) => { wake(); keep(w); setSure(false); setTag(false); setWeek(w); }, leave = () => { setKept(live.current); setWeek(null); };
  if (demo) return (<main><Scene key={`demo${demo.n}`} make={(s) => new Page.Uo(s, demo.w, () => {})} hud={(g) => <><p className="demo">見本 {demo.n + 1} / {SAMPLES.length}</p><Page.Why g={g} next={() => see(demo.n + 1)} leave={() => setDemo(null)} demo={demo.n + 1 < SAMPLES.length ? '次の朝を見る' : '表紙へ'} /></>} /><nav><button data-go="menu" onClick={() => setDemo(null)}>表紙へ</button></nav></main>);
  if (!week) return (<main className="title"><div className="art" /><div className="intro"><h1>魚市場の仲卸</h1><p className="lead">切るまで、分からない。</p><p>京の魚市場で、店を継いだばかりの仲卸になる。マグロを見立て、競り相手の胸の内を読み、競り落とし、切って、得意先へ売る。夏、秋、冬、そして年明けの初競りまで。</p>
    <div className="doors">{kept?.phase === 'end' && <button data-go="ending" onClick={() => go(kept)}>{kept.day > 28 ? '一年' : kept.day > 14 ? '秋' : '夏'}の結びを見る{kept.day <= 28 && <small>ここから、{kept.day > 14 ? '冬' : '秋'}へ進める</small>}</button>}{kept && kept.phase !== 'end' && <button className="go big" data-go="resume" onClick={() => go(kept)}>つづきから<small>{date(kept.day)}　{DAWN[kept.day - 1]![0]}</small></button>}{sure ? <><p className="warn">いまの続きは消えます。</p><button className="go" data-go="new-sure" onClick={() => go(sure === 'winter' ? beginWinter(seedOf()) : sure === 'autumn' ? beginAutumn(seedOf()) : begin(seedOf()))}>消して、{sure === 'winter' ? '冬から' : sure === 'autumn' ? '秋から' : 'はじめから'}</button><button onClick={() => setSure(false)}>やめる</button></> : <button className={kept && kept.phase !== 'end' ? '' : 'go big'} data-go="new" onClick={() => (kept && kept.phase !== 'end' ? setSure('summer') : go(begin(seedOf())))}>はじめから</button>}{!sure && <button data-go="new-autumn" onClick={() => (kept && kept.phase !== 'end' ? setSure('autumn') : go(beginAutumn(seedOf())))}>秋から始める<small>中くらいの夏を過ごした店で</small></button>}{!sure && <button data-go="new-winter" onClick={() => (kept && kept.phase !== 'end' ? setSure('winter') : go(beginWinter(seedOf())))}>冬から始める<small>初競りまで、十四日</small></button>}<button data-go="tag" onClick={() => { setTag(!tag); setText(kept ? pack(kept) : ''); setMsg(''); }}>続きの札</button><button data-go="demo" onClick={() => see(0)}>外れた朝を三つ見る<small>訳の言い方だけを、確かめる</small></button></div>
    {tag && <div className="tag"><p>続きは、このブラウザに一手ごとに残ります。消えるのが心配なら、下の文字を控えてください。別の場所で貼り付ければ、続きから始まります。</p><textarea id="tag" aria-label="続きの札の文字" value={text} onChange={(e) => setText(e.target.value)} rows={4} spellCheck={false} /><div className="tools"><button onClick={() => { navigator.clipboard.writeText(text).then(() => setMsg('写しました。'), () => setMsg('写せませんでした。文字を選んで写してください。')); }}>文字を写す</button><button data-go="tag-open" onClick={() => { const w = unpack(text); if (w) go(w); else setMsg('この文字からは、続きを開けませんでした。'); }}>この札で始める</button></div>{msg && <p role="status">{msg}</p>}</div>}
    {!box && <p className="warn">この場所では続きを残せません。「続きの札」で控えてください。</p>}</div></main>);
  const key = `${week.seed}-${week.day}-${week.phase === 'end' ? 'end' : week.phase === 'shop' ? 'eve' : 'day'}`, next = (w: Week) => { keep(w); setWeek(w); };
  return (<main>{week.phase === 'shop' ? <Scene key={key} make={(s) => new Page.Machi(s, week, keep)} hud={(g) => <Page.Evening g={g} next={next} leave={leave} />} /> : <Scene key={key} make={(s) => new Page.Uo(s, week, keep)} hud={(g) => <Page.Hud g={g} next={next} leave={leave} />} />}<nav><button onClick={() => setMute(!mute)} aria-pressed={mute}>{mute ? '音を出す' : '音を消す'}</button><button data-go="menu" onClick={leave}>表紙へ</button></nav></main>);
}
