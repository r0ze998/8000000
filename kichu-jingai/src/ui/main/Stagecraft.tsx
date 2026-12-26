import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { PEOPLE, PERSON_IDS, type PersonId } from '../../engine';
import { sfx } from '../audio';
import { nameOf, Portrait, useAdvance, useSpeech } from '../bits';
import { Court, type Shot } from '../Court';
import { Motes } from '../fx';
import { L } from '../lang';
import { roomUrl, stageUrl } from '../rooms';
import type { Beat, Cam, Place, Staging, Who } from '../story';
import { PAPERS } from './script';

/** 舞台の動き。カメラ・立ち位置・間を、脚本の指定だけで動かす */

const easing = 'cubic-bezier(.33,0,.2,1)';
/** 注視点を保ったまま寄る。k は手前にあるものほど大きく、奥行きの差になる */
export function camStyle(c: Cam | undefined, k = 1): CSSProperties | undefined {
  if (!c) return undefined;
  const z = 1 + (c.z - 1) * k;
  return { transform: `translate(${(1 - z) * ((c.x ?? 50) - 50)}%,${(1 - z) * ((c.y ?? 50) - 50)}%) scale(${z})`, transition: `transform ${c.ms ?? 900}ms ${easing}` };
}

const lit: Shot = { pitch: -3, dolly: 600, roll: 0, shift: -250 }, far: Shot = { pitch: -9, dolly: 60, roll: 0, shift: 0 };
/** 円座。灯りの輪が、喋る者へ移っていく */
function Ring({ ring, away }: { ring: NonNullable<Staging['ring']>; away?: PersonId }) {
  const i = PERSON_IDS.indexOf(ring.who);
  return <div className={`enza ${ring.lit ? 'lit' : ''}`}><Court focus={ring.who} shot={ring.lit ? { ...lit, roll: i % 2 ? 4 : -4 } : far} dark gone={away} /><i className="pool" /></div>;
}

function Actors({ dir, talking }: { dir: Staging; talking?: Who }) {
  const a = dir.actor;
  if (!a) return null;
  return (
    <div className="actors" style={camStyle(dir.cam, 1.5)}>
      {a.pose === 'shield' && <div className="behind"><Portrait id="hina" expr="normal" talking={talking === 'hina'} /></div>}
      <div className={`actor p-${a.pose}`}><Portrait id={a.who} expr={a.expr ?? 'normal'} talking={talking === a.who} /></div>
    </div>
  );
}

const DRAFTS: [string, string][] = [
  ['11/28', L('話があるんだけど', 'Can we talk?')], ['11/30', L('今日、何時に帰る？', 'What time are you home today?')], ['12/04', L('学校のことで', 'It’s about school')],
  ['12/11', L('怒らないで聞いて', 'Please don’t get mad')], ['12/19', L('ごはん、ひとりで食べたよ', 'I ate by myself again')], ['12/27', L('もういい', 'Never mind')],
];
function Phone({ post }: { post: boolean }) {
  return (
    <div className={`phone ${post ? 'outbox' : ''}`}>
      <div className="screen">
        <header><small>{L('宛先', 'To')}</small><b>{L('お父さん', 'Dad')}</b><em>{L('下書き 31', 'Drafts 31')}</em></header>
        <ul>{DRAFTS.map(([d, t], i) => <li key={d} style={{ animationDelay: `${0.4 + i * 0.32}s` }}><small>{d}</small><p>{t}</p><i>{L('未送信', 'Not sent')}</i></li>)}</ul>
        <section><small>{L('昨日 7:02　送信済み', 'Yesterday 7:02. Sent')}</small><p>{L(<>じいじが死んだ。<br />通夜は今夜。<br />席、あけとくね</>, <>Gramps died.<br />The wake is tonight.<br />I’ll save you a seat</>)}</p></section>
      </div>
    </div>
  );
}

/** 芳名帳。九行目の続柄だけが、玄蔵の字で埋まっている */
function Book({ view, picks }: { view?: string; picks: Record<string, string> }) {
  const kin = picks.kin === 'child' ? L('子', 'Child') : picks.kin === 'stranger' ? L('他人', 'Stranger') : '';
  const rows = [...PERSON_IDS.map((p) => ({ n: PEOPLE[p].name, r: PEOPLE[p].role, c: '' })), { n: L('あなた', 'You'), r: kin, c: `me ${view === 'mine' ? 'at' : ''}` }, { n: picks.name ?? '', r: L('子', 'Child'), c: `fourth ${view === 'fourth' ? 'at' : ''}` }];
  return <div className={`gbook ${view ?? ''}`}><div className="leaf"><h4>{L('芳名帳', 'Guest Book')}</h4>{rows.map((r, i) => <div key={i} className={`gr ${r.c}`}><b>{r.n && <span key={r.n}>{r.n}</span>}</b><em>{r.r && <span key={r.r}>{r.r}</span>}</em></div>)}</div></div>;
}

