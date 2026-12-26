import React, { useState } from 'react';
import { WORD_LENGTH } from '../../../constants/questions';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Vow } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { VowOutcome } from '../../../utils/vows';
import Modal from '../../common/Modal';
import TextForm from '../../common/TextForm';
import EmaCard from './EmaCard';
import './Vow.css';

interface VowModalProps {
  game: ShrineGame;
  /** お礼の祈りへ */
  onThank: (vow: Vow) => void;
  onClose: () => void;
}

const OUTCOMES: Array<{ id: VowOutcome; label: string }> = [
  { id: 'granted', label: '叶いました' },
  { id: 'changed', label: '別の形で実りました' }
];

/** 絵馬。掛けた願いを読み返し、実ったらお礼を伝える。急かさず、数えもしない */
const VowModal: React.FC<VowModalProps> = ({ game, onThank, onClose }) => {
  const { vows, bookmarks } = game.state;
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [isWriting, setIsWriting] = useState(false);
  const [isReleasing, setIsReleasing] = useState(false);
  const hanging = vows.filter(vow => !vow.outcome).reverse();
  const done = vows.filter(vow => vow.outcome).sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0));
  const opened = vows.find(({ id }) => id === openedId);

  const open = (id: string | null) => {
    setOpenedId(id);
    setIsReleasing(false);
  };

  const describe = ({ madeAt, shrineName }: Vow) => `${formatDate(madeAt)}${shrineName ? `　${shrineName}で` : ''}`;

  if (opened) {
    const { shrineId, shrineName } = opened;
    const isMarked = bookmarks.some(item => item.shrineId === shrineId);
    return (
      <Modal title="絵馬" onClose={onClose}>
        <div className="vow vow-one">
          <EmaCard word={opened.word} isLarge />
          <p className="vow-date">
            <span>{describe(opened)}</span>
            {opened.closedAt && <span>{formatDate(opened.closedAt)}に実りました</span>}
          </p>
          {isReleasing ? (
            <>
              <p>絵馬を下ろします。言葉も残りません。</p>
              <div className="vow-choices">
                <button type="button" className="button" onClick={() => setIsReleasing(false)}>掛けておく</button>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    game.releaseVow(opened.id);
                    open(null);
                  }}
                >
                  手放す
                </button>
              </div>
            </>
          ) : opened.outcome ? (
            <>
              {opened.thankedAt ? (
                <p className="vow-thanks">{formatDate(opened.thankedAt)}に、お礼を伝えました</p>
              ) : (
                <button type="button" className="button button-primary" onClick={() => onThank(opened)}>お礼の祈りを捧げる</button>
              )}
              {opened.returnedAt ? (
                <p className="vow-thanks">{formatDate(opened.returnedAt)}に、お礼参りをしました</p>
              ) : (
                shrineId && shrineName && (
                  <button
                    type="button"
                    className="button"
                    aria-pressed={isMarked}
                    onClick={() => game.toggleBookmark({ id: shrineId, name: shrineName })}
                  >
                    {isMarked ? 'お礼参りを、心に留めました' : `${shrineName}へのお礼参りを、心に留める`}
                  </button>
                )
              )}
              {!opened.thankedAt && !opened.returnedAt && (
                <button type="button" className="button button-plain" onClick={() => game.reopenVow(opened.id)}>願いの途中に戻す</button>
              )}
            </>
          ) : (
            <>
              <p>この願いは、どうなりましたか</p>
              <div className="vow-choices">
                {OUTCOMES.map(({ id, label }) => (
                  <button key={id} type="button" className="button" onClick={() => game.closeVow(opened.id, id)}>{label}</button>
                ))}
              </div>
              <button type="button" className="button button-plain" onClick={() => setIsReleasing(true)}>この願いを手放す</button>
            </>
          )}
          <button type="button" className="button button-plain" onClick={() => open(null)}>絵馬掛けに戻る</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="絵馬" onClose={onClose}>
      <div className="vow">
        <h2>絵馬</h2>
        <p>願いを1枚ずつ掛けておけます。実ったら、お礼を伝えにきてください。言葉はこの端末の中だけに残ります。</p>
        {isWriting ? (
          <TextForm
            label="願いごと"
            initial=""
            maxLength={WORD_LENGTH}
            onSave={word => {
              game.makeVow(word);
              setIsWriting(false);
            }}
          />
        ) : (
          <button type="button" className={`button ${vows.length ? '' : 'button-primary'}`} onClick={() => setIsWriting(true)}>願いを書く</button>
        )}
        {hanging.length > 0 && (
          <ul className="vow-board" aria-label="掛けている絵馬">
            {hanging.map(vow => (
              <li key={vow.id}>
                <button type="button" onClick={() => open(vow.id)}>
                  <EmaCard word={vow.word} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {done.length > 0 && (
          <section>
            <h3>実った願い</h3>
            <ul className="vow-done">
              {done.map(vow => (
                <li key={vow.id}>
                  <button type="button" onClick={() => open(vow.id)}>
                    <b>{vow.word}</b>
                    <small>{vow.thankedAt || vow.returnedAt ? 'お礼を伝えました' : describe(vow)}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Modal>
  );
};

export default VowModal;
