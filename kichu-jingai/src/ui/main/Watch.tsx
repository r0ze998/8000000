import { PEOPLE, type GameState } from '../../engine';
import { L } from '../lang';

/** 蔵のようすと、夜明けまでの残り。捜査と論戦の画面に出しておく */
export function Watch({ g }: { g: GameState }) {
  const k = g.kura;
  if (!k || k.state === 'lost') return null;
  const due = g.turn?.state === 'due';
  const left = g.phase === 'investigate' ? 0.66 : 0.33, shut = k.state === 'shut', name = PEOPLE[k.who].short;
  return (
    <div className={`watch ${shut || due ? '' : 'open'}`} role="status">
      {shut && <i className="wick" aria-hidden><b style={{ height: `${left * 100}%` }} /></i>}
      <span><small>{due ? L('帳を閉じたら', 'Once the Ledger closes') : L('蔵', 'Storehouse')}</small><b>{due ? L('次は、あなた', 'You are next') : shut ? L(`${name}が、中にいる`, `${name} is inside`) : L(`${name}は、出てきた`, `${name} is out`)}</b></span>
    </div>
  );
}
