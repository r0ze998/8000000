/** 本の上に重なるもの：札の詳細・呪符・交渉・夜・演出・終局 */
import { useEffect, useState } from 'react';
import {
  BAL, CARDS, EVENTS, NPCS, NPC_IDS, SPELLS, distinct, huntOdds, alliesOf, inMarket, nameOf, pactOf, remaining, rivals,
  type GameState, type NpcId, type Offer, type SpellId,
} from '../engine';
import type { ItemId } from './assets';
import { FightLine } from './Battle';
import { Art, Btn, Card, CardBack, Item, Left, Pick, Portrait, Sheet, Who, kindOf, no, useLayerFocus, yen } from './bits';
import { setSettings, useSettings } from './settings';
import { isMuted, setMuted, sfx } from './sound';
import { store, useStore } from './store';

const send = store.send;
const close = () => store.open(null);
const alive = (s: GameState) => rivals(s).map((a) => a.id as NpcId);

export function CardSheet({ s, card }: { s: GameState; card: number }) {
  const ref = useLayerFocus();
  const c = CARDS[card]!;
  const me = s.actors.you;
  const have = me.cards[card]! > 0;
  const [target, setTarget] = useState<NpcId | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const ready = c.needs === 'npc' ? target !== null : c.needs ? choice !== null : true;
  const last = me.cards[card] === 1;
  const known = NPC_IDS.filter((id) => s.actors[id].alive && ((s.intel[id]?.cards[card] ?? 0) > 0 || s.sightings.some((k) => k.actor === id && k.card === card)));
  return (
    <div className="veil is-dark" data-layer ref={ref} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
    <section className={`study rank-${c.rank}`} role="dialog" aria-modal="true" aria-label={`${no(card)} ${c.name}`}>
      <div className={`study-card${have ? '' : ' is-lack'}`}><Card i={card} big /></div>
      <div className="study-text">
        <div>
          <h2><small>{no(card)}</small>{c.name}</h2>
          <p className="flavor">{c.flavor}</p>
          <dl><dt>階級</dt><dd>{c.rank}</dd><dt>残部</dt><dd><Left s={s} i={card} /></dd><dt>相場</dt><dd>{yen(s.prices[card]!)}</dd><dt>市の品</dt><dd>{inMarket(s, card)}枚</dd><dt>手持ち</dt><dd>{me.cards[card]! + me.fakes[card]!}枚</dd></dl>
          {!have && <p>{known.length ? `心当たり：${known.map(nameOf).join('、')}` : remaining(s, card) > 0 ? '遺跡・闘技場・市で手に入る。' : '版にはもうない。持ち主を探して、買うか、組むか、騙すか、奪うしかない。'}</p>}
        </div>
      <section className="use">
        <h3>版に還すと</h3><p className="effect">{c.effect}</p>
        <FightLine i={card} />
        {have && c.needs === 'npc' && <div className="picks">{alive(s).map((id) => <button key={id} className={target === id ? 'on' : ''} onClick={() => setTarget(id)}><Portrait id={id} size="s" />{nameOf(id)}</button>)}</div>}
        {have && (c.needs === 'cCard' || c.needs === 'anyCard') && <div className="chips">{CARDS.map((k, i) => (c.needs === 'cCard' ? k.rank === 'C' : i !== card) && <Pick key={i} i={i} on={choice === i} want={!me.cards[i]} disabled={c.needs === 'cCard' && remaining(s, i) === 0} onClick={() => setChoice(i)} />)}</div>}
        {have && <Btn kind={last ? 'danger' : 'main'} disabled={!ready || s.phase !== 'day'} hint={last ? '最後の1枚。10種から抜け、島の残部に1枚戻る' : '余りを使う。島の残部に1枚戻る'}
          onClick={() => { if (send({ c: 'useCard', card, ...(target ? { target } : {}), ...(choice !== null ? { pick: choice } : {}) })) close(); }}>使って版に還す</Btn>}
      </section>
      <button className="close" onClick={close}>閉じる<kbd>Esc</kbd></button>
      </div>
    </section>
    </div>
  );
}

