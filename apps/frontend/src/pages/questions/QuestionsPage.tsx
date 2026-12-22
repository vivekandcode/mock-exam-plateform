import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { QuestionDto } from '@mock-exam/shared-types';
import { questionsService } from '../../services/questions.service';
import { QuestionFormModal } from '../../components/QuestionFormModal';
import { ExcelImportModal } from '../../components/ExcelImportModal';
import { Pagination } from '../../components/Pagination';
import { useAuth } from '../../store/AuthContext';

export function QuestionsPage() {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [showFormModal, setShowFormModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionDto | null>(null);

  const canCreate = hasPermission('questions:create');
  const canUpdate = hasPermission('questions:update');
  const canDelete = hasPermission('questions:delete');
  const canImport = hasPermission('imports:execute');

  const { data, isLoading } = useQuery({
    queryKey: ['questions', search, difficulty, page, limit],
    queryFn: () =>
      questionsService.listQuestions({
        search: search || undefined,
        difficulty: difficulty || undefined,
        page,
        limit,
      }),
  });

  const questions = data?.items ?? [];
  const pagination = data?.pagination;

  const deleteMutation = useMutation({
    mutationFn: (id: string) => questionsService.deleteQuestion(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['questions'] });
    },
  });

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('questions.title')}</h1>
          <p className="text-sm text-slate-600">{t('questions.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canImport && (
            <>
              <Link
                to="/questions/import-pdf"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('pdfImport.button')}
              </Link>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {t('exams.importExcel')}
              </button>
            </>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingQuestion(null);
                setShowFormModal(true);
              }}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              + {t('questions.createNew')}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('common.search')}
          className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <select
          value={difficulty}
          onChange={(e) => {
            setDifficulty(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All difficulties</option>
          <option value="EASY">EASY</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="HARD">HARD</option>
        </select>
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <p className="text-sm text-slate-500">{t('common.loading')}</p>
        ) : questions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            {t('questions.noQuestions')}
          </div>
        ) : (
          questions.map((q) => {
            const qTr =
              q.translations.find((tr) => tr.languageCode === lang) ?? q.translations[0];
            const text = qTr?.questionText ?? '';
            const qImage = qTr?.imageUrl ?? q.imageUrl ?? null;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {q.difficulty}
                      </span>
                      {q.subject && <span>{q.subject}</span>}
                      {q.topic && <span>/ {q.topic}</span>}
                    </div>
                    {text && text !== '(Image question)' && (
                      <p className="mt-2 text-sm font-medium text-slate-900">{text}</p>
                    )}
                    {qImage && (
                      <img
                        src={qImage}
                        alt="Question"
                        className="mt-2 max-h-48 max-w-full rounded-lg border border-slate-200 bg-white object-contain p-1"
                      />
                    )}
                    <ul className="mt-3 grid grid-cols-1 gap-1.5 text-xs text-slate-600 sm:grid-cols-2">
                      {q.options.map((opt, idx) => {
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
                    {canUpdate && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQuestion(q);
                          setShowFormModal(true);
                        }}
                        className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {t('common.edit')}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this question?')) {
                            deleteMutation.mutate(q.id);
                          }
                        }}
                        className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        {t('common.delete')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {pagination && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
          />
        </div>
      )}

      <QuestionFormModal
        open={showFormModal}
        onClose={() => setShowFormModal(false)}
        initialQuestion={editingQuestion}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['questions'] });
        }}
      />

      <ExcelImportModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImported={() => {
          void queryClient.invalidateQueries({ queryKey: ['questions'] });
        }}
      />
    </div>
  );
}
