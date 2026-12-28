import NumberFlow from '@number-flow/react';
import { BAL, address, danger, findings, gasOf, kindOf, nameOf, plotsOf, type Audit, type Outcome, type Step } from '../engine';
import { Icon, Key } from './bits';
import { VERB, cr, pct, signed } from './text';
import { useStore } from './store';

/** 取引の台。左に契約の控え（4枚まで）、中央に結果の数字、右に押すボタン。場所は動かさない */
export function Tray() {
  const st = useStore(), g = st.game!, play = st.play;
  if (play?.mode === 'deal') return <Receipts />;
  if (play?.mode === 'night') return <Night />;
  const steps = st.tray, n = steps.length, r = n ? st.report : null, ok = r && typeof r !== 'string' ? r : null, done = st.audited && ok, gas = gasOf(n);
  const cells = Math.max(2, Math.min(BAL.chain, n + 1)), at = done ? pickOf(ok, st.branch) : null;
  return (
    <section className={`tray n${cells} ${n ? 'is-full' : ''} ${st.drag !== null ? 'is-open' : ''}`} aria-label="取引の台">
      <div className="slots">
        {Array.from({ length: cells }, (_, i) => <Slot key={steps[i]?.plot ?? `e${i}`} i={i} step={steps[i]} o={at} last={i >= n - 1} />)}
      </div>
      <div className="deal">
        {typeof r === 'string' ? <p className="refuse">{r}</p> : done ? <Score a={ok} steps={steps} on={at} /> : (
          <div className="idle"><b>{n === 0 ? '店をここへ' : n === 1 ? 'もう1軒つなげる' : '結果はまだ伏せてある'}</b><p>{n === 0 ? `街から看板をつかんで置く。${BAL.chain}軒まで、続けて一度に実行できる。` : n === 1 ? '前の店の結果に、次の店が反応する。監査は何度でも無料。' : n < BAL.chain ? `まだつなげる。次の1軒のガス代は ${BAL.gas[n]} CR。` : '監査すると、起こりうる結果をすべて数え上げる。'}</p></div>
        )}
      </div>
      <div className="acts">
        {done ? <Verdict a={ok} /> : <button className={`btn ${n ? 'is-next' : ''}`} data-key="a" disabled={!ok} onClick={() => st.check()}>監査する<Key k="A" /></button>}
        <button className={`btn go run ${done ? 'is-next' : ''}`} data-key="f" disabled={!ok || g.ap < 1} onClick={() => st.send({ c: 'use', steps })}><span>{g.ap < 1 ? '行動切れ' : n > 2 ? `${n}連鎖 実行` : n === 2 ? 'コンボ実行' : '実行'}</span><small>{gas ? `ガス代 ${gas} CR` : '行動を1つ使う'}<Key k="F" /></small></button>
      </div>
    </section>
  );
}
/** 覗いている分岐。選んでいなければ、いちばん起こりやすいもの */
export const pickOf = (a: Audit, i: number | null): Outcome => a.outcomes[i ?? -1] ?? a.outcomes.reduce((m, o) => (o.p > m.p ? o : m));

