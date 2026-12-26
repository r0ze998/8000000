/** 画面のまとめ役。3Dの上に、いまの場面の表示だけを重ねる */
import { Component, useEffect, useMemo, useState, type PointerEvent, type ReactNode } from 'react';
import { FINISHES, FINISH_NAME, FORMS, FORM_IDS, kindOf } from '../engine';
import { Icon } from './bits';
import { Dialogs } from './Dialogs';
import { Advance, Back, BenchHud, FuroPanel, Guide, LangButton, MarketPanel, ShelfPanel, VaultPanel, Toasts, TopBar, Trip } from './Hud';
import { dateOf, say, t, useLang } from './i18n';
import { canRecord, record, stopRecording } from './record';
import { Stage } from './scene/Stage';
import { loadAll } from './scene/textures';
import { useSettings } from './settings';
import { sfx, startAmbient } from './sound';
import { Tale } from './Tale';
import { Walk } from './Walk';
import { store, useStore, type Glow, type Shot } from './store';

const hasGl = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
class Guard extends Component<{ children: ReactNode }, { bad: boolean }> { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } render() { return this.state.bad ? <NoGl /> : this.props.children; } }
const NoGl = () => <div className="nogl"><h1>{t('title')}</h1><p>{t('noGl')}</p><LangButton /></div>;

function Title() {
  const st = useStore(), save = useMemo(() => st.saved(), [st]); const fresh = () => { if (save) st.open('wipe'); else st.start(1 + Math.floor(Math.random() * 1e6)); };
  return (
    <main className="title">
      <div className="title-name"><h1 lang="ja">蔵の修理屋</h1><p>KURA REPAIR SHOP</p></div>
      <nav><p className="tagline">{t('tagline')}</p>{save && <button type="button" className="first" data-start="resume" onClick={() => st.resume()}>{t('resume')}<small>{dateOf(save.day)}</small></button>}<button type="button" className={save ? '' : 'first'} data-start="fresh" onClick={fresh}>{t('fresh')}</button><button type="button" data-start="sandbox" onClick={() => st.practice()}>{t('sandbox')}</button><button type="button" data-start="photo" onClick={() => st.shoot(null)}>{t('showcase')}</button><button type="button" data-start="tale" onClick={() => st.retell()}>{t('taleHead')}</button><button type="button" onClick={() => st.open('settings')}>{t('options')}</button></nav>
      <LangButton />
    </main>
  );
}

const SHOTS: readonly (readonly [Shot, 'shotTurn' | 'shotDrift' | 'shotMacro'])[] = [['turn', 'shotTurn'], ['drift', 'shotDrift'], ['macro', 'shotMacro']], GLOWS: readonly (readonly [Glow, 'lightWarm' | 'lightCool' | 'lightRim'])[] = [['warm', 'lightWarm'], ['cool', 'lightCool'], ['rim', 'lightRim']];
/** 直す前と後の境の、つまみ */
function Divider({ at }: { at: number }) {
  const move = (e: PointerEvent<HTMLDivElement>) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) store.slide(e.clientX / window.innerWidth); };
  return <div className="divider" role="slider" tabIndex={0} aria-label={t('divider')} aria-valuemin={6} aria-valuemax={94} aria-valuenow={Math.round(at * 100)} style={{ left: `${at * 100}%` }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onKeyDown={(e) => { const d = e.key === 'ArrowLeft' ? -0.03 : e.key === 'ArrowRight' ? 0.03 : 0; if (d) { e.preventDefault(); store.slide(at + d); } }}><i /></div>;
}
function Photo() {
  const st = useStore(), p = st.photo!, [len, setLen] = useState(30), pro = st.mode === 'play' ? null : FORM_IDS, set = (f: () => void) => { f(); sfx.tap(); st.poke(); };
  if (st.recording) return <button type="button" className="rec-on" onClick={stopRecording}><i />{st.recording}{t('sec')}　{t('recStop')}</button>;
  return (
    <aside className="photo">
      <div className="photo-head"><button type="button" className="plain" onClick={() => st.endShoot()}><Icon n="back" />{t('back')}</button><h2>{say(FORMS[p.form].label)}</h2></div>
      {st.split !== null && <Divider at={st.split} />}
      <div className="deck">
        {pro && <fieldset><legend>{t('subject')}</legend><select value={p.form} onChange={(e) => st.sample(e.target.value as typeof p.form)}>{pro.map((f) => <option key={f} value={f}>{say(FORMS[f].label)}</option>)}</select></fieldset>}
        <fieldset><legend>{t('move')}</legend><div className="seg">{SHOTS.map(([k, l]) => <button type="button" key={k} data-shot={k} className={st.shot === k ? 'on' : ''} aria-pressed={st.shot === k} onClick={() => set(() => { st.shot = k; })}>{t(l)}</button>)}</div></fieldset>
        <fieldset><legend>{t('light')}</legend><div className="seg">{GLOWS.map(([k, l]) => <button type="button" key={k} data-glow={k} className={st.glow === k ? 'on' : ''} aria-pressed={st.glow === k} onClick={() => set(() => { st.glow = k; })}>{t(l)}</button>)}</div></fieldset>
        {pro && <fieldset><legend>{t('finish2')}</legend><div className="seg">{FINISHES[kindOf(p.form)].map((f) => <button type="button" key={f} data-dress={f} className={p.finish === f ? 'on' : ''} aria-pressed={p.finish === f} onClick={() => st.dress(f)}>{say(FINISH_NAME[f])}</button>)}</div></fieldset>}
        {p.step > 0 && <fieldset><legend>{t('versus')}</legend><div className="seg"><button type="button" data-split className={st.split !== null ? 'on' : ''} aria-pressed={st.split !== null} onClick={() => st.compare()}>{t('before')} / {t('after')}</button></div></fieldset>}
        <fieldset><legend>{t('length')}</legend><div className="seg">{[30, 45, 60].map((n) => <button type="button" key={n} className={len === n ? 'on' : ''} aria-pressed={len === n} onClick={() => { setLen(n); sfx.tap(); }}>{n}{t('sec')}</button>)}</div></fieldset>
        <div className="deck-acts"><button type="button" className="plain" data-hide onClick={() => st.toggleHud()}>{t('hideHud')}<kbd>H</kbd></button><button type="button" className="go" data-rec disabled={!canRecord()} onClick={() => record(len)}>{t('rec')}</button></div>
      </div>
    </aside>
  );
}

