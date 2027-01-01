/** 紙の窓。依頼・鑑定書・夕方の客・大福帳・稽古場・設定 */
import { useState } from 'react';
import { FRAIL, HEIR, backOf, isHeir, plightOf, type Grace, beforeOf, caseOf, CLIENTS, FINISH_NAME, FLAW_NAME, FORMS, FORM_IDS, GOODS, HOME, howOf, inTime, loreOf, daysToDry, furoSize, inFuro, needOf, planned, restKind, stepsOf, testOf, KIND_NAME, LAST_DAY, READS, ROWS, ROW_NAME, UPGRADES, UPGRADE_IDS, dueTonight, owedOf, payOf, VOWS, type Vow, kindOf, onShelf, orderOf, readName, shelfSize, signOf, dayOf, titleOf, workable, INTRO, type ClientId, type Keep, type Kind, type L, type Order, type Row, type Way } from '../engine';
import { Bar, Icon, Seal, Sheet } from './bits';
import { LangButton, OldChoice, stepName } from './Hud';
import { dateOf, say, t, yen, tDays } from './i18n';
import { Account, Advice, Axes, GracePick, HeirAsk, HeirFate, graced, Estimate, HandNotes, Haggle, Opening } from './Stakes';
import { setSettings, useSettings, type Settings } from './settings';
import { sfx } from './sound';
import { store, useStore } from './store';

export function Dialogs() {
  const st = useStore();
  switch (st.modal) {
    case 'settings': return <Options />; case 'pick': return <Pick />; case 'cert': return st.item?.result ? <Cert /> : null; case 'guest': return st.guest ? <Guest key={st.guest.id} /> : <Nobody />;
    case 'evening': return st.game ? <Evening /> : null; case 'ledger': return st.game ? <Ledger /> : null; case 'kura': return st.game ? <Kura /> : null; case 'notes': return st.item ? <Notes /> : null; case 'thanks': return st.thanks ? <Thanks /> : null; case 'heir': return st.game ? <HeirAsk Frame={Sheet} /> : null; case 'letter': return st.letter ? <Letter /> : null; case 'yoiyama': return st.pages.length ? <Yoiyama key={st.page} /> : null; case 'sandbox': return <Sandbox />; case 'wipe': return <Wipe />; case 'early': return st.early && st.game ? <Early /> : null; default: return null;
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
        <div><span>{t('hold')}</span>{seg('hold', [['press', t('press')], ['toggle', t('toggle')]])}</div>
        <div><span>{t('textSize')}</span>{seg('text', [[1, t('normal')], [1.15, t('large')]])}</div>
        <Axes />{document.fullscreenEnabled && <div><span>{t('fullscreen')}</span><div className="seg"><button type="button" onClick={() => { void document.documentElement.requestFullscreen().catch(() => undefined); }}>{t('on')}</button><button type="button" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); }}>{t('off')}</button></div></div>}
      </div>
      <HandNotes />
      {st.mode !== 'title' && <footer className="between"><small>{st.mode === 'play' ? t('saved') : ''}</small><button type="button" className="plain" onClick={() => st.toTitle()}>{t('toTitle')}</button></footer>}
    </Sheet>
  );
}

