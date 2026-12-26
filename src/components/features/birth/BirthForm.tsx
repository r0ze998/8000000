import React, { useState } from 'react';
import { Birth } from '../../../types';
import { countMonthDays, FIRST_YEAR, isBirthDate } from '../../../utils/birth';
import { formatEra } from '../../../utils/formatUtils';

type BirthDate = Pick<Birth, 'year' | 'month' | 'date'>;

interface BirthFormProps {
  initial: BirthDate | null;
  now: number;
  onSave: (date: BirthDate) => void;
}

const range = (count: number, from = 1) => Array.from({ length: count }, (_, i) => from + i);

/** 生まれた年月日を選ぶ。数字を打たずに済み、ない日は選べない */
const BirthForm: React.FC<BirthFormProps> = ({ initial, now, onSave }) => {
  const [year, setYear] = useState(initial?.year ?? 0);
  const [month, setMonth] = useState(initial?.month ?? 0);
  const [date, setDate] = useState(initial?.date ?? 0);
  const thisYear = new Date(now).getFullYear();
  // 年が決まるまでは、2月29日も選べるようにしておく
  const days = month ? countMonthDays(year || 2000, month) : 31;
  const shownDate = Math.min(date, days);
  const chosen = { year, month, date: shownDate };
  const isReady = isBirthDate(chosen, now);

  return (
    <form
      className="birth-form"
      onSubmit={event => {
        event.preventDefault();
        if (isReady) onSave(chosen);
      }}
    >
      <div>
        <label>
          年
          <select className="profile-select" value={year || ''} onChange={event => setYear(Number(event.target.value))}>
            <option value="" disabled>選ぶ</option>
            {range(thisYear - FIRST_YEAR + 1).map(back => (
              <option key={back} value={thisYear + 1 - back}>{thisYear + 1 - back}（{formatEra(thisYear + 1 - back)}）</option>
            ))}
          </select>
        </label>
        <label>
          月
          <select className="profile-select" value={month || ''} onChange={event => setMonth(Number(event.target.value))}>
            <option value="" disabled>選ぶ</option>
            {range(12).map(item => <option key={item} value={item}>{item}月</option>)}
          </select>
        </label>
        <label>
          日
          <select className="profile-select" value={shownDate || ''} onChange={event => setDate(Number(event.target.value))}>
            <option value="" disabled>選ぶ</option>
            {range(days).map(item => <option key={item} value={item}>{item}日</option>)}
          </select>
        </label>
      </div>
      {year > 0 && month > 0 && date > 0 && !isReady && <p role="status">今日より先の日は選べません</p>}
      <button type="submit" className="button button-primary" disabled={!isReady}>札をつくる</button>
    </form>
  );
};

export default BirthForm;
