import { useEffect, useMemo, useRef, useState } from 'react';
import {
  canReveal, isShut, missingKeys, reveal, PEOPLE, ROOMS, search, startDebate, TUNING, type GameState, type PersonId, type Card, type RoomId, type SearchResult, type Spot,
} from '../engine';
import { ambience, setMusic, sfx } from './audio';
import { Banner, Beads, Dialogue, pct, Portrait, useAdvance, yen } from './bits';
import { Motes } from './fx';
import { Inspect } from './Inspect';
import { newAim, preloadLayers, Relit, ROOM_OPTICS, type Frame } from './Relit';
import { itemLayers, itemUrl, roomLayers } from './rooms';
import { isMain } from './main';
import { NOTES as MAIN_NOTES, TALK } from './main/banter';
import { grudge } from './main/act2';
import { kuraTalk, opened, resents, visit } from './main/kura';
import { Watch } from './main/Watch';
import { Play } from './Prologue';
import { ITEMS, ON_FATHER, SCENES } from './scene';
import { L } from './lang';

const NUM = ['一', '二', '三'];
export const actName = (i: number) => L(`${NUM[i]}幕`, `Act ${i + 1}`);
type Place = Exclude<RoomId, 'own'>;
type Point = { id: string; at: [number, number]; label: string; kind: 'key' | 'nook' | 'note'; spot?: Spot };

/** 札以外の見つけもの */
function Found({ result, onClose }: { result: SearchResult; onClose: () => void }) {
  useEffect(() => { if (result.type === 'money') sfx.coin(); else sfx.bell(); }, [result]);
  useAdvance(onClose);
  const [h, t] = result.type === 'money'
    ? [L('隠し金', 'Hidden money'), L(`帳簿に載っていない金を見つけた。あなたの取り分 ＋${pct(result.amount)}（${yen(result.amount)}）`, `You found money that is on no one’s books. Your share +${pct(result.amount)} (${yen(result.amount)})`)]
    : result.type === 'bead' ? [L('数珠の珠', 'A prayer bead'), L('落ちていた珠を通し直した。数珠がひとつ増えた。', 'You threaded a fallen bead back on. One more bead on your string.')]
      : result.type === 'rumor' ? [L('噂', 'A rumour'), L(`襖の向こうで、誰かが囁いた。「${PEOPLE[result.person].name}は、次の座で嘘をつくつもりだ」`, `A whisper from behind the door. “${PEOPLE[result.person].name} means to lie at the next debate.”`)] : ['', ''];
  return (
    <div className="found" onClick={onClose}>
      <div className="in">
        {result.type === 'rumor' ? <div className="pic shadowy"><Portrait id={result.person} /></div> : <div className="pic" style={{ backgroundImage: itemUrl(result.type === 'money' ? 'money' : 'bead') }} />}
        <div><h3>{h}</h3><p className="n">{t}</p></div>
      </div>
    </div>
  );
}

/** 玄蔵が残した、筆談の紙 */
function Note({ text, n, onClose }: { text: string; n: number; onClose: () => void }) {
  const born = useRef(performance.now());
  const close = () => { if (performance.now() - born.current > 350) onClose(); };
  useEffect(() => { sfx.page(); void document.fonts.load('400 60px "Yuji Boku"', text); }, [text]);
  useAdvance(close);
  return (
    <div className="notepaper" onClick={close}>
      <div className="sheet1"><p>{text.split(/(?<=[。、]|[.,] )/).map((s, i) => <span key={i} style={{ animationDelay: `${0.15 + i * 0.35}s` }}>{s}</span>)}</p></div>
      <div className="cap2"><b>{L('筆談の紙', 'A written note')}</b><small>{L(`玄蔵の字だ。これで${n}枚目`, `Genzo’s handwriting. Note no. ${n}`)}</small></div>
    </div>
  );
}

