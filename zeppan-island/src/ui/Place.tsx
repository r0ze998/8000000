/** 右の頁：拠点の説明と、そこでできる営み */
import { useState } from 'react';
import {
  BAL, CARDS, DEPTHS, LOCS, NPCS, SPELLS, TIERS, SS_FROM_DAY, cardOdds, hiloMultiplier, pactOf, remaining, rivals, threatsTo, trapOdds,
  type Depth, type GameState, type LocId, type NpcId,
} from '../engine';
import { plateUrl } from './assets';
import { Btn, Item, Left, Portrait, Who, kindOf, no, yen } from './bits';
import { store } from './store';

const send = store.send;
const pct = (n: number) => `${Math.round(n * 100)}%`;

export function PlacePage({ s, sel }: { s: GameState; sel: LocId }) {
  const here = s.visit?.loc === sel;
  const L = LOCS[sel];
  const people = rivals(s).filter((a) => a.loc === sel);
  return (
    <div className="place">
      <header className="place-head"><img src={plateUrl(`spot_${sel}`)} alt="" draggable={false} /><div><small>{L.sub}</small><h2>{L.name}</h2><p>{L.text}</p></div></header>
      {!here && (
        <div className="place-go">
          <Btn kind="main" onClick={() => send({ c: 'visit', loc: sel })} disabled={s.ap <= 0 || !!s.hilo} hint={s.ap > 0 ? '行動1回を使う' : '今日の行動は使い切った'}>ここを訪ねる</Btn>
        </div>
      )}
      {here && <Activity s={s} loc={sel} />}
      <People s={s} people={people.map((a) => a.id as NpcId)} here={here} />
      <Vigil s={s} />
    </div>
  );
}

function People({ s, people, here }: { s: GameState; people: NpcId[]; here: boolean }) {
  if (!people.length) return <p className="quiet-note">今日、ここに居合わせる者はいない。</p>;
  return (
    <section className="folk">
      <h3>居合わせる者</h3>
      {people.map((id) => {
        const a = s.actors[id];
        const ally = pactOf(s, 'you', id);
        const can = here && s.visit!.contact > 0 && a.sleep <= 0;
        return (
          <div className="folk-row" key={id}>
            <Portrait id={id} size="s" />
            <Who id={id} />
            {ally && <span className="tag">盟約</span>}
            {a.sleep > 0 ? <span className="tag">眠り{a.sleep}日</span> : here && <Btn onClick={() => send({ c: 'contact', ai: id })} disabled={!can}>{can ? '話しかける' : '接触済み'}</Btn>}
          </div>
        );
      })}
    </section>
  );
}

/** 夜の警戒。誰の隣で眠るかを決める材料 */
function Vigil({ s }: { s: GameState }) {
  const t = threatsTo(s).slice(0, 3);
  const me = s.actors.you;
  return (
    <section className="vigil">
      <h3>今夜の気配</h3>
      {me.hushed && s.binding?.actor !== 'you' ? <p>潮止めの鐘が鳴っている。今夜は誰も近づけない。</p>
        : t.length ? <ul>{t.map((k) => <li key={k.id} className={`lv-${k.level}`}><b>{NPCS[k.id as NpcId].name}</b>{k.level === 3 ? 'が狙っている' : 'に隙を見せている'}{s.actors[k.id].loc === me.loc ? '（同じ拠点）' : ''}</li>)}</ul>
        : <p>いまのところ、強い殺気はない。</p>}
      <p className="small">防御札：聖域{me.spells.WARD}・反射{me.spells.COUNTER}</p>
    </section>
  );
}

