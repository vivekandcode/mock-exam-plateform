import { useEffect } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSelector } from '../components/LanguageSelector';
import { Logo } from '../components/ui/Logo';
import { useAuth } from '../store/AuthContext';

export function MainLayout() {
  const { t } = useTranslation();
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = t('common.appName');
  }, [t]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-4">
          <Link
            to="/"
            aria-label={t('common.appName')}
            className="inline-flex items-center"
          >
            <Logo variant="black" className="h-7 w-auto" />
          </Link>
          <nav className="flex items-center gap-4 text-sm font-medium text-slate-600">
            <LanguageSelector id="navbar-language-selector" />
            {isAuthenticated && user ? (
              <>
                <Link
                  to={user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                  className="hover:text-indigo-600 transition-colors"
                >
                  {user.role === 'ADMIN'
                    ? t('navigation.adminDashboard')
                    : t('navigation.dashboard')}
                </Link>
                <span className="hidden text-slate-500 sm:inline">
                  {user.firstName} {user.lastName}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-[38px] items-center justify-center rounded-lg border border-slate-300 px-3 text-slate-700 leading-none hover:bg-slate-50 transition-colors"
                >
                  {t('navigation.logout')}
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="hover:text-indigo-600 transition-colors">
                  {t('navigation.login')}
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-white hover:bg-indigo-700 transition-colors"
                >
                  {t('navigation.register')}
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        {t('common.copyright', { year: new Date().getFullYear() })}
      </footer>
    </div>
  );
}
