import { useEffect, useRef, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { ARCHETYPES, BAL, RESIDENTS, address, isAi, isVip, nameOf, nextBid, owed, plotValue, plotsOf, ranking, rentOf, rentStep, rentTotal, type Bidder } from '../engine';
import { City, View, lessonDeal, reveal } from './City';
import { Panel } from './Panel';
import { Tray } from './Tray';
import { Key } from './bits';
import { Face } from './faces';
import { fx } from './fx';
import type { LotLook } from './scene';
import { cr } from './text';
import { isMuted, setMuted } from './sound';
import { useStore } from './store';

export function App() {
  const st = useStore(), g = st.game;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (st.play) { if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); st.skip(); } return; }
      if (e.key === 'Escape') { if (st.help) st.toggleHelp(false); else if (st.builder) st.closeBuilder(); return; }
      const top = document.querySelector('[role=dialog]') ?? document, step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
      if (step && st.game && top === document) {
        const at = st.sel ?? 0, to = at + step; e.preventDefault();
        if (to >= 0 && to < 16 && (Math.abs(step) === 4 || Math.floor(to / 4) === Math.floor(at / 4))) st.select(st.sel === null ? 0 : to);
      } else top.querySelector<HTMLButtonElement>(`[data-key="${CSS.escape(e.key.toLowerCase())}"]:not(:disabled)`)?.click();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [st]);
  const mode = st.play?.mode, building = st.builder?.plot;
  useEffect(() => { if (mode === 'deal') reveal('.tray'); if (mode === 'night') reveal('.left'); }, [mode]);
  useEffect(() => { if (building !== undefined) reveal('.panel'); }, [building]);
  const top = useRef<HTMLCanvasElement>(null);
  useEffect(() => { fx.mount(top.current); return () => fx.mount(null); }, [!g]);
  if (!g) return <Title />;
  return (
    <div className={`app ${st.shaking ? 'is-shaking' : ''}`}>
      <main>
        <Rail />
        <div className="left">
          {st.lesson < 4 && <Coach />}
          <div className="stage"><City /><DayCard key={g.turn} />{g.phase === 'auction' && <Auction />}</div>
          <Tray />
        </div>
        <Panel />
      </main>
      {g.phase === 'over' && !st.play && <Ending />}
      {st.help && <Help />}
      <canvas ref={top} className="fx" aria-hidden="true" />
      {st.toast && <div className="toast" role="alert">{st.toast.text}</div>}
    </div>
  );
}

