/** 札合わせの画面。夜襲と闘技場で共通。勝敗の計算は engine に任せ、ここは見せるだけ */
import { useEffect } from 'react';
import {
  BAL, BATTLE, CARDS, FORMS, HINT_TRUTH, MOVES, MOVE_IDS, RAID_STYLE, SPELLS, TIERS, edgeOf, fightOf, foeName, fudaName,
  type Battle as Fight, type Fuda, type Move, type Side,
} from '../engine';
import { bustUrl, cardUrl, foeUrl, frameUrl, itemUrl, type ItemId } from './assets';
import { Btn, CardBack, Item, useLayerFocus } from './bits';
import { store, useStore } from './store';

const { send } = store;

const TOOL: Record<Move, ItemId> = { strike: 'hammer', guard: 'shield', grab: 'hook' };
const pct = (n: number) => `${Math.round(n * 100)}%`;
export const Kata = ({ m }: { m: Move }) => <span className={`kata m-${m}`}>{MOVES[m].name}</span>;

/** 勝負に出す札の顔。集めた札は絵と枠をそのまま使い、型の札は道具の絵で示す */
export function Fudaface({ f }: { f: Fuda }) {
  const d = fightOf(f), c = CARDS[f];
  return (
    <span className={`card fuda m-${d.type}${c ? ` rank-${c.rank}` : ' is-form'}`}>
      <span className="card-in">
        {c ? <><img className="plate" src={cardUrl(f)} alt="" draggable={false} decoding="sync" /><img className="card-frame" src={frameUrl(c.rank, true)} alt="" draggable={false} /></> : <Item id={TOOL[d.type]} />}
        <span className="card-title">{c?.name ?? FORMS[f - 10]!.name}</span><span className="card-shine" />
      </span>
      <b className="fuda-power">{d.power}</b><Kata m={d.type} />
    </span>
  );
}

function Body({ side, name, mine }: { side: Side; name: string; mine?: boolean }) {
  return (
    <div className={`body-bar${mine ? ' is-mine' : ''}${side.body <= 3 ? ' is-low' : ''}`} aria-label={`${name}の体勢 ${side.body} / ${side.max}`}>
      <b>{name}</b><span>{Array.from({ length: side.max }, (_, i) => <i key={i} className={i < side.body ? 'on' : ''} />)}</span><em>{side.body}</em>
    </div>
  );
}

/** 札の下に書く、この一手の見込み */
function outlook(b: Fight, f: Fuda) {
  if (!b.tell) return null;
  const e = edgeOf(f, 10 + MOVE_IDS.indexOf(b.tell));
  return e > 0 ? { k: 'up', t: `有利 +${BATTLE.edge}` } : e < 0 ? { k: 'down', t: '不利' } : { k: 'even', t: '五分' };
}

