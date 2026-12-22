import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import type { AttemptAnswerDto, ExamAttemptSessionDto } from '@mock-exam/shared-types';
import { attemptsService } from '../../services/attempts.service';
import { LanguageSelector } from '../../components/LanguageSelector';

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

export function LiveExamPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [session, setSession] = useState<ExamAttemptSessionDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersMap, setAnswersMap] = useState<Record<string, AttemptAnswerDto>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [autoSubmitting, setAutoSubmitting] = useState(false);

  const serverOffsetMsRef = useRef<number>(0);
  const autoSubmitTriggeredRef = useRef<boolean>(false);

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';
  const [questionLang, setQuestionLang] = useState<'en' | 'gu'>(lang);

  const redirectToResult = useCallback(
    (targetAttemptId: string) => {
      const resultPath = `/my-exams/attempts/${targetAttemptId}/result`;
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.location.href = `${window.location.origin}${resultPath}`;
          window.opener.focus();
          window.close();
          return;
        }
      } catch {
        // Fallback to in-window navigation if opener cannot be accessed
      }
      navigate(resultPath, { replace: true });
    },
    [navigate]
  );

  const handleFinalizeSubmit = useCallback(
    async (isAuto = false) => {
      if (!attemptId) return;
      if (isAuto) {
        if (autoSubmitTriggeredRef.current) return;
        autoSubmitTriggeredRef.current = true;
        setAutoSubmitting(true);
      } else {
        setSubmitting(true);
      }

      try {
        await attemptsService.submitAttempt(attemptId);
        redirectToResult(attemptId);
      } catch (err) {
        if (err instanceof AxiosError && err.response?.status === 409) {
          redirectToResult(attemptId);
          return;
        }
        setError(t('errors.generic'));
        setSubmitting(false);
        setAutoSubmitting(false);
      }
    },
    [attemptId, redirectToResult, t]
  );

  useEffect(() => {
    let active = true;
    if (!attemptId) return;

    async function load() {
      try {
        const data = await attemptsService.getAttemptSession(attemptId!);
        if (!active) return;

        // If already submitted or expired, redirect straight to result page
        if (data.status !== 'IN_PROGRESS') {
          redirectToResult(data.id);
          return;
        }

        const serverNowMs = new Date(data.serverNow).getTime();
        const clientNowMs = Date.now();
        serverOffsetMsRef.current = serverNowMs - clientNowMs;

        const expiresMs = new Date(data.expiresAt).getTime();
        const diffSec = Math.max(0, Math.floor((expiresMs - serverNowMs) / 1000));

        const map: Record<string, AttemptAnswerDto> = {};
        for (const ans of data.answers) {
          map[ans.questionId] = ans;
        }

        setSession(data);
        setAnswersMap(map);
        setRemainingSeconds(diffSec);

        if (diffSec <= 0) {
          void handleFinalizeSubmit(true);
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof AxiosError) {
          setError(
            (err.response?.data as { message?: string } | undefined)?.message ??
              t('errors.generic')
          );
        } else {
          setError(t('errors.generic'));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [attemptId, handleFinalizeSubmit, redirectToResult, t]);

  // Server-synchronized countdown timer
  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS') return;

    const expiresMs = new Date(session.expiresAt).getTime();

    const interval = window.setInterval(() => {
      const approxServerNow = Date.now() + serverOffsetMsRef.current;
      const diffSec = Math.max(0, Math.floor((expiresMs - approxServerNow) / 1000));
      setRemainingSeconds(diffSec);

      if (diffSec <= 0) {
        window.clearInterval(interval);
        void handleFinalizeSubmit(true);
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [session, handleFinalizeSubmit]);

  const currentQuestion = session?.questions[currentIndex];
  const currentAnswer = currentQuestion ? answersMap[currentQuestion.questionId] : undefined;

  const stats = useMemo(() => {
    if (!session) {
      return { answered: 0, marked: 0, answeredAndMarked: 0, notAnswered: 0 };
    }
    let answered = 0;
    let marked = 0;
    let answeredAndMarked = 0;

    for (const q of session.questions) {
      const ans = answersMap[q.questionId];
      const hasOption = Boolean(ans?.selectedOptionId);
      const isMarked = Boolean(ans?.isMarkedReview);

      if (hasOption && isMarked) answeredAndMarked++;
      else if (hasOption) answered++;
      else if (isMarked) marked++;
    }

    const notAnswered = session.questions.length - answered - answeredAndMarked - marked;
    return { answered, marked, answeredAndMarked, notAnswered };
  }, [session, answersMap]);

  const persistAnswer = async (
    questionId: string,
    update: { selectedOptionId?: string | null; isMarkedReview?: boolean }
  ) => {
    if (!attemptId || submitting || autoSubmitting) return;

    // Optimistic local state update
    setAnswersMap((prev) => {
      const existing = prev[questionId] ?? {
        questionId,
        selectedOptionId: null,
        isMarkedReview: false,
        answeredAt: null,
      };
      return {
        ...prev,
        [questionId]: {
          ...existing,
          ...(update.selectedOptionId !== undefined
            ? {
                selectedOptionId: update.selectedOptionId,
                answeredAt: update.selectedOptionId ? new Date().toISOString() : null,
              }
            : {}),
          ...(update.isMarkedReview !== undefined
            ? { isMarkedReview: update.isMarkedReview }
            : {}),
        },
      };
    });

    try {
      await attemptsService.saveAnswer(attemptId, {
        questionId,
        ...update,
      });
    } catch (err) {
      if (err instanceof AxiosError && err.response?.status === 409) {
        // Attempt expired or locked on server — immediately redirect to result
        navigate(`/exam-session/attempt/${attemptId}/result`, { replace: true });
      }
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">
        {t('common.loading')}
      </div>
    );
  }

  if (error || !session || !currentQuestion) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error ?? 'Exam session unavailable.'}
        </div>
      </div>
    );
  }

  const examTitle =
    session.examPaper.translations.find((tr) => tr.languageCode === lang)?.title ??
    session.examPaper.translations[0]?.title ??
    session.examPaper.slug;

  const availableQuestionLangs = currentQuestion.translations
    .filter((tr) => tr.questionText.trim().length > 0)
    .map((tr) => tr.languageCode);

  const effectiveQuestionLang = availableQuestionLangs.includes(questionLang)
    ? questionLang
    : (availableQuestionLangs[0] ?? lang);

  const qTranslation =
    currentQuestion.translations.find((tr) => tr.languageCode === effectiveQuestionLang) ??
    currentQuestion.translations[0];
  const qText = qTranslation?.questionText ?? '';
  const qImageUrl = qTranslation?.imageUrl ?? currentQuestion.imageUrl ?? null;

  const isLowTime = remainingSeconds <= 300; // last 5 minutes
  const isLocked = submitting || autoSubmitting;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3 shadow-xs lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-slate-900">{examTitle}</h1>
            {(currentQuestion.subject || currentQuestion.topic) && (
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                {currentQuestion.subject && (
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                    {currentQuestion.subject}
                  </span>
                )}
                {currentQuestion.topic && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                    {currentQuestion.topic}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`rounded-lg px-3 py-1.5 font-mono text-sm font-bold ${
                isLowTime
                  ? 'bg-red-100 text-red-700 animate-pulse'
                  : 'bg-indigo-50 text-indigo-700'
              }`}
            >
              {t('exams.timeRemaining')}: {formatTime(remainingSeconds)}
            </div>
            <LanguageSelector
              id="live-exam-language-selector"
              allowedLanguages={availableQuestionLangs}
              valueOverride={effectiveQuestionLang}
              onChange={(next) => setQuestionLang(next === 'gu' ? 'gu' : 'en')}
            />
            <button
              type="button"
              disabled={isLocked}
              onClick={() => setShowSubmitModal(true)}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {t('exams.submitExam')}
            </button>
          </div>
        </div>
      </header>

      {autoSubmitting && (
        <div className="bg-red-600 px-4 py-2 text-center text-sm font-semibold text-white">
          {t('examSession.autoSubmitting')}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 p-4 lg:grid-cols-[1fr_320px] lg:p-6">
        {/* Question Card */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <span className="text-sm font-bold text-indigo-700">
                {t('examSession.questionNumber', {
                  number: currentIndex + 1,
                  total: session.questions.length,
                })}
              </span>
              <div className="flex gap-2 text-xs">
                <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                  {t('examSession.marksLabel', { marks: currentQuestion.marks })}
                </span>
                {session.examPaper.negativeMarking && currentQuestion.negativeMarks > 0 && (
                  <span className="rounded bg-red-50 px-2 py-0.5 font-semibold text-red-700">
                    {t('examSession.negMarksLabel', { marks: currentQuestion.negativeMarks })}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 space-y-3 text-base font-medium leading-relaxed text-slate-900">
              {qText && qText !== '(Image question)' && <div>{qText}</div>}
              {qImageUrl && (
                <img
                  src={qImageUrl}
                  alt="Question"
                  className="max-h-80 max-w-full rounded-lg border border-slate-200 bg-white object-contain p-1"
                />
              )}
            </div>

            {/* Options */}
            <div className="mt-6 space-y-3">
              {currentQuestion.options.map((opt, idx) => {
                const optTranslation =
                  opt.translations.find((tr) => tr.languageCode === effectiveQuestionLang) ??
                  opt.translations[0];
                const optText = optTranslation?.optionText ?? '';
                const optImageUrl = optTranslation?.imageUrl ?? null;
                const isSelected = currentAnswer?.selectedOptionId === opt.id;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      void persistAnswer(currentQuestion.questionId, {
                        selectedOptionId: opt.id,
                      })
                    }
                    className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left text-sm transition-colors disabled:opacity-60 ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 text-slate-600'
                      }`}
                    >
                      {OPTION_LABELS[idx] ?? idx + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                      {optText && optText !== '(Image option)' && <div>{optText}</div>}
                      {optImageUrl && (
                        <img
                          src={optImageUrl}
                          alt={`Option ${OPTION_LABELS[idx] ?? idx + 1}`}
                          className="max-h-32 max-w-full rounded border border-slate-200 bg-white object-contain p-0.5"
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Bar */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isLocked}
                onClick={() =>
                  void persistAnswer(currentQuestion.questionId, {
                    isMarkedReview: !currentAnswer?.isMarkedReview,
                  })
                }
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  currentAnswer?.isMarkedReview
                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {currentAnswer?.isMarkedReview
                  ? t('examSession.unmarkReview')
                  : t('examSession.markForReview')}
              </button>
              <button
                type="button"
                disabled={isLocked || !currentAnswer?.selectedOptionId}
                onClick={() =>
                  void persistAnswer(currentQuestion.questionId, {
                    selectedOptionId: null,
                  })
                }
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {t('examSession.clearResponse')}
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={isLocked || currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {t('examSession.previous')}
              </button>
              <button
                type="button"
                disabled={isLocked || currentIndex >= session.questions.length - 1}
                onClick={() =>
                  setCurrentIndex((i) => Math.min(session.questions.length - 1, i + 1))
                }
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {t('examSession.saveAndNext')}
              </button>
            </div>
          </div>
        </section>

        {/* Right Question Palette */}
        <aside className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:sticky lg:top-[73px] lg:h-[calc(100vh-105px)]">
          <div className="shrink-0 space-y-4 pb-4">
            <h2 className="text-sm font-bold text-slate-900">{t('examSession.questionPalette')}</h2>

            {/* Legend */}
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded bg-emerald-500" />
                <span>
                  {t('examSession.answered')} ({stats.answered})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded bg-slate-200" />
                <span>
                  {t('examSession.notAnswered')} ({stats.notAnswered})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded bg-amber-400" />
                <span>
                  {t('examSession.markedReview')} ({stats.marked})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded bg-purple-600" />
                <span>
                  {t('examSession.answeredAndMarked')} ({stats.answeredAndMarked})
                </span>
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
            <div className="grid grid-cols-5 gap-2">
              {session.questions.map((q, idx) => {
                const ans = answersMap[q.questionId];
                const hasOpt = Boolean(ans?.selectedOptionId);
                const isMarked = Boolean(ans?.isMarkedReview);
                const isCurrent = idx === currentIndex;

                let colorClass = 'bg-slate-100 text-slate-700 hover:bg-slate-200';
                if (hasOpt && isMarked) colorClass = 'bg-purple-600 text-white';
                else if (hasOpt) colorClass = 'bg-emerald-500 text-white';
                else if (isMarked) colorClass = 'bg-amber-400 text-slate-900';

                return (
                  <button
                    key={q.questionId}
                    type="button"
                    disabled={isLocked}
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-9 rounded-lg text-xs font-bold transition-all ${colorClass} ${
                      isCurrent ? 'ring-2 ring-indigo-600 ring-offset-1' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {t('examSession.submitConfirmTitle')}
            </h2>
            <p className="text-sm text-slate-600">{t('examSession.submitConfirmBody')}</p>

            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4 text-xs">
              <div>
                <span className="text-slate-500">{t('examSession.answered')}:</span>{' '}
                <strong className="text-emerald-700">
                  {stats.answered + stats.answeredAndMarked}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">{t('examSession.notAnswered')}:</span>{' '}
                <strong className="text-slate-800">{stats.notAnswered + stats.marked}</strong>
              </div>
              <div>
                <span className="text-slate-500">{t('examSession.markedReview')}:</span>{' '}
                <strong className="text-amber-700">
                  {stats.marked + stats.answeredAndMarked}
                </strong>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowSubmitModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalizeSubmit(false)}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? t('examSession.submitting') : t('examSession.confirmSubmit')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