function Hud() {
  const st = useStore(); if (st.view === 'photo') return <Photo />; if (st.mode === 'title') return <Title />;
  return <>{st.view !== 'street' && st.view !== 'letter' && st.view !== 'walk' && <TopBar />}{st.view === 'walk' && <Walk />}{st.view !== 'shop' && st.view !== 'street' && st.view !== 'letter' && !st.modal && !st.meet && !st.page0 && <Back />}{st.view === 'bench' && <BenchHud />}{st.view === 'market' && !st.modal && st.game && <MarketPanel />}{st.view === 'shelf' && st.game && st.phase !== 'evening' && <ShelfPanel />}{st.view === 'vault' && st.game && !st.modal && <VaultPanel />}{st.view === 'furo' && st.game && !st.modal && <FuroPanel />}{!st.modal && (st.view === 'shop' || ((st.view === 'counter' || st.view === 'shelf') && st.phase !== 'noon' && st.phase !== 'morning') || (st.view === 'counter' && st.phase === 'morning')) && <><Guide /><Advance /></>}</>;
}

export function App() {
  const st = useStore(), s = useSettings(); useLang();
  useEffect(() => { void loadAll((p) => { store.progress = p; store.poke(); }).then(() => { store.ready = true; store.poke(); }); }, []);
  useEffect(() => { document.documentElement.lang = s.lang; document.documentElement.style.setProperty('--text', String(s.text)); document.title = s.lang === 'ja' ? '蔵の修理屋' : 'KURA REPAIR SHOP'; }, [s.lang, s.text]);
  useEffect(() => {
    const first = () => startAmbient();
    const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest?.('input, select')) return; if (e.key.toLowerCase() === 'h' && !store.modal) store.toggleHud(); if (e.key.toLowerCase() === 'l' && !store.modal && (store.session?.now || (store.view === 'market' && store.offer !== null))) store.toggleLoupe(); if (e.key === 'Escape' && !store.modal) { if (!store.hud) store.toggleHud(); else if (store.view === 'photo') store.endShoot(); else if (store.meet) store.part(); else if (store.page0) store.hail(); else if (store.offer !== null) store.look(null); else if (store.mode !== 'title') { if (store.view === 'shop') store.open('settings'); else store.back(); } } };
    // 途中の仕事は、画面を閉じるときにも取っておく
    const keep = () => { if (document.visibilityState === 'hidden') store.hide(); };
    addEventListener('pointerdown', first, { once: true }); addEventListener('keydown', first, { once: true }); addEventListener('keydown', key); document.addEventListener('visibilitychange', keep);
    return () => { removeEventListener('keydown', key); document.removeEventListener('visibilitychange', keep); };
  }, []);
  if (!hasGl) return <NoGl />;
  return (
    <div className={`app is-${st.view}${st.mode === 'title' ? ' is-title' : ''}${st.tale ? ' is-tale' : ''}`}>
      {st.ready ? <Guard><Stage /></Guard> : null}
      {!st.ready && <div className="load"><h1 lang="ja">蔵の修理屋</h1><p>{t('loading')}</p><div role="progressbar" aria-valuenow={Math.round(st.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={t('loading')}><i style={{ width: `${st.progress * 100}%` }} /></div></div>}
      {st.ready && (st.hud ? <div className="ui"><Hud /></div> : <button type="button" className="unhide" aria-label={t('hudBack')} onClick={() => st.toggleHud()} />)}
      {st.ready && !st.tale && <Dialogs />}{st.hud && <Toasts />}<Trip /><Tale />
    </div>
  );
}