/** 本編で増えた場所。ほかの場所は Prologue の Scenery が描く */
export function MainSet({ place, view, dir, talking, away, picks }: { place: Place; view?: string; dir: Staging; talking?: Who; away?: PersonId; picks: Record<string, string> }): ReactNode {
  const pic = (n: Parameters<typeof stageUrl>[0]) => <div className="pic" style={{ backgroundImage: `url("${stageUrl(n)}")` }} />;
  if (place === 'ring') return <Ring ring={dir.ring ?? { who: 'haitani', lit: false }} away={away} />;
  if (place === 'blue') return <div className="set blue camd"><div className="rig" style={camStyle(dir.cam)}>{pic('title')}</div><i className="pane2" /><Motes kind="dust" n={26} /><Actors dir={dir} talking={talking} /></div>;
  if (place === 'close' && dir.face) return (
    <div className={`closeup t-${dir.tint ?? 'red'}`}><div className="rig" style={camStyle(dir.cam)}><Portrait id={dir.face.who} expr={dir.face.expr ?? 'normal'} glitch={dir.face.glitch ?? 0} talking={talking === dir.face.who} /></div><i className="edge" /></div>
  );
  if (place === 'feet') return <div className="set feet camd"><div className="rig" style={camStyle(dir.cam)}>{pic('feet')}</div><Motes kind="petal" n={8} /></div>;
  if (place === 'morning') return (
    <div className="set morning camd"><div className="rig" style={camStyle(dir.cam)}>{pic('dawn')}</div><i className="glow" /><Motes kind="petal" n={12} />
      {dir.guest && dir.guest !== 'none' && <div className="actors" style={camStyle(dir.cam, 1.5)}><div className="actor p-face guest"><Portrait id="guest" expr={dir.guest} talking={talking === 'guest'} /></div></div>}
      <Actors dir={dir} talking={talking} />
    </div>
  );
  if (place === 'room' && dir.room) return (
    <div className={`set room camd mood-${dir.mood ?? 'warm'} ${view === 'shoes' ? 'shoes' : ''}`}><div className="rig" style={camStyle(dir.cam)}><div className="pic" style={{ backgroundImage: dir.art ? `url("${stageUrl(dir.art)}")` : roomUrl(dir.room) }} /></div><i className="veil2" />{dir.motes && <Motes kind={dir.motes} n={{ rain: 150, snow: 90, sakura: 34, petal: 12, ember: 30, dust: 34 }[dir.motes]} />}</div>
  );
  if (place === 'inside') return <div className="set inside camd"><div className="rig" style={camStyle(dir.cam)}><div className="pic" style={{ backgroundImage: roomUrl('kura') }} /><i className="gap" /></div><i className="puff" /><Motes kind="dust" n={18} /></div>;
  if (place === 'keep' && dir.keep) return <div className="set keep camd"><div className="rig" style={camStyle(dir.cam)}>{pic(`keep-${dir.keep}`)}</div><i className="veil2" /><Motes kind="dust" n={22} /></div>;
  if (place === 'phone') return <div className="set phoneset"><Phone post={view === 'post'} /></div>;
  if (place === 'book') return <div className="set bookset"><Book view={view} picks={picks} /></div>;
  return null;
}

// ---------------------------------------------------------------- 間と仕掛け

/** 決めた時間だけ黙る。押せば縮む */
export function Hold({ ms, next }: { ms: number; next: () => void }) {
  const cb = useRef(next); cb.current = next;
  const born = useRef(performance.now());
  useEffect(() => { const id = setTimeout(() => cb.current(), ms); return () => clearTimeout(id); }, [ms]);
  useAdvance(() => { if (performance.now() - born.current > 220) next(); });
  return <i className="holding" data-hold />;
}

