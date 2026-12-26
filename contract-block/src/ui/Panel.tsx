import { useState } from 'react';
import {
  ARCHETYPES, BAL, EXAMPLES, KINDS, RESIDENTS, address, callable, exposure, findings, hypeOf, invalid, isAi, kindOf, nameOf, parseContract, pledged, plotValue, plotsOf, ranking, refusal, starter,
  type Contract, type Kind, type Reading,
} from '../engine';
import { lessonDeal, reveal } from './City';
import { CreditLine, Danger, Icon, Key, Sign, Who } from './bits';
import { Face } from './faces';
import { BLOCKS, VERB, blockText, cr, pct, signed } from './text';
import { store, useStore, type Tab } from './store';

export function Panel() {
  const st = useStore(), g = st.game!;
  if (st.builder) return <aside className="panel"><Builder /></aside>;
  const peek = st.peek !== null && st.peek !== st.sel, sel = st.peek ?? st.sel ?? (st.lesson === 0 ? lessonDeal(st)?.[0]?.plot ?? null : null), p = sel === null ? null : g.plots[sel]!;
  return (
    <aside className={`panel ${peek ? 'is-peek' : ''}`}>
      {st.play?.mode === 'night' ? null : p ? <Shop plot={p.id} /> : <div className="nobody"><h2>街を歩く</h2><p>店にカーソルを乗せると、看板の文句と、本当の契約を見比べられる。</p></div>}
      <Tabs />
    </aside>
  );
}

function Shop({ plot }: { plot: number }) {
  const st = useStore(), g = st.game!, p = g.plots[plot]!, c = p.contract, mine = p.owner === 'you';
  if (!p.owner) return <div className="nobody"><h2>{address(plot)}　差し押さえ中</h2><p>明朝の強制競売にかかる。評価額 {cr(plotValue(g, plot))} CR。契約はすべて無効になった。</p></div>;
  if (!c) return <div className="nobody"><h2>{address(plot)}　あなたの更地</h2><p>店がないと客は来ない。家賃だけが毎晩かかる。</p><button className="btn go is-next" onClick={() => st.build(plot)}>店を建てる</button></div>;
  const k = kindOf(c), inTray = st.tray.some((t) => t.plot === plot), used = BLOCKS.map((b) => ({ ...b, text: blockText(c, b.id) })).filter((b) => b.text), no = refusal(g, 'you', { plot, stake: Math.min(c.entry.max, Math.max(c.entry.min, Math.min(g.actors.you.cash, c.entry.max))) });
  const leaning = g.plots.filter((q) => q.contract?.call?.plot === plot);
  return (
    <section className={`shop k-${k}`} key={`${plot}.${c.version}.${c.sign}`}>
      <div className="marquee">
        <div className="board"><Icon kind={k} /><Sign c={c} big /></div>
        <header><Face id={p.owner} size={46} down={st.play?.taped.includes(plot)} /><h2><Who id={p.owner} /></h2><span className="sub">{address(plot)}　{isAi(p.owner) ? ARCHETYPES[RESIDENTS[p.owner].kind].name : 'あなたの店'}</span>
          <span className="safe"><small>手元の現金</small>{cr(g.actors[p.owner].cash)}</span></header>
      </div>
      <div className="paper deed">
        <h3>本当の契約<span>{KINDS[k].name}　v{c.version}</span></h3>
        <ol className="blocks">{used.map((b, i) => <li key={b.id} className={`b-${b.id}`} style={{ animationDelay: `${0.05 + i * 0.05}s` }}><b>{b.name}</b><span>{b.text}{b.id === 'call' && <button className="goto" onClick={() => st.select(c.call!.plot)}>{g.plots[c.call!.plot]!.contract ? `「${g.plots[c.call!.plot]!.contract!.sign}」を見る` : 'いまは店が消えている'}</button>}</span></li>)}</ol>
        {leaning.length > 0 && <p className="leaned">この契約に寄りかかる店：{leaning.map((q) => <button key={q.id} onClick={() => st.select(q.id)}>{address(q.id)}</button>)}</p>}
        {used.length < BLOCKS.length && <p className="unused">使っていないブロック：{BLOCKS.filter((b) => !blockText(c, b.id)).map((b) => b.name).join('、')}</p>}
      </div>
      {mine ? (
        <div className="row"><button className="btn go" onClick={() => st.build(plot)} disabled={p.deployedOn === g.turn}>{p.deployedOn === g.turn ? '書き換えは明日から' : `v${c.version + 1} に書き換える（${BAL.redeployFee} CR）`}</button>{k === 'casino' && <button className="btn" onClick={() => { st.put(plot); reveal('.tray'); }} disabled={inTray}>自分で遊ぶ</button>}</div>
      ) : (
        <div className="row"><button className="btn go wide" data-key="t" onClick={() => { st.put(plot); reveal('.tray'); }} disabled={inTray || no !== null}>{inTray ? '台に置いてある' : <>{VERB[k]}<Key k="T" /></>}</button>{no && <span className="why">{no}</span>}</div>
      )}
      <CreditLine s={g} id={p.owner} />
      <p className="sub"><Danger s={g} id={p.owner} words />　評価額 {cr(plotValue(g, plot))} CR</p>
    </section>
  );
}

