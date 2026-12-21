import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import type { FeedbackReportDto, FeedbackReportStatus } from '@mock-exam/shared-types';
import { reportsService } from '../../services/reports.service';
import { useAuth } from '../../store/AuthContext';
import { Pagination } from '../../components/Pagination';

function getStatusBadgeClass(status: FeedbackReportStatus): string {
  switch (status) {
    case 'IN_PROGRESS':
      return 'bg-amber-50 text-amber-700';
    case 'CONSIDERED_FOR_FUTURE':
      return 'bg-emerald-50 text-emerald-700';
    case 'REJECTED':
      return 'bg-red-50 text-red-700';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}

export function AdminReportsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const canManage = hasPermission('reports:manage');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [reviewingReport, setReviewingReport] = useState<FeedbackReportDto | null>(null);
  const [nextStatus, setNextStatus] = useState<FeedbackReportStatus>('NOT_REVIEWED');
  const [adminResponse, setAdminResponse] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['all-reports', search, typeFilter, statusFilter, page, limit],
    queryFn: () =>
      reportsService.listAll({
        search: search || undefined,
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit,
      }),
    enabled: canManage,
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!reviewingReport) throw new Error('No report selected');
      return reportsService.update(reviewingReport.id, {
        status: nextStatus,
        adminResponse: adminResponse.trim() || null,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['all-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['my-reports'] });
      setReviewingReport(null);
      setFormError(null);
    },
    onError: (err) => {
      if (err instanceof AxiosError) {
        setFormError(
          (err.response?.data as { message?: string } | undefined)?.message ??
            t('errors.generic')
        );
      } else {
        setFormError(t('errors.generic'));
      }
    },
  });

  if (!canManage) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {t('errors.unauthorized')}
      </div>
    );
  }

  const openReviewModal = (report: FeedbackReportDto) => {
    setReviewingReport(report);
    setNextStatus(report.status);
    setAdminResponse(report.adminResponse ?? '');
    setFormError(null);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    updateMutation.mutate();
  };

  const reports = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('reports.adminTitle')}</h1>
        <p className="text-sm text-slate-600">{t('reports.adminSubtitle')}</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('common.search')}
          className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">{t('reports.allTypes')}</option>
          <option value="BUG">{t('reports.typeBug')}</option>
          <option value="IMPROVEMENT">{t('reports.typeImprovement')}</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">{t('users.allStatuses')}</option>
          <option value="NOT_REVIEWED">{t('reports.statusNotReviewed')}</option>
          <option value="IN_PROGRESS">{t('reports.statusInProgress')}</option>
          <option value="CONSIDERED_FOR_FUTURE">{t('reports.statusConsidered')}</option>
          <option value="REJECTED">{t('reports.statusRejected')}</option>
        </select>
      </div>

      {/* Reports List */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {isLoading ? (
          <p className="p-6 text-sm text-slate-500">{t('common.loading')}</p>
        ) : reports.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{t('reports.emptyAdmin')}</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {reports.map((report) => (
              <article key={report.id} className="space-y-3 p-5 hover:bg-slate-50/70">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          report.type === 'BUG'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {report.type === 'BUG'
                          ? t('reports.typeBug')
                          : t('reports.typeImprovement')}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(report.status)}`}
                      >
                        {t(`reports.status_${report.status}`)}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-bold text-slate-900">{report.title}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {report.reporter
                          ? `${report.reporter.firstName} ${report.reporter.lastName}`
                          : 'Unknown user'}
                      </span>
                      {report.reporter?.email && <span>{report.reporter.email}</span>}
                      <span>{new Date(report.createdAt).toLocaleString()}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openReviewModal(report)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {t('reports.reviewAction')}
                  </button>
                </div>

                <p className="whitespace-pre-line text-sm text-slate-600">{report.description}</p>

                {report.adminResponse && (
                  <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-indigo-900">
                      <span>{t('reports.adminResponse')}</span>
                      {report.respondedAt && (
                        <span className="font-normal text-slate-500">
                          {new Date(report.respondedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-line text-slate-700">
                      {report.adminResponse}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {pagination && (
          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
          />
        )}
      </div>

      {/* Review / Respond Modal */}
      {reviewingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">{t('reports.reviewModalTitle')}</h2>
              <button
                type="button"
                onClick={() => setReviewingReport(null)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-4 p-6">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-sm font-semibold text-slate-900">
                  {reviewingReport.title}
                </div>
                <p className="mt-1 whitespace-pre-line text-xs text-slate-600">
                  {reviewingReport.description}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {t('exams.status')}
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as FeedbackReportStatus)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="NOT_REVIEWED">{t('reports.statusNotReviewed')}</option>
                  <option value="IN_PROGRESS">{t('reports.statusInProgress')}</option>
                  <option value="CONSIDERED_FOR_FUTURE">{t('reports.statusConsidered')}</option>
                  <option value="REJECTED">{t('reports.statusRejected')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {t('reports.adminResponse')}
                </label>
                <textarea
                  rows={4}
                  value={adminResponse}
                  onChange={(e) => setAdminResponse(e.target.value)}
                  placeholder={t('reports.responsePlaceholder')}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setReviewingReport(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {updateMutation.isPending ? t('common.loading') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

