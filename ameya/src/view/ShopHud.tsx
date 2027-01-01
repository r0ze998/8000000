/** 店の画面。瓶や客に、じかに触れる。下には、次の一手だけを大きく置く */
import { useEffect, useRef, useState } from 'react';
import { WEEK, closing, dayOf, peakOf, titleOf, weekOf, youbi } from '../core/calendar';
import { PRICE_NAME, TOOLS, YEN, again, askOf, batchOf, billsOf, bulkOf, buy, callers, canHand, choices, expected, front, hand, match, nextBill, openShop, orderOf, owed, patOf, place, price, rare, sells, shutEarly, sleep, staple, tastesOf, type Pattern, type State, type Tier, type Tool } from '../core/shop';
import { KINDS, KIND_NAME, TRAIT_NAME } from '../core/taste';
import { TEHON, TEHON_IDS, TEHON_NAME, chance } from '../core/tehon';
import { WHO, hiOf } from '../core/words';
import { Disc, Fans, Icon, Pin, Sheet, yen } from './bits';
import { Ask } from './CraftHud';
import { sfx } from './kit/sound';
import { store } from './store';
import type { World } from './world';

const shut = () => store.open('none');
const WHAT = { supply: '材料屋', rent: '家賃など', late: '待たせた分' } as const;
/** 払いまでの日と、いまの手持ちで足りるか。棒が満ちれば払える */
export const Due = ({ s }: { s: State }) => { const b = nextBill(s); if (!b) return null; const u = Math.min(1, s.cash / Math.max(1, b.yen)); return <div className={`due${u < 1 ? '' : ' full'}`}><span>{WHAT[b.what]}<b>{b.days ? `あと${b.days}日` : '今夜'}</b></span><i><b style={{ transform: `scaleX(${u})` }} /></i><small>{yen(b.yen)}</small></div>; };
const worn = (p: Pattern) => (p.tired > 0.28 ? '見飽きぎみ' : '');

