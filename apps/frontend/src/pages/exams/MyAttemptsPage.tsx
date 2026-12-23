import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { attemptsService } from '../../services/attempts.service';
import { Pagination } from '../../components/Pagination';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/PageLoader';
import { openExamWindow } from '../../utils/openExamWindow';

export function MyAttemptsPage() {
  const { t, i18n } = useTranslation();
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit, setHistoryLimit] = useState(10);

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['attempt-history', historyPage, historyLimit],
    queryFn: () =>
      attemptsService.listHistory({
        page: historyPage,
        limit: historyLimit,
      }),
  });

  const history = historyData?.items ?? [];
  const historyPagination = historyData?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">{t('examSession.attemptHistory')}</h1>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {historyLoading ? (
          <PageLoader />
        ) : history.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{t('examSession.noAttempts')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Exam</th>
                  <th className="px-4 py-3">{t('exams.status')}</th>
                  <th className="px-4 py-3">{t('exams.score')}</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => {
                  const title =
                    item.examPaper.translations.find((tr) => tr.languageCode === lang)?.title ??
                    item.examPaper.translations[0]?.title ??
                    item.examPaper.slug;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">{title}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            item.status === 'IN_PROGRESS'
                              ? 'bg-amber-50 text-amber-700'
                              : item.status === 'EXPIRED'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.result
                          ? `${item.result.marksObtained} / ${item.result.totalMarks} (${item.result.percentage}%)`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(item.startedAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {item.status === 'IN_PROGRESS' ? (
                          <Button
                            size="xs"
                            className="whitespace-nowrap bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500"
                            onClick={() => openExamWindow(`/exam-session/attempt/${item.id}`)}
                          >
                            {t('examSession.resumeExam')}
                          </Button>
                        ) : (
                          <Link
                            to={`/my-exams/attempts/${item.id}/result`}
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium leading-none text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                          >
                            {t('examSession.viewResult')}
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {historyPagination ? (
          <Pagination
            pagination={historyPagination}
            onPageChange={setHistoryPage}
            onLimitChange={(nextLimit) => {
              setHistoryLimit(nextLimit);
              setHistoryPage(1);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
