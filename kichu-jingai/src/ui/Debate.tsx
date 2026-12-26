import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  isShut, mondo, burnOut, dealAmount, endDebate, exposeAmount, handOf, liesLeft, liveStatements, PEOPLE, press, flatStatements, question, resolveSecret, roundOf, ROOMS, SECRETS, SLIP_BY_KEY, strike,
  TUNING, type GameState, type PersonId, type PressHint, type Statement,
} from '../engine';
import { muffle, setHeat, setMusic, setSlow, sfx } from './audio';
import { hear } from './Log';
import { Away, Banner, Beads, CardView, Dialogue, pct, plain, Portrait, yen, type Line } from './bits';
import { hash, mood, murmurs, opening, reactions, VOICE } from './banter';
import { BEATS, CLOSE, Court, SHOTS, type Shot } from './Court';
import { Mondo } from './Mondo';
import type { Expr } from './portraits';
import { CutIn, type CutData } from './CutIn';
import { actName } from './Investigate';
import { useSettings } from './settings';
import { L } from './lang';
import { isMain } from './main';
import * as main from './main/banter';
import * as trial from './main/act1';
import { MEMORY } from './main/nights';
import { borrowed } from './main/script';
import { ending2 } from './main/act2';
import { byPhone, cardByPhone, ending3, opened, opening3, PLEA, sameThing, YOU_NEXT, endingYou } from './main/kura';
import { Watch } from './main/Watch';
import { Play } from './Prologue';

/** 時間の調整値。すべてミリ秒、または発言内の割合 */
const TIME = {
  base: 5900, perChar: L(56, 32), relaxed: 1.8,
  shown: 0.4, dark: 0.5, fade: 0.77, gone: 0.93,
  incense: 170_000, pressCost: 14_000, askCost: 6_000, slowRate: 0.32, slowBurn: 1.7,
} as const;

const HINT: Record<PressHint, string> = {
  truth: L('言い淀みはない。……嘘の気配はしない', 'No hesitation. ...It doesn’t feel like a lie.'),
  elsewhere: L('目が泳いだ。別の場所に、本人の痕跡があるはずだ', 'A shifty look. There must be a personal trace somewhere else.'),
  notThere: L('その部屋の様子を答えられない。部屋の札を当ててみろ', 'No answer about what the room was like. Try that room’s card.'),
  neverLived: L('妙に決まり文句だ。本当に、それを体験したのか？', 'Oddly textbook phrasing. Did that really happen to them?'),
};

type Mode =
  | { k: 'banner' } | { k: 'throw' } | { k: 'mondo'; who: PersonId; then: Line[] } | { k: 'tut' } | { k: 'run' }
  | { k: 'cut'; data: CutData; then: Line[] }
  | { k: 'talk'; lines: Line[]; after: 'choice' | 'resume' | 'end' | 'open' | 'mondo' | 'scene'; then?: Line[] }
  | { k: 'scene' } | { k: 'memory'; who: PersonId }
  | { k: 'choice'; who: PersonId } | { k: 'freed'; who: PersonId };

const parts = (t: string) => {
  const m = /^(.*?)\[\[(.+?)\]\](.*)$/s.exec(t)!;
  // 句読点が行頭に落ちないよう、急所の側へ寄せる
  const tail = /^[。、！？….,!?]+/.exec(m[3]!)?.[0] ?? '';
  return { pre: m[1]!, phrase: m[2]! + tail, post: m[3]!.slice(tail.length), bare: m[2]! };
};

/** 急所の前を、息継ぎで三つまでに割る。短い切れ端は隣へくっつける */
function phrases(pre: string): string[] {
  const out: string[] = [];
  for (const s of pre.match(L(/[^。、？！…　]+[。、？！…　]*|[。、？！…　]+/g, /[^,.?!]+[,.?!…’”\s]*|[,.?!…]+/g)) ?? []) {
    const last = out[out.length - 1];
    if (last !== undefined && (last.trim().length < L(5, 11) || s.trim().length < L(4, 8) || out.length >= 3)) out[out.length - 1] = last + s; else out.push(s);
  }
  return out.map((s) => s.trim()).filter(Boolean);
}
/** 節の長さから文字の大きさを決める。長いほど小さく、ただし遠目に読める大きさは守る */
const sizeOf = (s: string, point: boolean) => { const n = s.length * L(1, 0.52); return Math.round(Math.max(point ? 56 : 50, Math.min(point ? 104 : 88, (point ? 1250 : 980) / Math.max(8, n)))); };
const at = (el: Element, stage: Element) => { const a = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = s.width / 1600; return { x: (a.left + a.width / 2 - s.left) / k, y: (a.top + a.height / 2 - s.top) / k }; };