export function SpellSheet({ s, spell }: { s: GameState; spell: SpellId }) {
  const def = SPELLS[spell];
  const [target, setTarget] = useState<NpcId | null>(null);
  const [card, setCard] = useState<number | null>(null);
  const me = s.actors.you;
  const near = spell === 'STEAL' || spell === 'DUMP';
  const list = alive(s).filter((id) => !near || s.actors[id].loc === me.loc);
  const passive = def.kind === '防御' || spell === 'FAKE';
  const ok = me.spells[spell] > 0 && !passive && (spell === 'LIST' || (target !== null && (spell !== 'STEAL' || card !== null))) && (!near || !!s.visit);
  const it = target ? s.intel[target] : undefined;
  return (
    <Sheet title={`呪符「${def.name}」`} onClose={close}>
      <div className="spell-head"><span className={`glyph is-big ${kindOf(spell)}`}><Item id={spell} /></span><p>{def.text}。<small>手持ち{me.spells[spell]}枚</small></p></div>
      {def.kind === '防御' && <p className="notice">夜、襲われた瞬間に選んで使う。持っているだけでいい。</p>}
      {spell === 'FAKE' && <p className="notice">闇市の「売る」か、交渉の席で使う。翌朝には露見し、恨まれる。</p>}
      {!passive && spell !== 'LIST' && (
        <>
          <h3>相手</h3>
          {near && !s.visit ? <p className="quiet-note">今日はまだどこも訪ねていない。相手のいる拠点へ行ってから使う。</p>
            : list.length ? <div className="picks">{list.map((id) => <button key={id} className={target === id ? 'on' : ''} onClick={() => { setTarget(id); setCard(null); }}><Portrait id={id} size="s" />{nameOf(id)}{pactOf(s, 'you', id) && <span className="tag tag-red">盟約</span>}</button>)}</div>
            : <p className="quiet-note">同じ拠点には誰もいない。「磁力」なら相手の隣へ飛べる。</p>}
        </>
      )}
      {spell === 'STEAL' && target && (
        <>
          <h3>名指しする札<small>{it ? `第${it.day}日に見た中身を表示` : '中身は不明。外せば空振り'}</small></h3>
          <div className="chips">{CARDS.map((_, i) => <Pick key={i} i={i} on={card === i} dim={!!it && !it.cards[i]} want={!me.cards[i]} note={it && it.cards[i]! > 0 ? '所持' : undefined} onClick={() => setCard(i)} />)}</div>
        </>
      )}
      {!passive && <Btn kind={target && pactOf(s, 'you', target) && near ? 'danger' : 'main'} disabled={!ok || s.phase !== 'day'} hint={target && pactOf(s, 'you', target) && near ? '盟約を破ることになる' : undefined}
        onClick={() => { if (send({ c: 'cast', spell, ...(target ? { target } : {}), ...(card !== null ? { card } : {}) })) close(); }}>「{def.name}」を使う</Btn>}
    </Sheet>
  );
}

