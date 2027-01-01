/** 手の仕事の画面。飴が主役。釦は、いま要る物だけ */
import { useEffect, useRef, useState } from 'react';
import { KOI_DAY } from '../core/calendar';
import { CUT, FAT, INKS, PIECES, STIFF, THIN, bagsOf, goodOf, placeOf, sameDesign, thick, warp } from '../core/kumi';
import { YEN, askOf, canKeep, craftOf, findSame, orderOf, staple, type State } from '../core/shop';
import { PART_IDS, PART_NAME, chance, dye } from '../core/tehon';
import { WHO } from '../core/words';
import { Disc, Fans, Icon, Shape, nameFor } from './bits';
import type { Craft } from './craft';
import { HUE, INKNAME } from './room';
import { store } from './store';

const mean = (f: (p: number) => number) => Array.from({ length: PIECES }, (_, k) => f(placeOf(k))).reduce((a, b) => a + b, 0) / PIECES;
/** 客からの文。三つの花が、かなった言葉の数だけ咲く */
export function Ask({ s, design, fold }: { s: State; design?: Craft['design']; fold?: boolean }) { const a = askOf(s), ok = design && a.test(design), n = ok ? ok.filter(Boolean).length : 0; return <details className="ask" open={!fold}><summary><b>{WHO[a.who].name}の文</b>{design && <span className="blooms" role="img" aria-label={`三つのうち${n}つ、かなっている`}>{[0, 1, 2].map((i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>}</summary>{a.text.map((w, i) => <p key={i} className={store.opts.plain && ok?.[i] ? 'on' : ''}>{w}{store.opts.plain && <small>{a.plain[i]}</small>}</p>)}{orderOf(s).parts > 1 && <p className="two">{s.order.given.length ? 'あと一つ、違う柄を' : '違う柄を、二つ'}{orderOf(s).need}袋ずつ</p>}</details>; }
const MIRROR = [['none', '一つ', [[12, 12]]], ['pair', '左右', [[7, 12], [17, 12]]], ['six', '六方', [0, 1, 2, 3, 4, 5].map((k) => [12 + 7 * Math.sin(k * 1.047), 12 - 7 * Math.cos(k * 1.047)])]] as const;
function Build({ g, s }: { g: Craft; s: State }) {
  const [n, setN] = useState(s.seed + s.day), plain = g.design.cells.every((c) => c === g.design.cells[0]), order = s.order.state === 'open', tip = !store.opts.seen.includes('paint'), parts = (['stick', ...PART_IDS] as const).filter((k) => s.day >= KOI_DAY || (k !== 'kabuto' && k !== 'koi')), short = s.cores.some((c) => g.using(c.d) > c.n) || g.design.inlays?.some((x) => !s.cores.some((c) => sameDesign(c.d, x.d)));
  return (<><button className="back" data-go="stop" onClick={() => store.leave()}><Icon k="back" />やめる</button>
    <div className="over">{order && <Ask s={s} design={g.design} fold={matchMedia('(max-width: 720px)').matches} />}<Fans s={s} d={g.design} /></div>
    <section className="bench">{tip && <p className="tip">色を選んで、飴に触れる。外の輪も塗れる。</p>}
      <div className="inks" role="group" aria-label="飴の色">{INKS.map((k) => <button key={k} data-ink={k} aria-label={INKNAME[k]} title={INKNAME[k]} aria-pressed={g.ink === k} style={{ background: HUE[k] }} onClick={() => g.pick({ ink: k })} />)}</div>
      <div className={`shapes${parts.length > 9 ? ' more' : ''}`} role="group" aria-label="置く形">{parts.map((k) => <button key={k} data-part={k} aria-label={k === 'stick' ? '棒' : PART_NAME[k]} title={k === 'stick' ? '棒' : PART_NAME[k]} aria-pressed={g.brush === k} onClick={() => g.pick({ brush: k })}><Shape part={k} ink={g.ink} /></button>)}</div>
      {s.cores.length > 0 && <div className="cores" role="group" aria-label="芯"><b>芯</b><div>{s.cores.map((c) => <button key={c.id} data-core={c.id} aria-label={`${c.name}の芯、残り${Math.max(0, c.n - g.using(c.d))}本`} aria-pressed={g.brush === 'core' && g.gem === c.d} onClick={() => g.pick({ brush: 'core', gem: c.d })}><Disc d={c.d} size={38} /><small>{Math.max(0, c.n - g.using(c.d))}</small></button>)}</div>{g.brush === 'core' && <span className="sizes">{([1, 2] as const).map((r) => <button key={r} data-big={r} aria-pressed={g.big === r} onClick={() => g.pick({ big: r })}>{r === 1 ? '小' : '大'}</button>)}</span>}</div>}{short && <p className="tip">芯が足りない分は、この鍋で一緒に作る。{YEN.core}袋減る。</p>}
      <div className="mirrors" role="group" aria-label="写し方">{MIRROR.map(([k, w, ps]) => <button key={k} data-mirror={k} aria-pressed={g.mirror === k} onClick={() => g.pick({ mirror: k })}><svg viewBox="0 0 24 24" aria-hidden>{ps.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.6} />)}</svg>{w}</button>)}</div>
      <div className="minor"><button data-go="undo" disabled={!g.canUndo} onClick={() => g.undo()}><Icon k="undo" />戻す</button><button data-go="dye" disabled={plain} onClick={() => g.use(dye(g.design, 1))}><Icon k="drop" />色替え</button><button data-go="chance" onClick={() => { g.use(chance(n)); setN(n + 1); }}><Icon k="dice" />おまかせ</button></div>
      <button className="go" data-go="pull" disabled={plain} onClick={() => { store.know('paint'); g.toPull(); }}>伸ばす</button></section></>);
}
const CUE = { cold: '冷めた。温め直そう', fast: '速すぎる。ゆっくり', near: 'このくらいまで', still: '縦にも大きく、円を描く', good: '', wait: '指で円を描く' };
/** 飴の断面のまわりを、指でなぞる。輪の長さが伸び、輪の色が手つき、真ん中がいまの柄 */
function Pull({ g }: { g: Craft }) {
  const c = g.rod, feel = g.feel, helped = store.opts.helped, t = Math.min(1, (FAT - thick(c)) / (FAT - THIN)), cut = (FAT - CUT) / (FAT - THIN), R = 92, L = 2 * Math.PI * R, mark = `${Math.round(thick(c) * 200)}${Math.round(c.cracks * 4)}${Math.round(Math.max(...c.twist.map(Math.abs)) * 20)}${Math.round(c.sag[20]! * 50)}`, hot = Math.max(0, (c.heat - STIFF) / (1 - STIFF)), ghost = useRef<SVGCircleElement>(null), idle = g.f.h < 0.1, a = cut * 2 * Math.PI - Math.PI / 2;
  useEffect(() => { let id = 0; const go = (ms: number) => { id = requestAnimationFrame(go); const k = ms / 1000 * 3.2, e = ghost.current; if (e) { e.setAttribute('cx', `${130 + Math.cos(k) * R}`); e.setAttribute('cy', `${130 + (helped ? 0 : Math.sin(k) * R)}`); } }; id = requestAnimationFrame(go); return () => cancelAnimationFrame(id); }, [helped]);
  return (<div className="wheel" data-feel={feel}><p className="cue" role="status">{helped && (feel === 'wait' || feel === 'still') ? '指を左右に動かす' : g.canCut && feel === 'good' ? '細くするほど、袋は増える' : CUE[feel]}</p><div className="dial"><svg viewBox="0 0 260 260" aria-hidden><circle className="rail" cx="130" cy="130" r={R} /><circle className="arc" cx="130" cy="130" r={R} strokeDasharray={`${t * L} ${L}`} transform="rotate(-90 130 130)" /><line className="notch" x1={130 + Math.cos(a) * (R - 13)} y1={130 + Math.sin(a) * (R - 13)} x2={130 + Math.cos(a) * (R + 13)} y2={130 + Math.sin(a) * (R + 13)} /><circle ref={ghost} className="ghost" r="15" style={{ opacity: idle ? 1 : 0 }} /></svg><Disc d={g.design} rod={c} size={116} mark={mark} /></div>
    <div className="heat" role="img" aria-label={`熱さ ${Math.round(hot * 100)}`}><Icon k="fire" /><i><b style={{ transform: `scaleX(${hot})` }} /></i></div>
    <div className="acts2">{c.heat < 0.42 && <button data-go="warm" onClick={() => g.heat()}><Icon k="fire" />温める</button>}{g.canCut && <button className="go" data-go="cut" onClick={() => g.toChop()}>{bagsOf(c)}袋で切る</button>}</div></div>);
}
function Name({ g, s }: { g: Craft; s: State }) {
  const same = findSame(s, g.design), [n, setN] = useState(0), [core, setCore] = useState(false), can = canKeep(s, g.design, bagsOf(g.rod), craftOf(g.rod)), used = s.book.map((p) => p.name), [name, setName] = useState(() => same?.name ?? nameFor(g.design, used, 0)), keep = 1 - mean((p) => warp(g.rod, p)), good = goodOf(g.rod), note = good < 4 ? '柄が流れた。くず飴として、安い値なら売れる。' : g.rod.cracks > 0.3 ? 'ひびが入った。冷めきる前に温めるとよい。' : keep < 0.8 ? '少しねじれた。ゆっくり回すと、もっと保てる。' : same && !staple(same) && craftOf(g.rod) >= 0.8 && same.well ? '二度よく出来た。これで店の定番になる。' : 'どこを切っても、同じ柄が出た。';
  return (<section className="named"><h2>{bagsOf(g.rod) - (core ? YEN.core : 0)}<small>袋できた</small></h2><p>{note}</p>{same ? <p className="same">{same.name}</p> : <label className="name"><span className="vh">柄の名</span><input data-go="name" maxLength={12} value={name} onChange={(e) => setName(e.target.value)} /><button data-go="rename" onClick={() => { setName(nameFor(g.design, used, n + 1)); setN(n + 1); }}>別の名</button></label>}{can && <button className={`keep${store.opts.seen.includes('core') ? '' : ' nudge'}`} data-go="core" aria-pressed={core} onClick={() => { store.know('core'); setCore(!core); }}><Disc d={g.design} size={34} /><span>一本を芯に取っておく<small>次の飴に入れられる。{YEN.core}袋と引き換え</small></span></button>}<button className="go" data-go="finish" onClick={() => store.finish(g.design, g.rod, name, core)}>棚に並べる</button></section>);
}
export function CraftHud({ g, s }: { g: Craft; s: State }) {
  const chop = g.phase === 'chop'; useEffect(() => { if (!chop) return; const k = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); g.chop(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [chop, g]);
  if (g.phase === 'build') return <Build g={g} s={s} />; if (g.phase === 'pull') return g.pulling ? <Pull g={g} /> : null; if (g.phase === 'name') return <Name g={g} s={s} />; return <p className="cue low" data-chop={g.cuts}>{g.cuts < 3 ? '画面をとんとん叩いて切る' : ''}</p>;
}
