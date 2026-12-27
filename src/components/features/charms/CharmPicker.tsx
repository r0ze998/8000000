import React, { useState } from 'react';
import { CHARM_LIMIT, getCharmName, LOOKS, parseCharm, toCharmId, USUAL_CHARMS } from '../../../constants/charms';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { CharmId } from '../../../types';
import { canChooseCharm, countCharm } from '../../../utils/charms';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import './Charms.css';

interface CharmPickerProps {
  game: ShrineGame;
  onChosen: (id: CharmId) => void;
  onClose: () => void;
}

/** 80個を授かったあとのおみくじで、好きな縁起物を1つ選ぶ */
const CharmPicker: React.FC<CharmPickerProps> = ({ game, onChosen, onClose }) => {
  const [chosen, setChosen] = useState<CharmId | null>(null);
  const found = chosen && parseCharm(chosen);
  return (
    <Modal title="縁起物を選ぶ" onClose={onClose}>
      <div className="charm-picker">
        <h2>好きな縁起物を1つ</h2>
        <p>いまは決めずに閉じても、参拝帳の「縁起物」からあとで選べます。同じ品は{CHARM_LIMIT}つまで持てます。</p>
        <ul>
          {USUAL_CHARMS.map(charm => (
            <li key={charm.kind}>
              <h3>{charm.name}</h3>
              <div className="charm-looks">
                {LOOKS.map(look => {
                  const id = toCharmId(charm.kind, look);
                  const count = countCharm(game.state, id);
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={chosen === id}
                      aria-label={`${getCharmName(charm, look)}。手もとに${count}つ`}
                      disabled={!canChooseCharm(game.state, id)}
                      onClick={() => setChosen(id)}
                    >
                      <PartThumb id={id} size={62} />
                      <span>{charm.looks[look]}</span>
                      {count > 0 && <small>×{count}</small>}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
        <div className="charm-picker-bar">
          <button
            type="button"
            className="button button-primary"
            disabled={!chosen}
            onClick={() => {
              if (!chosen) return;
              game.chooseCharm(chosen);
              onChosen(chosen);
            }}
          >
            {found ? `${getCharmName(found.charm, found.look)}にする` : '1つ選んでください'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default CharmPicker;
