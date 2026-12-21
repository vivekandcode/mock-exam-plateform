import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { examsService } from '../../services/exams.service';
import { useAuth } from '../../store/AuthContext';
import { Pagination } from '../../components/Pagination';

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
        {canCreate && (
          <Link
            to="/exams/new"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            + {t('exams.createNew')}
          </Link>
        )}
      </div>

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
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All statuses</option>
          <option value="DRAFT">DRAFT</option>
          <option value="SELF_PUBLISHED">SELF_PUBLISHED</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {isLoading ? (
          <p className="p-6 text-sm text-slate-500">{t('common.loading')}</p>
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
                          {exam.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{exam.durationMinutes} min</td>
                      <td className="px-4 py-3 text-slate-600">{exam.totalMarks}</td>
                      <td className="px-4 py-3 text-slate-600">{exam.questionCount ?? 0}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        {canUpdateExam && (
                          <Link
                            to={`/exams/${exam.id}/edit`}
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {t('common.edit')}
                          </Link>
                        )}
                        {canDeleteExam && (
                          <button
                            type="button"
                            onClick={() => handleDelete(exam.id)}
                            className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            {t('common.delete')}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
    </div>
  );
}
