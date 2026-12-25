/** 本の各見開き */
import { useRef, useState } from 'react';
import {
  CARDS, LOCS, LOC_IDS, NPCS, NPC_IDS, SPELL_IDS, buyPrice, distinct, missing, nameOf, nextBid, pactOf, remaining, rightPageUsed, RIGHT_PAGE_SLOTS, sellPrice, sinkRate, unclaimed,
  type GameState, type NpcId,
} from '../engine';
import { Art, Btn, Card, Left, Pick, Portrait, Spark, SpellCard, no, yen } from './bits';
import { PlacePage } from './Place';
import { stageAnchor } from './scene/Stage';
import { store, useStore } from './store';

const send = store.send;

/** 地図。拠点は立体の箱庭の上にあり、ここではその名札と、右に開く手控えだけを出す */
export function MapView({ s }: { s: GameState }) {
  const me = s.actors.you;
  const { sel: at } = useStore();
  const sel = at ?? me.loc;
  return (
    <div className="mapview">
      <div className="hole">
        <i className="aim" data-hole />
        <Hint s={s} />
      </div>
      <div className="spots">
        {LOC_IDS.map((l) => {
          const folk = NPC_IDS.filter((id) => s.actors[id].alive && s.actors[id].loc === l);
          return (
            <button key={l} ref={stageAnchor(l)} className={`spot${sel === l ? ' is-sel' : ''}${me.loc === l ? ' is-here' : ''}`} onClick={() => store.look(l)}>
              <span className="pins" aria-hidden="true">{[...(me.loc === l ? ['you' as const] : []), ...folk].map((id) => <Portrait key={id} id={id} size="s" />)}</span>
              <span className="spot-name">{LOCS[l].sub}</span>
              <span className="sr">{LOCS[l].name}。{folk.map(nameOf).join('、') || '誰もいない'}{me.loc === l ? '。あなたはここにいる' : ''}</span>
            </button>
          );
        })}
      </div>
      <aside className="slip paper" key={sel}><PlacePage s={s} sel={sel} /></aside>
    </div>
  );
}

/** 遊びながら覚えるための一言。状況に合う最初の1つだけを出す */
function Hint({ s }: { s: GameState }) {
  const me = s.actors.you;
  const n = distinct(me);
  const text = s.binding ? (s.binding.actor === 'you' ? '今夜を越えれば脱出。防御札をあるだけ集めて夜を迎えよう。' : `${nameOf(s.binding.actor)}から1枚でも奪えば、製本は止まる。`)
    : me.bomb ? '導火は、札を渡す／「濡れた導火線」／札屋／カガリ討伐のどれかで消せる。'
    : s.day === 1 && s.stats.explored === 0 ? '欲しい拠点を選んで訪ねよう。残部があるうちは、遺跡で掘るのが一番安い。'
    : s.day === 1 && s.ap > 0 ? '1日に訪ねられるのは2か所。居合わせた相手には話しかけられる。'
    : s.day <= 2 && s.ap === 0 ? '行動を終えたら夜へ。最後にいた拠点で眠るので、隣に誰がいるかも大事だ。'
    : n >= 7 && !s.alarmed.includes('you') ? '8種に達すると、島の全員が敵に回る。先に防御札を。'
    : null;
  return text ? <p className="hint">{text}</p> : null;
}