// ── 下段：ニュース・信用ログ・自分の契約 ─────────────────────
function Tabs() {
  const st = useStore(), g = st.game!, debts = g.loans.filter((l) => l.borrower === 'you').length;
  const tab = st.play ? 'news' : st.tab, T = ({ id, children }: { id: Tab; children: React.ReactNode }) => <button role="tab" aria-selected={tab === id} onClick={() => st.show(id)}>{children}</button>;
  return (
    <section className="tabs">
      <div role="tablist"><T id="news">経済ニュース</T><T id="credit">信用ログ</T><T id="mine">自分の契約{debts ? ` ${debts}` : ''}</T></div>
      {tab === 'news' ? <Feed /> : tab === 'credit' ? <Ledger /> : <Mine />}
    </section>
  );
}
function Feed() {
  const st = useStore(), g = st.game!, all = [...g.news, ...(st.play?.news ?? [])].slice(-70).reverse();
  return <ol className="feed" aria-live="polite">{all.map((n, i) => <li key={n.id} className={`${n.tone} ${i === 0 && st.play ? 'is-new' : ''}`}><time>{n.turn}日</time>{n.plot === null ? <p>{n.text}</p> : <button onClick={() => st.select(n.plot)}>{n.text}</button>}</li>)}</ol>;
}
function Ledger() {
  const g = useStore().game!;
  return (
    <div className="ledger">
      <table>
        <thead><tr><th>順位</th><th>総資産</th><th>現金</th><th>区画</th><th>返済率</th><th>破綻</th><th>履行</th><th>悪名</th></tr></thead>
        <tbody>{ranking(g).map((r, i) => { const a = g.actors[r.id]; return (
          <tr key={r.id} className={r.id === 'you' ? 'me' : ''}><th scope="row"><span className="rankname">{i + 1}<Face id={r.id} size={24} />{nameOf(r.id)}</span></th><td>{cr(r.worth)}</td><td>{cr(a.cash)}</td><td>{plotsOf(g, r.id).length}</td><td>{a.dues ? pct(a.repaid / a.dues) : '—'}</td><td>{a.broken}</td><td>{a.honored}</td><td>{a.notoriety}</td></tr>
        ); })}</tbody>
      </table>
    </div>
  );
}
function Mine() {
  const st = useStore(), g = st.game!, debts = g.loans.filter((l) => l.borrower === 'you'), lent = g.loans.filter((l) => l.lender === 'you'), held = g.positions.filter((p) => p.holder === 'you'), shares = g.plots.filter((p) => p.pool > 0 && p.share?.members.you);
  if (!debts.length && !lent.length && !held.length && !shares.length) return <p className="hint pad">結んでいる契約も、借金もない。</p>;
  return (
    <ul className="mine">
      {debts.map((l) => <li key={l.id}><div><b className="neg">借金 {cr(l.due)} CR</b><small>{nameOf(l.lender)}へ。{l.garnish ? '売上の半分を天引き中' : `${l.dueTurn}日目の夜に自動返済`}{l.pledge !== null && `。担保 ${address(l.pledge)}`}</small></div><button className="btn" disabled={g.actors.you.cash < l.due} onClick={() => st.send({ c: 'repay', loan: l.id })}>完済する</button></li>)}
      {lent.map((l) => <li key={l.id}><div><b className="pos">貸付 {cr(l.due)} CR</b><small>{nameOf(l.borrower)}から{l.dueTurn}日目の夜に回収{l.pledge !== null && `。担保 ${address(l.pledge)}`}</small></div></li>)}
      {held.map((p) => <li key={p.id}><div><b>「{p.contract.sign}」</b><small>{address(p.plot)}。{p.until}日目まで有効。{blockText(p.contract, 'crossPlot')}</small></div></li>)}
      {shares.map((p) => <li key={p.id}><div><b>カルテル出資 {cr(p.share!.members.you!)} CR</b><small>{address(p.id)}「{p.contract?.sign}」。軍資金の残り {cr(p.pool)} CR</small></div></li>)}
    </ul>
  );
}

