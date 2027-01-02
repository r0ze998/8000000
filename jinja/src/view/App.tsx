/** 入口。三つの芯を選ぶ画面と、場面を動かす枠 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AshiHud } from './AshiHud';
import { AshiPlay } from './ashi';
import { keep, open, type Core } from './diary';
import { KeiHud } from './KeiHud';
import { KeiPlay } from './kei';
import { hush, wake } from './kit/sound';
import { Stage, type Act } from './kit/stage';
import { TsuchiHud } from './TsuchiHud';
import { TsuchiPlay } from './tsuchi';
import { begin } from '../core/nanoka';
import { load, save, wipe } from '../core/hozon';
import { NanokaHud } from './NanokaHud';
import { NanokaPlay } from './nanoka';
import { breathe } from './kit/sound';
import { YEAR, type Game } from '../core/nen/asobi';
import { HAKO } from '../core/nen/hozon';
import { FOUND, PLOTS, asked, best, plot } from '../core/nen/kadai';
import { bring, garden, setting } from '../core/nen/hako';
import { load as loadNen, save as saveNen, wipe as wipeNen } from '../core/nen/hozon';
import { BOOK, LEN, seasonOf } from '../core/nen/koyomi';
import { HOW, KAN as KANJI, SEASON, UI } from '../core/nen/kotoba';
import { NenHud } from './NenHud';
import { NenPlay } from './nen';

export const LIST: readonly { id: Core; mark: string; name: string; line: string; does: string; how: readonly string[] }[] = [
  { id: 'ashi', mark: '足', name: '人の足を読む', line: '置いた物で、人の歩き方が変わる。', does: '灯籠や縁台を据えて、会わせたい二人が話せる夕べをつくる', how: ['今夜来る四人には、それぞれ歩き方の癖があります。', '昼のうちに物を二つ据えます。点線は「何も足さなければ、こう歩く」という朝の見通しです。据えたあとの道は、自分で読みます。', '「一」と「二」の二人が、五分となりに居られたら話ができます。「避」の二人は、今夜だけは出会わないようにします。', '夕べのあと、会えなかったわけが出ます。下の刻を動かすと、どこに誰が居たか見返せます。'] },
  { id: 'kei', mark: '景', name: '景を組む', line: '曲がった先に、何が見えるか。', does: '木や鳥居を据えて、三つの口から来る三人の眺めをつくる', how: ['三つの口から、三人が祠まで歩きます。見たい眺めは、それぞれ違います。', '昼のうちに物を二つ据えます。道の上の塗った丸は、そこから社が見える所。白い丸は見えない所です。', '「この目で歩く」で、朝の姿のまま、その人の目の高さで歩けます。', '木と生け垣は目を塞ぎます。生け垣は低いので、山は隠れません。'] },
  { id: 'tsuchi', mark: '土', name: '土地を読む', line: '水を引き、影を育てる。', does: '石で水を分け、木の影を伸ばし、頼まれた場所に苔や花を根づかせる', how: ['点線の囲みの中に、頼まれた草木を根づかせます。初めの土地では、そこには育ちません。', '石を水の上に据えると、流れが変わります。楓は育つほど、朝は西、夕は東へ影を伸ばします。', '苔は「湿り」と「半分の影」。楓は「湿り」と「一日の日なた」。あやめは「水の中」と「日なた」。', '季節は四つ。合う所なら一つずつ育ち、合わなければ戻ります。升に触れると、日と水が分かります。'] },
];
declare global { interface Window { /** 机の上の包み（steam/）だけが持つ */ jinjaQuit?: () => void; __k?: { act: Act; stage: Stage; ms: number[] } } }

