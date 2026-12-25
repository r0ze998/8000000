/** 遊んでいる間の表示。3Dの邪魔をしないよう、四隅だけを使う */
import { useEffect } from 'react';
import { CLIENTS, FINISH_NAME, FINISH_NOTE, FORMS, STEPS, STEP_NAME, TIERS, kindOf, onShelf, priceOf, saleOdds, shelfSize, signOf, titleOf, workable, type Item, type StepId, type Tier } from '../engine';
import { CARRY, TOOLS, WASH } from '../craft/session';
import { Icon, Seal } from './bits';
import { dateOf, say, t, yen, type Key } from './i18n';
import { setSettings, useSettings } from './settings';
import { sfx } from './sound';
import { store, useStore, type Feel } from './store';
import { toolKey } from './scene/look';

const HOURS = ['morning', 'noon', 'evening', 'night'] as const;
export function TopBar() {
  const st = useStore(), g = st.game; useSettings();
  return (
    <header className="top">
      <div className="slip day">{g && st.mode === 'play' ? <><div className={`date sky-${st.today.weather}`}><b>{dateOf(g.day)}</b><small>{say(st.today.name)}</small></div><ol className="hours">{HOURS.map((h) => <li key={h} className={h === g.phase ? 'on' : ''} aria-current={h === g.phase ? 'time' : undefined}>{t(h)}</li>)}</ol></> : <b className="practice">{t('sandbox')}</b>}</div>
      <div className="slip purse">
        {g && st.mode === 'play' && <><span><small>{t('yen')}</small><b data-yen>{yen(g.yen)}</b></span><span><small>{t('rep')}</small><b>{g.rep}</b></span></>}
        <button type="button" aria-label={t('showcase')} title={t('showcase')} onClick={() => st.shoot(st.item && st.session ? { ...st.item, step: st.item.step } : null)}><Icon n="camera" /></button><button type="button" aria-label={t('options')} title={t('options')} onClick={() => st.open('settings')}><Icon n="gear" /></button>
      </div>
    </header>
  );
}
/** 次にすること。初日は一言だけ、金の印で示す */
export function Guide() {
  const st = useStore(), g = st.game; if (st.mode === 'play' && g && g.day > 1 && g.phase === 'morning' && st.view === 'shop' && !st.modal) return <p className="guide koyomi"><i />{say(st.today.note)}</p>; if (st.mode !== 'play' || !g || g.day > 1 || st.modal || st.view === 'bench' || st.offer !== null) return null;
  const own = g.items.find((i) => i.order === null), done = g.items.find((i) => i.result && !i.shelf && i.order === null), k: Key | null = g.phase === 'morning' ? (own ? 'g_open' : 'g_start') : g.phase !== 'noon' ? null : st.guest ? 'g_accept' : done ? 'g_shelve' : g.hands > 0 || workable(g).some((i) => i.step) ? (workable(g).length ? 'g_work' : null) : 'g_close';
  return k && <p className="guide" key={k}><i />{t(k)}</p>;
}
/** 店を見渡しているときの、時を進める札 */
export function Advance() {
  const st = useStore(), g = st.game; if (st.mode === 'sandbox') return <button type="button" className="go" onClick={() => st.open('sandbox')}>{t('another')}</button>; if (!g) return null;
  const k = ({ morning: 'toNoon', noon: 'toEvening', evening: 'toNight', night: 'toMorning' } as const)[g.phase], left = g.phase === 'noon' && (g.hands > 0 && workable(g).length > 0);
  return <div className="acts">{g.phase === 'noon' && <span className="hands"><small>{t('hands')}</small>{Array.from({ length: Math.max(g.hands, st.has('andon') ? 3 : 2) }, (_, i) => <i key={i} className={i < g.hands ? 'on' : ''} />)}</span>}{g.phase === 'morning' && g.offers.some((o) => !o.sold) && <button type="button" className={`go${g.items.some((i) => i.order === null) ? ' is-quiet' : ''}`} data-out onClick={() => st.go('market')}>{t(`out_${st.outing}`)}</button>}<button type="button" className={`go${left || (g.phase === 'morning' && g.offers.some((o) => !o.sold) && !g.items.some((i) => i.order === null)) ? ' is-quiet' : ''}`} data-next onClick={() => (g.phase === 'evening' ? st.toEvening() : g.phase === 'night' ? st.open('ledger') : st.next())}>{t(k)}</button></div>;
}
export function Back() { const st = useStore(); return <button type="button" className="back" onClick={() => (st.offer !== null ? st.look(null) : st.go('shop'))}><Icon n="back" />{t(st.view === 'market' && st.offer === null ? 'goHome' : st.view === 'shelf' ? 'toWork' : 'back')}</button>; }
/** 出かける・帰る間の幕 */
export function Trip() { const st = useStore(); return <div className={`trip${st.trip ? ' is-on' : ''}`} role="status">{st.trip && <p>{t(st.trip === 'out' ? `at_${st.outing}` : st.trip === 'sale' ? 'at_sale' : 'toWork')}</p>}</div>; }

