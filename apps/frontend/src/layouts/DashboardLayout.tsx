import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSelector } from '../components/LanguageSelector';
import { NotificationBell } from '../components/NotificationBell';
import { Icon } from '../components/ui/Icon';
import { Logo } from '../components/ui/Logo';
import { useAuth } from '../store/AuthContext';

interface NavItem {
  to: string;
  label: string;
  show: boolean;
  children?: { to: string; label: string }[];
}

export function DashboardLayout() {
  const { t } = useTranslation();
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => ({
    '/my-exams': location.pathname.startsWith('/my-exams'),
    '/admin-menu':
      location.pathname.startsWith('/users') ||
      location.pathname.startsWith('/admin/deleted-exams') ||
      location.pathname.startsWith('/admin/notices') ||
      location.pathname.startsWith('/admin/reports') ||
      location.pathname.startsWith('/admin/permissions'),
  }));

  useEffect(() => {
    if (location.pathname.startsWith('/my-exams')) {
      setExpandedGroups((prev) => (prev['/my-exams'] ? prev : { ...prev, '/my-exams': true }));
    }
    if (
      location.pathname.startsWith('/users') ||
      location.pathname.startsWith('/admin/deleted-exams') ||
      location.pathname.startsWith('/admin/notices') ||
      location.pathname.startsWith('/admin/reports') ||
      location.pathname.startsWith('/admin/permissions')
    ) {
      setExpandedGroups((prev) => (prev['/admin-menu'] ? prev : { ...prev, '/admin-menu': true }));
    }
  }, [location.pathname]);

  useEffect(() => {
    document.title = t('common.appName');
  }, [t]);

  const canAccess = (perm?: string) => !perm || hasPermission(perm);
  const isAdminOrRoot = user?.role === 'ADMIN' || user?.role === 'ROOT';

  const adminChildren = [
    {
      to: '/users',
      label: t('navigation.users'),
      show: canAccess('users:read'),
    },
    {
      to: '/admin/deleted-exams',
      label: t('navigation.deletedExams'),
      show: isAdminOrRoot,
    },
    {
      to: '/admin/notices',
      label: t('navigation.notices'),
      show: canAccess('notices:manage'),
    },
    {
      to: '/admin/reports',
      label: t('navigation.manageReports'),
      show: canAccess('reports:manage'),
    },
    {
      to: '/admin/permissions',
      label: t('navigation.permissions'),
      show: canAccess('roles:manage'),
    },
  ].filter((child) => child.show);

  const navItems: NavItem[] = [
    {
      to: isAdminOrRoot ? '/admin' : '/dashboard',
      label: t('navigation.dashboard'),
      show: true,
    },
    {
      to: '/my-exams',
      label: t('navigation.myExams'),
      show: true,
      children: [
        {
          to: '/my-exams/available',
          label: t('examSession.availableExams'),
        },
        {
          to: '/my-exams/attempts',
          label: t('examSession.attemptHistory'),
        },
      ],
    },
    {
      to: '/exams',
      label: isAdminOrRoot ? t('navigation.exams') : t('navigation.myExamPapers'),
      show: hasPermission('exams:read') || hasPermission('exams:read_own'),
    },
    {
      to: '/questions',
      label: t('navigation.examQuestions'),
      show: canAccess('questions:read'),
    },
    {
      to: '/reports',
      label: t('navigation.reports'),
      show: true,
    },
    {
      to: '/settings',
      label: t('navigation.settings'),
      show: true,
    },
    {
      to: '/admin-menu',
      label: t('navigation.admin'),
      show: isAdminOrRoot && adminChildren.length > 0,
      children: adminChildren.map(({ to, label }) => ({ to, label })),
    },
  ].filter((item) => item.show);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
      >
        <div className="relative flex h-16 items-center border-b border-slate-200 px-4">
          <Link
            to="/"
            className="inline-flex min-w-0 items-center gap-2 text-base font-bold tracking-tight text-indigo-600"
          >
            <Logo variant="black" className="h-5 w-auto shrink-0" />
            <span className="truncate translate-y-[1px] text-base leading-none">{t('common.appName')}</span>
          </Link>
          {sidebarOpen ? (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute -right-3.5 top-1/2 z-40 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 lg:hidden"
              aria-label={t('common.cancel')}
            >
              <Icon name="chevronLeft" size={14} />
            </button>
          ) : null}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            if (item.children && item.children.length > 0) {
              const isGroupActive =
                location.pathname.startsWith(item.to) ||
                item.children.some((child) => location.pathname.startsWith(child.to));
              const isExpanded = Boolean(expandedGroups[item.to]);

              return (
                <div key={item.to} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(item.to)}
                    aria-expanded={isExpanded}
                    className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${isGroupActive
                        ? 'bg-indigo-50/70 text-indigo-700'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                  >
                    <span>{item.label}</span>
                    <svg
                      className={`h-4 w-4 shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''
                        }`}
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>

                  {isExpanded && (
                    <div className="space-y-1 pl-4">
                      {item.children.map((child) => (
                        <NavLink
                          key={child.to}
                          to={child.to}
                          onClick={() => setSidebarOpen(false)}
                          className={({ isActive }) =>
                            `block rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${isActive
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`
                          }
                        >
                          {child.label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `block rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
          {user && (
            <div className="mb-1 font-medium text-slate-700">
              {user.firstName} {user.lastName}
            </div>
          )}
          <div>{user?.role}</div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex items-center gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              aria-label="Open menu"
            >
              ☰
            </button>
            <Link to="/" aria-label={t('common.appName')} className="inline-flex items-center">
              <Logo variant="black" className="h-5 w-auto shrink-0" />
            </Link>
          </div>
          <div className="flex-1" />
          <div className="flex items-center gap-3">
            <NotificationBell />
            <LanguageSelector id="dashboard-language-selector" />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-[38px] items-center justify-center rounded-lg border border-slate-300 px-3 text-sm font-medium leading-none text-slate-700 transition-colors hover:bg-slate-50"
            >
              {t('navigation.logout')}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1800px] flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