/** 契約の控え。白い紙は、このゲームでは「本当のこと」だけに使う。監査が済むと、その店で何が起きるかを書き込む */
function Slot({ i, step, o, last }: { i: number; step: Step | undefined; o: Outcome | null; last: boolean }) {
  const st = useStore(), g = st.game!;
  if (!step) return <div className="slip empty" data-slot={i}><b>{i + 1}</b><span>{i === 0 ? '先に使う店' : i === 1 ? '続けて使う店' : `ガス ${BAL.gas[i]} CR`}</span></div>;
  const p = g.plots[step.plot]!, c = p.contract!, k = kindOf(c), hi = Math.min(c.entry.max, Math.max(c.entry.min, g.actors.you.cash)), wide = c.entry.max > c.entry.min;
  const net = o?.by[p.id] ?? 0, fell = o?.fallen.includes(p.id);
  return (
    <div className="cell">
      <div className={`slip paper k-${k}`} data-slot={i}>
        <header><b>{i + 1}</b><Icon kind={k} /><span>{address(p.id)}</span><button className="x" onClick={() => st.take(p.id)} aria-label="台から外す">×</button></header>
        {o ? <p className={`res ${net > 0 ? 'up' : net < 0 ? 'down' : ''}`} key={`${net}${fell}`} title={c.sign}><b>{net ? signed(net) : '出番なし'}</b>{fell ? <em>店は破綻</em> : <small>{c.sign}</small>}</p> : <p>{c.sign}</p>}
        <div className="stake"><small>{c.debt ? '借りる' : VERB[k]}</small><output>{cr(c.debt ? c.debt.principal : step.stake)}<i> CR</i></output></div>
        {wide && <label className="dial"><input type="range" aria-label="出す金額" min={c.entry.min} max={hi} step={hi - c.entry.min > 40 ? 5 : 1} value={step.stake} onChange={(e) => st.put(p.id, Number(e.target.value))} /></label>}
      </div>
      {!last && <button className="chain" onClick={() => st.swap(i)} title="前後を入れ替える" aria-label={`${i + 1}軒目と${i + 2}軒目を入れ替える`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h14l-4-4M20 15H6l4 4" /></svg></button>}
    </div>
  );
}

/** 監査の結論を判子で押す */
function Verdict({ a }: { a: Audit }) {
  const [text, tone] = a.worst >= 0 && a.ev > 0 ? ['穴あり', 'good'] : a.ev < -0.5 ? ['罠', 'bad'] : a.ev > 0.5 ? ['分がいい勝負', 'even'] : ['五分', 'even'];
  return <span className={`stamp ${tone}`} key={text}>{text}</span>;
}
const label = (o: Outcome) => (o.rolls.length ? o.rolls.map((r) => (r ? '当たり' : 'はずれ')).join('・') : '必ず');

/** 起こりうる結果を横に並べる。幅がそのまま確率なので、広い色ほど起こりやすい。乗せると、控えと街がその分岐に切り替わる */
function Score({ a, steps, on }: { a: Audit; steps: Step[]; on: Outcome | null }) {
  const st = useStore(), g = st.game!, note = steps.flatMap((s) => findings(g, s.plot, g.plots[s.plot]!.contract!).filter((f) => f.side === 'user'))[0];
  const show = [...a.outcomes].sort((x, y) => y.p - x.p).slice(0, 3).sort((x, y) => y.net - x.net), rest = a.outcomes.filter((o) => !show.includes(o)), left = rest.reduce((n, o) => n + o.p, 0);
  return (
    <div className="score">
      <ul className="odds" onPointerLeave={() => st.view(null)}>
        {show.map((o) => { const i = a.outcomes.indexOf(o); return (
          <li key={i} className={`${o.net > 0 ? 'up' : o.net < 0 ? 'down' : ''} ${o === on && show.length > 1 ? 'is-on' : ''}`} style={{ flexGrow: o.p }}><button onPointerEnter={() => st.view(i)} onFocus={() => st.view(i)} onClick={() => st.view(i)}><span>{label(o)} {pct(o.p)}</span><b>{signed(o.net)}</b>{o.broke.length > 0 && <em>{o.broke.length > 1 ? `${o.broke.length}軒が連鎖破綻` : `${nameOf(o.broke[0]!)}が破綻`}</em>}</button></li>
        ); })}
      </ul>
      <p className="sum">{left > 0.0005 && <span>ほか {pct(left)} は {signed(Math.min(...rest.map((o) => o.net)))}〜{signed(Math.max(...rest.map((o) => o.net)))}</span>}<span>平均 <b className={a.ev >= 0.5 ? 'pos' : a.ev <= -0.5 ? 'neg' : ''}>{signed(a.ev)}</b></span>{a.pRuin > 0 && <span className="neg">今夜の家賃が払えない率 <b>{pct(a.pRuin)}</b></span>}
        <span className="why2">{a.worst >= 0 && a.ev > 0 ? 'どう転んでも増える。' : a.pending[0] ? `${a.pending[0]}。` : danger(g, 'you') === 3 ? '所持金が家賃を下回っている。' : note ? `${note.text}。` : ''}</span></p>
    </div>
  );
}

/** 夜のあいだは、自分の店の収支と、いま街で起きた大ごとだけを見せる */
function Night() {
  const st = useStore(), g = st.game!, p = st.play!, mine = plotsOf(g, 'you').map((q) => p.flows[q.id] ?? { in: 0, out: 0 }), sum = mine.reduce((a, f) => ({ in: a.in + f.in, out: a.out + f.out }), { in: 0, out: 0 });
  const big = p.news.filter((n) => n.tone === 'hot' || n.tone === 'gavel').at(-1);
  return (
    <section className="tray night" aria-label="今夜の収支">
      <svg className="moon" viewBox="0 0 60 60" aria-hidden="true"><path d="M38 6a25 25 0 1 0 16 34A20 20 0 0 1 38 6z" fill="#ffe9b0" /></svg>
      <div className="tonight"><small>あなたの店、今夜の収支</small><b className={sum.in > sum.out ? 'pos' : sum.in < sum.out ? 'neg' : ''}><NumberFlow value={sum.in - sum.out} locales="ja-JP" format={{ signDisplay: 'exceptZero' }} /></b><span>入 {cr(sum.in)}　出 {cr(sum.out)}</span></div>
      <div className="flash" key={big?.id ?? 0}><small>{big ? '速報' : '街は静か'}</small>{big && <p>{big.text}</p>}</div>
      <div className="acts">{p.taped.length > 0 && <span className="fallen" key={p.taped.length}>差し押さえ {p.taped.length}軒</span>}<button className="btn" onClick={() => st.skip()}>夜を飛ばす<Key k="Space" /></button></div>
    </section>
  );
}

/** 約定の明細。紙に1行ずつ印字され、右の数字が動く */
function Receipts() {
  const st = useStore(), p = st.play!, end = p.net !== null, now = p.net ?? p.cash - st.game!.actors.you.cash;
  return (
    <section className="tray receipts" aria-live="polite" aria-label="約定の明細" onClick={() => st.skip()} title="クリックで飛ばす">
      <div className="roll paper"><ol>{p.receipts.map((r, i) => <li key={i} className={r.tone}>{r.text}</li>).slice(-6)}</ol></div>
      <div className={`tally ${end ? 'net' : ''} ${now > 0 ? 'pos' : now < 0 ? 'neg' : ''}`}><small>手元の増減</small><b><NumberFlow value={now} locales="ja-JP" format={{ signDisplay: 'exceptZero' }} /></b></div>
    </section>
  );
}