/** 話しかける。訊くことは二つ */
function Talk({ g, p, onClose }: { g: GameState; p: PersonId; onClose: () => void }) {
  const [line, setLine] = useState<{ text: string[]; k: number } | null>(null);
  const [asked, setAsked] = useState<number[]>([]);
  const d = PEOPLE[p];
  // 蔵の話のあとに、疑われたことの話が続く。約束を破られた者は、礼も軽口も言わない
  const store = kuraTalk(g, p), doubted = grudge(g, p);
  const first = [store, resents(g, p) ? undefined : doubted].filter((x) => x !== undefined);
  const ask = (k: number) => {
    sfx.ok(); setAsked((a) => [...a, k]);
    setLine({ k, text: k !== 0 ? [ON_FATHER[p][g.act]!] : first.length ? first : [(isMain(g) && TALK[p]?.[g.act as 0 | 1 | 2]) || (g.case.people[p].isAI ? d.talkAI : d.talk)[g.act]!] });
  };
  if (line) return <Dialogue key={line.k} lines={line.text.map((text) => ({ who: p, expr: 'normal' as const, text }))} onDone={() => setLine(null)} />;
  return (
    <div className="asking">
      <Portrait id={p} className="talker" />
      <div className="topics"><header><b>{d.name}</b><small>{d.role}</small></header>
        {[L('様子をうかがう', 'How are you holding up?'), L('父のことを訊く', 'Ask about your father')].map((t, k) => <button key={t} type="button" className={`topic ${asked.includes(k) ? 'was' : ''}`} autoFocus={k === 0} onClick={() => ask(k)}>{t}</button>)}
        <button type="button" className="topic out" onClick={() => { sfx.page(); onClose(); }}>{L('離れる', 'Leave')}</button>
      </div>
    </div>
  );
}

