import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import { attemptsService } from '../../services/attempts.service';
import { LanguageSelector } from '../../components/LanguageSelector';

export function ExamRulesPage() {
  const { examPaperId } = useParams<{ examPaperId: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [agreed, setAgreed] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';

  const { data: exam, isLoading } = useQuery({
    queryKey: ['exam-rules', examPaperId],
    queryFn: () => attemptsService.getExamRules(examPaperId!),
    enabled: Boolean(examPaperId),
  });

  const handleLaunch = async () => {
    if (!examPaperId || !agreed) return;
    setLaunching(true);
    setError(null);
    try {
      const { attemptId } = await attemptsService.startAttempt(examPaperId);
      navigate(`/exam-session/attempt/${attemptId}`, { replace: true });
    } catch (err) {
      if (err instanceof AxiosError) {
        setError(
          (err.response?.data as { message?: string } | undefined)?.message ??
            t('errors.generic')
        );
      } else {
        setError(t('errors.generic'));
      }
    } finally {
      setLaunching(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">
        {t('common.loading')}
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          Exam paper not found or not published.
        </div>
      </div>
    );
  }

  const tr =
    exam.translations.find((item) => item.languageCode === lang) ?? exam.translations[0];
  const hasOngoing = Boolean(exam.ongoingAttempt);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Minimal Exam Window Header */}
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              {t('examSession.rulesTitle')}
            </p>
            <h1 className="truncate text-lg font-bold text-slate-900">
              {tr?.title ?? exam.slug}
            </h1>
          </div>
          <LanguageSelector id="rules-language-selector" />
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 p-6">
        {/* Exam Summary Cards */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs">
            <div className="text-2xl font-bold text-slate-900">{exam.durationMinutes}</div>
            <div className="mt-1 text-xs text-slate-500">{t('exams.durationMinutes')}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs">
            <div className="text-2xl font-bold text-slate-900">{exam.questionCount}</div>
            <div className="mt-1 text-xs text-slate-500">{t('exams.questions')}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs">
            <div className="text-2xl font-bold text-slate-900">{exam.totalMarks}</div>
            <div className="mt-1 text-xs text-slate-500">{t('exams.totalMarks')}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs">
            <div className="text-2xl font-bold text-slate-900">{exam.passingMarks}</div>
            <div className="mt-1 text-xs text-slate-500">{t('exams.passingMarks')}</div>
          </div>
        </div>

        {/* Description & Instructions */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
          {tr?.description && (
            <div>
              <h2 className="text-sm font-bold text-slate-900">{t('examSession.description')}</h2>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {tr.description}
              </p>
            </div>
          )}

          {tr?.instructions && (
            <div>
              <h2 className="text-sm font-bold text-slate-900">{t('examSession.instructions')}</h2>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {tr.instructions}
              </p>
            </div>
          )}

          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {t('examSession.generalRulesTitle')}
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              <li>{t('examSession.rule1')}</li>
              <li>{t('examSession.rule2')}</li>
              <li>{t('examSession.rule3')}</li>
              <li>{t('examSession.rule4')}</li>
              <li>
                {t('examSession.marksLabel', { marks: exam.marksPerQuestion })} per correct answer
              </li>
              <li>
                {exam.negativeMarking && exam.negativeMarks > 0
                  ? `${t('examSession.negativeMarkingYes')} (${t('examSession.negMarksLabel', { marks: exam.negativeMarks })})`
                  : t('examSession.negativeMarkingNo')}
              </li>
            </ul>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Agreement & Launch Button */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>{t('examSession.agreeCheckbox')}</span>
          </label>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => window.close()}
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('examSession.closeWindow')}
            </button>
            <button
              type="button"
              disabled={!agreed || launching}
              onClick={handleLaunch}
              className={`rounded-lg px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                hasOngoing
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {launching
                ? t('common.loading')
                : hasOngoing
                  ? t('examSession.resumeExam')
                  : t('examSession.launchExam')}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
