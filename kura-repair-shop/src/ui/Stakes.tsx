/** 賭けどころの札。見積もり・夕の駆け引き・先代の掛け・店の構え・腕の控え */
import { useState } from 'react';
import { CLIENTS, FRAIL, GRACES, GRACE_NAME, GRACE_RATE, HEIR, HEIR_SAYS, adviceOf, heirLast, heirNet, heirWorth, type Grace, type L, KIND_NAME, LAST_DAY, RUNGS, RUSH_RATE, SAYS, TILL, UPGRADES, VOWS, canRush, dueTonight, eyedBy, feeOf, kindOf, loanOn, moodNote, natureOf, onShelf, owedOf, redeemOf, rungPrice, signLine, stirOf, titleOf, willOf, type Caller, type GameState, type Grade, type Item, type Level, type Order, type Temper, type Tier, type Visit, type Vow } from '../engine';
import { jots, sheetOf, wipeJots, works } from './hand';
import { dateOf, say, t, yen } from './i18n';
import { keep } from './record';
import { setSettings } from './settings';
import { sfx } from './sound';
import { useStore } from './store';

/** 出来ごとの取り分を、横に並べる */
export const Odds = ({ of, on }: { of: readonly { grade: Grade; yen: number }[]; on?: Grade | null }) => <span className="odds">{of.map((q) => <span key={q.grade} className={on === q.grade ? 'on' : ''}><i>{q.grade}</i>{yen(q.yen)}</span>)}</span>;

/* ---- 見積もり ---- */
/** この工芸の、これまでの手。約束の大きさを決める手がかりにする */
function MyHand({ i }: { i: Pick<Item, 'form'> }) {
  const k = kindOf(i.form), w = works().filter((q) => kindOf(q.form) === k).slice(-12), a = w.length ? Math.round(w.reduce((n, q) => n + q.total, 0) / w.length) : 0;
  return <p className="my-hand" data-hand={w.length}><span>{t('myHand').replace('{k}', say(KIND_NAME[k]))}</span>{w.length ? <>{(['S', 'A', 'B', 'C'] as const).map((g) => { const n = w.filter((q) => q.grade === g).length; return n > 0 && <b key={g}><i>{g}</i>{n}</b>; })}<em>{t('myAvg').replace('{a}', String(a))}</em></> : <em>{t('myNone')}</em>}</p>;
}
export function Estimate({ o, i, vow, rush, set }: { o: Order; i: Item; vow: Vow; rush: boolean; set: (v: Vow, r: boolean) => void }) {
  const g = useStore().game!, fee = rush ? Math.round((o.fee * RUSH_RATE) / 50) * 50 : o.fee, can = canRush(o, i.form, g.day);
  return (
    <section className="estimate"><h3>{t('vowHead')}</h3><MyHand i={i} />
      <div className="vows" role="radiogroup" aria-label={t('vowHead')}>{SAYS.map((v) => <button type="button" key={v} role="radio" aria-checked={vow === v} data-vow={v} className={vow === v ? 'on' : ''} onClick={() => { set(v, rush); sfx.tap(); }}><b>{say(VOWS[v].label)}</b><Odds of={(['S', 'A', 'B'] as const).map((k) => ({ grade: k, yen: feeOf({ fee, vow: v }, k, g.vault.length, 92) }))} /><small>{say(VOWS[v].note)}</small></button>)}</div>
      {can && <button type="button" className={`rush${rush ? ' on' : ''}`} role="switch" aria-checked={rush} data-rush onClick={() => { set(vow, !rush); sfx.tap(); }}><i /><span><b>{t('rush')}</b><small>{t('rushNote').replace('{n}', t('due').replace('{n}', dateOf(o.due - 1)))}</small></span></button>}
    </section>
  );
}