/* ---- 市 ---- */
export function MarketPanel() {
  const st = useStore(), g = st.game!, o = st.lot;
  if (!o || o.sold) return <p className="guide"><i />{t(`at_${st.outing}`)}　{t('g_market')}</p>;
  const f = FORMS[o.form];
  return (
    <aside className="panel lot">
      <h2>{say(f.label)}</h2><p>{say(f.note)}</p>
      <dl><div><dt>{t('price')}</dt><dd>{yen(o.price)}</dd></div><div><dt>{t('estTrue')}</dt><dd>{yen(Math.round((f.value * (o.found ? 1.55 : 1)) / 50) * 50)}</dd></div></dl>
      <p className={`mark${o.found ? ' on' : ''}`}>{o.found ? <><b>{t('found')}</b>{say(f.mark)}</> : !o.seen.length && <small>{t('marketNote')}</small>}</p>
      {o.seen.includes('origin') && <div className="sign"><p>{say(signOf(f.kind, 'origin', o.truth))}</p>{o.talk ? <small>{t('haggled')}</small> : <><small>{t('haggle')}</small><div className="picks3"><button type="button" data-claim="copy" onClick={() => st.send({ c: 'haggle', offer: o.id, claim: 'copy' })}>{t('sayCopy')}</button><button type="button" data-claim="fake" onClick={() => st.send({ c: 'haggle', offer: o.id, claim: 'fake' })}>{t('sayFake')}</button></div></>}</div>}
      <div className="row"><button type="button" className={`tool-wide${st.loupe ? ' on' : ''}`} aria-pressed={st.loupe} onClick={() => st.toggleLoupe()}><Icon n="loupe" />{t(st.loupe ? 'loupeOff' : 'loupeOn')}<kbd>L</kbd></button><button type="button" className="go" disabled={g.yen < o.price} onClick={() => { if (st.send({ c: 'buy', offer: o.id })) st.look(null); }}>{t('buy')}</button></div>
    </aside>
  );
}

