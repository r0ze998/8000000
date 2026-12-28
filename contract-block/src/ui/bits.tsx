import { credit, danger, kindOf, nameOf, plotsOf, type ActorId, type Contract, type GameState, type Kind } from '../engine';
import { FACE, pct } from './text';

const PATHS: Record<Kind, string> = {
  casino: 'M5 5h14v14H5zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  loan: 'M7 4l5 7 5-7M12 11v9M8 13h8M8 16.5h8',
  insurance: 'M12 3v2M4 13a8 8 0 0 1 16 0zM12 13v5a2.2 2.2 0 0 1-4.4 0',
  fund: 'M4 20V10l5-3v13M9 20V7l6-3v16M15 20v-9l5 2v7M2 20h20',
  pact: 'M6 4h12v16H6zM9 8h6M9 11h6M9.5 16.5c1-2 2 1 3-.5s1.5 0 2 0',
  relief: 'M12 20S4 15 4 9.5A4 4 0 0 1 12 8a4 4 0 0 1 8 1.5C20 15 12 20 12 20zM12 10v5M9.5 12.5h5',
};
export function Icon({ kind }: { kind: Kind }) {
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={kind === 'casino' ? 2.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[kind]} /></svg>;
}
/** 押せるキーの印。data-key と同じ文字を出す */
export const Key = ({ k }: { k: string }) => <kbd aria-hidden="true">{k}</kbd>;
/** ネオン看板。書体は店の種類で決まる */
export function Sign({ c, big }: { c: Contract; big?: boolean }) {
  const k = kindOf(c), long = c.sign.length > 11;
  return <span className={`sign face-${FACE[k]} ${big ? 'is-big' : ''} ${long ? 'is-long' : ''}`}>{c.sign}</span>;
}
const WARN = ['余裕あり', 'やや注意', '注意', '今夜危ない'];
/** 家賃を払えなくなる近さ。色だけに頼らず、本数と言葉でも示す */
export function Danger({ s, id, words }: { s: GameState; id: ActorId; words?: boolean }) {
  const d = danger(s, id);
  return <span className={`danger d${d}`} title={`家賃の危険度：${WARN[d]}`}><i /><i /><i />{words || d === 3 ? <em>{d === 3 && !words ? '危険' : WARN[d]}</em> : null}</span>;
}
export function Who({ id }: { id: ActorId | null }) {
  return id ? <span className={id === 'you' ? 'you' : ''}>{nameOf(id)}</span> : <span>競売待ち</span>;
}
/** 公開信用ログの1人分 */
export function CreditLine({ s, id }: { s: GameState; id: ActorId }) {
  const a = s.actors[id];
  return (
    <dl className="credit">
      <div><dt>区画</dt><dd>{plotsOf(s, id).length}</dd></div>
      <div><dt>返済率</dt><dd>{a.dues ? pct(credit(a)) : '—'}</dd></div>
      <div><dt>破綻</dt><dd>{a.broken}</dd></div>
      <div><dt>履行</dt><dd>{a.honored}</dd></div>
      <div><dt>悪名</dt><dd className={a.notoriety >= 25 ? 'hot' : ''}>{a.notoriety}</dd></div>
    </dl>
  );
}
