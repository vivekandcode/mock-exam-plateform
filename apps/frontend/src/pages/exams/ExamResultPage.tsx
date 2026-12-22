import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { attemptsService } from '../../services/attempts.service';
import { Pagination } from '../../components/Pagination';

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

export function ExamResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';

  const { data: result, isLoading, isError } = useQuery({
    queryKey: ['exam-result', attemptId],
    queryFn: () => attemptsService.getResult(attemptId!),
    enabled: Boolean(attemptId),
  });

  const { data: reviewData, isLoading: reviewLoading } = useQuery({
    queryKey: ['exam-result-questions', attemptId, page, limit],
    queryFn: () =>
      attemptsService.getResultQuestions(attemptId!, {
        page,
        limit,
      }),
    enabled: Boolean(attemptId && result),
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">{t('common.loading')}</p>;
  }

  if (isError || !result) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {t('errors.generic')}
      </div>
    );
  }

  const title =
    result.examPaper.translations.find((tr) => tr.languageCode === lang)?.title ??
    result.examPaper.translations[0]?.title ??
    result.examPaper.slug;

  const reviewItems = reviewData?.items ?? [];
  const pagination = reviewData?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/my-exams/attempts"
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            ← {t('examSession.attemptHistory')}
          </Link>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-indigo-600">
            {t('examSession.resultTitle')}
          </p>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        </div>
      </div>

      {/* Score Summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="flex flex-wrap justify-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              result.isPassed
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-red-100 text-red-800'
            }`}
          >
            {result.isPassed ? t('examSession.passed') : t('examSession.failed')}
          </span>
          {result.attemptStatus === 'EXPIRED' && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
              {t('examSession.expiredBadge')}
            </span>
          )}
        </div>

        <div className="mt-5 text-4xl font-extrabold text-slate-900">
          {result.marksObtained} / {result.totalMarks}
        </div>
        <p className="mt-1 text-sm font-medium text-slate-600">
          {t('examSession.percentage')}: {result.percentage}%
        </p>
      </div>

      {/* Stats Breakdown */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs">
          <div className="text-2xl font-bold text-slate-900">{result.attemptedCount}</div>
          <div className="mt-1 text-xs text-slate-500">{t('examSession.attempted')}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-center shadow-xs">
          <div className="text-2xl font-bold text-emerald-700">{result.correctCount}</div>
          <div className="mt-1 text-xs text-emerald-700">{t('examSession.correct')}</div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 text-center shadow-xs">
          <div className="text-2xl font-bold text-red-700">{result.wrongCount}</div>
          <div className="mt-1 text-xs text-red-700">{t('examSession.wrong')}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs">
          <div className="text-2xl font-bold text-slate-600">{result.unansweredCount}</div>
          <div className="mt-1 text-xs text-slate-500">{t('examSession.unanswered')}</div>
        </div>
      </div>

      {/* Question-by-Question Review */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">Question Review</h2>
        </div>

        {reviewLoading ? (
          <p className="p-6 text-sm text-slate-500">{t('common.loading')}</p>
        ) : reviewItems.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{t('questions.noQuestions')}</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {reviewItems.map((item) => {
              const qTranslation =
                item.translations.find((tr) => tr.languageCode === lang) ?? item.translations[0];
              const qLang = qTranslation?.languageCode ?? lang;
              const selectedOptIdx = item.options.findIndex(
                (o) => o.id === item.selectedOptionId
              );
              const correctOptIdx = item.options.findIndex((o) => o.id === item.correctOptionId);

              const getOptionText = (opt: (typeof item.options)[number]) =>
                opt.translations.find((tr) => tr.languageCode === qLang)?.optionText ??
                opt.translations[0]?.optionText ??
                '';

              const getOptionImage = (opt: (typeof item.options)[number]) =>
                opt.translations.find((tr) => tr.languageCode === qLang)?.imageUrl ??
                opt.translations[0]?.imageUrl ??
                opt.imageUrl ??
                null;

              const selectedOpt = selectedOptIdx >= 0 ? item.options[selectedOptIdx] : null;
              const correctOpt = correctOptIdx >= 0 ? item.options[correctOptIdx] : null;

              return (
                <div key={item.questionId} className="p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-indigo-700">#{item.displayOrder}</span>
                      {item.subject && (
                        <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                          {item.subject}
                        </span>
                      )}
                      {item.topic && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                          {item.topic}
                        </span>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        item.isCorrect === true
                          ? 'bg-emerald-100 text-emerald-800'
                          : item.isCorrect === false
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.isCorrect === true
                        ? t('examSession.correct')
                        : item.isCorrect === false
                          ? t('examSession.wrong')
                          : t('examSession.unanswered')}
                    </span>
                  </div>

                  {qTranslation?.questionText &&
                    qTranslation.questionText !== '(Image question)' && (
                      <p className="text-sm font-medium leading-relaxed text-slate-900">
                        {qTranslation.questionText}
                      </p>
                    )}

                  {qTranslation?.imageUrl && (
                    <img
                      src={qTranslation.imageUrl}
                      alt={`Question ${item.displayOrder}`}
                      className="max-h-64 max-w-full rounded-lg border border-slate-200 bg-white object-contain p-1"
                    />
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div
                      className={`rounded-lg border p-3 text-xs ${
                        item.isCorrect === true
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : item.isCorrect === false
                            ? 'border-red-200 bg-red-50 text-red-900'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      <div className="font-semibold uppercase tracking-wide opacity-75">
                        Your Answer
                      </div>
                      <div className="mt-1 space-y-1.5 text-sm font-medium">
                        {selectedOpt ? (
                          <>
                            {getOptionText(selectedOpt) !== '(Image option)' && (
                              <div>
                                {OPTION_LABELS[selectedOptIdx]}. {getOptionText(selectedOpt)}
                              </div>
                            )}
                            {getOptionImage(selectedOpt) && (
                              <img
                                src={getOptionImage(selectedOpt)!}
                                alt={`Your option ${OPTION_LABELS[selectedOptIdx]}`}
                                className="max-h-24 max-w-full rounded border border-slate-200 bg-white object-contain p-0.5"
                              />
                            )}
                          </>
                        ) : (
                          t('examSession.notAnswered')
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                      <div className="font-semibold uppercase tracking-wide opacity-75">
                        Correct Answer
                      </div>
                      <div className="mt-1 space-y-1.5 text-sm font-medium">
                        {correctOpt ? (
                          <>
                            {getOptionText(correctOpt) !== '(Image option)' && (
                              <div>
                                {OPTION_LABELS[correctOptIdx]}. {getOptionText(correctOpt)}
                              </div>
                            )}
                            {getOptionImage(correctOpt) && (
                              <img
                                src={getOptionImage(correctOpt)!}
                                alt={`Correct option ${OPTION_LABELS[correctOptIdx]}`}
                                className="max-h-24 max-w-full rounded border border-emerald-200 bg-white object-contain p-0.5"
                              />
                            )}
                          </>
                        ) : (
                          '—'
                        )}
                      </div>
                    </div>
                  </div>

                  {qTranslation?.explanation && (
                    <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 text-xs text-indigo-900">
                      <span className="font-semibold">Explanation: </span>
                      {qTranslation.explanation}
                    </div>
                  )}
                </div>
              );
            })}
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
      </section>
    </div>
  );
}
