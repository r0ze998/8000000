import React, { useState } from 'react';
import './TextForm.css';

interface TextFormProps {
  label: string;
  initial: string;
  maxLength: number;
  /** 空にして決めると、消える */
  onSave: (value: string) => void;
}

/** その場で開く、1行だけの記入欄 */
const TextForm: React.FC<TextFormProps> = ({ label, initial, maxLength, onSave }) => {
  const [value, setValue] = useState(initial);
  return (
    <form
      className="text-form"
      onSubmit={event => {
        event.preventDefault();
        onSave(value);
      }}
    >
      <input
        className="text-input"
        aria-label={label}
        placeholder={label}
        value={value}
        maxLength={maxLength}
        autoComplete="off"
        enterKeyHint="done"
        autoFocus
        onChange={event => setValue(event.target.value)}
      />
      <button type="submit" className="button button-small button-primary">決める</button>
    </form>
  );
};

export default TextForm;
