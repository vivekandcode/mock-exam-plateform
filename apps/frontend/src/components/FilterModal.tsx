import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, type ButtonSize, type ButtonVariant } from './ui/Button';
import { Checkbox, CheckboxGroup } from './ui/Checkbox';
import { Icon } from './ui/Icon';
import { Input } from './ui/Input';
import { Modal, type ModalSize } from './ui/Modal';
import { MultiSelect } from './ui/MultiSelect';
import { RadioGroup } from './ui/RadioGroup';
import { Select, type SelectOption } from './ui/Select';

export interface DateRangeValue {
  from?: string;
  to?: string;
}

export interface NumberRangeValue {
  min?: string;
  max?: string;
}

export type FilterValue =
  | string
  | number
  | boolean
  | string[]
  | DateRangeValue
  | NumberRangeValue
  | null
  | undefined;

export type FilterValues = Record<string, FilterValue>;

interface BaseFilterField {
  key: string;
  label: string;
  hint?: string;
  placeholder?: string;
  disabled?: boolean;
  colSpan?: 1 | 2;
}

export interface TextFilterField extends BaseFilterField {
  type: 'text';
}

export interface NumberFilterField extends BaseFilterField {
  type: 'number';
  min?: number;
  max?: number;
  step?: number;
}

export interface NumberRangeFilterField extends BaseFilterField {
  type: 'numberRange';
  minLabel?: string;
  maxLabel?: string;
  minPlaceholder?: string;
  maxPlaceholder?: string;
  step?: number;
}

export interface DateFilterField extends BaseFilterField {
  type: 'date' | 'datetime';
  min?: string;
  max?: string;
}

export interface DateRangeFilterField extends BaseFilterField {
  type: 'dateRange';
  fromLabel?: string;
  toLabel?: string;
  min?: string;
  max?: string;
}

export interface SelectFilterField extends BaseFilterField {
  type: 'select';
  options: SelectOption[];
  isSearchable?: boolean;
  isClearable?: boolean;
}

export interface MultiSelectFilterField extends BaseFilterField {
  type: 'multiselect';
  options: SelectOption[];
  isSearchable?: boolean;
  isClearable?: boolean;
  noOptionsMessage?: string;
}

export interface RadioFilterField extends BaseFilterField {
  type: 'radio';
  options: SelectOption[];
  direction?: 'vertical' | 'horizontal';
}

export interface CheckboxFilterField extends BaseFilterField {
  type: 'checkbox';
  description?: string;
}

export interface CheckboxGroupFilterField extends BaseFilterField {
  type: 'checkboxGroup';
  options: SelectOption[];
  direction?: 'vertical' | 'horizontal';
}

export interface CustomFilterField extends BaseFilterField {
  type: 'custom';
  render: (context: {
    value: FilterValue;
    onChange: (value: FilterValue) => void;
    values: FilterValues;
    setValues: React.Dispatch<React.SetStateAction<FilterValues>>;
  }) => ReactNode;
}

export type FilterField =
  | TextFilterField
  | NumberFilterField
  | NumberRangeFilterField
  | DateFilterField
  | DateRangeFilterField
  | SelectFilterField
  | MultiSelectFilterField
  | RadioFilterField
  | CheckboxFilterField
  | CheckboxGroupFilterField
  | CustomFilterField;

export function isFilterValueActive(value: FilterValue): boolean {
  if (value === undefined || value === null || value === '' || value === false) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === 'object') {
    const range = value as DateRangeValue & NumberRangeValue;
    return Boolean(range.from || range.to || range.min || range.max);
  }
  return true;
}

export function countActiveFilters(values: FilterValues, fields?: FilterField[]): number {
  const keys = fields ? fields.map((field) => field.key) : Object.keys(values);
  return keys.reduce((count, key) => count + (isFilterValueActive(values[key]) ? 1 : 0), 0);
}

function getEmptyValueForField(field: FilterField): FilterValue {
  switch (field.type) {
    case 'multiselect':
    case 'checkboxGroup':
      return [];
    case 'checkbox':
      return false;
    case 'dateRange':
      return { from: '', to: '' };
    case 'numberRange':
      return { min: '', max: '' };
    default:
      return '';
  }
}

