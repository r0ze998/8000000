/** 三つの画面で同じ形の部品 */
import type { ReactNode } from 'react';
import type { Ending } from './App';
import type { Play } from './play';

export function Head({ name, step, of, unit }: { name: string; step: number; of: number; unit: readonly string[] }) { return <header><h1>{name}</h1><ol className="days">{Array.from({ length: of }, (_, i) => <li key={i} className={i === step ? 'on' : i < step ? 'past' : ''}>{unit[i]}</li>)}</ol></header>; }
/** 置く物の棚 */
export function Shelf<K extends string>({ g, names }: { g: Play<K, never>; names: Record<K, [string, string]> }) {
  return (<div className="shelf">{g.rule.kinds.map((k) => { const n = g.rest(k); return <button key={k} data-kind={k} aria-pressed={g.hold === k} disabled={!n || g.spare < 1} onClick={() => g.take(k)}><b>{names[k][0]}<i>{n}</i></b><small>{names[k][1]}</small></button>; })}</div>);
}
/** いま言うべき一言。手の残りと、置けないわけ */
export function Say({ children }: { children: ReactNode }) { return <p className="say" role="status">{children}</p>; }
export function End({ title, score, top, rows, children, end, unit }: { title: string; score: number; top: number; rows: readonly (readonly [string, string])[]; children?: ReactNode; end: Ending; unit: string }) {
  const n = end.runs.length, best = Math.max(0, ...end.runs.slice(0, -1)); return (<section className="end"><h2>{title}</h2><p className="score"><strong>{score}</strong> / {top}<small>{unit}</small></p><table><tbody>{rows.map(([a, b]) => <tr key={a}><th>{a}</th><td>{b}</td></tr>)}</tbody></table>{children}<div className="runs"><h3>この土地で {n}回目</h3><p>{end.runs.map((r, i) => <span key={i} className={i === n - 1 ? 'now' : ''}>{r}</span>)}</p>{n > 1 && <small>{score > best ? '前より、よう読めました。' : score === best ? '一番よかった回と、同じです。' : '前の置き方のほうが、合うてたようです。'}</small>}</div><div className="tools"><button className="go" data-go="again" onClick={end.again}>同じ土地でもう一度</button><button data-go="fresh" onClick={end.fresh}>別の土地で</button><button data-go="out" onClick={end.leave}>入口へ</button></div></section>);
}