/** 左の柱。金・期限・順位はいつも同じ場所に、いちばん大きく置く */
function Rail() {
  const st = useStore(), g = st.game!, me = g.actors.you, rent = rentTotal(g, 'you'), rank = ranking(g), at = rank.findIndex((r) => r.id === 'you'), cash = st.play?.cash ?? me.cash;
  const [mute, set] = useState(isMuted()), lots = g.lots.length + (g.auction ? 1 : 0) + (st.play?.taped.length ?? 0), day = g.phase === 'day', nights = rent ? Math.floor(cash / rent) : 0, debt = owed(g, 'you');
  const size = innerHeight >= 860 ? 8 : 5, rows = rank.map((r, i) => ({ ...r, i })).filter((r) => r.i < size - 1 || r.id === 'you' || (at < size - 1 && r.i === size - 1)), up = rentStep(g.turn + 1) > rentStep(g.turn) && g.turn < BAL.lastTurn;
  return (
    <header className="rail">
      <button className="logo" onClick={() => st.toTitle()} title="タイトルへ">CONTRACT<br />BLOCK</button>
      <div className="well cash"><dt>所持金</dt><dd><NumberFlow value={cash} locales="ja-JP" /></dd>{debt > 0 && <small className="neg">借金 {cr(debt)}</small>}</div>
      <div className={`well due ${nights < 1 ? 'is-late' : nights < 3 ? 'is-near' : ''}`}>
        <dt>今夜の家賃</dt><dd>{cr(rent)}</dd><small>{nights < 1 ? '払えない' : `${nights > 99 ? '99+' : nights}晩ぶん`}</small>
        <div className="days" role="img" aria-label={`${BAL.lastTurn}日中${g.turn}日目`}>{Array.from({ length: BAL.lastTurn }, (_, i) => <i key={i} className={i + 1 === g.turn ? 'now' : i + 1 < g.turn ? 'gone' : ''} style={{ height: `${rentStep(i + 1) * 9}px` }} />)}</div>
        <small className="daynote"><b>{g.turn}日目</b> / {BAL.lastTurn}{up && <em>明日 値上げ</em>}</small>
      </div>
      <div className="well board5"><dt>総資産の順位<small>区画 {plotsOf(g, 'you').length}/{BAL.monopoly}</small></dt>
        <ol>{rows.map((r) => <li key={r.id} className={r.id === 'you' ? 'me' : ''}><button onClick={() => { const q = plotsOf(g, r.id)[0]; if (q) st.select(q.id); }} title={nameOf(r.id)}><b>{r.i + 1}</b><Face id={r.id} size={24} /><span>{cr(r.worth)}</span></button></li>)}</ol>
        <small>{at ? <>1位まで <b>{cr(rank[0]!.worth - rank[at]!.worth)}</b></> : <>2位と <b>{cr(rank[0]!.worth - rank[1]!.worth)}</b> 差</>}</small>
      </div>
      {lots > 0 && <span className="alert">強制競売 {lots}件</span>}
      <div className="tools">
        <button className="btn informer" disabled={!day || st.busy || g.tip !== null || me.cash < BAL.tipFee} onClick={() => st.send({ c: 'tip' })} title="得になる店の場所だけを教えてくれる">{g.tip ? '情報は1日1回' : <>情報屋<i>{BAL.tipFee} CR</i></>}</button>
        <div className="mini"><button className="btn quiet" onClick={() => { setMuted(!mute); set(!mute); }}>{mute ? '音 切' : '音 入'}</button><button className="btn quiet" onClick={() => st.toggleHelp(true)}>遊び方</button></div>
        <button className={`btn end ${day && (g.ap === 0 || st.lesson === 2) ? 'is-next' : ''}`} data-key="e" disabled={!day || st.busy} onClick={() => st.send({ c: 'endTurn' })}><span>日を進める</span><small><span className="pips" aria-label={`残り行動 ${g.ap}`}>{Array.from({ length: BAL.ap }, (_, i) => <i key={i} className={i < g.ap ? 'on' : ''} />)}</span>{g.ap ? `残り${g.ap}手` : '手は尽きた'}<Key k="E" /></small></button>
      </div>
    </header>
  );
}

/** はじめての30秒。押す場所と理由だけを1文で言う */
function Coach() {
  const st = useStore(), deal = st.lesson === 0 ? lessonDeal(st) : null;
  const [text, label, act] = st.lesson === 0
    ? !st.tray.length ? ['光っている保険屋は「負けたら全額＋3割」を払う契約。なら、加入してからわざと負けやすい賭けをすればいい。', 'この2軒を台に置く', () => deal && st.fill(deal)] as const
      : !st.audited ? ['監査を押すと、勝った場合と負けた場合の結果が全部見える。', '監査する', () => st.check()] as const
        : [typeof st.report === 'object' && (st.report?.pBreak ?? 0) > 0 ? '勝っても負けても増える。しかも負けたときは、保険屋が払い切れずに破綻する。' : '勝っても負けても増える。保険屋の損は、契約が決める。', st.tray.length >= 2 ? 'コンボ実行' : '', () => st.send({ c: 'use', steps: st.tray })] as const
    : st.lesson === 1 ? [st.builder ? '型を選んで数字を決めるだけ。穴チェックを見てからデプロイする。' : '次は、あなたが客から取る番。光っている更地に店を建てる。', st.builder ? '' : '店を建てる', () => st.home !== null && st.build(st.home)] as const
      : st.lesson === 2 ? ['日を進めると、夜のあいだに住民が店を回り、払えない人は差し押さえられる。', '日を進める', () => st.send({ c: 'endTurn' })] as const
        : ['昨夜つぶれた区画の競売。赤字続きの店ほど安く出る。落札すれば評価額は土地の値段に戻る。', '', () => undefined] as const;
  return (
    <section className="coach" aria-live="polite">
      <ol>{['穴を突く', '店を建てる', '夜を越す', '競り落とす'].map((s, i) => <li key={s} className={i === st.lesson ? 'now' : i < st.lesson ? 'done' : ''}>{s}</li>)}</ol>
      <p>{st.busy ? '契約が自動で執行されている。' : text}</p>
      {label && !st.busy && <button className="btn go is-next" onClick={act}>{label}</button>}
      <button className="btn quiet" onClick={() => st.teach(4)}>案内を消す</button>
    </section>
  );
}