/** 一文字ずつの速さまで決めた、画面の人物の台詞 */
export function Bare({ who, name, parts, lead, onTalk, next }: { who: Who; name?: string; parts: [string, number][]; lead?: number; onTalk: (on: boolean) => void; next: () => void }) {
  const tw = useSpeech(parts, lead, true);
  useEffect(() => { onTalk(tw.shown.length > 0 && !tw.done); }, [tw.done, tw.shown.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onTalk(false), []); // eslint-disable-line react-hooks/exhaustive-deps
  useAdvance(() => (tw.done ? next() : tw.finish()));
  return <div className={`utter ${who === 'guest' ? 'gu' : ''}`}><small>{name ?? nameOf(who)}</small><p aria-live="polite">{tw.shown}<span className="ghost">{tw.text.slice(tw.shown.length)}</span></p><i className={`more ${tw.done ? 'on' : ''}`}>▼</i></div>;
}

/** 「罪」を筆順どおりに。十三画 */
const STROKES = [
  'M17 13L23 37', 'M17 14H82L77 37', 'M39 14L40 35', 'M60 14L59 35', 'M21 35H79',
  'M42 42V78Q40 91 22 98', 'M14 56H44', 'M16 69H44', 'M8 86L44 79', 'M60 42V101', 'M58 56H88', 'M58 69H87', 'M58 84H94',
];
export function StrokeSin({ still, next }: { still: boolean; next: () => void }) {
  const [n, setN] = useState(still ? STROKES.length : 0);
  const done = n >= STROKES.length;
  const cb = useRef(next); cb.current = next;
  useEffect(() => {
    if (still) return;
    if (done) { const id = setTimeout(() => cb.current(), 1500); return () => clearTimeout(id); }
    const id = setTimeout(() => { sfx.stroke(n); setN(n + 1); }, n === 0 ? 500 : n === 5 ? 380 : 185);
    return () => clearTimeout(id);
  }, [n, done, still]);
  useAdvance(() => (done ? next() : setN(STROKES.length)), !still);
  return (
    <svg className="strokes" viewBox="0 0 104 108" aria-label={L('罪', 'Sin')}>
      <defs><mask id="sinmask"><rect width="104" height="108" fill="#000" />{STROKES.map((d, i) => <path key={d} d={d} pathLength={1} className={i < n ? 'on' : ''} />)}{done && <rect className="whole" width="104" height="108" fill="#fff" />}</mask></defs>
      <text x="52" y="90" textAnchor="middle" fontSize="100" mask="url(#sinmask)">罪</text>
    </svg>
  );
}

/** 闇の中で息を数える。六つで止まる */
export function Breaths({ next }: { next: () => void }) {
  const [n, setN] = useState(0);
  const cb = useRef(next); cb.current = next;
  useEffect(() => {
    if (n >= 8) { const id = setTimeout(() => cb.current(), 1500); return () => clearTimeout(id); }
    const id = setTimeout(() => { if (n < 6) sfx.breath(n); else if (n === 7) sfx.heart(); setN(n + 1); }, n === 0 ? 500 : n < 6 ? 560 : 900);
    return () => clearTimeout(id);
  }, [n]);
  useAdvance(() => (n < 6 ? setN(6) : next()));
  return (
    <div className="counting"><b key={Math.min(n, 6)}>{n > 0 && L(['一', '二', '三', '四', '五', '六'], ['One', 'Two', 'Three', 'Four', 'Five', 'Six'])[Math.min(n, 6) - 1]}</b>
      {PERSON_IDS.map((p, i) => <i key={p} className={i === 6 ? (n >= 8 ? 'void on' : 'void') : i < n ? 'on' : ''} style={{ left: 170 + ((i * 3) % 7) * 190, top: 470 + (i % 3) * 50 }} />)}
    </div>
  );
}

/** 一度は信じた告白が、もう一度現れて、裂ける */
export function Tear({ text, next }: { text: string; next: () => void }) {
  const [cut, setCut] = useState(false);
  const cb = useRef(next); cb.current = next;
  useEffect(() => {
    const id = cut ? setTimeout(() => cb.current(), 1500) : setTimeout(() => { sfx.tear(); sfx.shatter(); setCut(true); }, L(1900, 2400));
    return () => clearTimeout(id);
  }, [cut]);
  useAdvance(() => { if (cut) next(); else { sfx.tear(); setCut(true); } });
  return <div className={`rent ${cut ? 'cut2' : ''}`}><div><p>{text}</p></div><div aria-hidden><p>{text}</p></div></div>;
}

const WROTE: (PersonId | undefined)[] = ['renji', 'hisako', 'chiyo', 'makabe', 'haitani', 'soichi'];
/** 七通の紙。めくるたびに、書いた者が少しだけ動く */
export function Papers({ gone, next }: { gone?: PersonId | null; next: () => void }) {
  const [i, setI] = useState(0);
  const [tell, setTell] = useState(false);
  const p = PAPERS[i]!, last = i === PAPERS.length - 1;
  useEffect(() => { if (last) { sfx.heart(); return; } sfx.page(); const id = setTimeout(() => setTell(true), L(1500, 2100)); return () => clearTimeout(id); }, [i, last]);
  useAdvance(() => { if (!tell && !last) setTell(true); else if (last) next(); else { setTell(false); setI(i + 1); } });
  return (
    <div className="papers"><div className="pile" aria-hidden>{PAPERS.slice(0, i).map((x, n) => <i key={x.hand} style={{ rotate: `${(n * 37) % 23 - 11}deg`, translate: `${(n * 13) % 20}px ${-n * 5}px` }} />)}</div>
      <div key={i} className={`slip h${p.hand}`}><p aria-live="polite">{p.text}</p></div>
      <div className="tell">{tell && <span key={i}>{gone && WROTE[i] === gone ? L(`${PEOPLE[gone].short}の座布団は、空いている。`, `${PEOPLE[gone].short}’s cushion was empty.`) : p.tell}</span>}</div><small className="count">{i + 1} / {PAPERS.length}</small><i className={`more ${tell || last ? 'on' : ''}`}>▼</i>
    </div>
  );
}

/** 直前までの指定を重ねて、いまの構図を得る */
export function staging(run: Beat[], i: number): Staging & { place: Place } {
  let from = 0;
  for (let k = i; k >= 0; k--) if (run[k]!.place) { from = k; break; }
  const out: Staging & { place: Place } = { place: run[from]!.place ?? 'black' };
  for (const b of run.slice(from, i + 1)) for (const key of ['cam', 'ring', 'face', 'actor', 'guest', 'tint', 'room', 'mood', 'motes', 'keep', 'art'] as const) if (b[key] !== undefined) Object.assign(out, { [key]: b[key] });
  return out;
}