export function Parley({ s }: { s: GameState }) {
  const c = s.contact!;
  const a = s.actors[c.ai];
  const def = NPCS[c.ai];
  const me = s.actors.you;
  const [o, setO] = useState<Offer>({ give: null, giveFake: false, gold: 0, want: null });
  const [tip, setTip] = useState(false);
  const it = s.intel[c.ai];
  const set = (p: Partial<Offer>) => setO((v) => ({ ...v, ...p }));
  useEffect(() => { if (c.last?.accepted) setO({ give: null, giveFake: false, gold: 0, want: null }); }, [c.last]);
  const ally = pactOf(s, 'you', c.ai);
  const shown = (i: number) => a.cards[i]! >= 2 || (it && it.cards[i]! > 0);
  const line = c.last?.line ?? def.lines.hello;
  const empty = o.give === null && o.want === null && o.gold <= 0;
  const allies = alliesOf(s, 'you').filter((i) => i !== 'bomber').length;
  const ref = useLayerFocus();
  const slot = (i: number | null, empty: string) => (i === null ? <span className="slot-empty">{empty}</span> : <Card i={i} />);
  return (
    <div className="parley" data-layer ref={ref} role="dialog" aria-modal="true" aria-label={`${nameOf(c.ai)}との交渉`}>
      <div className="parley-seat" data-hole>
        <Portrait id={c.ai} size="l" />
        <div className="speech"><Who id={c.ai} />{ally && <span className="tag">盟約</span>}<blockquote key={line + c.offers}>{line}</blockquote>
          {c.last && !c.last.accepted && c.last.gap > 0 && <p className="gap">あと{yen(c.last.gap)}ぶん足りない</p>}</div>
      </div>
      <div className="parley-main paper">
        <div className="tray">
          <div className="slot"><small>差し出す</small>{slot(o.give, '札なし')}{o.giveFake && o.give !== null && <em>偽札</em>}</div>
          <div className="gold"><b>{o.gold === 0 ? '金は動かさない' : o.gold > 0 ? `${yen(o.gold)}を払う` : `${yen(-o.gold)}を受け取る`}</b>
            <span>{[-500, -100, 100, 500].map((d) => <button key={d} onClick={() => set({ gold: Math.min(me.gold, o.gold + d) })}>{d > 0 ? '+' : ''}{d}</button>)}</span>
            {c.last && c.last.gap > 0 && <button className="fill" onClick={() => set({ gold: Math.min(me.gold, o.gold + c.last!.gap) })}>不足分を足す</button>}
            <small>手持ち {yen(me.gold)}</small></div>
          <div className="slot"><small>求める</small>{slot(o.want, '札なし')}</div>
        </div>
        <section><h3>あなたの札</h3>
          <div className="chips">
            {CARDS.map((_, i) => (me.cards[i]! > 0 || o.giveFake) && <Pick key={i} i={i} on={o.give === i} note={o.giveFake ? undefined : me.cards[i]! > 1 ? `余${me.cards[i]! - 1}` : '最後'} onClick={() => { sfx.draw(); set({ give: o.give === i ? null : i }); }} />)}
            {!o.giveFake && me.cards.every((n) => !n) && <p className="quiet-note">出せる札がない。</p>}
          </div>
          {me.spells.FAKE > 0 && <label className="fake"><input type="checkbox" checked={o.giveFake} onChange={(e) => set({ giveFake: e.target.checked, give: null })} />偽札を本物として出す（「偽造」を使う）</label>}
        </section>
        <section><h3>相手の札<small>濃いのは、持っているとわかっている札。朱の印はあなたの未収</small></h3>
          <div className="chips">{CARDS.map((_, i) => <Pick key={i} i={i} on={o.want === i} dim={!shown(i)} want={!me.cards[i]} onClick={() => { sfx.draw(); set({ want: o.want === i ? null : i }); }} />)}</div>
        </section>
        <div className="parley-go"><Btn kind="main" onClick={() => send({ c: 'propose', offer: o })} disabled={empty || c.offers <= 0} hint={c.offers > 0 ? `あと${c.offers}回まで聞いてくれる` : 'もう聞く耳を持たない'}>この条件で持ちかける</Btn>
          <Btn kind="quiet" onClick={() => send({ c: 'leave' })}>席を立つ</Btn></div>
        <div className="parley-acts">
          {!ally && <Btn onClick={() => send({ c: 'pact' })} disabled={c.pactAsked} hint={`${BAL.pactDays}日間襲い合わず、バインダーを見せ合う`}>盟約を持ちかける</Btn>}
          <Btn onClick={() => setTip(!tip)} disabled={c.tipped} hint="敵意の矛先を誰かに向ける">噂を流す</Btn>
          {c.ai === 'bomber' && <Btn kind="danger" onClick={() => send({ c: 'hunt' })} hint={`成功${Math.round(huntOdds(allies) * 100)}%（盟友${allies}人）・失敗でHP-25`}>討ち取る</Btn>}
          {c.ai === 'bomber' && me.bomb && <Btn onClick={() => send({ c: 'comply' })} disabled={!me.cards[me.bomb.demand]} hint={CARDS[me.bomb.demand]!.name}>要求の札を渡す</Btn>}
          {me.spells.STEAL > 0 && <Btn kind="danger" onClick={() => store.open({ m: 'spell', spell: 'STEAL' })} hint="席の空気は二度と戻らない">「強奪」を構える</Btn>}
        </div>
        {tip && !c.tipped && <div className="picks">{alive(s).filter((id) => id !== c.ai).map((id) => <button key={id} onClick={() => { send({ c: 'tip', about: id }); setTip(false); }}><Portrait id={id} size="s" />{nameOf(id)}</button>)}</div>}
      </div>
    </div>
  );
}

