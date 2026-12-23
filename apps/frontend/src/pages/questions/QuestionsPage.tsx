import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { QuestionDto } from '@mock-exam/shared-types';
import { questionsService } from '../../services/questions.service';
import { Pagination } from '../../components/Pagination';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Input } from '../../components/ui/Input';
import { PageLoader } from '../../components/ui/PageLoader';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../store/AuthContext';

const QuestionFormModal = lazy(() =>
  import('../../components/QuestionFormModal').then((m) => ({ default: m.QuestionFormModal }))
);
const ExcelImportModal = lazy(() =>
  import('../../components/ExcelImportModal').then((m) => ({ default: m.ExcelImportModal }))
);

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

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
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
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
          {canImport ? (
            <>
              <Link
                to="/questions/import-pdf"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('pdfImport.button')}
              </Link>
              <Button
                onClick={() => setShowImportModal(true)}
                className="bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500"
              >
                {t('exams.importExcel')}
              </Button>
            </>
          ) : null}
          {canCreate ? (
            <Button
              onClick={() => {
                setEditingQuestion(null);
                setShowFormModal(true);
              }}
            >
              + {t('questions.createNew')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('common.search')}
          wrapperClassName="w-full max-w-xs"
        />
        <Select
          value={difficulty}
          onChange={(e) => {
            setDifficulty(e.target.value);
            setPage(1);
          }}
          className="w-auto"
          options={[
            { value: '', label: 'All difficulties' },
            { value: 'EASY', label: 'EASY' },
            { value: 'MEDIUM', label: 'MEDIUM' },
            { value: 'HARD', label: 'HARD' },
          ]}
        />
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <PageLoader />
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      {q.difficulty}
                    </span>
                    {q.subject ? <span>{q.subject}</span> : null}
                    {q.topic ? <span>/ {q.topic}</span> : null}
                  </div>

                  <div className="flex shrink-0 gap-2">
                    {canUpdate ? (
                      <Button
                        variant="secondary"
                        size="xs"
                        aria-label={t('common.edit')}
                        title={t('common.edit')}
                        onClick={() => {
                          setEditingQuestion(q);
                          setShowFormModal(true);
                        }}
                      >
                        <Icon name="edit" size={14} />
                      </Button>
                    ) : null}
                    {canDelete ? (
                      <Button
                        variant="danger-outline"
                        size="xs"
                        aria-label={t('common.delete')}
                        title={t('common.delete')}
                        onClick={() => {
                          if (window.confirm('Delete this question?')) {
                            deleteMutation.mutate(q.id);
                          }
                        }}
                      >
                        <Icon name="delete" size={14} />
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-2 min-w-0">
                  {text && text !== '(Image question)' ? (
                    <p className="text-sm font-medium text-slate-900">{text}</p>
                  ) : null}
                  {qImage ? (
                    <img
                      src={qImage}
                      alt="Question"
                      className="mt-2 max-h-48 max-w-full rounded-lg border border-slate-200 bg-white object-contain p-1"
                    />
                  ) : null}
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
                            {OPTION_LABELS[idx]}.{' '}
                            {optText !== '(Image option)' ? optText : ''}{' '}
                            {opt.isCorrect ? `(${t('questions.correct')})` : ''}
                          </div>
                          {optImg ? (
                            <img
                              src={optImg}
                              alt={`Option ${OPTION_LABELS[idx]}`}
                              className="max-h-20 max-w-full rounded border border-slate-200 bg-white object-contain p-0.5"
                            />
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            );
          })
        )}
      </div>

      {pagination ? (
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
      ) : null}

      {showFormModal ? (
        <Suspense fallback={null}>
          <QuestionFormModal
            open={showFormModal}
            onClose={() => setShowFormModal(false)}
            initialQuestion={editingQuestion}
            onSaved={() => {
              void queryClient.invalidateQueries({ queryKey: ['questions'] });
              void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
            }}
          />
        </Suspense>
      ) : null}

      {showImportModal ? (
        <Suspense fallback={null}>
          <ExcelImportModal
            open={showImportModal}
            onClose={() => setShowImportModal(false)}
            onImported={() => {
              void queryClient.invalidateQueries({ queryKey: ['questions'] });
              void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
            }}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
