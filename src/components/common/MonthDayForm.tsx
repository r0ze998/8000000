import React, { useState } from 'react';
import { MonthDay } from '../../types';
import './MonthDayForm.css';

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
/** うるう年の日数で選べる */
const countDates = (month: number) => new Date(2028, month, 0).getDate();

/** 毎年の日を、月と日で選ぶ */
const MonthDayForm: React.FC<{ initial: MonthDay; onSave: (day: MonthDay) => void }> = ({ initial, onSave }) => {
  const [month, setMonth] = useState(initial.month);
  const [date, setDate] = useState(initial.date);
  const day = Math.min(date, countDates(month));
  return (
    <form
      className="month-day-form"
      onSubmit={event => {
        event.preventDefault();
        onSave({ month, date: day });
      }}
    >
      <select aria-label="月" value={month} onChange={event => setMonth(Number(event.target.value))}>
        {range(12).map(value => <option key={value} value={value}>{value}月</option>)}
      </select>
      <select aria-label="日" value={day} onChange={event => setDate(Number(event.target.value))}>
        {range(countDates(month)).map(value => <option key={value} value={value}>{value}日</option>)}
      </select>
      <button type="submit" className="button button-primary">決める</button>
    </form>
  );
};

export default MonthDayForm;