/** 夜。星空と七人を主役にし、文字は字幕として流す */
export function Night() {
  const st = useStore();
  const s = st.game!;
  const lines = st.night!;
  const settled = !st.playing;
  const dawn = settled && s.phase === 'day';
  const bad = lines.filter((l) => l.tone === 'bad' || l.tone === 'alarm');
  if (dawn) return (
    <div className="dawn" data-layer>
      <section className="morning paper">
        <h2><small>第</small>{s.day}<small>日</small></h2>
        <p className="morning-event"><b>{EVENTS[s.event].name}</b>{EVENTS[s.event].text}</p>
        {bad.length > 0 && <div><h3>夜のあいだに</h3><ul>{bad.slice(-5).map((l) => <li key={l.id}>{l.text}</li>)}</ul></div>}
        {s.rumors.length > 0 && <div><h3>今朝の噂</h3><ul className="is-rumor">{s.rumors.map((r) => <li key={r}>{r}</li>)}</ul></div>}
        <Btn kind="main" onClick={() => st.wake()}>島へ出る</Btn>
      </section>
    </div>
  );
  return (
    <div className="night" data-layer onClick={() => { if (st.playing) st.skip(); }}>
      <header><h2>夜</h2>{st.playing && <button className="close" onClick={(e) => { e.stopPropagation(); st.skipAll(); }}>すべて送る</button>}</header>
      <div className="night-hole" data-hole />
      <ul className="captions" aria-live="polite">
          {!lines.length && settled && <li>島は静かだった。静かすぎるほどに。</li>}
          {lines.slice(-4).map((l) => <li key={l.id} className={`tone-${l.tone}`}>{l.text}</li>)}
        </ul>
    </div>
  );
}

/** 割り込み演出の合図と、そこで見せる小物 */
const SIGN: Record<string, ItemId> = { 覧: 'LIST', 視: 'PEEK', 磁: 'MAGNET', 奪: 'STEAL', 偽: 'FAKE', 放: 'DUMP', 聖: 'WARD', 反: 'COUNTER', 鐘: 'bell', 綴: 'binder', 火: 'bomb', 破: 'scissors', 裏: 'dagger', 落: 'candle' };

