import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import { extractPdfText, type PdfExtractionResult } from '../../utils/pdf/extractPdfText';
import {
  DEFAULT_PDF_FILTER_OPTIONS,
  filterPdfText,
  type PdfFilterOptions,
} from '../../utils/pdf/filterPdfText';
import {
  DEFAULT_MCQ_PATTERN_CONFIG,
  MCQ_PATTERN_PRESETS,
  evaluateParsedQuestion,
  markDuplicateQuestions,
  parseMcqsByPattern,
  splitMergedQuestion,
  type McqPatternConfig,
  type McqPatternPresetId,
  type ParsedMcqOption,
  type ParsedMcqQuestion,
} from '../../utils/pdf/parseMcqsByPattern';
import { importsService, type ImportJsonQuestionItem } from '../../services/imports.service';

type PreviewTab = 'parsed' | 'filtered' | 'raw' | 'removed';

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PdfImportPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const examPaperId = searchParams.get('examPaperId');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [extracting, setExtracting] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<PdfExtractionResult | null>(null);
  const [filterOptions, setFilterOptions] = useState<PdfFilterOptions>(
    DEFAULT_PDF_FILTER_OPTIONS
  );
  const [patternConfig, setPatternConfig] = useState<McqPatternConfig>(
    DEFAULT_MCQ_PATTERN_CONFIG
  );
  const [activeTab, setActiveTab] = useState<PreviewTab>('parsed');
  const [copied, setCopied] = useState(false);

  // Local editable copy of parsed MCQs (synced whenever parser output changes)
  const [editedQuestions, setEditedQuestions] = useState<ParsedMcqQuestion[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftQuestion, setDraftQuestion] = useState<ParsedMcqQuestion | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const scrollToFirstMatching = (predicate: (q: ParsedMcqQuestion) => boolean) => {
    const target = editedQuestions.find(predicate);
    if (!target) return;
    setActiveTab('parsed');
    setHighlightedId(target.id);
    window.setTimeout(() => {
      const el = document.getElementById(`mcq-card-${target.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
    window.setTimeout(() => {
      setHighlightedId((prev) => (prev === target.id ? null : prev));
    }, 2000);
  };

  const filterResult = useMemo(() => {
    if (!extraction) return null;
    return filterPdfText(extraction.pages, filterOptions);
  }, [extraction, filterOptions]);

  const parseResult = useMemo(() => {
    if (!filterResult) return null;
    return parseMcqsByPattern(filterResult.filteredText, patternConfig);
  }, [filterResult, patternConfig]);

  useEffect(() => {
    const questions = parseResult?.questions ?? [];
    setEditedQuestions(questions);
    // Auto-check ready, non-duplicate questions; keep needs_review & duplicates unchecked
    const initialSelected = new Set<string>();
    for (const q of questions) {
      if (q.status === 'ready' && !q.isDuplicate) {
        initialSelected.add(q.id);
      }
    }
    setSelectedIds(initialSelected);
    setEditingId(null);
    setDraftQuestion(null);
    setImportSuccess(null);
  }, [parseResult]);

  const readyCount = useMemo(
    () => editedQuestions.filter((q) => q.status === 'ready').length,
    [editedQuestions]
  );
  const needsReviewCount = editedQuestions.length - readyCount;
  const duplicateCount = useMemo(
    () => editedQuestions.filter((q) => q.isDuplicate).length,
    [editedQuestions]
  );
  const selectedCount = useMemo(
    () => editedQuestions.filter((q) => q.status === 'ready' && selectedIds.has(q.id)).length,
    [editedQuestions, selectedIds]
  );
  const unselectedCount = editedQuestions.length - selectedCount;

  const toggleSelectQuestion = (q: ParsedMcqQuestion) => {
    if (q.status !== 'ready') return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(q.id)) next.delete(q.id);
      else next.add(q.id);
      return next;
    });
  };

  const selectAllReady = () => {
    const next = new Set<string>();
    for (const q of editedQuestions) {
      if (q.status === 'ready' && !q.isDuplicate) next.add(q.id);
    }
    setSelectedIds(next);
  };

  const deselectAll = () => {
    setSelectedIds(new Set());
  };

  const startEditing = (q: ParsedMcqQuestion) => {
    const paddedOptions: ParsedMcqOption[] = [];
    for (let i = 0; i < 4; i++) {
      const existing = q.options[i];
      paddedOptions.push({
        text: existing?.text ?? '',
        imageTokens: existing?.imageTokens ?? [],
        textGu: existing?.textGu ?? '',
        imageTokensGu: existing?.imageTokensGu ?? [],
      });
    }
    setEditingId(q.id);
    setDraftQuestion({
      ...q,
      options: paddedOptions,
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setDraftQuestion(null);
  };

  const attachCustomImageFile = (file: File, onToken: (token: string) => void) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const token = `[[IMG:${id}]]`;
      setExtraction((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          totalImages: prev.totalImages + 1,
          imagesByToken: {
            ...prev.imagesByToken,
            [token]: {
              id,
              token,
              pageNumber: 0,
              x: 0,
              y: 0,
              width: 0,
              height: 0,
              dataUrl,
            },
          },
        };
      });
      onToken(token);
    };
    reader.readAsDataURL(file);
  };

  const handleImagePaste = (
    e: React.ClipboardEvent,
    onToken: (token: string) => void
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          attachCustomImageFile(file, onToken);
          return;
        }
      }
    }
  };

  type ImageSlotTarget =
    | { kind: 'q_en' }
    | { kind: 'q_gu' }
    | { kind: 'opt_en'; optionIndex: number }
    | { kind: 'opt_gu'; optionIndex: number };

  const draggedImageRef = useRef<{ token: string; source: ImageSlotTarget } | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);

  const slotKey = (slot: ImageSlotTarget): string =>
    slot.kind === 'q_en' || slot.kind === 'q_gu'
      ? slot.kind
      : `${slot.kind}_${slot.optionIndex}`;

  const addTokenToSlot = (
    q: ParsedMcqQuestion,
    slot: ImageSlotTarget,
    token: string
  ): ParsedMcqQuestion => {
    if (slot.kind === 'q_en') {
      return { ...q, questionImageTokens: [...q.questionImageTokens, token] };
    }
    if (slot.kind === 'q_gu') {
      return { ...q, questionImageTokensGu: [...q.questionImageTokensGu, token] };
    }
    if (slot.kind === 'opt_en') {
      return {
        ...q,
        options: q.options.map((o, i) =>
          i === slot.optionIndex ? { ...o, imageTokens: [...o.imageTokens, token] } : o
        ),
      };
    }
    return {
      ...q,
      options: q.options.map((o, i) =>
        i === slot.optionIndex
          ? { ...o, imageTokensGu: [...(o.imageTokensGu ?? []), token] }
          : o
      ),
    };
  };

  const removeTokenFromSlot = (
    q: ParsedMcqQuestion,
    slot: ImageSlotTarget,
    token: string
  ): ParsedMcqQuestion => {
    if (slot.kind === 'q_en') {
      return {
        ...q,
        questionImageTokens: q.questionImageTokens.filter((t) => t !== token),
      };
    }
    if (slot.kind === 'q_gu') {
      return {
        ...q,
        questionImageTokensGu: q.questionImageTokensGu.filter((t) => t !== token),
      };
    }
    if (slot.kind === 'opt_en') {
      return {
        ...q,
        options: q.options.map((o, i) =>
          i === slot.optionIndex
            ? { ...o, imageTokens: o.imageTokens.filter((t) => t !== token) }
            : o
        ),
      };
    }
    return {
      ...q,
      options: q.options.map((o, i) =>
        i === slot.optionIndex
          ? { ...o, imageTokensGu: (o.imageTokensGu ?? []).filter((t) => t !== token) }
          : o
      ),
    };
  };

  const handleImageDragStart = (
    e: React.DragEvent,
    token: string,
    source: ImageSlotTarget
  ) => {
    draggedImageRef.current = { token, source };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', token);
  };

  const handleSlotDragOver = (e: React.DragEvent, target: ImageSlotTarget) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = draggedImageRef.current ? 'move' : 'copy';
    const key = slotKey(target);
    if (dragOverSlot !== key) setDragOverSlot(key);
  };

  const handleSlotDragLeave = (target: ImageSlotTarget) => {
    const key = slotKey(target);
    if (dragOverSlot === key) setDragOverSlot(null);
  };

  const handleSlotDrop = (e: React.DragEvent, target: ImageSlotTarget) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverSlot(null);

    // 1. Moving an existing extracted/uploaded image between fields
    const dragged = draggedImageRef.current;
    draggedImageRef.current = null;
    if (dragged) {
      if (slotKey(dragged.source) === slotKey(target)) return;
      setDraftQuestion((prev) => {
        if (!prev) return prev;
        const removed = removeTokenFromSlot(prev, dragged.source, dragged.token);
        return addTokenToSlot(removed, target, dragged.token);
      });
      return;
    }

    // 2. Dropping an image file from disk
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && droppedFile.type.startsWith('image/')) {
      attachCustomImageFile(droppedFile, (token) => {
        setDraftQuestion((prev) => (prev ? addTokenToSlot(prev, target, token) : prev));
      });
    }
  };

  const saveEditing = () => {
    if (!draftQuestion) return;
    const evaluation = evaluateParsedQuestion(draftQuestion);
    const updated: ParsedMcqQuestion = {
      ...draftQuestion,
      ...evaluation,
    };
    setEditedQuestions((prev) =>
      markDuplicateQuestions(prev.map((q) => (q.id === updated.id ? updated : q)))
    );
    if (updated.status !== 'ready') {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(updated.id);
        return next;
      });
    }
    setEditingId(null);
    setDraftQuestion(null);
  };

  const removeQuestion = (id: string) => {
    setEditedQuestions((prev) =>
      markDuplicateQuestions(
        prev.filter((q) => q.id !== id).map((q, i) => ({ ...q, index: i + 1 }))
      )
    );
    setSelectedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (editingId === id) cancelEditing();
  };

  const removeAllDuplicates = () => {
    const dupIds = new Set(editedQuestions.filter((q) => q.isDuplicate).map((q) => q.id));
    if (dupIds.size === 0) return;

    setEditedQuestions((prev) =>
      markDuplicateQuestions(
        prev.filter((q) => !dupIds.has(q.id)).map((q, i) => ({ ...q, index: i + 1 }))
      )
    );
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of dupIds) next.delete(id);
      return next;
    });
    if (editingId && dupIds.has(editingId)) cancelEditing();
  };

  const separateMergedQuestion = (target: ParsedMcqQuestion) => {
    const [enQ, guQ] = splitMergedQuestion(target);
    setEditedQuestions((prev) => {
      const next: ParsedMcqQuestion[] = [];
      for (const q of prev) {
        if (q.id === target.id) {
          next.push(enQ, guQ);
        } else {
          next.push(q);
        }
      }
      return markDuplicateQuestions(next.map((q, i) => ({ ...q, index: i + 1 })));
    });
    setSelectedIds((prev) => {
      if (!prev.has(target.id)) return prev;
      const next = new Set(prev);
      next.delete(target.id);
      return next;
    });
    if (editingId === target.id) cancelEditing();
  };

  const handleImportSelected = async () => {
    if (!extraction) return;
    const toImport = editedQuestions.filter(
      (q) => q.status === 'ready' && selectedIds.has(q.id)
    );
    if (toImport.length === 0) return;

    const remainingCount = editedQuestions.length - toImport.length;
    const targetLabel = examPaperId ? 'this exam paper' : 'the question bank';
    if (
      !window.confirm(
        `Add ${toImport.length} selected question(s) to ${targetLabel}?${
          remainingCount > 0
            ? ` The other ${remainingCount} question(s) will remain in this list.`
            : ''
        }`
      )
    ) {
      return;
    }

    setImporting(true);
    setError(null);
    setImportSuccess(null);

    try {
      const payload: ImportJsonQuestionItem[] = toImport.map((q) => {
        const firstEnImg = q.questionImageTokens[0]
          ? extraction.imagesByToken[q.questionImageTokens[0]]?.dataUrl ?? null
          : null;
        const firstGuImg = q.questionImageTokensGu[0]
          ? extraction.imagesByToken[q.questionImageTokensGu[0]]?.dataUrl ?? null
          : null;

        return {
          questionTextEn: q.questionText || undefined,
          questionTextGu: q.questionTextGu || undefined,
          questionImageUrlEn: firstEnImg,
          questionImageUrlGu: firstGuImg,
          difficulty: 'MEDIUM',
          options: [0, 1, 2, 3].map((idx) => {
            const opt = q.options[idx];
            const enImg = opt?.imageTokens?.[0]
              ? extraction.imagesByToken[opt.imageTokens[0]]?.dataUrl ?? null
              : null;
            const guImg = opt?.imageTokensGu?.[0]
              ? extraction.imagesByToken[opt.imageTokensGu[0]]?.dataUrl ?? null
              : null;
            return {
              textEn: opt?.text || undefined,
              textGu: opt?.textGu || undefined,
              imageUrlEn: enImg,
              imageUrlGu: guImg,
              isCorrect: q.correctOptionIndex === idx,
            };
          }),
        };
      });

      const result = await importsService.importQuestionsJson(
        payload,
        examPaperId ?? undefined
      );

      void queryClient.invalidateQueries({ queryKey: ['questions'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      if (examPaperId) {
        void queryClient.invalidateQueries({ queryKey: ['exam', examPaperId] });
        void queryClient.invalidateQueries({ queryKey: ['exam-questions', examPaperId] });
        void queryClient.invalidateQueries({ queryKey: ['exams'] });
        void queryClient.invalidateQueries({ queryKey: ['available-exams'] });
      }

      // Remove only the imported questions; keep unselected ones in the list
      const importedIds = new Set(toImport.map((q) => q.id));
      setEditedQuestions((prev) =>
        markDuplicateQuestions(
          prev.filter((q) => !importedIds.has(q.id)).map((q, i) => ({ ...q, index: i + 1 }))
        )
      );
      setSelectedIds(new Set());
      setImportSuccess(
        `Added ${result.importedCount} question(s) successfully${result.assignedCount > 0 ? ` and assigned ${result.assignedCount} to this exam paper` : ''
        }.${remainingCount > 0 ? ` ${remainingCount} question(s) remain below.` : ''}`
      );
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
      setImporting(false);
    }
  };

  const handlePresetChange = (presetId: McqPatternPresetId) => {
    if (presetId === 'custom') {
      setPatternConfig((prev) => ({ ...prev, preset: 'custom' }));
      return;
    }
    const found = MCQ_PATTERN_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setPatternConfig((prev) => ({
      preset: found.id,
      questionStartRegex: found.questionStartRegex,
      optionRegex: found.optionRegex,
      answerRegex: found.answerRegex,
      caseInsensitive: true,
      mergeEnGuPairs: prev.mergeEnGuPairs,
    }));
  };

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid .pdf file.');
      return;
    }

    setError(null);
    setExtraction(null);
    setExtracting(true);
    setProgress({ current: 0, total: 1 });
    setActiveTab('parsed');

    try {
      const result = await extractPdfText(file, (current, total) => {
        setProgress({ current, total });
      });
      setExtraction(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Failed to read PDF: ${err.message}`
          : 'Failed to read PDF. Make sure the file is not corrupted or password-protected.'
      );
    } finally {
      setExtracting(false);
      setProgress(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files?.[0] ?? null;
    void handleFileSelected(droppedFile);
  };

  const handleCopy = async () => {
    if (!filterResult) return;
    await navigator.clipboard.writeText(filterResult.filteredText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!filterResult || !extraction) return;
    const blob = new Blob([filterResult.filteredText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${extraction.fileName.replace(/\.pdf$/i, '')}-filtered.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setExtraction(null);
    setError(null);
    setProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const backTo = examPaperId ? `/exams/${examPaperId}/edit` : '/questions';
  const progressPercent =
    progress && progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to={backTo} className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
            ← {t('common.back')}
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{t('pdfImport.title')}</h1>
          <p className="text-sm text-slate-600">{t('pdfImport.subtitle')}</p>
        </div>

        {extraction && (
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t('pdfImport.uploadAnother')}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Upload Dropzone */}
      {!extraction && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-10 text-center shadow-xs transition-colors hover:border-slate-400"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => void handleFileSelected(e.target.files?.[0] ?? null)}
          />

          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
              />
            </svg>
          </div>

          <h2 className="mt-4 text-base font-semibold text-slate-900">
            {t('pdfImport.dropTitle')}
          </h2>
          <p className="mt-1 text-xs text-slate-500">{t('pdfImport.dropSubtitle')}</p>

          <button
            type="button"
            disabled={extracting}
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {extracting ? t('pdfImport.scanning') : t('pdfImport.selectPdf')}
          </button>

          {extracting && progress && (
            <div className="mx-auto mt-6 max-w-md space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <span>
                  {t('pdfImport.scanningPage', {
                    current: progress.current,
                    total: progress.total,
                  })}
                </span>
                <span>{progressPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Results Workspace */}
      {extraction && filterResult && (
        <>
          {extraction.isLikelyScanned && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
              <strong className="font-semibold">{t('pdfImport.scannedWarningTitle')}</strong>
              <p className="mt-1 text-xs">{t('pdfImport.scannedWarningBody')}</p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr] lg:items-stretch">
            {/* Left Sidebar: Compact PDF Summary + Pattern Regex + Noise Filters */}
            <div className="flex flex-col gap-4">
              {/* Compact PDF Summary Card */}
              <aside className="order-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                      {t('pdfImport.file')}
                    </div>
                    <div
                      className="truncate text-xs font-bold text-slate-900"
                      title={extraction.fileName}
                    >
                      {extraction.fileName}
                    </div>
                  </div>
                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {formatBytes(extraction.fileSizeBytes)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                    <div className="text-sm font-bold text-slate-900">{extraction.pageCount}</div>
                    <div className="text-[10px] text-slate-500">{t('pdfImport.pages')}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                    <div className="text-sm font-bold text-slate-900">{extraction.totalWords}</div>
                    <div className="text-[10px] text-slate-500">{t('pdfImport.words')}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                    <div className="text-sm font-bold text-slate-900">
                      {filterResult.removedLinesCount}
                    </div>
                    <div className="text-[10px] text-slate-500">{t('pdfImport.noiseRemoved')}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                    <div className="text-sm font-bold text-slate-900">
                      {extraction.totalImages}
                    </div>
                    <div className="text-[10px] text-slate-500">Images</div>
                  </div>
                  <div className="col-span-2 rounded-lg bg-slate-50 px-2 py-1.5">
                    <div className="text-sm font-bold uppercase text-slate-900">
                      {filterResult.detectedLanguage === 'mixed'
                        ? 'EN + GU'
                        : filterResult.detectedLanguage.toUpperCase()}
                    </div>
                    <div className="text-[10px] text-slate-500">{t('pdfImport.language')}</div>
                  </div>
                </div>

                {parseResult && !parseResult.error && (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    {parseResult.mergedPairsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => scrollToFirstMatching((q) => Boolean(q.isMerged))}
                        className="w-full rounded-lg bg-indigo-50 px-2.5 py-1.5 text-center text-[11px] font-medium text-indigo-700 transition-colors hover:bg-indigo-100 cursor-pointer"
                      >
                        {parseResult.mergedPairsCount} EN+GU pair(s) merged
                      </button>
                    )}
                    {duplicateCount > 0 && (
                      <button
                        type="button"
                        onClick={() => scrollToFirstMatching((q) => Boolean(q.isDuplicate))}
                        className="w-full rounded-lg bg-red-50 px-2.5 py-1.5 text-center text-[11px] font-medium text-red-700 transition-colors hover:bg-red-100 cursor-pointer"
                      >
                        {duplicateCount} duplicate(s) flagged
                      </button>
                    )}
                    <div className="grid grid-cols-2 gap-2 text-center text-xs">
                      <button
                        type="button"
                        disabled={readyCount === 0}
                        onClick={() => scrollToFirstMatching((q) => q.status === 'ready')}
                        className="rounded-lg bg-emerald-50 p-2 transition-colors hover:bg-emerald-100 disabled:cursor-default disabled:opacity-60 cursor-pointer"
                      >
                        <div className="text-base font-bold text-emerald-700">{readyCount}</div>
                        <div className="text-[10px] font-medium text-emerald-700">
                          Ready (4 opts)
                        </div>
                      </button>
                      <button
                        type="button"
                        disabled={needsReviewCount === 0}
                        onClick={() => scrollToFirstMatching((q) => q.status === 'needs_review')}
                        className="rounded-lg bg-amber-50 p-2 transition-colors hover:bg-amber-100 disabled:cursor-default disabled:opacity-60 cursor-pointer"
                      >
                        <div className="text-base font-bold text-amber-700">
                          {needsReviewCount}
                        </div>
                        <div className="text-[10px] font-medium text-amber-700">Needs Review</div>
                      </button>
                    </div>
                  </div>
                )}
              </aside>

              <aside className="order-2 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <h2 className="text-sm font-bold text-slate-900">{t('pdfImport.filterRules')}</h2>

                <div className="space-y-3 text-sm text-slate-700">
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={filterOptions.removeExamMetadataIds}
                      onChange={(e) =>
                        setFilterOptions((prev) => ({
                          ...prev,
                          removeExamMetadataIds: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span>
                      <span className="block font-medium">{t('pdfImport.ruleMetadata')}</span>
                      <span className="block text-xs text-slate-500">
                        Question ID, Option ID, Status, Chosen Option, Section
                      </span>
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={filterOptions.removePageNumbers}
                      onChange={(e) =>
                        setFilterOptions((prev) => ({
                          ...prev,
                          removePageNumbers: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span>
                      <span className="block font-medium">{t('pdfImport.rulePageNumbers')}</span>
                      <span className="block text-xs text-slate-500">
                        Page 1 of 10, - 1 -, 1/10
                      </span>
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={filterOptions.removeUrlsAndTimestamps}
                      onChange={(e) =>
                        setFilterOptions((prev) => ({
                          ...prev,
                          removeUrlsAndTimestamps: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span>
                      <span className="block font-medium">{t('pdfImport.ruleUrls')}</span>
                      <span className="block text-xs text-slate-500">
                        Links and print date/time lines
                      </span>
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={filterOptions.removeRepeatedHeadersFooters}
                      onChange={(e) =>
                        setFilterOptions((prev) => ({
                          ...prev,
                          removeRepeatedHeadersFooters: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span>
                      <span className="block font-medium">{t('pdfImport.ruleRepeated')}</span>
                      <span className="block text-xs text-slate-500">
                        {filterResult.repeatedLinesDetected.length > 0
                          ? `${filterResult.repeatedLinesDetected.length} repeated line(s) detected`
                          : 'Lines repeated on 50%+ of pages'}
                      </span>
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={filterOptions.collapseExtraSpaces}
                      onChange={(e) =>
                        setFilterOptions((prev) => ({
                          ...prev,
                          collapseExtraSpaces: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="font-medium">{t('pdfImport.ruleSpaces')}</span>
                  </label>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <label className="block text-xs font-semibold text-slate-700">
                    {t('pdfImport.customIgnoreLabel')}
                  </label>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {t('pdfImport.customIgnoreHint')}
                  </p>
                  <textarea
                    rows={4}
                    value={filterOptions.customIgnorePhrases}
                    onChange={(e) =>
                      setFilterOptions((prev) => ({
                        ...prev,
                        customIgnorePhrases: e.target.value,
                      }))
                    }
                    placeholder="e.g. Answer Key Not Released&#10;Confidential Copy"
                    className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </aside>

              {/* MCQ Pattern / Regex Section */}
              <aside className="order-1 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">

                {parseResult?.error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                    {parseResult.error}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">MCQ Pattern (Regex)</h2>
                  {parseResult && !parseResult.error && (
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {parseResult.questions.length} found
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Preset</label>
                  <select
                    value={patternConfig.preset}
                    onChange={(e) => handlePresetChange(e.target.value as McqPatternPresetId)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  >
                    {MCQ_PATTERN_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                    <option value="custom">Custom Regex</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Question Start Regex
                  </label>
                  <input
                    type="text"
                    value={patternConfig.questionStartRegex}
                    onChange={(e) =>
                      setPatternConfig((prev) => ({
                        ...prev,
                        preset: 'custom',
                        questionStartRegex: e.target.value,
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-[11px] focus:border-indigo-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">
                    Optional capture group 1 reads question text on the same line.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Option Line Regex
                  </label>
                  <input
                    type="text"
                    value={patternConfig.optionRegex}
                    onChange={(e) =>
                      setPatternConfig((prev) => ({
                        ...prev,
                        preset: 'custom',
                        optionRegex: e.target.value,
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-[11px] focus:border-indigo-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">
                    Capture group 1 extracts the option value (strips ID/prefix).
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Answer Regex (optional)
                  </label>
                  <input
                    type="text"
                    value={patternConfig.answerRegex}
                    onChange={(e) =>
                      setPatternConfig((prev) => ({
                        ...prev,
                        preset: 'custom',
                        answerRegex: e.target.value,
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-[11px] focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={patternConfig.caseInsensitive}
                    onChange={(e) =>
                      setPatternConfig((prev) => ({
                        ...prev,
                        caseInsensitive: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                  />
                  Case-insensitive matching
                </label>

                <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={patternConfig.mergeEnGuPairs}
                    onChange={(e) =>
                      setPatternConfig((prev) => ({
                        ...prev,
                        mergeEnGuPairs: e.target.checked,
                      }))
                    }
                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                  />
                  <span>
                    <span className="block font-medium">Merge EN + GU pairs</span>
                    <span className="block text-[10px] text-slate-500">
                      Combines a GU/image question right after an EN question into one card.
                    </span>
                  </span>
                </label>
              </aside>
            </div>

            {/* Preview Panel */}
            <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:h-0 lg:min-h-full">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
                <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('parsed')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${activeTab === 'parsed'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    Parsed MCQs ({editedQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('filtered')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${activeTab === 'filtered'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    {t('pdfImport.tabFiltered')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('raw')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${activeTab === 'raw'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    {t('pdfImport.tabRaw')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('removed')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${activeTab === 'removed'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    {t('pdfImport.tabRemoved')} ({filterResult.removedLinesCount})
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {copied ? t('imports.copied') : t('pdfImport.copyText')}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {t('pdfImport.downloadTxt')}
                  </button>
                </div>
              </div>

              {/* Selection & Bulk Import Bar */}
              {activeTab === 'parsed' && (editedQuestions.length > 0 || importSuccess) && (
                <div className="space-y-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
                  {importSuccess && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                      <span>{importSuccess}</span>
                      <Link
                        to={backTo}
                        className="rounded-md bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-700"
                      >
                        Go to {examPaperId ? 'Exam Paper' : 'Questions'} →
                      </Link>
                    </div>
                  )}
                  {editedQuestions.length > 0 && (
                    <>
                      {/* <div className="flex flex-wrap items-center gap-2 text-xs"> */}
                      <div className="flex flex-col text-xs gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={selectAllReady}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
                          >
                            Select Ready
                          </button>
                          <button
                            type="button"
                            onClick={deselectAll}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
                          >
                            Clear
                          </button>
                          {duplicateCount > 0 && (
                            <button
                              type="button"
                              onClick={removeAllDuplicates}
                              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-red-700"
                            >
                              Remove Duplicates ({duplicateCount})
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={importing || selectedCount === 0}
                            onClick={() => void handleImportSelected()}
                            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {importing
                              ? 'Adding...'
                              : `Add Selected (${selectedCount})`}
                          </button>
                        </div>
                        {/* </div> */}
                        <div className='flex flex-wrap gap-2'>
                          <span className="font-semibold text-emerald-700">
                            Selected: {selectedCount}
                          </span>
                          <span className="font-semibold text-slate-600">
                            Not Selected: {unselectedCount}
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="min-h-0 flex-1 overflow-auto p-5 max-lg:max-h-[700px]">
                {activeTab === 'parsed' && (
                  parseResult?.error ? (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {parseResult.error}
                    </div>
                  ) : editedQuestions.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No questions matched the current regex patterns. Try switching the preset or
                      adjusting the Question Start / Option regex in the left sidebar.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {editedQuestions.map((q) => {
                        const isEditing = editingId === q.id && draftQuestion !== null;
                        const totalImgs =
                          q.questionImageTokens.length + q.questionImageTokensGu.length;

                        if (isEditing && draftQuestion) {
                          return (
                            <article
                              id={`mcq-card-${q.id}`}
                              key={q.id}
                              className="space-y-4 rounded-lg border-2 border-indigo-500 bg-white p-4 shadow-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  Editing Q#{draftQuestion.index}
                                </span>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={cancelEditing}
                                    className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={saveEditing}
                                    className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>

                              {/* Editable Question Fields (EN + GU) */}
                              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div
                                  className={`space-y-2 rounded-lg p-1 -m-1 transition-colors ${
                                    dragOverSlot === 'q_en'
                                      ? 'bg-slate-100 ring-2 ring-dashed ring-slate-700'
                                      : ''
                                  }`}
                                  onDragOver={(e) => handleSlotDragOver(e, { kind: 'q_en' })}
                                  onDragLeave={() => handleSlotDragLeave({ kind: 'q_en' })}
                                  onDrop={(e) => handleSlotDrop(e, { kind: 'q_en' })}
                                  onPaste={(e) =>
                                    handleImagePaste(e, (token) =>
                                      setDraftQuestion((prev) =>
                                        prev ? addTokenToSlot(prev, { kind: 'q_en' }, token) : prev
                                      )
                                    )
                                  }
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <label className="block text-[11px] font-semibold uppercase text-slate-600">
                                      Question (English)
                                    </label>
                                    <label
                                      onDragOver={(e) => handleSlotDragOver(e, { kind: 'q_en' })}
                                      onDrop={(e) => handleSlotDrop(e, { kind: 'q_en' })}
                                      className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                      + Upload / Drop Image
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (f) {
                                            attachCustomImageFile(f, (token) =>
                                              setDraftQuestion((prev) =>
                                                prev
                                                  ? addTokenToSlot(prev, { kind: 'q_en' }, token)
                                                  : prev
                                              )
                                            );
                                          }
                                          e.target.value = '';
                                        }}
                                      />
                                    </label>
                                  </div>
                                  <textarea
                                    rows={3}
                                    value={draftQuestion.questionText}
                                    onChange={(e) =>
                                      setDraftQuestion((prev) =>
                                        prev ? { ...prev, questionText: e.target.value } : prev
                                      )
                                    }
                                    placeholder="English question text (or paste image with Ctrl+V)..."
                                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                                  />
                                  {draftQuestion.questionImageTokens.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                      {draftQuestion.questionImageTokens.map((token) => {
                                        const img = extraction.imagesByToken[token];
                                        if (!img) return null;
                                        return (
                                          <div key={token} className="relative inline-block">
                                            <img
                                              src={img.dataUrl}
                                              alt="Question EN"
                                              draggable
                                              onDragStart={(e) =>
                                                handleImageDragStart(e, token, { kind: 'q_en' })
                                              }
                                              title="Drag to move to any option or question"
                                              className="max-h-40 max-w-full cursor-grab rounded border border-slate-200 bg-white object-contain p-1 active:cursor-grabbing"
                                            />
                                            <button
                                              type="button"
                                              title="Remove image"
                                              onClick={() =>
                                                setDraftQuestion((prev) =>
                                                  prev
                                                    ? removeTokenFromSlot(
                                                        prev,
                                                        { kind: 'q_en' },
                                                        token
                                                      )
                                                    : prev
                                                )
                                              }
                                              className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-slate-900 text-[10px] font-bold text-white shadow hover:bg-slate-700"
                                            >
                                              ✕
                                            </button>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>

                                <div
                                  className={`space-y-2 rounded-lg p-1 -m-1 transition-colors ${
                                    dragOverSlot === 'q_gu'
                                      ? 'bg-slate-100 ring-2 ring-dashed ring-slate-700'
                                      : ''
                                  }`}
                                  onDragOver={(e) => handleSlotDragOver(e, { kind: 'q_gu' })}
                                  onDragLeave={() => handleSlotDragLeave({ kind: 'q_gu' })}
                                  onDrop={(e) => handleSlotDrop(e, { kind: 'q_gu' })}
                                  onPaste={(e) =>
                                    handleImagePaste(e, (token) =>
                                      setDraftQuestion((prev) =>
                                        prev ? addTokenToSlot(prev, { kind: 'q_gu' }, token) : prev
                                      )
                                    )
                                  }
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <label className="block text-[11px] font-semibold uppercase text-slate-600">
                                      Question (Gujarati)
                                    </label>
                                    <label
                                      onDragOver={(e) => handleSlotDragOver(e, { kind: 'q_gu' })}
                                      onDrop={(e) => handleSlotDrop(e, { kind: 'q_gu' })}
                                      className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                      + Upload / Drop Image
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (f) {
                                            attachCustomImageFile(f, (token) =>
                                              setDraftQuestion((prev) =>
                                                prev
                                                  ? addTokenToSlot(prev, { kind: 'q_gu' }, token)
                                                  : prev
                                              )
                                            );
                                          }
                                          e.target.value = '';
                                        }}
                                      />
                                    </label>
                                  </div>
                                  <textarea
                                    rows={3}
                                    value={draftQuestion.questionTextGu}
                                    onChange={(e) =>
                                      setDraftQuestion((prev) =>
                                        prev ? { ...prev, questionTextGu: e.target.value } : prev
                                      )
                                    }
                                    placeholder="Gujarati question text (or paste image with Ctrl+V)..."
                                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                                  />
                                  {draftQuestion.questionImageTokensGu.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                      {draftQuestion.questionImageTokensGu.map((token) => {
                                        const img = extraction.imagesByToken[token];
                                        if (!img) return null;
                                        return (
                                          <div key={token} className="relative inline-block">
                                            <img
                                              src={img.dataUrl}
                                              alt="Question GU"
                                              draggable
                                              onDragStart={(e) =>
                                                handleImageDragStart(e, token, { kind: 'q_gu' })
                                              }
                                              title="Drag to move to any option or question"
                                              className="max-h-40 max-w-full cursor-grab rounded border border-slate-200 bg-white object-contain p-1 active:cursor-grabbing"
                                            />
                                            <button
                                              type="button"
                                              title="Remove image"
                                              onClick={() =>
                                                setDraftQuestion((prev) =>
                                                  prev
                                                    ? removeTokenFromSlot(
                                                        prev,
                                                        { kind: 'q_gu' },
                                                        token
                                                      )
                                                    : prev
                                                )
                                              }
                                              className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-slate-900 text-[10px] font-bold text-white shadow hover:bg-slate-700"
                                            >
                                              ✕
                                            </button>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Always 4 Editable Options (A-D) */}
                              <div className="space-y-2">
                                <div className="text-[11px] font-semibold uppercase text-slate-600">
                                  Options (4 required — select correct answer, or paste image with Ctrl+V)
                                </div>
                                {[0, 1, 2, 3].map((idx) => {
                                  const opt = draftQuestion.options[idx]!;
                                  const isAnswer = draftQuestion.correctOptionIndex === idx;
                                  return (
                                    <div
                                      key={idx}
                                      className={`grid grid-cols-1 gap-2 rounded-lg border p-2.5 md:grid-cols-[auto_1fr_1fr] ${isAnswer
                                        ? 'border-emerald-400 bg-emerald-50/40'
                                        : 'border-slate-200 bg-slate-50/50'
                                        }`}
                                    >
                                      <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-700 md:pt-1.5">
                                        <input
                                          type="radio"
                                          name={`correct-${draftQuestion.index}`}
                                          checked={isAnswer}
                                          onChange={() =>
                                            setDraftQuestion((prev) =>
                                              prev
                                                ? { ...prev, correctOptionIndex: idx }
                                                : prev
                                            )
                                          }
                                          className="h-3.5 w-3.5 text-emerald-600"
                                        />
                                        {OPTION_LABELS[idx]}
                                      </label>

                                      {/* EN Option */}
                                      <div
                                        className={`space-y-1.5 rounded p-0.5 transition-colors ${
                                          dragOverSlot === `opt_en_${idx}`
                                            ? 'bg-slate-200/70 ring-2 ring-dashed ring-slate-700'
                                            : ''
                                        }`}
                                        onDragOver={(e) =>
                                          handleSlotDragOver(e, {
                                            kind: 'opt_en',
                                            optionIndex: idx,
                                          })
                                        }
                                        onDragLeave={() =>
                                          handleSlotDragLeave({
                                            kind: 'opt_en',
                                            optionIndex: idx,
                                          })
                                        }
                                        onDrop={(e) =>
                                          handleSlotDrop(e, {
                                            kind: 'opt_en',
                                            optionIndex: idx,
                                          })
                                        }
                                        onPaste={(e) =>
                                          handleImagePaste(e, (token) =>
                                            setDraftQuestion((prev) =>
                                              prev
                                                ? addTokenToSlot(
                                                    prev,
                                                    { kind: 'opt_en', optionIndex: idx },
                                                    token
                                                  )
                                                : prev
                                            )
                                          )
                                        }
                                      >
                                        <div className="flex items-center gap-1.5">
                                          <input
                                            type="text"
                                            value={opt.text}
                                            onChange={(e) =>
                                              setDraftQuestion((prev) => {
                                                if (!prev) return prev;
                                                const nextOpts = prev.options.map((o, i) =>
                                                  i === idx ? { ...o, text: e.target.value } : o
                                                );
                                                return { ...prev, options: nextOpts };
                                              })
                                            }
                                            placeholder={`Option ${OPTION_LABELS[idx]} (EN)`}
                                            className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                                          />
                                          <label
                                            onDragOver={(e) =>
                                              handleSlotDragOver(e, {
                                                kind: 'opt_en',
                                                optionIndex: idx,
                                              })
                                            }
                                            onDrop={(e) =>
                                              handleSlotDrop(e, {
                                                kind: 'opt_en',
                                                optionIndex: idx,
                                              })
                                            }
                                            title={`Upload or drop image for Option ${OPTION_LABELS[idx]} (EN)`}
                                            className={`shrink-0 cursor-pointer rounded border px-2 py-1.5 text-[10px] font-medium transition-colors ${
                                              dragOverSlot === `opt_en_${idx}`
                                                ? 'border-slate-900 bg-slate-900 text-white'
                                                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                                            }`}
                                          >
                                            + Img
                                            <input
                                              type="file"
                                              accept="image/*"
                                              className="hidden"
                                              onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                if (f) {
                                                  attachCustomImageFile(f, (token) =>
                                                    setDraftQuestion((prev) =>
                                                      prev
                                                        ? addTokenToSlot(
                                                            prev,
                                                            { kind: 'opt_en', optionIndex: idx },
                                                            token
                                                          )
                                                        : prev
                                                    )
                                                  );
                                                }
                                                e.target.value = '';
                                              }}
                                            />
                                          </label>
                                        </div>
                                        {opt.imageTokens.length > 0 && (
                                          <div className="flex flex-wrap gap-2 pt-1">
                                            {opt.imageTokens.map((token) => {
                                              const img = extraction.imagesByToken[token];
                                              if (!img) return null;
                                              return (
                                                <div key={token} className="relative inline-block">
                                                  <img
                                                    src={img.dataUrl}
                                                    alt={`Option ${OPTION_LABELS[idx]} EN`}
                                                    draggable
                                                    onDragStart={(e) =>
                                                      handleImageDragStart(e, token, {
                                                        kind: 'opt_en',
                                                        optionIndex: idx,
                                                      })
                                                    }
                                                    title="Drag to move to another option or question"
                                                    className="max-h-16 max-w-full cursor-grab rounded border border-slate-200 bg-white object-contain p-0.5 active:cursor-grabbing"
                                                  />
                                                  <button
                                                    type="button"
                                                    title="Remove image"
                                                    onClick={() =>
                                                      setDraftQuestion((prev) =>
                                                        prev
                                                          ? removeTokenFromSlot(
                                                              prev,
                                                              { kind: 'opt_en', optionIndex: idx },
                                                              token
                                                            )
                                                          : prev
                                                      )
                                                    }
                                                    className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-slate-900 text-[9px] font-bold text-white shadow hover:bg-slate-700"
                                                  >
                                                    ✕
                                                  </button>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </div>

                                      {/* GU Option */}
                                      <div
                                        className={`space-y-1.5 rounded p-0.5 transition-colors ${
                                          dragOverSlot === `opt_gu_${idx}`
                                            ? 'bg-slate-200/70 ring-2 ring-dashed ring-slate-700'
                                            : ''
                                        }`}
                                        onDragOver={(e) =>
                                          handleSlotDragOver(e, {
                                            kind: 'opt_gu',
                                            optionIndex: idx,
                                          })
                                        }
                                        onDragLeave={() =>
                                          handleSlotDragLeave({
                                            kind: 'opt_gu',
                                            optionIndex: idx,
                                          })
                                        }
                                        onDrop={(e) =>
                                          handleSlotDrop(e, {
                                            kind: 'opt_gu',
                                            optionIndex: idx,
                                          })
                                        }
                                        onPaste={(e) =>
                                          handleImagePaste(e, (token) =>
                                            setDraftQuestion((prev) =>
                                              prev
                                                ? addTokenToSlot(
                                                    prev,
                                                    { kind: 'opt_gu', optionIndex: idx },
                                                    token
                                                  )
                                                : prev
                                            )
                                          )
                                        }
                                      >
                                        <div className="flex items-center gap-1.5">
                                          <input
                                            type="text"
                                            value={opt.textGu ?? ''}
                                            onChange={(e) =>
                                              setDraftQuestion((prev) => {
                                                if (!prev) return prev;
                                                const nextOpts = prev.options.map((o, i) =>
                                                  i === idx ? { ...o, textGu: e.target.value } : o
                                                );
                                                return { ...prev, options: nextOpts };
                                              })
                                            }
                                            placeholder={`Option ${OPTION_LABELS[idx]} (GU)`}
                                            className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                                          />
                                          <label
                                            onDragOver={(e) =>
                                              handleSlotDragOver(e, {
                                                kind: 'opt_gu',
                                                optionIndex: idx,
                                              })
                                            }
                                            onDrop={(e) =>
                                              handleSlotDrop(e, {
                                                kind: 'opt_gu',
                                                optionIndex: idx,
                                              })
                                            }
                                            title={`Upload or drop image for Option ${OPTION_LABELS[idx]} (GU)`}
                                            className={`shrink-0 cursor-pointer rounded border px-2 py-1.5 text-[10px] font-medium transition-colors ${
                                              dragOverSlot === `opt_gu_${idx}`
                                                ? 'border-slate-900 bg-slate-900 text-white'
                                                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                                            }`}
                                          >
                                            + Img
                                            <input
                                              type="file"
                                              accept="image/*"
                                              className="hidden"
                                              onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                if (f) {
                                                  attachCustomImageFile(f, (token) =>
                                                    setDraftQuestion((prev) =>
                                                      prev
                                                        ? addTokenToSlot(
                                                            prev,
                                                            { kind: 'opt_gu', optionIndex: idx },
                                                            token
                                                          )
                                                        : prev
                                                    )
                                                  );
                                                }
                                                e.target.value = '';
                                              }}
                                            />
                                          </label>
                                        </div>
                                        {(opt.imageTokensGu ?? []).length > 0 && (
                                          <div className="flex flex-wrap gap-2 pt-1">
                                            {(opt.imageTokensGu ?? []).map((token) => {
                                              const img = extraction.imagesByToken[token];
                                              if (!img) return null;
                                              return (
                                                <div key={token} className="relative inline-block">
                                                  <img
                                                    src={img.dataUrl}
                                                    alt={`Option ${OPTION_LABELS[idx]} GU`}
                                                    draggable
                                                    onDragStart={(e) =>
                                                      handleImageDragStart(e, token, {
                                                        kind: 'opt_gu',
                                                        optionIndex: idx,
                                                      })
                                                    }
                                                    title="Drag to move to another option or question"
                                                    className="max-h-16 max-w-full cursor-grab rounded border border-slate-200 bg-white object-contain p-0.5 active:cursor-grabbing"
                                                  />
                                                  <button
                                                    type="button"
                                                    title="Remove image"
                                                    onClick={() =>
                                                      setDraftQuestion((prev) =>
                                                        prev
                                                          ? removeTokenFromSlot(
                                                              prev,
                                                              { kind: 'opt_gu', optionIndex: idx },
                                                              token
                                                            )
                                                          : prev
                                                      )
                                                    }
                                                    className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-slate-900 text-[9px] font-bold text-white shadow hover:bg-slate-700"
                                                  >
                                                    ✕
                                                  </button>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </article>
                          );
                        }

                        const isReady = q.status === 'ready';
                        const isChecked = isReady && selectedIds.has(q.id);
                        const isHighlighted = highlightedId === q.id;

                        return (
                          <article
                            id={`mcq-card-${q.id}`}
                            key={q.id}
                            className={`rounded-lg border p-4 space-y-3 transition-shadow ${
                              isHighlighted ? 'ring-2 ring-indigo-500 ring-offset-1' : ''
                            } ${q.isDuplicate
                              ? 'border-red-200 bg-red-50/30'
                              : isReady
                                ? 'border-slate-200 bg-white'
                                : 'border-amber-200 bg-amber-50/40'
                              }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={!isReady}
                                  onChange={() => toggleSelectQuestion(q)}
                                  title={
                                    isReady
                                      ? 'Select question to import'
                                      : 'Fix missing fields/answer before selecting'
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                                />
                                <span className="font-bold text-slate-900">Q#{q.index}</span>
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                                  {q.language === 'mixed' ? 'EN + GU' : q.language.toUpperCase()}
                                </span>
                                {q.isDuplicate && (
                                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                                    Duplicate{q.duplicateOfIndex ? ` of #${q.duplicateOfIndex}` : ''}
                                  </span>
                                )}
                                {totalImgs > 0 && (
                                  <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                                    {totalImgs} img
                                  </span>
                                )}
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${isReady
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-100 text-amber-800'
                                    }`}
                                >
                                  {isReady ? 'Ready' : q.issues.join(' · ')}
                                </span>
                              </div>

                              <div className="flex gap-1.5">
                                {q.isMerged && (
                                  <button
                                    type="button"
                                    onClick={() => separateMergedQuestion(q)}
                                    className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                                  >
                                    Separate
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => startEditing(q)}
                                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeQuestion(q.id)}
                                  className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>

                            {/* Question Content (EN) */}
                            {(q.questionText || q.questionImageTokens.length > 0) && (
                              <div className="space-y-2">
                                {q.questionText && (
                                  <p className="whitespace-pre-line text-sm font-medium text-slate-900">
                                    {q.questionText}
                                  </p>
                                )}
                                {q.questionImageTokens.map((token) => {
                                  const img = extraction.imagesByToken[token];
                                  if (!img) return null;
                                  return (
                                    <img
                                      key={token}
                                      src={img.dataUrl}
                                      alt={`Question ${q.index}`}
                                      className="max-h-64 max-w-full rounded-lg border border-slate-200 bg-white object-contain p-1"
                                    />
                                  );
                                })}
                              </div>
                            )}

                            {/* Question Content (GU) */}
                            {(q.questionTextGu || q.questionImageTokensGu.length > 0) && (
                              <div className="space-y-2 border-t border-slate-100 pt-2">
                                {q.questionTextGu && (
                                  <p className="whitespace-pre-line text-sm font-medium text-slate-900">
                                    {q.questionTextGu}
                                  </p>
                                )}
                                {q.questionImageTokensGu.map((token) => {
                                  const img = extraction.imagesByToken[token];
                                  if (!img) return null;
                                  return (
                                    <img
                                      key={token}
                                      src={img.dataUrl}
                                      alt={`Question ${q.index} GU`}
                                      className="max-h-64 max-w-full rounded-lg border border-slate-200 bg-white object-contain p-1"
                                    />
                                  );
                                })}
                              </div>
                            )}

                            {!q.questionText &&
                              !q.questionTextGu &&
                              totalImgs === 0 && (
                                <p className="text-sm italic text-slate-400">(Empty)</p>
                              )}

                            {/* Options */}
                            {q.options.length > 0 && (
                              <ul className="grid grid-cols-1 gap-1.5 text-xs text-slate-700 sm:grid-cols-2">
                                {q.options.map((opt, idx) => {
                                  const isAnswer = q.correctOptionIndex === idx;
                                  return (
                                    <li
                                      key={idx}
                                      className={`rounded-md border px-2.5 py-2 space-y-1.5 ${isAnswer
                                        ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800'
                                        : 'border-slate-200 bg-slate-50/60'
                                        }`}
                                    >
                                      <div className="flex items-start gap-1.5">
                                        <span className="font-bold">
                                          {OPTION_LABELS[idx] ?? idx + 1}.
                                        </span>
                                        <div className="min-w-0 flex-1 space-y-0.5">
                                          {opt.text && <div>{opt.text}</div>}
                                          {opt.textGu && (
                                            <div className={opt.text ? 'text-slate-600' : ''}>
                                              {opt.textGu}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                      {(opt.imageTokens.length > 0 ||
                                        (opt.imageTokensGu?.length ?? 0) > 0) && (
                                          <div className="space-y-1 pl-4">
                                            {[...opt.imageTokens, ...(opt.imageTokensGu ?? [])].map(
                                              (token) => {
                                                const img = extraction.imagesByToken[token];
                                                if (!img) return null;
                                                return (
                                                  <img
                                                    key={token}
                                                    src={img.dataUrl}
                                                    alt={`Option ${OPTION_LABELS[idx] ?? idx + 1}`}
                                                    className="max-h-24 max-w-full rounded border border-slate-200 bg-white object-contain p-0.5"
                                                  />
                                                );
                                              }
                                            )}
                                          </div>
                                        )}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )
                )}

                {activeTab === 'filtered' && (
                  <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800">
                    {filterResult.filteredText || t('pdfImport.emptyText')}
                  </pre>
                )}

                {activeTab === 'raw' && (
                  <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-700">
                    {extraction.fullText || t('pdfImport.emptyText')}
                  </pre>
                )}

                {activeTab === 'removed' && (
                  filterResult.removedLines.length === 0 ? (
                    <p className="text-sm text-slate-500">{t('pdfImport.noRemovedLines')}</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-xs">
                      {filterResult.removedLines.map((entry, idx) => (
                        <li key={idx} className="flex flex-wrap items-start justify-between gap-2 py-2">
                          <span className="min-w-0 flex-1 break-words font-mono text-slate-700">
                            {entry.line}
                          </span>
                          <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                            P{entry.pageNumber} · {entry.reason}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

