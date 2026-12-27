import React, { useState } from 'react';
import { GameState } from '../../../types';
import { quietly } from '../../../utils/native';
import { setReminder } from '../../../utils/reminders';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';

interface LetterAskProps {
  state: GameState;
  onClose: () => void;
}

/** はじめて留守の写真を見たあとに、一度だけ聞く。端末の許可は「はい」のあとに求める */
const LetterAsk: React.FC<LetterAskProps> = ({ state, onClose }) => {
  const [isRefused, setIsRefused] = useState(false);
  const accept = () => {
    quietly(setReminder('letters', state).then(isAllowed => (isAllowed ? onClose() : setIsRefused(true)), () => setIsRefused(true)));
  };
  return (
    <Modal title="境内からの便り" onClose={onClose}>
      <div className="modal-form letter-ask">
        <PartThumb id="guest-sparrow" size={104} />
        <h2>変わったときだけ、便りを出しましょうか</h2>
        {isRefused ? (
          <p role="status">通知が許可されていないので、出さずにおきます。参拝帳の「設定」から、いつでも変えられます。</p>
        ) : (
          <p>季節の景色が替わる日と、行事の日の朝に届きます。毎日の催促はしません。</p>
        )}
        {isRefused ? (
          <button type="button" className="button" onClick={onClose}>境内へ戻る</button>
        ) : (
          <>
            <button type="button" className="button button-primary" onClick={accept}>便りを受け取る</button>
            <button type="button" className="button button-plain" onClick={onClose}>いまはいらない</button>
          </>
        )}
      </div>
    </Modal>
  );
};

export default LetterAsk;