/* ---- 今夕の客 ---- */
type Heard = { g: Caller; eye: Item | undefined };
/** その品を棚に出したとして、誰が何に目を留めるか */
const heardOf = (s: GameState, sel?: Item): Heard[] => { const at = sel && !sel.shelf ? { ...s, items: s.items.map((i) => (i.id === sel.id ? { ...i, shelf: { tier: 'fair' as Tier, since: s.day } } : i)) } : s; return s.coming.filter((g) => g.known).map((g) => ({ g, eye: eyedBy(at, g) })); };
export function Coming() {
  const g = useStore().game!; if (g.phase !== 'noon' || g.day >= LAST_DAY) return null; const all = heardOf(g), more = g.coming.some((c) => !c.known), any = onShelf(g).length > 0;
  return <section className="coming"><h3>{t('comeHead')}</h3>{all.length ? <ul>{all.map(({ g: c, eye }) => <li key={c.client} data-coming={c.client}><b>{say(CLIENTS[c.client].name)}</b><p>{say(moodNote(c.mood, g.day))}</p><small>{say(natureOf(c.client))}</small>{any && <small className="eye">{eye ? t('eyeing').replace('{p}', say(titleOf(eye))) : t('eyeNone')}</small>}</li>)}</ul> : !more && <p>{t('comeNone')}</p>}{more && <p className="more">{t('comeMore')}</p>}</section>;
}
/** その札を見て、買いそうな人・迷いそうな人・手の出ない人 */
export function Stirs({ i, tier }: { i: Item; tier: Tier }) {
  const g = useStore().game!, who = heardOf(g, i).filter((h) => h.eye?.id === i.id); if (!who.length) return null;
  return <span className="stirs">{who.map(({ g: c }) => { const s = stirOf(willOf(g.rep, c, i), tier); return <span key={c.client} className={`is-${s}`}>{say(CLIENTS[c.client].name)}<i>{t(s === 'buy' ? 'willBuy' : s === 'torn' ? 'willTorn' : 'willFar')}</i></span>; })}</span>;
}
/** 言い値への返事。一段ずつ上げ、しぐさを見て、止め時を自分で決める */
export function Haggle({ v }: { v: Visit }) {
  const st = useStore(), g = st.game!, now = rungPrice(v, v.step), next = rungPrice(v, v.step + 1);
  return (
    <section className="haggle">
      <div className="ladder"><div className="rungs" role="img" aria-label={t('rungOf').replace('{n}', String(RUNGS - v.step))}>{Array.from({ length: RUNGS + 1 }, (_, k) => <i key={k} className={k < v.step ? 'was' : k === v.step ? 'on' : ''} />)}</div><p className="offer"><span>{t('offers')}</span><b data-bid>{yen(now)}</b></p></div>
      <p className="sign-line" key={v.step} aria-live="polite">{say(signLine(v.manner!, v.say + v.step))}</p>
      <ul><li>{say(moodNote(v.mood, g.day))}</li><li>{say(natureOf(v.client))}</li></ul>
      <div className="answers">{([['take', 'take2', now], ['push', 'push2', next]] as const).map(([how, k, n]) => <button type="button" key={how} data-deal={how} onClick={() => st.answerBid(how)}><b>{t(k)}</b><span>{yen(n)}</span></button>)}</div>
      <p className="quiet">{t('dealNote')}</p>
    </section>
  );
}

/* ---- 先代の掛け ---- */
export function Account() {
  const st = useStore(), g = st.game!, d = g.debt[0], due = dueTonight(g), owed = d ? owedOf(g, d) : 0, lack = owed - g.yen;
  return (
    <section className="account"><h3>{t('owe')}</h3><p className="quiet">{t(d ? 'oweNote' : 'oweDone')}</p>
      {d && <ul className="dues">{g.debt.map((q) => <li key={q.day} className={q === d && due ? 'on' : ''}><span>{q.day === g.day ? t('tonight') : dateOf(q.day)}</span><b>{yen(owedOf({ temper: g.temper, day: q.day }, q))}</b></li>)}</ul>}
      {d && (due ? lack > 0 ? <p className="late" data-short>{t('short').replace('{n}', yen(lack))}</p> : <button type="button" className="plain pay" data-pay onClick={() => st.send({ c: 'pay' })}>{t('payNow')}<b>{yen(owed)}</b></button> : <button type="button" className="plain pay" data-pay disabled={lack > 0} onClick={() => st.send({ c: 'pay' })}>{t('payEarly')}<b>{yen(owed)}</b></button>)}
      {due && lack > 0 && (g.upgrades.length > 0 || g.vault.length > 0) && <><h3>{t('pawnHead')}</h3><ul className="ups">{g.upgrades.map((u) => <li key={u}><button type="button" data-pawn={u} onClick={() => st.send({ c: 'pawn', upgrade: u })}><span><b>{say(UPGRADES[u].name)}</b></span><em>{t('pawnBtn').replace('{n}', yen(loanOn(u)))}</em></button></li>)}{g.vault.map((v) => <li key={v.id}><button type="button" data-pawn={v.id} onClick={() => st.send({ c: 'pawn', piece: v.id })}><span><b>{say(titleOf(v))}</b></span><em>{t('pawnBtn').replace('{n}', yen(loanOn(v)))}</em></button></li>)}</ul></>}
      {g.pawned.length > 0 && <><h3>{t('redeemHead')}</h3><ul className="ups">{g.pawned.map((p) => { const n = redeemOf(g, p.loan); return <li key={p.id}><button type="button" data-redeem={p.id} disabled={g.yen < n} onClick={() => st.send({ c: 'redeem', id: p.id })}><span><b>{p.upgrade ? say(UPGRADES[p.upgrade].name) : say(titleOf(p.piece!))}</b></span><em>{t('redeem')}　{yen(n)}</em></button></li>; })}</ul></>}
      {due && lack > 0 && <p className="quiet">{t('waitNote').replace('{s}', t(TILL[g.temper.till].late > 1 ? 'waitMore' : 'waitPlain'))}</p>}
    </section>
  );
}

