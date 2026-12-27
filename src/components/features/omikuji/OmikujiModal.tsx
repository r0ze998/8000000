import React from 'react';
import { useOmikuji } from '../../../hooks/useOmikuji';
import { ShrineGame } from '../../../hooks/useShrineGame';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import { OmikujiChoices, OmikujiSlip } from './OmikujiSlip';
import '../worship/CompletionModal.css';

/** 祈ったあとで閉じても、その日のうちは境内から引ける */
const OmikujiModal: React.FC<{ game: ShrineGame; onClose: () => void }> = ({ game, onClose }) => {
  const omikuji = useOmikuji(game);
  const { slip, fate, isDrawing } = omikuji;
  return (
    <Modal title="おみくじ" onClose={onClose}>
      <div className="completion">
        {slip ? (
          <OmikujiSlip omikuji={omikuji} birth={game.state.birth} />
        ) : (
          <>
            <span className={isDrawing ? 'omikuji-shake' : ''}>
              <PartThumb id="musubi-1" size={150} />
            </span>
            <h2>今日のおみくじ</h2>
            <p className="completion-lead">手を合わせた日に、一度だけ引けます</p>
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
        <button type="button" className="button button-plain" onClick={onClose}>
          閉じる
        </button>
      </div>
    </Modal>
  );
};

export default OmikujiModal;
