import React, { useState } from 'react';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { getFestivalDay } from '../../../utils/matsuri';
import Modal from '../../common/Modal';
import MonthDayForm from '../../common/MonthDayForm';

/** 自分の神社の例祭の日。はじめは、神社をひらいた日 */
const FestivalRow: React.FC<{ game: ShrineGame }> = ({ game }) => {
  const [isOpen, setIsOpen] = useState(false);
  const day = getFestivalDay(game.state);
  const isChosen = game.state.festivalDay !== null;
  return (
    <>
      <div className="profile-row">
        <span>
          自分の神社の例祭
          <small>{day ? `毎年${day.month}月${day.date}日${isChosen ? '' : '。神社をひらいた日です'}` : 'はじめて祈った日か、参拝した日になります'}</small>
        </span>
        <button type="button" className="button button-small" onClick={() => setIsOpen(true)}>変える</button>
      </div>
      {isOpen && (
        <Modal title="例祭の日" onClose={() => setIsOpen(false)}>
          <div className="modal-form">
            <h2>例祭の日</h2>
            <p>年に一度、境内に幟と提灯が立ち、来客が集まります。記念の日など、好きな日を選べます。来られない年があっても、何も失いません。</p>
            <MonthDayForm
              initial={day ?? { month: 10, date: 1 }}
              onSave={next => {
                game.setFestivalDay(next);
                setIsOpen(false);
              }}
            />
            {isChosen && (
              <button
                type="button"
                className="button button-plain"
                onClick={() => {
                  game.setFestivalDay(null);
                  setIsOpen(false);
                }}
              >
                神社をひらいた日に戻す
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
};

export default FestivalRow;
