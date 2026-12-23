import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import type { SelectOption } from './Select';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  description?: string;
  error?: string;
  wrapperClassName?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, description, error, id, className = '', wrapperClassName = '', ...rest },
  ref
) {
  const autoId = useId();
  const checkboxId = id ?? autoId;

  return (
    <div className={wrapperClassName}>
      <label
        htmlFor={checkboxId}
        className={`flex items-start gap-2.5 ${
          rest.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
        }`}
      >
        <input
          ref={ref}
          id={checkboxId}
          type="checkbox"
          className={`mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 transition-colors focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 disabled:cursor-not-allowed ${className}`.trim()}
          {...rest}
        />
        {label || description ? (
          <span className="min-w-0">
            {label ? (
              <span className="block text-sm font-medium text-slate-700">{label}</span>
            ) : null}
            {description ? (
              <span className="block text-xs text-slate-500">{description}</span>
            ) : null}
          </span>
        ) : null}
      </label>
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
    </div>
  );
});

export interface CheckboxGroupProps {
  label?: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
  value: string[];
  onChange: (values: string[]) => void;
  disabled?: boolean;
  direction?: 'vertical' | 'horizontal';
  wrapperClassName?: string;
}

export function CheckboxGroup({
  label,
  hint,
  error,
  options,
  value,
  onChange,
  disabled = false,
  direction = 'vertical',
  wrapperClassName = '',
}: CheckboxGroupProps) {
  const selectedSet = new Set(value.map(String));

  const toggleOption = (optionValue: string) => {
    const next = new Set(selectedSet);
    if (next.has(optionValue)) {
      next.delete(optionValue);
    } else {
      next.add(optionValue);
    }
    onChange(Array.from(next));
  };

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
          return (
            <Checkbox
              key={strValue}
              label={option.label}
              checked={selectedSet.has(strValue)}
              disabled={disabled || option.disabled}
              onChange={() => toggleOption(strValue)}
            />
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
