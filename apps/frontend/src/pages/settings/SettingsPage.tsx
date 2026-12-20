import { useTranslation } from 'react-i18next';
import { LanguageSelector } from '../../components/LanguageSelector';

export function SettingsPage() {
  const { t } = useTranslation();

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('settings.title')}</h1>
        <p className="text-sm text-slate-600">{t('settings.preferences')}</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-900">
          {t('settings.languagePreference')}
        </h2>
        <p className="mt-1 text-xs text-slate-500">{t('settings.languageDescription')}</p>
        <div className="mt-4">
          <LanguageSelector id="settings-language-selector" showLabel />
        </div>
      </div>
    </div>
  );
}
