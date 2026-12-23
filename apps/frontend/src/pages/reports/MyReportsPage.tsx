import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import type { FeedbackReportStatus, FeedbackReportType } from '@mock-exam/shared-types';
import { reportsService } from '../../services/reports.service';
import { Pagination } from '../../components/Pagination';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PageLoader } from '../../components/ui/PageLoader';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';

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

export function MyReportsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [type, setType] = useState<FeedbackReportType>('BUG');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['my-reports', typeFilter, statusFilter, page, limit],
    queryFn: () =>
      reportsService.listMy({
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit,
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      reportsService.create({
        type,
        title: title.trim(),
        description: description.trim(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['all-reports'] });
      setModalOpen(false);
      setTitle('');
      setDescription('');
      setType('BUG');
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate();
  };

  const reports = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('reports.myTitle')}</h1>
          <p className="text-sm text-slate-600">{t('reports.mySubtitle')}</p>
        </div>
        <Button
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
        >
          + {t('reports.createNew')}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto"
          options={[
            { value: '', label: t('reports.allTypes') },
            { value: 'BUG', label: t('reports.typeBug') },
            { value: 'IMPROVEMENT', label: t('reports.typeImprovement') },
          ]}
        />
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto"
          options={[
            { value: '', label: t('users.allStatuses') },
            { value: 'NOT_REVIEWED', label: t('reports.statusNotReviewed') },
            { value: 'IN_PROGRESS', label: t('reports.statusInProgress') },
            { value: 'CONSIDERED_FOR_FUTURE', label: t('reports.statusConsidered') },
            { value: 'REJECTED', label: t('reports.statusRejected') },
          ]}
        />
      </div>

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {isLoading ? (
          <PageLoader />
        ) : reports.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{t('reports.emptyUser')}</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {reports.map((report) => (
              <article key={report.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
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
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(report.createdAt).toLocaleString()}
                  </span>
                </div>

                <p className="whitespace-pre-line text-sm text-slate-600">{report.description}</p>

                {report.adminResponse ? (
                  <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-indigo-900">
                      <span>{t('reports.adminResponse')}</span>
                      {report.respondedAt ? (
                        <span className="font-normal text-slate-500">
                          {new Date(report.respondedAt).toLocaleString()}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 whitespace-pre-line text-slate-700">
                      {report.adminResponse}
                    </p>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}

        {pagination ? (
          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
          />
        ) : null}
      </div>

      {/* Create Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">{t('reports.createNew')}</h2>
              <Button variant="ghost" size="xs" onClick={() => setModalOpen(false)}>
                ✕
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {formError ? <Alert variant="error">{formError}</Alert> : null}

              <div>
                <span className="block text-sm font-medium text-slate-700">
                  {t('reports.type')} *
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-3">
                  <Button
                    variant={type === 'BUG' ? 'primary' : 'secondary'}
                    onClick={() => setType('BUG')}
                  >
                    {t('reports.typeBug')}
                  </Button>
                  <Button
                    variant={type === 'IMPROVEMENT' ? 'primary' : 'secondary'}
                    onClick={() => setType('IMPROVEMENT')}
                  >
                    {t('reports.typeImprovement')}
                  </Button>
                </div>
              </div>

              <Input
                type="text"
                required
                label={`${t('reports.reportTitle')} *`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <Textarea
                rows={5}
                required
                label={`${t('reports.description')} *`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <Button variant="secondary" onClick={() => setModalOpen(false)}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" isLoading={createMutation.isPending}>
                  {createMutation.isPending ? t('common.loading') : t('common.submit')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