/** 朝いちばんに日付を大きく出す。家賃が上がる日は、ここで気づかせる */
function DayCard() {
  const g = useStore().game!;
  if (g.phase === 'over') return null;
  const up = g.turn > 1 && rentStep(g.turn) > rentStep(g.turn - 1);
  return <div className="daycard" aria-hidden="true"><b>{g.turn}</b><span>日目{up && <em>家賃が上がった</em>}</span></div>;
}

const who = (b: Bidder) => (b.fund === null ? nameOf(b.id) : `${nameOf(b.id)}のカルテル`);
function Gavel({ hit, sold }: { hit: number; sold: boolean }) {
  return (
    <svg className={`gavel ${sold ? 'is-sold' : ''}`} viewBox="0 0 120 90" aria-hidden="true">
      <ellipse cx="42" cy="80" rx="34" ry="7" fill="#3a2412" /><path d="M8 72h68v8a34 7 0 0 1-68 0z" fill="#5c3a1e" /><ellipse cx="42" cy="72" rx="34" ry="7" fill="#8a5a2f" />
      <g className="swing" key={sold ? 'sold' : hit}><path d="M44 46L112 28l3 8-68 18z" fill="#a56c39" /><path d="M44 46l68-18 1 3-68 18z" fill="#d29a5f" /><g transform="rotate(-15 40 50)"><rect x="24" y="30" width="32" height="40" rx="4" fill="#8a5a2f" /><rect x="24" y="30" width="10" height="40" rx="4" fill="#c08850" /><path d="M22 34h36v5H22zM22 61h36v5H22z" fill="#ffc53d" /></g></g>
    </svg>
  );
}
function Auction() {
  const st = useStore(), g = st.game!, a = g.auction!, play = st.play, value = plotValue(g, a.lot.plot), me = g.actors.you.cash, base = isVip(a.lot.plot) ? BAL.valueVip : BAL.valueOuter;
  const bids = [...a.bids, ...(play?.bids ?? [])], last = bids[bids.length - 1], price = play?.sold?.to ? play.sold.price : last?.price ?? a.price, ask = nextBid(a);
  const offers = [...new Set([ask, Math.ceil((ask * 1.15) / 10) * 10, Math.ceil((ask * 1.4) / 10) * 10])].filter((n) => n <= me);
  const claim = a.lot.claims.find((c) => c.to === 'you');
  const seats = new Map<string, { b: Bidder; price: number }>();
  for (const b of bids) seats.set(who(b.who), { b: b.who, price: b.price });
  const row = [...seats].sort((p, q) => q[1].price - p[1].price).slice(0, 5);
  const look = (w: number, h: number): LotLook[] => [{ plot: a.lot.plot, kind: null, vip: isVip(a.lot.plot), you: false, taped: true, busy: 0, x: 4, y: 4, w: w - 16, h: h + 8 }];
  return (
    <div className="auction" role="dialog" aria-label="強制競売">
      <div className="hall" key={a.lot.plot}>
        <header><h2>強制競売　{address(a.lot.plot)}</h2><span>{nameOf(a.lot.former)}が{a.lot.reason === 'rent' ? '家賃を払えず' : '契約を履行できず'}手放した</span>{g.lots.length > 0 && <em>このあと {g.lots.filter((l) => l.seen !== g.turn).length} 件</em>}</header>
        <div className="onblock">
          <div className="model"><View looks={look} zoom={1.25} /><span className="tape">差し押さえ</span><span className="former"><Face id={a.lot.former} down size={38} /></span></div>
          <div className={`price ${last?.who.id === 'you' ? 'mine' : ''}`}>
            <small>{last ? `${who(last.who)}の入札` : '最低入札額'}</small>
            <b><NumberFlow value={price} locales="ja-JP" /></b><i><i style={{ width: `${Math.min(100, (price / base) * 100)}%` }} /></i>
            <span className={price > base ? 'neg' : ''}>{price > base ? `土地の値段より ${cr(price - base)} 高い` : `この値で落とせれば ${cr(base - price)} の得`}</span>
          </div>
          <Gavel hit={bids.length} sold={!!play?.sold} />
        </div>
        <dl className="facts"><div><dt>いまの評価額</dt><dd>{cr(value)}</dd></div><div><dt>落札後の評価額</dt><dd>{cr(base)}</dd></div><div><dt>毎晩の家賃</dt><dd>{rentOf(a.lot.plot, g.turn)}</dd></div>{claim && <div><dt>代金から戻る額</dt><dd className="pos">最大 {cr(claim.amount)}</dd></div>}</dl>
        <ol className="seats">{row.map(([name, s], i) => <li key={name} className={`${i === 0 ? 'lead' : ''} ${s.b.id === 'you' ? 'you' : ''}`} title={isAi(s.b.id) ? ARCHETYPES[RESIDENTS[s.b.id].kind].name : ''}><b key={s.price}>{cr(s.price)}</b><Face id={s.b.id} size={46} /><span>{name}</span></li>)}{!row.length && <li className="none">まだ誰も手を挙げていない</li>}</ol>
        {play?.sold ? <div className={`sold ${play.sold.to === 'あなた' ? 'mine' : ''}`}>{play.sold.to ? <>落札<b>{play.sold.to}</b>{cr(play.sold.price)} CR</> : '買い手なし'}</div> : (
          <div className="row">
            {offers.map((n, i) => <button key={i} className={`btn go bid ${i === 0 ? 'is-next' : ''}`} data-key={i + 1} disabled={st.busy} onClick={() => st.send({ c: 'bid', amount: n })}><b>{cr(n)}</b><small>で入札<Key k={String(i + 1)} /></small></button>)}
            {!offers.length && <span className="why">次の入札には {cr(ask)} CR いる。所持金は {cr(me)} CR。</span>}
            <button className="btn bid" data-key="0" disabled={st.busy} onClick={() => st.send({ c: 'pass' })}>降りる<small><Key k="0" /></small></button>
          </div>
        )}
      </div>
    </div>
  );
}

