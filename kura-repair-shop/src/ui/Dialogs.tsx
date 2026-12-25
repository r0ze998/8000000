/** 紙の窓。依頼・鑑定書・夕方の客・大福帳・稽古場・設定 */
import { useState } from 'react';
import { CLIENTS, FINISH_NAME, FORMS, FORM_IDS, GOAL_REP, KIND_NAME, STEPS, UPGRADES, UPGRADE_IDS, kindOf, onShelf, orderOf, shelfSize, titleOf, workable, type Kind } from '../engine';
import { Bar, Icon, Seal, Sheet } from './bits';
import { LangButton } from './Hud';
import { say, t, yen } from './i18n';
import { setSettings, useSettings, type Settings } from './settings';
import { sfx } from './sound';
import { store, useStore } from './store';

export function Dialogs() {
  const st = useStore();
  switch (st.modal) {
    case 'settings': return <Options />; case 'pick': return <Pick />; case 'cert': return st.item?.result ? <Cert /> : null; case 'guest': return st.guest ? <Guest /> : <Nobody />;
    case 'evening': return st.game ? <Evening /> : null; case 'ledger': return st.game ? <Ledger /> : null; case 'kura': return st.game ? <Kura /> : null; case 'sandbox': return <Sandbox />; case 'wipe': return <Wipe />; default: return null;
  }
}
const shut = () => store.open(null);

function Options() {
  const s = useSettings(), st = useStore(), set = (p: Partial<Settings>) => { setSettings(p); sfx.tap(); };
  const seg = <K extends keyof Settings>(k: K, opts: readonly (readonly [Settings[K], string])[]) => <div className="seg">{opts.map(([v, l]) => <button type="button" key={String(v)} className={s[k] === v ? 'on' : ''} aria-pressed={s[k] === v} onClick={() => set({ [k]: v } as Partial<Settings>)}>{l}</button>)}</div>;
  return (
    <Sheet title={t('options')} close={shut}>
      <div className="form">
        <label><span>{t('lang')}</span><LangButton /></label>
        <label><span>{t('sfx')}</span><input type="range" min={0} max={1} step={0.05} value={s.sfx} onChange={(e) => setSettings({ sfx: Number(e.target.value) })} onPointerUp={() => sfx.snap()} /></label>
        <label><span>{t('ambient')}</span><input type="range" min={0} max={1} step={0.05} value={s.ambient} onChange={(e) => setSettings({ ambient: Number(e.target.value) })} /></label>
        <div><span>{t('ambientOn')}</span>{seg('ambientOn', [[true, t('on')], [false, t('off')]])}</div>
        <div><span>{t('quality')}</span>{seg('quality', [['high', t('high')], ['medium', t('medium')], ['low', t('low')]])}</div>
        <div><span>{t('motion')}</span>{seg('motion', [[true, t('on')], [false, t('off')]])}</div>
        <div><span>{t('textSize')}</span>{seg('text', [[1, t('normal')], [1.15, t('large')]])}</div>
        {document.fullscreenEnabled && <div><span>{t('fullscreen')}</span><div className="seg"><button type="button" onClick={() => { void document.documentElement.requestFullscreen().catch(() => undefined); }}>{t('on')}</button><button type="button" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); }}>{t('off')}</button></div></div>}
      </div>
      {st.mode !== 'title' && <footer className="between"><small>{st.mode === 'play' ? t('saved') : ''}</small><button type="button" className="plain" onClick={() => st.toTitle()}>{t('toTitle')}</button></footer>}
    </Sheet>
  );
}

function Pick() {
  const st = useStore(), g = st.game, list = g ? workable(g) : [], done = g ? g.items.filter((i) => i.result && !i.shelf) : [];
  return (
    <Sheet title={t('benchHead')} close={shut}>
      {!list.length && !done.length && <p className="lead">{t('benchNone')}</p>}
      <ul className="picks">{list.map((i) => { const o = orderOf(g!, i.order), n = STEPS[kindOf(i.form)].length; return <li key={i.id}><button type="button" data-pick={i.id} onClick={() => void st.work(i)}><span><b>{say(titleOf(i))}</b><small>{o ? `${t('order')}・${say(CLIENTS[o.client].name)}・${say(FINISH_NAME[o.want])}・${o.due}${t('due')}` : t('own')}</small></span><span className="dots">{Array.from({ length: n }, (_, k) => <i key={k} className={k < i.step ? 'on' : ''} />)}</span><em>{t(i.step || i.mask ? 'continueIt' : 'bench2')}</em></button></li>; })}</ul>
      {done.length > 0 && <><h3>{t('ready2')}</h3><ul className="picks">{done.map((i) => <li key={i.id}><button type="button" onClick={() => { st.item = i; st.session = null; if (i.order === null) st.toShelf(); else st.open('cert'); }}><Seal g={i.result!.grade} /><span><b>{say(titleOf(i))}</b><small>{say(FINISH_NAME[i.result!.finish])}</small></span><em>{t(i.order === null ? 'toShelf' : 'deliver')}</em></button></li>)}</ul></>}
    </Sheet>
  );
}