function aftermath(g: GameState, st: Statement, cardName: string | null): Line[] {
  const p = st.speaker;
  const mine = trial.aftermath(g, st);
  if (mine) return mine;
  const c = g.case, far = isShut(g, p), own = isMain(g) ? (far && byPhone[p]) || main.aftermath(p, st.lie) : null;
  if (isMain(g) && st.lie === 'aiCover') return []; // 会話ではなく、差し込みの場面で見せる
  if (st.lie === 'secret' || st.lie === 'aiAlibi') {
    const s = SECRETS.find((x) => x.id === c.people[p].secretId)!;
    const out: Line[] = [];
    if (st.claim.t === 'experienced') out.push({ who: p, expr: 'shaken', text: PEOPLE[p].slipConfess });
    out.push({ who: p, expr: 'shaken', text: s.confession[0] }, { who: p, expr: 'normal', text: s.confession[1] });
    if (cardName && far) out.push({ text: cardByPhone(cardName), sound: sfx.card });
    else if (cardName) out.push({ text: L(`震える手で、証拠を差し出した。札「${cardName}」を得た。`, `With a shaking hand, the evidence was handed over. Card obtained: “${cardName}.”`), sound: sfx.card });
    if (own) out.push(...own);
    else if (cardName === null || st.lie === 'aiAlibi') out.push(...reactions(p, st.id + p + g.case.seed));
    else out.push(...reactions(p, st.id + p + g.case.seed, 1));
    return out;
  }
  const room = st.claim.t === 'at' ? ROOMS[st.claim.room].within ?? ROOMS[st.claim.room].name : '';
  if (st.lie === 'aiCover') {
    return [
      { text: L(`${room}には、誰もいなかった。白状したはずの罪に、裏がない。`, `No one was ${room}. The confessed sin has nothing behind it.`) },
      { who: p, expr: 'shaken', glitch: 2, text: L(`……いた。${room}に、いた。いた、はず、だ`, `...I was. I was ${room}. I was. I must... have been.`), sound: () => sfx.glitch(2) },
      { text: L('一瞬、声が割れた。座敷の誰もが、聞かなかったふりをした。', 'For an instant, the voice split. Everyone in the room pretended not to hear.') },
    ];
  }
  const slip = c.cards[Object.keys(c.cards).find((k) => { const f = c.cards[k]!.fact; return f.t === 'world' && st.claim.t === 'experienced' && f.key === st.claim.key; })!]!;
  if (st.lie === 'aiSlip') {
    return [
      { who: p, expr: 'glitch', glitch: 2, text: LEAK(st), sound: () => sfx.glitch(2) },
      ...(own ?? []), ...sameThing(g),
      { text: L(`「${slip.name}」。体験していない者の、もっともらしい作り話だ。……まだ、言い逃れる気でいる。`, `“${slip.name}.” A plausible story, from someone who never lived it. ...And still trying to talk a way out.`) },
    ];
  }
  return [
    { who: p, expr: 'glitch', glitch: 3, text: LEAK(st), sound: () => sfx.glitch(3) },
    ...(own ?? []),
    { text: L('蝋燭が、いっせいに揺れた。', 'Every candle flickered at once.') },
  ];
}
const LEAK = (st: Statement) => (st.claim.t === 'experienced' ? SLIP_BY_KEY[st.claim.key].leak : '');

const ENDING = [
  L('三つの嘘が剥がれた。だが、出てきた罪が本物とは限らない。裏を取る必要がある。', 'Three lies stripped away. But the sins beneath may not be real. They need to be verified.'),
  L('ひとつだけ、裏のない告白があった。次は、人間かどうかを問う。', 'One confession had nothing behind it. Next, the question is who is human.'),
  L('嘘はすべて剥がれた。あとは、指を差すだけだ。', 'Every lie has been stripped away. All that remains is to point.'),
];

