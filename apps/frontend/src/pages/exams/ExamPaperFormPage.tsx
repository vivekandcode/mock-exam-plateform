import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import type { ExamStatus, QuestionDto } from '@mock-exam/shared-types';
import { examsService } from '../../services/exams.service';
import { QuestionFormModal } from '../../components/QuestionFormModal';
import { SelectQuestionsModal } from '../../components/SelectQuestionsModal';
import { ExcelImportModal } from '../../components/ExcelImportModal';
import { Pagination } from '../../components/Pagination';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../store/AuthContext';

interface ExamPaperFormPageProps {
  mode?: 'create' | 'edit' | 'view';
}

export function ExamPaperFormPage({ mode }: ExamPaperFormPageProps) {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const isViewMode = mode === 'view' && isEditing;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t, i18n } = useTranslation();
  const { user, hasPermission } = useAuth();

  const canCreateQuestion = hasPermission('questions:create');
  const canImport = hasPermission('imports:execute');
  const canUpdateGlobal = hasPermission('exams:update');
  const canUpdateOwn = hasPermission('exams:update_own');
  const canPublishGlobally = isEditing
    ? hasPermission('exams:update')
    : hasPermission('exams:create');

  const [slug, setSlug] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [totalMarks, setTotalMarks] = useState('100');
  const [passingMarks, setPassingMarks] = useState('35');
  const [marksPerQuestion, setMarksPerQuestion] = useState('1');
  const [negativeMarking, setNegativeMarking] = useState(false);
  const [negativeMarks, setNegativeMarks] = useState('0');
  const [status, setStatus] = useState<ExamStatus>('DRAFT');

  const [titleEn, setTitleEn] = useState('');
  const [titleGu, setTitleGu] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionGu, setDescriptionGu] = useState('');
  const [instructionsEn, setInstructionsEn] = useState('');
  const [instructionsGu, setInstructionsGu] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showSelectModal, setShowSelectModal] = useState(false);
  const [showCreateQuestionModal, setShowCreateQuestionModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionDto | null>(null);
  const [questionsPage, setQuestionsPage] = useState(1);
  const [questionsLimit, setQuestionsLimit] = useState(10);
  const [showAnswers, setShowAnswers] = useState(false);
  const [revealedAnswerIds, setRevealedAnswerIds] = useState<Set<string>>(() => new Set());

  const toggleQuestionAnswer = (questionId: string) => {
    setRevealedAnswerIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) {
        next.delete(questionId);
      } else {
        next.add(questionId);
      }
      return next;
    });
  };

  const { data: exam, isLoading } = useQuery({
    queryKey: ['exam', id],
    queryFn: () => examsService.getExam(id!),
    enabled: isEditing,
  });

  const { data: questionsData, isLoading: questionsLoading } = useQuery({
    queryKey: ['exam-questions', id, questionsPage, questionsLimit],
    queryFn: () =>
      examsService.listExamQuestions(id!, {
        page: questionsPage,
        limit: questionsLimit,
      }),
    enabled: isEditing,
  });

  useEffect(() => {
    if (!exam) return;
    const enT = exam.translations.find((tr) => tr.languageCode === 'en');
    const guT = exam.translations.find((tr) => tr.languageCode === 'gu');
    setSlug(exam.slug);
    setDurationMinutes(String(exam.durationMinutes));
    setTotalMarks(String(exam.totalMarks));
    setPassingMarks(String(exam.passingMarks));
    setMarksPerQuestion(String(exam.marksPerQuestion));
    setNegativeMarking(exam.negativeMarking);
    setNegativeMarks(String(exam.negativeMarks));
    setStatus(exam.status);
    setTitleEn(enT?.title ?? '');
    setTitleGu(guT?.title ?? '');
    setDescriptionEn(enT?.description ?? '');
    setDescriptionGu(guT?.description ?? '');
    setInstructionsEn(enT?.instructions ?? '');
    setInstructionsGu(guT?.instructions ?? '');
  }, [exam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!titleEn.trim() && !titleGu.trim()) {
      setError('Please provide the exam title in at least one language (English or Gujarati).');
      return;
    }

    setSaving(true);

    try {
      const payload = {
        slug: slug.trim(),
        durationMinutes: Number(durationMinutes),
        totalMarks: Number(totalMarks),
        passingMarks: Number(passingMarks),
        marksPerQuestion: Number(marksPerQuestion),
        negativeMarking,
        negativeMarks: negativeMarking ? Number(negativeMarks) : 0,
        status,
        translations: {
          en: {
            title: titleEn.trim(),
            description: descriptionEn.trim() || null,
            instructions: instructionsEn.trim() || null,
          },
          gu: {
            title: titleGu.trim(),
            description: descriptionGu.trim() || null,
            instructions: instructionsGu.trim() || null,
          },
        },
      };

      if (isEditing && id) {
        await examsService.updateExam(id, payload);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['exam', id] }),
          queryClient.invalidateQueries({ queryKey: ['exams'] }),
          queryClient.invalidateQueries({ queryKey: ['available-exams'] }),
          queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
          queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        ]);
        setSuccess('Exam paper saved successfully.');
      } else {
        const created = await examsService.createExam(payload);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['exams'] }),
          queryClient.invalidateQueries({ queryKey: ['available-exams'] }),
          queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
          queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        ]);
        navigate(`/exams/${created.id}/edit`, { replace: true });
      }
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
      setSaving(false);
    }
  };

  const handleAssignQuestions = async (questionIds: string[]) => {
    if (!id) return;
    await examsService.assignQuestions(id, {
      questions: questionIds.map((questionId) => ({ questionId })),
    });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['exam', id] }),
      queryClient.invalidateQueries({ queryKey: ['exam-questions', id] }),
      queryClient.invalidateQueries({ queryKey: ['exams'] }),
      queryClient.invalidateQueries({ queryKey: ['available-exams'] }),
    ]);
  };

  const handleRemoveQuestion = async (questionId: string) => {
    if (!id) return;
    await examsService.removeQuestion(id, questionId);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['exam', id] }),
      queryClient.invalidateQueries({ queryKey: ['exam-questions', id] }),
      queryClient.invalidateQueries({ queryKey: ['exams'] }),
      queryClient.invalidateQueries({ queryKey: ['available-exams'] }),
    ]);
  };

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';
  const assignedQuestions = questionsData?.items ?? [];
  const questionsPagination = questionsData?.pagination;
  const totalAssignedCount = questionsPagination?.total ?? exam?.questionCount ?? 0;

  if (isEditing && isLoading) {
    return <p className="text-sm text-slate-500">{t('common.loading')}</p>;
  }

  const isOwner = Boolean(user && exam?.createdBy && exam.createdBy === user.id);
  const canEditCurrentExam = canUpdateGlobal || (canUpdateOwn && isOwner);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/exams" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
            ← {t('common.back')}
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {isViewMode
              ? t('exams.viewExam')
              : isEditing
                ? t('exams.editExam')
                : t('exams.createNew')}
          </h1>
        </div>
        {isViewMode && canEditCurrentExam && id ? (
          <Link
            to={`/exams/${id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Icon name="edit" size={14} />
            {t('common.edit')}
          </Link>
        ) : null}
      </div>

      {isViewMode ? (
        <div className="space-y-6">
          {/* Card 1: Exam Overview & Marking Scheme */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs text-slate-500">{slug}</p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {titleEn || titleGu || slug}
                </h2>
              </div>
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                  status === 'PUBLISHED'
                    ? 'bg-emerald-50 text-emerald-700'
                    : status === 'SELF_PUBLISHED'
                      ? 'bg-indigo-50 text-indigo-700'
                      : status === 'ARCHIVED'
                        ? 'bg-slate-100 text-slate-600'
                        : 'bg-amber-50 text-amber-700'
                }`}
              >
                {t(`exams.status_${status}`)}
              </span>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {t('exams.duration')}
                </dt>
                <dd className="mt-1 text-base font-bold text-slate-900">{durationMinutes} min</dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {t('exams.totalMarks')}
                </dt>
                <dd className="mt-1 text-base font-bold text-slate-900">{totalMarks}</dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {t('exams.passingMarks')}
                </dt>
                <dd className="mt-1 text-base font-bold text-slate-900">{passingMarks}</dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {t('exams.marksPerQuestion')}
                </dt>
                <dd className="mt-1 text-base font-bold text-slate-900">+{marksPerQuestion}</dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {t('exams.negativeMarksPerQuestion')}
                </dt>
                <dd className="mt-1 text-base font-bold text-slate-900">
                  {negativeMarking && Number(negativeMarks) > 0 ? `-${negativeMarks}` : '0'}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {t('exams.questions')}
                </dt>
                <dd className="mt-1 text-base font-bold text-slate-900">{totalAssignedCount}</dd>
              </div>
            </dl>
          </div>

          {/* Card 2: Bilingual Exam Details */}
          {descriptionEn || instructionsEn || descriptionGu || instructionsGu ? (
            <div
              className={`grid grid-cols-1 gap-6 ${
                (descriptionEn || instructionsEn) && (descriptionGu || instructionsGu)
                  ? 'md:grid-cols-2'
                  : ''
              }`}
            >
              {descriptionEn || instructionsEn ? (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                  <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    English
                  </span>
                  {titleEn ? (
                    <h3 className="text-base font-bold text-slate-900">{titleEn}</h3>
                  ) : null}
                  {descriptionEn ? (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {t('examSession.description')}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                        {descriptionEn}
                      </p>
                    </div>
                  ) : null}
                  {instructionsEn ? (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {t('examSession.instructions')}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                        {instructionsEn}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {descriptionGu || instructionsGu ? (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                  <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    ગુજરાતી
                  </span>
                  {titleGu ? (
                    <h3 className="text-base font-bold text-slate-900">{titleGu}</h3>
                  ) : null}
                  {descriptionGu ? (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {t('examSession.description')}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                        {descriptionGu}
                      </p>
                    </div>
                  ) : null}
                  {instructionsGu ? (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {t('examSession.instructions')}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                        {instructionsGu}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}

        <div className="space-y-6">

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700">
              {t('exams.slug')} *
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
              required
              placeholder="gpsc-mock-1"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">{t('exams.slugHint')}</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {t('exams.durationMinutes')} *
            </label>
            <input
              type="number"
              min="1"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              required
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {t('exams.totalMarks')} *
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={totalMarks}
              onChange={(e) => setTotalMarks(e.target.value)}
              required
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {t('exams.passingMarks')} *
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={passingMarks}
              onChange={(e) => setPassingMarks(e.target.value)}
              required
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-6">
          <Select
            label={t('exams.status')}
            value={status}
            disabled={isViewMode}
            onChange={(e) => setStatus(e.target.value as ExamStatus)}
            wrapperClassName="w-48"
            options={[
              { value: 'DRAFT', label: t('exams.status_DRAFT') },
              { value: 'SELF_PUBLISHED', label: t('exams.status_SELF_PUBLISHED') },
              ...(canPublishGlobally || status === 'PUBLISHED'
                ? [{ value: 'PUBLISHED', label: t('exams.status_PUBLISHED') }]
                : []),
              { value: 'ARCHIVED', label: t('exams.status_ARCHIVED') },
            ]}
          />

          <div className="w-40">
            <label className="block text-xs font-medium text-slate-700">
              {t('exams.marksPerQuestion')} *
            </label>
            <input
              type="number"
              min="0"
              step="0.25"
              value={marksPerQuestion}
              onChange={(e) => setMarksPerQuestion(e.target.value)}
              required
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <label className="mb-2 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={negativeMarking}
              onChange={(e) => setNegativeMarking(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            {t('exams.negativeMarking')}
          </label>

          {negativeMarking && (
            <div className="w-44">
              <label className="block text-xs font-medium text-slate-700">
                {t('exams.negativeMarksPerQuestion')} *
              </label>
              <input
                type="number"
                min="0"
                step="0.05"
                value={negativeMarks}
                onChange={(e) => setNegativeMarks(e.target.value)}
                required
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Bilingual Exam Details */}
        <div className="border-t border-slate-200 pt-6">
          <p className="mb-4 text-xs text-slate-500">
            Provide details in at least one language (English or Gujarati).
          </p>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-indigo-700">English</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('exams.titleEn')}
              </label>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('exams.descriptionEn')}
              </label>
              <textarea
                rows={3}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('exams.instructionsEn')}
              </label>
              <textarea
                rows={3}
                value={instructionsEn}
                onChange={(e) => setInstructionsEn(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-indigo-700">ગુજરાતી</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('exams.titleGu')}
              </label>
              <input
                type="text"
                value={titleGu}
                onChange={(e) => setTitleGu(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('exams.descriptionGu')}
              </label>
              <textarea
                rows={3}
                value={descriptionGu}
                onChange={(e) => setDescriptionGu(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('exams.instructionsGu')}
              </label>
              <textarea
                rows={3}
                value={instructionsGu}
                onChange={(e) => setInstructionsGu(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          </div>
        </div>

        </div>

        <div className="flex justify-end border-t border-slate-200 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? t('common.loading') : t('common.save')}
          </button>
        </div>
      </form>
      )}

      {/* Questions Assignment Section */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold text-slate-900">
              {t('exams.assignedQuestions')} ({totalAssignedCount})
            </h2>

            {isEditing ? (
              <button
                type="button"
                role="switch"
                aria-checked={showAnswers}
                onClick={() => {
                  setShowAnswers((prev) => {
                    const next = !prev;
                    if (!next) {
                      setRevealedAnswerIds(new Set());
                    }
                    return next;
                  });
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <span
                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                    showAnswers ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                      showAnswers ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                <span>{t('exams.showAllAnswers')}</span>
              </button>
            ) : null}
          </div>

          {isEditing && !isViewMode ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowSelectModal(true)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('exams.selectExisting')}
              </button>
              {canCreateQuestion && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingQuestion(null);
                    setShowCreateQuestionModal(true);
                  }}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  + {t('exams.createQuestion')}
                </button>
              )}
              {canImport && (
                <>
                  <Link
                    to={`/questions/import-pdf?examPaperId=${id}`}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {t('pdfImport.button')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    {t('exams.importExcel')}
                  </button>
                </>
              )}
            </div>
          ) : null}
        </div>

        {!isEditing ? (
          <p className="px-6 pb-6 text-sm text-slate-500">{t('exams.saveFirstHint')}</p>
        ) : questionsLoading ? (
          <p className="px-6 pb-6 text-sm text-slate-500">{t('common.loading')}</p>
        ) : assignedQuestions.length === 0 ? (
          <p className="px-6 pb-6 text-sm text-slate-500">{t('exams.noAssignedQuestions')}</p>
        ) : (
          <div className="space-y-3 px-6 pb-6">
            {assignedQuestions.map((item) => {
              const qTr =
                item.question.translations.find((tr) => tr.languageCode === lang) ??
                item.question.translations[0];
              const qText = qTr?.questionText ?? '';
              const qImage = qTr?.imageUrl ?? item.question.imageUrl ?? null;
              const isAnswerVisible = showAnswers || revealedAnswerIds.has(item.questionId);
              return (
                <div
                  key={item.questionId}
                  className="rounded-lg border border-slate-200 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">#{item.displayOrder}</span>
                      <span>{item.question.difficulty}</span>
                      {item.question.subject && <span>• {item.question.subject}</span>}
                      <span>• {marksPerQuestion} marks</span>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isAnswerVisible}
                        onClick={() => toggleQuestionAnswer(item.questionId)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium leading-none text-slate-700 transition-colors hover:bg-slate-50"
                      >
                        <span
                          className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors ${
                            isAnswerVisible ? 'bg-emerald-600' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white transition-transform ${
                              isAnswerVisible ? 'translate-x-3' : 'translate-x-0.5'
                            }`}
                          />
                        </span>
                        <span>{t('exams.showAnswer')}</span>
                      </button>

                      {!isViewMode ? (
                        <>
                          <Button
                            variant="secondary"
                            size="xs"
                            aria-label={t('common.edit')}
                            title={t('common.edit')}
                            onClick={() => {
                              setEditingQuestion(item.question);
                              setShowCreateQuestionModal(true);
                            }}
                          >
                            <Icon name="edit" size={14} />
                          </Button>
                          <Button
                            variant="danger-outline"
                            size="xs"
                            aria-label={t('exams.removeQuestion')}
                            title={t('exams.removeQuestion')}
                            onClick={() => handleRemoveQuestion(item.questionId)}
                          >
                            <Icon name="delete" size={14} />
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-2 min-w-0">
                    {qText && qText !== '(Image question)' && (
                      <p className="text-sm font-medium text-slate-900">{qText}</p>
                    )}
                    {qImage && (
                      <img
                        src={qImage}
                        alt={`Question ${item.displayOrder}`}
                        className="mt-2 max-h-48 max-w-full rounded-lg border border-slate-200 bg-white object-contain p-1"
                      />
                    )}
                    <ul className="mt-2 grid grid-cols-1 gap-1 text-xs text-slate-600 sm:grid-cols-2">
                      {item.question.options.map((opt, idx) => {
                        const optTr =
                          opt.translations.find((tr) => tr.languageCode === lang) ??
                          opt.translations[0];
                        const optText = optTr?.optionText ?? '';
                        const optImg = optTr?.imageUrl ?? opt.imageUrl ?? null;
                        const highlightCorrect = isAnswerVisible && opt.isCorrect;
                        return (
                          <li
                            key={opt.id}
                            className={`space-y-1 ${highlightCorrect ? 'font-semibold text-emerald-700' : ''}`}
                          >
                            <div>
                              {['A', 'B', 'C', 'D'][idx]}.{' '}
                              {optText !== '(Image option)' ? optText : ''}{' '}
                              {highlightCorrect ? `(${t('questions.correct')})` : ''}
                            </div>
                            {optImg && (
                              <img
                                src={optImg}
                                alt={`Option ${['A', 'B', 'C', 'D'][idx]}`}
                                className="max-h-20 max-w-full rounded border border-slate-200 bg-white object-contain p-0.5"
                              />
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {isEditing && questionsPagination && (
          <Pagination
            pagination={questionsPagination}
            onPageChange={setQuestionsPage}
            onLimitChange={(nextLimit) => {
              setQuestionsLimit(nextLimit);
              setQuestionsPage(1);
            }}
          />
        )}
      </div>

      <SelectQuestionsModal
        open={showSelectModal}
        onClose={() => setShowSelectModal(false)}
        examPaperId={id}
        onAssign={handleAssignQuestions}
      />

      <QuestionFormModal
        open={showCreateQuestionModal}
        onClose={() => setShowCreateQuestionModal(false)}
        examPaperId={id}
        initialQuestion={editingQuestion}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['exam', id] });
          void queryClient.invalidateQueries({ queryKey: ['exam-questions', id] });
          void queryClient.invalidateQueries({ queryKey: ['questions'] });
          void queryClient.invalidateQueries({ queryKey: ['exams'] });
          void queryClient.invalidateQueries({ queryKey: ['available-exams'] });
          void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
        }}
      />

      <ExcelImportModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        examPaperId={id}
        onImported={() => {
          void queryClient.invalidateQueries({ queryKey: ['exam', id] });
          void queryClient.invalidateQueries({ queryKey: ['exam-questions', id] });
          void queryClient.invalidateQueries({ queryKey: ['questions'] });
          void queryClient.invalidateQueries({ queryKey: ['exams'] });
          void queryClient.invalidateQueries({ queryKey: ['available-exams'] });
          void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
        }}
      />
    </div>
  );
}
