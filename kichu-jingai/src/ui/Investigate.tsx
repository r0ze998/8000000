import { useEffect, useMemo, useRef, useState } from 'react';
import {
  missingKeys, PEOPLE, ROOMS, search, startDebate, TUNING, type GameState, type PersonId, type Card, type RoomId, type SearchResult, type Spot,
} from '../engine';
import { setMusic, sfx } from './audio';
import { Banner, Beads, CardView, Dialogue, pct, Portrait, useAdvance, yen } from './bits';
import { Motes } from './fx';
import { roomUrl } from './rooms';

export const NUM = ['一', '二', '三'];
const POS: [number, number][] = [[50, 33], [45, 63], [56, 61], [7.5, 50], [93, 50], [50, 48]];

const KIND: Record<Card['kind'], React.ReactNode> = {
  sighting: <>朱の下線は、<b>本人しか残さない痕跡</b>。誰のものかは香典帳で確かめられる。</>,
  empty: <>その刻、その場所には<b>誰もいなかった</b>。いたと言い張る者がいれば、嘘だ。</>,
  slip: <>昨夜、<b>本当に起きたこと</b>。体験したふりをする者を、これで斬れる。</>,
  body: <>人間の体なら、<b>必ず残るはずのもの</b>。残さなかった者がいる。</>,
};

function Found({ result, onClose }: { result: SearchResult; onClose: () => void }) {
  useEffect(() => {
    if (result.type === 'card') sfx.card(); else if (result.type === 'money') sfx.coin(); else sfx.bell();
  }, [result]);
  useAdvance(onClose);
  const text: Record<string, [string, string]> = {
    card: ['札を得た', ''],
    money: ['隠し金', result.type === 'money' ? `帳簿に載っていない金を見つけた。あなたの取り分 ＋${pct(result.amount)}（${yen(result.amount)}）` : ''],
    bead: ['数珠の珠', '畳の隙間に落ちていた珠を通し直した。数珠がひとつ増えた。'],
    rumor: ['噂', result.type === 'rumor' ? `柱の陰で聞いた。「${PEOPLE[result.person].name}は、次の座で嘘をつくつもりだ」` : ''],
    none: ['', ''],
  };
  const [h, t] = text[result.type]!;
  return (
    <div className="found" onClick={onClose}>
      <div className="in">
        {result.type === 'card' && <CardView card={result.card} big />}
        <div><h3>{h}</h3><p className="n">{result.type === 'card' ? KIND[result.card.kind] : t}</p></div>
      </div>
    </div>
  );
}