export function Debate({ g, setG, onBook, paused }: { g: GameState; setG: (g: GameState) => void; onBook: () => void; paused: boolean }) {
  const { relaxed } = useSettings();
  const round = roundOf(g)!, hand = handOf(g);
  /** 試作の一幕では、問い詰めは真偽ではなく続きを引き出す */
  const talky = trial.inTrial(g);
  const pressed = useRef(new Set<string>());
  const [mode, setMode] = useState<Mode>({ k: 'banner' });
  const [idx, setIdx] = useState(0);
  const [sel, setSel] = useState(0);
  const [, frame] = useState(0);
  const [slow, setSlowUi] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  /** 本編では、隣のひなが顔を読んでくれる */
  const [aide, setAide] = useState(false);
  const [miss, setMiss] = useState<{ n: number; line: string; who?: PersonId } | null>(null);
  const [shake, setShake] = useState('');
  const clock = useRef({ t: 0, burn: 0, last: 0, slow: false });
  const root = useRef<HTMLDivElement>(null), point = useRef<HTMLSpanElement>(null), fly = useRef<HTMLDivElement>(null), aim = useRef<HTMLDivElement>(null);
  const [stop, setStop] = useState<'' | 'hit' | 'bounce'>('');
  const [onPoint, setOnPoint] = useState(false);
  const [torn, setTorn] = useState<string[]>([]);
  const [line, setLine] = useState<Line | null>(null);

  const live = liveStatements(g);
  const st = live[idx % Math.max(1, live.length)];
  const running = mode.k === 'run' && !paused && !miss && !!st;
  const full = TIME.incense * (relaxed ? TIME.relaxed : 1);
  const dur = st ? (TIME.base + plain(st.text).length * TIME.perChar) * (relaxed ? TIME.relaxed : 1) : 1;
  const prog = Math.min(1, clock.current.t / dur);

  useEffect(() => { setMusic('debate'); setHeat(0); return () => { setSlow(false); }; }, []);
  // 流れた証言も、読み返せるように控える
  useEffect(() => { if (st && mode.k === 'run') hear({ who: PEOPLE[st.speaker].name, text: plain(st.text) }); }, [st?.id, mode.k]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { clock.current.t = 0; setTorn([]); setOnPoint(false); }, [st?.id, idx]);
  useEffect(() => { muffle(mode.k === 'talk' || mode.k === 'choice'); if (mode.k !== 'talk') setLine(null); }, [mode.k]);
  const jolt = useCallback((c: string) => { setShake(''); requestAnimationFrame(() => setShake(c)); setTimeout(() => setShake(''), 650); }, []);

  // 主時計。息を止めている間は証言だけが遅くなり、線香は速く燃える
  useEffect(() => {
    if (!running) return;
    let id = 0;
    clock.current.last = performance.now();
    const tick = (now: number) => {
      const c = clock.current;
      const dt = Math.max(0, Math.min(250, now - c.last)); // 描画の時刻は、基準より前になることがある
      c.last = now;
      c.t += dt * (c.slow ? TIME.slowRate : 1);
      c.burn += dt * (c.slow ? TIME.slowBurn : 1);
      setHeat(c.burn / full);
      if (c.t >= dur) { c.t = 0; setHint(null); setIdx((i) => (i + 1) % live.length); }
      if (c.burn >= full) {
        c.burn = 0; c.t = 0;
        const n = burnOut(g);
        sfx.miss(); jolt('shake');
        setMiss({ n: Date.now(), line: L('線香が尽きた', 'The incense burned out') });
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

  const pt = st ? parts(st.text) : null;
  const pre = useMemo(() => (pt ? phrases(pt.pre) : []), [st?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 急所が現れる時点。前置きのない証言では、すぐに出る */
  const enter = pre.length ? 0.14 + pre.length * 0.085 : 0;
  const opens = enter + 0.05;
  const slips = useMemo(() => (st ? murmurs(g.act, st.speaker, st.text) : []), [st?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const drifting = slips.filter((m) => !torn.includes(m.text) && prog >= m.at && prog < m.at + 0.17);
  const rip = (text: string) => {
    sfx.tear(); jolt('nudge');
    setTorn((x) => [...x, text]);
    clock.current.burn = Math.max(0, clock.current.burn - 2500);
  };

  /** 札を投げる → 刺さる（止め） → 言葉が砕けるか、弾かれる。結果は先に決まっているが、盤面へ反映するのは刺さってから */
  const hit = () => {
    if (!running || !st || !pt) return;
    const p = clock.current.t / dur;
    if (p < opens || p >= TIME.gone) { sfx.swing(); return; }
    const veil = drifting[0];
    if (veil) { sfx.swing(); rip(veil.text); return; }
    const cardId = hand[sel]!;
    const r = strike(g, st.id, cardId, p >= TIME.dark && p < TIME.fade);
    if (r.result.type === 'none') return;
    const res = r.result;
    setHint(null); setMode({ k: 'throw' }); sfx.throwCard();
    const to = point.current && root.current ? at(point.current, root.current) : { x: 800, y: 330 };
    const x0 = 160 + (sel / Math.max(1, hand.length - 1)) * 1000;
    fly.current?.animate([
      { transform: `translate(${x0}px,760px) rotate(-14deg) scale(1.25)`, opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(${to.x}px,${to.y}px) rotate(${x0 < to.x ? 706 : -734}deg) scale(.5)`, opacity: 1 },
    ], { duration: 230, fill: 'forwards' });
    const wait = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)); };
    if (res.type === 'break') {
      const lie = res.statement.lie, last = liesLeft(r.state) === 0;
      wait(230, () => { setStop('hit'); sfx.pierce(); jolt('nudge'); });
      wait(400, () => sfx.shatter());
      wait(800, () => {
        setStop(''); setG(r.state);
        const then = aftermath(r.state, st, res.confessionCard?.name ?? null);
        setMode({
          k: 'cut', then: last ? [{ who: st.speaker, expr: 'angry', text: (talky && trial.DENY[st.id]) || VOICE[st.speaker].deny, loud: true }] : then,
          data: { who: st.speaker, phrase: pt.bare, gained: res.gained, flaw: lie === 'error', ai: lie === 'aiAlibi' || lie === 'aiCover' ? 1 : lie === 'aiSlip' ? 2 : lie === 'aiBody' ? 3 : 0 },
        });
        held.current = last ? then : null; broke.current = st.id;
      });
    } else if (res.type === 'near') {
      // 筋は通るが足りない札。弾かずに押し戻し、理由を読ませる。数珠は減らない
      wait(230, () => { setStop('bounce'); sfx.parry(false); jolt('nudge'); });
      wait(640, () => { setStop(''); setMode({ k: 'talk', after: 'resume', lines: [{ text: res.text }] }); });
    } else {
      const lines = PEOPLE[st.speaker].miss;
      wait(230, () => { setStop('bounce'); sfx.clang(); jolt('shake'); });
      wait(620, () => {
        setStop(''); sfx.miss(); setMode({ k: 'run' });
        setMiss({ n: Date.now(), line: lines[g.misses % 2]!, who: st.speaker });
      });
      // 敗北が確定しても、珠が弾けるのを見せてから移る
      wait(1650, () => { setMiss(null); setG(r.state); });
    }
  };
  /** いまの札で、蔵から出せる者 */
  const freed = useRef<PersonId | null>(null);
  /** 最後の嘘だけは、問答を挟んでから白状させる */
  const held = useRef<Line[] | null>(null);
  const broke = useRef('');
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const ask = () => {
    if (!running || !st) return;
    clock.current.burn = Math.min(full - 500, clock.current.burn + (talky ? TIME.askCost : TIME.pressCost));
    sfx.heart();
    const q = question(g, st.id);
    if (q) {
      const again = pressed.current.has(st.id), tip = again && trial.WHISPER[st.id];
      pressed.current.add(st.id);
      if (tip) { setAide(true); setHint(tip); return; }
      if (q.word) setG(q.state);
      setMode({ k: 'talk', after: 'resume', lines: [
        { who: st.speaker, expr: mood(st.id, st.text), text: q.text },
        ...(q.word ? [{ text: L(`「${q.word.name}」を、札に書き留めた。`, `You wrote it down. New card: “${q.word.name}.”`), sound: sfx.card }] : []),
      ] });
      return;
    }
    const h = press(g, st.id), aide = isMain(g) && main.beside(g) && st.speaker !== 'hina';
    setAide(aide); setHint((aide ? main.HINA_HINT : HINT)[h]);
  };
  const choose = (d: number) => { sfx.pick(); setSel((s) => (s + d + hand.length) % hand.length); };

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (mode.k !== 'run' || paused) return;
    const n = Number(e.key);
    if (n >= 1 && n <= hand.length) { sfx.pick(); setSel(n - 1); return; }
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
    if (liesLeft(g) === 0) setMode({ k: 'talk', after: 'end', lines: talky ? trial.ending(g) : round.sift ? ending2 : isShut(g) && g.act === 2 ? ending3() : g.turn?.state === 'due' && g.act === 2 ? endingYou() : isMain(g) ? main.ENDING[g.act]! : [{ text: ENDING[g.act]! }] });
    else setMode({ k: 'run' });
  };
  const decide = (who: PersonId, c: 'expose' | 'deal') => {
    freed.current = c === 'expose' && isShut(g, who) ? who : null;
    setG(resolveSecret(g, c));
    if (c === 'expose') sfx.drum(); else sfx.coin();
    setMode({
      k: 'talk', after: 'resume', lines: c === 'expose'
        ? [{ who, expr: 'shaken', text: PEOPLE[who].exposed }, { who, expr: 'normal', text: g.case.people[who].testimony.text }, { text: L('影の証言を、香典帳に書き留めた。', 'You wrote the testimony about the shadow in the Ledger.'), sound: sfx.page }]
        : [{ who, expr: 'smirk', text: PEOPLE[who].dealThanks }],
    });
  };

  const talking = mode.k === 'talk' ? line?.who : undefined;
  const speaker: PersonId = mode.k === 'cut' ? mode.data.who : mode.k === 'choice' || mode.k === 'mondo' ? mode.who : talking ?? st?.speaker ?? 'soichi';
  const showSay = (mode.k === 'run' || mode.k === 'throw') && st && pt;
  const inPoint = prog >= enter;
  const step = inPoint ? pre.length : Math.max(0, Math.min(pre.length - 1, Math.floor((prog / enter) * pre.length)));
  const seed = st ? hash(st.text) : 0;
  const close = (seed >>> 3) % CLOSE.length;
  const shot: Shot = useMemo(() => (!showSay ? SHOTS[(idx + g.act) % SHOTS.length]! : inPoint ? CLOSE[close]! : BEATS[(seed + step * 5) % BEATS.length]!), [showSay && inPoint, step, seed, close, idx, g.act]); // eslint-disable-line react-hooks/exhaustive-deps
  const side = shot.shift > 0 ? 'L' : 'R';
  const face: Expr = st ? mood(st.id, st.text) : 'normal';
  const exprs = useMemo(() => ({ [speaker]: stop === 'hit' ? 'panic' : showSay ? (miss ? 'smirk' : face) : 'normal' }), [speaker, stop, !!showSay, !!miss, face]); // eslint-disable-line react-hooks/exhaustive-deps
  const ink = prog < opens ? 'thin off' : prog < TIME.dark ? 'thin' : prog < TIME.fade ? 'dark' : prog < TIME.gone ? 'fade' : 'hide';
  useEffect(() => { if (mode.k === 'run' && st && prog < 0.99) sfx.whoosh(); }, [step, st?.id, mode.k === 'run']); // eslint-disable-line react-hooks/exhaustive-deps
  const lies = useMemo(() => round.statements.reduce((a, s) => a + (s.lie ? 1 : 0) + (s.next?.lie ? 1 : 0), 0), [round]);
  const left = Math.max(0, 1 - clock.current.burn / full);

  const card = g.case.cards[hand[Math.min(sel, hand.length - 1)]!]!;
  const strip = (s: string, cls: string, size: number, extra?: string) => <span className={`strip ${cls}`} style={{ fontSize: size, ...(extra ? { animationDelay: extra } : {}) }}><span>{s}</span></span>;

  return (
    <div ref={root} className={`debate ${slow ? 'slow' : ''} ${shake} ${stop && `stop-${stop}`} m-${mode.k}`}
      onPointerMove={(e) => { const s = root.current!.getBoundingClientRect(), k = s.width / 1600; if (aim.current) aim.current.style.translate = `${(e.clientX - s.left) / k}px ${(e.clientY - s.top) / k}px`; }}>
      <Court focus={speaker} shot={shot} exprs={exprs} still={!!stop} talking={mode.k === 'run' && prog < 0.72 && !miss} dark={mode.k === 'talk' || mode.k === 'choice'} gone={mode.k === 'talk' || mode.k === 'choice' || mode.k === 'mondo' ? speaker : undefined} />
      {showSay && inPoint && <div className={`rush ${side}`} />}
      {showSay && <>
        <div className={`say ${side} s${seed % 3}`} key={`${st.id}-${idx}-${step}`} data-st={st.id}>
          {!inPoint && strip(pre[step]!, 'pre', sizeOf(pre[step]!, false))}
          {inPoint && <>
            <span ref={point} role="button" tabIndex={-1} className={`strip point ${ink}`} style={{ fontSize: sizeOf(pt.phrase, true) }} onClick={hit} onPointerEnter={() => setOnPoint(true)} onPointerLeave={() => setOnPoint(false)}>
              <span>{stop === 'hit' ? [...pt.phrase].map((c, i) => <i key={i} style={{ '--sx': `${((hash(c + i) % 200) - 100) * 7}px`, '--sy': `${((hash(i + c) % 160) - 110) * 5}px`, '--sr': `${(hash(c + i + 'r') % 900) - 450}deg` } as React.CSSProperties}>{c === ' ' ? '\u00a0' : c}</i>) : pt.phrase}</span>
            </span>
            {pt.post && strip(pt.post, 'post', L(40, 36), '.16s')}
          </>}
        </div>
        {mode.k === 'run' && drifting.map((m, i) => (
          <button type="button" tabIndex={-1} key={m.text} className={`murmur d${i % 2}`} style={{ left: `${(side === 'L' ? 120 : 640) + ((prog - m.at) / 0.17) * 420}px`, top: 262 + i * 74 }} onPointerDown={() => rip(m.text)}>
            <small>{PEOPLE[m.who].short}</small>{m.text}
          </button>
        ))}
        <div className="caption" key={`n${st.id}`}>
          <b>{PEOPLE[st.speaker].name}</b>
          <p>{pre.length > 0 && <span className={step > 0 || inPoint ? 'on' : 'now'}>{pt.pre}</span>}<em className={inPoint ? 'on' : ''}>{pt.phrase}</em><span className={inPoint ? 'on' : ''}>{pt.post}</span></p>
          <div className="inkbar" aria-hidden><u style={{ left: `${TIME.dark * 100}%`, width: `${(TIME.fade - TIME.dark) * 100}%` }} /><i style={{ transform: `scaleX(${prog})` }} /></div>
        </div>
      </>}
      <div ref={fly} className="flying" aria-hidden><CardView card={card} /></div>
      {stop && <div className={`impact ${stop}`} style={point.current && root.current ? { '--x': `${at(point.current, root.current).x}px`, '--y': `${at(point.current, root.current).y}px` } as React.CSSProperties : undefined}><i /><i /><i /></div>}
      <div className="hud">
        <div className="actno"><b>{actName(g.act)}</b><small>{L('論戦', 'DEBATE')}</small></div>
        <div className={`senko ${left < 0.25 ? 'low' : ''}`} role="img" aria-label={L(`線香 残り${Math.round(left * 100)}%`, `Incense left: ${Math.round(left * 100)}%`)}>
          <div className="base" /><div className="rod" style={{ width: left * 420 }} /><div className="smoke" style={{ left: left * 420 }} /><div className="ember" style={{ left: left * 420 }} />
        </div>
        <div className="lies" role="img" aria-label={L(`残る嘘 ${liesLeft(g)}`, `Lies left: ${liesLeft(g)}`)}><span>{g.half ? L('綻び', 'FLAWS') : L('嘘', 'LIES')}</span>{Array.from({ length: lies }, (_, i) => <i key={i} className={i < liesLeft(g) ? '' : 'torn'}>{g.half ? L('綻', 'FLAW') : L('嘘', 'LIE')}</i>)}</div>
        <Watch g={g} /><div className="sp" /><Beads n={g.beads} />
        <div className="share"><small>{L('あなたの取り分', 'Your share')}</small>{pct(g.self)}</div>
        <button type="button" className="btn sub" onClick={onBook}>{L('香典帳', 'Ledger')}</button>
      </div>
      {(mode.k === 'run' || mode.k === 'tut' || mode.k === 'throw') && <>
        <div className="hand">{hand.map((id, i) => <CardView key={id} card={g.case.cards[id]!} hotkey={String(i + 1)} selected={i === sel} dim={mode.k === 'throw' && i === sel} onClick={() => { sfx.pick(); setSel(i); }} />)}</div>
        <div className="cmds">
          <button type="button" className="cmd strike" onClick={hit}><kbd>Space</kbd>{L('急所を斬る', 'Cut')}</button>
          <button type="button" className={`cmd ${slow ? 'on' : ''}`} onPointerDown={() => hold(true)} onPointerUp={() => hold(false)} onPointerLeave={() => hold(false)}><kbd>Shift</kbd>{L('息を止める', 'Hold breath')}</button>
          <button type="button" className="cmd" onClick={ask}><kbd>F</kbd>{L('問い詰める', 'Press')}</button>
        </div>
      </>}
      {mode.k === 'run' && !miss && <div ref={aim} className={`aim ${onPoint ? 'lock' : ''} ink-${ink.split(' ')[0]}`} aria-hidden><i /><b>{card.name}</b></div>}
      {hint && mode.k === 'run' && (aide ? <div className="aide" key={hint + idx}><Portrait id="hina" expr="smirk" talking /><p><b>{PEOPLE.hina.short}</b>{hint}</p></div> : <div className="hint" key={hint + idx}>{hint}</div>)}
      {miss && <div className="missfx" key={miss.n}>{miss.who && <Portrait id={miss.who} expr="laugh" className="jeer" />}<b style={{ fontSize: Math.min(190, L(1440, 2700) / miss.line.length) }}>{miss.line}</b>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--x': `${Math.cos(i * 0.52) * (420 + (i % 3) * 160)}px`, '--y': `${Math.sin(i * 0.52) * 420 + 160}px` } as React.CSSProperties} />)}</div>}

      {mode.k === 'cut' && <CutIn data={mode.data} onImpact={() => jolt('shakebig')} onDone={() => setMode(mode.then.length ? { k: 'talk', lines: mode.then, after: held.current ? 'mondo' : g.pending ? 'choice' : 'resume' } : { k: 'scene' })} />}
      {mode.k === 'scene' && <Play beats={borrowed} onDone={() => { setMusic('debate'); resume(); }} />}
      {mode.k === 'memory' && <Away.Provider value={null}><Play beats={MEMORY[mode.who]!} onDone={() => { setMusic('debate'); setMode({ k: 'choice', who: mode.who }); }} /></Away.Provider>}
      {mode.k === 'mondo' && <Mondo who={mode.who} words={trial.EXCUSE[broke.current]?.words} onDone={(r) => {
        setG(mondo(g, r)); setMusic('debate');
        const then = mode.then;
        setMode({ k: 'talk', after: !then.length ? 'scene' : g.pending ? 'choice' : 'resume', lines: [{ who: mode.who, expr: 'panic', text: trial.EXCUSE[broke.current]?.fold ?? VOICE[mode.who].fold }, ...then] });
      }} />}
      {mode.k === 'talk' && <Dialogue key={mode.lines[0]!.text} lines={mode.lines} onLine={setLine} onDone={() => {
        if (mode.after === 'mondo') { const then = held.current ?? []; held.current = null; setMode({ k: 'mondo', who: mode.lines[0]!.who!, then }); }
        else if (mode.after === 'scene') setMode({ k: 'scene' });
        else if (mode.after === 'open') setMode(g.act === 0 && !g.half && g.broken.length === 0 ? { k: 'tut' } : { k: 'run' });
        else if (mode.after === 'choice' && g.pending) setMode({ k: isMain(g) && MEMORY[g.pending] ? 'memory' : 'choice', who: g.pending });
        else if (mode.after === 'end') setG(endDebate(g));
        else if (freed.current) { const who = freed.current; freed.current = null; setMode({ k: 'freed', who }); }
        else resume();
      }} />}
      {mode.k === 'freed' && <Play beats={opened(mode.who, g.swap && 'later')} onDone={() => { setMusic('debate'); resume(); }} />}
      {mode.k === 'choice' && <Choice g={g} who={mode.who} onPick={(c) => decide(mode.who, c)} />}
      {mode.k === 'tut' && (
        <div className="tut" onClick={() => { sfx.ok(); setMode({ k: 'run' }); }}>
          <div className="sheet"><h3>{L('論戦の作法', 'How to Debate')}</h3>
            <ol>
              <li><span>{L(<>証言は順にめぐる。<em>嘘は{liesLeft(g)}つ</em>。本当のことを言う者も混じっている。</>, <>Testimony goes around the circle. <em>{liesLeft(g)} of them are lies</em>. Others are telling the truth.</>)}</span></li>
              <li><span>{L(<>下の<em>札</em>から証言と食い違うものを選び、<em>急所</em>をクリックするか Space で斬る。</>, <>Pick the <em>card</em> below that contradicts the testimony, then click the <em>weak spot</em> or press Space to cut it.</>)}</span></li>
              <li><span>{L(<>急所は薄墨から<em>濃墨</em>へ乾く。赤く染まった瞬間に斬れば、取り分が増える。待ちすぎると、かすれて消える。</>, <>The weak spot dries from pale to <em>dark ink</em>. Cut while it glows red and your share grows. Wait too long and it fades away.</>)}</span></li>
              {talky ? <li><span>{L(<>F で問い詰めると、<em>続きを話す</em>。使える言葉は<em>言質</em>になり、札に加わる。誰かの言葉で、ほかの誰かの嘘が崩れることもある。</>, <>Press F and the speaker <em>says more</em>. Useful words become <em>cards</em>, and one person’s words can break another person’s lie.</>)}</span></li>
                : <li><span>{L(<>札を間違えると<em>数珠</em>が弾ける。迷ったら F で問い詰めろ。ただし線香が縮む。</>, <>The wrong card costs you a <em>prayer bead</em>. If in doubt, press F to question the speaker, but it burns your incense.</>)}</span></li>}
            </ol>
            <div className="row"><button type="button" className="btn" autoFocus>{L('始める', 'Begin')}</button></div>
          </div>
        </div>
      )}
      {mode.k === 'banner' && <Banner no={actName(g.act) + (g.half ? L('・論戦　後段', ': Debate, Part Two') : L('・論戦', ': Debate'))} title={round.title} sub={round.lead} onDone={() => setMode(flatStatements(round.statements).some((s) => g.broken.includes(s.id)) ? { k: 'run' } : { k: 'talk', after: 'open', lines: g.half ? trial.opening2 : isShut(g) && g.act === 2 ? opening3(g.kura!.who) : (isMain(g) ? main.opening : opening)(g.act, g.case.slots[g.case.deathSlot]!) })} />}
    </div>
  );
}

function Choice({ g, who, onPick }: { g: GameState; who: PersonId; onPick: (c: 'expose' | 'deal') => void }) {
  const d = PEOPLE[who];
  const ai = g.case.people[who].isAI;
  const deal = dealAmount(g, who);
  const over = g.deals.length + 1 >= TUNING.dealsBeforeLeak, inside = isShut(g, who), alone = isMain(g) && g.case.recast && !ai;
  return (
    <div className="choice" role="dialog" aria-label={L(`${d.name}の罪をどうするか`, `What to do about ${d.name}’s sin`)}>
      <h3>{L(`${d.name}の罪を、どうする`, `${d.name}’s sin. What will you do?`)}</h3>
      <div className="seam" />
      <button type="button" className="half ex" onClick={() => onPick('expose')}>
        <b>{L('暴く', 'EXPOSE')}</b>
        <ul><li>{L('相手の取り分', 'Their share')}<strong>−{pct(exposeAmount(g, who))}</strong></li><li>{L('書斎の影について証言させる', 'Makes them testify about the shadow in the study')}</li><li>{inside ? L('蔵の戸が開く', 'The storehouse opens') : L('この者は敵対する', 'They turn hostile')}</li>{inside && g.swap && <li className="next-you">{YOU_NEXT}</li>}</ul>
      </button>
      <button type="button" className="half de" onClick={() => onPick('deal')}>
        <b>{L('黙る', 'KEEP QUIET')}</b>
        <ul><li>{L(L('あなたの取り分', 'Your share'), 'Your share')}<strong>{L('＋', '+')}{pct(deal)}</strong></li><li>{L(`${yen(deal)}の口止め料と、投票の一票`, `${yen(deal)} in hush money, and their vote`)}</li><li>{over ? L('取引3件目。最後に露見する', 'Your third deal. It will come to light') : L(`取引${g.deals.length + 1}件目。3件で露見する`, `Deal no. ${g.deals.length + 1}. The third brings them to light`)}</li>{inside ? <li>{L('蔵の戸は、閉じたまま', 'The storehouse stays shut')}</li> : alone && <li>{L('人間だという証しは、あなただけが持つ', 'Only you will hold the proof that they are human')}</li>}</ul>
        <p>{L('「', '“')}{(inside && PLEA[who]) || (ai ? d.dealOfferAI : d.dealOffer)}{L('」', '”')}</p>
      </button>
      <Portrait mind id={who} expr="shaken" />
    </div>
  );
}