function Pick() {
  const st = useStore(), g = st.game, all = g ? workable(g) : [], list = all.filter((i) => i.dry === null), wet = all.filter((i) => i.dry !== null), done = g ? g.items.filter((i) => i.result && !i.shelf) : [];
  return (
    <Sheet title={t('benchHead')} close={shut}>
      {!all.length && !done.length && <p className="lead">{t('benchNone')}</p>}
      <ul className="picks">{list.map((i) => { const o = orderOf(g!, i.order), dots = stepsOf(i); return <li key={i.id}><button type="button" data-pick={i.id} onClick={() => void st.work(i)}><span><b>{say(titleOf(i))}</b><small>{o ? `${t('order')}・${say(CLIENTS[o.client].name)}・${t('due').replace('{n}', dateOf(o.due))}${i.home ? `・${t(`b_${i.worn ?? 'use'}`)}` : ''}` : i.cost ? t('own') : t('leftNote')}</small></span><span className="dots">{dots.map((d) => <i key={d.step} className={d.done ? 'on' : ''} />)}</span><em>{t(i.step || i.mask ? 'continueIt' : 'bench2')}</em></button></li>; })}</ul>
      {wet.length > 0 && <><h3>{t('restHead')}<small>{t('furo')} {inFuro(g!).length}/{furoSize(g!)}</small></h3><ul className="picks">{wet.map((i) => { const o = orderOf(g!, i.order), n = daysToDry(i, g!.day), late = !!o && g!.day + n > o.due; return <li key={i.id}><button type="button" data-wet={i.id} onClick={() => void st.work(i)}><span><b>{say(titleOf(i))}</b><small className={late ? 'late' : ''}>{tDays(restKind(i.form) === 'urushi' ? 'dryUr' : 'dryPa', n)}{o && `・${t('due').replace('{n}', dateOf(o.due))}`}</small></span><em>{t('earlyGo')}</em></button></li>; })}</ul><p className="quiet">{t('wetRain')}</p></>}
      {done.length > 0 && <><h3>{t('ready2')}</h3><ul className="picks">{done.map((i) => <li key={i.id}><button type="button" onClick={() => { st.item = i; st.session = null; if (i.order === null && !isHeir(i)) st.toShelf(); else st.open('cert'); }}><Seal g={i.result!.grade} /><span><b>{say(titleOf(i))}</b><small>{say(FINISH_NAME[i.result!.finish])}</small></span><em>{t(isHeir(i) ? 'heirHead' : i.order === null ? 'toShelf' : 'deliver')}</em></button></li>)}</ul></>}
    </Sheet>
  );
}

/** 乾く前に手を付けるか。継ぎが甘くなることと、期日を並べて見せる */
function Early() {
  const st = useStore(), g = st.game!, i = st.early!, o = orderOf(g, i.order), n = daysToDry(i, g.day), stop = () => { st.early = null; st.open(null); };
  return <Sheet title={t('earlyHead')} sub={say(titleOf(i))} close={stop}><p className="lead">{tDays(restKind(i.form) === 'urushi' ? 'dryUr' : 'dryPa', n)}</p><p>{t('earlyNote')}</p>{o && g.day + n > o.due && <p className="late">{t('earlyLate')}　{t('due').replace('{n}', dateOf(o.due))}</p>}<footer><button type="button" className="plain" data-early onClick={() => st.hurry()}>{t('earlyGo')}</button><button type="button" className="go" data-wait onClick={stop}>{t('earlyWait')}</button></footer></Sheet>;
}
function Cert() {
  const [grace, setGrace] = useState<Grace>('full'), st = useStore(), i = st.item!, r = i.result!, o = st.order, shelf = st.game && onShelf(st.game).length >= shelfSize(st.game), plight = o && !i.home ? plightOf(o.story) : undefined, heir = st.mode === 'play' && isHeir(i), full = o && st.game ? payOf(st.game, o, i) : 0;
  return (
    <Sheet title={t('cert')} tone="cert">
      <Seal g={r.grade} big /><h3 className="name">{say(titleOf(i))}</h3><p className="lead">{say(FINISH_NAME[r.finish])}{i.found && <>　{t('found')}：{say(FORMS[i.form].mark)}</>}</p>
      <div className="axes"><Bar label={t('clean')} v={r.clean} /><Bar label={t('precise')} v={r.precise} /><Bar label={t('patina')} v={r.patina} />{r.insight !== null && <Bar label={t('insight')} v={r.insight} />}<Bar label={t('taste')} v={r.taste} note={o ? say(CLIENTS[o.client].name) : undefined} /></div>
      <p className="total"><small>{t(o ? 'fee' : 'worth')}{o && !i.home && o.vow !== 'usual' && `・${say(VOWS[o.vow].label)}`}</small><b data-total>{yen(o && st.game ? graced(full, plight ? grace : 'full') : r.value)}</b></p>
      {plight && <GracePick why={plight.why} full={full} at={grace} set={setGrace} />}
      {heir && <HeirFate value={r.value} />}
      {r.flaws.length > 0 && <div className="flaws"><h3>{t('flawsHead')}</h3><ul>{r.flaws.map((f) => <li key={f}>{say(FLAW_NAME[f])}</li>)}</ul></div>}
      <button type="button" className="versus" data-versus onClick={() => st.shoot(i, true)}>{t('versusOn')}</button>
      <footer><button type="button" className="plain" onClick={() => st.shoot(i)}><Icon n="camera" />{t('shootIt')}</button>{st.mode === 'sandbox' ? <><button type="button" className="plain" onClick={() => st.try(i.form)}>{t('again')}</button><button type="button" className="go" onClick={() => st.putDown()}>{t('another')}</button></> : heir ? <button type="button" className="plain" onClick={() => st.putDown()}>{t('later')}</button> : o ? <><button type="button" className="plain" onClick={() => st.putDown()}>{t('later')}</button><button type="button" className="go" data-deliver onClick={() => st.deliver(plight ? grace : 'full')}>{t('deliver')}</button></> : <><button type="button" className="plain" onClick={() => st.putDown()}>{t('later')}</button><button type="button" className="go" data-shelve disabled={!!shelf} onClick={() => { st.chosen = i.id; const id = i.id; st.toShelf(); st.chosen = id; st.poke(); }}>{t('toShelf')}</button></>}</footer>
    </Sheet>
  );
}

