import { useId } from 'react';
import type { SelectOption } from './Select';

export interface RadioGroupProps {
  label?: string;
  hint?: string;
  error?: string;
  name?: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  direction?: 'vertical' | 'horizontal';
  wrapperClassName?: string;
}

export function RadioGroup({
  label,
  hint,
  error,
  name,
  options,
  value,
  onChange,
  disabled = false,
  direction = 'vertical',
  wrapperClassName = '',
}: RadioGroupProps) {
  const autoName = useId();
  const groupName = name ?? autoName;

  return (
    <fieldset className={wrapperClassName} disabled={disabled}>
      {label ? (
        <legend className="mb-1.5 block text-sm font-medium text-slate-700">{label}</legend>
      ) : null}
      <div
        className={
          direction === 'horizontal'
            ? 'flex flex-wrap items-center gap-x-5 gap-y-2'
            : 'space-y-2'
        }
      >
        {options.map((option) => {
          const strValue = String(option.value);
          const isDisabled = disabled || Boolean(option.disabled);
          return (
            <label
              key={strValue}
              className={`flex items-center gap-2 text-sm text-slate-700 ${
                isDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              }`}
            >
              <input
                type="radio"
                name={groupName}
                value={strValue}
                checked={value === strValue}
                disabled={isDisabled}
                onChange={() => onChange(strValue)}
                className="h-4 w-4 shrink-0 border-slate-300 text-indigo-600 transition-colors focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 disabled:cursor-not-allowed"
              />
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </fieldset>
  );
}
