import { detectTextLanguage, type DetectedTextLanguage } from './filterPdfText';

export type McqPatternPresetId = 'tcs_gsssb' | 'standard' | 'custom';

export interface McqPatternConfig {
  preset: McqPatternPresetId;
  questionStartRegex: string;
  optionRegex: string;
  answerRegex: string;
  caseInsensitive: boolean;
  mergeEnGuPairs: boolean;
}

export interface McqPatternPreset {
  id: Exclude<McqPatternPresetId, 'custom'>;
  label: string;
  questionStartRegex: string;
  optionRegex: string;
  answerRegex: string;
}

export const MCQ_PATTERN_PRESETS: McqPatternPreset[] = [
  {
    id: 'tcs_gsssb',
    label: 'TCS / GSSSB Response Sheet',
    questionStartRegex: '^Question\\s*Number\\s*:\\s*\\d+\\s+Question\\s*Id\\s*:\\s*\\d+(?:\\s*(.*))?$',
    optionRegex: '^(?:Options?\\s*[:\\-]?\\s*)?(?:\\d{6,}[\\.\\)]\\s*)(.+)$',
    answerRegex: '^(?:Correct\\s*(?:Answer|Option)|Ans(?:wer)?)\\s*[:\\-]\\s*([A-Da-d1-4])\\b',
  },
  {
    id: 'standard',
    label: 'Standard (Q.1 / 1. & A. / (A))',
    questionStartRegex: '^(?:Q(?:uestion)?\\.?\\s*\\d+|\\d+[\\.\\)])\\s*(.*)$',
    optionRegex: '^(?:\\(?[A-Da-d1-4][\\.\\)])\\s+(.+)$',
    answerRegex: '^(?:Correct\\s*(?:Answer|Option)|Ans(?:wer)?)\\s*[:\\-]\\s*([A-Da-d1-4])\\b',
  },
];

export const DEFAULT_MCQ_PATTERN_CONFIG: McqPatternConfig = {
  preset: 'tcs_gsssb',
  questionStartRegex: MCQ_PATTERN_PRESETS[0]!.questionStartRegex,
  optionRegex: MCQ_PATTERN_PRESETS[0]!.optionRegex,
  answerRegex: MCQ_PATTERN_PRESETS[0]!.answerRegex,
  caseInsensitive: true,
  mergeEnGuPairs: true,
};

export interface ParsedMcqOption {
  text: string;
  imageTokens: string[];
  textGu?: string;
  imageTokensGu?: string[];
}

export interface ParsedMcqQuestion {
  id: string;
  index: number;
  questionText: string;
  questionImageTokens: string[];
  questionTextGu: string;
  questionImageTokensGu: string[];
  options: ParsedMcqOption[];
  correctOptionIndex: number | null;
  language: DetectedTextLanguage;
  status: 'ready' | 'needs_review';
  issues: string[];
  isMerged?: boolean;
  isDuplicate?: boolean;
  duplicateOfIndex?: number | null;
}

export interface McqParseResult {
  questions: ParsedMcqQuestion[];
  readyCount: number;
  needsReviewCount: number;
  mergedPairsCount: number;
  duplicateCount: number;
  error: string | null;
}

const IMAGE_TOKEN_RE = /\[\[IMG:[^\]]+\]\]/g;
const CORRECT_MARKER_RE = /\[\[CORRECT\]\]/g;