export function Investigate({ g, setG, onBook }: { g: GameState; setG: (g: GameState) => void; onBook: () => void }) {
  const act = g.case.acts[g.act]!;
  const [intro, setIntro] = useState(true);
  const [room, setRoom] = useState<RoomId>(act.rooms[0]!);
  const [res, setRes] = useState<SearchResult | null>(null);
  const [talk, setTalk] = useState<PersonId | null>(null);
  const [leave, setLeave] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  useEffect(() => { setMusic('quiet'); }, []);

  // マウスに合わせて背景と人物をずらし、奥行きを出す
  const parallax = (e: React.PointerEvent) => {
    const x = e.clientX / innerWidth - 0.5;
    const y = e.clientY / innerHeight - 0.5;
    view.current?.style.setProperty('--mx', String(x));
    view.current?.style.setProperty('--my', String(y));
  };
  const placed = useMemo(() => {
    const m = new Map<RoomId, { s: Spot; x: number; y: number }[]>();
    for (const r of act.rooms) {
      m.set(r, act.spots.filter((s) => s.room === r).map((s, i) => ({ s, x: POS[i]![0], y: POS[i]![1] })));
    }
    return m;
  }, [act]);
  const open = (s: Spot) => {
    const r = search(g, s.id);
    if (r.result.type === 'none') { sfx.miss(); return; }
    setG(r.state);
    setRes(r.result);
  };
  const missing = missingKeys(g).length;
  const go = () => { setG(startDebate(g).state); };
  const people = act.present[room] ?? [];
  const busy = intro || res || talk || leave;

  return (
    <div className={`inv ${talk ? 'talking' : ''}`} ref={view} onPointerMove={parallax}>
      <div className="roomview" style={{ backgroundImage: roomUrl(room), transform: 'translate(calc(var(--mx,0)*-22px),calc(var(--my,0)*-14px))' }} />
      <Motes key={room} kind={room === 'garden' ? 'rain' : 'dust'} n={room === 'garden' ? 150 : 46} />
      <div className="people">
        {people.map((p, i) => (
          <button key={p} type="button" className="stand" tabIndex={busy ? -1 : 0} aria-label={`${PEOPLE[p].name}と話す`}
            style={{ left: people.length === 1 ? 590 : 200 + i * 760, transform: `translateX(calc(var(--mx,0)*${-60 - i * 20}px))` }}
            onClick={() => { sfx.ok(); setTalk(p); }}>
            <Portrait id={p} /><span className="nm">{PEOPLE[p].short}</span>
          </button>
        ))}
      </div>
      {(placed.get(room) ?? []).map(({ s, x, y }) => {
        const done = g.opened.includes(s.id);
        return (
          <button key={s.id} type="button" disabled={done || g.ap <= 0} className={`spot ${s.kind === 'key' ? 'key' : ''} ${done ? 'done' : ''}`}
            style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(calc(var(--mx,0)*-34px),calc(var(--my,0)*-20px))' }}
            aria-label={s.kind === 'key' ? '気配の強い場所を調べる' : '寄り道を調べる'} onMouseEnter={sfx.hover} onClick={() => open(s)}>
            <i /><b>{done ? '済' : s.kind === 'key' ? '調' : '？'}</b>
          </button>
        );
      })}
      <div className="hud">
        <h2><small>{NUM[g.act]}幕・捜査</small>{ROOMS[room].name}</h2>
        <div className="sticks" role="img" aria-label={`残り手数${g.ap}`}>{Array.from({ length: act.ap }, (_, i) => <i key={i} className={i < g.ap ? '' : 'off'} />)}<span>手数 {g.ap}</span></div>
        <div className="sp" /><Beads n={g.beads} />
        <div className="share"><small>あなたの取り分</small>{pct(g.self)}</div>
        <button type="button" className="btn sub" onClick={onBook}>香典帳</button>
      </div>
      <div className="map">
        {act.rooms.map((r) => (
          <button key={r} type="button" className={`tab ${r === room ? 'on' : ''}`} onClick={() => { sfx.page(); setRoom(r); }}>
            {ROOMS[r].name}<span className="dots">{placed.get(r)!.filter(({ s }) => !g.opened.includes(s.id)).map(({ s }) => <i key={s.id} className={s.kind === 'key' ? 'k' : ''} />)}</span>
          </button>
        ))}
        <button type="button" className={`btn ${missing ? 'sub' : 'red'}`} onClick={() => (missing || g.ap > 0 ? setLeave(true) : go())}>論戦へ</button>
      </div>
      {talk && <Dialogue key={talk} lines={[{ who: talk, expr: 'normal', text: g.case.people[talk].isAI ? PEOPLE[talk].talkAI[g.act]! : PEOPLE[talk].talk[g.act]! }]} onDone={() => setTalk(null)} />}
      {res && <Found result={res} onClose={() => setRes(null)} />}
      {leave && (
        <div className="panel" role="dialog"><div className="sheet"><h3>座敷へ戻りますか</h3>
          <p style={{ fontSize: 21, lineHeight: 1.7, fontWeight: 700 }}>{missing ? `まだ見つけていない札が${missing}枚ある。灰谷が届けてくれるが、1枚につき取り分を${pct(TUNING.deliveryFee)}取られる。` : `重要な札はすべて揃った。手数があと${g.ap}残っている。`}</p>
          <div className="row"><button type="button" className="btn" autoFocus onClick={go}>論戦を始める</button><button type="button" className="btn" onClick={() => setLeave(false)}>まだ調べる</button></div>
        </div></div>
      )}
      {intro && <Banner no={`${NUM[g.act]}幕`} title="捜査" sub="朱い気配に、札がある。手数は限られている。" onDone={() => setIntro(false)} />}
    </div>
  );
}
