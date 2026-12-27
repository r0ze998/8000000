import React from 'react';
import { Charm, CHARM_PACKS, findDayCharm, getGrade, GRADE_NAMES, LOOKS, toCharmId } from '../../../constants/charms';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { CharmRecord, PartId } from '../../../types';
import { countCharm } from '../../../utils/charms';
import { formatDate } from '../../../utils/formatUtils';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import '../provenance/Card.css';
import './Charms.css';

interface CharmCardProps {
  charm: Charm;
  game: ShrineGame;
  onPlace: (id: PartId) => void;
  onFind: (id: PartId) => void;
  onClose: () => void;
}

const describeOrigin = ({ at, from, rank, pack }: CharmRecord): string => {
  if (from === 'pack') return `${formatDate(at)}、「${CHARM_PACKS.find(({ id }) => id === pack)?.name ?? '縁起物'}」の組から`;
  return from === 'choice' ? `${formatDate(at)}に、自分で選んだ` : `${formatDate(at)}、${rank ? `${rank}の` : ''}おみくじと一緒に来た`;
};

/** ひとつの縁起物の、4つの色柄と由来 */
const CharmCard: React.FC<CharmCardProps> = ({ charm, game, onPlace, onFind, onClose }) => {
  const { state } = game;
  const day = findDayCharm(charm.kind)?.day;
  return (
    <Modal title={charm.name} onClose={onClose}>
      <div className="card charm-card">
        <h2>{charm.name}</h2>
        <p className="card-note">{charm.note}</p>
        <p>{day ? `${day}のおみくじで授かります。毎年めぐってきます` : 'おみくじに付いてきます'}</p>
        <ul>
          {LOOKS.map(look => {
            const id = toCharmId(charm.kind, look);
            const records = state.charms.filter(item => item.id === id);
            const [first] = records;
            const grade = getGrade(charm.kind, look);
            const pack = CHARM_PACKS.find(({ items }) => items.includes(id));
            const inHand = (state.inventory[id] ?? 0) > 0;
            const count = countCharm(state, id);
            return (
              <li key={id} className={first ? '' : 'away'}>
                <PartThumb id={id} size={84} />
                <div>
                  <b>{charm.looks[look]}</b>
                  {grade && <small>{GRADE_NAMES[grade]}</small>}
                  {count > 1 && <small>{count}つ</small>}
                  <p>{first ? describeOrigin(first) : pack ? `まだ出会っていません。「${pack.name}」の組にも入っています` : 'まだ出会っていません'}</p>
                </div>
                {count > 0 && (
                  <button type="button" className="button button-small" onClick={() => (inHand ? onPlace(id) : onFind(id))}>
                    {inHand ? '置く' : '見る'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Modal>
  );
};

export default CharmCard;
