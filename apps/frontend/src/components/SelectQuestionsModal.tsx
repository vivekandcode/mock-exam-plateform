import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { questionsService } from '../services/questions.service';
import { Pagination } from './Pagination';

interface SelectQuestionsModalProps {
  open: boolean;
  onClose: () => void;
  examPaperId?: string;
  onAssign: (questionIds: string[]) => Promise<void>;
}

export function SelectQuestionsModal({
  open,
  onClose,
  examPaperId,
  onAssign,
}: SelectQuestionsModalProps) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['questions', 'selectable', examPaperId, search, page, limit],
    queryFn: () =>
      questionsService.listQuestions({
        search: search || undefined,
        excludeExamId: examPaperId,
        page,
        limit,
      }),
    enabled: open,
  });

  if (!open) return null;

  const lang = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';
  const available = data?.items ?? [];
  const pagination = data?.pagination;

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirm = async () => {
    if (selected.size === 0) return;
    setSaving(true);
    try {
      await onAssign(Array.from(selected));
      setSelected(new Set());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">{t('exams.selectExisting')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <div className="border-b border-slate-200 px-6 py-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('common.search')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <p className="text-sm text-slate-500">{t('common.loading')}</p>
          ) : available.length === 0 ? (
            <p className="text-sm text-slate-500">{t('questions.noQuestions')}</p>
          ) : (
            <div className="space-y-2">
              {available.map((q) => {
                const text =
                  q.translations.find((tr) => tr.languageCode === lang)?.questionText ??
                  q.translations[0]?.questionText ??
                  '';
                return (
                  <label
                    key={q.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors ${
                      selected.has(q.id)
                        ? 'border-indigo-400 bg-indigo-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(q.id)}
                      onChange={() => toggle(q.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900">{text}</p>
                      <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                        {q.subject && <span>{q.subject}</span>}
                        <span>{q.difficulty}</span>
                        <span>{q.defaultMarks} marks</span>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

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

        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4">
          <span className="text-xs text-slate-500">{selected.size} selected</span>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              disabled={saving || selected.size === 0}
              onClick={handleConfirm}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? t('common.loading') : t('common.confirm')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
