import type { ExtractedPdfPage } from './extractPdfText';

export interface PdfFilterOptions {
  removeExamMetadataIds: boolean;
  removePageNumbers: boolean;
  removeUrlsAndTimestamps: boolean;
  removeRepeatedHeadersFooters: boolean;
  collapseExtraSpaces: boolean;
  customIgnorePhrases: string;
}

export const DEFAULT_PDF_FILTER_OPTIONS: PdfFilterOptions = {
  removeExamMetadataIds: true,
  removePageNumbers: true,
  removeUrlsAndTimestamps: true,
  removeRepeatedHeadersFooters: true,
  collapseExtraSpaces: true,
  customIgnorePhrases: '',
};

export type DetectedTextLanguage = 'en' | 'gu' | 'mixed';

export interface RemovedLineEntry {
  line: string;
  reason: string;
  pageNumber: number;
}

export interface PdfFilterResult {
  filteredPages: Array<{ pageNumber: number; lines: string[]; text: string }>;
  filteredText: string;
  removedLines: RemovedLineEntry[];
  removedLinesCount: number;
  repeatedLinesDetected: string[];
  detectedLanguage: DetectedTextLanguage;
}

// Common exam PDF noise lines (GSSSB / TCS iON / NTA / generic online response sheets)
const EXAM_METADATA_PATTERNS: RegExp[] = [
  /^\s*question\s*(?:id|no\.?\s*id)\s*[:\-]?\s*[a-z0-9\-_]+/i,
  /^\s*option\s*(?:\d+|[a-d])?\s*id\s*[:\-]?\s*[a-z0-9\-_]+/i,
  /^\s*question\s*type\s*[:\-]\s*\w+/i,
  /^\s*status\s*[:\-]\s*(?:answered|not\s*answered|marked\s*for\s*review|not\s*visited|answered\s*&\s*marked.*)/i,
  /^\s*chosen\s*option\s*[:\-]\s*.*$/i,
  /^\s*selected\s*option\s*[:\-]\s*.*$/i,
  /^\s*candidate\s*(?:id|name|roll\s*no\.?)\s*[:\-]/i,
  /^\s*(?:roll\s*number|application\s*(?:no|number)|participant\s*(?:id|name)|test\s*(?:date|time|center|centre)|subject\s*code)\s*[:\-]/i,
  /^\s*section\s*(?:id|name)?\s*[:\-]\s*.+$/i,
  /^\s*sub[\s\-]?section\s*(?:id|name)?\s*[:\-]\s*.+$/i,
  /^\s*marks\s*for\s*correct\s*answer\s*[:\-]/i,
  /^\s*negative\s*marks\s*[:\-]/i,
];

const PAGE_NUMBER_PATTERNS: RegExp[] = [
  /^\s*page\s+\d+\s*(?:of|\/)\s*\d+\s*$/i,
  /^\s*page\s+\d+\s*$/i,
  /^\s*-\s*\d+\s*-\s*$/,
  /^\s*\d+\s*\/\s*\d+\s*$/,
];

const URL_OR_TIMESTAMP_PATTERNS: RegExp[] = [
  /https?:\/\/\S+/i,
  /^\s*www\.\S+/i,
  /^\s*\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\s*,?\s*\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?\s*$/i,
];

/**
 * Detects whether text contains primarily English (Latin), Gujarati Unicode (\u0A80-\u0AFF), or both.
 */
export function detectTextLanguage(text: string): DetectedTextLanguage {
  const gujaratiMatches = text.match(/[\u0A80-\u0AFF]/g)?.length ?? 0;
  const latinMatches = text.match(/[A-Za-z]/g)?.length ?? 0;

  if (gujaratiMatches > 0 && latinMatches > 0) {
    // Require a meaningful share (at least 10%) of each script to call it mixed
    const total = gujaratiMatches + latinMatches;
    if (gujaratiMatches / total >= 0.1 && latinMatches / total >= 0.1) {
      return 'mixed';
    }
  }

  if (gujaratiMatches > latinMatches) return 'gu';
  return 'en';
}

function findRepeatedLines(pages: ExtractedPdfPage[]): Set<string> {
  const repeated = new Set<string>();
  if (pages.length < 3) return repeated;

  const pageCountByLine = new Map<string, number>();
  for (const page of pages) {
    const uniqueInPage = new Set(page.lines.map((l) => l.trim()).filter((l) => l.length >= 4));
    for (const line of uniqueInPage) {
      pageCountByLine.set(line, (pageCountByLine.get(line) ?? 0) + 1);
    }
  }

  const threshold = Math.max(3, Math.ceil(pages.length * 0.5));
  for (const [line, count] of pageCountByLine.entries()) {
    if (count >= threshold) {
      repeated.add(line);
    }
  }
  return repeated;
}

export function filterPdfText(
  pages: ExtractedPdfPage[],
  options: PdfFilterOptions
): PdfFilterResult {
  const repeatedSet = options.removeRepeatedHeadersFooters
    ? findRepeatedLines(pages)
    : new Set<string>();

  const customPhrases = options.customIgnorePhrases
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => line.toLowerCase());

  const removedLines: RemovedLineEntry[] = [];
  const filteredPages: Array<{ pageNumber: number; lines: string[]; text: string }> = [];

  for (const page of pages) {
    const keptLines: string[] = [];

    for (const rawLine of page.lines) {
      let line = options.collapseExtraSpaces
        ? rawLine.replace(/\s+/g, ' ').trim()
        : rawLine.trim();

      if (!line) continue;

      let removeReason: string | null = null;

      if (options.removeRepeatedHeadersFooters && repeatedSet.has(rawLine.trim())) {
        removeReason = 'Repeated header/footer';
      } else if (
        options.removeExamMetadataIds &&
        EXAM_METADATA_PATTERNS.some((re) => re.test(line))
      ) {
        removeReason = 'Exam metadata / ID';
      } else if (
        options.removePageNumbers &&
        PAGE_NUMBER_PATTERNS.some((re) => re.test(line))
      ) {
        removeReason = 'Page number';
      } else if (
        options.removeUrlsAndTimestamps &&
        URL_OR_TIMESTAMP_PATTERNS.some((re) => re.test(line))
      ) {
        removeReason = 'URL / Timestamp';
      } else if (
        customPhrases.length > 0 &&
        customPhrases.some((phrase) => line.toLowerCase().includes(phrase))
      ) {
        removeReason = 'Custom filter';
      }

      if (removeReason) {
        removedLines.push({ line, reason: removeReason, pageNumber: page.pageNumber });
      } else {
        keptLines.push(line);
      }
    }

    filteredPages.push({
      pageNumber: page.pageNumber,
      lines: keptLines,
      text: keptLines.join('\n'),
    });
  }

  const filteredText = filteredPages
    .map((p) => p.text)
    .filter((t) => t.length > 0)
    .join('\n\n');

  return {
    filteredPages,
    filteredText,
    removedLines,
    removedLinesCount: removedLines.length,
    repeatedLinesDetected: Array.from(repeatedSet),
    detectedLanguage: detectTextLanguage(filteredText),
  };
}