function Cert() {
  const st = useStore(), i = st.item!, r = i.result!, o = st.order, shelf = st.game && onShelf(st.game).length >= shelfSize(st.game);
  return (
    <Sheet title={t('cert')} tone="cert">
      <Seal g={r.grade} big /><h3 className="name">{say(titleOf(i))}</h3><p className="lead">{say(FINISH_NAME[r.finish])}{i.found && <>　{t('found')}：{say(FORMS[i.form].mark)}</>}</p>
      <div className="axes"><Bar label={t('clean')} v={r.clean} /><Bar label={t('precise')} v={r.precise} /><Bar label={t('patina')} v={r.patina} /><Bar label={t('taste')} v={r.taste} note={o ? say(CLIENTS[o.client].name) : undefined} /></div>
      {o && <blockquote>{say(r.grade === 'S' || r.grade === 'A' ? CLIENTS[o.client].thanks : CLIENTS[o.client].meh)}<cite>{say(CLIENTS[o.client].name)}</cite></blockquote>}
      <p className="total"><small>{t(o ? 'fee' : 'worth')}</small><b>{yen(o ? Math.round((o.fee * (r.grade === 'S' ? 1.4 : r.grade === 'A' ? 1.1 : r.grade === 'B' ? 0.85 : 0.5)) / 100) * 100 : r.value)}</b></p>
      <footer><button type="button" className="plain" onClick={() => st.shoot(i)}><Icon n="camera" />{t('shootIt')}</button>{st.mode === 'sandbox' ? <><button type="button" className="plain" onClick={() => st.try(i.form)}>{t('again')}</button><button type="button" className="go" onClick={() => st.putDown()}>{t('another')}</button></> : o ? <><button type="button" className="plain" onClick={() => st.putDown()}>{t('later')}</button><button type="button" className="go" data-deliver onClick={() => st.deliver()}>{t('deliver')}</button></> : <><button type="button" className="plain" onClick={() => st.putDown()}>{t('later')}</button><button type="button" className="go" data-shelve disabled={!!shelf} onClick={() => { st.chosen = i.id; const id = i.id; st.toShelf(); st.chosen = id; st.poke(); }}>{t('toShelf')}</button></>}</footer>
    </Sheet>
  );
}

function Guest() {
  const st = useStore(), o = st.guest!, c = CLIENTS[o.client], i = st.game!.items.find((x) => x.id === o.item)!;
  const say2 = (yes: boolean) => { if (!st.send({ c: 'answer', order: o.id, yes })) return; st.view = st.guest ? 'counter' : 'shop'; st.open(st.guest ? 'guest' : null); if (yes) sfx.peg(); };
  return (
    <Sheet title={say(c.name)} sub={say(c.role)} close={() => st.go('shop')} tone="talk">
      <blockquote>{say(c.ask)}</blockquote>
      <dl className="facts"><div><dt>{t('order')}</dt><dd>{say(titleOf(i))}</dd></div><div><dt>{t('wantsFinish')}</dt><dd><i className={`swatch sw-${o.want}`} />{say(FINISH_NAME[o.want])}</dd></div><div><dt>{t('valuesMost')}</dt><dd>{t(c.weigh)}</dd></div><div><dt>{t('fee')}</dt><dd>{yen(o.fee)}</dd></div><div><dt>{t('until')}</dt><dd>{o.due}{t('due')}</dd></div></dl>
      <footer><button type="button" className="plain" onClick={() => say2(false)}>{t('decline')}</button><button type="button" className="go" data-accept onClick={() => say2(true)}>{t('accept')}</button></footer>
    </Sheet>
  );
}
const Nobody = () => <Sheet title={t('goCounter')} close={() => store.go('shop')}><p className="lead">{t('noGuest')}</p></Sheet>;

function Evening() {
  const st = useStore(), g = st.game!, v = g.visits[st.visit], sold = v && g.items.find((i) => i.id === v.item);
  if (!v) return <Sheet title={t('eveHead')} tone="talk"><p className="lead">{g.visits.length ? `${t('soldN')}：${g.visits.filter((x) => x.bought).length}` : t('eveNone')}</p><footer><button type="button" className="go" data-next onClick={() => st.next()}>{t('toNight')}</button></footer></Sheet>;
  const c = CLIENTS[v.client];
  return <Sheet key={st.visit} title={say(c.name)} sub={say(c.role)} tone="talk"><blockquote>{say(v.line)}</blockquote><p className={`deal${v.bought ? ' on' : ''}`}><span>{sold && say(titleOf(sold))}</span><b>{v.bought ? `+${yen(v.ask)}` : yen(v.ask)}</b><em>{t(v.bought ? 'bought' : 'passed')}</em></p><footer><button type="button" className="go" data-visit onClick={() => st.nextVisit()}>{t('nextGuest')}</button></footer></Sheet>;
}

