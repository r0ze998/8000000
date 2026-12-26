import React, { useState } from 'react';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { getMourningEnd, isMourning, MOURNING_DAYS, MOURNING_USUAL } from '../../../utils/mourning';
import Modal from '../../common/Modal';

const pad = (value: number) => String(value).padStart(2, '0');
const toDateText = (time: number) => {
  const date = new Date(time);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
const formatDay = (time: number) => `${new Date(time).getMonth() + 1}月${new Date(time).getDate()}日`;

/** 身内に不幸があったとき、行事とお知らせをしばらく休む */
const MourningRow: React.FC<{ game: ShrineGame }> = ({ game }) => {
  const { mourning } = game.state;
  const now = Date.now();
  const isResting = isMourning(game.state, now);
  const [isOpen, setIsOpen] = useState(false);
  const [since, setSince] = useState(() => toDateText(now));
  const [days, setDays] = useState<number>(MOURNING_USUAL);
  const [year = 0, month = 1, date = 1] = since.split('-').map(Number);
  const start = new Date(year, month - 1, date).getTime();
  const isValid = Boolean(since) && isMourning({ mourning: { since: start, days } }, now);

  return (
    <>
      <div className="profile-row">
        <span>
          身内に不幸があったとき
          <small>
            {isResting && mourning
              ? `${formatDay(getMourningEnd(mourning))}まで、行事とお知らせを休んでいます`
              : '行事やお知らせを、しばらく休みます'}
          </small>
        </span>
        <button type="button" className="button button-small" onClick={() => (isResting ? game.setMourning(null) : setIsOpen(true))}>
          {isResting ? '元に戻す' : '休む'}
        </button>
      </div>
      {isOpen && (
        <Modal title="しばらく休む" onClose={() => setIsOpen(false)}>
          <form
            className="modal-form"
            onSubmit={event => {
              event.preventDefault();
              if (!isValid) return;
              game.setMourning({ since: start, days });
              setIsOpen(false);
            }}
          >
            <h2>しばらく休む</h2>
            <p>
              行事、お知らせ、祈りの誘いを休み、神さまの現れも控えます。祈りは「偲ぶ」になり、音を立てずに納めます。木はこれまでどおり育ちます。
            </p>
            <label className="profile-row">
              <span>いつから</span>
              <input
                type="date"
                className="profile-select"
                value={since}
                max={toDateText(now)}
                onChange={event => setSince(event.target.value)}
              />
            </label>
            <label className="profile-row">
              <span>日数</span>
              <select className="profile-select" value={days} onChange={event => setDays(Number(event.target.value))}>
                {MOURNING_DAYS.map(value => (
                  <option key={value} value={value}>{value}日</option>
                ))}
              </select>
            </label>
            <p>
              {isValid
                ? `${formatDay(getMourningEnd({ since: start, days }))}に、いつもの過ごし方へ戻ります。`
                : '選んだ期間は、もう過ぎています。'}
              神社では50日が目安とされますが、土地や家で違います。このことは、どこにも送りません。
            </p>
            <button type="submit" className="button button-primary" disabled={!isValid}>休む</button>
          </form>
        </Modal>
      )}
    </>
  );
};

export default MourningRow;
