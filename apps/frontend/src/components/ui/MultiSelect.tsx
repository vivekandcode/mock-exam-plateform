import { forwardRef, useId, useMemo } from 'react';
import ReactSelect, {
  type GroupBase,
  type MultiValue,
  type SelectInstance,
  type StylesConfig,
} from 'react-select';
import type { SelectOption } from './Select';

interface InternalOption {
  value: string;
  label: string;
  isDisabled?: boolean;
}

export interface MultiSelectProps {
  label?: string;
  error?: string;
  hint?: string;
  options: SelectOption[];
  value: string[];
  onChange: (values: string[]) => void;
  id?: string;
  name?: string;
  disabled?: boolean;
  isSearchable?: boolean;
  isClearable?: boolean;
  closeMenuOnSelect?: boolean;
  placeholder?: string;
  noOptionsMessage?: string;
  wrapperClassName?: string;
  'aria-label'?: string;
}

export const MultiSelect = forwardRef<
  SelectInstance<InternalOption, true, GroupBase<InternalOption>>,
  MultiSelectProps
>(function MultiSelect(
  {
    label,
    error,
    hint,
    options,
    value,
    onChange,
    id,
    name,
    disabled = false,
    isSearchable = true,
    isClearable = true,
    closeMenuOnSelect = false,
    placeholder,
    noOptionsMessage,
    wrapperClassName = '',
    'aria-label': ariaLabel,
  },
  ref
) {
  const autoId = useId();
  const selectId = id ?? autoId;

  const resolvedOptions = useMemo<InternalOption[]>(
    () =>
      options.map((opt) => ({
        value: String(opt.value),
        label: opt.label,
        isDisabled: opt.disabled,
      })),
    [options]
  );

  const currentValues = useMemo<InternalOption[]>(() => {
    const selectedSet = new Set(value.map(String));
    return resolvedOptions.filter((opt) => selectedSet.has(opt.value));
  }, [resolvedOptions, value]);

  const styles = useMemo<StylesConfig<InternalOption, true, GroupBase<InternalOption>>>(
    () => ({
      container: (base) => ({
        ...base,
        width: '100%',
      }),
      control: (base, state) => ({
        ...base,
        minHeight: '38px',
        borderRadius: '0.5rem',
        fontSize: '0.875rem',
        lineHeight: '1.25rem',
        backgroundColor: state.isDisabled ? '#e1e6ea' : '#ffffff',
        borderColor: error
          ? state.isFocused
            ? '#ef4444'
            : '#fca5a5'
          : state.isFocused
            ? '#5c6670'
            : '#a6b3bf',
        boxShadow: state.isFocused
          ? error
            ? '0 0 0 2px rgba(254, 202, 202, 0.8)'
            : '0 0 0 2px rgba(227, 230, 232, 0.9)'
          : 'none',
        cursor: state.isDisabled ? 'not-allowed' : 'pointer',
        '&:hover': {
          borderColor: error ? '#ef4444' : '#737f8c',
        },
      }),
      valueContainer: (base) => ({
        ...base,
        padding: '2px 8px',
        gap: '4px',
      }),
      multiValue: (base) => ({
        ...base,
        backgroundColor: '#e3e6e8',
        borderRadius: '0.375rem',
      }),
      multiValueLabel: (base) => ({
        ...base,
        color: '#15191e',
        fontSize: '0.75rem',
        fontWeight: 500,
        padding: '2px 6px',
      }),
      multiValueRemove: (base) => ({
        ...base,
        color: '#556677',
        borderRadius: '0 0.375rem 0.375rem 0',
        ':hover': {
          backgroundColor: '#c7ccd1',
          color: '#15191e',
        },
      }),
      indicatorSeparator: () => ({
        display: 'none',
      }),
      dropdownIndicator: (base, state) => ({
        ...base,
        padding: '6px 8px',
        color: state.isFocused ? '#2e3338' : '#556677',
        '&:hover': {
          color: '#15191e',
        },
      }),
      clearIndicator: (base) => ({
        ...base,
        padding: '6px 4px',
        color: '#556677',
        ':hover': {
          color: '#15191e',
        },
      }),
      menu: (base) => ({
        ...base,
        borderRadius: '0.5rem',
        border: '1px solid #c4ccd4',
        boxShadow: '0 10px 15px -3px rgba(15, 18, 21, 0.08), 0 4px 6px -4px rgba(15, 18, 21, 0.05)',
        overflow: 'hidden',
        zIndex: 70,
      }),
      menuPortal: (base) => ({
        ...base,
        zIndex: 70,
      }),
      option: (base, state) => ({
        ...base,
        fontSize: '0.875rem',
        padding: '8px 12px',
        cursor: state.isDisabled ? 'not-allowed' : 'pointer',
        backgroundColor: state.isSelected
          ? '#2e3338'
          : state.isFocused
            ? '#e3e6e8'
            : '#ffffff',
        color: state.isSelected ? '#ffffff' : state.isDisabled ? '#8999a9' : '#15191e',
        ':active': {
          backgroundColor: state.isSelected ? '#2e3338' : '#c7ccd1',
        },
      }),
    }),
    [error]
  );

  const handleChange = (selected: MultiValue<InternalOption>) => {
    onChange(selected.map((opt) => opt.value));
  };

  return (
    <div className={wrapperClassName}>
      {label ? (
        <label htmlFor={selectId} className="mb-1 block text-sm font-medium text-slate-700">
          {label}
        </label>
      ) : null}
      <ReactSelect<InternalOption, true, GroupBase<InternalOption>>
        ref={ref}
        inputId={selectId}
        name={name}
        isMulti
        value={currentValues}
        options={resolvedOptions}
        isDisabled={disabled}
        isSearchable={isSearchable}
        isClearable={isClearable}
        closeMenuOnSelect={closeMenuOnSelect}
        placeholder={placeholder}
        noOptionsMessage={noOptionsMessage ? () => noOptionsMessage : undefined}
        aria-label={ariaLabel}
        styles={styles}
        menuPosition="fixed"
        menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
        onChange={handleChange}
        classNamePrefix="rs"
      />
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
});