function Ledger() {
  const st = useStore(), g = st.game!, sum = g.ledger.reduce((a, e) => a + e.yen, 0), past = g.history.slice(-7), top = Math.max(1, ...past.map((h) => h.yen));
  return (
    <Sheet title={t('ledger')} sub={t('today')} wide close={g.phase === 'night' ? undefined : shut}>
      <div className="cols">
        <section><ul className="book">{g.ledger.length ? g.ledger.map((e, i) => <li key={i}><span>{say(e.label)}</span><b className={e.yen < 0 ? 'neg' : ''}>{e.yen < 0 ? '−' : '+'}{yen(Math.abs(e.yen))}</b></li>) : <li>{t('noEntry')}</li>}</ul>
          <p className="total"><small>{t('sum')}</small><b className={sum < 0 ? 'neg' : ''}>{sum < 0 ? '−' : '+'}{yen(Math.abs(sum))}</b></p><p className="total"><small>{t('yen')}</small><b>{yen(g.yen)}</b></p>
          {past.length > 1 && <div className="trend" role="img" aria-label={past.map((h) => `${h.day}: ${yen(h.yen)}`).join(', ')}>{past.map((h) => <div key={h.day}><i style={{ height: `${Math.max(3, (h.yen / top) * 100)}%` }} /><small>{h.day}</small></div>)}</div>}</section>
        <section><h3>{t('upgrades')}</h3><ul className="ups">{UPGRADE_IDS.map((u) => { const own = g.upgrades.includes(u), d = UPGRADES[u]; return <li key={u}><button type="button" data-upgrade={u} disabled={own || g.yen < d.price} onClick={() => st.send({ c: 'upgrade', id: u })}><span><b>{say(d.name)}</b><small>{say(d.note)}</small></span><em>{own ? t('owned') : yen(d.price)}</em></button></li>; })}</ul></section>
      </div>
      {g.phase === 'night' && <footer className="between"><small>{!g.opened && `${t('goal')} ${GOAL_REP}（${t('rep')} ${g.rep}）`}</small><button type="button" className="go" data-next onClick={() => st.next()}>{t('toMorning')}</button></footer>}
    </Sheet>
  );
}
function Kura() {
  const st = useStore(), g = st.game!, ok = g.rep >= GOAL_REP, s = g.stats;
  return <Sheet title={t('kura')} tone="kura"><p className="lead">{t(ok ? 'kuraOk' : 'kuraNo')}</p><dl className="facts grid">{([['rep', g.rep], ['repaired', s.repaired], ['delivered', s.delivered], ['soldN', s.sold], ['sN', s.s], ['marksN', s.marks]] as const).map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}<div><dt>{t('best')}</dt><dd>{yen(s.best)}</dd></div><div><dt>{t('yen')}</dt><dd>{yen(g.yen)}</dd></div></dl><footer><button type="button" className="go" onClick={() => { st.send({ c: 'openKura' }); st.open('ledger'); }}>{t('keep')}</button></footer></Sheet>;
}

const KINDS: Kind[] = ['ceramic', 'scroll', 'lacquer', 'metal'];
function Sandbox() {
  const st = useStore();
  return (
    <Sheet title={t('sandbox')} sub={t('sandboxNote')} wide close={() => st.toTitle()}>
      <div className="dojo">{KINDS.map((k) => <section key={k}><h3>{say(KIND_NAME[k])}</h3><ul>{FORM_IDS.filter((f) => kindOf(f) === k).map((f) => <li key={f}><button type="button" data-try={f} onClick={() => st.try(f)}><b>{say(FORMS[f].label)}</b><small>{say(FORMS[f].note)}</small></button></li>)}</ul></section>)}</div>
      <footer className="between"><small /><button type="button" className="plain" onClick={() => st.shoot(null)}><Icon n="camera" />{t('showcase')}</button></footer>
    </Sheet>
  );
}
function Wipe() { const st = useStore(), [seed] = useState(() => 1 + Math.floor(Math.random() * 1e6)); return <Sheet title={t('fresh')} close={shut}><p className="lead">{t('overwrite')}</p><footer><button type="button" className="plain" onClick={shut}>{t('no')}</button><button type="button" className="go" data-yes onClick={() => st.start(seed)}>{t('yes')}</button></footer></Sheet>; }
