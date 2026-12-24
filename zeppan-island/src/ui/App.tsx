import { useEffect, useState } from 'react';
import { CARDS, LAST_DAY, LOCS, ORIGINS, SPELLS, actionsOn, distinct, nameOf, remaining, unclaimed, type OriginId } from '../engine';
import { Art, Btn, Sheet, no, yen } from './bits';
import { logoUrl } from './assets';
import { Battle } from './Battle';
import { CardSheet, Ending, FxLayer, Help, Night, Options, Parley, SpellSheet } from './Dialogs';
import { mark, move, startPad } from './input';
import { BookSpread, LogSpread, MapView, MarketSpread, PeopleSpread } from './Pages';
import { Stage } from './scene/Stage';
import { useSettings } from './settings';
import { setMood, sfx, startMusic } from './sound';
import { store, useStore, type View } from './store';

const TABS: [View, string][] = [['map', 'マップ'], ['book', 'バインダー'], ['market', '闇市'], ['people', 'ライバル'], ['log', '記録']];
const ICONS: Record<View, string> = {
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15', book: 'M5 3h14v18H5zM9 3v18M12 8h4M12 12h4M3 7h4M3 12h4M3 17h4', market: 'M4 9h16v12H4zM3 9l2-6h14l2 6M9 21v-7h6v7',
  people: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM3 21c1-5 5-7 9-7s8 2 9 7z', log: 'M5 3h11l3 3v15H5zM8 9h8M8 13h8M8 17h5',
};
const DIRS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** 画面が大きいときは、UI全体を拡大して景色との比率を保つ */
function useScale(text: number) {
  useEffect(() => {
    const fit = () => {
      const z = innerWidth > 860 ? Math.max(0.8, Math.min(2.6, Math.min(innerWidth / 1280, innerHeight / 800))) : 1;
      document.documentElement.style.setProperty('--z', String(z)); document.documentElement.style.setProperty('--text', String(text));
    };
    fit(); addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, [text]);
}

export function App() {
  const st = useStore();
  const cfg = useSettings();
  const s = st.game;
  useScale(cfg.text);
  useEffect(() => { document.documentElement.dataset.motion = cfg.motion ? 'on' : 'off'; }, [cfg.motion]);
  useEffect(() => {
    mark('mouse');
    const key = (e: KeyboardEvent) => {
      if (e.isTrusted) mark('key');
      // 入力欄の中では左右と文字だけを欄に渡し、上下と Esc で必ず抜けられるようにする
      if (e.target instanceof HTMLInputElement) {
        if (e.key === 'Escape' && e.target.type !== 'range') { e.target.blur(); return; }
        if (e.key !== 'Escape' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      }
      const g = store.game;
      if (DIRS[e.key]) { e.preventDefault(); move(...DIRS[e.key]!); return; }
      if (e.key === 'Escape') { store.open(store.modal ? null : { m: 'settings' }); return; }
      if (e.key === ' ' && store.playing) { e.preventDefault(); store.skip(); return; }
      if (g?.battle) { const f = store.fight, c = f?.stage === 'wait' && !store.modal ? f.b.you.hand[Number(e.key) - 1] : undefined; if (c !== undefined) store.send({ c: 'play', card: c }); return; }
      if (!g || g.phase === 'over' || store.night || store.modal || g.contact) return;
      const at = TABS.findIndex(([v]) => v === store.view);
      const i = e.key === 'PageDown' ? (at + 1) % 5 : e.key === 'PageUp' ? (at + 4) % 5 : Number(e.key) - 1;
      if (TABS[i]) store.go(TABS[i][0]);
      else if (e.key.toLowerCase() === 'e' && !g.hilo && !store.playing) store.send({ c: 'endDay' });
    };
    const mouse = () => mark('mouse');
    const wake = () => startMusic();
    let last: Element | null = null;
    const over = (e: PointerEvent) => { const b = (e.target as Element).closest?.('button:not(:disabled)') ?? null; if (b && b !== last && e.pointerType === 'mouse' && navigator.userActivation?.hasBeenActive) sfx.hover(); last = b; };
    addEventListener('keydown', key); addEventListener('pointermove', mouse, { passive: true }); addEventListener('pointerover', over, { passive: true });
    addEventListener('pointerdown', wake, { once: true }); addEventListener('keydown', wake, { once: true });
    const stop = startPad();
    return () => { removeEventListener('keydown', key); removeEventListener('pointermove', mouse); removeEventListener('pointerover', over); stop(); };
  }, []);
  const over = s?.phase === 'over' && !st.playing;
  const hot = !!s && (!!s.binding || !!s.actors.you.bomb || !!s.battle);
  useEffect(() => { setMood(!s ? 'title' : over ? 'end' : hot ? 'danger' : st.night ? 'night' : 'day'); });

  const m = st.modal;
  return (
    <>
      <Stage />
      <div className={`ui${s?.binding ? ' is-binding' : ''}${st.shaking ? ' is-shaking' : ''}`}>
        {!s ? <Title /> : over ? <Ending s={s} /> : (
          <>
            {st.fight ? <Battle /> : st.night ? <Night /> : s.contact ? <Parley s={s} /> : <Table />}
            <div className="toasts" aria-live="polite">{st.toasts.map((t) => <p key={t.id} className={`tone-${t.tone}`}>{t.text}</p>)}</div>
            {m?.m === 'card' && <CardSheet key={m.card} s={s} card={m.card} />}
            {m?.m === 'spell' && s.actors.you.spells[m.spell] > 0 && <SpellSheet key={m.spell} s={s} spell={m.spell} />}
            {m?.m === 'quit' && <Sheet title="タイトルへ戻る" onClose={() => store.open(null)}><p>この島は自動で保存されている。タイトルの「続きから」で戻れる。</p><Btn kind="main" onClick={() => store.toTitle()}>タイトルへ戻る</Btn></Sheet>}
            <FxLayer />
          </>
        )}
        {m?.m === 'help' && <Help />}
        {m?.m === 'settings' && <Options inGame={!!s} />}
      </div>
    </>
  );
}

/** 昼。上に計器、左に頁の切り替え、手前に集めた札 */
function Table() {
  const st = useStore();
  const s = st.game!;
  return (
    <div className="table">
      <TopBar />
      <nav className="tags" aria-label="頁">{TABS.map(([v, label], i) => <button key={v} className={st.view === v ? 'on' : ''} aria-current={st.view === v} onClick={() => store.go(v)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[v]} /></svg><span>{label}</span><kbd>{i + 1}</kbd></button>)}</nav>
      <main className={`view view-${st.view}`} key={st.view}>
        {st.view === 'map' ? <MapView s={s} /> : (
          <div className="tome">
            {st.view === 'book' && <BookSpread s={s} />}
            {st.view === 'market' && <MarketSpread s={s} />}
            {st.view === 'people' && <PeopleSpread s={s} />}
            {st.view === 'log' && <LogSpread s={s} />}
          </div>
        )}
      </main>
      <Hand />
    </div>
  );
}

function TopBar() {
  const s = useStore().game!;
  const me = s.actors.you;
  return (
    <header className="top">
      <div className="tide" aria-label={`第${s.day}日。残り${LAST_DAY - s.day}日で島が沈む`}>
        <b>第{s.day}日</b>
        <span className="tide-bar">{Array.from({ length: LAST_DAY }, (_, i) => <i key={i} className={i + 1 < s.day ? 'past' : i + 1 === s.day ? 'now' : i + 1 >= 9 ? 'late' : ''} />)}</span>
        <small>{s.day === LAST_DAY ? '今夜、沈む' : `満潮まで${LAST_DAY - s.day}日`}</small>
      </div>
      <div className="signs">
        {me.bomb && <button className="sign sign-bomb" onClick={() => store.open({ m: 'card', card: me.bomb!.demand })}>導火 残り{me.bomb.fuse}日<small>要求 {no(me.bomb.demand)}</small></button>}
        {s.binding && <span className="sign">{s.binding.actor === 'you' ? '今夜、製本' : `${nameOf(s.binding.actor)}が製本中`}<small>第{s.binding.night}日の夜まで</small></span>}
        {!s.binding && s.alarmed.filter((id) => s.actors[id].alive && distinct(s.actors[id]) >= 8).slice(0, 2).map((id) => <span key={id} className="sign">警鐘<small>{nameOf(id)}</small></span>)}
        {me.hushed && <span className="sign sign-calm">鐘の守り</span>}
      </div>
      <div className="top-acts">
        <button onClick={() => store.open({ m: 'help' })}>遊び方</button>
        <button onClick={() => store.open({ m: 'settings' })}>設定<kbd>Esc</kbd></button>
      </div>
    </header>
  );
}

/** 手前の一列：身の上・集めた札・夜へ */
function Hand() {
  const st = useStore();
  const s = st.game!;
  const me = s.actors.you;
  const max = Math.max(actionsOn(s.day), s.ap);
  const idle = !s.hilo;
  return (
    <footer className="hand">
      <div className="self">
        <div className={`hp${me.hp <= 35 ? ' is-low' : ''}`} aria-label={`HP ${me.hp}`}><small>命</small><span><i style={{ width: `${me.hp}%` }} /></span><b>{me.hp}</b></div>
        <div className="money"><small>金</small><b key={me.gold}>{yen(me.gold)}</b></div>
      </div>
      <div className="fan" aria-label="集めた札">
        {CARDS.map((c, i) => {
          const have = me.cards[i]! + me.fakes[i]! > 0;
          const r = remaining(s, i);
          const lot = r === 0 && unclaimed(s, i) > 0;
          return (
            <button key={i} className={`leaf rank-${c.rank}${have ? ' has' : ''}${r === 0 && !lot ? ' is-out' : ''}${st.fresh === i ? ' is-new' : ''}`} style={{ '--n': i - 4.5 } as React.CSSProperties}
              onClick={() => store.open({ m: 'card', card: i })} aria-label={`${no(i)} ${c.name} ${have ? '所持' : '未収'} ${r ? `残り${r}` : lot ? '競り中' : '絶版'}`}>
              <span className="leaf-in"><b>{no(i)}</b><i>{r > 0 ? `残${r}` : lot ? '競り' : '絶版'}</i><Art i={i} /></span>
            </button>
          );
        })}
        <span className="fan-count"><b>{distinct(me)}</b>/10</span>
      </div>
      <div className="dusk">
        <div className="ap" aria-label={`残り行動 ${s.ap}`}><small>行動</small>{Array.from({ length: max }, (_, i) => <i key={i} className={i < s.ap ? 'on' : ''} />)}</div>
        <Btn kind={s.ap ? 'plain' : 'main'} k="E" onClick={() => store.send({ c: 'endDay' })} disabled={!idle || st.playing} hint={s.ap ? `行動が${s.ap}残っている` : `${LOCS[me.loc].sub}で眠る`}>夜を迎える</Btn>
      </div>
    </footer>
  );
}

/** 題字。OUT OF PRINT は10文字。集める10枚の札と同じ数なので、1文字ずつ札にした */
export const Logo = () => <h1 className="logo"><img src={logoUrl} alt="OUT OF PRINT" draggable={false} /></h1>;

function Title() {
  const [pick, setPick] = useState(false);
  const [seed, setSeed] = useState('');
  const saved = store.saved();
  const begin = (origin: OriginId) => {
    const n = seed.trim() === '' ? Math.floor(Math.random() * 1_000_000) : Number(seed.replace(/\D/g, '').slice(0, 9));
    store.start(origin, n || 1);
  };
  return (
    <div className={`title${pick ? ' is-pick' : ''}`}>
      <div className="title-hole" data-hole />
      {!pick ? (
        <div className="title-side">
          <Logo />
          <p className="lead">10種のカードを集めて、島を脱出しよう。<br />どのカードも、数には限りがある。</p>
          <nav className="menu">
            {saved && <button onClick={() => store.resume()}>続きから<small>第{saved.day}日・{distinct(saved.actors.you)}種</small></button>}
            <button onClick={() => { sfx.page(); setPick(true); }}>新しい島へ</button>
            <button onClick={() => store.open({ m: 'help' })}>遊び方</button>
            <button onClick={() => store.open({ m: 'settings' })}>設定</button>
          </nav>
        </div>
      ) : (
        <div className="origins-wrap">
          <h2>あなたは誰として流れ着くか</h2>
          <div className="origins">
            {(Object.keys(ORIGINS) as OriginId[]).map((id) => (
              <button key={id} className={`origin o-${id}`} onClick={() => begin(id)}>
                <span className="origin-art"><Art big i={{ drifter: 7, merchant: 2, thief: 8 }[id]} /></span>
                <b>{ORIGINS[id].name}</b><p>{ORIGINS[id].text}</p><small>{yen(ORIGINS[id].gold)}<br />{[...new Set(ORIGINS[id].spells)].map((k) => `${SPELLS[k].name}${ORIGINS[id].spells.filter((q) => q === k).length}`).join('・')}</small>
              </button>
            ))}
          </div>
          <div className="origins-foot"><Btn kind="quiet" onClick={() => setPick(false)}>戻る</Btn>
            <label className="seed">島の種<input value={seed} onChange={(e) => setSeed(e.target.value)} inputMode="numeric" placeholder="おまかせ" maxLength={9} /></label></div>
        </div>
      )}
    </div>
  );
}
