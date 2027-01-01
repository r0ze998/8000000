/** 遊んでいる間の表示。3Dの邪魔をしないよう、四隅だけを使う */
import { useEffect } from 'react';
import { FRAIL, isHeir, CLIENTS, FINISH_GIVES, costOf, haggled, eyesOf, owedOf, canTag, merits, soFar, stakesOf, gradeOf, FINISH_NAME, FINISH_NOTE, FORMS, GOODS, RARE_RATE, ROWS, STEP_NAME, TIERS, VAULT_STEPS, callOf, furoSize, howOf, inFuro, daysToDry, kindOf, onShelf, planned, priceOf, shelfSize, signOf, stepsOf, testOf, titleOf, vaultRank, workable, type Item, type Kind, type StepId, type Tier } from '../engine';
import { CARRY, WASH } from '../craft/session';
import { Icon, Seal } from './bits';
import { dateOf, say, t, yen, type Key, tDays } from './i18n';
import { Coming, Odds, Stirs } from './Stakes';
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
        {g && st.mode === 'play' && <><span><small>{t('yen')}</small><b data-yen>{yen(g.yen)}</b></span><span><small>{t('rep')}</small><b>{g.rep}</b></span>{g.debt[0] && <button type="button" className="owing" data-owe title={t('owe')} onClick={() => st.open('ledger')}><small>{t('owe')}　{g.debt[0].day === g.day ? t('tonight') : dateOf(g.debt[0].day, false)}</small><b>{yen(owedOf({ temper: g.temper, day: g.debt[0].day }, g.debt[0]))}</b></button>}</>}
        <button type="button" aria-label={t('showcase')} title={t('showcase')} onClick={() => st.shoot(st.item && st.session ? st.item : null)}><Icon n="camera" /></button><button type="button" aria-label={t('options')} title={t('options')} onClick={() => st.open('settings')}><Icon n="gear" /></button>
      </div>
    </header>
  );
}
/** 次にすること。初日は一言だけ、金の印で示す */
export function Guide() {
  const st = useStore(), g = st.game; if (st.mode === 'play' && g && g.day > 1 && g.day <= 3 && g.phase === 'noon' && st.view === 'shop' && !st.modal) { const k: Key | null = g.debt[0]?.day === g.day ? 'g_due' : g.day === 2 && st.guest?.back === null ? 'g_vow' : null; if (k) return <p className="guide" key={k}><i />{t(k)}</p>; }
  if (st.mode === 'play' && g && g.day > 1 && g.phase === 'morning' && st.view === 'shop' && !st.modal) return <p className="guide koyomi"><i />{say(st.today.note)}</p>; if (st.mode !== 'play' || !g || g.day > 1 || st.modal || st.view === 'bench' || st.offer !== null) return null;
  const own = g.items.find((i) => i.order === null && i.cost > 0), left = g.items.find((i) => i.order === null && !i.cost && !i.result), done = g.items.find((i) => i.result && !i.shelf && i.order === null && !isHeir(i)), k: Key | null = g.phase === 'morning' ? (own ? 'g_open' : 'g_start') : g.phase !== 'noon' ? null : st.guest ? 'g_accept' : left ? 'g_left' : done ? 'g_shelve' : workable(g).some((i) => i.dry === null && (g.hands > 0 || i.step > 0)) ? 'g_work' : g.hands > 0 && inFuro(g).length ? 'g_wait' : 'g_close';
  return k && <p className="guide" key={k}><i />{t(k)}</p>;
}
/** 店を見渡しているときの、時を進める札 */
export function Advance() {
  const st = useStore(), g = st.game; if (st.mode === 'sandbox') return <button type="button" className="go" onClick={() => st.open('sandbox')}>{t('another')}</button>; if (!g) return null;
  const k = ({ morning: 'toNoon', noon: 'toEvening', evening: 'toNight', night: 'toMorning' } as const)[g.phase], left = g.phase === 'noon' && workable(g).some((i) => i.dry === null && (g.hands > 0 || i.step > 0)), got = g.items.some((i) => i.order === null && i.cost > 0), wet = inFuro(g), next = wet.length ? Math.min(...wet.map((i) => daysToDry(i, g.day))) : 0;
  return <div className="acts">{wet.length > 0 && (g.phase === 'noon' || g.phase === 'morning') && <button type="button" className="furo" title={t('wetRain')} data-furo onClick={() => st.go('furo')}><small>{t('furo')}</small><b>{wet.length}/{furoSize(g)}</b><small>{tDays('inDays', next)}</small></button>}{g.phase === 'noon' && <span className="hands"><small>{t('hands')}</small>{Array.from({ length: Math.max(g.hands, st.has('andon') ? 3 : 2) }, (_, i) => <i key={i} className={i < g.hands ? 'on' : ''} />)}</span>}{g.phase === 'morning' && g.offers.some((o) => !o.sold) && <button type="button" className={`go${got ? ' is-quiet' : ''}`} data-out onClick={() => st.go('market')}>{t(`out_${st.outing}`)}</button>}<button type="button" className={`go${left || (g.phase === 'morning' && g.offers.some((o) => !o.sold) && !got) ? ' is-quiet' : ''}`} data-next onClick={() => (g.phase === 'evening' ? st.toEvening() : g.phase === 'night' ? st.open('ledger') : st.next())}>{t(k)}</button></div>;
}
export function Back() { const st = useStore(); return <button type="button" className="back" onClick={() => (st.offer !== null ? st.look(null) : st.back())}><Icon n="back" />{t(st.view === 'walk' ? (st.mode === 'play' ? 'walkFrom' : 'walkHome') : st.view === 'market' && st.offer === null ? 'goHome' : st.view === 'shelf' ? 'toWork' : st.view === 'vault' && st.chosen === null ? 'fromVault' : 'back')}</button>; }
/** 出かける・帰る間の幕 */
export function Trip() { const st = useStore(); return <div className={`trip${st.trip ? ' is-on' : ''}`} role="status">{st.trip && <p>{t(st.trip === 'walk' ? 'at_walk' : st.trip === 'out' ? `at_${st.outing}` : st.trip === 'sale' ? 'at_sale' : st.trip === 'vault' ? 'vault' : 'toWork')}</p>}</div>; }