export function Battle() {
  const st = useStore();
  const ref = useLayerFocus();
  const { b, stage, over } = st.fight!;
  // 相手の札は、めくる瞬間に絵が間に合うよう先に読んでおく
  useEffect(() => { for (const u of [...CARDS.map((_, i) => cardUrl(i)), ...Object.values(TOOL).map(itemUrl)]) new Image().src = u; }, []);
  const s = st.game!;
  const me = s.actors.you;
  const raid = b.raid, tier = b.tier === null ? null : TIERS[b.tier]!;
  const name = foeName(b), wait = stage !== 'wait';
  const c = stage === 'clash' ? b.last! : null;
  const honest = b.clear ? 1 : b.honest;
  const first = s.stats.won + s.stats.lost === 0;
  return (
    <div ref={ref} className={`fight ${raid ? 'is-raid' : 'is-ring'} at-${stage}${c?.hit ? ` hit-${c.hit}` : ''}${over ? ` over-${over}` : ''}`} data-layer onClick={() => { if (st.playing) st.skip(); }}>
      <div className="fight-hole" data-hole />
      <span className="fight-foe" key={name}><img src={raid ? bustUrl(raid.attacker, true) : foeUrl(b.tier!)} alt="" draggable={false} /></span>

      <section className="stake paper">
        <h2>{raid ? '夜襲' : `闘技場・${tier!.name}`}</h2>
        {raid ? <>
          <p><b>{b.exposed ? '狙いは強奪ではない' : raid.hint}</b></p>
          <small>指は強奪、風は強制放出、煙は導火（気配が正しいのは{pct(HINT_TRUTH)}）</small>
          <dl><dt>勝てば</dt><dd>被害なし。{BATTLE.spoils}両を奪う</dd><dt>負ければ</dt><dd>狙われた通りになり、HP-{BATTLE.wound}</dd></dl>
        </> : <dl><dt>勝てば</dt><dd>{tier!.prize}</dd><dt>負ければ</dt><dd>HP-{tier!.dmg}</dd></dl>}
        <p className="wheel" aria-label="剛は崩に、崩は受に、受は剛に勝つ"><Kata m="strike" /><i>▸</i><Kata m="grab" /><i>▸</i><Kata m="guard" /><i>▸</i><Kata m="strike" /></p>
      </section>

      {!c && <div className={`stance paper${b.tell ? ` m-${b.tell}` : ''}`} key={`${b.round}-${b.exposed}`}>
        <img src={itemUrl(b.tell ? TOOL[b.tell] : 'candle')} alt="" draggable={false} />
        <div><strong>{b.tell ? `${MOVES[b.tell].name}の構え` : '構えが見えない'}</strong>
          <small>{!b.tell ? '盲いた地図に惑わされている' : honest === 1 ? 'この構えに嘘はない' : `本当に${MOVES[b.tell].name}で来るのは${pct(honest)}`}</small>
          <small>癖：{raid ? RAID_STYLE[raid.attacker].habit : tier!.habit}</small></div>
      </div>}

      {first && !c && <p className="tip">構えに強い型を選ぼう。強さの差だけ相手を崩せる。</p>}

      <div className="foe-line">
        <Body side={b.foe} name={name} />
        {b.menace > 0 && <span className="menace">殺気 +{b.menace}<small>相手の札すべてに足される</small></span>}
        {b.foe.next !== 0 && <span className="menace is-next">次の札 {b.foe.next > 0 ? '+' : '−'}{Math.abs(b.foe.next)}</span>}
      </div>

      {c && <Clash b={b} over={over} name={name} />}

      <div className="my-side">
        <Body side={b.you} name="あなた" mine />
        <p className="turns" aria-label={`${BATTLE.rounds}手のうち${b.round}手目`}>{Array.from({ length: BATTLE.rounds }, (_, i) => <i key={i} className={i + 1 < b.round ? 'past' : i + 1 === b.round ? 'now' : ''} />)}<b>{b.round === BATTLE.rounds ? '最後の1手' : `あと${BATTLE.rounds - b.round + 1}手`}</b></p>
        {b.you.next !== 0 && <p className={`carry${b.you.next < 0 ? ' is-bad' : ''}`}>次の札 {b.you.next > 0 ? '+' : '−'}{Math.abs(b.you.next)}</p>}
      </div>

      <div className="fight-hand" key={`h${b.round}`}>
        {b.you.hand.map((f, i) => {
          const o = outlook(b, f);
          return (
            <button key={f} className={`play${o ? ` is-${o.k}` : ''}`} style={{ '--n': i - (b.you.hand.length - 1) / 2, '--i': i } as React.CSSProperties} disabled={wait}
              onClick={(e) => { e.stopPropagation(); send({ c: 'play', card: f }); }} aria-label={`${fudaName(f)} ${MOVES[fightOf(f).type].name} 強さ${fightOf(f).power} ${fightOf(f).text}`}>
              <Fudaface f={f} />
              <span className="play-note">{o && <em>{o.t}</em>}<small>{fightOf(f).text}</small></span>
              <kbd>{i + 1}</kbd>
            </button>
          );
        })}
      </div>

      <div className="fight-acts">
        {raid && (['WARD', 'COUNTER'] as const).map((k) => (
          <button key={k} className="charm" disabled={wait || !me.spells[k] || (k === 'COUNTER' && b.exposed)} onClick={(e) => { e.stopPropagation(); send({ c: 'ward', use: k }); }}>
            <Item id={k} /><span><b>{SPELLS[k].name}<i>残り{me.spells[k]}</i></b><small>{k === 'WARD' ? `必ず防ぎ、罰金${BAL.wardFine}両` : '強奪なら1枚奪い返して終わる'}</small></span>
          </button>
        ))}
        <Btn kind="quiet" disabled={wait} onClick={() => send({ c: 'yield' })}>{raid ? '戦わずに受ける' : '降参する'}</Btn>
        <small className="acts-note">{raid ? '狙われた通りになるが、傷は負わない' : '参加料は戻らないが、傷は負わない'}</small>
      </div>
    </div>
  );
}

function Clash({ b, over, name }: { b: Fight; over: 'win' | 'lose' | null; name: string }) {
  const c = b.last!;
  const why = (mine: boolean) => {
    const f = fightOf(mine ? c.you : c.foe), total = mine ? c.youPower : c.foePower, edge = c.edge === (mine ? 1 : -1) ? BATTLE.edge : 0, rest = total - f.power - edge;
    return [`${f.power}`, edge ? `有利+${edge}` : '', rest ? `${mine ? '次の札' : '殺気など'}${rest > 0 ? '+' : '−'}${Math.abs(rest)}` : ''].filter(Boolean).join('　');
  };
  const lost = c.hit === 'foe' ? name : 'あなた';
  return (
    <div className="clash" key={`${b.round}-${c.you}-${c.foe}`}>
      <figure className="clash-you"><Fudaface f={c.you} /><figcaption><b>{c.youPower}</b><small>{why(true)}</small></figcaption></figure>
      <span className="clash-spark" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--a': `${i * 30 + (i % 2) * 9}deg`, '--d': `${170 + ((i * 67) % 140)}px` } as React.CSSProperties} />)}</span>
      <figure className="clash-foe"><span className="clash-flip"><CardBack /><Fudaface f={c.foe} /></span><figcaption><b>{c.foePower}</b><small>{why(false)}</small></figcaption></figure>
      <div className="clash-say">
        <strong>{c.hit ? <>{lost}の体勢 <em>−{c.damage}</em></> : '相打ち'}</strong>
        {c.notes.map((n) => <p key={n}>{n}</p>)}
      </div>
      {over && <div className={`verdict is-${over}`}><strong>{over === 'win' ? '勝ち' : '負け'}</strong></div>}
    </div>
  );
}

/** 札の説明に添える、勝負での働き */
export function FightLine({ i }: { i: number }) {
  const d = fightOf(i);
  return <p className="fight-line"><small>勝負では</small><Kata m={d.type} /><b>強さ{d.power}</b><span>{d.text}</span></p>;
}
