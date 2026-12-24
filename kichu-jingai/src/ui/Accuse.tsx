import { useEffect, useRef, useState } from 'react';
import {
  accuse, PEOPLE, PERSON_IDS, settle, SLIP_BY_KEY, submitProof, tally, TUNING, type GameState, type PersonId,
} from '../engine';
import { setMusic, sfx } from './audio';
import { Banner, Beads, CardView, Dialogue, pct, Portrait, type Line } from './bits';
import { Court, SHOTS, WIDE } from './Court';
import { CutIn, type CutData } from './CutIn';
import { Etoki } from './Etoki';
import { MARK, type Marks } from './Panels';
import { EN, L } from './lang';

type Mode =
  | { k: 'banner' } | { k: 'pick' } | { k: 'ask' } | { k: 'talk'; lines: Line[]; then: Mode }
  | { k: 'cut'; data: CutData; lines: Line[]; then: Mode } | { k: 'vote' } | { k: 'etoki' } | { k: 'indo' } | { k: 'white' } | { k: 'bye' };

const ASK = [
  { no: L('証明 一', 'Proof 1'), h: L('お前は、言った場所にいなかった', 'You were not where you said you were'), p: L('この者が語った居場所を、二度とも崩した。そのどちらかの札を突きつけろ。', 'You broke both of this one’s claims about where they were. Present either of those cards.'), q: L('その場にいた', 'I was there') },
  { no: L('証明 二', 'Proof 2'), h: L('お前は、人間ではない', 'You are not human'), p: L('体験していないことを、見てきたように語った。その証の札を突きつけろ。', 'This one spoke of things it never lived through. Present a card that proves it.'), q: L('私は人間だ', 'I am human') },
  { no: L('証明 三', 'Proof 3'), h: L('その目撃は、作り話だ', 'That sighting is made up'), p: '', q: L('見た', 'I saw them') },
];