// ── 30秒ビルダー ────────────────────────────────
const QUICK: Kind[] = ['casino', 'loan', 'insurance', 'fund'];
type Field = { label: string; min: number; max: number; step: number; value: number; show: (v: number) => string; set: (c: Contract, v: number) => void };
const n = (v: number) => `${cr(v)} CR`;

function fields(c: Contract): Field[] {
  const k = kindOf(c), F: Field[] = [], q = c.condition;
  const one = (label: string, max: number): Field => ({ label, min: 0, max, step: 5, value: c.entry.max, show: n, set: (d, v) => { d.entry.min = v; d.entry.max = v; } });
  const lo: Field = { label: '最低額', min: 0, max: 300, step: 10, value: c.entry.min, show: n, set: (d, v) => { d.entry.min = v; d.entry.max = Math.max(d.entry.max, v); } };
  const hi: Field = { label: '最高額', min: 10, max: 1000, step: 10, value: c.entry.max, show: n, set: (d, v) => { d.entry.max = v; d.entry.min = Math.min(d.entry.min, v); } };
  const cap: Field = { label: '支払いの上限', min: 20, max: 1020, step: 20, value: c.payout.cap ?? 1020, show: (v) => (v > 1000 ? 'なし' : n(v)), set: (d, v) => { d.payout.cap = v > 1000 ? null : v; } };
  if (k === 'casino' && q.t === 'chance') F.push({ label: '勝率', min: 0.01, max: 0.95, step: 0.01, value: q.p, show: pct, set: (d, v) => { d.condition = { t: 'chance', p: v }; } }, { label: '倍率', min: 1, max: 20, step: 0.1, value: c.payout.mult, show: (v) => `${v.toFixed(1)} 倍`, set: (d, v) => { d.payout.mult = Math.round(v * 10) / 10; } }, lo, hi);
  if (k === 'loan') F.push({ label: '貸す額', min: 50, max: 1000, step: 50, value: c.debt!.principal, show: n, set: (d, v) => { d.debt!.principal = v; } }, { label: '利息', min: 0, max: 1, step: 0.05, value: c.debt!.interest, show: pct, set: (d, v) => { d.debt!.interest = Math.round(v * 100) / 100; } }, { label: '期限', min: 1, max: 5, step: 1, value: c.debt!.term, show: (v) => `${v}日`, set: (d, v) => { d.debt!.term = v; } });
  if (k === 'insurance' && c.crossPlot!.on === 'loss') F.push(one('掛金', 200), { label: '補償率', min: 0.1, max: 1.5, step: 0.05, value: c.payout.mult, show: pct, set: (d, v) => { d.payout.mult = Math.round(v * 100) / 100; } }, cap);
  if (k === 'insurance' && c.crossPlot!.on === 'broke') F.push({ label: '配当', min: 1, max: 10, step: 0.1, value: c.payout.mult, show: (v) => `${v.toFixed(1)} 倍`, set: (d, v) => { d.payout.mult = Math.round(v * 10) / 10; } }, lo, hi);
  if (k === 'relief') F.push(one('受付料', 100), { label: '支払い率', min: 0.1, max: 1.5, step: 0.05, value: c.payout.mult, show: pct, set: (d, v) => { d.payout.mult = Math.round(v * 100) / 100; } }, cap);
  if (k === 'fund') F.push(hi, { label: '主催者の手数料', min: 0, max: 0.5, step: 0.05, value: c.payout.ownerCut, show: pct, set: (d, v) => { d.payout.ownerCut = Math.round(v * 100) / 100; } }, { label: '組合員への分配', min: 0, max: 0.9, step: 0.05, value: c.payout.memberShare, show: pct, set: (d, v) => { d.payout.memberShare = Math.round(v * 100) / 100; } });
  if (k === 'pact') F.push(one('保証金', 500), { label: '満期の上乗せ', min: 1, max: 1.5, step: 0.05, value: c.payout.mult, show: (v) => pct(v - 1), set: (d, v) => { d.payout.mult = Math.round(v * 100) / 100; } });
  if (c.crossPlot && (k === 'insurance' || k === 'pact')) F.push({ label: '有効な日数', min: 1, max: 7, step: 1, value: c.crossPlot.term, show: (v) => `${v}日`, set: (d, v) => { d.crossPlot!.term = v; } });
  return F;
}