export function FxLayer() {
  const { fx, skip, game } = useStore();
  if (!fx || fx.f === 'open' || fx.f === 'clash') return null;
  const n = game ? distinct(game.actors.you) : 0, more = game ? game.actors.you.cards[(fx as { card?: number }).card ?? 0]! > 1 : false;
  if (fx.f === 'obtain') return (
    <div className={`fx fx-obtain rank-${CARDS[fx.card]!.rank}`} onClick={skip}>
      <div className="fx-stars" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--a': `${i * 22.5}deg`, '--d': `${230 + ((i * 83) % 150)}px`, '--w': `${(i % 4) * 0.05}s` } as React.CSSProperties} />)}</div>
      <div className="fx-card"><div className="flip"><CardBack /><Card i={fx.card} big /></div></div>
      <strong className="fx-get">{n >= 10 ? 'COMPLETE!' : more ? 'GET!' : 'NEW CARD!'}</strong>
      <p>{CARDS[fx.card]!.name}<small>{fx.how}</small></p>
      <div className="stars" aria-label={`${n} / 10`}>{CARDS.map((_, i) => <i key={i} className={i < n ? (i === n - 1 && !more ? 'on is-last' : 'on') : ''} />)}</div>
    </div>
  );
  if (fx.f === 'deplete') return (
    <div className="fx fx-deplete" onClick={skip}><div className="fx-card"><Card i={fx.card} big note="残り0枚" /></div><strong>絶版</strong><p>{CARDS[fx.card]!.name}は、もう版に残っていない。持ち主を探せ</p></div>
  );
  if (fx.f === 'boom') return <div className="fx fx-boom" onClick={skip}><Item id="bomb" /><p>{fx.text}</p></div>;
  return (
    <div className={`fx fx-cut cut-${fx.tone}`} onClick={skip}>
      <div className="cut-band">{fx.face && <Portrait id={fx.face} size="l" night={fx.tone !== 'ai'} />}{SIGN[fx.glyph] ? <Item id={SIGN[fx.glyph]!} /> : <span className="cut-back"><CardBack /></span>}<div><h2>{fx.title}</h2><p>{fx.text}</p></div></div>
    </div>
  );
}

const ENDS = { escape: ['脱出', '10種のカードが揃い、迎えの船が来た。'], rival: ['先着', '船は一隻しか来ない。乗ったのは、あなたではなかった。'], timeout: ['水没', '十二日目の夜が明け、島は海に還った。'], dead: ['脱落', '札は一枚ずつ、版に還っていく。'] } as const;
export function Ending({ s }: { s: GameState }) {
  const e = s.ending!;
  const [all, setAll] = useState(false);
  const [title, text] = ENDS[e.kind];
  const rank = Object.values(s.actors).map((a) => ({ id: a.id, n: distinct(a), alive: a.alive })).sort((a, b) => b.n - a.n);
  const me = s.actors.you;
  return (
    <div className={`ending end-${e.kind}`} data-layer>
      <div className="end-hole" data-hole />
      <div className="ending-in">
        <header><h1>{title}</h1><p>{text}{e.by && <><br />{nameOf(e.by)}が、第{e.day}日に10種を揃えた。</>}{e.cause && <><br />死因：{e.cause}</>}</p></header>
        <div className="end-set">{CARDS.map((c, i) => <span key={i} className={`endleaf rank-${c.rank}${me.cards[i] ? ' has' : ''}`}>{me.cards[i] ? <Art i={i} /> : null}<b>{no(i)}</b></span>)}</div>
        <div className="end-cols">
          <ol>{rank.map((r) => <li key={r.id} className={r.id === 'you' ? 'me' : ''}><Portrait id={r.id} size="s" /><span>{nameOf(r.id)}</span><b>{r.alive ? `${r.n}種` : '脱落'}</b></li>)}</ol>
          <dl><dt>奪った札</dt><dd>{s.stats.stolen}</dd><dt>奪われた札</dt><dd>{s.stats.robbed}</dd><dt>取引</dt><dd>{s.stats.traded}</dd><dt>版に還した札</dt><dd>{s.stats.used}</dd><dt>残った金</dt><dd>{yen(me.gold)}</dd><dt>島の種</dt><dd>{s.seed}</dd></dl>
        </div>
        <div className="end-acts">
          <Btn kind="main" onClick={() => store.toTitle()}>新しい島へ</Btn>
          <Btn onClick={() => store.start(s.origin, s.seed)} hint="札の出方も七人も、始まりは同じ">同じ島をやり直す</Btn>
          <Btn kind="quiet" onClick={() => setAll(!all)}>{all ? '全記録を閉じる' : '夜の真相を読む'}</Btn>
        </div>
        {all && <ul className="truth">{s.log.map((l, i) => <li key={i} className={`tone-${l.tone}${l.secret ? ' is-secret' : ''}`}><b>{l.day}</b>{l.text}</li>)}</ul>}
      </div>
    </div>
  );
}

