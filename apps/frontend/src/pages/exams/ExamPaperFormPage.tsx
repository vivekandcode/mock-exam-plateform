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
import { useAuth } from '../../store/AuthContext';

export function ExamPaperFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t, i18n } = useTranslation();
  const { hasPermission } = useAuth();

  const canCreateQuestion = hasPermission('questions:create');
  const canImport = hasPermission('imports:execute');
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
        await queryClient.invalidateQueries({ queryKey: ['exam', id] });
        await queryClient.invalidateQueries({ queryKey: ['exams'] });
        setSuccess('Exam paper saved successfully.');
      } else {
        const created = await examsService.createExam(payload);
        await queryClient.invalidateQueries({ queryKey: ['exams'] });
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
    await queryClient.invalidateQueries({ queryKey: ['exam', id] });
    await queryClient.invalidateQueries({ queryKey: ['exam-questions', id] });
  };

  const handleRemoveQuestion = async (questionId: string) => {
    if (!id) return;
    await examsService.removeQuestion(id, questionId);
    await queryClient.invalidateQueries({ queryKey: ['exam', id] });
    await queryClient.invalidateQueries({ queryKey: ['exam-questions', id] });
  };

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';
  const assignedQuestions = questionsData?.items ?? [];
  const questionsPagination = questionsData?.pagination;
  const totalAssignedCount = questionsPagination?.total ?? exam?.questionCount ?? 0;

  if (isEditing && isLoading) {
    return <p className="text-sm text-slate-500">{t('common.loading')}</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/exams" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
            ← {t('common.back')}
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {isEditing ? t('exams.editExam') : t('exams.createNew')}
          </h1>
        </div>
      </div>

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
          <div>
            <label className="block text-xs font-medium text-slate-700">{t('exams.status')}</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ExamStatus)}
              className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="DRAFT">DRAFT</option>
              <option value="SELF_PUBLISHED">SELF_PUBLISHED</option>
              {(canPublishGlobally || status === 'PUBLISHED') && (
                <option value="PUBLISHED">PUBLISHED</option>
              )}
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>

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

      {/* Questions Assignment Section */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-4">
          <h2 className="text-lg font-bold text-slate-900">
            {t('exams.assignedQuestions')} ({totalAssignedCount})
          </h2>

          {isEditing && (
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
          )}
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
              return (
                <div
                  key={item.questionId}
                  className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-slate-200 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">#{item.displayOrder}</span>
                      <span>{item.question.difficulty}</span>
                      {item.question.subject && <span>• {item.question.subject}</span>}
                      <span>• {marksPerQuestion} marks</span>
                    </div>
                    {qText && qText !== '(Image question)' && (
                      <p className="mt-1 text-sm font-medium text-slate-900">{qText}</p>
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
                        return (
                          <li
                            key={opt.id}
                            className={`space-y-1 ${opt.isCorrect ? 'font-semibold text-emerald-700' : ''}`}
                          >
                            <div>
                              {['A', 'B', 'C', 'D'][idx]}.{' '}
                              {optText !== '(Image option)' ? optText : ''}{' '}
                              {opt.isCorrect ? `(${t('questions.correct')})` : ''}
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

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingQuestion(item.question);
                        setShowCreateQuestionModal(true);
                      }}
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(item.questionId)}
                      className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      {t('exams.removeQuestion')}
                    </button>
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
        }}
      />
    </div>
  );
}
