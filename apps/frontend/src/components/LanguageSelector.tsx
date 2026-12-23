import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES } from '../i18n';
import { Select } from './ui/Select';

interface LanguageSelectorProps {
  id?: string;
  className?: string;
  showLabel?: boolean;
  allowedLanguages?: string[];
  valueOverride?: string;
  onChange?: (languageCode: string) => void;
}

export function LanguageSelector({
  id = 'language-selector',
  className = '',
  showLabel = false,
  allowedLanguages,
  valueOverride,
  onChange,
}: LanguageSelectorProps) {
  const { i18n, t } = useTranslation();

  const availableOptions = allowedLanguages?.length
    ? SUPPORTED_LANGUAGES.filter((lang) => allowedLanguages.includes(lang.code))
    : SUPPORTED_LANGUAGES;

  const fallbackCode = availableOptions[0]?.code ?? 'en';
  const resolved = valueOverride ?? i18n.resolvedLanguage;
  const currentLanguage = availableOptions.some((lang) => lang.code === resolved)
    ? resolved
    : fallbackCode;

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextCode = event.target.value;
    if (onChange) {
      onChange(nextCode);
    } else {
      void i18n.changeLanguage(nextCode);
    }
  };

  return (
    <div className={`inline-flex items-center gap-2 ${className}`.trim()}>
      {showLabel ? (
        <label htmlFor={id} className="text-sm font-medium text-slate-700">
          {t('common.language')}
        </label>
      ) : (
        <label htmlFor={id} className="sr-only">
          {t('common.selectLanguage')}
        </label>
      )}
      <Select
        id={id}
        value={currentLanguage}
        onChange={handleChange}
        aria-label={t('common.selectLanguage')}
        className="w-auto py-1.5 pl-2.5 font-medium text-slate-700 shadow-xs"
        options={availableOptions.map((lang) => ({ value: lang.code, label: lang.label }))}
      />
    </div>
  );
}