/* ---- 市 ---- */
export function MarketPanel() {
  const st = useStore(), g = st.game!, o = st.lot;
  if (!o || o.sold) return <><p className="guide"><i />{g.day === 1 && !g.items.some((i) => i.cost > 0) ? t('g_eyes') : `${t(`at_${st.outing}`)}　${t('g_market')}`}<span className="eye-left">{t('eyesLeft').replace('{n}', String(g.eyes))}</span></p>{st.outing === 'tenjin' && <button type="button" className="go stroll" data-walk onClick={() => st.go('walk')}>{t('walk')}{st.game!.walked.length > 0 && <small>{st.game!.walked.length}/6</small>}</button>}</>;
  const f = FORMS[o.form], saw = o.seen.includes('origin'), felt = o.tried.includes('origin'), lost = o.talk === 'lost', full = Math.max(g.eyes, eyesOf(g));
  return (
    <aside className="panel lot">
      <p className="eyes" data-eyes={g.eyes}><small>{t('eyes')}</small>{Array.from({ length: full }, (_, k) => <i key={k} className={k < g.eyes ? 'on' : ''} />)}<small>{t(g.eyes ? 'eyesLeft' : 'eyesOut').replace('{n}', String(g.eyes))}</small></p>
      <h2>{say(f.label)}{o.rare && <em className="rare">{t('rare')}</em>}</h2><p>{say(f.note)}{o.rare && <small className="block">{t('rareNote')}</small>}</p>
      <dl><div><dt>{t('price')}</dt><dd>{yen(o.price)}</dd></div><div><dt>{t('estTrue')}</dt><dd>{yen(Math.round((f.value * (o.found ? 1.55 : 1) * (o.rare ? RARE_RATE : 1)) / 50) * 50)}</dd></div></dl>
      <p className={`mark${o.found ? ' on' : ''}`}>{o.found ? <><b>{t('found')}</b>{say(f.mark)}</> : !o.seen.length && <small>{t('marketNote')}</small>}</p>
      <div className="sign">{saw && <p>{say(signOf(f.kind, 'origin', o.truth, o.seed))}</p>}{felt ? <p data-tested>{say(testOf(f.kind, 'origin', o.truth, o.seed))}</p> : <button type="button" className="plain" data-test="origin" disabled={!g.eyes || lost} onClick={() => st.test('origin')}>{say(howOf(f.kind, 'origin'))}</button>}{lost ? <p className="late" data-gone>{t('gone')}</p> : o.talk ? <small>{t('haggled')}</small> : <>{(saw || felt) && <><small>{t('haggle')}　{t(saw && felt ? 'twoSigns' : 'oneSign')}</small><div className="picks3 claims">{(['copy', 'fake'] as const).map((k) => <button type="button" key={k} data-claim={k} onClick={() => st.send({ c: 'haggle', offer: o.id, claim: k })}>{t(k === 'copy' ? 'sayCopy' : 'sayFake')}<b>{yen(haggled(o.price, k))}</b></button>)}</div><small className="risk">{t('claimRisk')}</small></>}<button type="button" className="plain plead" data-plead onClick={() => st.send({ c: 'plead', offer: o.id })}>{t('plead')}<b>{yen(haggled(o.price, 'soft'))}</b></button><small className="risk">{t('pleadNote')}</small></>}</div>
      <div className="row"><button type="button" className={`tool-wide${st.loupe ? ' on' : ''}`} aria-pressed={st.loupe} onClick={() => st.toggleLoupe()}><Icon n="loupe" />{t(st.loupe ? 'loupeOff' : 'loupeOn')}<kbd>L</kbd></button><button type="button" className="go" disabled={lost || g.yen < o.price} onClick={() => { if (st.send({ c: 'buy', offer: o.id })) st.look(null); }}>{t('buy')}</button></div>
    </aside>
  );
}

