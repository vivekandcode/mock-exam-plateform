import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { attemptsService } from '../../services/attempts.service';
import {
  FilterButton,
  type DateRangeValue,
  type FilterField,
  type FilterValues,
} from '../../components/FilterModal';
import { Pagination } from '../../components/Pagination';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PageLoader } from '../../components/ui/PageLoader';
import { openExamWindow } from '../../utils/openExamWindow';

export function AvailableExamsPage() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<FilterValues>({
    publishDateRange: { from: '', to: '' },
  });
  const [examPage, setExamPage] = useState(1);
  const [examLimit, setExamLimit] = useState(10);

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';

  const publishDateRange = (filters.publishDateRange ?? {}) as DateRangeValue;
  const publishedFrom = publishDateRange.from || undefined;
  const publishedTo = publishDateRange.to || undefined;

  const filterFields = useMemo<FilterField[]>(
    () => [
      {
        key: 'publishDateRange',
        type: 'dateRange',
        label: t('exams.publishDateRange', 'Publish Date Range'),
      },
    ],
    [t]
  );

  const { data: examsData, isLoading: examsLoading } = useQuery({
    queryKey: ['available-exams', search, publishedFrom, publishedTo, examPage, examLimit],
    queryFn: () =>
      attemptsService.listAvailableExams({
        search: search || undefined,
        publishedFrom,
        publishedTo,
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
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setExamPage(1);
            }}
            placeholder={t('common.search')}
            wrapperClassName="w-full sm:w-64"
          />
          <FilterButton
            fields={filterFields}
            values={filters}
            onApply={(nextValues) => {
              setFilters(nextValues);
              setExamPage(1);
            }}
          />
        </div>
      </div>

      {examsLoading ? (
        <PageLoader />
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
                    {hasOngoing ? (
                      <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        {t('examSession.inProgress')}
                      </span>
                    ) : null}
                  </div>
                  {tr?.description ? (
                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{tr.description}</p>
                  ) : null}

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
                  <Button
                    fullWidth
                    disabled={exam.questionCount === 0}
                    onClick={() =>
                      openExamWindow(
                        hasOngoing
                          ? `/exam-session/attempt/${exam.ongoingAttempt!.id}`
                          : `/exam-session/${exam.id}`
                      )
                    }
                    className={
                      hasOngoing ? 'bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500' : ''
                    }
                  >
                    {hasOngoing ? t('examSession.resumeExam') : t('exams.startExam')}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {examsPagination ? (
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
      ) : null}
    </div>
  );
}