/** 何を作るか。絵を押せば、すぐ台へ */
function Pots({ s }: { s: State }) {
  const own = [...s.book].reverse(), fresh = <><h3>{own.length ? '新しく' : '手本から'}</h3><div className={`gallery${own.length ? ' reel' : ''}`}>{TEHON_IDS.map((k) => <div key={k}><button data-tehon={k} onClick={() => store.craft(TEHON[k])}><Disc d={TEHON[k]} size={78} /><b>{TEHON_NAME[k]}</b></button></div>)}<div className="free"><button data-go="any" onClick={() => store.craft(chance(s.seed * 3 + s.next * 7))}><span className="ring"><Icon k="dice" /></span><b>おまかせ</b></button></div><div className="free"><button data-go="new" onClick={() => store.craft(null)}><span className="ring" /><b>白い棒</b></button></div></div></>;
  /* 柄帳が増えても、新しく作る入口は、いつも上の一列にある */
  return (<Sheet title="どんな飴にする？" close={shut} wide>{fresh}{own.length > 0 && <><h3>柄帳</h3><div className="gallery">{own.map((p) => <div key={p.id}><button data-go="remake" onClick={() => store.craft(p.design)}><Disc d={p.design} size={78} /><b>{p.name}</b><small>{worn(p) || (p.well === 1 ? 'あと一度で定番' : staple(p) ? '定番' : '')}</small></button>{staple(p) && <button className="go quick" data-go="again" onClick={() => { sfx.coin(); store.set(again(s, p.id)); store.made = { name: p.name, bags: p.bags, q: 1, staple: false }; shut(); }}>すぐ{p.bags}袋</button>}</div>)}</div></>}</Sheet>);
}
/** 触った瓶の値と中身。舞台は見えたまま */
function Jar({ s, i }: { s: State; i: number }) {
  const x = s.shelf[i], b = batchOf(s, x?.batch), p = patOf(s, b?.pat), give = b && canHand(s, b), o = orderOf(s); return (<section className="dock" aria-label="瓶"><div className="about">{p && b ? <><b>{p.name}</b><span>{b.bags}袋</span><Fans s={s} d={p.design} />{worn(p) ? <em>{worn(p)}</em> : rare(p) && <em className="rare">珍しがられている</em>}</> : <b>空いた瓶</b>}<button className="x" data-go="shelved" aria-label="とじる" onClick={() => store.touch(-1)}><svg className="icon" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>
    {x && p && <div className="tags" role="group" aria-label="値">{([0, 1, 2] as const).map((t) => <button key={t} data-tier={t} aria-pressed={x.tier === t} onClick={() => { sfx.tap(); store.set(price(s, i, t as Tier)); }}><b>{YEN.price[t]}円</b><small>{PRICE_NAME[t]}</small></button>)}</div>}
    <div className="swap" role="group" aria-label="中身を替える">{s.stock.map((q) => { const t = patOf(s, q.pat)!; return <button key={q.id} data-batch={q.id} aria-pressed={q.id === b?.id} aria-label={`${t.name} ${q.bags}袋`} onClick={() => { sfx.tap(); store.set(place(s, i, q.id)); }}><Disc d={t.design} size={50} /><small>{q.bags}袋</small></button>; })}</div>
    {give && <button className="gift" data-go="give" onClick={() => { const r = hand(s, b.id); sfx.coin(); const n = r.order.hits - s.order.hits; store.note = `「${n === 3 ? askOf(s).good : askOf(s).soso}」${r.order.state === 'open' ? '　あと一つ、違う柄を。' : ''}`; store.slot = -1; store.set(r); }}><Icon k="note" />この飴を{o.need}袋、{WHO[askOf(s).who].name}へ<Ask3 n={askOf(s).test(p!.design).filter(Boolean).length} /></button>}{front(i) && <p className="tip">{s.phase === 'morning' ? `段の上の二つが、人の足を止める。いまの並びで${expected(s)}人ほど。` : '段の上の二つが、人の足を止める。'}{!match(s) && s.stock.length > 1 ? '違う色を並べると増える。' : ''}</p>}</section>);
}
const Ask3 = ({ n }: { n: number }) => <span className="blooms" role="img" aria-label={`三つのうち${n}つ、かなっている`}>{[0, 1, 2].map((i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
function Morning({ s, w }: { s: State; w: World }) {
  const fair = !!dayOf(s.day).fair, has = s.shelf.some((x) => x), made = store.made, [ask, setAsk] = useState(false), pots = s.pots > 0, first = s.shelf.findIndex((x) => x); if (store.slot >= 0) return <Jar s={s} i={store.slot} />;
  const say = store.note || (made ? `${made.staple ? `「${made.name}」が定番になった。次からは、すぐ作れる。` : ''}` : '');
  return (<>{s.order.state === 'open' && <div className="letter">{ask ? <div onClick={() => setAsk(false)}><Ask s={s} /><small>{titleOf(orderOf(s).until)}の朝までに、{orderOf(s).need}袋。瓶に触れると渡せる</small></div> : <button data-go="ask" onClick={() => setAsk(true)}><Icon k="note" />{WHO[askOf(s).who].name}の文</button>}</div>}{has && !store.opts.seen.includes('jar') && <Pin at={() => w.jarAt(first)} className="bubble nudge">触れると、値を変えられる</Pin>}
    <footer>{say && <p className="say">{say}</p>}<div className="next">{pots && <button className="go" data-go="pots" onClick={() => { store.note = ''; store.open('pots'); }}>飴を作る<small>{s.pots > 1 ? `あと${s.pots}鍋` : 'あと一鍋'}</small></button>}{(has || !pots) && <button className={pots ? '' : 'go'} data-go="open" onClick={() => { store.made = null; store.note = ''; sfx.bell(); store.settle(); store.set(openShop(store.s!)); }}>{fair ? '屋台を開ける' : '店を開ける'}<small>{expected(s)}人ほど</small></button>}</div></footer></>);
}
/** 昼。言葉は客の口から。金は瓶から */
function Open({ s, w }: { s: State; w: World }) {
  const v = w.visit, all = callers(s), sale = v?.sale, eye = v && patOf(s, batchOf(s, s.shelf[v.slot]?.batch)?.pat), who = v && (v.c.who ? WHO[v.c.who].name : KIND_NAME[v.c.kind]), can = v && !v.help && v.slot >= 0 && s.taste > 0 && (v.step === 'look' || v.step === 'hi' || v.step === 'in');
  return (<><div className="queue" role="img" aria-label={`${all.length}人のうち${s.at}人目`}><b style={{ width: `${(s.at / all.length) * 100}%` }} /></div>{store.slot >= 0 ? <Jar s={s} i={store.slot} /> : <>{v && v.step !== 'in' && v.step !== 'out' && <Pin at={w.headAt} className={`bubble${sale ? (sale.n ? ' glad' : ' pass') : ''}`}><small>{who}</small>{v.step === 'hi' ? <p>{hiOf(v.c.who!, s.day, patOf(s, s.had[v.c.who!])?.name)}</p> : sale ? <p>{sale.line}</p> : <p className="mull">{eye ? <Disc d={eye.design} size={34} /> : null}<i /><i /><i /></p>}</Pin>}{sale && sale.n > 0 && v!.step === 'say' && <Pin at={() => w.jarAt(sale.slot)} className="coin">＋{yen(sale.yen)}</Pin>}
    <footer className="day"><button className="offer" data-go="taste" disabled={!can} onClick={() => w.offer()}>{v?.help ? '味見を渡した' : '味見を勧める'}<span className="dots">{Array.from({ length: tastesOf(s) }, (_, i) => <i key={i} className={i < s.taste ? 'on' : ''} />)}</span></button><button className="round" data-go="fast" aria-label="早回し" aria-pressed={store.opts.fast} onClick={() => store.option({ fast: !store.opts.fast })}><Icon k="fast" /></button><button className="round" data-go="early" aria-label="早じまい" title="早じまい" onClick={() => store.set(shutEarly(s))}><Icon k="moon" /></button></footer></>}</>);
}
const Known = ({ s }: { s: State }) => { const ks = KINDS.filter((k) => s.known[k]?.length); return ks.length ? <ul className="known">{ks.map((k) => <li key={k}><b>{KIND_NAME[k]}</b>{s.known[k]!.map((t) => TRAIT_NAME[t]).join('、')}</li>)}</ul> : <p className="sub">客の一言を聞くと、ここに増えていく。</p>; };
const WHY = { want: '好みと違った', dear: '高かった', tired: '見飽きていた', rough: '出来が粗かった', empty: '棚が空だった', hum: '見るだけだった' } as const;
function Night({ s }: { s: State }) {
  const log = s.log.at(-1)!, bills = billsOf(s), need = owed(s), bulk = bulkOf(s), after = Math.max(0, s.cash - YEN.living) + bulk * YEN.bulk, ok = after >= need, lost = (Object.keys(WHY) as (keyof typeof WHY)[]).map((k) => [k, s.sales.filter((x) => x.why === k).length] as const).filter(([, n]) => n).sort((a, b) => b[1] - a[1]), wares = (Object.keys(TOOLS) as Tool[]).filter((t) => sells(s, t)).slice(0, 3), past = s.log.at(-2);
  return (<Sheet title={dayOf(s.day).fair ? '市のあと' : '店じまいのあと'} foot={<button className="go" data-go="sleep" onClick={() => { sfx.lamp(); store.made = null; store.note = ''; store.sheet = closing(s.day) ? 'none' : 'letter'; store.set(sleep(s)); if (store.s!.phase !== 'morning') store.open('none'); }}>{need ? (ok ? '払って、灯りを消す' : s.grace ? '待ってもらう' : '店を閉める') : '灯りを消す'}</button>}>
    <p className="big">{yen(log.yen)}<small>{log.sold}袋売れた{past && log.yen !== past.yen ? `　昨日より${yen(Math.abs(log.yen - past.yen))}${log.yen > past.yen ? '多い' : '少ない'}` : ''}</small></p>
    {lost.length > 0 && <div className="lost">{lost.slice(0, 3).map(([k, n]) => <span key={k}><b>{n}人</b>{WHY[k]}</span>)}</div>}
    <div className="purse"><p><span>手持ち</span><b>{yen(s.cash)}</b></p>{bulk > 0 && <p><span>売れ残り{bulk}袋を問屋へ</span><b>＋{yen(bulk * YEN.bulk)}</b></p>}<p><span>今夜の暮らし</span><b>−{yen(YEN.living)}</b></p>{bills.map((b, i) => <p key={i} className="bill"><span>{{ supply: '材料屋へ', rent: '家賃', late: '待たせた払い' }[b.what]}</span><b>−{yen(b.yen)}</b></p>)}<p className={`sum${ok ? '' : ' low'}`}><span>{ok ? '残り' : '足りない'}</span><b>{yen(Math.abs(after - need))}</b></p></div>{!ok && <p className="sub">{s.grace ? '待ってもらえるのは、週に一度だけ。一割増しになる。' : 'もう待ってはもらえない。柄帳だけは残る。'}</p>}
    {!closing(s.day) && wares.length > 0 && <div className="wares">{wares.map((t) => <button key={t} data-tool={t} disabled={s.cash < TOOLS[t].yen} onClick={() => { sfx.coin(); store.set(buy(s, t)); }}><b>{TOOLS[t].name}</b><small>{TOOLS[t].does}</small><strong>{yen(TOOLS[t].yen)}</strong></button>)}</div>}{!need && <Due s={s} />}</Sheet>);
}
export function Book({ s }: { s: State }) { return <Sheet title="柄帳" close={shut} wide>{s.book.length ? <div className="gallery still">{s.book.map((p) => <div key={p.id}><Disc d={p.design} size={92} /><b>{p.name}</b><small>{p.sold ? `${p.sold}袋売れた` : ''}</small></div>)}</div> : <p>飴を作ると、ここに残る。</p>}<h3>客の好み</h3><Known s={s} /></Sheet>; }
const Bars = ({ s, week }: { s: State; week: number }) => { const a = s.log.filter((l) => weekOf(l.day) === week), max = Math.max(1, ...a.map((l) => l.yen)); return <div className="week">{a.map((l) => <div key={l.day} className={l.yen === max ? 'peak' : ''}><em>{l.yen}</em><i style={{ height: `${(l.yen / max) * 70}px` }} /><small>{youbi(l.day)}</small></div>)}</div>; };
const AHEAD = ['', '来週は、天神さんの市。飴の中に飴を入れる「合わせ組み」を、源さんに教わる。', '来週は端午の節句。子供の客が増えてくる。', '来週は、葵祭へ納める大きな注文が来る。', ''];
/** 週の終わりの控え */
function Week({ s }: { s: State }) {
  const k = weekOf(s.day), mine = s.log.filter((l) => weekOf(l.day) === k), sum = mine.reduce((a, l) => a + l.yen, 0), before = s.log.filter((l) => weekOf(l.day) === k - 1).reduce((a, l) => a + l.yen, 0), debt = s.bills.reduce((a, b) => a + b.yen, 0), fresh = s.book.filter((p) => p.sold && weekOf(p.day) === k).sort((a, b) => b.sold - a.sold)[0] ?? [...s.book].sort((a, b) => b.sold - a.sold)[0];
  return (<Sheet title={`${['一', '二', '三', '四'][k - 1]}週目の控え`} foot={<button className="go" data-go="next" onClick={() => store.nextWeek()}>次の週へ</button>}><p className="big">{yen(sum)}<small>{debt ? `${yen(debt)}は、待ってもらっている。来週の終わりまでに。` : before && sum === before ? '先週と同じ。' : before ? `先週より${yen(Math.abs(sum - before))}${sum >= before ? '多い' : '少ない'}` : '払いは、みな済ませた。'}</small></p><Bars s={s} week={k} />{fresh && <div className="best"><Disc d={fresh.design} size={104} /><p><b>{fresh.name}</b>{weekOf(fresh.day) === k ? 'この週に生まれた顔' : 'いちばん売れてきた柄'}。<span className="nb">{fresh.sold}袋。</span></p></div>}<p className="lead">{AHEAD[k]}</p></Sheet>);
}
/** ひと月の終わり。顔なじみが、柄帳から一つずつ選ぶ */
function End({ s }: { s: State }) {
  const debt = s.bills.reduce((a, b) => a + b.yen, 0), sum = s.log.reduce((a, l) => a + l.yen, 0), bags = s.log.reduce((a, l) => a + l.sold, 0);
  return (<Sheet title="ひと月が終わった" wide foot={<button className="go" data-go="again" onClick={() => store.again()}>もう一度、春から</button>}><p className="lead">{debt ? '払いは少し待ってもらった。それでも、路地に飴屋の灯りは残った。' : '路地の飴屋に、ひと月、灯りがともった。'}{`${bags}袋、${yen(sum)}。柄帳は${s.book.length}頁になった。`}</p><h3>顔なじみが選んだ柄</h3><ul className="picks">{choices(s).map(({ who, pat }) => <li key={who}><Disc d={pat.design} size={72} /><p><small>{WHO[who].who}　{WHO[who].name}</small><b>{pat.name}</b>{WHO[who].end}</p></li>)}</ul></Sheet>);
}
const Shut = ({ s }: { s: State }) => <Sheet title="店を閉めた" foot={<button className="go" data-go="retry" onClick={() => store.retry()}>{titleOf((weekOf(s.day) - 1) * WEEK + 1)}から、やり直す</button>}><p className="lead">払いが足りなかった。その週の初めへ戻る。組んだ{s.book.length}つの柄は、手元に残っている。</p><div className="strip">{s.book.map((p) => <Disc key={p.id} d={p.design} size={56} />)}</div><p className="sub">{s.stock.length ? '売れ残りが多かった。値を下げるか、違う柄を並べてみよう。' : '飴が足りなかった。細く伸ばすと、一鍋から多く取れる。'}</p></Sheet>;
/** 朝。日付と一言だけ。どこを押しても始まる */
function Letter({ s }: { s: State }) { const d = dayOf(s.day), p = peakOf(s.day), left = p ? p.day - s.day : 0, r = useRef<HTMLButtonElement>(null); useEffect(() => r.current?.focus(), []); return <button ref={r} className="dawn" data-go="read" onClick={shut}><small>{youbi(s.day)}曜　{d.sky}</small><strong>{titleOf(s.day)}</strong><span>{d.word}</span>{p && left > 0 && left < 7 && !d.word.includes('あと') && <em>{p.name}まで、あと{left}日</em>}</button>; }
export function ShopHud({ s, w }: { s: State; w: World }) {
  const clear = store.sheet === 'none'; return <>{s.phase === 'morning' && store.sheet !== 'letter' && <Morning s={s} w={w} />}{s.phase === 'open' && <Open s={s} w={w} />}{clear && s.phase === 'night' && <Night s={s} />}{clear && s.phase === 'week' && <Week s={s} />}{clear && s.phase === 'end' && <End s={s} />}{clear && s.phase === 'shut' && <Shut s={s} />}{store.sheet === 'letter' && s.phase === 'morning' && <Letter s={s} />}{store.sheet === 'pots' && <Pots s={s} />}{store.sheet === 'book' && <Book s={s} />}</>;
}
