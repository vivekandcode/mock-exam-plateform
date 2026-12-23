import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Logo } from '../components/ui/Logo';

export function AuthLayout() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <Logo variant="black" className="h-10 w-auto" />
        <span className="text-xl font-bold tracking-tight text-indigo-600">
          {t('common.appName')}
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <Outlet />
      </div>
    </div>
  );
}

