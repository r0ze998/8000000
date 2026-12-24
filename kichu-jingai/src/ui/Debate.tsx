import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  burnOut, dealAmount, endDebate, exposeAmount, liesLeft, liveStatements, PEOPLE, press, resolveSecret, ROOMS, SECRETS, SLIP_BY_KEY, strike,
  TUNING, type GameState, type PersonId, type PressHint, type Statement,
} from '../engine';
import { setHeat, setMusic, setSlow, sfx } from './audio';
import { Banner, Beads, CardView, Dialogue, pct, plain, Portrait, yen, type Line } from './bits';
import { Court, SHOTS } from './Court';
import { CutIn, type CutData } from './CutIn';
import { NUM } from './Investigate';
import { useSettings } from './settings';

/** 時間の調整値。すべてミリ秒、または発言内の割合 */
const TIME = {
  base: 5400, perChar: 52, relaxed: 1.8,
  shown: 0.4, dark: 0.5, fade: 0.77, gone: 0.93,
  incense: 160_000, pressCost: 14_000, slowRate: 0.32, slowBurn: 1.7,
} as const;

const HINT: Record<PressHint, string> = {
  truth: '言い淀みはない。……嘘の気配はしない',
  elsewhere: '目が泳いだ。別の場所に、本人の痕跡があるはずだ',
  notThere: 'その部屋の様子を答えられない。部屋の札を当ててみろ',
  neverLived: '妙に決まり文句だ。本当に、それを体験したのか？',
};

type Mode =
  | { k: 'banner' } | { k: 'tut' } | { k: 'run' }
  | { k: 'cut'; data: CutData; then: Line[] }
  | { k: 'talk'; lines: Line[]; after: 'choice' | 'resume' | 'end' }
  | { k: 'choice'; who: PersonId };

const parts = (t: string) => {
  const m = /^(.*?)\[\[(.+?)\]\](.*)$/s.exec(t)!;
  // 句読点が行頭に落ちないよう、急所の側へ寄せる
  const tail = /^[。、！？…]+/.exec(m[3]!)?.[0] ?? '';
  return { pre: m[1]!, phrase: m[2]! + tail, post: m[3]!.slice(tail.length), bare: m[2]! };
};

function aftermath(g: GameState, st: Statement, cardName: string | null): Line[] {
  const p = st.speaker;
  const c = g.case;
  if (st.lie === 'secret' || st.lie === 'aiAlibi') {
    const s = SECRETS.find((x) => x.id === c.people[p].secretId)!;
    const out: Line[] = [];
    if (st.claim.t === 'experienced') out.push({ who: p, expr: 'shaken', text: PEOPLE[p].slipConfess });
    out.push({ who: p, expr: 'shaken', text: s.confession[0] }, { who: p, expr: 'normal', text: s.confession[1] });
    if (cardName) out.push({ text: `震える手で、証拠を差し出した。札「${cardName}」を得た。`, sound: sfx.card });
    return out;
  }
  const room = st.claim.t === 'at' ? ROOMS[st.claim.room].name : '';
  if (st.lie === 'aiCover') {
    return [
      { text: `${room}には、誰もいなかった。白状したはずの罪に、裏がない。` },
      { who: p, expr: 'shaken', glitch: 2, text: `……いた。${room}に、いた。いた、はず、だ`, sound: () => sfx.glitch(2) },
      { text: '一瞬、声が割れた。座敷の誰もが、聞かなかったふりをした。' },
    ];
  }
  const slip = c.cards[Object.keys(c.cards).find((k) => { const f = c.cards[k]!.fact; return f.t === 'world' && st.claim.t === 'experienced' && f.key === st.claim.key; })!]!;
  if (st.lie === 'aiSlip') {
    return [
      { who: p, expr: 'glitch', glitch: 2, text: LEAK(st), sound: () => sfx.glitch(2) },
      { text: `「${slip.name}」。体験していない者の、もっともらしい作り話だ。……まだ、言い逃れる気でいる。` },
    ];
  }
  return [
    { who: p, expr: 'glitch', glitch: 3, text: LEAK(st), sound: () => sfx.glitch(3) },
    { text: '蝋燭が、いっせいに揺れた。' },
  ];
}
const LEAK = (st: Statement) => (st.claim.t === 'experienced' ? SLIP_BY_KEY[st.claim.key].leak : '');

const ENDING = [
  '三つの嘘が剥がれた。だが、出てきた罪が本物とは限らない。裏を取る必要がある。',
  'ひとつだけ、裏のない告白があった。次は、人間かどうかを問う。',
  '嘘はすべて剥がれた。あとは、指を差すだけだ。',
];

