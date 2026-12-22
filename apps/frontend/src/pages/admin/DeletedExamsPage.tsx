import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  ExamPaperDto,
  PaginationMeta,
  PermanentDeleteExamResultDto,
} from '@mock-exam/shared-types';
import { Pagination } from '../../components/Pagination';
import { examsService } from '../../services/exams.service';
import { useAuth } from '../../store/AuthContext';

export function DeletedExamsPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isAdminOrRoot = user?.role === 'ADMIN' || user?.role === 'ROOT';

  const [exams, setExams] = useState<ExamPaperDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ExamPaperDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [lastResult, setLastResult] = useState<{
    title: string;
    summary: PermanentDeleteExamResultDto;
  } | null>(null);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [debouncedSearch, search]);

  const loadDeletedExams = useCallback(async () => {
    if (!isAdminOrRoot) return;
    setLoading(true);
    setError('');
    try {
      const data = await examsService.listDeletedExams({
        search: debouncedSearch || undefined,
        page: pagination.page,
        limit: pagination.limit,
      });
      setExams(data.items);
      setPagination(data.pagination);
    } catch (err: unknown) {
      console.error('Failed to load deleted exams:', err);
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : '') ||
        t('errors.generic');
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, isAdminOrRoot, pagination.limit, pagination.page, t]);

  useEffect(() => {
    void loadDeletedExams();
  }, [loadDeletedExams]);

  const getExamTitle = (exam: ExamPaperDto) => {
    const lang = i18n.language === 'gu' ? 'gu' : 'en';
    const match = exam.translations.find((tr) => tr.languageCode === lang && tr.title.trim());
    const fallback = exam.translations.find((tr) => tr.title.trim());
    return match?.title || fallback?.title || exam.slug;
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString();
  };

  const handleConfirmPermanentDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      const summary = await examsService.permanentDeleteExam(deleteTarget.id);
      setLastResult({
        title: getExamTitle(deleteTarget),
        summary,
      });
      setDeleteTarget(null);
      await loadDeletedExams();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        t('errors.generic');
      setError(message);
    } finally {
      setDeleting(false);
    }
  };

  if (!isAdminOrRoot) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {t('errors.unauthorized')}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('deletedExams.title')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('deletedExams.subtitle')}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('deletedExams.searchPlaceholder')}
          className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {lastResult && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div>
            <div className="font-semibold">
              {t('deletedExams.deleteSuccessTitle', { title: lastResult.title })}
            </div>
            <div className="mt-1 text-xs text-emerald-700">
              {t('deletedExams.deleteSuccessSummary', {
                questions: lastResult.summary.deletedQuestionsCount,
                preserved: lastResult.summary.preservedSharedQuestionsCount,
                attempts: lastResult.summary.deletedAttemptsCount,
                results: lastResult.summary.deletedResultsCount,
                images: lastResult.summary.deletedImagesCount,
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastResult(null)}
            className="rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
          >
            ✕
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">{t('common.loading')}</div>
        ) : exams.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">{t('deletedExams.empty')}</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{t('deletedExams.examColumn')}</th>
                    <th className="px-4 py-3">{t('exams.slug')}</th>
                    <th className="px-4 py-3">{t('exams.questions')}</th>
                    <th className="px-4 py-3">{t('deletedExams.deletedAtColumn')}</th>
                    <th className="px-4 py-3 text-right">{t('deletedExams.actionsColumn')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {exams.map((exam) => (
                    <tr key={exam.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {getExamTitle(exam)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{exam.slug}</td>
                      <td className="px-4 py-3 text-slate-700">{exam.questionCount ?? 0}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(exam.deletedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(exam)}
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                        >
                          {t('deletedExams.deletePermanently')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              pagination={pagination}
              onPageChange={(page) => setPagination((prev) => ({ ...prev, page }))}
              onLimitChange={(limit) => setPagination((prev) => ({ ...prev, limit, page: 1 }))}
            />
          </>
        )}
      </div>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-slate-900">
              {t('deletedExams.confirmTitle')}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {t('deletedExams.confirmBody', { title: getExamTitle(deleteTarget) })}
            </p>
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {t('deletedExams.confirmWarning')}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmPermanentDelete()}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? t('deletedExams.deleting') : t('deletedExams.deletePermanently')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

