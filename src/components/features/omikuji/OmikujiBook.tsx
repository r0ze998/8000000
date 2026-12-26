import React, { useState } from 'react';
import { GameState } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { listSlips } from '../../../utils/shrineGame';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import OmikujiPaper from './OmikujiPaper';

const PAGE = 30;

/** 持ち帰ったおみくじ。新しい順に綴じ、いつでも読み返せる */
const OmikujiBook: React.FC<{ state: GameState; onClose: () => void }> = ({ state, onClose }) => {
  const slips = [...listSlips(state)].reverse();
  const [opened, setOpened] = useState<number | null>(null);
  const [length, setLength] = useState(PAGE);
  const slip = opened === null ? undefined : slips[opened];
  return (
    <Modal title="おみくじ" onClose={onClose}>
      <div className="omikuji-book">
        {slip ? (
          <>
            <p>{formatDate(slip.timestamp)}に引いたおみくじ</p>
            <OmikujiPaper result={slip} birth={state.birth} />
            <button type="button" className="button" onClick={() => setOpened(null)}>一覧に戻る</button>
          </>
        ) : (
          <>
            <h2>おみくじ</h2>
            <p>
              {slips.length ? '持ち帰った紙を、読み返せます。' : '祈るか参拝した日に引いて持ち帰ると、ここに綴じられます。'}
              {state.tiedSlips > 0 && `境内に結んだのは${state.tiedSlips}枚。`}
            </p>
            <ul>
              {slips.slice(0, length).map((item, i) => (
                <li key={item.timestamp}>
                  <button type="button" onClick={() => setOpened(i)}>
                    <span>
                      <b>{item.message}</b>
                      <small>{formatDate(item.timestamp)}　{item.rank}</small>
                    </span>
                    <Icon name="chevron" size={20} />
                  </button>
                </li>
              ))}
            </ul>
            {slips.length > length && (
              <button type="button" className="button button-small" onClick={() => setLength(length + PAGE)}>前のおみくじ</button>
            )}
          </>
        )}
      </div>
    </Modal>
  );
};

export default OmikujiBook;
