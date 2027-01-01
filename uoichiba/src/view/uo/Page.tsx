/** 市場と作業場の画面。言葉は words に、規則は core にある */
import { useEffect, useMemo, useState } from 'react';
import { dream, span } from '../../core/belief';
import { LAST, dayOf } from '../../core/days';
import { KEYS, LOOKS, TRICKS, type Fish, type Truth } from '../../core/fish';
import { RIVALS, type Rival } from '../../core/rivals';
import { SHOPS, type Shop } from '../../core/shops';
import { CUTS, PLAIN, PURSE, begin, canHide, left, mindsOf, power, quote, skill, tomorrow, wonFish, type Week } from '../../core/week';
import { ASK, DAWN, GEAR, KEY, LOOK, MANNER, NEED, NEWS, NO, PART, SEA, SHOP, TALK, TRICK, WHO, WHOM, burnW, fatW, heart, hueW, man, order, plumpW, r50, reason, say, yen } from '../words';
import { COST, IDLE } from '../../core/fish';
import { Uo } from './uo';

interface Props { g: Uo; next: (w: Week) => void; leave: () => void }
/** 引き合う値の幅。目利き帳に書けた騙し方だけを踏まえる */
const bandOf = (w: Week, f: Fish) => span(dream(f, w.day, w.orders, w.trust, w.tricks));
function useBand(w: Week, f: Fish | undefined): [number, number] { const key = f ? `${w.day}-${f.id}-${Object.keys(f.seen).join()}-${w.orders.map((o) => o.taken).join()}` : ''; return useMemo(() => (f ? bandOf(w, f) : [0, 0]), [key]); }
const half = (x: number) => Math.round(x / 50) * 50;