export function Investigate({ g, setG, onBook, notes, onNote }: {
  g: GameState; setG: (g: GameState) => void; onBook: () => void; notes: RoomId[]; onNote: (r: RoomId) => void;
}) {
  const act = g.case.acts[g.act]!;
  const [intro, setIntro] = useState(true);
  const [room, setRoom] = useState<Place>(act.rooms[0] as Place);
  const [ready, setReady] = useState(false);
  const [walking, setWalking] = useState(false);
  const [near, setNear] = useState<string | null>(null);
  const [card, setCard] = useState<Card | null>(null);
  const [res, setRes] = useState<SearchResult | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [talk, setTalk] = useState<PersonId | null>(null);
  const [leave, setLeave] = useState(false);
  /** 蔵の戸の前。行くたびに、声が弱くなる */
  const [door, setDoor] = useState<'' | 'visit' | 'open'>('');
  const been = useRef(0), shown = useRef(false), inside = useRef(g.kura?.who);
  const aim = useRef(newAim());
  const view = useRef<Frame | null>(null);
  const el = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };
  useEffect(() => { setMusic('quiet'); return () => { ambience('off'); timers.current.forEach(clearTimeout); }; }, []);
  useEffect(() => { ambience('rain', room === 'garden' ? 0.75 : 0.16); }, [room]);
  const layers = useMemo(() => roomLayers(room), [room]);
  const scene = SCENES[room];

  const points = useMemo<Point[]>(() => {
    const here = act.spots.filter((s) => s.room === room);
    const out: Point[] = here.map((s) => {
      if (s.kind === 'key') { const i = ITEMS[g.case.cards[s.cardId]!.art]!; return { id: s.id, at: i.at, label: i.place, kind: 'key', spot: s }; }
      const [label, at] = scene.nooks[(g.act + here.filter((x) => x.kind !== 'key').indexOf(s)) % scene.nooks.length]!;
      return { id: s.id, at, label, kind: 'nook', spot: s };
    });
    out.push({ id: 'note', at: scene.note.at, label: scene.note.place, kind: 'note' });
    return out.sort((a, b) => a.at[0] - b.at[0]);
  }, [act, room, scene, g.act, g.case.cards]);
  const isDone = (p: Point) => (p.spot ? g.opened.includes(p.id) : notes.includes(room));
  const people = (act.present[room] ?? []).filter((p) => !isShut(g, p));
  const busy = !!(intro || walking || card || res || note || talk || leave || door);
  const busyRef = useRef(busy); busyRef.current = busy;

  // 次の部屋と物証を、手前で読み込んでおく
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => {
      act.spots.forEach((s) => { if (s.room === room && s.kind === 'key' && !g.opened.includes(s.id)) preloadLayers(itemLayers(g.case.cards[s.cardId]!.art)); });
      act.rooms.forEach((r) => preloadLayers(roomLayers(r)));
    }, 400);
    return () => clearTimeout(id);
  }, [ready, room]); // eslint-disable-line react-hooks/exhaustive-deps

  const enter = (r: Place) => {
    if (r === room || walking) return;
    setWalking(true); setNear(null); sfx.steps(); aim.current.zoom = 1.3; aim.current.bright = 0;
    later(() => { sfx.shut(0.22); setReady(false); setRoom(r); aim.current = { ...newAim(), zoom: 1.12, bright: 0 }; }, 430);
  };
  const arrive = () => { setReady(true); setWalking(false); aim.current.zoom = 1; aim.current.bright = 1; };

  const frame = (f: Frame) => {
    view.current = f;
    for (const p of points) {
      const n = nodes.current.get(p.id);
      if (!n) continue;
      const [x, y] = f.place(p.at[0], p.at[1]);
      n.style.transform = `translate(${x * 1600}px,${y * 900}px)`;
      const d = Math.hypot(f.light[0] - p.at[0], (f.light[1] - p.at[1]) * 0.5625);
      n.style.setProperty('--near', String(Math.max(0, Math.min(1, 1.35 - d / 0.13))));
    }
    people.forEach((p, i) => {
      const n = nodes.current.get(p);
      if (!n) return;
      const px = i === 0 ? 0.86 : 0.14;
      n.style.setProperty('--lit', String(0.4 + 0.75 * Math.max(0, 1 - Math.abs(f.light[0] - px) / 0.45)));
      n.style.translate = `${-aim.current.look[0] * 70}px 0`;
    });
  };
  const look = (e: React.PointerEvent) => {
    if (busy || !el.current || !view.current) return;
    const b = el.current.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    aim.current.look = [x - 0.5, y - 0.5];
    aim.current.light = view.current.pick(x, y);
  };
  const hold = (p: Point) => { if (busyRef.current) return; if (near !== p.id) { setNear(p.id); sfx.hover(); } aim.current.light = p.at; };

  // 左右キーで、灯りを次の気配へ送る
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (busyRef.current || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      const open = points.filter((p) => !isDone(p));
      if (!open.length) return;
      const i = open.findIndex((p) => p.id === near);
      const q = open[(i + (e.key === 'ArrowRight' ? 1 : -1) + open.length + (i < 0 && e.key === 'ArrowLeft' ? 1 : 0)) % open.length]!;
      e.preventDefault(); nodes.current.get(q.id)?.focus(); hold(q);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  });

  const open = (p: Point) => {
    if (busyRef.current || isDone(p)) return;
    if (p.spot && g.ap <= 0) { sfx.miss(); return; }
    setWalking(true); busyRef.current = true; sfx.lean();
    aim.current.light = p.at; aim.current.focus = p.at; aim.current.zoom = 1.8;
    const back = () => { aim.current.zoom = 1; aim.current.focus = [0.5, 0.5]; };
    later(() => {
      setWalking(false); setNear(null);
      if (!p.spot) { onNote(room); setNote((isMain(g) && MAIN_NOTES[room]) || scene.note.text); back(); return; }
      const r = search(g, p.spot.id);
      setG(r.state);
      if (r.result.type === 'card') setCard(r.result.card); else setRes(r.result);
      back();
    }, 620);
  };
  const missing = missingKeys(g).length;
  const go = () => { setG(startDebate(g).state); };
  const left = (r: RoomId, key: boolean) => act.spots.filter((s) => s.room === r && !g.opened.includes(s.id) && (s.kind === 'key') === key);

  return (
    <div className={`inv ${talk ? 'talking' : ''} ${busy ? 'busy' : ''} ${door ? 'atdoor' : ''}`} ref={el} onPointerMove={look}>
      <Relit key={room} layers={layers} optics={ROOM_OPTICS} width={1600} height={900} aim={aim.current} onFrame={frame} onReady={arrive} className="view" />
      <Motes key={`m${room}`} kind={room === 'garden' ? 'rain' : 'dust'} n={room === 'garden' ? 150 : 46} />
      <div className={`people ${ready && !walking ? 'on' : ''}`}>
        {people.map((p, i) => (
          <button key={p} type="button" className="stand" tabIndex={busy ? -1 : 0} aria-label={L(`${PEOPLE[p].name}と話す`, `Talk to ${PEOPLE[p].name}`)} ref={(n) => { if (n) nodes.current.set(p, n); else nodes.current.delete(p); }}
            style={i === 0 ? { right: 10 } : { left: 10 + (i - 1) * 300 }} onClick={() => { if (!busyRef.current) { sfx.ok(); setTalk(p); } }}>
            <Portrait id={p} /><span className="nm">{PEOPLE[p].short}</span>
          </button>
        ))}
      </div>
      <div className={`points ${ready && !busy ? 'on' : ''}`}>
        {points.map((p) => !isDone(p) && (
          <button key={`${room}${p.id}`} type="button" ref={(n) => { if (n) nodes.current.set(p.id, n); else nodes.current.delete(p.id); }} tabIndex={busy ? -1 : 0}
            className={`point2 ${p.kind} ${near === p.id ? 'near' : ''} ${p.spot && g.ap <= 0 ? 'spent' : ''}`} aria-label={L(`${p.label}を調べる`, `Examine: ${p.label}`)}
            onPointerEnter={() => hold(p)} onFocus={() => hold(p)} onPointerLeave={() => setNear(null)} onClick={() => open(p)}>
            <i /><span>{p.label}<small>{p.kind === 'note' ? L('手数いらず', 'Free') : g.ap > 0 ? L('調べる', 'Examine') : L('手数がない', 'No moves left')}</small></span>
          </button>
        ))}
      </div>
      <div className="hud">
        <h2><small>{actName(g.act)}{L('・捜査', ': Investigation')}</small>{ROOMS[room].name}</h2>
        <div className="sticks" role="img" aria-label={L(`残り手数${g.ap}`, `Moves left: ${g.ap}`)}>{Array.from({ length: act.ap }, (_, i) => <i key={i} className={i < g.ap ? '' : 'off'} />)}<span>{L('手数', 'Moves')} {g.ap}</span></div>
        <div className="sp" /><Beads n={g.beads} />
        <div className="share"><small>{L('あなたの取り分', 'Your share')}</small>{pct(g.self)}</div>
        <button type="button" className="btn sub" onClick={onBook}>{L('香典帳', 'Ledger')}</button>
      </div>
      {ready && !intro && <p key={`e${room}`} className="enterline">{scene.enter}</p>}
      <Watch g={g} />
      <div className="map">
        {act.rooms.map((r) => (
          <button key={r} type="button" className={`tab ${r === room ? 'on' : ''}`} onClick={() => enter(r as Place)}>
            {ROOMS[r].name}<span className="dots">{left(r, true).map((s) => <i key={s.id} className="k" />)}{left(r, false).map((s) => <i key={s.id} />)}{!notes.includes(r) && <i className="w" />}</span>
          </button>
        ))}
        {isShut(g) && <button type="button" className="tab kura" onClick={() => { if (busyRef.current) return; sfx.steps(); setDoor('visit'); }}>{L('蔵の戸の前', 'The Storehouse')}</button>}
        <button type="button" className={`btn ${missing ? 'sub' : 'red'}`} onClick={() => (missing || g.ap > 0 ? setLeave(true) : go())}>{L('論戦へ', 'To the Debate')}</button>
      </div>
      {card && <Inspect card={card} onClose={() => setCard(null)} />}
      {res && <Found result={res} onClose={() => setRes(null)} />}
      {note && <Note text={note} n={notes.length} onClose={() => setNote(null)} />}
      {talk && <Talk key={talk} g={g} p={talk} onClose={() => setTalk(null)} />}
      {door === 'visit' && <Play key="visit" beats={visit(g.kura!.who, been.current, canReveal(g, g.kura!.who), g.swap)} onChoose={(_, v) => { shown.current = v === 'open'; }} onDone={() => {
        been.current++;
        if (shown.current) { setG(reveal(g, g.kura!.who)); setDoor('open'); } else { setDoor(''); setMusic('quiet'); ambience('rain', room === 'garden' ? 0.75 : 0.16); }
      }} />}
      {door === 'open' && <Play key="open" beats={opened(inside.current!, g.swap && 'later')} onDone={() => { setDoor(''); setMusic('quiet'); ambience('rain', 0.16); }} />}
      {leave && (
        <div className="panel" role="dialog"><div className="sheet"><h3>{L('座敷へ戻りますか', 'Return to the parlour?')}</h3>
          <p style={{ fontSize: 21, lineHeight: 1.7, fontWeight: 700 }}>{missing ? L(`まだ見つけていない札が${missing}枚ある。灰谷が届けてくれるが、1枚につき取り分を${pct(TUNING.deliveryFee)}取られる。`, `Cards you haven’t found: ${missing}. Haitani will bring them to you, for ${pct(TUNING.deliveryFee)} of your share per card.`) : L(`重要な札はすべて揃った。手数があと${g.ap}残っている。`, `You have every key card. Moves left: ${g.ap}.`)}</p>
          <div className="row"><button type="button" className="btn" autoFocus onClick={go}>{L('論戦を始める', 'Start the Debate')}</button><button type="button" className="btn" onClick={() => setLeave(false)}>{L('まだ調べる', 'Keep Looking')}</button></div>
        </div></div>
      )}
      {intro && <Banner no={actName(g.act)} title={L('捜査', 'Investigation')} sub={L('灯りをかざし、朱い気配を追え。手数は限られている。', 'Raise your light and follow the red glimmers. Your moves are limited.')} onDone={() => setIntro(false)} />}
    </div>
  );
}
