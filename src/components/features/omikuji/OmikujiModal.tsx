import React from 'react';
import { useOmikuji } from '../../../hooks/useOmikuji';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { PartId } from '../../../types';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import { OmikujiChoices, OmikujiSlip } from './OmikujiSlip';
import '../worship/CompletionModal.css';

/** 祈ったあとで閉じても、その日のうちは境内から引ける */
const OmikujiModal: React.FC<{ game: ShrineGame; onPlace: (id: PartId) => void; onClose: () => void }> = ({ game, onPlace, onClose }) => {
  const omikuji = useOmikuji(game);
  const { slip, fate, isDrawing, charm } = omikuji;
  return (
    <Modal title="おみくじ" onClose={onClose}>
      <div className="completion">
        {slip ? (
          <OmikujiSlip omikuji={omikuji} game={game} />
        ) : (
          <>
            <span className={isDrawing ? 'omikuji-shake' : ''}>
              <PartThumb id="musubi-1" size={150} />
            </span>
            <h2>今日のおみくじ</h2>
            <p className="completion-lead">手を合わせた日に、一度だけ引けます。縁起物が1つ付いてきます</p>
          </>
        )}
      </div>
      <div className="completion-actions">
        {!slip && (
          <button type="button" className="button button-primary" onClick={omikuji.draw} aria-busy={isDrawing} disabled={isDrawing}>
            {isDrawing ? '振っています…' : '引く'}
          </button>
        )}
        {slip && !fate && <OmikujiChoices omikuji={omikuji} />}
        {fate && charm && (
          <button type="button" className="button button-primary" onClick={() => onPlace(charm)}>
            境内に置く
          </button>
        )}
        <button type="button" className="button button-plain" onClick={onClose}>
          閉じる
        </button>
      </div>
    </Modal>
  );
};

export default OmikujiModal;