/** 他人の契約を、自分の店の部品にする */
function Plug({ plot, c, edit }: { plot: number; c: Contract; edit: (f: (d: Contract) => void) => void }) {
  const g = useStore().game!, able = g.plots.filter((p) => callable(p) && p.owner !== 'you' && p.id !== plot), to = c.call && g.plots[c.call.plot]!.contract, fee = to?.entry.min ?? 0;
  return (
    <div className="plugin">
      <label htmlFor="plug">他人の契約を組み込む</label>
      <select id="plug" value={c.call?.plot ?? ''} onChange={(e) => edit((d) => { d.call = e.target.value === '' ? null : { plot: Number(e.target.value), holder: d.call?.holder ?? 'owner' }; })}>
        <option value="">組み込まない</option>
        {able.map((p) => <option key={p.id} value={p.id}>{address(p.id)}「{p.contract!.sign}」{cr(p.contract!.entry.min)} CR</option>)}
        {c.call && !able.some((p) => p.id === c.call!.plot) && <option value={c.call.plot}>{address(c.call.plot)}（店が消えている）</option>}
      </select>
      {c.call && <><div className="choice"><span>受け取るのは</span>{([['owner', '店（損の穴埋め）'], ['guest', '客（おまけ）']] as const).map(([h, name]) => <button key={h} aria-pressed={c.call!.holder === h} onClick={() => edit((d) => { d.call!.holder = h; })}>{name}</button>)}</div>
        <p>{fee} CR 以上賭けた客が来るたび、賭け金から {fee} CR を {address(c.call.plot)} に払う。{c.call.holder === 'guest' ? '客足が35%増える。' : '当てられた損を、払う前にそこから受け取る。'}</p></>}
    </div>
  );
}

