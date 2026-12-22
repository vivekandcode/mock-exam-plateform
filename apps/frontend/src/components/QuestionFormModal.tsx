import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import type { DifficultyLevel, QuestionDto } from '@mock-exam/shared-types';
import { questionsService } from '../services/questions.service';
import { uploadsService } from '../services/uploads.service';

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
  imageUrlEn: string | null;
  imageUrlGu: string | null;
}

function emptyOptions(): OptionDraft[] {
  return [
    { en: '', gu: '', imageUrlEn: null, imageUrlGu: null },
    { en: '', gu: '', imageUrlEn: null, imageUrlGu: null },
    { en: '', gu: '', imageUrlEn: null, imageUrlGu: null },
    { en: '', gu: '', imageUrlEn: null, imageUrlGu: null },
  ];
}

function stripPlaceholder(value: string | undefined | null, placeholder: string): string {
  const trimmed = (value ?? '').trim();
  return trimmed === placeholder ? '' : trimmed;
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
  const [questionEn, setQuestionEn] = useState('');
  const [questionGu, setQuestionGu] = useState('');
  const [questionImageUrlEn, setQuestionImageUrlEn] = useState<string | null>(null);
  const [questionImageUrlGu, setQuestionImageUrlGu] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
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
      setQuestionEn(stripPlaceholder(enT?.questionText, '(Image question)'));
      setQuestionGu(stripPlaceholder(guT?.questionText, '(Image question)'));
      setQuestionImageUrlEn(enT?.imageUrl ?? (enT ? initialQuestion.imageUrl ?? null : null));
      setQuestionImageUrlGu(guT?.imageUrl ?? (guT && !enT ? initialQuestion.imageUrl ?? null : null));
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
          const optEnT = opt.translations.find((tr) => tr.languageCode === 'en');
          const optGuT = opt.translations.find((tr) => tr.languageCode === 'gu');
          nextOptions[i] = {
            en: stripPlaceholder(optEnT?.optionText, '(Image option)'),
            gu: stripPlaceholder(optGuT?.optionText, '(Image option)'),
            imageUrlEn: optEnT?.imageUrl ?? null,
            imageUrlGu: optGuT?.imageUrl ?? null,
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
      setQuestionEn('');
      setQuestionGu('');
      setQuestionImageUrlEn(null);
      setQuestionImageUrlGu(null);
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

  const updateOptionImage = (index: number, lang: 'en' | 'gu', url: string | null) => {
    setOptions((prev) =>
      prev.map((item, i) =>
        i === index
          ? lang === 'en'
            ? { ...item, imageUrlEn: url }
            : { ...item, imageUrlGu: url }
          : item
      )
    );
  };

  const handleImageUpload = async (
    key: string,
    file: File | null,
    folder: string,
    onDone: (url: string) => void
  ) => {
    if (!file) return;
    setError(null);
    setUploadingKey(key);
    try {
      const { url } = await uploadsService.uploadImage(file, folder);
      onDone(url);
    } catch (err) {
      if (err instanceof AxiosError) {
        setError(
          (err.response?.data as { message?: string } | undefined)?.message ??
            t('errors.generic')
        );
      } else {
        setError(err instanceof Error ? err.message : t('errors.generic'));
      }
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const hasEn = Boolean(questionEn.trim() || questionImageUrlEn);
    const hasGu = Boolean(questionGu.trim() || questionImageUrlGu);

    if (!hasEn && !hasGu) {
      setError('Please provide the question text or image in at least one language (English or Gujarati).');
      return;
    }

    for (let i = 0; i < 4; i++) {
      const opt = options[i]!;
      if (hasEn && !opt.en.trim() && !opt.imageUrlEn) {
        setError(`English text or image for option ${OPTION_LABELS[i]} is required.`);
        return;
      }
      if (hasGu && !opt.gu.trim() && !opt.imageUrlGu) {
        setError(`Gujarati text or image for option ${OPTION_LABELS[i]} is required.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        subject: subject.trim() || null,
        topic: topic.trim() || null,
        difficulty,
        imageUrl: questionImageUrlEn ?? questionImageUrlGu ?? null,
        isActive: true,
        examPaperId: initialQuestion ? undefined : examPaperId ?? null,
        translations: {
          en: {
            questionText: questionEn.trim(),
            explanation: explanationEn.trim() || null,
            imageUrl: questionImageUrlEn,
          },
          gu: {
            questionText: questionGu.trim(),
            explanation: explanationGu.trim() || null,
            imageUrl: questionImageUrlGu,
          },
        },
        options: options.map((opt, idx) => ({
          isCorrect: idx === correctIndex,
          imageUrl: opt.imageUrlEn ?? opt.imageUrlGu ?? null,
          imageUrlEn: opt.imageUrlEn,
          imageUrlGu: opt.imageUrlGu,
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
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
          </div>

          {/* Bilingual Question Text + Separate EN / GU Images */}
          <div>
            <p className="mb-2 text-xs text-slate-500">
              Fill in at least one language (English or Gujarati). Text can stay empty when an
              image is provided.
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700">
                    {t('questions.questionTextEn')}
                  </label>
                  <label className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50">
                    {uploadingKey === 'q-en' ? 'Uploading...' : '+ EN Image'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingKey === 'q-en'}
                      onChange={(e) => {
                        void handleImageUpload(
                          'q-en',
                          e.target.files?.[0] ?? null,
                          'questions',
                          (url) => setQuestionImageUrlEn(url)
                        );
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={3}
                  value={questionEn}
                  onChange={(e) => setQuestionEn(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                {questionImageUrlEn && (
                  <div className="relative inline-block">
                    <img
                      src={questionImageUrlEn}
                      alt="Question EN"
                      className="max-h-36 max-w-full rounded border border-slate-200 bg-white object-contain p-1"
                    />
                    <button
                      type="button"
                      title="Remove image"
                      onClick={() => setQuestionImageUrlEn(null)}
                      className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-slate-900 text-[10px] font-bold text-white shadow hover:bg-slate-700"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700">
                    {t('questions.questionTextGu')}
                  </label>
                  <label className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50">
                    {uploadingKey === 'q-gu' ? 'Uploading...' : '+ GU Image'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingKey === 'q-gu'}
                      onChange={(e) => {
                        void handleImageUpload(
                          'q-gu',
                          e.target.files?.[0] ?? null,
                          'questions',
                          (url) => setQuestionImageUrlGu(url)
                        );
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={3}
                  value={questionGu}
                  onChange={(e) => setQuestionGu(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                {questionImageUrlGu && (
                  <div className="relative inline-block">
                    <img
                      src={questionImageUrlGu}
                      alt="Question GU"
                      className="max-h-36 max-w-full rounded border border-slate-200 bg-white object-contain p-1"
                    />
                    <button
                      type="button"
                      title="Remove image"
                      onClick={() => setQuestionImageUrlGu(null)}
                      className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-slate-900 text-[10px] font-bold text-white shadow hover:bg-slate-700"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4 Mandatory Options with Separate EN & GU Images */}
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-800">
              {t('questions.optionsLabel')}
            </p>
            <div className="space-y-3">
              {OPTION_LABELS.map((label, idx) => {
                const opt = options[idx]!;
                return (
                  <div
                    key={label}
                    className={`grid grid-cols-1 items-start gap-3 rounded-lg border p-3 md:grid-cols-[auto_1fr_1fr] ${
                      correctIndex === idx
                        ? 'border-emerald-400 bg-emerald-50/40'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 md:pt-2">
                      <input
                        type="radio"
                        name="correct-option"
                        checked={correctIndex === idx}
                        onChange={() => setCorrectIndex(idx)}
                        className="h-4 w-4 text-emerald-600"
                      />
                      {label} {correctIndex === idx ? `(${t('questions.correct')})` : ''}
                    </label>

                    {/* EN Option */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          placeholder={t('questions.optionEn', { label })}
                          value={opt.en}
                          onChange={(e) => updateOption(idx, 'en', e.target.value)}
                          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                        />
                        <label
                          title={`Upload EN image for option ${label}`}
                          className="shrink-0 cursor-pointer rounded border border-slate-300 bg-white px-2 py-2 text-[10px] font-medium text-slate-600 hover:bg-slate-50"
                        >
                          {uploadingKey === `opt-en-${idx}` ? '...' : '+ Img'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingKey === `opt-en-${idx}`}
                            onChange={(e) => {
                              void handleImageUpload(
                                `opt-en-${idx}`,
                                e.target.files?.[0] ?? null,
                                'options',
                                (url) => updateOptionImage(idx, 'en', url)
                              );
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                      {opt.imageUrlEn && (
                        <div className="relative inline-block pt-1">
                          <img
                            src={opt.imageUrlEn}
                            alt={`Option ${label} EN`}
                            className="max-h-16 max-w-full rounded border border-slate-200 bg-white object-contain p-0.5"
                          />
                          <button
                            type="button"
                            title="Remove EN image"
                            onClick={() => updateOptionImage(idx, 'en', null)}
                            className="absolute -right-1.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-slate-900 text-[9px] font-bold text-white shadow hover:bg-slate-700"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </div>

                    {/* GU Option */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          placeholder={t('questions.optionGu', { label })}
                          value={opt.gu}
                          onChange={(e) => updateOption(idx, 'gu', e.target.value)}
                          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                        />
                        <label
                          title={`Upload GU image for option ${label}`}
                          className="shrink-0 cursor-pointer rounded border border-slate-300 bg-white px-2 py-2 text-[10px] font-medium text-slate-600 hover:bg-slate-50"
                        >
                          {uploadingKey === `opt-gu-${idx}` ? '...' : '+ Img'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingKey === `opt-gu-${idx}`}
                            onChange={(e) => {
                              void handleImageUpload(
                                `opt-gu-${idx}`,
                                e.target.files?.[0] ?? null,
                                'options',
                                (url) => updateOptionImage(idx, 'gu', url)
                              );
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                      {opt.imageUrlGu && (
                        <div className="relative inline-block pt-1">
                          <img
                            src={opt.imageUrlGu}
                            alt={`Option ${label} GU`}
                            className="max-h-16 max-w-full rounded border border-slate-200 bg-white object-contain p-0.5"
                          />
                          <button
                            type="button"
                            title="Remove GU image"
                            onClick={() => updateOptionImage(idx, 'gu', null)}
                            className="absolute -right-1.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-slate-900 text-[9px] font-bold text-white shadow hover:bg-slate-700"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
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