/** 客が話したこと。物語の依頼は、尋ねた分だけ増える */
const linesOf = (o: Order, form: Parameters<typeof kindOf>[0], keeps: Keep[]): L[] => (o.story ? [...caseOf(keeps, o.story).open] : [CLIENTS[o.client].ask[kindOf(form)]!]);
/** 松居家を引き合わせた人。いちばん縁の深い客 */
const introducer = (bond: Partial<Record<ClientId, number>>) => (Object.keys(INTRO) as ClientId[]).sort((a, b) => (bond[b] ?? 0) - (bond[a] ?? 0))[0]!;
function Guest() {
  const st = useStore(), o = st.guest!, c = CLIENTS[o.client], g = st.game!, i = g.items.find((x) => x.id === o.item)!, story = o.story ? caseOf(g.keeps, o.story) : null, past = o.story ? beforeOf(g.keeps, o.story) : null, left = 2 - o.asked.length, [vow, setVow] = useState<Vow>(g.day > 1 ? 'safe' : 'usual'), [rush, setRush] = useState(false);
  const say2 = (yes: boolean) => { if (!st.send({ c: 'answer', order: o.id, yes, vow, rush })) return; st.view = st.guest ? 'counter' : 'shop'; st.open(st.guest ? 'guest' : null); if (yes) sfx.peg(); };
  if (o.back !== null) return <Returned key={o.id} />;
  return (
    <Sheet key={o.id} title={say(c.name)} sub={say(c.role)} close={() => st.go('shop')} tone="talk">
      {o.story === 'byobu' && <p className="aside">{say(INTRO[introducer(g.bond)]!)}</p>}
      {past && <p className="aside since">{t('since').replace('{p}', say(titleOf({ form: past.case.form, name: past.case.name }))).replace('{w}', wayName(past.way))}</p>}
      {linesOf(o, i.form, g.keeps).map((l, k) => <blockquote key={k}>{say(l)}</blockquote>)}
      {story && <div className="asks">{o.asked.map((q) => <div key={q} className="asked"><p>{say(story.asks[q]!.q)}</p><blockquote>{say(story.asks[q]!.a)}</blockquote></div>)}
        {left > 0 ? <><h3>{t('askThem').replace('{n}', String(left))}</h3>{story.asks.map((q, k) => !o.asked.includes(k) && <button type="button" key={k} data-ask={k} onClick={() => { if (st.send({ c: 'ask', order: o.id, q: k })) sfx.tap(); }}>{say(q.q)}</button>)}</> : <p className="quiet">{t('askDone')}</p>}</div>}
      <dl className="facts"><div><dt>{t('order')}</dt><dd>{say(titleOf(i))}</dd></div>{!story && st.knows(o.client) && <div><dt>{t('known')}</dt><dd><i className={`swatch sw-${o.want}`} />{say(FINISH_NAME[o.want])}・{t(c.weigh)}</dd></div>}{g.day > 1 && <div><dt>{t('build')}</dt><dd className={`build-${i.frail}`}>{say(FRAIL[i.frail].label)}<small>{say(FRAIL[i.frail].note)}</small></dd></div>}<div><dt>{t('fee')}</dt><dd>{yen(o.fee)}</dd></div><div><dt>{t('until')}</dt><dd>{t('due').replace('{n}', dateOf(o.due - (rush ? 1 : 0)))}</dd></div></dl>
      {g.day > 1 && <Estimate o={o} i={i} vow={vow} rush={rush} set={(v, r) => { setVow(v); setRush(r); }} />}
      <footer><button type="button" className="plain" onClick={() => say2(false)}>{t('decline')}</button><button type="button" className="go" data-accept onClick={() => say2(true)}>{t('accept')}</button></footer>
    </Sheet>
  );
}
/** 納めた品が、使われた姿で帰ってきた。手入れするか、そのまま返すかを決める */
function Returned() {
  const st = useStore(), o = st.guest!, c = CLIENTS[o.client], i = st.game!.items.find((x) => x.id === o.item)!, w = i.worn ?? 'use';
  return (
    <Sheet title={say(c.name)} sub={t('backSub')} close={() => st.go('shop')} tone="talk">
      <blockquote>{say(HOME[o.client][w])}</blockquote>
      <dl className="facts"><div><dt>{t('subject')}</dt><dd>{say(titleOf(i))}</dd></div><div><dt>{t('state')}</dt><dd>{t(`b_${w}`)}</dd></div>{w !== 'use' && <div><dt>{t('until')}</dt><dd>{t('due').replace('{n}', dateOf(o.due))}</dd></div>}</dl>
      <button type="button" className="versus" data-look onClick={() => st.shoot(i, false, 'counter')}>{t('b_look')}</button>
      <footer>{w === 'use' ? <button type="button" className="go" data-greet="leave" onClick={() => st.greet('leave')}>{t('b_see')}</button> : <><button type="button" className="plain" data-greet="leave" onClick={() => st.greet('leave')}>{t(w === 'tarnish' ? 'b_asis' : 'b_leave')}</button><button type="button" className={w === 'tarnish' ? 'plain' : 'go'} data-greet="care" onClick={() => st.greet('care')}>{t(w === 'tarnish' ? 'b_shine' : 'b_care')}</button></>}</footer>
    </Sheet>
  );
}
/** その読みが、手順をどう変えるか */
function Adds({ r }: { r: Row }) {
  const i = useStore().item!, k = kindOf(i.form), v = i.read[r]; if (!v || r === 'origin' || v === 'true' || v === 'copy' || v === 'fake') return null; const s = needOf(k, v); if (!s) return <small className="adds">{t('addsNot')}</small>;
  if (r === 'past' && v === 'urushi' && !i.did.includes(s) && inTime(i, s)) return <><small className="adds">{t('oldHead')}</small><OldChoice /></>;
  return <small className={`adds${i.did.includes(s) ? '' : inTime(i, s) ? ' on' : ' late'}`}>{t(i.did.includes(s) ? 'addsDone' : planned(i).includes(s) && inTime(i, s) ? 'adds' : 'addsLate').replace('{s}', stepName(s, k))}</small>;
}
/** 見立て帳。ルーペで見た跡と、試した応えを突き合わせ、三つの行に自分の読みを書く */
function Notes() {
  const st = useStore(), i = st.item!, k = kindOf(i.form), o = st.order, keeps = st.game?.keeps ?? [], open = !i.result;
  return (
    <Sheet title={t('notes')} sub={say(titleOf(i))} close={shut} wide tone="notes">
      <p className="quiet">{t('pairNote')}</p>
      <div className="trio">
        {ROWS.map((r) => { const eye = i.seen.includes(r), hand = i.tried.includes(r), on = eye || hand; return <div key={r} className={`read${on ? ' on' : ''}`}><h3>{say(ROW_NAME[r])}</h3>
          <dl className="proof"><div className={eye ? 'on' : ''}><dt>{t('eye')}</dt><dd>{eye ? say(signOf(k, r, i.truth, i.seed)) : t('notSeen')}</dd></div><div className={hand ? 'on' : ''}><dt>{t('hand2')}</dt><dd>{hand ? say(testOf(k, r, i.truth, i.seed)) : open ? <button type="button" className="plain" data-test={r} onClick={() => st.test(r)}>{say(howOf(k, r))}</button> : t('testNo')}</dd></div></dl>
          {on && <details><summary>{t('loreHead')}</summary><p>{say(loreOf(k, r))}</p></details>}{on && <div className="picks3">{READS[r].map((v) => <button type="button" key={v} data-read={`${r}:${v}`} className={i.read[r] === v ? 'on' : ''} aria-pressed={i.read[r] === v} disabled={!open} onClick={() => st.read(r, v)}>{say(readName(k, v))}</button>)}</div>}{on && open && <Adds r={r} />}</div>; })}
      </div>
      {o && <section className="heard"><h3>{t('heard')}　{say(CLIENTS[o.client].name)}</h3>{linesOf(o, i.form, keeps).map((l, n) => <blockquote key={n}>{say(l)}</blockquote>)}{o.story && o.asked.map((q) => <div key={q} className="asked"><p>{say(caseOf(keeps, o.story!).asks[q]!.q)}</p><blockquote>{say(caseOf(keeps, o.story!).asks[q]!.a)}</blockquote></div>)}</section>}
      {o && open && !i.home && <footer className="between"><small>{t(i.seen.length || i.tried.length ? 'leaveNote' : 'leaveNo')}</small><button type="button" className="plain" data-leave disabled={!i.seen.length && !i.tried.length} onClick={() => st.giveBack()}>{t('leave')}</button></footer>}
    </Sheet>
  );
}
export const wayName = (w: Way) => (w === 'leave' ? t('leave') : say(FINISH_NAME[w]));
function Thanks() {
  const st = useStore(), x = st.thanks!, c = CLIENTS[x.client];
  return (
    <Sheet title={say(c.name)} sub={say(c.role)} tone="talk">
      <blockquote>{say(x.line)}</blockquote>
      {x.grace && <blockquote className="grace-line">{say(x.grace)}</blockquote>}
      {x.secret && <div className="secret"><p>{t('readTrue')}</p><blockquote>{say(x.secret)}</blockquote></div>}
      <dl className="facts">{x.heir !== undefined && <><div><dt>{t('worth')}</dt><dd>+{yen(x.heir)}</dd></div><div><dt>{t('heirRest')}</dt><dd>−{yen(HEIR.rest)}</dd></div></>}{x.fee > 0 && <div><dt>{t('fee')}</dt><dd>+{yen(x.fee)}</dd></div>}{x.heir === undefined && <div><dt>{t('rep')}</dt><dd>{x.rep >= 0 ? '+' : '−'}{Math.abs(x.rep)}</dd></div>}</dl>
      {x.bond !== 0 && x.heir === undefined && <p className={`bond${x.bond > 0 ? '' : ' down'}`}>{t(x.bond > 0 ? 'bondUp' : 'bondDown')}</p>}
      <footer><button type="button" className="go" data-seeoff onClick={() => st.endThanks()}>{t('seeOff')}</button></footer>
    </Sheet>
  );
}
function Letter() {
  const st = useStore(), k = st.letter!.keep, c = caseOf(st.game!.keeps, k.story), who = CLIENTS[c.client], post = backOf(k.story, k.grace)?.post;
  return <Sheet title={`${say(who.name)}`} sub={t('letter')} tone="talk letter"><blockquote>{say((c.ends[k.way] ?? c.other).after)}</blockquote>{post && <blockquote className="grace-line">{say(post)}</blockquote>}<footer className="between"><small>{say(titleOf({ form: c.form, name: c.name }))}　{wayName(k.way)}</small><button type="button" className="go" data-fold onClick={() => st.readLetter()}>{t('fold')}</button></footer></Sheet>;
}
function Yoiyama() {
  const st = useStore(), p = st.pages[st.page]!;
  return <Sheet title={p.who ? say(CLIENTS[p.who].name) : t('narr')} sub={p.who ? say(CLIENTS[p.who].role) : dateOf(LAST_DAY)} tone="fest"><blockquote>{say(p.text)}</blockquote><footer><button type="button" className="go" data-turn onClick={() => st.turnPage()}>{t('turn')}</button></footer></Sheet>;
}
const Nobody = () => <Sheet title={t('goCounter')} close={() => store.go('shop')}><p className="lead">{t('noGuest')}</p></Sheet>;

