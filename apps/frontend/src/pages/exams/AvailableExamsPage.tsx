import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { attemptsService } from '../../services/attempts.service';
import { Pagination } from '../../components/Pagination';
import { openExamWindow } from '../../utils/openExamWindow';

export function AvailableExamsPage() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [examPage, setExamPage] = useState(1);
  const [examLimit, setExamLimit] = useState(10);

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

  const exams = examsData?.items ?? [];
  const examsPagination = examsData?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">{t('examSession.availableExams')}</h1>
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
              exam.translations.find((item) => item.languageCode === lang) ?? exam.translations[0];
            const hasOngoing = Boolean(exam.ongoingAttempt);

            return (
              <div
                key={exam.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900">
                      {tr?.title ?? exam.slug}
                    </h2>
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
                      +{exam.marksPerQuestion} mark(s)/q
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-1 font-medium">
                      {exam.negativeMarking && exam.negativeMarks > 0
                        ? `-${exam.negativeMarks} negative`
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
    </div>
  );
}