export function BookSpread({ s }: { s: GameState }) {
  const me = s.actors.you;
  const { fresh } = useStore();
  const used = rightPageUsed(me);
  const extras = CARDS.map((_, i) => i).filter((i) => me.cards[i]! + me.fakes[i]! >= 2);
  const spells = SPELL_IDS.filter((k) => me.spells[k] > 0);
  return (
    <div className="spread">
      <div className="page">
        <h2 className="page-title">コレクション<span className="stars" aria-hidden="true">{CARDS.map((_, i) => <i key={i} className={i < distinct(me) ? 'on' : ''} />)}</span><small>{distinct(me)} / 10</small></h2>
        <div className="pockets">
          {CARDS.map((c, i) => {
            const have = me.cards[i]! + me.fakes[i]! > 0;
            return (
              <div key={i} className={`pocket rank-${c.rank}${have ? ' has' : ''}${unclaimed(s, i) === 0 ? ' is-out' : ''}`}>
                {have ? <Card i={i} fresh={fresh === i} onClick={() => store.open({ m: 'card', card: i })} /> : (
                  <button className="pocket-empty" onClick={() => store.open({ m: 'card', card: i })}><Art i={i} /><b>{no(i)}</b><span>{c.name}</span></button>
                )}
                <Left s={s} i={i} />
              </div>
            );
          })}
        </div>
        <Leads s={s} />
      </div>
      <div className="page">
        <h2 className="page-title">フリーページ<small className={used >= RIGHT_PAGE_SLOTS ? 'warn' : ''}>{used} / {RIGHT_PAGE_SLOTS}</small></h2>
        <div className="frees">
          {spells.map((k) => <SpellCard key={k} id={k} count={me.spells[k]} onClick={() => store.open({ m: 'spell', spell: k })} />)}
          {extras.map((i) => <Card key={i} i={i} count={me.cards[i]! + me.fakes[i]! - 1} note="余り" onClick={() => store.open({ m: 'card', card: i })} />)}
          {Array.from({ length: Math.max(0, 8 - spells.length - extras.length) }, (_, i) => <span key={`e${i}`} className="free-empty" />)}
        </div>
        <p className="small">余りの札は、市で売る・交渉に出す・賭ける・版に還すのどれにも使える。呪符は札屋で手に入る。</p>
      </div>
    </div>
  );
}

/** 欠けた札を、いま知っている範囲でどこから得られるか */
function Leads({ s }: { s: GameState }) {
  const lack = missing(s.actors.you);
  if (!lack.length) return <p className="notice">10種すべて揃った。あとは夜を越えるだけだ。</p>;
  return (
    <section className="leads">
      <h3>欠けた札の手がかり</h3>
      <ul>{lack.map((i) => {
        const cheap = s.listings.filter((l) => l.card === i && l.seller !== 'you').map((l) => buyPrice(s, l)).sort((a, b) => a - b)[0];
        const known = NPC_IDS.filter((id) => s.actors[id].alive && ((s.intel[id]?.cards[i] ?? 0) > 0 || s.sightings.some((k) => k.actor === id && k.card === i)));
        const where = [
          remaining(s, i) > 0 && `版に${remaining(s, i)}枚`, s.auction?.card === i && '今日の競り', cheap !== undefined && `市で${yen(cheap)}`,
          known.length > 0 && `${known.map(nameOf).join('、')}が持っていた`,
        ].filter(Boolean);
        return <li key={i} className={`rank-${CARDS[i]!.rank}`}><b>{no(i)}</b>{where.length ? where.join('／') : <em>行方知れず。「盗視」か宿の噂で探す</em>}</li>;
      })}</ul>
    </section>
  );
}

