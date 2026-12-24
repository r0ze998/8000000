/** 画面のあちこちで使う小さな部品 */
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { CARDS, NPCS, SPELLS, remaining, unclaimed, nameOf, type ActorId, type GameState, type NpcId, type SpellId } from '../engine';
import { backUrl, bustUrl, cardUrl, faceUrl, frameUrl, itemUrl, type ItemId } from './assets';
import { settings } from './settings';

export const no = (i: number) => String(i + 1).padStart(3, '0');
export const yen = (n: number) => `${n.toLocaleString('ja-JP')}両`;

/** 札を傾けて光を走らせる。指先に付いてくる手触りのための小さな処理 */
const tilt = {
  onPointerMove: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch' || !settings().motion) return;
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    const s = e.currentTarget.style;
    s.setProperty('--rx', `${(-y * 16).toFixed(1)}deg`); s.setProperty('--ry', `${(x * 18).toFixed(1)}deg`); s.setProperty('--mx', `${((x + 0.5) * 100).toFixed(0)}%`); s.setProperty('--my', `${((y + 0.5) * 100).toFixed(0)}%`);
  },
  onPointerLeave: (e: PointerEvent<HTMLElement>) => { for (const k of ['--rx', '--ry', '--mx', '--my']) e.currentTarget.style.removeProperty(k); },
};

/** 札の絵。小さく使う所には縮小版を渡す */
export const Art = ({ i, big }: { i: number; big?: boolean }) => <img className="plate" src={cardUrl(i, !big)} alt="" draggable={false} decoding="async" />;
export const Item = ({ id }: { id: ItemId }) => <img className="item" src={itemUrl(id)} alt="" draggable={false} decoding="async" />;

/** 札の裏。めくる前の期待を作る */
export const CardBack = () => <span className="card card-back"><span className="card-in"><img src={backUrl} alt="" draggable={false} /></span></span>;

/** 札。絵を全面に敷き、階級ごとの金属の枠をかぶせる。全部で何枚ある札かを、下の粒の数で示す */
export function Card({ i, count = 1, fresh, big, onClick, note }: { i: number; count?: number; fresh?: boolean; big?: boolean; onClick?: () => void; note?: string }) {
  const c = CARDS[i]!;
  const body = (
    <span className="card-in">
      <Art i={i} big={big} />
      {big && <span className="card-text">{c.effect}<span className="card-foot">{note ?? <><em>全{c.limit}枚</em>{Array.from({ length: c.limit }, (_, k) => <i key={k} />)}</>}</span></span>}
      <img className="card-frame" src={frameUrl(c.rank, !big)} alt="" draggable={false} />
      <b className="card-no">{no(i)}</b>
      <span className="card-title">{c.name}</span>
      <span className="card-shine" />
    </span>
  );
  const cls = `card rank-${c.rank}${fresh ? ' is-fresh' : ''}${big ? ' is-big' : ''}`;
  const tag = count > 1 && <span className="card-count">{count}枚</span>;
  return onClick ? <button className={cls} onClick={onClick} aria-label={`${no(i)} ${c.name}`} {...tilt}>{body}{tag}</button> : <span className={cls} {...tilt}>{body}{tag}</span>;
}

/** 呪符の種類ごとの色 */
export const kindOf = (id: SpellId) => `kind-${{ 情報: 'info', 移動: 'move', 攻撃: 'atk', 防御: 'def' }[SPELLS[id].kind]}`;

export function SpellCard({ id, count, onClick }: { id: SpellId; count: number; onClick?: () => void }) {
  const s = SPELLS[id];
  return (
    <button className={`card spell ${kindOf(id)}`} onClick={onClick} aria-label={`呪符 ${s.name} ${count}枚`} {...tilt}>
      <span className="card-in"><span className="spell-kind">{s.kind}</span><Item id={id} /><span className="spell-name">{s.name}</span><span className="card-shine" /></span>
      {count > 1 && <span className="card-count">{count}枚</span>}
    </button>
  );
}

/** 選ぶための小さな札 */
export function Pick({ i, on, dim, want, note, disabled, onClick }: { i: number; on?: boolean; dim?: boolean; want?: boolean; note?: ReactNode; disabled?: boolean; onClick: () => void }) {
  const c = CARDS[i]!;
  return (
    <button className={`pick rank-${c.rank}${on ? ' on' : ''}${dim ? ' is-dim' : ''}${want ? ' is-want' : ''}`} disabled={disabled} aria-pressed={!!on} onClick={onClick} aria-label={`${no(i)} ${c.name}`} title={c.name}>
      <Art i={i} /><b>{no(i)}</b>{note && <i>{note}</i>}
    </button>
  );
}

export function Portrait({ id, size = 'm', night }: { id: ActorId; size?: 's' | 'm' | 'l'; night?: boolean }) {
  return <span className={`portrait p-${size} who-${id}`}><img src={size === 'l' ? bustUrl(id, night) : faceUrl(id)} alt="" draggable={false} decoding="async" /></span>;
}

export function Left({ s, i }: { s: GameState; i: number }) {
  const r = remaining(s, i);
  if (r === 0 && unclaimed(s, i) > 0) return <span className="left is-lot">競り</span>;
  return r === 0 ? <span className="left is-zero">絶版</span> : <span className="left">残り<b>{r}</b>/{CARDS[i]!.limit}</span>;
}

export const Who = ({ id }: { id: NpcId }) => <span className="who"><b>{nameOf(id)}</b><i>{NPCS[id].role}</i></span>;

export function Btn({ children, onClick, disabled, kind = 'plain', hint, k }: { children: ReactNode; onClick: () => void; disabled?: boolean; kind?: 'plain' | 'main' | 'danger' | 'quiet'; hint?: ReactNode; k?: string }) {
  return <button className={`btn btn-${kind}`} onClick={onClick} disabled={disabled}><span>{children}{k && <kbd>{k}</kbd>}</span>{hint && <small>{hint}</small>}</button>;
}

/** 重なった画面が開いたら、方向キーの出発点をその中へ移す */
export function useLayerFocus() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (document.documentElement.dataset.input !== 'mouse') ref.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
  }, []);
  return ref;
}

export function Sheet({ title, onClose, children, wide }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useLayerFocus();
  return (
    <div className="veil" data-layer ref={ref} onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <section className={`sheet paper${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2>{onClose && <button className="close" onClick={onClose}>閉じる<kbd>Esc</kbd></button>}</header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}

export function Spark({ xs }: { xs: number[] }) {
  if (xs.length < 2) return <svg className="spark" viewBox="0 0 60 18" />;
  const lo = Math.min(...xs), hi = Math.max(...xs), span = hi - lo || 1;
  const pts = xs.map((x, i) => `${(i / (xs.length - 1)) * 58 + 1},${16 - ((x - lo) / span) * 14}`).join(' ');
  return <svg className="spark" viewBox="0 0 60 18" aria-hidden="true"><polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>;
}
