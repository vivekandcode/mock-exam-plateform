import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { examsService } from '../../services/exams.service';
import { useAuth } from '../../store/AuthContext';
import { Pagination } from '../../components/Pagination';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Input } from '../../components/ui/Input';
import { PageLoader } from '../../components/ui/PageLoader';
import { Select } from '../../components/ui/Select';

export function ExamPapersPage() {
  const { t, i18n } = useTranslation();
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const canCreate = hasPermission('exams:create') || hasPermission('exams:create_own');
  const canUpdateGlobal = hasPermission('exams:update');
  const canUpdateOwn = hasPermission('exams:update_own');
  const canDeleteGlobal = hasPermission('exams:delete');
  const canDeleteOwn = hasPermission('exams:delete_own');
  const isAdminOrRoot = user?.role === 'ADMIN' || user?.role === 'ROOT';

  const { data, isLoading } = useQuery({
    queryKey: ['exams', search, status, page, limit],
    queryFn: () =>
      examsService.listExams({
        search: search || undefined,
        status: status || undefined,
        page,
        limit,
      }),
  });

  const exams = data?.items ?? [];
  const pagination = data?.pagination;

  const deleteMutation = useMutation({
    mutationFn: (id: string) => examsService.deleteExam(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['exams'] });
      void queryClient.invalidateQueries({ queryKey: ['available-exams'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';

  const handleDelete = (id: string) => {
    if (window.confirm('Delete this exam paper?')) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">
          {isAdminOrRoot ? t('navigation.exams') : t('navigation.myExamPapers')}
        </h1>
        {canCreate ? (
          <Link
            to="/exams/new"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            + {t('exams.createNew')}
          </Link>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('common.search')}
          wrapperClassName="w-full max-w-xs"
        />
        <Select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="w-auto"
          options={[
            { value: '', label: t('exams.allStatuses') },
            { value: 'DRAFT', label: t('exams.status_DRAFT') },
            { value: 'SELF_PUBLISHED', label: t('exams.status_SELF_PUBLISHED') },
            { value: 'PUBLISHED', label: t('exams.status_PUBLISHED') },
            { value: 'ARCHIVED', label: t('exams.status_ARCHIVED') },
          ]}
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {isLoading ? (
          <PageLoader />
        ) : exams.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">
            {isAdminOrRoot ? t('exams.noExamsAvailable') : t('exams.noOwnExams')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">{t('exams.slug')}</th>
                  <th className="px-4 py-3">{t('exams.status')}</th>
                  <th className="px-4 py-3">{t('exams.duration')}</th>
                  <th className="px-4 py-3">{t('exams.totalMarks')}</th>
                  <th className="px-4 py-3">{t('exams.questions')}</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exams.map((exam) => {
                  const title =
                    exam.translations.find((tr) => tr.languageCode === lang)?.title ??
                    exam.translations[0]?.title ??
                    exam.slug;
                  const isOwner = Boolean(user && exam.createdBy && exam.createdBy === user.id);
                  const canUpdateExam = canUpdateGlobal || (canUpdateOwn && isOwner);
                  const canDeleteExam = canDeleteGlobal || (canDeleteOwn && isOwner);
                  return (
                    <tr key={exam.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">{title}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{exam.slug}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            exam.status === 'PUBLISHED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : exam.status === 'SELF_PUBLISHED'
                                ? 'bg-indigo-50 text-indigo-700'
                                : exam.status === 'ARCHIVED'
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {t(`exams.status_${exam.status}`)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{exam.durationMinutes} min</td>
                      <td className="px-4 py-3 text-slate-600">{exam.totalMarks}</td>
                      <td className="px-4 py-3 text-slate-600">{exam.questionCount ?? 0}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/exams/${exam.id}/view`}
                            aria-label={t('users.view')}
                            title={t('users.view')}
                            className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                          >
                            <Icon name="view" size={14} />
                          </Link>
                          {canUpdateExam ? (
                            <Link
                              to={`/exams/${exam.id}/edit`}
                              aria-label={t('common.edit')}
                              title={t('common.edit')}
                              className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                            >
                              <Icon name="edit" size={14} />
                            </Link>
                          ) : null}
                          {canDeleteExam ? (
                            <Button
                              variant="danger-outline"
                              size="xs"
                              aria-label={t('common.delete')}
                              title={t('common.delete')}
                              onClick={() => handleDelete(exam.id)}
                            >
                              <Icon name="delete" size={14} />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
    </div>
  );
}