export function MarketSpread({ s }: { s: GameState }) {
  const me = s.actors.you;
  const here = s.visit?.loc === 'market';
  const [pickCard, setPick] = useState<number | null>(null);
  const [fake, setFake] = useState(false);
  const [rate, setRate] = useState(1.2);
  const list = [...s.listings].sort((a, b) => a.card - b.card || a.price - b.price);
  const sellable = CARDS.map((_, i) => i).filter((i) => (fake ? true : me.cards[i]! > 0));
  const cur = pickCard !== null && sellable.includes(pickCard) ? pickCard : null;
  return (
    <div className="spread">
      <div className="page">
        <h2 className="page-title">灯なし市{sinkRate(s) < 1 && <small className="warn">値崩れ中 {Math.round((1 - sinkRate(s)) * 100)}%引き</small>}{s.event === 'fair' && <small className="warn">大市 2割引き</small>}</h2>
        {!here && <p className="notice">品は眺めるだけ。売り買いは闇市を訪ねてから。<Btn onClick={() => send({ c: 'visit', loc: 'market' })} disabled={s.ap <= 0 || !!s.hilo}>{s.ap > 0 ? '訪ねる（行動1）' : '行動なし'}</Btn></p>}
        {s.auction && (
          <div className="auction">
            <Card i={s.auction.card} onClick={() => store.open({ m: 'card', card: s.auction!.card })} />
            <div><h3>本日の競り</h3><p>いまの値 <b>{yen(s.auction.bid)}</b></p><p className="small">{s.auction.leader ? `${nameOf(s.auction.leader)}が競っている` : 'まだ誰も声を上げていない'}</p>
              <Btn kind="main" onClick={() => send({ c: 'bid' })} disabled={!here || me.gold < nextBid(s.auction.bid)}>{yen(nextBid(s.auction.bid))}で声を上げる</Btn></div>
          </div>
        )}
        <div className="listings">
          {!list.length && <p className="quiet-note">台の上には何もない。</p>}
          {list.map((l) => {
            const p = buyPrice(s, l);
            const r = p / s.prices[l.card]!;
            const need = !me.cards[l.card];
            return (
              <div key={l.id} className={`listing rank-${CARDS[l.card]!.rank}${need ? ' is-need' : ''}`}>
                <b className="l-no">{no(l.card)}</b>
                <span className="l-name">{CARDS[l.card]!.name}{need && <em>未収</em>}<small>{l.seller === 'you' ? 'あなたの出品' : nameOf(l.seller)}</small></span>
                <span className={`l-rate${r > 1.6 ? ' hi' : r < 0.9 ? ' lo' : ''}`}>相場の{r.toFixed(1)}倍</span>
                {l.seller === 'you' ? <span className="l-own">{l.fake ? '偽札' : yen(p)}</span> : <Btn onClick={() => send({ c: 'buy', id: l.id })} disabled={!here || me.gold < p}>{yen(p)}</Btn>}
              </div>
            );
          })}
        </div>
      </div>
      <div className="page">
        <h2 className="page-title">相場</h2>
        <table className="rates"><tbody>
          {CARDS.map((c, i) => {
            const h = s.priceHistory.map((d) => d[i]!);
            const diff = h.length > 1 ? h[h.length - 1]! - h[h.length - 2]! : 0;
            return (
              <tr key={i} className={`rank-${c.rank}`}>
                <th>{no(i)}</th><td className="r-name">{c.name}</td><td><Left s={s} i={i} /></td><td><Spark xs={h} /></td>
                <td className="r-price">{yen(s.prices[i]!)}</td><td className={`r-diff ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`}>{diff > 0 ? '+' : ''}{diff || '—'}</td>
              </tr>
            );
          })}
        </tbody></table>
        <section className="sellbox">
          <h3>売る{me.spells.FAKE > 0 && <label><input type="checkbox" checked={fake} onChange={(e) => { setFake(e.target.checked); setPick(null); }} />「偽造」で偽札を出す</label>}</h3>
          <div className="chips">
            {sellable.length ? sellable.map((i) => <Pick key={i} i={i} on={cur === i} note={!fake && me.cards[i]! > 1 ? `余${me.cards[i]! - 1}` : undefined} onClick={() => setPick(i)} />) : <p className="quiet-note">売る札がない。</p>}
          </div>
          {cur !== null && (
            <div className="sell-act">
              {!fake && <Btn onClick={() => { if (send({ c: 'sell', card: cur })) setPick(null); }} disabled={!here} hint={me.cards[cur] === 1 ? '最後の1枚。バインダーから抜ける' : '今すぐ金になる'}>元締めへ {yen(sellPrice(s, cur))}</Btn>}
              <div className="ask"><input type="range" min={0.5} max={3} step={0.1} value={rate} onChange={(e) => setRate(+e.target.value)} aria-label="出品価格の倍率" />
                <Btn onClick={() => { if (send({ c: 'list', card: cur, price: Math.round((s.prices[cur]! * rate) / 10) * 10, fake })) { setPick(null); setFake(false); } }} disabled={!here} hint="夜のあいだに誰かが買うかもしれない">{yen(Math.round((s.prices[cur]! * rate) / 10) * 10)}で出品</Btn></div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const mood = (v: number) => (v <= -50 ? '憎悪' : v <= -20 ? '敵意' : v < 15 ? '様子見' : v < 45 ? '好意' : '信頼');

export function PeopleSpread({ s }: { s: GameState }) {
  const half = [NPC_IDS.slice(0, 4), NPC_IDS.slice(4)];
  return (
    <div className="spread">
      {half.map((ids, k) => (
        <div className="page" key={k}>
          <h2 className="page-title">{k ? '　' : '7人のライバル'}</h2>
          {ids.map((id) => <Person key={id} s={s} id={id} />)}
          {k === 1 && (
            <section className="listintel"><h3>「一覧」の写し{s.listIntel && <small>第{s.listIntel.day}日</small>}</h3>
              {s.listIntel ? <div className="holders">{CARDS.map((c, i) => <span key={i} className={s.listIntel!.copies[i]! > c.limit ? 'warn' : ''}><b>{no(i)}</b>{s.listIntel!.holders[i]}人<i>出回り{s.listIntel!.copies[i]}</i></span>)}</div>
                : <p className="quiet-note">呪符「一覧」を使うと、札ごとの所持者数が写る。出回りが部数を超えていれば、偽札が混じっている。</p>}
            </section>
          )}
        </div>
      ))}
    </div>
  );
}
function Person({ s, id }: { s: GameState; id: NpcId }) {
  const a = s.actors[id];
  const it = s.intel[id];
  const n = s.listIntel?.distinct[id];
  const seen = s.sightings.filter((k) => k.actor === id && (!it || k.day > it.day));
  if (!a.alive) return <div className="person is-dead"><Portrait id={id} /><div><b>{nameOf(id)}</b><p>脱落</p></div></div>;
  const count = it ? it.cards.filter((c) => c > 0).length : null;
  return (
    <div className="person">
      <Portrait id={id} />
      <div>
        <p className="person-head"><b>{nameOf(id)}</b><i>{NPCS[id].role}</i>{pactOf(s, 'you', id) && <span className="tag">盟約 第{pactOf(s, 'you', id)!.until}日まで</span>}{s.alarmed.includes(id) && <span className="tag tag-red">警鐘</span>}</p>
        <p className="motto">{NPCS[id].motto}</p>
        <p className="person-stat"><span>{LOCS[a.loc].sub}</span><span className={a.att.you <= -20 ? 'warn' : ''}>{mood(a.att.you)}</span><span>{it && (!s.listIntel || it.day >= s.listIntel.day) ? `${count}種（第${it.day}日）` : n !== undefined ? `${n}種（第${s.listIntel!.day}日）` : '種類数不明'}</span></p>
        {(it || seen.length > 0) && <div className="chips is-tiny">
          {it?.cards.map((c, i) => c > 0 && <span key={i} className={`chip rank-${CARDS[i]!.rank}${s.actors.you.cards[i] ? '' : ' want'}`}>{no(i)}{c > 1 && <i>×{c}</i>}</span>)}
          {seen.map((k, i) => <span key={`s${i}`} className={`chip rank-${CARDS[k.card]!.rank} want`}>{no(k.card)}<i>第{k.day}日</i></span>)}
          {it && (it.spells.WARD > 0 || it.spells.COUNTER > 0) && <span className="tag">守り 聖{it.spells.WARD} 反{it.spells.COUNTER}</span>}
        </div>}
      </div>
    </div>
  );
}

export function LogSpread({ s }: { s: GameState }) {
  const days = Array.from({ length: s.day }, (_, i) => s.day - i);
  const mid = Math.ceil(days.length / 2);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="spread">
      {[days.slice(0, mid), days.slice(mid)].map((ds, k) => (
        <div className="page" key={k} ref={k ? undefined : ref}>
          <h2 className="page-title">{k ? '　' : '記録'}</h2>
          {k === 0 && s.rumors.length > 0 && <section className="rumors"><h3>今朝の噂<small>8割がた本当</small></h3>{s.rumors.map((r) => <p key={r}>{r}</p>)}</section>}
          {ds.map((d) => (
            <section key={d} className="logday"><h3>第{d}日</h3>
              <ul>{s.log.filter((l) => l.day === d && !l.secret).reverse().map((l, i) => <li key={i} className={`tone-${l.tone}`}>{l.text}</li>)}</ul>
            </section>
          ))}
        </div>
      ))}
    </div>
  );
}
