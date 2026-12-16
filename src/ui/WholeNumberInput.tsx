import { useState, type InputHTMLAttributes } from 'react';
import { wholeNumber, wholeNumberTyped } from './text';

const EMPTY = { value: '', text: '' };

/**
 * A whole-number field with the digit keyboard. It is a text field on purpose: `type="number"` drops a typed comma
 * without an event, so "4,5" arrived as 45. `value` and `onValue` carry digits only.
 */
export function WholeNumberInput({
  value,
  onValue,
  ...rest
}: {
  value: string;
  onValue: (digits: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur' | 'type' | 'inputMode'>) {
  // the text as typed ("4,"), shown for as long as the owner keeps the number it stands for
  const [typed, setTyped] = useState(EMPTY);
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={typed.value === value ? typed.text : value}
      onChange={(e) => {
        const text = wholeNumberTyped(e.target.value);
        const digits = wholeNumber(text);
        setTyped({ value: digits, text });
        onValue(digits);
      }}
      onBlur={() => setTyped(EMPTY)}
    />
  );
}