/* ---- 作業台 ---- */
const hintOf = (s: StepId) => t(s === 'haku' && store.finish === 'scar' ? 'h_haku2' : (`h_${s}` as Key));
/** 手応えの言葉。工程ごとに言い方が違う */
const feelOf = (f: Feel, s: StepId): string => f === 'clean' ? t(WASH.has(s) ? 'feelClean' : s === 'togi' ? 'feelFlat' : s === 'press' ? 'feelSmooth' : s === 'maki' || s === 'haku' ? 'feelGilt' : 'feelLaid') : f === 'off' ? t(s === 'togi' ? 'offTogi' : s === 'maki' ? 'offMaki' : s === 'haku' ? 'offHaku' : 'offLine') : f === 'dry' ? t(s === 'lining' ? 'dryPaste' : s === 'tea' ? 'dryTea' : 'dryUrushi') : f === 'fast' ? t('feelFast') : f === 'loose' ? t('feelLoose') : t('feelStuck');
export function BenchHud() {
  const st = useStore(), it = st.item, ses = st.session, now = ses?.now ?? null; useSettings();
  useEffect(() => { const f = (e: KeyboardEvent) => { if (store.modal || !store.session?.now) return; if (e.key.toLowerCase() === 'n' && store.item) { store.open('notes'); return; } const n = Number(e.key), ts = TOOLS[store.session.now]; if (n >= 1 && n <= ts.length) store.hold(ts[n - 1]!); if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && store.meter.p >= 0.9 && !store.choosing) store.advance(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  if (!it) return null; const steps = STEPS[kindOf(it.form)], p = Math.round(st.meter.p * 100), o = st.order;
  return (
    <>
      <aside className="piece"><h2>{say(FORMS[it.form].label)}</h2>{o && <p>{say(CLIENTS[o.client].name)}　{t('due').replace('{n}', dateOf(o.due, false))}</p>}
        <ol>{steps.map((s, i) => <li key={s} className={i < it.step ? 'done' : i === it.step ? 'on' : ''}><i>{i < it.step && <Icon n="check" />}</i>{say(STEP_NAME[s])}</li>)}</ol></aside>
      {now && !st.choosing && !it.result && (
        <div className="work">
          <p className="hint" key={now + (st.feel ?? '')} data-feel={st.feel ?? undefined}>{st.feel ? feelOf(st.feel, now) : (WASH.has(now) || now === 'press' || now === 'coat' || now === 'tea') && p >= 90 && p < 100 ? t('feelLeft') : hintOf(now)}</p>
          <div className="tray">
            {TOOLS[now].map((id, i) => <button type="button" key={id} className={st.tool === id && !st.loupe ? 'on' : ''} aria-pressed={st.tool === id && !st.loupe} data-tool={id} onClick={() => st.hold(id)}><Icon n={id} /><span>{t(toolKey(id, now))}</span><kbd>{i + 1}</kbd></button>)}
            {TOOLS[now].length > 0 && <hr />}
            <button type="button" className={st.loupe ? 'on' : ''} aria-pressed={st.loupe} data-tool="loupe" onClick={() => st.toggleLoupe()}><Icon n="loupe" /><span>{t('loupe')}</span><kbd>L</kbd></button>
            <button type="button" data-tool="notes" onClick={() => st.open('notes')}><Icon n="ledger" /><span>{t('notes')}<small className="count">{it.seen.length}/3</small></span><kbd>N</kbd></button>
            {CARRY[now] && <div className="ink" role="meter" aria-label={t('ink')} aria-valuenow={Math.round(st.meter.ink * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ height: `${Math.round(st.meter.ink * 100)}%` }} /><span>{t('ink')}</span></div>}
            <div className={`gauge${p >= 99 ? ' is-full' : ''}`}><div className="gauge-bar" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={say(STEP_NAME[now])}><i style={{ width: `${p}%` }} /></div><b>{p}<small>%</small></b></div>
            <button type="button" className={`go${p >= 90 ? '' : ' is-quiet'}`} data-step disabled={p < 50} onClick={() => st.advance()}>{t(it.step === steps.length - 1 ? 'finish' : 'next')}</button>
          </div>
          <p className="warns">{st.meter.spill > 0.18 && <span>{t('spill')} {Math.round(Math.min(1, st.meter.spill) * 100)}%</span>}{st.meter.worn > 6 && <span>{t('wearing')} {Math.round(st.meter.worn)}%</span>}</p>
        </div>
      )}
      {st.choosing && <div className="choose"><h3>{t('chooseFinish')}</h3><div>{st.finishes.map((f) => <button type="button" key={f} data-finish={f} onClick={() => st.choose(f)}><i className={`swatch sw-${f}`} /><b>{say(FINISH_NAME[f])}</b><small>{say(FINISH_NOTE[f])}</small>{o && !o.story && o.want === f && st.knows(o.client) ? <em>{t('wish')}</em> : !o && FORMS[it.form].suits === f ? <em>{t('suits')}</em> : null}</button>)}</div><div className="choose-more"><button type="button" className="plain" data-tool="notes" onClick={() => st.open('notes')}><Icon n="ledger" />{t('notes')} {it.seen.length}/3</button>{o && <button type="button" className="plain" disabled={!it.seen.length} title={t('leaveNote')} onClick={() => st.giveBack()}>{t('leave')}</button>}</div></div>}
    </>
  );
}

/* ---- 棚 ---- */
export function ShelfPanel() {
  const st = useStore(), g = st.game!, shown = onShelf(g), stock = g.items.filter((i) => i.result && !i.shelf && i.order === null), full = shown.length >= shelfSize(g), sel = [...shown, ...stock].find((i) => i.id === st.chosen);
  return (
    <aside className="panel shelf-panel">
      <h2>{t('shelfHead')}<small>{shown.length} / {shelfSize(g)}</small></h2>
      {!shown.length && !stock.length && <p>{t('shelfNone')}</p>}
      <ul className="goods">{shown.map((i) => <Good key={i.id} i={i} on={sel === i} />)}</ul>
      {stock.length > 0 && <><h3>{t('stock')}</h3><ul className="goods">{stock.map((i) => <Good key={i.id} i={i} on={sel === i} />)}</ul></>}
      {sel && <div className="tiers">{(Object.keys(TIERS) as Tier[]).map((k) => <button type="button" key={k} data-tier={k} className={sel.shelf?.tier === k ? 'on' : ''} disabled={!sel.shelf && full} onClick={() => { if (st.send({ c: 'shelve', item: sel.id, tier: k })) sfx.peg(); }}><b>{say(TIERS[k].label)}</b><span>{yen(priceOf(sel, k))}</span><small>{t('odds')} {Math.round(saleOdds(g, sel, k) * 100)}%</small></button>)}
        {sel.shelf && <button type="button" className="plain" onClick={() => st.send({ c: 'unshelve', item: sel.id })}>{t('take')}</button>}{!sel.shelf && full && <p>{t('full')}</p>}</div>}
    </aside>
  );
}
function Good({ i, on }: { i: Item; on: boolean }) { const st = useStore(); return <li><button type="button" className={on ? 'on' : ''} onClick={() => { st.chosen = on ? null : i.id; sfx.tap(); st.poke(); }}><Seal g={i.result!.grade} /><span>{say(titleOf(i))}<small>{say(FINISH_NAME[i.result!.finish])}{i.found && `・${t('found')}`}</small></span><b>{i.shelf ? yen(priceOf(i, i.shelf.tier)) : ''}</b></button></li>; }

export function LangButton() { const { lang } = useSettings(); return <button type="button" className="lang" aria-label="Language" onClick={() => { setSettings({ lang: lang === 'ja' ? 'en' : 'ja' }); sfx.tap(); }}><span className={lang === 'ja' ? 'on' : ''}>日本語</span><span className={lang === 'en' ? 'on' : ''}>English</span></button>; }
export function Toasts() { const st = useStore(); return <div className="toasts" role="status">{st.toasts.map((x) => <p key={x.id} className={`is-${x.tone}`}>{x.text}</p>)}</div>; }
/** 開いている窓の大きさが変わっても、文字の大きさだけは守る */