export function Help() {
  return (
    <Sheet title="遊び方" onClose={close} wide>
      <div className="help">
        <section><h3>目的</h3><p>12日以内に10種（001〜010）をすべてバインダーに収め、<b>揃えたまま一夜を越える</b>と脱出。先に越えられるか、12日が過ぎるか、HPが0になると負け。</p></section>
        <section><h3>札には部数がある</h3><p>C5部・B3部・A2部・SSは1部だけ。残りが0になると「絶版」で、もう掘っても出ない。使った札は版に1枚還り、また掘れるようになる。</p></section>
        <section><h3>1日</h3><p>行動1回で拠点を1つ訪ね、そこで営みを1回と、居合わせた1人への接触を1回できる。行動を終えたら夜へ。最後にいた拠点で眠る。</p></section>
        <section><h3>札合わせ</h3><p>夜襲と闘技場では、手札から1枚ずつ出し合う。<b>剛は崩に、崩は受に、受は剛に強く</b>、有利なら強さ+3。強さの差だけ相手の体勢を崩し、先に0にするか、4手のあとに多く残した側が勝つ。集めた札はそのまま手札になり、出してもなくならない。</p></section>
        <section><h3>夜の守り</h3><p>種類を集めるほど殺気が増し、襲う側の札が強くなる。分が悪ければ<b>聖域</b>で必ず防げる。<b>反射</b>は強奪にだけ効き、1枚奪い返す。</p></section>
        <section><h3>8種の鐘</h3><p>誰かが8種に届くと鐘が鳴り、ほかの全員が止めに来る。あなたでも、相手でも同じ。</p></section>
        <section><h3>終盤</h3><p>8日目から市が値崩れし、9日目から全員の手番が1つ増える。</p></section>
        <section><h3>操作</h3><p>矢印キーで選び、Enterで決める。1〜5で頁、Eで夜へ、Spaceで演出を送る、Escで閉じる・設定。ゲームパッドは左スティックと下ボタン、LB/RBで頁、上ボタンで夜へ。</p></section>
      </div>
    </Sheet>
  );
}

export function Options({ inGame }: { inGame: boolean }) {
  const cfg = useSettings();
  const [full, setFull] = useState(!!document.fullscreenElement);
  const row = (label: string, value: number, key: 'music' | 'sfx') => <label className="opt"><span>{label}</span><input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => setSettings({ [key]: +e.target.value })} onPointerUp={() => sfx.stamp()} /><b>{Math.round(value * 100)}</b></label>;
  const pick = <T extends string | number | boolean>(label: string, value: T, list: [T, string][], put: (v: T) => void, help?: string) => <div className="opt"><span>{label}{help && <small>{help}</small>}</span><div className="opt-pick">{list.map(([v, t]) => <button key={String(v)} aria-pressed={v === value} className={v === value ? 'on' : ''} onClick={() => put(v)}>{t}</button>)}</div></div>;
  return (
    <Sheet title="設定" onClose={close}>
      <div className="opts">
        {pick('音', isMuted(), [[false, '出す'], [true, '消す']], (v) => setMuted(v))}
        {row('音楽・環境音', cfg.music, 'music')}
        {row('効果音', cfg.sfx, 'sfx')}
        {pick('画面の揺れと動き', cfg.motion, [[true, 'あり'], [false, '控えめ']], (v) => setSettings({ motion: v }), '酔いやすいときは控えめに')}
        {pick('文字の大きさ', cfg.text, [[1, 'ふつう'], [1.15, '大きめ']], (v) => setSettings({ text: v }))}
        {pick('絵の細かさ', cfg.quality, [['high', '高い'], ['low', '軽い']], (v) => setSettings({ quality: v }), '動きが重いときは軽いに')}
        {pick('画面', full, [[false, 'ウィンドウ'], [true, '全画面']], (v) => { setFull(v); void (v ? document.documentElement.requestFullscreen() : document.fullscreenElement ? document.exitFullscreen() : Promise.resolve()).catch(() => setFull(false)); })}
      </div>
      {inGame && <Btn onClick={() => store.open({ m: 'quit' })}>タイトルへ戻る</Btn>}
    </Sheet>
  );
}