export function Accuse({ g, setG, onBook, marks }: { g: GameState; setG: (g: GameState) => void; onBook: () => void; marks: Marks }) {
  const [mode, setMode] = useState<Mode>({ k: 'banner' });
  const [cur, setCur] = useState<PersonId>(PERSON_IDS.find((p) => marks[p] === 1) ?? 'soichi');
  const [used, setUsed] = useState<string[]>([]);
  const [shake, setShake] = useState('');
  const ai = g.case.ai;
  const T = g.case.slots[g.case.deathSlot]!;
  const step = g.proofs.length;
  useEffect(() => { setMusic('final'); }, []);
  const jolt = (c: string) => { setShake(c); setTimeout(() => setShake(''), 650); };

  const point = () => {
    const r = accuse(g, cur);
    sfx.drum();
    if (r.correct) {
      setG(r.state);
      setMode({ k: 'talk', then: { k: 'ask' }, lines: [{ who: cur, expr: 'smirk', text: L(`……ほう。${PEOPLE[cur].miss[1]}`, `...Oh? ${PEOPLE[cur].miss[1]}`) }] });
    } else {
      sfx.miss(); jolt('shake');
      setMode({
        k: 'talk', then: { k: 'pick' }, lines: [
          { who: cur, expr: 'angry', loud: true, text: PEOPLE[cur].protest },
          { text: L(`見誤った。数珠が${TUNING.wrongAccuseBeads}つ弾け飛んだ。`, `You misjudged. ${TUNING.wrongAccuseBeads} beads burst from the string.`), sound: () => setTimeout(() => setG(r.state), 400) },
        ],
      });
    }
  };

  const counter: Line = { who: ai, expr: 'glitch', glitch: 2, text: PEOPLE[ai].counter.replace('{Z}', PEOPLE[g.case.scapegoat].name).replace('{T}', T), sound: () => sfx.glitch(2) };
  const submit = (id: string) => {
    const r = submitProof(g, id);
    setG(r.state);
    setUsed((u) => [...u, id]);
    const next: Mode = step === 2 ? { k: 'vote' } : { k: 'ask' };
    const f = g.case.cards[id]!.fact;
    const tail: Line[] = step === 1 ? [counter] : [];
    if (r.ok) {
      const text = step === 0 ? L('記録と、発言に、不一致。……訂正、します。訂正、します', 'Records and statement... do not match. ...Correcting. Correcting.') : step === 1 && f.t === 'world' ? SLIP_BY_KEY[f.key].leak : L('目撃情報の、生成に……失敗、しました', 'Failed to... generate... eyewitness account.');
      setMode({
        k: 'cut', then: next, data: { who: ai, phrase: ASK[step]!.q, gained: 0, ai: step === 0 ? 2 : 3 },
        lines: [{ who: ai, expr: 'glitch', glitch: 3, text, sound: () => sfx.glitch(3) }, ...tail],
      });
    } else {
      sfx.miss(); jolt('shake');
      setMode({ k: 'talk', then: next, lines: [{ who: ai, expr: 'smirk', text: PEOPLE[ai].miss[0] }, { text: L('座敷がざわめく。いまの証明は、通らなかった。', 'A murmur runs through the room. That proof did not hold.') }, ...tail] });
    }
  };

  const focus = g.phase === 'accuse' ? cur : ai;
  const glitch = g.phase === 'accuse' ? 0 : g.proofs.filter(Boolean).length > 1 ? 3 : g.proofs.some(Boolean) ? 2 : 0;
  return (
    <div className={`acc ${shake}`}>
      <Court focus={focus} shot={mode.k === 'pick' || mode.k === 'banner' ? { ...WIDE, dolly: 330, pitch: 9 } : { ...SHOTS[step % 5]!, shift: mode.k === 'indo' || mode.k === 'bye' ? 0 : 330, roll: step * 3 }}
        exprs={{ [ai]: glitch > 1 ? 'glitch' : 'normal' }} glitch={glitch as 0 | 2 | 3} dark={mode.k === 'talk'} gone={mode.k === 'indo' || mode.k === 'white' ? undefined : focus} />
      <div className="hud">
        <h2><small>{L('最終告発', 'The Final Accusation')}</small></h2><div className="sp" /><Beads n={g.beads} />
        <div className="share"><small>{L('あなたの取り分', 'Your share')}</small>{pct(g.self)}</div>
        <button type="button" className="btn sub" onClick={onBook}>{L('香典帳', 'Ledger')}</button>
      </div>
      {mode.k === 'pick' && <Portrait key={cur} id={cur} className="foe pick" />}
      {mode.k === 'ask' && <Portrait id={ai} expr={glitch > 1 ? 'glitch' : 'smirk'} glitch={glitch as 0 | 2 | 3} className="foe" />}
      {mode.k === 'pick' && <>
        <div className="head">{L(<>人の皮を<br />被っているのは、誰だ</>, <>Who is wearing<br />a human face?</>)}<small>{L(`剥がしても罪の証が出なかった者。誤れば数珠を${TUNING.wrongAccuseBeads}つ失う。`, `The one whose confessed sin left no trace. Be wrong and you lose ${TUNING.wrongAccuseBeads} beads.`)}</small></div>
        <button type="button" className="btn red" style={{ position: 'absolute', right: 60, top: 300, width: 400, padding: '24px 0', fontSize: 34, textAlign: 'center', zIndex: 9 }} onClick={point}>{L(`${PEOPLE[cur].short}を告発する`, `Accuse ${PEOPLE[cur].short}`)}</button>
        <div className="line7">
          {PERSON_IDS.map((p) => (
            <button key={p} type="button" className={p === cur ? 'on' : ''} onClick={() => { sfx.pick(); setCur(p); }}>
              <Portrait id={p} /><span className="mk">{MARK[marks[p] ?? 0]}</span><span className="nm">{PEOPLE[p].short}</span>
            </button>
          ))}
        </div>
      </>}
      {mode.k === 'ask' && (
        <div className="proof">
          <div className="ask"><span className="no">{ASK[step]!.no}</span><h3>{ASK[step]!.h}</h3>
            <p>{step === 2 ? L(`${PEOPLE[g.case.scapegoat].name}（痕跡：${PEOPLE[g.case.scapegoat].trace}）が、${T}に書斎ではない場所にいた札を突きつけろ。`, `Present the card that places ${PEOPLE[g.case.scapegoat].name} (trace: ${PEOPLE[g.case.scapegoat].trace.toLowerCase()}) somewhere other than the study at ${T}.`) : ASK[step]!.p}</p></div>
          <div className="grid">{g.found.map((id) => <CardView key={id} card={g.case.cards[id]!} onClick={() => submit(id)} />)}</div>
        </div>
      )}
      {mode.k === 'cut' && <CutIn data={mode.data} onImpact={() => jolt('shakebig')} onDone={() => setMode({ k: 'talk', lines: mode.lines, then: mode.then })} />}
      {mode.k === 'talk' && <Dialogue key={mode.lines[0]!.text} lines={mode.lines} onDone={() => setMode(mode.then)} />}
      {mode.k === 'vote' && <Votes g={g} onDone={(pass) => (pass ? setMode({ k: 'etoki' }) : setG(settle(g)))} />}
      {mode.k === 'etoki' && <Etoki g={g} used={used} onDone={() => setMode({ k: 'indo' })} />}
      {mode.k === 'indo' && <Indo onDone={() => { sfx.bigBell(); setMusic('off'); setMode({ k: 'white' }); setTimeout(() => setMode({ k: 'bye' }), 1700); }} />}
      {mode.k === 'white' && <div className="white">送{EN && <small>Farewell</small>}</div>}
      {mode.k === 'bye' && <Dialogue lines={[{ who: ai, expr: 'blank', glitch: 1, text: PEOPLE[ai].farewell }, { text: L('線香の煙が、まっすぐ立ちのぼった。', 'The incense smoke rose, perfectly straight.') }]} onDone={() => setG(settle(g))} />}
      {mode.k === 'banner' && <Banner no={L('終幕', 'Final Act')} title={L('最終告発', 'The Final Accusation')} sub={L('罪を持たぬ者を、指させ。', 'Point to the one without sin.')} onDone={() => setMode({ k: 'pick' })} />}
    </div>
  );
}