function buildResetValues(fields: FilterField[], defaultValues?: FilterValues): FilterValues {
  const reset: FilterValues = {};
  for (const field of fields) {
    reset[field.key] =
      defaultValues && field.key in defaultValues
        ? defaultValues[field.key]
        : getEmptyValueForField(field);
  }
  return reset;
}

export interface FilterModalProps {
  open: boolean;
  onClose: () => void;
  fields: FilterField[];
  values: FilterValues;
  defaultValues?: FilterValues;
  onApply: (values: FilterValues) => void;
  onReset?: () => void;
  title?: string;
  subtitle?: string;
  applyLabel?: string;
  resetLabel?: string;
  cancelLabel?: string;
  size?: ModalSize;
  columns?: 1 | 2;
}

export function FilterModal({
  open,
  onClose,
  fields,
  values,
  defaultValues,
  onApply,
  onReset,
  title,
  subtitle,
  applyLabel,
  resetLabel,
  cancelLabel,
  size = 'md',
  columns = 1,
}: FilterModalProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<FilterValues>(values);

  useEffect(() => {
    if (open) {
      setDraft({ ...values });
    }
  }, [open, values]);

  const setFieldValue = (key: string, nextValue: FilterValue) => {
    setDraft((prev) => ({ ...prev, [key]: nextValue }));
  };

  const handleReset = () => {
    const resetValues = buildResetValues(fields, defaultValues);
    setDraft(resetValues);
    if (onReset) {
      onReset();
    }
  };

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  const renderField = (field: FilterField) => {
    const value = draft[field.key];

    switch (field.type) {
      case 'text':
        return (
          <Input
            type="text"
            label={field.label}
            hint={field.hint}
            placeholder={field.placeholder}
            disabled={field.disabled}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setFieldValue(field.key, e.target.value)}
          />
        );

      case 'number':
        return (
          <Input
            type="number"
            label={field.label}
            hint={field.hint}
            placeholder={field.placeholder}
            disabled={field.disabled}
            min={field.min}
            max={field.max}
            step={field.step}
            value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
            onChange={(e) => setFieldValue(field.key, e.target.value)}
          />
        );

      case 'numberRange': {
        const range = (typeof value === 'object' && value !== null && !Array.isArray(value)
          ? value
          : {}) as NumberRangeValue;
        return (
          <fieldset disabled={field.disabled}>
            <legend className="mb-1 block text-sm font-medium text-slate-700">
              {field.label}
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                type="number"
                aria-label={`${field.label} ${field.minLabel ?? t('common.min', 'Min')}`}
                placeholder={field.minPlaceholder ?? field.minLabel ?? t('common.min', 'Min')}
                step={field.step}
                value={range.min ?? ''}
                onChange={(e) =>
                  setFieldValue(field.key, { ...range, min: e.target.value })
                }
              />
              <Input
                type="number"
                aria-label={`${field.label} ${field.maxLabel ?? t('common.max', 'Max')}`}
                placeholder={field.maxPlaceholder ?? field.maxLabel ?? t('common.max', 'Max')}
                step={field.step}
                value={range.max ?? ''}
                onChange={(e) =>
                  setFieldValue(field.key, { ...range, max: e.target.value })
                }
              />
            </div>
            {field.hint ? <p className="mt-1 text-xs text-slate-500">{field.hint}</p> : null}
          </fieldset>
        );
      }

      case 'date':
      case 'datetime':
        return (
          <Input
            type={field.type === 'datetime' ? 'datetime-local' : 'date'}
            label={field.label}
            hint={field.hint}
            placeholder={field.placeholder}
            disabled={field.disabled}
            min={field.min}
            max={field.max}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setFieldValue(field.key, e.target.value)}
          />
        );

      case 'dateRange': {
        const range = (typeof value === 'object' && value !== null && !Array.isArray(value)
          ? value
          : {}) as DateRangeValue;
        return (
          <fieldset disabled={field.disabled}>
            <legend className="mb-1 block text-sm font-medium text-slate-700">
              {field.label}
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                type="date"
                aria-label={`${field.label} ${field.fromLabel ?? t('common.from', 'From')}`}
                hint={field.fromLabel ?? t('common.from', 'From')}
                min={field.min}
                max={range.to || field.max}
                value={range.from ?? ''}
                onChange={(e) =>
                  setFieldValue(field.key, { ...range, from: e.target.value })
                }
              />
              <Input
                type="date"
                aria-label={`${field.label} ${field.toLabel ?? t('common.to', 'To')}`}
                hint={field.toLabel ?? t('common.to', 'To')}
                min={range.from || field.min}
                max={field.max}
                value={range.to ?? ''}
                onChange={(e) =>
                  setFieldValue(field.key, { ...range, to: e.target.value })
                }
              />
            </div>
            {field.hint ? <p className="mt-1 text-xs text-slate-500">{field.hint}</p> : null}
          </fieldset>
        );
      }

      case 'select':
        return (
          <Select
            label={field.label}
            hint={field.hint}
            placeholder={field.placeholder}
            options={field.options}
            disabled={field.disabled}
            isSearchable={field.isSearchable}
            isClearable={field.isClearable ?? true}
            value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
            onChange={(e) => setFieldValue(field.key, e.target.value)}
          />
        );

      case 'multiselect':
        return (
          <MultiSelect
            label={field.label}
            hint={field.hint}
            placeholder={field.placeholder}
            options={field.options}
            disabled={field.disabled}
            isSearchable={field.isSearchable ?? true}
            isClearable={field.isClearable ?? true}
            noOptionsMessage={field.noOptionsMessage}
            value={Array.isArray(value) ? value : []}
            onChange={(nextValues) => setFieldValue(field.key, nextValues)}
          />
        );

      case 'radio':
        return (
          <RadioGroup
            label={field.label}
            hint={field.hint}
            options={field.options}
            disabled={field.disabled}
            direction={field.direction}
            value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
            onChange={(nextValue) => setFieldValue(field.key, nextValue)}
          />
        );

      case 'checkbox':
        return (
          <Checkbox
            label={field.label}
            description={field.description ?? field.hint}
            disabled={field.disabled}
            checked={Boolean(value)}
            onChange={(e) => setFieldValue(field.key, e.target.checked)}
          />
        );

      case 'checkboxGroup':
        return (
          <CheckboxGroup
            label={field.label}
            hint={field.hint}
            options={field.options}
            disabled={field.disabled}
            direction={field.direction}
            value={Array.isArray(value) ? value : []}
            onChange={(nextValues) => setFieldValue(field.key, nextValues)}
          />
        );

      case 'custom':
        return field.render({
          value,
          onChange: (nextValue) => setFieldValue(field.key, nextValue),
          values: draft,
          setValues: setDraft,
        });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size={size}
      title={title ?? t('common.filters', 'Filters')}
      subtitle={subtitle}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={handleReset}>
            {resetLabel ?? t('common.reset', 'Reset')}
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              {cancelLabel ?? t('common.cancel', 'Cancel')}
            </Button>
            <Button variant="primary" size="sm" onClick={handleApply}>
              {applyLabel ?? t('common.apply', 'Apply')}
            </Button>
          </div>
        </div>
      }
    >
      <div
        className={
          columns === 2 ? 'grid grid-cols-1 gap-4 sm:grid-cols-2' : 'space-y-4'
        }
      >
        {fields.map((field) => (
          <div
            key={field.key}
            className={columns === 2 && field.colSpan === 2 ? 'sm:col-span-2' : undefined}
          >
            {renderField(field)}
          </div>
        ))}
      </div>
    </Modal>
  );
}

export interface FilterButtonProps extends Omit<FilterModalProps, 'open' | 'onClose'> {
  buttonLabel?: string;
  buttonVariant?: ButtonVariant;
  buttonSize?: ButtonSize;
  buttonClassName?: string;
  showCount?: boolean;
}

export function FilterButton({
  buttonLabel,
  buttonVariant = 'secondary',
  buttonSize = 'md',
  buttonClassName = '',
  showCount = true,
  fields,
  values,
  ...modalProps
}: FilterButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const activeCount = useMemo(
    () => countActiveFilters(values, fields),
    [fields, values]
  );

  return (
    <>
      <Button
        variant={buttonVariant}
        size={buttonSize}
        onClick={() => setOpen(true)}
        className={buttonClassName}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Icon name="filter" size={14} />
        <span>{buttonLabel ?? t('common.filters', 'Filters')}</span>
        {showCount && activeCount > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[11px] font-semibold leading-none text-white">
            {activeCount}
          </span>
        ) : null}
      </Button>

      <FilterModal
        open={open}
        onClose={() => setOpen(false)}
        fields={fields}
        values={values}
        {...modalProps}
      />
    </>
  );
}
