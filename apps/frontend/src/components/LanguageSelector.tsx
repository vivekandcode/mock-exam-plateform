import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES } from '../i18n';

interface LanguageSelectorProps {
  id?: string;
  className?: string;
  showLabel?: boolean;
}

export function LanguageSelector({
  id = 'language-selector',
  className = '',
  showLabel = false,
}: LanguageSelectorProps) {
  const { i18n, t } = useTranslation();

  const currentLanguage = SUPPORTED_LANGUAGES.some((lang) => lang.code === i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : 'en';

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    void i18n.changeLanguage(event.target.value);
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
      <select
        id={id}
        value={currentLanguage}
        onChange={handleChange}
        aria-label={t('common.selectLanguage')}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.label}
          </option>
        ))}
      </select>
    </div>
  );
}
