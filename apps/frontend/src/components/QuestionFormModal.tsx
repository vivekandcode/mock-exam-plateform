import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import type { DifficultyLevel, QuestionDto } from '@mock-exam/shared-types';
import { questionsService } from '../services/questions.service';

interface QuestionFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (question: QuestionDto) => void;
  examPaperId?: string;
  initialQuestion?: QuestionDto | null;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

interface OptionDraft {
  en: string;
  gu: string;
}

function emptyOptions(): OptionDraft[] {
  return [
    { en: '', gu: '' },
    { en: '', gu: '' },
    { en: '', gu: '' },
    { en: '', gu: '' },
  ];
}

export function QuestionFormModal({
  open,
  onClose,
  onSaved,
  examPaperId,
  initialQuestion,
}: QuestionFormModalProps) {
  const { t } = useTranslation();

  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('MEDIUM');
  const [defaultMarks, setDefaultMarks] = useState('1');
  const [negativeMarks, setNegativeMarks] = useState('0');
  const [questionEn, setQuestionEn] = useState('');
  const [questionGu, setQuestionGu] = useState('');
  const [explanationEn, setExplanationEn] = useState('');
  const [explanationGu, setExplanationGu] = useState('');
  const [options, setOptions] = useState<OptionDraft[]>(emptyOptions);
  const [correctIndex, setCorrectIndex] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (initialQuestion) {
      const enT = initialQuestion.translations.find((tr) => tr.languageCode === 'en');
      const guT = initialQuestion.translations.find((tr) => tr.languageCode === 'gu');
      setSubject(initialQuestion.subject ?? '');
      setTopic(initialQuestion.topic ?? '');
      setDifficulty(initialQuestion.difficulty);
      setDefaultMarks(String(initialQuestion.defaultMarks));
      setNegativeMarks(String(initialQuestion.negativeMarks));
      setQuestionEn(enT?.questionText ?? '');
      setQuestionGu(guT?.questionText ?? '');
      setExplanationEn(enT?.explanation ?? '');
      setExplanationGu(guT?.explanation ?? '');

      const sortedOptions = initialQuestion.options
        .slice()
        .sort((a, b) => a.displayOrder - b.displayOrder);
      const nextOptions = emptyOptions();
      let foundCorrect = 0;

      for (let i = 0; i < 4; i++) {
        const opt = sortedOptions[i];
        if (opt) {
          nextOptions[i] = {
            en: opt.translations.find((tr) => tr.languageCode === 'en')?.optionText ?? '',
            gu: opt.translations.find((tr) => tr.languageCode === 'gu')?.optionText ?? '',
          };
          if (opt.isCorrect) foundCorrect = i;
        }
      }
      setOptions(nextOptions);
      setCorrectIndex(foundCorrect);
    } else {
      setSubject('');
      setTopic('');
      setDifficulty('MEDIUM');
      setDefaultMarks('1');
      setNegativeMarks('0');
      setQuestionEn('');
      setQuestionGu('');
      setExplanationEn('');
      setExplanationGu('');
      setOptions(emptyOptions());
      setCorrectIndex(0);
    }
  }, [open, initialQuestion]);

  if (!open) return null;

  const updateOption = (index: number, lang: 'en' | 'gu', value: string) => {
    setOptions((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [lang]: value } : item))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!questionEn.trim() || !questionGu.trim()) {
      setError('Both English and Gujarati question texts are required.');
      return;
    }

    for (let i = 0; i < 4; i++) {
      const opt = options[i]!;
      if (!opt.en.trim() || !opt.gu.trim()) {
        setError(`Option ${OPTION_LABELS[i]} must be filled in both English and Gujarati.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        subject: subject.trim() || null,
        topic: topic.trim() || null,
        difficulty,
        defaultMarks: Number(defaultMarks),
        negativeMarks: Number(negativeMarks),
        isActive: true,
        examPaperId: initialQuestion ? undefined : examPaperId ?? null,
        translations: {
          en: {
            questionText: questionEn.trim(),
            explanation: explanationEn.trim() || null,
          },
          gu: {
            questionText: questionGu.trim(),
            explanation: explanationGu.trim() || null,
          },
        },
        options: options.map((opt, idx) => ({
          isCorrect: idx === correctIndex,
          translations: {
            en: opt.en.trim(),
            gu: opt.gu.trim(),
          },
        })),
      };

      const saved = initialQuestion
        ? await questionsService.updateQuestion(initialQuestion.id, payload)
        : await questionsService.createQuestion(payload);

      onSaved(saved);
      onClose();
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            {initialQuestion ? t('questions.editQuestion') : t('questions.createNew')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Metadata */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                {t('questions.subject')}
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('questions.topic')}
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('questions.difficulty')}
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {t('questions.defaultMarks')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.25"
                  value={defaultMarks}
                  onChange={(e) => setDefaultMarks(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {t('questions.negativeMarks')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.25"
                  value={negativeMarks}
                  onChange={(e) => setNegativeMarks(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Bilingual Question Text */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('questions.questionTextEn')} *
              </label>
              <textarea
                rows={3}
                value={questionEn}
                onChange={(e) => setQuestionEn(e.target.value)}
                required
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('questions.questionTextGu')} *
              </label>
              <textarea
                rows={3}
                value={questionGu}
                onChange={(e) => setQuestionGu(e.target.value)}
                required
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* 4 Mandatory Options */}
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-800">
              {t('questions.optionsLabel')}
            </p>
            <div className="space-y-3">
              {OPTION_LABELS.map((label, idx) => (
                <div
                  key={label}
                  className={`grid grid-cols-1 items-center gap-3 rounded-lg border p-3 md:grid-cols-[auto_1fr_1fr] ${
                    correctIndex === idx
                      ? 'border-emerald-400 bg-emerald-50/40'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="correct-option"
                      checked={correctIndex === idx}
                      onChange={() => setCorrectIndex(idx)}
                      className="h-4 w-4 text-emerald-600"
                    />
                    {label} {correctIndex === idx ? `(${t('questions.correct')})` : ''}
                  </label>
                  <input
                    type="text"
                    placeholder={t('questions.optionEn', { label })}
                    value={options[idx]?.en ?? ''}
                    onChange={(e) => updateOption(idx, 'en', e.target.value)}
                    required
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder={t('questions.optionGu', { label })}
                    value={options[idx]?.gu ?? ''}
                    onChange={(e) => updateOption(idx, 'gu', e.target.value)}
                    required
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Bilingual Explanations */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('questions.explanationEn')}
              </label>
              <textarea
                rows={2}
                value={explanationEn}
                onChange={(e) => setExplanationEn(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {t('questions.explanationGu')}
              </label>
              <textarea
                rows={2}
                value={explanationGu}
                onChange={(e) => setExplanationGu(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
