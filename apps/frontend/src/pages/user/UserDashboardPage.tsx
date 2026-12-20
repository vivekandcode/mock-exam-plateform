import { useTranslation } from 'react-i18next';

export function UserDashboardPage() {
  const { t } = useTranslation();

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">{t('dashboard.userTitle')}</h1>
      <p className="mt-2 text-sm text-slate-600">{t('dashboard.userDescription')}</p>
    </div>
  );
}