function Evening() {
  const st = useStore(), g = st.game!, v = g.visits[st.visit], sold = v && g.items.find((i) => i.id === v.item);
  if (!v) return <Sheet title={t('eveHead')} tone="talk"><p className="lead">{g.visits.length ? `${t('soldN')}：${g.visits.filter((x) => x.bought).length}` : t('eveNone')}</p><footer><button type="button" className="go" data-next onClick={() => st.next()}>{t('toNight')}</button></footer></Sheet>;
  const c = CLIENTS[v.client], open = !v.bought && !v.left && v.bid !== null;
  return <Sheet key={st.visit} title={say(c.name)} sub={say(c.role)} tone="talk"><blockquote>{say(v.line)}</blockquote><p className={`deal${v.bought ? ' on' : ''}`}><span>{sold && say(titleOf(sold))}</span><b>{v.bought ? `+${yen(v.ask)}` : yen(v.ask)}</b><em>{t(v.bought ? 'bought' : v.left ? 'gone2' : open ? 'price' : 'passed')}</em></p>{open && <Haggle v={v} />}<footer><button type="button" className={open ? 'plain' : 'go'} data-visit onClick={() => st.nextVisit()}>{t(open ? 'pass2' : 'nextGuest')}</button></footer></Sheet>;
}

function Ledger() {
  const st = useStore(), g = st.game!, due = dueTonight(g), short = due && g.yen < owedOf(g, g.debt[0]!), sum = g.ledger.reduce((a, e) => a + e.yen, 0), past = g.history.slice(-7), top = Math.max(1, ...past.map((h) => h.yen));
  return (
    <Sheet title={t('ledger')} sub={t('today')} wide close={g.phase === 'night' ? undefined : shut}>
      <div className="cols">
        <section><ul className="book">{g.ledger.length ? g.ledger.map((e, i) => <li key={i}><span>{say(e.label)}</span><b className={e.yen < 0 ? 'neg' : ''}>{e.yen < 0 ? '−' : '+'}{yen(Math.abs(e.yen))}</b></li>) : <li>{t('noEntry')}</li>}</ul>
          <p className="total"><small>{t('sum')}</small><b className={sum < 0 ? 'neg' : ''}>{sum < 0 ? '−' : '+'}{yen(Math.abs(sum))}</b></p><p className="total"><small>{t('yen')}</small><b>{yen(g.yen)}</b></p>
          {past.length > 1 && <div className="trend" role="img" aria-label={past.map((h) => `${h.day}: ${yen(h.yen)}`).join(', ')}>{past.map((h) => <div key={h.day}><i style={{ height: `${Math.max(3, (h.yen / top) * 100)}%` }} /><small>{dayOf(h.day).date}</small></div>)}</div>}</section>
        <section>{g.phase === 'night' && <Advice />}<Account /><h3>{t('upgrades')}</h3><ul className="ups">{UPGRADE_IDS.map((u) => { const own = g.upgrades.includes(u), d = UPGRADES[u], hock = g.pawned.some((p) => p.upgrade === u), lack = g.debt[0] ? owedOf({ temper: g.temper, day: g.debt[0].day }, g.debt[0]) - (g.yen - d.price) : 0; return <li key={u}><button type="button" data-upgrade={u} disabled={own || hock || g.yen < d.price} onClick={() => st.send({ c: 'upgrade', id: u })}><span><b>{say(d.name)}</b><small>{say(d.note)}</small>{!own && !hock && lack > 0 && g.yen >= d.price && <small className="late" data-uplack>{t('upShort').replace('{n}', yen(lack))}</small>}</span><em>{own ? t('owned') : hock ? t('inPawn') : yen(d.price)}</em></button></li>; })}</ul></section>
      </div>
      {g.phase === 'night' && <footer className="between"><small>{g.day < LAST_DAY && tDays('until2', (dayOf(LAST_DAY).month - dayOf(g.day).month) * 30 + dayOf(LAST_DAY).date - dayOf(g.day).date)}</small><button type="button" className="go" data-next onClick={() => st.next()}>{t(short ? 'waitBtn' : due ? 'payOff' : 'toMorning')}</button></footer>}
    </Sheet>
  );
}
function Kura() {
  const st = useStore(), g = st.game!, s = g.stats;
  return (
    <Sheet title={t('kura')} sub={t('chapter')} wide tone="kura">
      <div className="cols"><section><ul className="kept">{g.keeps.map((k) => { const c = caseOf(g.keeps, k.story); return <li key={k.story}><span><b>{say(titleOf({ form: c.form, name: c.name }))}</b><small>{say(CLIENTS[c.client].name)}</small></span><em>{wayName(k.way)}</em></li>; })}{(['bought', 'sold', 'kept', 'shown'] as const).filter((k) => k === g.heir.state).map((k) => <li key={k}><span><b>{say(titleOf(HEIR))}</b><small>{t('heirHead')}</small></span><em>{t(`h_${k}`)}</em></li>)}</ul></section>
        <section><dl className="facts">{([['rep', g.rep], ['repaired', s.repaired], ['delivered', s.delivered], ['soldN', s.sold], ['sN', s.s], ['marksN', s.marks], ['backN', s.back]] as const).map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}<div><dt>{t('owe')}</dt><dd>{g.debt.length ? `${t('oweLeft')} ${yen(g.debt.reduce((a, d) => a + owedOf({ temper: g.temper, day: d.day }, d), 0))}` : t('paidAll')}</dd></div><div><dt>{t('vaultN')}</dt><dd>{g.vault.length} / {GOODS.length}</dd></div><div><dt>{t('best')}</dt><dd>{yen(s.best)}</dd></div><div><dt>{t('yen')}</dt><dd>{yen(g.yen)}</dd></div></dl></section></div>
      <footer className="between"><small>{t('kuraNote')}</small><button type="button" className="go" data-close onClick={() => st.closeJuly()}>{t('keep')}</button></footer>
    </Sheet>
  );
}

const KINDS: Kind[] = ['ceramic', 'scroll', 'lacquer', 'metal', 'screen'];
function Sandbox() {
  const st = useStore();
  return (
    <Sheet title={t('sandbox')} sub={t('sandboxNote')} wide close={() => st.toTitle()}>
      <button type="button" className="outing" data-walk onClick={() => st.go('walk')}><b>{t('walk')}</b><small>{t('walkIn')}</small></button>
      <div className="dojo">{KINDS.map((k) => <section key={k}><h3>{say(KIND_NAME[k])}</h3><ul>{FORM_IDS.filter((f) => kindOf(f) === k).map((f) => <li key={f}><button type="button" data-try={f} onClick={() => st.try(f)}><b>{say(FORMS[f].label)}</b><small>{say(FORMS[f].note)}</small></button></li>)}</ul></section>)}</div>
      <footer className="between"><small /><button type="button" className="plain" onClick={() => st.shoot(null)}><Icon n="camera" />{t('showcase')}</button></footer>
    </Sheet>
  );
}
function Wipe() { const st = useStore(), [seed] = useState(() => 1 + Math.floor(Math.random() * 1e6)), [over] = useState(() => !!st.saved()); return <Opening seed={seed} over={over} shut={shut} Frame={Sheet} />; }
