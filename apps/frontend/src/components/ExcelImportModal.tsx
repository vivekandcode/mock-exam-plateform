import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ImportQuestionsResultDto } from '@mock-exam/shared-types';
import { ImportApiError, importsService } from '../services/imports.service';

interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (result: ImportQuestionsResultDto) => void;
  examPaperId?: string;
}

const AI_CONVERSION_PROMPT = `You are converting multiple-choice exam questions into a strict CSV format for a bilingual (English + Gujarati) Mock Exam Platform.

Read the attached/provided PDF file carefully and extract ALL multiple-choice questions from it.

Output ONLY a CSV table (UTF-8) with these exact column headers in order:
question_en,question_gu,option_a_en,option_a_gu,option_b_en,option_b_gu,option_c_en,option_c_gu,option_d_en,option_d_gu,correct_option,difficulty,subject,topic,explanation_en,explanation_gu

Rules:
1. Extract every MCQ from the entire provided PDF file without skipping any question.
2. Check the actual language of each question and its options carefully, and place them in the matching language columns ONLY (English text in *_en columns; Gujarati text in *_gu columns).
3. If a question is available in ONLY ONE language (either English or Gujarati), do NOT translate it or create a copy for the other language — leave the missing language's question and option columns empty.
4. For every language that IS provided for a question, ALL 4 options (A, B, C, D) MUST be filled in that same language.
5. correct_option MUST be one of: A, B, C, or D (use the answer key from the PDF if available).
6. difficulty MUST be EASY, MEDIUM, or HARD.
7. Fill subject, topic, explanation_en, and explanation_gu if available or inferable from the PDF (placing explanations in the matching language column); otherwise leave them empty.
8. Wrap any field containing commas, quotes, or newlines in double quotes (escape internal quotes as "").
9. Do NOT include any extra commentary or markdown outside the CSV output.`;

export function ExcelImportModal({
  open,
  onClose,
  onImported,
  examPaperId,
}: ExcelImportModalProps) {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ImportQuestionsResultDto | null>(null);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');

  if (!open) return null;

  const isUploadComplete = Boolean(
    result && result.errors.length === 0 && result.importedCount > 0
  );

  const handleClose = () => {
    setFile(null);
    setErrorMsg(null);
    setResult(null);
    setProgress(0);
    setStage('');
    onClose();
  };

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(AI_CONVERSION_PROMPT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTemplate = async () => {
    setErrorMsg(null);
    try {
      await importsService.downloadTemplate();
    } catch {
      setErrorMsg(t('errors.generic'));
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setErrorMsg('Please select a file first.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    setResult(null);
    setProgress(0);
    setStage('Uploading CSV file...');

    try {
      const importResult = await importsService.importQuestions(file, examPaperId, (update) => {
        setProgress(update.percent);
        setStage(update.stage);
      });
      setProgress(100);
      setStage('Completed');
      setResult(importResult);
      onImported(importResult);
    } catch (err) {
      setProgress(0);
      setStage('');
      if (err instanceof ImportApiError) {
        setErrorMsg(err.message);
        if (err.result) {
          setResult(err.result);
        }
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(t('errors.generic'));
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">{t('imports.title')}</h2>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5">
          {/* Instructions + Template Download */}
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-indigo-900">
                {t('imports.instructionsTitle')}
              </h3>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {t('imports.downloadTemplate')}
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-indigo-800">
              {t('imports.instructionsBody')}
            </p>
          </div>

          {/* Copyable AI Prompt */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-800">
                {t('imports.aiPromptTitle')}
              </h3>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {copied ? t('imports.copied') : t('imports.copyPrompt')}
              </button>
            </div>
            <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-white p-3 font-mono text-[11px] text-slate-700">
              {AI_CONVERSION_PROMPT}
            </pre>
          </div>

          {/* File Upload */}
          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t('imports.uploadLabel')}
            </label>
            <input
              type="file"
              accept=".csv,text/csv"
              disabled={uploading}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setResult(null);
                setErrorMsg(null);
                setProgress(0);
                setStage('');
              }}
              className="mt-2 block w-full rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-700"
            />
          </div>

          {/* Real Backend Progress Bar */}
          {(uploading || progress === 100) && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>{stage || (uploading ? t('imports.uploading') : 'Completed')}</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progress === 100 ? 'bg-emerald-600' : 'bg-indigo-600'
                  }`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {result && result.errors.length === 0 && result.importedCount > 0 && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <div>{t('imports.successSummary', { imported: result.importedCount })}</div>
              {result.assignedCount > 0 && (
                <div>{t('imports.assignedSummary', { assigned: result.assignedCount })}</div>
              )}
            </div>
          )}

          {result && result.errors.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <ul className="space-y-1">
                {result.errors.map((rowErr) => (
                  <li key={rowErr.row}>
                    <strong>Row {rowErr.row}:</strong> {rowErr.errors.join('; ')}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            {isUploadComplete ? (
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                OK
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={uploading || !file}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {uploading ? t('imports.uploading') : t('imports.uploadButton')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