/* ---- 作業台 ---- */
const hintOf = (s: StepId, k: Kind) => t(s === 'fit' && !store.session?.shards.some((q) => !q.placed && q.glue < 1) ? 'h_fit2' : s === 'migaki' && store.finish !== 'gold' && store.finish !== 'yobi' ? 'h_migaki2' : s === 'haku' && store.finish === 'scar' ? 'h_haku2' : s === 'care' ? (store.item?.worn === 'open' ? (k === 'metal' ? 'h_care_metal' : 'h_care_open') : 'h_care_shine') : (s === 'toku' || s === 'katame') && k !== 'ceramic' ? (`h_${s}_${k}` as Key) : (`h_${s}` as Key));
export const stepName = (s: StepId, k: Kind) => say(callOf(s, k) ?? STEP_NAME[s]);
/** 前の漆の継ぎを、残すか外すか */
export function OldChoice() { const st = useStore(), i = st.item!; return <div className="old">{(['keep', 'redo'] as const).map((k) => <button type="button" key={k} data-old={k} className={i.old === k ? 'on' : ''} aria-pressed={i.old === k} onClick={() => st.settle(k)}><b>{t(k === 'keep' ? 'oldKeep' : 'oldRedo')}</b><small>{t(k === 'keep' ? 'oldKeepNote' : 'oldRedoNote')}</small></button>)}</div>; }
/** 手応えの言葉。工程ごとに言い方が違う */
const SAID: Partial<Record<Feel, Key>> = { cold: 'f_cold', warm: 'f_warm', vain: 'f_vain', jam: 'f_jam', crumble: 'f_crumble', dent: 'f_dent', thick: 'f_thick', sunk: 'f_sunk' };
const feelOf = (f: Feel, s: StepId): string => SAID[f] ? t(SAID[f]!) : f === 'clean' ? t(WASH.has(s) ? 'feelClean' : s === 'togi' ? 'feelFlat' : s === 'press' ? 'feelSmooth' : s === 'migaki' ? 'feelShine' : s === 'maki' || s === 'haku' ? 'feelGilt' : 'feelLaid') : f === 'off' ? t(s === 'togi' ? 'offTogi' : s === 'maki' ? 'offMaki' : s === 'migaki' ? 'offMigaki' : s === 'haku' ? 'offHaku' : 'offLine') : f === 'dry' ? t(s === 'lining' ? 'dryPaste' : s === 'tea' ? 'dryTea' : 'dryUrushi') : f === 'fast' ? t('feelFast') : f === 'loose' ? t('feelLoose') : t('feelStuck');
export function BenchHud() {
  const st = useStore(), it = st.item, ses = st.session, now = ses?.now ?? null; useSettings();
  useEffect(() => { const f = (e: KeyboardEvent) => { if (store.modal || !store.session?.now) return; if (e.key.toLowerCase() === 'n' && store.item) { store.open('notes'); return; } const n = Number(e.key), ts = store.kit; if (n >= 1 && n <= ts.length) store.hold(ts[n - 1]!); if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && store.meter.p >= 0.9 && !store.choosing) store.advance(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  if (!it) return null; const kind = kindOf(it.form), steps = stepsOf(it), at = steps.findIndex((s) => !s.done), plan = planned(it), p = Math.round(st.meter.p * 100), o = st.order, hand = st.choosing ? soFar(it) : null, likely = hand === null ? null : gradeOf(hand, st.game?.temper.hand);
  return (
    <>
      <aside className="piece"><h2>{say(FORMS[it.form].label)}</h2>{o && <p>{say(CLIENTS[o.client].name)}　{t('due').replace('{n}', dateOf(o.due, false))}{!it.home && o.vow !== 'usual' && <small className="block">{t(o.vow === 'vow' ? 'vowed' : o.vow === 'neat' ? 'neated' : 'safed')}</small>}{!it.home && it.frail !== 'plain' && <small className="block">{say(FRAIL[it.frail].label)}・{say(FRAIL[it.frail].note)}</small>}</p>}
        <ol>{steps.map(({ step: s, done }, i) => <li key={s} className={`${done ? 'done' : i === at ? 'on' : ''}${plan.includes(s) || it.did.includes(s) ? ' extra' : ''}`}><i>{done && <Icon n="check" />}</i>{stepName(s, kind)}</li>)}</ol></aside>
      {now && !st.choosing && !st.deciding && !st.resting && !it.result && (
        <div className="work">
          <p className="hint" key={now + (st.feel ?? '')} data-feel={st.feel ?? undefined}>{st.feel ? feelOf(st.feel, now) : (WASH.has(now) || now === 'press' || now === 'coat' || now === 'tea') && p >= 90 && p < 100 ? t('feelLeft') : hintOf(now, kind)}</p>
          <div className="tray">
            {st.kit.map((id, i) => <button type="button" key={id} className={st.tool === id && !st.loupe ? 'on' : ''} aria-pressed={st.tool === id && !st.loupe} data-tool={id} onClick={() => st.hold(id)}><Icon n={id === 'stone' && now === 'migaki' ? 'tai' : id} /><span>{t(toolKey(id, now, kind))}</span><kbd>{i + 1}</kbd></button>)}
            {st.kit.length > 0 && <hr />}
            <button type="button" className={st.loupe ? 'on' : ''} aria-pressed={st.loupe} data-tool="loupe" onClick={() => st.toggleLoupe()}><Icon n="loupe" /><span>{t('loupe')}</span><kbd>L</kbd></button>
            <button type="button" data-tool="notes" onClick={() => st.open('notes')}><Icon n="ledger" /><span>{t('notes')}<small className="count">{ROWS.filter((r) => it.read[r]).length}/3</small></span><kbd>N</kbd></button>
            {CARRY[now] && <div className="ink" role="meter" aria-label={t('ink')} aria-valuenow={Math.round(st.meter.ink * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ height: `${Math.round(st.meter.ink * 100)}%` }} /><span>{t('ink')}</span></div>}
            <div className={`gauge${p >= 99 ? ' is-full' : ''}`}><div className="gauge-bar" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={stepName(now, kind)}><i style={{ width: `${p}%` }} /></div><b>{p}<small>%</small></b></div>
            <button type="button" className={`go${p >= 90 ? '' : ' is-quiet'}`} data-step disabled={st.meter.p < st.enough} onClick={() => st.advance()}>{t(at === steps.length - 1 ? 'finish' : 'next')}</button>
          </div>
          <p className="warns">{st.meter.spill > 0.18 && <span>{t('spill')} {Math.round(Math.min(1, st.meter.spill) * 100)}%</span>}{st.meter.thick > 0.12 && <span>{t('thick')} {Math.round(st.meter.thick * 100)}%</span>}{st.meter.worn > 6 && <span>{t('wearing')} {Math.round(st.meter.worn)}%</span>}</p>
        </div>
      )}
      {st.deciding && !st.choosing && <div className="choose"><h3>{t('oldHead')}</h3><OldChoice /></div>}
      {st.choosing && <div className="choose"><h3>{t('chooseFinish')}</h3><p className="so-far">{hand === null ? t('soFarNone') : <>{t('soFar').replace('{n}', String(hand))}<Seal g={likely!} /></>}{o && st.game && !o.story && <>　{t('feeBy')}<Odds of={stakesOf(st.game, it, o.want, o)} on={likely} /></>}</p><div>{st.finishes.map((f) => { const cost = st.game ? costOf(st.game, f) : 0; return <button type="button" key={f} data-finish={f} disabled={!!st.game && st.game.yen < cost} onClick={() => st.choose(f)}><i className={`swatch sw-${f}`} /><b>{say(FINISH_NAME[f])}</b><small>{say(FINISH_NOTE[f])}</small>{st.game && !o && <Odds of={stakesOf(st.game, it, f)} on={likely} />}{st.game && <small className="gives"><b>{cost ? `${t('stuff')} ${yen(cost)}` : t('stuffNone')}</b>{say(FINISH_GIVES[f])}</small>}{o && !o.story && o.want === f && st.knows(o.client) ? <em>{t('wish')}</em> : !o && FORMS[it.form].suits === f ? <em>{t('suits')}</em> : null}</button>; })}</div><div className="choose-more"><button type="button" className="plain" data-tool="notes" onClick={() => st.open('notes')}><Icon n="ledger" />{t('notes')} {ROWS.filter((r) => it.read[r]).length}/3</button>{o && <button type="button" className="plain" disabled={!it.seen.length && !it.tried.length} title={t('leaveNote')} onClick={() => st.giveBack()}>{t('leave')}</button>}</div></div>}
    </>
  );
}

/* ---- 棚 ---- */
export function ShelfPanel() {
  const st = useStore(), g = st.game!, shown = onShelf(g), stock = g.items.filter((i) => i.result && !i.shelf && i.order === null && !isHeir(i)), full = shown.length >= shelfSize(g), sel = [...shown, ...stock].find((i) => i.id === st.chosen);
  return (
    <aside className="panel shelf-panel">
      <h2>{t('shelfHead')}<small>{shown.length} / {shelfSize(g)}</small></h2>
      <button type="button" className="plain to-vault" data-vault onClick={() => st.go('vault')}>{t('vaultGo')}<b>{g.vault.length}/{GOODS.length}</b></button>
      {!shown.length && !stock.length && <p>{t('shelfNone')}</p>}
      <ul className="goods">{shown.map((i) => <Good key={i.id} i={i} on={sel === i} />)}</ul>
      {stock.length > 0 && <><h3>{t('stock')}</h3><ul className="goods">{stock.map((i) => <Good key={i.id} i={i} on={sel === i} />)}</ul></>}
      {sel && <div className="tiers">{(Object.keys(TIERS) as Tier[]).map((k) => { const ok = canTag(sel, k); return <button type="button" key={k} data-tier={k} className={sel.shelf?.tier === k ? 'on' : ''} disabled={!ok || (!sel.shelf && full)} onClick={() => { if (st.send({ c: 'shelve', item: sel.id, tier: k })) sfx.peg(); }}><b>{say(TIERS[k].label)}</b><span>{yen(priceOf(sel, k))}</span>{ok ? <Stirs i={sel} tier={k} /> : <small>{t(merits(sel, k) ? 'capped' : 'unworthy')}</small>}</button>; })}
        {sel.shelf && <button type="button" className="plain" onClick={() => st.send({ c: 'unshelve', item: sel.id })}>{t('take')}</button>}{!sel.shelf && full && <p>{t('full')}</p>}<button type="button" className="plain keep" data-store onClick={() => st.keepIn(sel.id)}>{t(g.vault.some((v) => v.form === sel.form) ? 'vaultSwap' : 'vaultPut')}</button><small className="block">{t('vaultPutNote')}</small></div>}
      <Coming />
    </aside>
  );
}
/** 蔵の棚。売らずに残した仕事と、店の格 */
export function VaultPanel() {
  const st = useStore(), g = st.game!, n = g.vault.length, rank = vaultRank(n), now = VAULT_STEPS[rank - 1], next = VAULT_STEPS[rank], sel = g.vault.find((v) => v.id === st.chosen);
  return (
    <aside className="panel vault-panel">
      <h2>{t('vaultHead')}<small>{n} / {GOODS.length}</small></h2>
      {!n && <p>{t('vaultNone')}</p>}
      {now && <div className="rank"><b>{say(now.name)}</b><small>{say(now.note)}</small></div>}
      {next && <p className="next">{t('vaultNext').replace('{n}', String(next.at - n)).replace('{s}', say(next.name))}<small className="block">{say(next.note)}</small></p>}
      {sel && <div className="sign"><div className="kept-one"><Seal g={sel.grade} /><span><b>{say(titleOf(sel))}</b><small>{say(FINISH_NAME[sel.finish])}{sel.found && `・${t('found')}`}{sel.rare && `・${t('rare')}`}</small><small>{t('kept2').replace('{d}', dateOf(sel.day, false))}</small></span></div><button type="button" className="plain" onClick={() => st.shoot(sel, false, 'vault')}><Icon n="camera" />{t('shootIt')}</button></div>}
    </aside>
  );
}
/** 漆風呂を近くで見る。乾きを待つ品と、今日の湿り */
export function FuroPanel() {
  const st = useStore(), g = st.game!, wet = inFuro(g), damp = st.today.weather !== 'clear';
  return (
    <aside className="panel furo-panel">
      <h2>{t('furo')}<small>{wet.length} / {furoSize(g)}</small></h2>
      {wet.length ? <ul>{wet.map((i) => <li key={i.id}><span>{say(titleOf(i))}</span><b>{tDays('inDays', daysToDry(i, g.day))}</b></li>)}</ul> : <p>{t('furoNone')}</p>}
      <p className="damp">{t(damp ? 'dampYes' : 'dampNo')}</p>
    </aside>
  );
}
function Good({ i, on }: { i: Item; on: boolean }) { const st = useStore(); return <li><button type="button" className={on ? 'on' : ''} onClick={() => { st.chosen = on ? null : i.id; sfx.tap(); st.poke(); }}><Seal g={i.result!.grade} /><span>{say(titleOf(i))}<small>{say(FINISH_NAME[i.result!.finish])}{i.found && `・${t('found')}`}{i.rare && `・${t('rare')}`}</small></span><b>{i.shelf ? yen(priceOf(i, i.shelf.tier)) : ''}</b></button></li>; }

export function LangButton() { const { lang } = useSettings(); return <button type="button" className="lang" aria-label="Language" onClick={() => { setSettings({ lang: lang === 'ja' ? 'en' : 'ja' }); sfx.tap(); }}><span className={lang === 'ja' ? 'on' : ''}>日本語</span><span className={lang === 'en' ? 'on' : ''}>English</span></button>; }
export function Toasts() { const st = useStore(); return <div className="toasts" role="status">{st.toasts.map((x) => <p key={x.id} className={`is-${x.tone}`}>{x.text}</p>)}</div>; }
/** 開いている窓の大きさが変わっても、文字の大きさだけは守る */