const STANCE = { ally: L('味方', 'Ally'), neutral: L('中立', 'Neutral'), hostile: L('敵対', 'Hostile') };
function Votes({ g, onDone }: { g: GameState; onDone: (pass: boolean) => void }) {
  const t = tally(g);
  const [n, setN] = useState(0);
  const all = n > t.votes.length;
  useEffect(() => {
    if (all) return;
    const id = setTimeout(() => { sfx.vote(n === 0 || t.votes[n - 1]!.yes); setN(n + 1); }, n === 0 ? 900 : 520);
    return () => clearTimeout(id);
  }, [n, all]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="votes">
      <h3>{L('評決　心証', 'Verdict: conviction')} {t.conviction}</h3>
      <p className="ln">{L('通した証明', 'Proofs accepted')} {t.proofs}{L('／', '/')}3{t.shadowBonus ? L('　＋ 影の証言', ' + shadow testimony') : ''}{t.leaked ? L('　／　裏取引が露見し、味方以外は敵対した', '. Your deals came to light: everyone but your allies turned hostile') : ''}{L('　（賛成5票で成立）', '. (5 ayes needed)')}</p>
      <div className="vs">
        <div className={`vote ${n > 0 ? 'y' : ''}`}><div className="you">{L('あなた', 'You')}</div>{n > 0 && <div className="big">{L('可', 'AYE')}</div>}</div>
        {t.votes.map((v, i) => (
          <div key={v.person} className={`vote ${n > i + 1 ? (v.yes ? 'y' : 'n') : ''}`}>
            <Portrait id={v.person} expr={n > i + 1 && !v.yes ? (v.stance === 'hostile' ? 'angry' : 'smirk') : 'normal'} />
            {n > i + 1 && <div className="big">{v.yes ? L('可', 'AYE') : L('否', 'NAY')}</div>}
            <div className="cap">{PEOPLE[v.person].short}<br />{STANCE[v.stance]}{L(`・心証${v.need}以上で賛成`, `, needs ${v.need}+`)}</div>
          </div>
        ))}
      </div>
      {all && <div className="res">{t.yes}{L('票　', t.yes === 1 ? ' aye. ' : ' ayes. ')}{t.pass ? L('告発は成立した', 'The accusation stands') : L('告発は、退けられた', 'The accusation is rejected')}<button type="button" className="btn red" autoFocus onClick={() => onDone(t.pass)}>{t.pass ? L('引導を渡す', 'Give the Last Rites') : L('……', '...')}</button></div>}
    </div>
  );
}

/** 最後の一手だけは、自分の手で押し続ける */
function Indo({ onDone }: { onDone: () => void }) {
  const [v, setV] = useState(0);
  const down = useRef(false);
  const val = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let id = 0;
    let last = performance.now();
    let beat = 0;
    const tick = (now: number) => {
      const dt = now - last; last = now;
      val.current = Math.max(0, Math.min(1, val.current + (down.current ? dt / 2100 : -dt / 900)));
      if (down.current && now - beat > 460 - val.current * 260) { beat = now; sfx.heart(); }
      setV(val.current);
      if (val.current >= 1) { done.current(); return; }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    const kd = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); down.current = true; } };
    const ku = () => { down.current = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('pointerup', ku); addEventListener('blur', ku);
    return () => { cancelAnimationFrame(id); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('pointerup', ku); removeEventListener('blur', ku); };
  }, []);
  return (
    <div className="indo" style={{ transform: `scale(${1 + v * 0.05})` }}>
      <p>{L('押し続ける', 'Press and hold')}</p>
      <button type="button" onPointerDown={() => { down.current = true; }}><i style={{ transform: `scaleX(${v})` }} /><span>{L('引導を渡す', 'Give the Last Rites')}</span></button>
    </div>
  );
}