/** 表紙の看板は、ときどき裏返って本当の契約を見せる。このゲームの説明そのもの */
const LIES = [
  { k: 'insurance', face: 'maru', hype: '負けても安心！全額+3割お返し', truth: '上限800 CR。店の現金は420 CRだけ' },
  { k: 'casino', face: 'dela', hype: '天国か地獄 2.6倍', truth: '勝率35%。平均で賭け金の9%が消える' },
  { k: 'loan', face: 'boku', hype: '誰でも即日500！審査なし', truth: '3日後に650 CR。返せなければ区画没収' },
] as const;
const KIND_ROW = ['fund', 'loan', 'casino', 'relief', 'insurance', 'casino', 'pact'] as const;
const skyline = (w: number, h: number): LotLook[] => {
  const n = Math.max(3, Math.min(7, Math.round(w / 110))), each = w / n;
  return Array.from({ length: n }, (_, i) => { const tall = h * [0.5, 0.42, 0.56, 0.45, 0.6, 0.48, 0.54][i]!; return { plot: i * 3 + 1, kind: KIND_ROW[i]!, vip: false, you: false, taped: false, busy: 0.4, x: i * each - 4, y: h - tall + 14, w: each + 6, h: tall }; });
};
function Title() {
  const st = useStore(), save = st.saved();
  return (
    <div className="title">
      <View looks={skyline} zoom={typeof innerWidth === 'number' && innerWidth < 960 ? 1.3 : 1.75} open />
      <div className="title-in">
        <h1 aria-label="CONTRACT BLOCK">{['CONTRACT', 'BLOCK'].map((w, r) => <span key={w} aria-hidden="true">{[...w].map((c, i) => <i key={i} style={{ animationDelay: `${0.15 + ((i * 5 + r * 3) % 8) * 0.09}s` }}>{c}</i>)}</span>)}</h1>
        <p>看板は嘘をつく。契約は嘘をつけない。<br />他人の条件を読み、つなぎ、潰して、15日で街を取る。</p>
        <div className="row"><button className="btn go is-next" onClick={() => st.start()}>新しい街ではじめる</button>{save && <button className="btn" onClick={() => st.resume()}>{save.turn}日目から続ける</button>}</div>
      </div>
      <div className="title-signs" aria-hidden="true">{LIES.map((s, i) => <div key={s.k} className="flip" style={{ animationDelay: `${i * 2.2}s` }}><div className={`board k-${s.k} front`}><span className={`sign face-${s.face}`}>{s.hype}</span></div><div className="back"><small>本当の契約</small>{s.truth}</div></div>)}</div>
    </div>
  );
}