export function Debate({ g, setG, onBook, paused }: { g: GameState; setG: (g: GameState) => void; onBook: () => void; paused: boolean }) {
  const { relaxed } = useSettings();
  const round = g.case.rounds[g.act]!;
  const [mode, setMode] = useState<Mode>({ k: 'banner' });
  const [idx, setIdx] = useState(0);
  const [sel, setSel] = useState(0);
  const [, frame] = useState(0);
  const [slow, setSlowUi] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [miss, setMiss] = useState<{ n: number; line: string } | null>(null);
  const [shake, setShake] = useState('');
  const clock = useRef({ t: 0, burn: 0, last: 0, slow: false });

  const live = liveStatements(g);
  const st = live[idx % Math.max(1, live.length)];
  const running = mode.k === 'run' && !paused && !miss && !!st;
  const full = TIME.incense * (relaxed ? TIME.relaxed : 1);
  const dur = st ? (TIME.base + plain(st.text).length * TIME.perChar) * (relaxed ? TIME.relaxed : 1) : 1;
  const prog = Math.min(1, clock.current.t / dur);

  useEffect(() => { setMusic('debate'); setHeat(0); return () => { setSlow(false); }; }, []);
  useEffect(() => { clock.current.t = 0; }, [st?.id]);
  const jolt = useCallback((c: string) => { setShake(''); requestAnimationFrame(() => setShake(c)); setTimeout(() => setShake(''), 650); }, []);

  // 主時計。息を止めている間は証言だけが遅くなり、線香は速く燃える
  useEffect(() => {
    if (!running) return;
    let id = 0;
    clock.current.last = performance.now();
    const tick = (now: number) => {
      const c = clock.current;
      const dt = Math.min(250, now - c.last);
      c.last = now;
      c.t += dt * (c.slow ? TIME.slowRate : 1);
      c.burn += dt * (c.slow ? TIME.slowBurn : 1);
      setHeat(c.burn / full);
      if (c.t >= dur) { c.t = 0; setHint(null); setIdx((i) => (i + 1) % live.length); }
      if (c.burn >= full) {
        c.burn = 0; c.t = 0;
        const n = burnOut(g);
        sfx.miss(); jolt('shake');
        setMiss({ n: Date.now(), line: '線香が尽きた' });
        setTimeout(() => { setMiss(null); setG(n); }, 1100);
        return;
      }
      frame((x) => x + 1);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [running, dur, full, live.length, g, setG, jolt]);

  const hold = useCallback((on: boolean) => {
    if (clock.current.slow === on) return;
    clock.current.slow = on; setSlowUi(on); setSlow(on);
  }, []);
  useEffect(() => { if (!running) hold(false); }, [running, hold]);

  const hit = () => {
    if (!running || !st) return;
    const p = clock.current.t / dur;
    if (p < TIME.shown || p >= TIME.gone) { sfx.swing(); return; }
    const cardId = round.hand[sel]!;
    const r = strike(g, st.id, cardId, p >= TIME.dark && p < TIME.fade);
    sfx.swing();
    setHint(null);
    if (r.result.type === 'break') {
      const lie = r.result.statement.lie;
      setG(r.state);
      setMode({
        k: 'cut', then: aftermath(r.state, st, r.result.confessionCard?.name ?? null),
        data: { who: st.speaker, phrase: parts(st.text).bare, gained: r.result.gained, ai: lie === 'aiAlibi' || lie === 'aiCover' ? 1 : lie === 'aiSlip' ? 2 : lie === 'aiBody' ? 3 : 0 },
      });
    } else if (r.result.type === 'miss') {
      const lines = PEOPLE[st.speaker].miss;
      sfx.miss(); jolt('shake');
      setMiss({ n: Date.now(), line: lines[g.misses % 2]! });
      // 敗北が確定しても、珠が弾けるのを見せてから移る
      setTimeout(() => { setMiss(null); setG(r.state); }, 950);
    }
  };
  const ask = () => {
    if (!running || !st) return;
    clock.current.burn = Math.min(full - 500, clock.current.burn + TIME.pressCost);
    sfx.heart();
    setHint(HINT[press(g, st.id)]);
  };
  const choose = (d: number) => { sfx.pick(); setSel((s) => (s + d + round.hand.length) % round.hand.length); };

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (mode.k !== 'run' || paused) return;
    const n = Number(e.key);
    if (n >= 1 && n <= round.hand.length) { sfx.pick(); setSel(n - 1); return; }
    switch (e.key) {
      case 'ArrowLeft': case 'q': choose(-1); break;
      case 'ArrowRight': case 'e': choose(1); break;
      case ' ': case 'Enter': e.preventDefault(); if (!e.repeat) hit(); break;
      case 'f': case 'F': if (!e.repeat) ask(); break;
      case 'Shift': hold(true); break;
    }
  };
  useEffect(() => {
    const d = (e: KeyboardEvent) => keys.current(e);
    const u = (e: KeyboardEvent) => { if (e.key === 'Shift') hold(false); };
    const b = () => hold(false);
    addEventListener('keydown', d); addEventListener('keyup', u); addEventListener('blur', b);
    return () => { removeEventListener('keydown', d); removeEventListener('keyup', u); removeEventListener('blur', b); };
  }, [hold]);

  const resume = () => {
    if (liesLeft(g) === 0) setMode({ k: 'talk', after: 'end', lines: [{ text: ENDING[g.act]! }] });
    else setMode({ k: 'run' });
  };
  const decide = (who: PersonId, c: 'expose' | 'deal') => {
    setG(resolveSecret(g, c));
    if (c === 'expose') sfx.drum(); else sfx.coin();
    setMode({
      k: 'talk', after: 'resume', lines: c === 'expose'
        ? [{ who, expr: 'shaken', text: PEOPLE[who].exposed }, { who, expr: 'normal', text: g.case.people[who].testimony.text }, { text: '影の証言を、香典帳に書き留めた。', sound: sfx.page }]
        : [{ who, expr: 'smirk', text: PEOPLE[who].dealThanks }],
    });
  };

  const speaker: PersonId = mode.k === 'cut' ? mode.data.who : mode.k === 'choice' ? mode.who : st?.speaker ?? 'soichi';
  const shot = useMemo(() => SHOTS[(idx + g.act) % SHOTS.length]!, [idx, g.act]);
  const showSay = mode.k === 'run' && st;
  const pt = st ? parts(st.text) : null;
  const len = pt ? pt.pre.length + pt.phrase.length + pt.post.length : 1;
  const n = Math.floor((prog / TIME.shown) * len);
  const ink = prog < TIME.shown ? 'hide' : prog < TIME.dark ? 'thin' : prog < TIME.fade ? 'dark' : prog < TIME.gone ? 'fade' : 'hide';
  const chars = (s: string, from: number) => [...s].map((c, i) => <span key={from + i} className={`ch ${from + i < n ? 'on' : ''}`}>{c}</span>);
  const left = Math.max(0, 1 - clock.current.burn / full);

  return (
    <div className={`debate ${slow ? 'slow' : ''} ${shake}`}>
      <Court focus={speaker} shot={shot} dark={mode.k === 'talk' || mode.k === 'choice'} gone={mode.k === 'talk' || mode.k === 'choice' ? speaker : undefined} />
      {showSay && pt && <>
        <div className={`say l${(idx + g.act) % 5}`} key={st.id}>
          <div className="txt v" style={{ translate: `0 ${(-prog * 34).toFixed(1)}px`, opacity: prog > 0.95 ? (1 - prog) * 20 : 1 }}>
            {chars(pt.pre, 0)}
            {prog < TIME.shown
              ? <span style={{ fontSize: 58, lineHeight: 1.5 }}>{chars(pt.phrase, pt.pre.length)}</span>
              : <button type="button" tabIndex={-1} className={`point ${ink}`} onClick={hit}>{pt.phrase}</button>}
            {chars(pt.post, pt.pre.length + pt.phrase.length)}
          </div>
        </div>
        <div className="speaker" key={`n${st.id}`}>{PEOPLE[st.speaker].name}<small>{PEOPLE[st.speaker].role}</small></div>
        <div className="inkbar" aria-hidden><u style={{ left: `${TIME.dark * 100}%`, width: `${(TIME.fade - TIME.dark) * 100}%` }} /><i style={{ transform: `scaleX(${prog})`, mixBlendMode: 'normal', opacity: 0.8 }} /></div>
      </>}
      <div className="hud">
        <h2><small>{NUM[g.act]}幕・論戦</small></h2>
        <div className={`senko ${left < 0.25 ? 'low' : ''}`} role="img" aria-label={`線香 残り${Math.round(left * 100)}%`}>
          <div className="base" /><div className="rod" style={{ width: left * 420 }} /><div className="smoke" style={{ left: left * 420 }} /><div className="ember" style={{ left: left * 420 }} />
        </div>
        <div className="left">残る嘘<b>{liesLeft(g)}</b></div>
        <div className="sp" /><Beads n={g.beads} />
        <div className="share"><small>あなたの取り分</small>{pct(g.self)}</div>
        <button type="button" className="btn sub" onClick={onBook}>香典帳</button>
      </div>
      {(mode.k === 'run' || mode.k === 'tut') && <>
        <div className="hand">{round.hand.map((id, i) => <CardView key={id} card={g.case.cards[id]!} hotkey={String(i + 1)} selected={i === sel} onClick={() => { sfx.pick(); setSel(i); }} />)}</div>
        <div className="cmds">
          <button type="button" className="cmd strike" onClick={hit}><kbd>Space</kbd>急所を斬る</button>
          <button type="button" className={`cmd ${slow ? 'on' : ''}`} onPointerDown={() => hold(true)} onPointerUp={() => hold(false)} onPointerLeave={() => hold(false)}><kbd>Shift</kbd>息を止める</button>
          <button type="button" className="cmd" onClick={ask}><kbd>F</kbd>問い詰める</button>
        </div>
      </>}
      {hint && mode.k === 'run' && <div className="hint" key={hint + idx}>{hint}</div>}
      {miss && <div className="missfx" key={miss.n}><b style={{ fontSize: Math.min(190, 1440 / miss.line.length) }}>{miss.line}</b>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--x': `${Math.cos(i * 0.52) * (420 + (i % 3) * 160)}px`, '--y': `${Math.sin(i * 0.52) * 420 + 160}px` } as React.CSSProperties} />)}</div>}

      {mode.k === 'cut' && <CutIn data={mode.data} onImpact={() => jolt('shakebig')} onDone={() => setMode({ k: 'talk', lines: mode.then, after: g.pending ? 'choice' : 'resume' })} />}
      {mode.k === 'talk' && <Dialogue key={mode.lines[0]!.text} lines={mode.lines} onDone={() => {
        if (mode.after === 'choice' && g.pending) setMode({ k: 'choice', who: g.pending });
        else if (mode.after === 'end') setG(endDebate(g));
        else resume();
      }} />}
      {mode.k === 'choice' && <Choice g={g} who={mode.who} onPick={(c) => decide(mode.who, c)} />}
      {mode.k === 'tut' && (
        <div className="tut" onClick={() => { sfx.ok(); setMode({ k: 'run' }); }}>
          <div className="sheet"><h3>論戦の作法</h3>
            <ol>
              <li><span>証言は順にめぐる。<em>嘘は{liesLeft(g)}つ</em>。本当のことを言う者も混じっている。</span></li>
              <li><span>下の<em>札</em>から証言と食い違うものを選び、<em>急所</em>をクリックするか Space で斬る。</span></li>
              <li><span>急所は薄墨から<em>濃墨</em>へ乾く。赤く染まった瞬間に斬れば、取り分が増える。待ちすぎると、かすれて消える。</span></li>
              <li><span>札を間違えると<em>数珠</em>が弾ける。迷ったら F で問い詰めろ。ただし線香が縮む。</span></li>
            </ol>
            <div className="row"><button type="button" className="btn" autoFocus>始める</button></div>
          </div>
        </div>
      )}
      {mode.k === 'banner' && <Banner no={`${NUM[g.act]}幕・論戦`} title={round.title} sub={round.lead} onDone={() => setMode(g.act === 0 && g.broken.length === 0 ? { k: 'tut' } : { k: 'run' })} />}
    </div>
  );
}

function Choice({ g, who, onPick }: { g: GameState; who: PersonId; onPick: (c: 'expose' | 'deal') => void }) {
  const d = PEOPLE[who];
  const ai = g.case.people[who].isAI;
  const deal = dealAmount(g, who);
  const over = g.deals.length + 1 >= TUNING.dealsBeforeLeak;
  return (
    <div className="choice" role="dialog" aria-label={`${d.name}の罪をどうするか`}>
      <h3>{d.name}の罪を、どうする</h3>
      <div className="seam" />
      <button type="button" className="half ex" onClick={() => onPick('expose')}>
        <b>暴く</b>
        <ul><li>相手の取り分<strong>−{pct(exposeAmount(g, who))}</strong></li><li>書斎の影について証言させる</li><li>この者は敵対する</li></ul>
      </button>
      <button type="button" className="half de" onClick={() => onPick('deal')}>
        <b>黙る</b>
        <ul><li>あなたの取り分<strong>＋{pct(deal)}</strong></li><li>{yen(deal)}の口止め料と、投票の一票</li><li>{over ? '取引3件目。最後に露見する' : `取引${g.deals.length + 1}件目。3件で露見する`}</li></ul>
        <p>「{ai ? d.dealOfferAI : d.dealOffer}」</p>
      </button>
      <Portrait id={who} expr="shaken" />
    </div>
  );
}
