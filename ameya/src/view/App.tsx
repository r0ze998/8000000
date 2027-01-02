/** 枠。舞台を一つ動かし、その上に画面を重ねる */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { dateOf, dayOf, titleOf } from '../core/calendar';
import { CraftHud } from './CraftHud';
import { Due, ShopHud } from './ShopHud';
import { Icon, Sheet, yen } from './bits';
import { keep } from './files';
import { hush, wake } from './kit/sound';
import { Stage } from './kit/stage';
import { store } from './store';
import { World } from './world';

declare global { interface Window { __a?: { w: World; stage: Stage; store: typeof store; ms: number[] } } }
function Title({ open }: { open: () => void }) { const had = store.saved; return <div className="title"><div><h1>路地の飴屋</h1><p>切ると、自分の柄が出る。</p></div><div className="row">{had && <button className="go" data-go="resume" onClick={() => { wake(); store.resume(); }}>つづきから<small>{titleOf(had.state.day)}　{yen(had.state.cash)}</small></button>}<button className={had ? '' : 'go'} data-go="start" onClick={() => { wake(); if (had) open(); else store.begin(seedOf()); }}>はじめから</button></div><small className="era">昭和三十九年、春の京都</small></div>; }
const seedOf = () => Number(new URLSearchParams(location.search).get('seed')) || undefined;
const Switch = ({ on, name, does, set, id }: { on: boolean; name: string; does: string; set: (v: boolean) => void; id: string }) => <button className="switch" role="switch" data-opt={id} aria-checked={on} onClick={() => set(!on)}><span><b>{name}</b><small>{does}</small></span><i /></button>;
function Menu({ home, ask }: { home: () => void; ask: () => void }) {
  const o = store.opts, file = useRef<HTMLInputElement>(null), [msg, setMsg] = useState(''); return <Sheet title="設定" close={() => store.open('none')}><Switch id="helped" on={o.helped} name="手を添えてもらう" does="急いで引いても、崩れにくい。売り上げは減らない" set={(v) => store.option({ helped: v })} /><Switch id="plain" on={o.plain} name="注文の言葉を詳しく" does="どう描けばよいかを、言葉の下に出す" set={(v) => store.option({ plain: v })} /><Switch id="mute" on={o.mute} name="音を消す" does="" set={(v) => store.option({ mute: v })} /><Switch id="low" on={o.low} name="軽い絵にする" does="動きが重いときに" set={(v) => store.option({ low: v, level: 0 })} />
    <h3>保存</h3><p className="sub">{store.kept ? '場面が変わるたびに、自動で保存している。' : 'この場所では、自動の保存が残らない。閉じる前に、控えを書き出してほしい。'}</p><div className="row"><button data-go="export" onClick={() => void keep('路地の飴屋.json', new Blob([store.text()], { type: 'application/json' })).then(() => setMsg('控えを書き出した。'), () => setMsg('書き出せなかった。'))}>控えを書き出す</button><button data-go="import" onClick={() => file.current?.click()}>控えを読み込む</button></div><input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void f.text().then((t) => setMsg(store.resume(t) ? '' : 'この控えは読めなかった。今の店は、そのまま。')); }} />{msg && <p role="status">{msg}</p>}<div className="row"><button data-go="home" onClick={home}>表紙へ戻る</button><button data-go="reset" onClick={ask}>はじめからやり直す</button></div><p className="sub">店も人も架空。お金は遊びのために作った数で、当時の相場ではない。</p></Sheet>;
}
export function App() {
  useSyncExternalStore(store.subscribe, store.snap); const ref = useRef<HTMLCanvasElement>(null), [w, setW] = useState<World | null>(null), [, tick] = useState(0), [bad, setBad] = useState(false), [sure, setSure] = useState(false), low = store.opts.low, s = store.s, { mute } = store.opts; useEffect(() => hush(mute), [mute]);
  useEffect(() => {
    const c = ref.current!, q = new URLSearchParams(location.search), every = Number(q.get('every')) || 1; let st: Stage, a: World; try { st = new Stage(c); a = new World(st); } catch (e) { console.error(e); setBad(true); return; } let level = Math.min(3, store.opts.level), slow = 0, last = 0, id = 0, nth = 0, was = ''; const low = q.has('low'), ms: number[] = []; window.__a = { w: a, stage: st, store, ms };
    /** 次のこまを頼む。何も動かなければ、ここで止まっている */
    const ask = () => { if (!id) { last = performance.now(); id = requestAnimationFrame(loop); } }; a.changed = () => { tick((n) => n + 1); st.stir(); ask(); }; a.live = ask; setW(a);
    const fit = () => { const k = low || store.opts.low ? 3 : level; was = `${k}`; st.size(c.clientWidth, c.clientHeight, low ? 0.6 : Math.min(devicePixelRatio, [2, 1.5, 1.1, 0.8][k]!)); st.ease(k); ask(); };
    const loop = (t: number) => {
      id = 0; const raw = Math.max(0.001, (t - last) / 1000), n = Math.min(12, Math.max(1, Math.ceil(raw / 0.05))), dt = Math.min(0.05, raw / n); last = t; const b = performance.now(); if (was !== `${low || store.opts.low ? 3 : level}`) fit(); let live = a.frame(raw); for (let i = 0; i < n; i++) live = a.step(dt) || live; if (live) st.stir(); const eye = st.step(Math.min(0.6, raw)); ms.push(performance.now() - b); if (ms.length > 240) ms.shift();
      if (st.due && nth++ % every === 0) st.render(); if (live || eye || st.due) id ||= requestAnimationFrame(loop);
      /* 遅ければ絵を軽くし、次に開いた時もそこから始める */
      slow = raw > 0.026 && raw < 0.5 ? slow + 1 : Math.max(0, slow - 2); if (slow > 24 && level < 3 && !low) { level++; slow = 0; store.option({ level }); fit(); }
    }; fit(); addEventListener('resize', fit); const un = store.subscribe(ask), show = () => { if (!document.hidden) { st.stir(); ask(); } }; document.addEventListener('visibilitychange', show); void document.fonts?.ready.then(show);
    const at = (e: PointerEvent): [number, number] => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; }; let on = -1; const down = (e: PointerEvent) => { wake(); if (on >= 0) return; on = e.pointerId; c.setPointerCapture(on); a.down(...at(e)); ask(); }, move = (e: PointerEvent) => { if (on === -1 || on === e.pointerId) { a.move(...at(e)); if (a.craft) ask(); } }, up = (e: PointerEvent) => { if (on === e.pointerId) { on = -1; a.up(); ask(); } };
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); const out = () => { if (on < 0) { a.up(); ask(); } }; c.addEventListener('pointerleave', out); return () => { cancelAnimationFrame(id); un(); document.removeEventListener('visibilitychange', show); removeEventListener('resize', fit); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.removeEventListener('pointerleave', out); a.dispose(); st.dispose(); delete window.__a; };
  }, []); void low;
  const g = w?.craft; return (<main><canvas ref={ref} className="stage" />{bad && <p className="sorry">この端末では立体の絵を出せませんでした。別のブラウザでお試しください。</p>}
    {!bad && w && !s && <Title open={() => setSure(true)} />}{w && s && <>{!g && store.sheet !== 'letter' && <header><h1>{dateOf(s.day).date}<small>{dateOf(s.day).month}・{dayOf(s.day).sky}</small></h1><div className="money"><strong key={s.cash}>{yen(s.cash)}</strong>{s.phase === 'morning' && <Due s={s} />}</div>{dayOf(s.day).purse !== 0 && ['morning', 'open'].includes(s.phase) && <p className={`mood ${dayOf(s.day).purse > 0 ? 'loose' : 'tight'}`}>{dayOf(s.day).purse > 0 ? '財布がゆるい日' : '財布がかたい日'}</p>}<nav><button data-go="book" aria-label="柄帳" title="柄帳" onClick={() => store.open(store.sheet === 'book' ? 'none' : 'book')}><Icon k="book" /></button><button data-go="menu" aria-label="設定" title="設定" onClick={() => store.open(store.sheet === 'menu' ? 'none' : 'menu')}><Icon k="gear" /></button></nav></header>}{g ? <CraftHud g={g} s={s} /> : <ShopHud s={s} w={w} />}{store.sheet === 'menu' && <Menu home={() => { store.sheet = 'none'; store.s = null; store.poke(); }} ask={() => setSure(true)} />}</>}
    {sure && <Sheet title="はじめから" close={() => setSure(false)} foot={<button className="go" data-go="sure" onClick={() => { setSure(false); store.begin(seedOf()); }}>新しい店を始める</button>}><p>いまの店と柄帳は消える。残したいときは、先に設定から控えを書き出してほしい。</p></Sheet>}</main>);
}
