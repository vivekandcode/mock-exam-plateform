import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../store/AuthContext';

export function HomePage() {
  const { t } = useTranslation();
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (user) {
    const target = user.role === 'ADMIN' || user.role === 'ROOT' ? '/admin' : '/dashboard';
    return <Navigate to={target} replace />;
  }

  return (
    <div className="mx-auto max-w-3xl py-12 text-center">
      <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
        {t('dashboard.heroTitle')}
      </h1>
      <p className="mt-4 text-lg text-slate-600">{t('dashboard.heroSubtitle')}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Link
          to="/login"
          className="rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
        >
          {t('authentication.signIn')}
        </Link>
        <Link
          to="/register"
          className="rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
        >
          {t('authentication.createAccount')}
        </Link>
      </div>
    </div>
  );
}