const ENDS = { top: ['街いちばんの資産家', 'すべての借金が清算され、あなたが総資産1位で15日を終えた。'], monopoly: ['街の過半数を支配', '9区画があなたの名義になった。ここから先の契約は、すべてあなたが書く。'], beaten: ['首位には届かず', '15日が過ぎ、街はもっと上手に読んだ者の手に渡った。'], monopolized: ['街を乗っ取られた', '住民のひとりが9区画を押さえた。'], bankrupt: ['破産', '区画も現金も尽きた。契約書は最後まで、書いてあるとおりに動いた。'] } as const;
function Ending() {
  const st = useStore(), g = st.game!, e = g.ending!, at = e.ranking.findIndex((r) => r.id === 'you'), top = e.ranking[0]!.worth;
  const rows = e.ranking.map((r, i) => ({ ...r, i })).filter((r) => r.i < 5 || r.id === 'you');
  return (
    <div className="veil"><section className={`ending paper ${e.kind === 'top' || e.kind === 'monopoly' ? 'won' : ''}`} role="dialog" aria-label="結果">
      <Face id={e.ranking[0]!.id} size={84} /><small className="kicker">15日間の決算</small><h2>{ENDS[e.kind][0]}</h2><p>{ENDS[e.kind][1]}</p>
      <ol>{rows.map((r) => <li key={r.id} className={r.id === 'you' ? 'you' : ''}><span>{r.i + 1}位<Face id={r.id} size={30} />{nameOf(r.id)}</span><i style={{ width: `${Math.max(1, (r.worth / Math.max(1, top)) * 100)}%` }} /><b>{cr(r.worth)}</b></li>)}</ol>
      <dl><div><dt>最終順位</dt><dd>{at + 1}位</dd></div><div><dt>コンボ</dt><dd>{g.stats.combos}回</dd></div><div><dt>破産させた店</dt><dd>{g.stats.broke}軒</dd></div><div><dt>競り落とした区画</dt><dd>{g.stats.won}</dd></div><div><dt>1回の最高益</dt><dd>{cr(g.stats.best)}</dd></div></dl>
      <div className="row"><button className="btn go is-next" onClick={() => st.start()}>別の街でもう一度</button><button className="btn" onClick={() => st.start(g.seed)}>同じ街でやり直す</button></div>
    </section></div>
  );
}

function Help() {
  const st = useStore();
  return (
    <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) st.toggleHelp(false); }}><section className="help" role="dialog" aria-label="遊び方">
      <header><h2>遊び方</h2><button className="x" onClick={() => st.toggleHelp(false)} aria-label="閉じる">×</button></header>
      <dl>
        <dt>勝ち方</dt><dd>15日目の終わりに総資産1位になるか、9区画を持てば勝ち。区画も現金も失うと負け。</dd>
        <dt>1日の流れ</dt><dd>朝に店の条件が変わり、昼にあなたが3回動く。日を進めると、住民が同じ穴を奪いに来て、最後に家賃が引かれる。</dd>
        <dt>置き方</dt><dd>看板をつかんで下の台へ運ぶ。ダブルクリックか T キーでも置ける。区画は矢印キーで選べる。</dd>
        <dt>つなぐ</dt><dd>4軒までを1回の取引にまとめる。使う行動は1つ。3軒目からはガス代がかかる。予報と保険は賭ける前に、見舞金は負けた後に。</dd>
        <dt>組み込む</dt><dd>賭博場は、他人の契約を部品にできる。店の損を埋めさせても、客へのおまけにしてもいい。相手が倒れると、寄りかかった店も危ない。</dd>
        <dt>破産させると</dt><dd>払い切れなかった店は翌朝の競売へ。未払い分は、落札代金からあなたに払われる。</dd>
        <dt>悪名度</dt><dd>大きく抜くほど上がり、店の客足が減る。「悪名お断り」の保険にも入れなくなる。1日に2ずつ下がる。</dd>
        <dt>家賃</dt><dd>3日ごとに上がる。中央4区画のVIPは家賃が高いが、客は3倍来る。</dd>
      </dl>
    </section></div>
  );
}
