import { PEOPLE, type GameState } from '../../engine';
import { L } from '../lang';

/** 蔵のようすと、夜明けまでの残り。捜査と論戦の画面に出しておく */
export function Watch({ g }: { g: GameState }) {
  const k = g.kura;
  if (!k || k.state === 'lost') return null;
  const left = g.phase === 'investigate' ? 0.66 : 0.33, shut = k.state === 'shut', name = PEOPLE[k.who].short;
  return (
    <div className={`watch ${shut ? '' : 'open'}`} role="status">
      {shut && <i className="wick" aria-hidden><b style={{ height: `${left * 100}%` }} /></i>}
      <span><small>{L('蔵', 'Storehouse')}</small><b>{shut ? L(`${name}が、中にいる`, `${name} is inside`) : L(`${name}は、出てきた`, `${name} is out`)}</b></span>
    </div>
  );
}