function Card({ g, f, set }: { g: Uo; f: Fish; set: boolean }) {
  const w = g.w, [a, b] = useBand(w, f), m = mindsOf(w), cap = w.caps[f.id] ?? half((a + b) / 2), step = (d: number) => g.cap(f.id, half(Math.max(500, cap + d)));
  return <div className="notes"><b>{NO[f.id]}　{f.kg}キロ</b><span>{SEA[f.sea]}の{GEAR[f.gear]}。揚がって{['一日', '二日', '三日'][f.days - 1]}</span><span>{plumpW(f.plump)}。{f.spiked ? '頭に締めた穴あり' : '頭に穴なし'}。{f.iced ? '尾まで氷がよく効く' : '氷は並'}</span>
    {LOOKS.map((l) => f.seen[l] && <span key={l} className="saw">{LOOK[l][0]}：{say(f.seen[l])}</span>)}{w.watched.map((r) => <span key={r} className="ppl">{WHO[r]}：{m[r].nods[f.id] ? 'うなずいた' : '首をかしげた'}</span>)}
    {w.tricks.filter((k) => (k === 'ice' ? f.iced && f.seen.tail : k === 'soft' ? f.days === 3 && f.seen.belly : f.gear === 'purse' && f.seen.dig)).map((k) => <span key={k} className="care">用心：{TRICK[k][0]}</span>)}
    <span className="band">自分の見立て　{r50(a)}〜{r50(b)}円</span><span className="cap">付け値　<strong>{cap.toLocaleString('ja-JP')}円</strong>{set && <i><button aria-label="付け値を下げる" data-cap="down" onClick={() => step(-100)}>−</button><button aria-label="付け値を上げる" data-cap="up" onClick={() => step(100)}>＋</button></i>}</span></div>;
}
function Book({ w, close }: { w: Week; close: () => void }) {
  return <section className="sheet book" role="dialog" aria-label="目利き帳"><h2>目利き帳</h2><h3>騙される条件</h3><ul>{TRICKS.map((k) => <li key={k}>{w.tricks.includes(k) ? <><b>{TRICK[k][0]}</b>{TRICK[k][1]}。{TRICK[k][2]}。</> : <span className="dim">まだ、身をもって知らない</span>}</li>)}</ul>
    <h3>競り相手</h3><ul>{RIVALS.map((r) => <li key={r}><b>{WHO[r]}</b>{MANNER[r]}。{w.said.filter((s) => s.who === r).slice(-3).map((s) => <small key={s.day}>{s.day}日目「{TALK[r][s.says]}」→ 本当は「{NEED[s.need]}」だった</small>)}</li>)}</ul>
    <h3>得意先</h3><ul>{SHOPS.map((s) => <li key={s}><b>{SHOP[s][0]}</b>{SHOP[s][1]}。<small>付き合い：{heart(w.trust[s])}</small></li>)}</ul><div className="tools"><button className="go" data-go="close" onClick={close}>閉じる</button></div></section>;
}
function Dawn({ g }: { g: Uo }) {
  const w = g.w, [t, text] = DAWN[w.day - 1]!; return <section className="sheet dawn"><p className="day">{w.day}日目 / {LAST}</p><h2>{t}</h2><p>{text}</p>{w.news.length > 0 && <ul className="news">{w.news.map((n, i) => <li key={i} className={n.kind}><b>{SHOP[n.shop][0]}</b>{NEWS[n.kind]}</li>)}</ul>}
    {w.orders.length > 0 && <><h3>今朝の注文</h3><ul className="orders">{w.orders.map((o, i) => <li key={i}><div><b>{SHOP[o.shop][0]}</b>「{ASK[o.shop]}」<small>{order(o)}。果たせば三割五分増し</small></div><button data-order={i} aria-pressed={o.taken} onClick={() => g.take(i, !o.taken)}>{o.taken ? '受けた' : '受ける'}</button></li>)}</ul></>}<p className="money">手元 {yen(w.cash)}<small>競りで使えるのは{man(power(w))}まで</small></p><div className="tools"><button className="go" data-go="market" onClick={() => g.open()}>市場へ</button></div></section>;
}
/** 読みと、切って分かった中身を、並べて見せる */
function Gap({ guess, truth }: { guess: Truth; truth: Truth }) { const W = { fat: fatW, hue: hueW, burn: burnW }; return <div className="gap">{KEYS.map((k) => <div key={k}><b>{KEY[k]}</b><i><u style={{ left: `${guess[k] * 100}%` }} /><s style={{ left: `${truth[k] * 100}%` }} /></i><span>{W[k](truth[k])}</span></div>)}<p><u />競ったときの読み<s />切って分かった中身</p></div>; }
function Why({ g, next }: Props) {
  const w = g.w, p = w.past.at(-1)!, f = wonFish(w), a = p.account, m = mindsOf(w), bad = p.yen < 0, lost = a ? a.lines.reduce((x, l) => x + l.yen, 0) : 0;
  return <section className="end" data-why><h2>{f ? (bad ? `${man(p.yen)}の損` : `${man(p.yen)}のもうけ`) : '今朝は、買わずに帰る'}</h2>
    {f && a && <><p className="verdict">{bad ? (a.sound ? '分かっていた事から見れば、買ってよい値だった。それでも外れる朝はある。' : '分かっていた事から見ても、高い買い物だった。') : a.sound ? (lost < -50000 ? '読みは外れた。それでも、安く買えていたから助かった。' : '読みの内の、よい買い物だった。') : '高く買ったが、中身に助けられた。'}</p><Gap guess={a.guess} truth={f.truth} />
      <h3>{bad ? 'なぜ外れたか' : '読みとの差'}</h3>{a.lines.length ? <ul className="why">{a.lines.slice(0, 4).map((l, i) => { const [h, t] = reason(l); return <li key={i} className={l.yen < 0 ? 'minus' : 'plus'} data-cause={l.cause}><b>{h}</b><em>{l.yen < 0 ? '−' : '＋'}{man(l.yen)}</em><span>{t}</span></li>; })}</ul> : <p>読みと中身は、ほぼ同じだった。</p>}{a.trick && <p className="learn">目利き帳に「{TRICK[a.trick][0]}」を書いた。次からは、見立てに入る。</p>}</>}
    <h3>勘定</h3><table><tbody>{w.sales.map((s, i) => <tr key={i}><th>{PART[s.part]}を{SHOP[s.shop][0]}へ{s.kept ? '（注文）' : ''}{s.hid ? '（焼けを黙って）' : ''}</th><td>{yen(s.yen)}</td></tr>)}{f && <tr><th>競り値（{f.kg}キロ）</th><td>{yen(-w.paid)}</td></tr>}<tr><th>{f ? '氷・運び・場所代' : '場所代'}</th><td>{yen(f ? -COST : -IDLE)}</td></tr><tr className="sum"><th>手元</th><td>{yen(w.cash)}</td></tr></tbody></table>{f && skill(w) < 0.985 && <p>包丁の狂いで減った身は{Math.round((1 - skill(w)) * 100)}％。</p>}
    <h3>ほかの魚と、相手の胸の内</h3><ul className="rest">{w.fish.filter((x) => x !== f).map((x) => { const t = w.taken[x.id]; return <li key={x.id}><b>{NO[x.id]}</b>{say(x.truth)}<small>{t ? (t.who === 'none' ? '買い手なし' : `${WHOM[t.who]}が1キロ${t.price.toLocaleString('ja-JP')}円で買った`) : ''}</small></li>; })}{RIVALS.map((r) => <li key={r}><b>{WHO[r]}</b>今朝の欲しさ：{NEED[m[r].need]}</li>)}</ul>
    <div className="tools"><button className="go" data-go="next" onClick={() => next(tomorrow(w))}>{w.day >= LAST ? '七日を終える' : '翌朝へ'}</button></div></section>;
}
function End({ g, next, leave }: Props) {
  const w = g.w, all = w.cash - PURSE, top = Math.max(1, ...w.past.map((p) => Math.abs(p.yen))), deep = SHOPS.filter((s) => w.trust[s] >= 3), cold = SHOPS.filter((s) => w.trust[s] < 1.5);
  return <section className="end"><p className="day">七日を終えて</p><h2>{all >= 0 ? `${man(all)}のもうけ` : `${man(all)}の損`}</h2><div className="week">{w.past.map((p) => <div key={p.day}><i><u className={p.yen < 0 ? 'minus' : ''} style={{ height: `${(Math.abs(p.yen) / top) * 100}%` }} /></i><b>{p.yen < 0 ? '−' : ''}{Math.round(Math.abs(p.yen) / 10000)}</b><small>{p.bought ? `${p.day}日` : '見送り'}</small></div>)}</div>
    <p>{deep.length ? `${deep.map((s) => SHOP[s][0]).join('、')}は、もうあなたの魚を待っている。` : '得意先との付き合いは、まだこれから。'}{cold.length ? `${cold.map((s) => SHOP[s][0]).join('、')}とは、少し間があいてしまった。` : ''}{w.tricks.length ? `身をもって覚えた騙し方は、${w.tricks.length}つ。` : '手がかりに騙される怖さは、まだ知らない。'}</p><ul className="rest">{SHOPS.map((s) => <li key={s}><b>{SHOP[s][0]}</b>付き合い：{heart(w.trust[s])}</li>)}</ul><p>ここまでが、最初の区切りです。八日目は、まだありません。</p><div className="tools"><button className="go" data-go="again" onClick={() => next(begin(1 + Math.floor(Math.random() * 90000)))}>別の七日を始める</button><button onClick={leave}>表紙へ</button></div></section>;
}
function Hud(p: Props) {
  const { g } = p, w = g.w, [book, setBook] = useState(false), [people, setPeople] = useState(false), [hide, setHide] = useState(false), d = dayOf(w.day), f = w.fish[g.sel], lotFish = w.fish[w.at], band = useBand(w, lotFish);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code !== 'Space' || g.shown !== 'bid' || e.repeat) return; e.preventDefault(); g.raise(!g.hand); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [g]); useEffect(() => { g.brisk = band[0] * 0.7; }, [g, band]);
  const fresh = g.shown === 'look' && w.time === d.time && !w.orders.length && !w.watched.length && !w.heard.length, [read, setRead] = useState(!fresh), top = <header><h1>{w.day}日目</h1><button data-go="book" onClick={() => setBook(true)}>目利き帳</button></header>;
  if (g.shown === 'end') return <End {...p} />; if (g.shown === 'order' || (fresh && !read)) return <div onClickCapture={(e) => { if ((e.target as HTMLElement).dataset.go === 'market') setRead(true); }}><Dawn g={g} /></div>; if (book) return <Book w={w} close={() => setBook(false)} />;
  if (g.shown === 'look') {
    const c = g.close, m = mindsOf(w), dots = <p className="count">残りの刻<i>{Array.from({ length: d.time }, (_, i) => <b key={i} className={i < w.time ? 'on' : ''} />)}</i></p>;
    return <>{top}{f && <aside><Card g={g} f={f} set /></aside>}<footer>{c?.how === 'talk' ? <p className="hint speech"><small>{WHO[c.who]}</small>「{TALK[c.who][m[c.who].says]}」</p> : c ? <p className="hint">{WHO[c.who]}が魚を見て回る。{w.fish.map((x) => `${NO[x.id]}に${m[c.who].nods[x.id] ? 'うなずき' : '首をかしげ'}`).join('、')}、離れた。</p> : <p className="hint">{f ? (g.near ? say(f.seen[g.near]!) : w.time ? 'どこを調べる？ 一か所で一刻。' : '下見はここまで。付け値を決めて、競りへ。') : w.time ? (d.watch ? '魚を調べるか、人を見るか。刻は限られている。' : '気になる魚に近づこう。') : '下見はここまで。競りの鐘が鳴る。'}</p>}{dots}
      {f && !people && <div className="tools">{LOOKS.map((k) => <button key={k} data-look={k} aria-pressed={g.near === k} disabled={!f.seen[k] && w.time === 0} onClick={() => g.inspect(k)}>{LOOK[k][0]}<small>{LOOK[k][1]}</small></button>)}</div>}
      {people && <div className="folk">{RIVALS.map((r) => <div key={r}><b>{WHO[r]}</b><span>{MANNER[r]}</span><div><button data-watch={r} disabled={!w.watched.includes(r) && !w.time} aria-pressed={w.watched.includes(r)} onClick={() => g.face(r, 'watch')}>眺める</button><button data-talk={r} disabled={!w.heard.includes(r) && !w.time} aria-pressed={w.heard.includes(r)} onClick={() => g.face(r, 'talk')}>立ち話</button></div></div>)}</div>}
      <div className="tools">{w.fish.map((x) => <button key={x.id} data-fish={x.id} aria-pressed={!people && g.sel === x.id} onClick={() => { setPeople(false); g.pick(x.id); }}>{NO[x.id]}</button>)}{d.watch && <button data-go="people" aria-pressed={people} onClick={() => { setPeople(!people); g.back(); }}>人を見る</button>}<button className="go" data-go="bid" onClick={() => { setPeople(false); g.start(); }}>競りへ</button></div></footer></>;
  }
  if (g.shown === 'bid' && w.lot && lotFish) {
    const l = w.lot, over = l.over, cap = w.caps[lotFish.id] ?? half((band[0] + band[1]) / 2), gone = (Object.entries(l.drops) as [Rival, number][]), m = mindsOf(w), broke = l.price * lotFish.kg > power(w);
    return <>{top}<aside><Card g={g} f={lotFish} set={false} />{w.heard.length > 0 && <div className="notes said">{w.heard.map((r) => <span key={r}><b>{WHO[r]}</b>「{TALK[r][m[r].says]}」</span>)}</div>}</aside><footer>{gone.length > 0 && <p className="sub drops">{gone.map(([r, y]) => `${WHO[r]} ${y.toLocaleString('ja-JP')}円で降りた`).join('　')}</p>}<div className={`price${l.price > cap ? ' over' : ''}`}><small>{NO[w.at]}　1キロ</small><strong>{l.price.toLocaleString('ja-JP')}<span>円</span></strong><small>一本で {man(l.price * lotFish.kg)}</small></div>
      <p className="hint">{over ? (over === 'me' ? 'あなたに落ちた' : over === 'none' ? '買い手がつかなかった' : `${WHO[over]}に落ちた`) : broke ? '手元の金では、もう届かない。' : l.calls === 0 ? '手を上げている間、値は上がる。高いと思ったら下ろす。' : l.up.length ? `手を上げているのは、${l.up.map((r) => WHO[r]).join('、')}` : 'もう誰も上げていない'}</p><div className="meter"><b style={{ animationPlayState: over ? 'paused' : 'running', animationDuration: `${g.pace}s` }} key={`${w.at}-${l.calls}`} /></div><div className="tools"><button className="go big" data-go="hand" aria-pressed={g.hand} disabled={!!over || broke} onClick={() => g.raise(!g.hand)}>{g.hand ? '手を下ろす' : '手を上げる'}</button><button data-go="skip" disabled={!!over || g.hand} onClick={() => g.skip()}>見送る</button></div></footer></>;
  }
  if (g.shown === 'cut') return <>{top}<footer><p className="count">包丁 {Math.min(CUTS, w.off.length + 1)} / {CUTS}</p><p className="hint">{['金の線をなぞって、頭を落とす', '脇腹の真ん中を、尾まで一息に引く', '腹に包丁を入れて、身を起こす'][Math.min(CUTS - 1, w.off.length)]}</p><p className="sub">ゆっくりでいい。線を外れるほど、売れる身が減る。</p></footer></>;
  if (g.shown === 'open') return <>{top}<footer><p className="hint">{g.note === 'seen' ? say(wonFish(w)!.truth) : ' '}</p>{g.note === 'seen' && <button className="go" data-go="sell" onClick={() => g.toSell()}>得意先を呼ぶ</button>}</footer></>;
  if (g.shown === 'sell') {
    const x = wonFish(w)!, rest = left(w), burnt = canHide(x.truth), plain = x.truth.burn >= PLAIN, n = (q: 'back' | 'belly') => rest.filter((r) => r === q).length;
    const ord = (s: Shop) => w.orders.find((o) => o.shop === s && o.taken); return <>{top}<footer><p className="hint">{rest.length ? `どこへ売る？ 背が${n('back')}丁、腹が${n('belly')}丁。同じ店に重ねると、値は下がる。` : '今朝の身は、すべて売れた'}</p>{plain && rest.length > 0 && <p className="sub">焼けがひどく、切り口を見れば誰にでも分かる。隠せない。</p>}{burnt && rest.length > 0 && <div className="tools honest"><span className="sub">{burnW(x.truth.burn)}。店には、</span><button data-go="tell" aria-pressed={!hide} onClick={() => setHide(false)}>正直に言う</button><button data-go="hide" aria-pressed={hide} onClick={() => setHide(true)}>黙っておく</button></div>}
      <div className="shops">{SHOPS.map((s) => { const o = ord(s); return <div key={s}><b>{SHOP[s][0]}<small>{heart(w.trust[s])}</small></b><span>{o ? <em className={o.done ? 'done' : ''}>{o.done ? '注文を果たした' : `注文：${order(o)}`}</em> : SHOP[s][1]}</span><div>{(['back', 'belly'] as const).map((q) => <button key={q} data-sell={`${q}-${s}`} disabled={!n(q) || g.busy} onClick={() => g.sell(q, s, hide)}>{PART[q]}<small>{n(q) ? man(quote(w, q, s, hide && burnt)) : '—'}</small></button>)}</div></div>; })}</div></footer></>;
  }
  if (g.shown === 'why') return <Why {...p} />; return null;
}
export const Page = Object.assign(Hud, { Act: Uo });
