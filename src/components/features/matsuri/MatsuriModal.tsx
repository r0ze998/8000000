import React from 'react';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { formatDate } from '../../../utils/formatUtils';
import { findYearWord, getMonthLook, getOwnMatsuri } from '../../../utils/matsuri';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import Phrase from '../../common/Phrase';
import './MatsuriModal.css';

interface MatsuriModalProps {
  game: ShrineGame;
  shrineName: string;
  now: number;
  onPray: () => void;
  /** 社の中へ */
  onRoom: () => void;
  onClose: () => void;
}

/** 自分の神社の例祭と、毎月一日のお供え */
const MatsuriModal: React.FC<MatsuriModalProps> = ({ game, shrineName, now, onPray, onRoom, onClose }) => {
  const matsuri = getOwnMatsuri(game.state, now);
  const month = matsuri ? null : getMonthLook(game.state, now);
  const word = matsuri ? findYearWord(game.state, now) : month?.word;

  return (
    <Modal title={matsuri ? '例祭' : '月のはじめ'} onClose={onClose}>
      <div className="matsuri">
        <PartThumb id={matsuri ? 'feast-naorai' : 'feast-offering'} size={190} />
        {matsuri ? (
          <>
            <h2><Phrase>{`${shrineName}の例祭`}</Phrase></h2>
            <p>
              神社をひらいて、{matsuri.count}年。来客が集まり、祭りのあとに皆で膳を囲む、直会の支度ができました。
            </p>
          </>
        ) : (
          <>
            <h2>月のはじめ</h2>
            <p>毎月一日は、ひと月の無事に感謝し、神前のお供えを新しくする日です。</p>
            {month && (
              <p className="matsuri-look">
                {month.month}月は、
                {[month.prayedDays > 0 && `${month.prayedDays}日祈り`, month.visits > 0 && `${month.visits}度お参りし`].filter(Boolean).join('、')}ました
              </p>
            )}
          </>
        )}
        {word?.word && (
          <figure>
            <figcaption>{matsuri ? 'この一年の、あなたの言葉' : '残した言葉'}</figcaption>
            <blockquote><Phrase>{word.word}</Phrase></blockquote>
            <small>{formatDate(word.timestamp)}</small>
          </figure>
        )}
        {matsuri ? (
          <button type="button" className="button button-primary" onClick={onPray}>祭りの日に、手を合わせる</button>
        ) : (
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              game.renewOfferings();
              onRoom();
            }}
          >
            お供えを新しくする
          </button>
        )}
      </div>
    </Modal>
  );
};

export default MatsuriModal;
