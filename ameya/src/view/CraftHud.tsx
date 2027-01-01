/** 手の仕事の画面。組む・伸ばす・切る・名付ける */
import { useState } from 'react';
import { INKS, PIECES, STIFF, THIN, FAT, CUT, bagsOf, goodOf, thick, uneven, warp, placeOf } from '../core/kumi';
import { askOf, craftOf, findSame, staple, type State } from '../core/shop';
import { PART_IDS, PART_NAME, TEHON, TEHON_IDS, TEHON_NAME, chance, dye, own } from '../core/tehon';
import { HASTE } from '../core/pull';
import { Disc, Looks, nameFor } from './bits';
import type { Craft } from './craft';
import { HUE, INKNAME } from './room';
import { store } from './store';

const mean = (f: (p: number) => number) => Array.from({ length: PIECES }, (_, k) => f(placeOf(k))).reduce((a, b) => a + b, 0) / PIECES;
/** お園さんの文。三つの言葉を読んで、どう描くかは任せる。詳しい印は設定で出せる */
export function Ask({ s, design }: { s: State; design?: Craft['design'] }) { /* 縦の画面で組むときは畳んでおき、押すと開く */ const [open] = useState(() => !design || !matchMedia('(max-width: 720px)').matches), a = askOf(s), ok = design && a.test(design); return <details className="paper ask" open={open}><summary><b>お園さんの文</b>{design && <span>{['まだ、どの言葉にも遠い', '一つ、かなっている', '二つ、かなっている', '三つとも、かなっている'][ok!.filter(Boolean).length]}</span>}</summary>{a.text.map((w, i) => <p key={i} className={store.opts.plain && ok?.[i] ? 'on' : ''}>{w}{store.opts.plain && <small>{a.plain[i]}</small>}</p>)}</details>; }
type Tab = 'draw' | 'part' | 'tehon';
function Build({ g, s }: { g: Craft; s: State }) {
  const [tab, setTab] = useState<Tab>(() => (s.day === 1 && !s.book.length ? 'tehon' : 'draw')), [n, setN] = useState(s.seed + s.day), ask = s.order.state === 'open', plain = g.design.cells.every((c) => c === g.design.cells[0]), kind = own(g.design), same = findSame(s, g.design), go = (t: Tab) => { setTab(t); g.pick({ brush: t === 'part' ? (g.brush === 'stick' ? 'petal' : g.brush) : 'stick' }); };
  return (<><aside className="left">{ask && <Ask s={s} design={g.design} />}<div className="paper see"><b>柄の顔つき</b><Looks d={g.design} /><small>{plain ? '色を置くと、ここに出る' : same ? `柄帳の「${same.name}」と同じ` : ['手本のまま', '手本の色替え', 'あなたの柄'][kind]}</small></div></aside>
    <section className="bench"><div className="tabs" role="tablist">{([['tehon', '手本'], ['part', '部品'], ['draw', '棒']] as const).map(([k, w]) => <button key={k} role="tab" data-tab={k} aria-selected={tab === k} onClick={() => go(k)}>{w}</button>)}</div>
      {tab === 'tehon' && <div className="pane"><div className="grid">{TEHON_IDS.map((k) => <button key={k} className="pic" data-tehon={k} aria-label={TEHON_NAME[k]} onClick={() => g.use(TEHON[k])}><Disc d={TEHON[k]} size={44} /><small>{TEHON_NAME[k]}</small></button>)}</div><div className="row"><button data-go="dye" disabled={plain} onClick={() => g.use(dye(g.design, 1))}>色を替える</button><button data-go="chance" onClick={() => { g.use(chance(n)); setN(n + 1); }}>おまかせ</button></div></div>}
      {tab === 'part' && <div className="pane"><div className="grid four">{PART_IDS.map((k) => <button key={k} data-part={k} aria-pressed={g.brush === k} onClick={() => g.pick({ brush: k })}>{PART_NAME[k]}</button>)}</div><small className="tip">選んで、飴の上を押す</small></div>}
      {tab === 'draw' && <div className="pane"><small className="tip">押すか、なぞると、棒に色が入る</small></div>}
      <div className="inks" role="group" aria-label="飴の色">{INKS.map((k) => <button key={k} data-ink={k} aria-label={INKNAME[k]} title={INKNAME[k]} aria-pressed={g.ink === k} style={{ background: HUE[k] }} onClick={() => g.pick({ ink: k })} />)}</div>
      <div className="row seg" role="group" aria-label="写し方">{([['none', '写さない'], ['pair', '左右'], ['six', '六方']] as const).map(([k, w]) => <button key={k} data-mirror={k} aria-pressed={g.mirror === k} onClick={() => g.pick({ mirror: k })}>{w}</button>)}</div>
      <div className="row"><button data-go="undo" disabled={!g.canUndo} onClick={() => g.undo()}>一手戻す</button><button data-go="rim" onClick={() => g.setRim(g.ink)}>外側をこの色に</button></div>
      <div className="row main"><button data-go="stop" onClick={() => store.leave()}>やめる</button><button className="go" data-go="pull" disabled={plain} onClick={() => g.toPull()}>巻いて伸ばす</button></div></section></>);
}
const SAY = { cold: '冷めて固まった。無理に引くと割れる。', fast: '速すぎる。ゆっくり回すと、ねじれは戻る。', near: 'そのくらいまで。これより急ぐと、柄がねじれる。', still: '回す手が足りない。自分の重みでつぶれる。', good: 'その調子。', wait: '指で円を描く。縦の動きで回り、横の動きで伸びる。' };
function Pull({ g }: { g: Craft }) {
  const c = g.rod, feel = g.feel, t = (FAT - thick(c)) / (FAT - THIN), cut = (FAT - CUT) / (FAT - THIN), v = Math.min(1, g.f.h / (HASTE * 1.5)), mark = `${Math.round(thick(c) * 200)}${Math.round(c.cracks * 4)}${Math.round(Math.max(...c.twist.map(Math.abs)) * 20)}${Math.round(c.sag[20]! * 50)}`, say = store.opts.helped && feel === 'wait' ? '横に引く。回す手は、添えてもらっている。' : SAY[feel];
  return (<><aside className="right"><figure className="now"><Disc d={g.design} rod={c} size={112} mark={mark} /><figcaption>いまの断面</figcaption></figure></aside><footer><p className="hint" data-feel={feel}>{g.canCut && feel !== 'fast' && feel !== 'cold' ? `いま切ると、${bagsOf(c)}袋。細くするほど、袋は増える。` : say}</p>
    <div className="bars"><label>熱さ<i><b style={{ transform: `scaleX(${c.heat})`, background: c.heat < STIFF + 0.12 ? '#8fb0e0' : '#ff9a3c' }} /></i></label><label>伸び<i><b style={{ transform: `scaleX(${Math.min(1, t)})` }} /><u style={{ left: `${cut * 100}%` }} /></i></label><label>引く手<i><b style={{ transform: `scaleX(${v})`, background: feel === 'fast' ? '#e8553c' : feel === 'near' ? '#ffb347' : '#a9d48a' }} /><u style={{ left: '66.6%' }} /></i></label></div>
    <div className="row"><button data-go="warm" disabled={c.heat > 0.6} onClick={() => g.heat()}>火鉢で温める</button><button className="go" data-go="cut" disabled={!g.canCut} onClick={() => g.toChop()}>{g.canCut ? 'ここで切る' : 'まだ太い'}</button></div></footer></>);
}
function Name({ g, s }: { g: Craft; s: State }) {
  const same = findSame(s, g.design), [n, setN] = useState(0), used = s.book.map((p) => p.name), [name, setName] = useState(() => same?.name ?? nameFor(g.design, used, 0)), keep = 1 - mean((p) => warp(g.rod, p)), big = mean((p) => uneven(g.rod, p)), good = goodOf(g.rod), bags = bagsOf(g.rod);
  return (<section className="named paper"><h2>{bags}袋できた</h2><p>{good < 4 ? '柄が流れた。くず飴として、安い棚なら売れる。' : g.rod.cracks > 0.3 ? 'ひびが入った。冷めきる前に、火鉢で温めるとよい。' : keep < 0.8 ? '少しねじれたが、柄は残っている。急がず回すと、もっと保てる。' : big > 0.1 ? 'どこを切っても同じ柄。粒の大きさが少しばらついた。' : 'どこを切っても、同じ柄が出た。'}</p>
    {same ? <p className="was"><Disc d={g.design} size={44} />柄帳の「{same.name}」。{staple(same) ? '店の定番だ。' : craftOf(g.rod) < 0.8 ? 'よく出来た鍋が二度あれば、定番になる。' : same.well ? '二度よく出来た。これで店の定番になる。' : 'あと一度よく出来れば、定番になる。'}</p> : <label className="name">柄の名<span><input data-go="name" maxLength={12} value={name} onChange={(e) => setName(e.target.value)} /><button data-go="rename" onClick={() => { setName(nameFor(g.design, used, n + 1)); setN(n + 1); }}>別の案</button></span></label>}
    <button className="go big" data-go="finish" onClick={() => store.finish(g.design, g.rod, name)}>棚へ運ぶ</button></section>);
}
export function CraftHud({ g, s }: { g: Craft; s: State }) {
  if (g.phase === 'build') return <Build g={g} s={s} />; if (g.phase === 'pull') return g.pulling ? <Pull g={g} /> : null; if (g.phase === 'name') return <Name g={g} s={s} />;
  return <footer><p className="hint">{g.cuts ? `${g.cuts}粒` : '台をとんとん叩いて切る。押したままでも切れる。'}</p><button className="go big" data-go="chop" disabled={g.cuts >= PIECES} onClick={() => g.chop()}>とん</button></footer>;
}
