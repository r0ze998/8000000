/** 北野を歩く間の画面。足あと・話しかける・立ち話 */
import { useEffect, useRef } from 'react';
import { MEETS, WALKS, WALK_INTRO } from '../engine';
import { say, t } from './i18n';
import { useStore } from './store';

function Talk() {
  const st = useStore(), m = st.meet!, d = MEETS[m.id], waiting = m.rest.length === 0 && !m.over && !(st.stone?.id === 'flat'), asks = waiting ? d.asks.map((a, i) => [a, i] as const).filter(([, i]) => !m.asked.includes(i)) : [], stones = waiting && d.stones ? d.stones.map((s, i) => [s, i] as const).filter(([, i]) => !m.asked.includes(i)) : [], next = useRef<HTMLButtonElement>(null), only = !waiting || (!d.asks.length && !d.stones);
  useEffect(() => { next.current?.focus({ preventScroll: true }); }, [m.line, only]);
  return (
    <section className="parley" aria-label={say(d.who ?? d.place)}>
      <header>{d.who ? <><h2>{say(d.who)}</h2><p>{say(d.role!)}</p></> : <h2>{say(d.place)}</h2>}</header>
      <p key={say(m.line.text)} className={m.line.by ? 'by' : 'own'} aria-live="polite">{say(m.line.text)}</p>
      {asks.length > 0 && <div className="asks">{asks.map(([a, i]) => <button type="button" key={i} data-ask={i} onClick={() => st.inquire(i)}>{say(a.q)}</button>)}</div>}
      {stones.length > 0 && <div className="asks"><h3>{t('walkStone')}</h3>{stones.map(([s]) => <button type="button" key={s.id} data-stone={s.id} onClick={() => st.place(s.id)}>{say(s.name)}</button>)}</div>}
      <footer>{only ? (st.stone?.id === 'flat' && !m.over ? null : <button ref={next} type="button" className="go" data-onward onClick={() => st.onward()}>{t(m.over ? (m.id === 'hoshi' && !m.soon ? 'walkEnd' : 'walkBye') : 'walkNext')}</button>) : d.stones ? null : <button type="button" className="plain" data-bye onClick={() => st.farewell()}>{t('walkBye')}</button>}</footer>
    </section>
  );
}
export function Walk() {
  const st = useStore(), n = st.strolled.length, near = st.nearby;
  if (st.page0) return <section className="parley is-page"><header><h2>{t('walkHead')}</h2></header>{WALK_INTRO.map((l) => <p key={l.ja} className="own">{say(l)}</p>)}<p className="how">{t('walkHow')}</p><footer><button type="button" className="go" data-hail autoFocus onClick={() => st.hail()}>{t('walkOut')}</button></footer></section>;
  return (
    <>
      <details className="steps"><summary data-steps>{t('walkHead')}<b>{n}/{WALKS.length}</b></summary><ol>{WALKS.map((w) => { const seen = st.strolled.includes(w); return <li key={w} className={seen ? 'on' : ''}><b>{say(MEETS[w].place)}</b><span>{seen ? say(MEETS[w].note) : t('walkLeft')}</span></li>; })}</ol></details>
      {st.meet ? <Talk /> : near ? <div className="hail"><button type="button" className="go" data-talk onClick={() => st.approach()}>{say(MEETS[near].who ?? MEETS[near].place)}<small>{t(MEETS[near].who ? 'walkTalk' : 'walkSee')}</small></button></div> : n === 0 && <p className="guide"><i />{t('walkHow')}</p>}
      {st.rein && <div className="rein" aria-hidden style={{ left: st.rein.x, top: st.rein.y }}><i style={{ transform: `translate(${st.rein.dx}px, ${st.rein.dy}px)` }} /></div>}
    </>
  );
}
