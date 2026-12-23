import {
  Children,
  forwardRef,
  isValidElement,
  useId,
  useMemo,
  type ChangeEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import ReactSelect, {
  type GroupBase,
  type SelectInstance,
  type SingleValue,
  type StylesConfig,
} from 'react-select';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

interface InternalOption {
  value: string;
  label: string;
  isDisabled?: boolean;
}

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'onChange'> {
  label?: string;
  error?: string;
  hint?: string;
  options?: SelectOption[];
  wrapperClassName?: string;
  isSearchable?: boolean;
  isClearable?: boolean;
  placeholder?: string;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
}

function extractOptionsFromChildren(children: ReactNode): InternalOption[] {
  const result: InternalOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(child)) {
      return;
    }
    if (child.type === 'option') {
      const value = String(child.props.value ?? child.props.children ?? '');
      const label =
        typeof child.props.children === 'string' || typeof child.props.children === 'number'
          ? String(child.props.children)
          : value;
      result.push({ value, label, isDisabled: Boolean(child.props.disabled) });
    }
  });
  return result;
}

export const Select = forwardRef<
  SelectInstance<InternalOption, false, GroupBase<InternalOption>>,
  SelectProps
>(function Select(
  {
    label,
    error,
    hint,
    options,
    id,
    name,
    value,
    defaultValue,
    disabled,
    className = '',
    wrapperClassName = '',
    isSearchable = false,
    isClearable = false,
    placeholder,
    onChange,
    children,
    'aria-label': ariaLabel,
  },
  ref
) {
  const autoId = useId();
  const selectId = id ?? autoId;

  const resolvedOptions = useMemo<InternalOption[]>(() => {
    if (options) {
      return options.map((opt) => ({
        value: String(opt.value),
        label: opt.label,
        isDisabled: opt.disabled,
      }));
    }
    return extractOptionsFromChildren(children);
  }, [children, options]);

  const currentValue = useMemo<InternalOption | null>(() => {
    const raw = value !== undefined ? String(value) : defaultValue !== undefined ? String(defaultValue) : null;
    if (raw === null) return null;
    return resolvedOptions.find((opt) => opt.value === raw) ?? null;
  }, [defaultValue, resolvedOptions, value]);

  const isCompact = className.includes('text-xs');
  const isAutoWidth = className.includes('w-auto');

  const styles = useMemo<StylesConfig<InternalOption, false, GroupBase<InternalOption>>>(
    () => ({
      container: (base) => ({
        ...base,
        width: isAutoWidth ? 'auto' : '100%',
        minWidth: isCompact ? '72px' : isAutoWidth ? '120px' : undefined,
      }),
      control: (base, state) => ({
        ...base,
        minHeight: isCompact ? '28px' : '38px',
        borderRadius: isCompact ? '0.375rem' : '0.5rem',
        fontSize: isCompact ? '0.75rem' : '0.875rem',
        lineHeight: isCompact ? '1rem' : '1.25rem',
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
        padding: isCompact ? '0 6px' : '2px 10px',
      }),
      singleValue: (base, state) => ({
        ...base,
        color: state.isDisabled ? '#556677' : '#15191e',
      }),
      indicatorSeparator: () => ({
        display: 'none',
      }),
      dropdownIndicator: (base, state) => ({
        ...base,
        padding: isCompact ? '2px 6px' : '6px 8px',
        color: state.isFocused ? '#2e3338' : '#556677',
        '&:hover': {
          color: '#15191e',
        },
      }),
      menu: (base) => ({
        ...base,
        borderRadius: '0.5rem',
        border: '1px solid #c4ccd4',
        boxShadow: '0 10px 15px -3px rgba(15, 18, 21, 0.08), 0 4px 6px -4px rgba(15, 18, 21, 0.05)',
        overflow: 'hidden',
        zIndex: 60,
      }),
      menuPortal: (base) => ({
        ...base,
        zIndex: 60,
      }),
      option: (base, state) => ({
        ...base,
        fontSize: isCompact ? '0.75rem' : '0.875rem',
        padding: isCompact ? '6px 10px' : '8px 12px',
        cursor: state.isDisabled ? 'not-allowed' : 'pointer',
        backgroundColor: state.isSelected
          ? '#2e3338'
          : state.isFocused
            ? '#e3e6e8'
            : '#ffffff',
        color: state.isSelected ? '#ffffff' : state.isDisabled ? '#8999a9' : '#15191e',
        '&:active': {
          backgroundColor: state.isSelected ? '#2e3338' : '#c7ccd1',
        },
      }),
    }),
    [error, isAutoWidth, isCompact]
  );

  const handleChange = (selected: SingleValue<InternalOption>) => {
    if (!onChange) return;
    const nextValue = selected?.value ?? '';
    const syntheticEvent = {
      target: { value: nextValue, name: name ?? '' },
      currentTarget: { value: nextValue, name: name ?? '' },
    } as ChangeEvent<HTMLSelectElement>;
    onChange(syntheticEvent);
  };

  return (
    <div className={wrapperClassName}>
      {label ? (
        <label htmlFor={selectId} className="mb-1 block text-sm font-medium text-slate-700">
          {label}
        </label>
      ) : null}
      <ReactSelect<InternalOption, false, GroupBase<InternalOption>>
        ref={ref}
        inputId={selectId}
        name={name}
        value={currentValue}
        options={resolvedOptions}
        isDisabled={disabled}
        isSearchable={isSearchable}
        isClearable={isClearable}
        placeholder={placeholder}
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
