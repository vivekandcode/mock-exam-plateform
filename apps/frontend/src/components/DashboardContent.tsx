import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { dashboardService } from '../services/dashboard.service';
import { notificationsService } from '../services/notifications.service';
import { useAuth } from '../store/AuthContext';

interface DashboardContentProps {
  title: string;
  description: string;
}

export function DashboardContent({ title, description }: DashboardContentProps) {
  const { t } = useTranslation();
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const canManageNotices = hasPermission('notices:manage');

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => dashboardService.getSummary(),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsService.markAsRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsService.markAllAsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const stats = [
    {
      label: t('dashboard.availableExams'),
      value: data?.availableExamsCount ?? 0,
      to: '/my-exams/available',
    },
    {
      label: t('dashboard.myAttempts'),
      value: data?.myAttemptsCount ?? 0,
      to: '/my-exams/attempts',
    },
    {
      label: t('dashboard.completedAttempts'),
      value: data?.completedAttemptsCount ?? 0,
      to: '/my-exams/attempts',
    },
    {
      label: t('dashboard.unreadNotifications'),
      value: data?.unreadNotificationsCount ?? 0,
      to: null,
    },
  ];

  const adminStats =
    data?.totalUsersCount !== undefined
      ? [
          {
            label: t('dashboard.totalUsers'),
            value: data.totalUsersCount,
            to: '/users',
          },
          {
            label: t('dashboard.totalExams'),
            value: data.totalExamsCount ?? 0,
            to: '/exams',
          },
          {
            label: t('dashboard.totalQuestions'),
            value: data.totalQuestionsCount ?? 0,
            to: '/questions',
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
        <Link
          to="/my-exams/available"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
        >
          {t('examSession.availableExams')}
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((card) => {
          const inner = (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {card.label}
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">
                {isLoading ? '—' : card.value}
              </div>
            </div>
          );
          return card.to ? (
            <Link key={card.label} to={card.to}>
              {inner}
            </Link>
          ) : (
            <div key={card.label}>{inner}</div>
          );
        })}
      </div>

      {adminStats.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {adminStats.map((card) => (
            <Link
              key={card.label}
              to={card.to}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300"
            >
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {card.label}
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {isLoading ? '—' : card.value}
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Notice Board & Recent Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Notice Board */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">{t('notices.boardTitle')}</h2>
            {canManageNotices && (
              <Link
                to="/admin/notices"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                {t('notices.manage')} →
              </Link>
            )}
          </div>

          {isLoading ? (
            <p className="p-5 text-sm text-slate-500">{t('common.loading')}</p>
          ) : !data?.notices.length ? (
            <p className="p-5 text-sm text-slate-500">{t('notices.empty')}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.notices.map((notice) => (
                <article key={notice.id} className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{notice.title}</h3>
                    {notice.isPinned && (
                      <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                        {t('notices.pinned')}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-slate-600">
                    {notice.content}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    {new Date(notice.createdAt).toLocaleDateString()}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Recent Notifications */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">{t('notifications.title')}</h2>
            {(data?.unreadNotificationsCount ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                disabled={markAllMutation.isPending}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
              >
                {t('notifications.markAllRead')}
              </button>
            )}
          </div>

          {isLoading ? (
            <p className="p-5 text-sm text-slate-500">{t('common.loading')}</p>
          ) : !data?.recentNotifications.length ? (
            <p className="p-5 text-sm text-slate-500">{t('notifications.empty')}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentNotifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (!item.isRead) markReadMutation.mutate(item.id);
                    if (item.link) navigate(item.link);
                  }}
                  className={`block w-full px-5 py-4 text-left transition-colors hover:bg-slate-50 ${
                    !item.isRead ? 'bg-indigo-50/50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                    {!item.isRead && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{item.message}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