function Activity({ s, loc }: { s: GameState; loc: LocId }) {
  const left = s.visit!.activity > 0;
  const me = s.actors.you;
  if (s.hilo) return <HiloBox s={s} />;
  if (loc === 'market') return <div className="acts"><Btn kind="main" onClick={() => store.go('market')}>市の頁を開く</Btn></div>;
  if (loc === 'ruins') return <Ruins s={s} left={left} />;
  if (loc === 'inn') return (
    <div className="acts">
      <Btn onClick={() => send({ c: 'rest' })} disabled={!left || me.hp >= 100} hint={`HP+${BAL.restHeal}`}>休む</Btn>
      <Btn onClick={() => send({ c: 'hearsay' })} disabled={!left || me.gold < BAL.hearsayPrice} hint={`${yen(BAL.hearsayPrice)}・欲しい札の持ち主がわかる`}>確かな噂を買う</Btn>
      {!left && <Done />}
    </div>
  );
  if (loc === 'spellshop') return (
    <div className="shop">
      {s.shop.map((o) => (
        <div className="shop-row" key={o.spell}>
          <span className={`glyph ${kindOf(o.spell)}`}><Item id={o.spell} /></span>
          <div><b>{SPELLS[o.spell].name}</b><small>{SPELLS[o.spell].kind}・手持ち{me.spells[o.spell]}</small><p>{SPELLS[o.spell].text}</p></div>
          <Btn onClick={() => send({ c: 'buySpell', spell: o.spell })} disabled={!o.stock || me.gold < o.price}>{o.stock ? yen(o.price) : '売切'}</Btn>
        </div>
      ))}
      {me.bomb && <Btn kind="danger" onClick={() => send({ c: 'defuse' })} disabled={me.gold < BAL.defusePrice} hint={yen(BAL.defusePrice)}>導火を断ってもらう</Btn>}
    </div>
  );
  if (loc === 'arena') return (
    <div className="acts">
      {TIERS.map((t, i) => (
        <Btn key={t.name} onClick={() => send({ c: 'duelStart', tier: i as Depth })} disabled={!left || me.gold < t.fee} hint={`参加${yen(t.fee)}・負けるとHP-${t.dmg}・${t.habit}`}>
          {t.name}「{t.foe}」── {t.prize}
        </Btn>
      ))}
      {!left && <Done />}
    </div>
  );
  return <Casino s={s} left={left} />;
}
const Done = () => <p className="quiet-note">ここでの営みは終えた。</p>;

function Ruins({ s, left }: { s: GameState; left: boolean }) {
  return (
    <div className="acts">
      {DEPTHS.map((d, i) => {
        const ranks = (['C', 'B', 'A', 'SS'] as const).filter((r) => d.w[r] > 0 && (r !== 'SS' || s.day >= SS_FROM_DAY) && CARDS.some((c, k) => c.rank === r && remaining(s, k) > 0));
        return (
          <Btn key={d.name} onClick={() => send({ c: 'explore', depth: i as Depth })} disabled={!left}
            hint={ranks.length ? `札${pct(cardOdds(s, i as Depth))}（${ranks.join('・')}）　罠${pct(trapOdds(s, i as Depth))}・HP-${d.dmg[0]}〜${d.dmg[1]}` : `札は掘り尽くされた。金だけが残る　罠${pct(trapOdds(s, i as Depth))}`}>
            {d.name}を探る
          </Btn>
        );
      })}
      {!left && <Done />}
    </div>
  );
}

function HiloBox({ s }: { s: GameState }) {
  const h = s.hilo!;
  const up = hiloMultiplier(h.card, true), down = hiloMultiplier(h.card, false);
  return (
    <div className="hilo">
      <div className="hilo-num" key={`${h.streak}-${h.card}`}>{h.card}</div>
      <p>場の金 <b>{yen(h.pot)}</b>　{h.streak}連勝（{BAL.hiloMax}で打ち止め）</p>
      <div className="duel-moves">
        <Btn onClick={() => send({ c: 'hiloGuess', high: true })} disabled={!up} hint={up ? `${pct((13 - h.card) / 12)}・${up.toFixed(2)}倍` : '出ない'}>次は上</Btn>
        <Btn onClick={() => send({ c: 'hiloGuess', high: false })} disabled={!down} hint={down ? `${pct((h.card - 1) / 12)}・${down.toFixed(2)}倍` : '出ない'}>次は下</Btn>
        <Btn kind="main" onClick={() => send({ c: 'hiloCash' })}>降りる</Btn>
      </div>
      <p className="small">目は1〜13。いまと同じ目は出ない。</p>
    </div>
  );
}

function Casino({ s, left }: { s: GameState; left: boolean }) {
  const me = s.actors.you;
  const [stake, setStake] = useState(300);
  const cards = CARDS.map((c, i) => ({ c, i })).filter(({ c, i }) => me.cards[i]! > 0 && (c.rank === 'C' || c.rank === 'B'));
  return (
    <div className="acts">
      <div className="stake">
        {[100, 300, 700, 1500].map((v) => <button key={v} className={stake === v ? 'on' : ''} onClick={() => setStake(v)}>{v}</button>)}
        <Btn onClick={() => send({ c: 'hiloStart', stake })} disabled={!left || me.gold < stake} hint="次の目が上か下か。いつでも降りられる">高低に{yen(stake)}賭ける</Btn>
      </div>
      <h3>札を賭ける<small>勝率{pct(BAL.wagerWin)}。勝てば一段上の札に化け、負ければ市に流れる</small></h3>
      {cards.length ? cards.map(({ c, i }) => (
        <Btn key={i} onClick={() => send({ c: 'wager', card: i })} disabled={!left} hint={<>{me.cards[i]! > 1 ? `余り${me.cards[i]! - 1}枚` : '最後の1枚'}　<Left s={s} i={i} /></>}>{no(i)} {c.name}</Btn>
      )) : <p className="quiet-note">賭けられる札（C・B）がない。</p>}
      {!left && <Done />}
    </div>
  );
}