/** 場面を動かす枠。make は一度だけ呼ぶ */
export function Scene<T extends Act>({ make, hud, pads = [0.265, 0.485] }: { /** 下の板が覆う分。横と縦 */ pads?: readonly [number, number]; make: (s: Stage) => T; hud: (a: T) => ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null), [act, setAct] = useState<T | null>(null), [, tick] = useState(0), [bad, setBad] = useState(false);
  useEffect(() => {
    const c = ref.current!, q = new URLSearchParams(location.search), low = q.has('low'), every = Number(q.get('every')) || 1; let s: Stage, a: T; try { s = new Stage(c); a = make(s); } catch (e) { console.error(e); setBad(true); return; } a.changed = () => tick((n) => n + 1); setAct(a); const ms: number[] = []; window.__k = { act: a, stage: s, ms };
    let level = low ? 3 : 0, slow = 0, last = performance.now(), id = 0, nth = 0; const fit = () => { const w = c.clientWidth, h = c.clientHeight; s.home = s.pad = w < 760 ? { left: 0, bottom: pads[1], top: 0.085 } : { left: Math.min(0.34, 350 / w), bottom: pads[0], top: 0.02 }; s.size(w, h, low ? 0.7 : Math.min(devicePixelRatio, [2, 1.5, 1, 0.75][level]!)); s.ease(level); }; fit(); addEventListener('resize', fit);
    const loop = (t: number) => { id = requestAnimationFrame(loop); const raw = (t - last) / 1000, n = Math.min(12, Math.max(1, Math.ceil(raw / 0.05))), dt = Math.min(0.05, raw / n); last = t; const b = performance.now(); for (let i = 0; i < n; i++) a.step(dt); s.step(Math.min(0.6, raw)); ms.push((performance.now() - b) / n); if (ms.length > 240) ms.shift(); if (nth++ % every === 0) s.render(); slow = raw > 0.028 && raw < 0.5 ? slow + 1 : Math.max(0, slow - 2); if (slow > 50 && level < 3) { level++; slow = 0; fit(); } }; id = requestAnimationFrame(loop);
    const at = (e: PointerEvent): [number, number] => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; }; let on = -1; const down = (e: PointerEvent) => { wake(); if (on >= 0) return; on = e.pointerId; c.setPointerCapture(on); a.down(...at(e)); }, move = (e: PointerEvent) => { if (on === -1 || on === e.pointerId) a.move(...at(e)); }, up = (e: PointerEvent) => { if (on === e.pointerId) { on = -1; a.up(); } };
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); return () => { cancelAnimationFrame(id); removeEventListener('resize', fit); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); s.dispose(); delete window.__k; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <><canvas ref={ref} className="stage" />{bad ? <p className="sorry">この端末では立体の絵を出せませんでした。別のブラウザでお試しください。</p> : act && hud(act)}</>;
}
/** 終わりの画面が使う、点の残し方と次の行き先 */
export interface Ending { /** この土地での、これまでの点。今回も含む */ runs: readonly number[]; again: () => void; fresh: () => void; leave: () => void }
const askedSeed = Number(new URLSearchParams(location.search).get('seed')) || 0;
const KAN = '一二三四五六七', HOW7 = ['町の人が、夕方にこの森を通ります。一人ずつ、歩き方の癖があります。', '朝は、葉を六か所まで掃けます。掃いた所と、踏まれた所へ、人は寄ります。', '昼に、物を二つ据えます。点線は「何も足さなければ、こう歩く」。据えたあとの道は、自分で読みます。', '「一」「二」の二人が、五分となりに居られたら話ができます。「避」の二人は、今夜だけは離しておきます。', '据わった物は、翌日からは人手を一つ使って動かします。人手は、初めて話せた二人から来ます。'];
/** 入口。一年を主に。前に作った七日と芯の試しは、#nanoka と #kokoro でだけ開く */
export function App() { const h = location.hash.slice(1); return h === 'nanoka' ? <Seven /> : h === 'kokoro' || LIST.some((l) => l.id === h) ? <Trials home={() => { location.hash = ''; location.reload(); }} /> : <Year />; }
type Room = { at: 'home' } | { at: 'list' } | { at: 'play'; game: Game };
function Year() {
  const [room, setRoom] = useState<Room>({ at: 'home' }), [nth, setNth] = useState(0), [mute, setMute] = useState(false), [help, setHelp] = useState(false), [ask, setAsk] = useState<'fresh' | 'carry' | null>(null), [kept, setKept] = useState(() => loadNen(BOOK)); useEffect(() => hush(mute), [mute]);
  const done = !!kept && kept.day >= BOOK.days.length, leave = () => { breathe([]); setKept(loadNen(BOOK)); setHelp(false); setRoom(room.at === 'play' && room.game.id === 'kadai' ? { at: 'list' } : { at: 'home' }); }, open = (game: Game) => { wake(); setRoom({ at: 'play', game }); setNth((n) => n + 1); }, renew = (game: Game) => { wipeNen(game.store); saveNen(game.begin(), game.store); open(game); }, fresh = () => { setAsk(null); renew(YEAR); setHelp(true); };
  const carry = () => { if (loadNen(garden(setting()).book, HAKO) && ask !== 'carry') { setAsk('carry'); return; } setAsk(null); const y = loadNen(BOOK); if (y) saveNen({ ...bring(y), area: setting().area }, HAKO); open(garden(setting())); };
  const confirm = ask && <div className="veil"><section className="help" role="alertdialog" aria-modal="true"><h2>{ask === 'fresh' ? 'はじめからにしますか' : UI.carry}</h2><p>{ask === 'fresh' ? `いまの記録（${YEAR.label(kept!.day)}）は消えます。` : UI.carried}</p><div className="tools"><button onClick={() => setAsk(null)} autoFocus>やめる</button><button className="go" data-go="sure" onClick={ask === 'fresh' ? fresh : carry}>{ask === 'fresh' ? '消して、はじめる' : '置き換える'}</button></div></section></div>;
  if (room.at === 'home') return (<main className="menu home"><div className="intro"><h1>{UI.title}</h1><p className="lead">何も無い森に、人の集まる灯りをつくる。</p><p>京の町はずれ。石と木だけが残る所を一年預かり、物を据え、人の足を読んで、知らない二人が話せる夕べをつくります。</p></div><div className="doors">{kept && <button className="go big" data-go="resume" onClick={() => open(YEAR)}>{done ? (BOOK.days.length < 72 ? `${SEASON[seasonOf(BOOK.days.length - 1)]}のふり返り` : '一年のふり返り') : `${YEAR.label(kept.day)}から続ける`}</button>}<button className={kept ? '' : 'go big'} data-go="fresh" onClick={() => (kept && !done && (kept.day > 0 || kept.read) ? setAsk('fresh') : fresh())}>はじめから</button></div>{FOUND.length === PLOTS.length && <div className="doors"><button data-go="kadai" onClick={() => setRoom({ at: 'list' })}>{UI.kadai}</button><button data-go="hako" onClick={() => { if (loadNen(garden(setting()).book, HAKO)) open(garden(setting())); else renew(garden(setting())); }}>{UI.hako}</button></div>}{window.jinjaQuit && <div className="doors"><button data-go="quit" onClick={() => window.jinjaQuit!()}>終わる</button></div>}<p className="foot">{BOOK.days.length < 72 ? `いま遊べるのは、${SEASON.slice(0, BOOK.days.length / LEN).join('・')}の${KANJI(BOOK.days.length)}日。` : '春から次の春まで、七十二日。'}途中で閉じても、この端末に残ります。社も人も、架空のものです。</p>{confirm}</main>);
  if (room.at === 'list') { const b = best(); return (<main className="menu plots12"><div className="intro"><h1>{UI.kadai}</h1><p>{UI.kadaiLead}</p><button data-go="home" onClick={() => setRoom({ at: 'home' })}>{UI.out}</button></div><ul>{PLOTS.map((p, i) => <li key={p.name}><button className={`card s${p.season}`} data-plot={i} onClick={() => { const g = plot(i), s = loadNen(g.book, g.store); if (s && s.day < 3) open(g); else renew(g); }}><em>{SEASON[p.season]}</em><strong>{p.name}</strong><small>{p.line}</small><span>{b[i] === undefined ? UI.yet : UI.got(b[i]!, asked(i))}</span></button></li>)}</ul></main>); }
  const game = room.game; return (<main className={`play nanoka nen ${game.id}`}><Scene key={`y${nth}`} pads={[0.32, 0.5]} make={(s) => new NenPlay(s, loadNen(game.book, game.store) ?? game.begin(), game)} hud={(g) => <NenHud g={g} leave={leave} again={() => (game.id === 'nen' ? fresh() : renew(game))} carry={carry} />} /><nav><button onClick={() => setHelp(true)} data-go="help">やり方</button><button onClick={() => setMute(!mute)} aria-pressed={mute}>{mute ? '音を出す' : '音を消す'}</button><button data-go="menu" onClick={leave}>{game.id === 'kadai' ? '土地の一覧へ' : '入口へ'}</button></nav>{help && <div className="veil"><section className="help" role="dialog" aria-modal="true" aria-label="やり方"><h2>人の足を読む</h2><ol>{HOW.map((h) => <li key={h}>{h}</li>)}</ol><button className="go big" data-go="start" autoFocus onClick={() => { setHelp(false); wake(); }}>わかった</button></section></div>}{confirm}</main>);
}
function Seven() {
  const [at, setAt] = useState<'home' | 'seven' | 'trials'>('home'), [nth, setNth] = useState(0), [mute, setMute] = useState(false), [help, setHelp] = useState(false), [ask, setAsk] = useState(false), [kept, setKept] = useState(load); useEffect(() => hush(mute), [mute]);
  const leave = () => { setKept(load()); setAt('home'); setHelp(false); }, start = () => { wake(); setAt('seven'); setNth((n) => n + 1); }, fresh = () => { wipe(); save(begin()); setAsk(false); start(); setHelp(true); };
  if (at === 'trials') return <Trials home={leave} />;
  if (at === 'home') return (<main className="menu home"><div className="intro"><h1>神社を作る</h1><p className="lead">何も無い森に、人の集まる灯りをつくる。</p><p>京の町はずれ。石と木だけが残る所を預かり、物を据え、人の足を読んで、知らない二人が話せる夕べをつくります。終わりの夜は、灯りの夕べ。</p></div><div className="doors">{kept && <button className="go big" data-go="resume" onClick={start}>{kept.day >= 7 ? '七日のあとを見る' : `${KAN[kept.day]}日目から続ける`}</button>}<button className={kept ? '' : 'go big'} data-go="fresh7" onClick={() => (kept && kept.day < 7 && (kept.day > 0 || kept.read) ? setAsk(true) : fresh())}>はじめから</button></div><p className="foot">七日で一区切り、一時間ほどの見込み。途中で閉じても、この端末に残ります。社も人も、架空のものです。<button className="link" data-go="trials" onClick={() => setAt('trials')}>三つの芯の試し</button></p>
    {ask && <div className="veil"><section className="help" role="alertdialog" aria-modal="true" aria-label="はじめから"><h2>はじめからにしますか</h2><p>いまの記録（{KAN[kept!.day]}日目）は消えます。</p><div className="tools"><button onClick={() => setAsk(false)} autoFocus>やめる</button><button className="go" data-go="sure" onClick={fresh}>消して、はじめる</button></div></section></div>}</main>);
  return (<main className="play nanoka"><Scene key={`n${nth}`} make={(s) => new NanokaPlay(s, load() ?? begin())} hud={(g) => <NanokaHud g={g} leave={leave} again={fresh} />} /><nav><button onClick={() => setHelp(true)} data-go="help">やり方</button><button onClick={() => setMute(!mute)} aria-pressed={mute}>{mute ? '音を出す' : '音を消す'}</button><button data-go="menu" onClick={leave}>入口へ</button></nav>{help && <div className="veil"><section className="help" role="dialog" aria-modal="true" aria-label="やり方"><h2>人の足を読む</h2><ol>{HOW7.map((h) => <li key={h}>{h}</li>)}</ol><button className="go big" data-go="start" autoFocus onClick={() => { setHelp(false); wake(); }}>わかった</button></section></div>}</main>);
}
function Trials({ home }: { home: () => void }) {
  const [on, setOn] = useState<Core | null>(() => { const h = location.hash.slice(1); return LIST.some((l) => l.id === h) ? (h as Core) : null; }), [diary, setDiary] = useState(() => { const d = open(); return askedSeed ? { ...d, seed: { ashi: askedSeed, kei: askedSeed, tsuchi: askedSeed } } : d; }), [nth, setNth] = useState(0), [mute, setMute] = useState(false), [help, setHelp] = useState(false), wrote = useRef(-1);
  useEffect(() => hush(mute), [mute]); const one = LIST.find((l) => l.id === on), put = (f: (d: typeof diary) => typeof diary) => setDiary((d) => keep(f(d)));
  const enter = (id: Core) => { wake(); setOn(id); setNth((n) => n + 1); setHelp(!diary.told.includes(id)); }, leave = () => { setOn(null); setHelp(false); };
  if (!on || !one) return (<main className="menu"><div className="intro"><h1>三つの芯の試し</h1><p>七日を作る前に、遊びの芯を比べた試しです。「人の足を読む」に決まりました。</p><button data-go="home" onClick={home}>入口へ</button></div><ul>{LIST.map((l) => { const r = diary.runs[l.id]; return (<li key={l.id}><button data-go={l.id} className="card" onClick={() => enter(l.id)}><i>{l.mark}</i><strong>{l.name}</strong><em>{l.line}</em><small>{l.does}</small><span>{r.length ? `${r.length}回 触った` : 'まだ触っていない'}</span></button></li>); })}</ul><p className="foot">飾りは作り込んでいません。数字はすべて、遊びのために作ったものです。</p></main>);
  /* 終わりの画面は何度も描かれるので、点を残すのは一回の遊びにつき一度だけ */
  const seed = diary.seed[on], ending: Ending = { runs: diary.runs[on].filter((r) => r.seed === seed).map((r) => r.score), again: () => setNth((n) => n + 1), fresh: () => { put((d) => ({ ...d, seed: { ...d.seed, [on]: d.seed[on] + 1 } })); setNth((n) => n + 1); }, leave }, close = (score: number, hits?: number): Ending => { if (wrote.current === nth) return ending; wrote.current = nth; const run = hits === undefined ? { seed, score } : { seed, score, hits }; queueMicrotask(() => put((d) => ({ ...d, runs: { ...d.runs, [on]: [...d.runs[on], run] } }))); return { ...ending, runs: [...ending.runs, score] }; };
  return (<main className={`play ${on}`}>{on === 'ashi' ? <Scene key={`a${nth}`} make={(s) => new AshiPlay(s, seed)} hud={(g) => <AshiHud g={g} close={close} />} /> : on === 'kei' ? <Scene key={`k${nth}`} make={(s) => new KeiPlay(s, seed)} hud={(g) => <KeiHud g={g} close={close} />} /> : <Scene key={`t${nth}`} make={(s) => new TsuchiPlay(s, seed)} hud={(g) => <TsuchiHud g={g} close={close} />} />}
    <nav><button onClick={() => setHelp(true)} data-go="help">やり方</button><button onClick={() => setMute(!mute)} aria-pressed={mute}>{mute ? '音を出す' : '音を消す'}</button><button data-go="menu" onClick={leave}>入口へ</button></nav>
    {help && <div className="veil"><section className="help" role="dialog" aria-modal="true" aria-label="やり方"><h2>{one.name}</h2><p className="lead">{one.does}。</p><ol>{one.how.map((h) => <li key={h}>{h}</li>)}</ol><button className="go big" data-go="start" autoFocus onClick={() => { setHelp(false); wake(); put((d) => ({ ...d, told: [...new Set([...d.told, on])] })); }}>はじめる</button></section></div>}</main>);
}
