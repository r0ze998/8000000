import { useEffect, useMemo, useRef, useState } from 'react';
import { closeSift, doubt, PEOPLE, PERSON_IDS, type GameState, type PersonId } from '../../engine';
import { setMusic, sfx } from '../audio';
import { CardView, Portrait } from '../bits';
import { Motes } from '../fx';
import { hear } from '../Log';
import { L } from '../lang';
import { Play } from '../Prologue';
import { stageUrl } from '../rooms';
import type { Beat } from '../story';
import { answered, aside, confessions, question2, reply } from './act2';

/** 三つの告白と、拾った札だけを並べる頁。正しいかどうかは、ここでは言わない */
function Page({ g, onDoubt, onPass }: { g: GameState; onDoubt: (p: PersonId) => void; onPass: () => void }) {
  const list = useMemo(() => confessions(g.case), [g.case]);
  const [who, setWho] = useState<PersonId | null>(null);
  const [card, setCard] = useState<string>(g.found[g.found.length - 1]!);
  const pick = (p: PersonId) => { if (g.asked.includes(p)) return; sfx.pick(); setWho(p); };
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e) => { const c = list[Number(e.key) - 1]; if (c && !e.repeat) pick(c.who); };
  useEffect(() => { const on = (e: KeyboardEvent) => keys.current(e); addEventListener('keydown', on); return () => removeEventListener('keydown', on); }, []);
  const c = g.case.cards[card]!;
  return (
    <div className="panel guess sift" role="dialog" aria-label={L('三つの告白', 'Three Confessions')}>
      <div className="book">
        <header><h3>{L('三つの告白', 'Three Confessions')}</h3><p>{L('自分の罪を口にした者が、三人いる。このなかに、裏のない告白はあるか。', 'Three people have confessed a sin. Does any of these confessions have nothing behind it?')}</p></header>
        <div className="cols">
          <div className="three">{list.map((x, i) => {
            const cleared = g.asked.includes(x.who);
            return (
              <button key={x.who} type="button" disabled={cleared} aria-pressed={who === x.who} className={`conf ${who === x.who ? 'on' : ''} ${cleared ? 'cleared' : ''}`} onClick={() => pick(x.who)}>
                <span className="face"><Portrait id={x.who} expr={cleared ? 'angry' : x.expr} /></span>
                <kbd>{i + 1}</kbd><b className="nm">{PEOPLE[x.who].short}</b>
                <q>{x.text}</q>
                {cleared && <span className="shown"><CardView card={g.case.cards[x.proof]!} /><i className="pin" /></span>}
                {cleared && <em className="seal">{L('裏あり', 'BACKED')}</em>}
              </button>
            );
          })}</div>
          <div className="picked">
            <h4>{L('拾った札', 'Cards You Found')}</h4>
            <div className="why5 cards">{g.found.map((id) => <button key={id} type="button" aria-pressed={card === id} className={card === id ? 'on' : ''} onClick={() => { sfx.pick(); setCard(id); }}>{g.case.cards[id]!.name}</button>)}</div>
            <div className="read" key={card}><b>{c.name}</b><p>{c.text.replace(/[【】]/g, '')}</p></div>
          </div>
        </div>
        <footer><small>{L('疑われた者は、覚えている。数珠も、取り分も、動かない。', 'Anyone you doubt will remember it. This costs you no beads and no share.')}</small>
          <button type="button" className="btn pass" onClick={() => { sfx.page(); onPass(); }}>{L('まだ、決めない', 'Leave It Open')}</button>
          <button type="button" className="btn red" disabled={!who} onClick={() => { sfx.stroke(); onDoubt(who!); }}>{L('この告白を、疑う', 'Doubt This Confession')}</button></footer>
      </div>
    </div>
  );
}

/** ひなに、ほかの誰かの名を言う */
function Name({ onPick }: { onPick: (p: PersonId) => void }) {
  const [on, setOn] = useState<PersonId | null>(null);
  const pick = (p: PersonId) => { if (on) return; setOn(p); sfx.heart(); hear({ text: PEOPLE[p].short, mine: true }); setTimeout(() => onPick(p), 700); };
  return (
    <div className="whom"><h2>{L('誰の名を、口にする', 'Whose name do you say?')}</h2>
      <div className="who7">{PERSON_IDS.filter((p) => p !== 'hina').map((p) => <button key={p} type="button" className={on === p ? 'on' : on ? 'off' : ''} onClick={() => pick(p)}><Portrait id={p} /><span>{PEOPLE[p].short}</span></button>)}</div>
    </div>
  );
}

type Mode = { k: 'page' } | { k: 'aside'; who: PersonId } | { k: 'ask'; picked: PersonId | null } | { k: 'name'; picked: PersonId | null } | { k: 'last'; picked: PersonId | null; beats: Beat[] };

/** 二幕の論戦のあと。告白を疑い、本人に訊き、最後に、ひなに訊かれる */
export function Sift({ g, setG, onTell }: { g: GameState; setG: (g: GameState) => void; onTell: (id: string, value: string) => void }) {
  const [mode, setMode] = useState<Mode>({ k: 'page' });
  const other = useRef(false);
  useEffect(() => { if (mode.k === 'page') setMusic('quiet'); }, [mode.k]);
  const beats = useMemo(() => (mode.k === 'aside' ? aside(g.case, mode.who) : mode.k === 'ask' ? question2(mode.picked) : mode.k === 'last' ? mode.beats : null), [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const end = (picked: PersonId | null) => setG(closeSift(g, picked));
  const done = () => {
    if (mode.k === 'aside') {
      if (mode.who === g.case.ai) setMode({ k: 'ask', picked: mode.who });
      else { setG(doubt(g, mode.who)); setMode({ k: 'page' }); }
    } else if (mode.k === 'ask') { if (other.current) setMode({ k: 'name', picked: mode.picked }); else end(mode.picked); }
    else if (mode.k === 'last') end(mode.picked);
  };
  const chose = (id: string, v: string) => {
    if (id !== 'ask' || mode.k !== 'ask') return;
    if (v === 'other') other.current = true; else onTell('hina', reply(mode.picked, v as 'you' | 'unsure'));
  };
  return (
    <div className="theory">
      <div className="back" style={{ backgroundImage: `url("${stageUrl('butsuma')}")` }} /><Motes kind="ember" n={26} />
      {mode.k === 'page' && <Page key={g.asked.length} g={g} onDoubt={(who) => setMode({ k: 'aside', who })} onPass={() => setMode({ k: 'ask', picked: null })} />}
      {beats && <Play key={mode.k} beats={beats} onChoose={chose} onDone={done} />}
      {mode.k === 'name' && <Name onPick={(p) => {
        const r = reply(mode.picked, 'other');
        onTell('hina', r); onTell('named', p); setMode({ k: 'last', picked: mode.picked, beats: answered(r, p) });
      }} />}
    </div>
  );
}