/* ---- お代 ---- */
/** 負けたあとの額。規則と同じ丸め方 */
export const graced = (fee: number, g: Grace) => Math.round((fee * GRACE_RATE[g]) / 50) * 50;
/** お代をどうするか。相手の事情と、店の懐を、同じ所に並べる。損得は書かない */
export function GracePick({ why, full, at, set }: { why: L; full: number; at: Grace; set: (g: Grace) => void }) {
  const g = useStore().game!, d = g.debt[0];
  return (
    <section className="grace"><h3>{t('graceHead')}</h3><p className="why">{say(why)}</p>
      <div className="answers three" role="radiogroup" aria-label={t('graceHead')}>{GRACES.map((k) => <button type="button" key={k} role="radio" aria-checked={at === k} data-grace={k} className={at === k ? 'on' : ''} onClick={() => { set(k); sfx.tap(); }}><b>{say(GRACE_NAME[k])}</b><span>{yen(graced(full, k))}</span></button>)}</div>
      <p className="means"><span>{t('yen')}　<b>{yen(g.yen)}</b></span><span>{d ? <>{t('graceOwe')}　{d.day === g.day ? t('tonight') : dateOf(d.day)}　<b>{yen(owedOf({ temper: g.temper, day: d.day }, d))}</b></> : t('graceClear')}</span></p>
    </section>
  );
}

/* ---- 先代の茶碗 ---- */
const worths = (['S', 'A', 'B'] as const).map((grade) => ({ grade, yen: heirWorth(grade, 90) }));
export function HeirAsk({ Frame }: { Frame: typeof import('./bits').Sheet }) {
  const st = useStore(), g = st.game!, c = CLIENTS.kuramochi, lack = HEIR.down - g.yen;
  return (
    <Frame title={say(c.name)} sub={say(c.role)} tone="talk">
      <blockquote>{say(st.heirAgain ? HEIR_SAYS.again : HEIR_SAYS.open)}</blockquote>{!st.heirAgain && <blockquote>{say(HEIR_SAYS.why)}</blockquote>}{heirLast(g.day) && <p className="late">{say(HEIR_SAYS.last)}</p>}
      <dl className="facts"><div><dt>{t('heirHead')}</dt><dd>{say(titleOf(HEIR))}</dd></div><div><dt>{t('build')}</dt><dd className="build-frail">{say(FRAIL.frail.label)}</dd></div><div><dt>{t('heirDown')}</dt><dd>{yen(HEIR.down)}</dd></div><div><dt>{t('heirRest')}</dt><dd>{yen(HEIR.rest)}</dd></div><div><dt>{t('heirAsk')}</dt><dd><Odds of={worths} /></dd></div></dl>
      <MyHand i={HEIR} /><p className="quiet">{t('heirNote')}</p>{lack > 0 && <p className="late">{t('heirShort').replace('{n}', yen(lack))}</p>}
      <footer><button type="button" className="plain" data-heir="pass" onClick={() => st.answerHeir('pass')}>{t('heirPass')}</button>{!heirLast(g.day) && <button type="button" className="plain" data-heir="wait" onClick={() => st.answerHeir('wait')}>{t('heirWait')}</button>}<button type="button" className="go" data-heir="buy" disabled={lack > 0} onClick={() => st.answerHeir('buy')}>{t('heirBuy')}</button></footer>
    </Frame>
  );
}
/** 直した茶碗の、三つの行き先 */
export function HeirFate({ value }: { value: number }) {
  const st = useStore(), g = st.game!, can = g.yen >= HEIR.rest, rest = yen(HEIR.rest), net = heirNet(value), fates = [['sell', 'heirSell', t('heirSell2').replace('{n}', `${net < 0 ? '−' : ''}${yen(Math.abs(net))}`), true], ['keep', 'heirKeep', t('heirOwn2').replace('{n}', rest), can], ['show', 'heirShow', t('heirShow2').replace('{n}', rest), can && g.day <= LAST_DAY]] as const;
  return <section className="fate"><h3>{t('heirHead')}</h3><div className="stances">{fates.map(([as, k, note, ok]) => <button type="button" key={as} data-fate={as} disabled={!ok} onClick={() => st.settleHeir(as)}><b>{t(k)}</b><small>{note}</small></button>)}</div><p className="quiet">{t('heirLater')}</p></section>;
}