function extractImageTokens(input: string): {
  cleanText: string;
  tokens: string[];
  isCorrect: boolean;
} {
  const isCorrect = CORRECT_MARKER_RE.test(input);
  CORRECT_MARKER_RE.lastIndex = 0;
  const tokens = input.match(IMAGE_TOKEN_RE) ?? [];
  const cleanText = input
    .replace(CORRECT_MARKER_RE, '')
    .replace(IMAGE_TOKEN_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { cleanText, tokens, isCorrect };
}

function parseAnswerIndex(raw: string): number | null {
  const norm = raw.trim().toUpperCase();
  if (norm === 'A' || norm === '1') return 0;
  if (norm === 'B' || norm === '2') return 1;
  if (norm === 'C' || norm === '3') return 2;
  if (norm === 'D' || norm === '4') return 3;
  return null;
}

function compileRegex(
  pattern: string,
  flags: string,
  label: string
): { regex: RegExp | null; error: string | null } {
  if (!pattern.trim()) {
    return { regex: null, error: `${label} cannot be empty.` };
  }
  try {
    return { regex: new RegExp(pattern, flags), error: null };
  } catch (err) {
    return {
      regex: null,
      error: `Invalid ${label}: ${err instanceof Error ? err.message : 'Syntax error'}`,
    };
  }
}

export function evaluateParsedQuestion(
  q: Omit<ParsedMcqQuestion, 'status' | 'issues' | 'isDuplicate' | 'duplicateOfIndex'>
): {
  status: 'ready' | 'needs_review';
  issues: string[];
} {
  const issues: string[] = [];
  const hasEnQ = Boolean(q.questionText.trim() || q.questionImageTokens.length > 0);
  const hasGuQ = Boolean(q.questionTextGu.trim() || q.questionImageTokensGu.length > 0);

  if (!hasEnQ && !hasGuQ) {
    issues.push('Missing question text/image');
  }

  const enOptCount = q.options.filter(
    (o) => o.text.trim().length > 0 || o.imageTokens.length > 0
  ).length;
  const guOptCount = q.options.filter(
    (o) => (o.textGu?.trim().length ?? 0) > 0 || (o.imageTokensGu?.length ?? 0) > 0
  ).length;

  if (hasEnQ && hasGuQ) {
    if (enOptCount !== 4) {
      issues.push(`EN has ${enOptCount}/4 options`);
    }
    if (guOptCount !== 4) {
      issues.push(`GU has ${guOptCount}/4 options`);
    }
  } else {
    const validOptions = q.options.filter(
      (o) =>
        o.text.trim().length > 0 ||
        o.imageTokens.length > 0 ||
        (o.textGu?.trim().length ?? 0) > 0 ||
        (o.imageTokensGu?.length ?? 0) > 0
    );

    if (validOptions.length !== 4) {
      issues.push(`Found ${validOptions.length} option(s) (expected 4)`);
    }
  }

  if (
    q.correctOptionIndex === null ||
    q.correctOptionIndex < 0 ||
    q.correctOptionIndex > 3
  ) {
    issues.push('Missing correct answer');
  }

  return {
    status: issues.length === 0 ? 'ready' : 'needs_review',
    issues,
  };
}

function normalizeForDuplicateCheck(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s"'`“”‘’.,!?;:()\[\]{}\-–—_\/\\]+/g, ' ')
    .trim();
}

export function markDuplicateQuestions(questions: ParsedMcqQuestion[]): ParsedMcqQuestion[] {
  const seenEn = new Map<string, number>();
  const seenGu = new Map<string, number>();

  return questions.map((q) => {
    const enKey = normalizeForDuplicateCheck(q.questionText);
    const guKey = normalizeForDuplicateCheck(q.questionTextGu);

    let duplicateOfIndex: number | null = null;
    if (enKey.length >= 6 && seenEn.has(enKey)) {
      duplicateOfIndex = seenEn.get(enKey)!;
    } else if (guKey.length >= 6 && seenGu.has(guKey)) {
      duplicateOfIndex = seenGu.get(guKey)!;
    }

    if (duplicateOfIndex === null) {
      if (enKey.length >= 6) seenEn.set(enKey, q.index);
      if (guKey.length >= 6) seenGu.set(guKey, q.index);
    }

    return {
      ...q,
      isDuplicate: duplicateOfIndex !== null,
      duplicateOfIndex,
    };
  });
}

const GUJARATI_CHAR_RE = /[\u0A80-\u0AFF]/;

function hasGujaratiText(text: string): boolean {
  return GUJARATI_CHAR_RE.test(text);
}

let nextQuestionUid = 1;
export function createQuestionId(): string {
  return `pdfq_${nextQuestionUid++}`;
}

export function splitMergedQuestion(q: ParsedMcqQuestion): [ParsedMcqQuestion, ParsedMcqQuestion] {
  const enBase = {
    id: createQuestionId(),
    index: q.index,
    questionText: q.questionText,
    questionImageTokens: q.questionImageTokens,
    questionTextGu: '',
    questionImageTokensGu: [],
    options: q.options.map((o) => ({
      text: o.text,
      imageTokens: o.imageTokens,
    })),
    correctOptionIndex: q.correctOptionIndex,
    language: 'en' as DetectedTextLanguage,
    isMerged: false,
  };

  const guBase = {
    id: createQuestionId(),
    index: q.index + 1,
    questionText: '',
    questionImageTokens: [],
    questionTextGu: q.questionTextGu,
    questionImageTokensGu: q.questionImageTokensGu,
    options: q.options.map((o) => ({
      text: '',
      imageTokens: [],
      textGu: o.textGu ?? '',
      imageTokensGu: o.imageTokensGu ?? [],
    })),
    correctOptionIndex: q.correctOptionIndex,
    language: 'gu' as DetectedTextLanguage,
    isMerged: false,
  };

  return [
    { ...enBase, ...evaluateParsedQuestion(enBase) },
    { ...guBase, ...evaluateParsedQuestion(guBase) },
  ];
}

function isImageOnlyBlock(q: ParsedMcqQuestion): boolean {
  const hasText =
    q.questionText.trim().length > 0 || q.options.some((o) => o.text.trim().length > 0);
  const hasImages =
    q.questionImageTokens.length > 0 || q.options.some((o) => o.imageTokens.length > 0);
  return !hasText && hasImages;
}

export function parseMcqsByPattern(text: string, config: McqPatternConfig): McqParseResult {
  const flags = config.caseInsensitive ? 'i' : '';

  const qCompiled = compileRegex(config.questionStartRegex, flags, 'Question Start Regex');
  if (qCompiled.error || !qCompiled.regex) {
    return {
      questions: [],
      readyCount: 0,
      needsReviewCount: 0,
      mergedPairsCount: 0,
      duplicateCount: 0,
      error: qCompiled.error,
    };
  }

  const optCompiled = compileRegex(config.optionRegex, flags, 'Option Regex');
  if (optCompiled.error || !optCompiled.regex) {
    return {
      questions: [],
      readyCount: 0,
      needsReviewCount: 0,
      mergedPairsCount: 0,
      duplicateCount: 0,
      error: optCompiled.error,
    };
  }

  let answerRegex: RegExp | null = null;
  if (config.answerRegex.trim()) {
    const aCompiled = compileRegex(config.answerRegex, flags, 'Answer Regex');
    if (aCompiled.error) {
      return {
        questions: [],
        readyCount: 0,
        needsReviewCount: 0,
        mergedPairsCount: 0,
        duplicateCount: 0,
        error: aCompiled.error,
      };
    }
    answerRegex = aCompiled.regex;
  }

  const questionStartRe = qCompiled.regex;
  const optionRe = optCompiled.regex;

  const lines = text.split('\n');
  const blocks: Array<{
    questionLines: string[];
    questionImageTokens: string[];
    options: ParsedMcqOption[];
    correctOptionIndex: number | null;
  }> = [];

  let current: {
    questionLines: string[];
    questionImageTokens: string[];
    options: ParsedMcqOption[];
    correctOptionIndex: number | null;
    seenOption: boolean;
  } | null = null;

  const flushCurrent = () => {
    if (!current) return;
    if (
      current.questionLines.length > 0 ||
      current.questionImageTokens.length > 0 ||
      current.options.length > 0
    ) {
      blocks.push({
        questionLines: current.questionLines,
        questionImageTokens: current.questionImageTokens,
        options: current.options,
        correctOptionIndex: current.correctOptionIndex,
      });
    }
    current = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (current && !current.seenOption && /^options?\s*[:\-]?$/i.test(line)) {
      continue;
    }

    const qMatch = line.match(questionStartRe);
    if (qMatch) {
      flushCurrent();
      const inlineRaw = (qMatch[1] ?? '').trim();
      const { cleanText, tokens } = extractImageTokens(inlineRaw);
      current = {
        questionLines: cleanText ? [cleanText] : [],
        questionImageTokens: tokens,
        options: [],
        correctOptionIndex: null,
        seenOption: false,
      };
      continue;
    }

    if (!current) continue;

    if (answerRegex) {
      const aMatch = line.match(answerRegex);
      if (aMatch && aMatch[1]) {
        const idx = parseAnswerIndex(aMatch[1]);
        if (idx !== null) {
          current.correctOptionIndex = idx;
          continue;
        }
      }
    }

    const lineHasCorrect = CORRECT_MARKER_RE.test(line);
    CORRECT_MARKER_RE.lastIndex = 0;
    const matchLine = lineHasCorrect ? line.replace(CORRECT_MARKER_RE, '').replace(/\s+/g, ' ').trim() : line;

    const optMatch = matchLine.match(optionRe);
    if (optMatch) {
      const optRaw = (optMatch[1] ?? optMatch[0] ?? '').trim();
      const { cleanText, tokens, isCorrect } = extractImageTokens(optRaw);
      if (cleanText || tokens.length > 0) {
        const nextIndex = current.options.length;
        current.options.push({
          text: cleanText,
          imageTokens: tokens,
        });
        if (isCorrect || lineHasCorrect) {
          current.correctOptionIndex = nextIndex;
        }
        current.seenOption = true;
      }
      continue;
    }

    const { cleanText, tokens, isCorrect } = extractImageTokens(line);
    if (!current.seenOption) {
      if (cleanText) current.questionLines.push(cleanText);
      if (tokens.length > 0) current.questionImageTokens.push(...tokens);
    } else if (current.options.length > 0) {
      const lastOptIdx = current.options.length - 1;
      const lastOpt = current.options[lastOptIdx]!;
      if (isCorrect) {
        current.correctOptionIndex = lastOptIdx;
      }
      if (cleanText) {
        lastOpt.text = lastOpt.text ? `${lastOpt.text} ${cleanText}` : cleanText;
      }
      if (tokens.length > 0) {
        lastOpt.imageTokens.push(...tokens);
      }
    }
  }

  flushCurrent();

  // First pass: map each raw block
  // Rule: if ANY Gujarati character exists in the question (or block), classify strictly as 'gu'
  const rawQuestions: ParsedMcqQuestion[] = blocks.map((block, i) => {
    const questionText = block.questionLines.join('\n').trim();
    const options = block.options.filter(
      (o) => o.text.trim().length > 0 || o.imageTokens.length > 0
    );
    const combinedText = [questionText, ...options.map((o) => o.text)].join(' ');
    const language: DetectedTextLanguage = hasGujaratiText(questionText)
      ? 'gu'
      : hasGujaratiText(combinedText)
        ? 'gu'
        : detectTextLanguage(combinedText) === 'gu'
          ? 'gu'
          : 'en';

    const base = {
      id: createQuestionId(),
      index: i + 1,
      questionText: language === 'gu' ? '' : questionText,
      questionImageTokens: language === 'gu' ? [] : block.questionImageTokens,
      questionTextGu: language === 'gu' ? questionText : '',
      questionImageTokensGu: language === 'gu' ? block.questionImageTokens : [],
      options:
        language === 'gu'
          ? options.map((o) => ({
              text: '',
              imageTokens: [],
              textGu: o.text,
              imageTokensGu: o.imageTokens,
            }))
          : options,
      correctOptionIndex: block.correctOptionIndex,
      language,
      isMerged: false,
    };

    return {
      ...base,
      ...evaluateParsedQuestion(base),
    };
  });

  // Second pass: optionally merge adjacent EN + GU (or EN + image-only GU) pairs
  let finalQuestions: ParsedMcqQuestion[] = [];
  let mergedPairsCount = 0;

  if (config.mergeEnGuPairs) {
    for (let i = 0; i < rawQuestions.length; i++) {
      const curr = rawQuestions[i]!;
      const next = rawQuestions[i + 1];

      const currIsEnOnly =
        curr.language === 'en' &&
        !curr.questionTextGu &&
        curr.questionImageTokensGu.length === 0 &&
        !isImageOnlyBlock(curr);

      const nextIsGuOrImageOnly =
        Boolean(next) && (next!.language === 'gu' || isImageOnlyBlock(next!));

      if (currIsEnOnly && nextIsGuOrImageOnly && next) {
        const optionCount = Math.max(curr.options.length, next.options.length);
        const mergedOptions: ParsedMcqOption[] = [];
        for (let oi = 0; oi < optionCount; oi++) {
          const enOpt = curr.options[oi];
          const guOpt = next.options[oi];
          mergedOptions.push({
            text: enOpt?.text ?? '',
            imageTokens: enOpt?.imageTokens ?? [],
            textGu: guOpt?.textGu ?? guOpt?.text ?? '',
            imageTokensGu: guOpt?.imageTokensGu ?? guOpt?.imageTokens ?? [],
          });
        }

        const mergedBase = {
          id: createQuestionId(),
          index: finalQuestions.length + 1,
          questionText: curr.questionText,
          questionImageTokens: curr.questionImageTokens,
          questionTextGu: next.questionTextGu || next.questionText,
          questionImageTokensGu:
            next.questionImageTokensGu.length > 0
              ? next.questionImageTokensGu
              : next.questionImageTokens,
          options: mergedOptions,
          correctOptionIndex: curr.correctOptionIndex ?? next.correctOptionIndex,
          language: 'mixed' as DetectedTextLanguage,
          isMerged: true,
        };

        finalQuestions.push({
          ...mergedBase,
          ...evaluateParsedQuestion(mergedBase),
        });
        mergedPairsCount++;
        i++;
        continue;
      }

      finalQuestions.push({
        ...curr,
        index: finalQuestions.length + 1,
      });
    }
  } else {
    finalQuestions = rawQuestions;
  }

  const withDuplicates = markDuplicateQuestions(finalQuestions);
  const readyCount = withDuplicates.filter((q) => q.status === 'ready').length;
  const duplicateCount = withDuplicates.filter((q) => q.isDuplicate).length;

  return {
    questions: withDuplicates,
    readyCount,
    needsReviewCount: withDuplicates.length - readyCount,
    mergedPairsCount,
    duplicateCount,
    error: null,
  };
}
