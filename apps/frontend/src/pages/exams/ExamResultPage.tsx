import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { attemptsService } from '../../services/attempts.service';
import { LanguageSelector } from '../../components/LanguageSelector';

export function ExamResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { t, i18n } = useTranslation();

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';

  const { data: result, isLoading, isError } = useQuery({
    queryKey: ['exam-result', attemptId],
    queryFn: () => attemptsService.getResult(attemptId!),
    enabled: Boolean(attemptId),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">
        {t('common.loading')}
      </div>
    );
  }

  if (isError || !result) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {t('errors.generic')}
        </div>
      </div>
    );
  }

  const title =
    result.examPaper.translations.find((tr) => tr.languageCode === lang)?.title ??
    result.examPaper.translations[0]?.title ??
    result.examPaper.slug;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              {t('examSession.resultTitle')}
            </p>
            <h1 className="truncate text-lg font-bold text-slate-900">{title}</h1>
          </div>
          <LanguageSelector id="result-language-selector" />
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 p-6">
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

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => window.close()}
            className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {t('examSession.closeWindow')}
          </button>
        </div>
      </main>
    </div>
  );
}