/* ---- 店の構え ---- */
/** 構えを替えてはどうかと、一度だけ表で勧める */
export function Advice() {
  const st = useStore(), to = adviceOf(st.game!); if (!to) return null;
  return <section className="advice" data-advice={to}><p>{t(`adv_${to}`)}</p><div><button type="button" className="plain" data-advice-no onClick={() => st.send({ c: 'advised', take: false })}>{t('advNo')}</button><button type="button" className="plain" data-advice-yes onClick={() => { if (st.send({ c: 'advised', take: true })) sfx.peg(); }}>{t('advYes')}</button></div></section>;
}
const LEVELS: readonly Level[] = ['easy', 'usual', 'hard'];
const allAt = (l: Level): Temper => ({ hand: l, eye: l, till: l });
/** 店を開く前に選ぶ一枚。いまの店があれば、閉じることも断る */
export function Opening({ seed, over, shut, Frame }: { seed: number; over: boolean; shut: () => void; Frame: typeof import('./bits').Sheet }) {
  const st = useStore(), [at, setAt] = useState<Level>('usual');
  return (
    <Frame title={t('stance')} close={shut}>{over && <p className="lead late">{t('overwrite')}</p>}
      <div className="stances" role="radiogroup" aria-label={t('stance')}>{LEVELS.map((l) => <button type="button" key={l} role="radio" aria-checked={at === l} data-stance={l} className={at === l ? 'on' : ''} onClick={() => { setAt(l); sfx.tap(); }}><b>{t(`st_${l}`)}</b><small>{t(`st_${l}2`)}</small></button>)}</div>
      <p className="quiet">{t('stanceNote')}</p>
      <footer><button type="button" className="plain" onClick={shut}>{t(over ? 'no' : 'back')}</button><button type="button" className="go" data-yes onClick={() => st.start(seed, allAt(at))}>{t('begin')}</button></footer>
    </Frame>
  );
}
/** 三つの軸を、別々に */
export function Axes() {
  const st = useStore(), g = st.game; if (st.mode !== 'play' || !g) return null;
  return <><h3 className="form-head">{t('stance')}</h3>{([['hand', 'axHand'], ['eye', 'axEye'], ['till', 'axTill']] as const).map(([k, l]) => <div key={k}><span>{t(l)}</span><div className="seg">{LEVELS.map((v) => <button type="button" key={v} data-axis={`${k}:${v}`} className={g.temper[k] === v ? 'on' : ''} aria-pressed={g.temper[k] === v} onClick={() => { if (st.send({ c: 'temper', set: { [k]: v } })) sfx.tap(); }}>{t(`lv_${v}`)}</button>)}</div></div>)}</>;
}
/** 腕の控え。点の散らばりを、手元で見る */
export function HandNotes() {
  const st = useStore(), w = works(), n = w.length, avg = n ? Math.round(w.reduce((a, q) => a + q.total, 0) / n) : 0, redraw = () => setSettings({});
  const out = () => { void keep('kura-hand.json', new Blob([sheetOf(st.game?.temper ?? null)], { type: 'application/json' })).then(() => st.toast(t('handSaved'), 'good'), () => st.toast(t('handNo'), 'bad')); };
  return <section className="hand-notes"><h3>{t('handNotes')}</h3>{n ? <><p>{t('handSum').replace('{n}', String(n)).replace('{a}', String(avg))}</p><div className="tally" role="img" aria-label={(['S', 'A', 'B', 'C'] as const).map((k) => `${k} ${w.filter((q) => q.grade === k).length}`).join(', ')}>{(['S', 'A', 'B', 'C'] as const).map((k) => { const c = w.filter((q) => q.grade === k).length; return <div key={k}><b>{k}</b><i><em style={{ width: `${(c / n) * 100}%` }} /></i><span>{c}</span></div>; })}</div></> : <p>{t('handNone')}</p>}<div className="hand-acts"><small>{t('handKeep')}</small>{jots().length > 0 && <><button type="button" className="plain" data-hand-wipe onClick={() => { wipeJots(); sfx.page(); redraw(); }}>{t('handWipe')}</button><button type="button" className="plain" data-hand-out onClick={out}>{t('handOut')}</button></>}</div></section>;
}