function Builder() {
  const st = useStore(), g = st.game!, { plot, draft: c } = st.builder!, k = kindOf(c), old = g.plots[plot]!.contract;
  const [text, setText] = useState(''), [reading, setReading] = useState<Reading | string | null>(null);
  const edit = (f: (d: Contract) => void) => { const d = structuredClone(c); f(d); st.draft(d); };
  const read = (t: string) => { const r = parseContract(t); setReading(r); if (typeof r !== 'string') st.draft({ ...r.contract, sign: /「/.test(t) || !old ? r.contract.sign : c.sign }); };
  const hole = exposure(g, plot, c), bad = invalid(c), hype = hypeOf(c.sign), broke = bad ?? (old && g.actors.you.cash < BAL.redeployFee ? `書き換えには ${BAL.redeployFee} CR いる。` : null);
  const traps = findings(g, plot, c).filter((f) => f.side === 'user');
  return (
    <section className={`builder k-${k}`}>
      <header><h2>{address(plot)} に契約を建てる</h2><button className="x" onClick={() => st.closeBuilder()} aria-label="閉じる">×</button></header>
      <div className="quick" role="group" aria-label="クイック型">
        {QUICK.map((q) => <button key={q} className={`k-${q}`} aria-pressed={k === q} onClick={() => { st.draft(starter(q)); setReading(null); }}><Icon kind={q} /><b>{KINDS[q].name.replace('買収', '')}</b></button>)}
        <small>{KINDS[k].job}</small>
      </div>
      <label className="signbox">看板の文句<span className="board preview"><Icon kind={k} /><Sign c={c} big /></span><input id="sign" value={c.sign} maxLength={24} onChange={(e) => edit((d) => { d.sign = e.target.value; })} /><small>客引き {'★'.repeat(hype)}{'☆'.repeat(3 - hype)}　中身と違っていてもいい</small></label>
      <div className="fields">
        {fields(c).map((f) => <label key={f.label}><span>{f.label}</span><input type="range" min={f.min} max={f.max} step={f.step} value={f.value} onChange={(e) => edit((d) => f.set(d, Number(e.target.value)))} /><output>{f.show(f.value)}</output></label>)}
        {k === 'loan' && <div className="choice"><span>返せないとき</span>{([[null, '何もしない'], ['sales', '売上天引き'], ['plot', '区画没収']] as const).map(([t, name]) => <button key={name} aria-pressed={(c.collateral?.take ?? null) === t} onClick={() => edit((d) => { d.collateral = t && { take: t, firstLien: t === 'plot' }; })}>{name}</button>)}</div>}
        {k === 'insurance' && c.crossPlot!.on === 'loss' && <label className="check"><input type="checkbox" checked={c.crossPlot!.excludeOwn} onChange={(e) => edit((d) => { d.crossPlot!.excludeOwn = e.target.checked; })} />客が自分の店でわざと負けた分は払わない</label>}
      </div>
      {k === 'casino' && <Plug plot={plot} c={c} edit={edit} />}
      <div className="write">
        <label htmlFor="rule">ふつうの文章で書く</label>
        <textarea id="rule" rows={2} value={text} maxLength={200} placeholder="例：掛金60で、負けた分の半分を補償。上限120。" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) { e.preventDefault(); read(text); } }} />
        <div className="row"><button className="btn" disabled={!text.trim()} onClick={() => read(text)}>契約に変換</button>
          <select aria-label="例文から選ぶ" value="" onChange={(e) => { setText(e.target.value); read(e.target.value); }}><option value="">例文から選ぶ</option>{EXAMPLES.map((e) => <option key={e} value={e}>{e}</option>)}</select></div>
        {typeof reading === 'string' ? <p className="refuse">{reading}</p> : reading && <p className="read">{reading.read.map((r) => <span key={r.text} className={`b-${r.block}`}>{r.text}</span>)}{reading.ignored.map((t) => <span key={t} className="ignored">読めなかった：{t}</span>)}</p>}
      </div>
      <div className="last">
      <div className={`leak ${hole && hole.ev > 5 ? 'open' : 'shut'}`}>
        <b>{hole && hole.ev > 5 ? '穴がある' : 'いまの街では穴なし'}</b>
        {hole && hole.ev > 5 ? <p>金のある客なら {hole.steps.map((s) => (s.plot === plot ? 'あなたの店' : `${address(s.plot)}「${g.plots[s.plot]!.contract!.sign}」`)).join(' → ')} で平均 {signed(hole.ev)} CR。あなたの損は1回で最大 {cr(hole.loss)} CR{hole.breaks > 0 && `、${pct(hole.breaks)} で破綻`}。{hole.steps.length === 1 && traps[0] ? `${traps[0].text}。` : ''}</p>
          : <p>{k === 'casino' && c.condition.t === 'chance' ? `客が 100 CR 賭けるたび、店に平均 ${Math.round(100 - c.condition.p * c.payout.mult * (1 - c.payout.ownerCut) * 100)} CR 残る。渋すぎると客は来ない。` : k === 'loan' ? `いま貸せる所持金は ${cr(g.actors.you.cash)} CR。${pledged(g, plot) ? 'この区画は担保に入っている。' : ''}` : '街の店が変わると、穴は明日また開くかもしれない。'}</p>}
      </div>
      <div className="row"><button className="btn go is-next wide" disabled={broke !== null} onClick={() => store.send({ c: 'deploy', plot, contract: c })}>{old ? `v${old.version + 1} をデプロイ（${BAL.redeployFee} CR）` : 'デプロイ'}</button>{broke && <span className="why">{broke}</span>}</div>
      </div>
    </section>
  );
}
