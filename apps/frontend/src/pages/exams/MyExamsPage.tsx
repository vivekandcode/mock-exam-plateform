import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { attemptsService } from '../../services/attempts.service';
import { Pagination } from '../../components/Pagination';

function openExamWindow(url: string) {
  const features = [
    'popup=yes',
    `width=${window.screen.availWidth}`,
    `height=${window.screen.availHeight}`,
    'left=0',
    'top=0',
    'menubar=no',
    'toolbar=no',
    'location=no',
    'status=no',
    'resizable=yes',
    'scrollbars=yes',
  ].join(',');

  const win = window.open(url, '_blank', features);
  if (win) {
    win.focus();
  }
}

export function MyExamsPage() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [examPage, setExamPage] = useState(1);
  const [examLimit, setExamLimit] = useState(10);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit, setHistoryLimit] = useState(10);

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';

  const { data: examsData, isLoading: examsLoading } = useQuery({
    queryKey: ['available-exams', search, examPage, examLimit],
    queryFn: () =>
      attemptsService.listAvailableExams({
        search: search || undefined,
        page: examPage,
        limit: examLimit,
      }),
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['attempt-history', historyPage, historyLimit],
    queryFn: () =>
      attemptsService.listHistory({
        page: historyPage,
        limit: historyLimit,
      }),
  });

  const exams = examsData?.items ?? [];
  const examsPagination = examsData?.pagination;
  const history = historyData?.items ?? [];
  const historyPagination = historyData?.pagination;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">{t('navigation.myExams')}</h1>
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setExamPage(1);
          }}
          placeholder={t('common.search')}
          className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {/* Available Published Exams */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-800">{t('examSession.availableExams')}</h2>
        {examsLoading ? (
          <p className="text-sm text-slate-500">{t('common.loading')}</p>
        ) : exams.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            {t('exams.noExamsAvailable')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {exams.map((exam) => {
              const tr =
                exam.translations.find((item) => item.languageCode === lang) ??
                exam.translations[0];
              const hasOngoing = Boolean(exam.ongoingAttempt);

              return (
                <div
                  key={exam.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        {tr?.title ?? exam.slug}
                      </h3>
                      {hasOngoing && (
                        <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          {t('examSession.inProgress')}
                        </span>
                      )}
                    </div>
                    {tr?.description && (
                      <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{tr.description}</p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
                      <span className="rounded bg-slate-100 px-2 py-1 font-medium">
                        {exam.durationMinutes} min
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-1 font-medium">
                        {exam.questionCount} {t('exams.questions')}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-1 font-medium">
                        {exam.totalMarks} marks
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-1 font-medium">
                        {exam.negativeMarking
                          ? t('examSession.negativeMarkingYes')
                          : t('examSession.negativeMarkingNo')}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5">
                    <button
                      type="button"
                      disabled={exam.questionCount === 0}
                      onClick={() =>
                        openExamWindow(
                          hasOngoing
                            ? `/exam-session/attempt/${exam.ongoingAttempt!.id}`
                            : `/exam-session/${exam.id}`
                        )
                      }
                      className={`w-full rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                        hasOngoing
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-indigo-600 hover:bg-indigo-700'
                      }`}
                    >
                      {hasOngoing ? t('examSession.resumeExam') : t('exams.startExam')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {examsPagination && (
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <Pagination
              pagination={examsPagination}
              onPageChange={setExamPage}
              onLimitChange={(nextLimit) => {
                setExamLimit(nextLimit);
                setExamPage(1);
              }}
            />
          </div>
        )}
      </section>

      {/* Attempt History */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-800">{t('examSession.attemptHistory')}</h2>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {historyLoading ? (
            <p className="p-6 text-sm text-slate-500">{t('common.loading')}</p>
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
                        <td className="px-4 py-3 text-right">
                          {item.status === 'IN_PROGRESS' ? (
                            <button
                              type="button"
                              onClick={() => openExamWindow(`/exam-session/attempt/${item.id}`)}
                              className="rounded-md bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                            >
                              {t('examSession.resumeExam')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                openExamWindow(`/exam-session/attempt/${item.id}/result`)
                              }
                              className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {t('examSession.viewResult')}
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

          {historyPagination && (
            <Pagination
              pagination={historyPagination}
              onPageChange={setHistoryPage}
              onLimitChange={(nextLimit) => {
                setHistoryLimit(nextLimit);
                setHistoryPage(1);
              }}
            />
          )}
        </div>
      </section>
    </div>
  );
}
